#!/usr/bin/env python3
"""
AI Strategist locale ultra-veloce (Ollama qwen2.5:0.5b) per BREACH — Red & Blue.
Evita il grammar-lock JSON (lento sui modelli piccoli su CPU) e usa 3 righe secche
parsate in Python -> risposta in ~3-5 secondi anche su 2 vCPU.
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


def extract_mitre(moves: list[str], side: str) -> str:
    found = []
    for m in moves:
        for tag in re.findall(r"\[([TM]\d{4}(?:\.\d{3})?[^\]]*)\]", m):
            if tag not in found:
                found.append(tag)
    if found:
        return " · ".join(found[:2])
    return "TA0043 / TA0001" if side == "Red" else "M1030 / M1051"


def build_prompt(side: str, state: dict, question: str) -> tuple[str, str]:
    moves = [re.sub(r"\s*\[[^\]]+\]", "", m) for m in (state.get("mosseLegali") or [])[:4]]
    m1 = moves[0] if moves else "Termina turno"
    m2 = moves[1] if len(moves) > 1 else m1

    if side == "Red":
        example = (
            "Esempio risposta:\n"
            "PRINCIPALE: K1-02 (theHarvester) - Raccoglie email e domini senza allertare il SOC Blue.\n"
            "ALTERNATIVA: K1-01 (Google Dorks) - Trova PDF e cartelle esposte pubblicamente per preparare il phishing.\n"
            "CONTROMOSSA: Blue cercherà di schierare Hardening o filtraggio email sulle aree esposte."
        )
    else:
        example = (
            "Esempio risposta:\n"
            "PRINCIPALE: BP-04 (WAF) - Blocca sul nascere SQL injection e scansioni web sul portale.\n"
            "ALTERNATIVA: BD-01 (SIEM) - Aumenta la visibilità per intercettare la ricognizione Red.\n"
            "CONTROMOSSA: Red sposterà l'attacco su un'altra area come Persone o Fornitori."
        )

    system = (
        f"Sei un esperto di cybersecurity ({side} Team) per il gioco BREACH. "
        "Scrivi SOLO 3 righe brevi in italiano (PRINCIPALE, ALTERNATIVA, CONTROMOSSA) spiegando il PERCHÉ tattico. "
        "Non ripetere mai la domanda o i numeri del round.\n"
        f"{example}"
    )
    user = (
        f"Scegli tra: A) {m1} e B) {m2}. "
        f"Contesto: fase {state.get('fase', '')}, risorse/budget {state.get('risorse' if side == 'Red' else 'budget', 0)}."
    )
    if question.strip():
        user += f" Richiesta: {question.strip()[:100]}"
    return system, user


def parse_three_lines(text: str, moves: list[str], side: str) -> dict:
    clean_moves = [re.sub(r"\s*\[[^\]]+\]", "", m) for m in moves]
    m1 = clean_moves[0] if clean_moves else "Termina turno"
    m2 = clean_moves[1] if len(clean_moves) > 1 else "Conserva risorse"

    p_line = a_line = c_line = ""
    for raw_line in text.splitlines():
        line = raw_line.strip().lstrip("-*• ")
        up = line.upper()
        if up.startswith("PRINCIPALE:"):
            p_line = line.split(":", 1)[1].strip()
        elif up.startswith("ALTERNATIVA:"):
            a_line = line.split(":", 1)[1].strip()
        elif up.startswith("CONTROMOSSA:") or up.startswith("RISCHIO:"):
            c_line = line.split(":", 1)[1].strip()

    if not p_line and text.strip():
        parts = [ln.strip() for ln in text.splitlines() if ln.strip()]
        p_line = parts[0] if parts else f"{m1} - Mossa consigliata ora."
        a_line = parts[1] if len(parts) > 1 else f"{m2} - Alternativa tattica."
        c_line = parts[2] if len(parts) > 2 else "Attenzione alla risposta dell'avversario."

    def split_move(s: str, fallback_move: str) -> tuple[str, str]:
        if " - " in s:
            left, right = s.split(" - ", 1)
            return left.strip()[:70], right.strip()
        return fallback_move, s

    def clean_exp(exp: str, fallback: str) -> str:
        low = exp.lower()
        if not exp or len(exp) < 12 or "opzione 1" in low or "scegli tra:" in low or "domanda:" in low or "richiesta:" in low:
            return fallback
        return exp

    p_move, p_exp = split_move(p_line, m1)
    a_move, a_exp = split_move(a_line, m2)
    if a_move.lower() == p_move.lower() and m2.lower() != p_move.lower():
        a_move = m2

    fb_p = (
        "Avanza nella Cyber Kill Chain massimizzando l'efficacia con il minimo rischio di rilevamento."
        if side == "Red"
        else "Riduce subito la superficie d'attacco proteggendo le aree più critiche della clinica."
    )
    fb_a = (
        "Piano B alternativo per esplorare un vettore diverso e costringere Blue a dividere il budget."
        if side == "Red"
        else "Alternativa prudente per aumentare la visibilità SOC o conservare budget per risposte rapide."
    )

    return {
        "strategia_principale": {
            "titolo": "Piano A (LLM locale)",
            "mossa": p_move,
            "spiegazione": clean_exp(p_exp, fb_p),
        },
        "strategia_alternativa": {
            "titolo": "Piano B alternativo",
            "mossa": a_move,
            "spiegazione": clean_exp(a_exp, fb_a),
        },
        "rischio_avversario": clean_exp(c_line, "L'avversario preparerà contromisure sulle aree più esposte."),
        "mitre": extract_mitre(moves, side),
    }


def query_ollama(side: str, state: dict, question: str) -> dict:
    system, user_msg = build_prompt(side, state, question)
    moves = state.get("mosseLegali") or []
    payload = {
        "model": MODEL,
        "stream": False,
        "keep_alive": "60m",
        "options": {
            "temperature": 0.25,
            "num_predict": 95,
            "num_ctx": 384,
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
    with urllib.request.urlopen(req, timeout=60) as resp:
        raw = json.loads(resp.read().decode("utf-8"))
    elapsed = round(time.time() - t0, 1)

    content = raw.get("message", {}).get("content", "")
    advice = parse_three_lines(content, moves, side)
    return {
        "ok": True,
        "model": MODEL,
        "elapsedSec": elapsed,
        "advice": advice,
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
