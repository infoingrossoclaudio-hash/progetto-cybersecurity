#!/usr/bin/env python3
"""
AI Strategist locale (Ollama) per BREACH — Red Team & Blue Team.
Espone un endpoint HTTP JSON minimale (porta 7685) che interroga Ollama locale
su 127.0.0.1:11434 e restituisce Strategia Principale, Strategia Alternativa,
previsione della contromossa avversaria e riferimento MITRE ATT&CK.
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get("AI_PORT", "7685"))
TOKEN = os.environ.get("TTYD_PASS", "breach")
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434")
MODEL = os.environ.get("OLLAMA_MODEL", "qwen2.5:0.5b")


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
        "Analista AI Red Team per il gioco didattico BREACH (Cyber Kill Chain K1-K7, MITRE ATT&CK)."
        if side == "Red"
        else "Analista AI Blue Team SOC per il gioco didattico BREACH (Prevenzione BP, Rilevamento BD, Risposta BR, MITRE ATT&CK)."
    )
    system = (
        f"{role} Rispondi in italiano breve e operativo usando SOLO le mosse legali fornite. "
        "REGOLE OBBLIGATORIE: "
        "1) strategia_alternativa.mossa DEVE proporre una carta/mossa DIVERSA da strategia_principale.mossa. "
        "2) Nel campo mitre usa ESCLUSIVAMENTE i codici MITRE tra parentesi quadre presenti nelle mosse legali (non inventare mai codici come T1000). "
        "Rispondi SOLO con questo JSON compatto:\n"
        '{"strategia_principale":{"titolo":"...","mossa":"...","spiegazione":"..."},'
        '"strategia_alternativa":{"titolo":"...","mossa":"...","spiegazione":"..."},'
        '"rischio_avversario":"...","mitre":"es. T1589.002 · T1593.002"}'
    )

    lines = [
        f"Team: {side} | Round {state.get('round', 1)}/10 | Fatturato {state.get('fatturato', 25)}/25 | Punti Red {state.get('puntiCartelle', 0)}/{state.get('winPts', 4)}",
    ]
    if side == "Red":
        lines.append(f"Risorse: {state.get('risorse', 0)} | Catena: {', '.join(state.get('catena', [])[:6]) or 'vuota'}")
    else:
        lines.append(f"Budget: {state.get('budget', 0)} | Difese: {', '.join(state.get('difeseAttive', [])[:5]) or 'nessuna'}")

    lines.append(f"Aree: {state.get('aree', '')}")
    lines.append(f"Mosse legali: {'; '.join(state.get('mosseLegali', [])[:5]) or 'Termina turno'}")
    if state.get("mossaEuristica"):
        lines.append(f"Consiglio base: {state.get('mossaEuristica')}")
    if question.strip():
        lines.append(f"Domanda: {question.strip()[:160]}")

    return system, "\n".join(lines)


def parse_llm_json(content: str) -> dict:
    txt = content.strip()
    if txt.startswith("```"):
        txt = re.sub(r"^```(?:json)?\s*|\s*```$", "", txt, flags=re.S).strip()
    start = txt.find("{")
    end = txt.rfind("}")
    if start != -1 and end != -1 and end > start:
        txt = txt[start : end + 1]
    data = json.loads(txt)
    if not isinstance(data, dict):
        raise ValueError("JSON non oggetto")
    return data


def norm_strat(obj, fallback_title: str) -> dict:
    if isinstance(obj, dict):
        return {
            "titolo": str(obj.get("titolo", fallback_title)),
            "mossa": str(obj.get("mossa", "")),
            "spiegazione": str(obj.get("spiegazione", "")),
        }
    return {"titolo": fallback_title, "mossa": "", "spiegazione": str(obj or "")}


def query_ollama(side: str, state: dict, question: str) -> dict:
    system, user_msg = build_prompt(side, state, question)
    payload = {
        "model": MODEL,
        "stream": False,
        "format": "json",
        "keep_alive": "60m",
        "options": {
            "temperature": 0.3,
            "num_predict": 180,
            "num_ctx": 512,
            "num_thread": 2,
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
    with urllib.request.urlopen(req, timeout=90) as resp:
        raw = json.loads(resp.read().decode("utf-8"))
    elapsed = round(time.time() - t0, 1)

    content = raw.get("message", {}).get("content", "{}")
    parsed = parse_llm_json(content)
    return {
        "ok": True,
        "model": MODEL,
        "elapsedSec": elapsed,
        "advice": {
            "strategia_principale": norm_strat(parsed.get("strategia_principale"), "Strategia principale"),
            "strategia_alternativa": norm_strat(parsed.get("strategia_alternativa"), "Strategia alternativa"),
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
            print(f"[AI] URLError: {exc}", file=sys.stderr, flush=True)
            self._send_json(503, {"ok": False, "error": f"Ollama non raggiungibile: {exc}"})
        except Exception as exc:
            print(f"[AI] Error: {exc}", file=sys.stderr, flush=True)
            self._send_json(500, {"ok": False, "error": str(exc)})

    def log_message(self, fmt: str, *args) -> None:
        pass


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
