#!/usr/bin/env python3
"""
AI Strategist locale (Ollama) per BREACH — Red Team & Blue Team.
Espone un endpoint HTTP JSON minimale (porta 7685) che interroga Ollama locale
su 127.0.0.1:11434 e restituisce Strategia Principale, Strategia Alternativa,
previsione della contromossa avversaria e riferimento MITRE ATT&CK.
"""
import json
import os
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get("AI_PORT", "7685"))
TOKEN = os.environ.get("TTYD_PASS", "breach")
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434")
MODEL = os.environ.get("OLLAMA_MODEL", "qwen2.5:1.5b")


def check_ollama() -> tuple[bool, list[str]]:
    try:
        req = urllib.request.Request(f"{OLLAMA_URL}/api/tags", method="GET")
        with urllib.request.urlopen(req, timeout=2.5) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            models = [m.get("name", "") for m in data.get("models", [])]
            return True, models
    except Exception:
        return False, []


def build_prompt(side: str, state: dict, question: str) -> tuple[str, str]:
    role = (
        "Sei un analista senior di AI Red Team per il gioco didattico di cybersecurity BREACH (Clinica Santa Venera). "
        "Conosci la Cyber Kill Chain (fasi K1-K7) e il framework MITRE ATT&CK."
        if side == "Red"
        else "Sei un analista senior di AI Blue Team / SOC per il gioco didattico di cybersecurity BREACH (Clinica Santa Venera). "
        "Conosci difesa in profondità (Prevenzione BP, Rilevamento BD, Risposta BR) e le mitigazioni MITRE ATT&CK."
    )
    system = (
        f"{role} Rispondi SEMPRE in italiano chiaro, conciso e operativo. "
        "Usa SOLO le mosse e le informazioni presenti nello stato di partita fornito (non inventare carte inesistenti). "
        "Restituisci ESCLUSIVAMENTE un oggetto JSON valido con questa struttura esatta:\n"
        "{\n"
        '  "strategia_principale": {"titolo": "...", "mossa": "...", "spiegazione": "..."},\n'
        '  "strategia_alternativa": {"titolo": "...", "mossa": "...", "spiegazione": "..."},\n'
        '  "rischio_avversario": "...",\n'
        '  "mitre": "es. T1595 / M1030"\n'
        "}\n"
        "Ogni spiegazione deve essere di 1-2 frasi dirette (max 35 parole)."
    )

    user_lines = [
        f"SQUADRA: {side} Team",
        f"ROUND: {state.get('round', 1)}/10 · FASE: {state.get('fase', '')} · THREAT AGENT: {state.get('threatAgent', '')}",
        f"FATTURATO CLINICA: {state.get('fatturato', 25)}/25 · PUNTI ATTACCO RED: {state.get('puntiCartelle', 0)}/{state.get('winPts', 4)} · PAZIENTI ATTIVI: {state.get('pazientiAttivi', 8)}/8",
    ]
    if side == "Red":
        user_lines.append(f"RISORSE RED: {state.get('risorse', 0)} · ATTACCHI FATTI QUESTO ROUND: {state.get('attacchiFatti', 0)}/2")
        user_lines.append(f"CATENA ATTACCO ATTIVA: {', '.join(state.get('catena', [])) or 'nessuna'}")
    else:
        user_lines.append(f"BUDGET BLUE: {state.get('budget', 0)} · DIFESE ATTIVE: {', '.join(state.get('difeseAttive', [])) or 'nessuna'}")
        user_lines.append(f"CARTE IN MANO: {', '.join(state.get('mano', [])) or 'nessuna'}")

    user_lines.append(f"STATO AREE: {state.get('aree', '')}")
    user_lines.append(f"MOSSE LEGALI DISPONIBILI ADESSO: {'; '.join(state.get('mosseLegali', [])[:14]) or 'Termina turno'}")
    if state.get("mossaEuristica"):
        user_lines.append(f"SUGGERIMENTO BASE MOTORE: {state.get('mossaEuristica')}")
    if question.strip():
        user_lines.append(f"DOMANDA SPECIFICA DEL GIOCATORE: {question.strip()[:240]}")

    user_lines.append(
        "Proponi: 1) Strategia principale (la mossa più efficace ora tra quelle legali), "
        "2) Strategia alternativa (piano B con profilo rischio/risorse diverso), "
        "3) Rischio/contromossa attesa dall'avversario e codice MITRE ATT&CK."
    )
    return system, "\n".join(user_lines)


def query_ollama(side: str, state: dict, question: str) -> dict:
    system, user_msg = build_prompt(side, state, question)
    payload = {
        "model": MODEL,
        "stream": False,
        "format": "json",
        "options": {
            "temperature": 0.35,
            "num_predict": 320,
            "num_ctx": 2048,
        },
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user_msg},
        ],
    }
    req = urllib.request.Request(
        f"{OLLAMA_URL}/api/chat",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    t0 = time.time()
    with urllib.request.urlopen(req, timeout=45) as resp:
        raw = json.loads(resp.read().decode("utf-8"))
    elapsed = round(time.time() - t0, 1)

    content = raw.get("message", {}).get("content", "{}")
    parsed = json.loads(content)
    return {
        "ok": True,
        "model": MODEL,
        "elapsedSec": elapsed,
        "advice": {
            "strategia_principale": parsed.get("strategia_principale", {}),
            "strategia_alternativa": parsed.get("strategia_alternativa", {}),
            "rischio_avversario": str(parsed.get("rischio_avversario", "")),
            "mitre": str(parsed.get("mitre", "")),
        },
    }


class Handler(BaseHTTPRequestHandler):
    def _cors(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def _send_json(self, code: int, obj: dict) -> None:
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self._cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self) -> None:
        ok, models = check_ollama()
        self._send_json(200, {"ok": ok, "model": MODEL, "models": models})

    def do_POST(self) -> None:
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(min(length, 16384))
        try:
            data = json.loads(raw.decode("utf-8"))
        except Exception:
            self._send_json(400, {"ok": False, "error": "JSON non valido"})
            return

        if data.get("token") != TOKEN:
            self._send_json(403, {"ok": False, "error": "Token non valido"})
            return

        side = "Blue" if str(data.get("side", "")).lower() == "blue" else "Red"
        state = data.get("state") if isinstance(data.get("state"), dict) else {}
        question = str(data.get("question", ""))

        try:
            result = query_ollama(side, state, question)
            self._send_json(200, result)
        except urllib.error.URLError as exc:
            self._send_json(503, {"ok": False, "error": f"Ollama non raggiungibile: {exc}"})
        except Exception as exc:
            self._send_json(500, {"ok": False, "error": str(exc)})

    def log_message(self, fmt: str, *args) -> None:
        pass


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
