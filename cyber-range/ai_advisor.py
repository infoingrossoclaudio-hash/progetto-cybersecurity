#!/usr/bin/env python3
"""
AI Strategist locale ultra-veloce (Ollama qwen2.5:0.5b) per BREACH — Red & Blue.
Evita il grammar-lock JSON (lento sui modelli piccoli su CPU) e usa 3 righe secche
parsate in Python -> risposta in ~3-5 secondi anche su 2 vCPU.
"""
import json
import os
import random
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


LETTERS = "ABCD"


def _strip_tags(m: str) -> str:
    return re.sub(r"\s*\[[^\]]+\]", "", m).strip()


def pick_options(state: dict) -> list[str]:
    """Fino a 4 mosse legali (con tag MITRE), in ordine CASUALE.
    Il frontend mette sempre per prima la mossa del motore: se la lasciassimo in posizione A
    il modello piccolo sceglierebbe quasi sempre A, dando sempre la stessa risposta."""
    tutte = [str(m) for m in (state.get("mosseLegali") or []) if str(m).strip()]
    # "Termina turno" non è una strategia: la teniamo solo se non c'è altro
    moves = [m for m in tutte if not m.lower().startswith("termina turno")][:4] or tutte[:1]
    if not moves:
        moves = ["Termina turno"]
    random.shuffle(moves)
    return moves


def build_context(side: str, state: dict) -> str:
    """Stato di gioco compatto: senza questo il modello non ha nulla su cui ragionare."""
    parti = [f"Round {state.get('round', '?')}", f"fase {state.get('fase', '')}"]
    if side == "Red":
        parti.append(f"risorse {state.get('risorse', 0)}")
        catena = state.get("catena") or []
        parti.append("catena: " + (", ".join(catena[-3:]) if catena else "vuota"))
        parti.append(f"punti {state.get('puntiCartelle', 0)}/{state.get('winPts', '?')}")
    else:
        parti.append(f"budget {state.get('budget', 0)}")
        difese = state.get("difeseAttive") or []
        parti.append("difese: " + (", ".join(difese[:3]) if difese else "nessuna"))
        parti.append(f"fatturato {state.get('fatturato', 25)}/25")
    aree = str(state.get("aree", ""))
    scoperte = [a.split(":")[0].strip() for a in aree.split("|") if "SCOPERTA" in a]
    parti.append("aree scoperte: " + (", ".join(scoperte) if scoperte else "nessuna"))
    return "; ".join(parti)


def build_prompt(side: str, state: dict, question: str, options: list[str]) -> tuple[str, str]:
    avversario = "Blue" if side == "Red" else "Red"
    system = (
        f"Sei il coach {side} Team del gioco di cybersecurity BREACH (ospedale Clinica Santa Venera). "
        "Scegli tra le opzioni date usando SOLO la loro lettera. Rispondi in italiano con queste righe, niente altro:\n"
        "PRINCIPALE: <lettera> - <perché tattico, max 18 parole>\n"
        "ALTERNATIVA: <altra lettera> - <perché, max 18 parole>\n"
        f"CONTROMOSSA: <cosa farà {avversario}, max 18 parole>"
    )
    pa = str(state.get("percorsoA") or "").strip()
    pb = str(state.get("percorsoB") or "").strip()
    if pa:
        system += (
            "\nPERCORSO: <1 o 2> - <quale Kill Chain completa seguire e perché, max 20 parole>"
            if side == "Red"
            else "\nPERCORSO: <1 o 2> - <quale Kill Chain del Red presidiare per prima e perché, max 20 parole>"
        )
    opts = "\n".join(f"{LETTERS[i]}) {_strip_tags(m)}" for i, m in enumerate(options))
    user = f"Stato: {build_context(side, state)}.\nOpzioni:\n{opts}"
    if pa:
        user += f"\nKill Chain 1: {pa[:260]}"
        if pb:
            user += f"\nKill Chain 2: {pb[:260]}"
    if question.strip():
        user += f"\nDomanda del giocatore: {question.strip()[:120]}"
    return system, user


def _letter_index(s: str, n: int) -> int | None:
    m = re.match(r"^\s*\(?\s*(?:opzione\s+)?([A-Da-d])\b\s*\)?", s, re.I)
    if m:
        i = LETTERS.index(m.group(1).upper())
        if i < n:
            return i
    return None


def _match_option(text: str, options: list[str]) -> int | None:
    """Se il modello scrive il nome/codice della carta invece della lettera."""
    up = text.upper()
    for i, m in enumerate(options):
        code = re.match(r"\s*([A-Z0-9]+-\d{2})", m.upper())
        if code and code.group(1) in up:
            return i
    for i, m in enumerate(options):
        name = re.search(r"\(([^,)]+)", m)
        if name and len(name.group(1)) >= 4 and name.group(1).lower() in text.lower():
            return i
    return None


def _explanation(s: str) -> str:
    s = s.replace("–", " - ").replace("—", " - ")
    # "A) K3-03 (Nome) - motivo", "A - motivo", "K2-03 SQL Injection - motivo": teniamo solo il motivo
    m = re.match(r"^\s*\(?\s*(?:opzione\s+)?[A-Da-d1-4]\b[^-]*?\s-\s+(.*)$", s, re.I)
    if m:
        return m.group(1).strip().strip('"').strip()
    if " - " in s:
        return s.split(" - ", 1)[1].strip().strip('"').strip()
    s = re.sub(r"^\s*\(?\s*(?:opzione\s+)?[A-Da-d]\b\s*\)?\s*[-:.),;]?\s*", "", s, flags=re.I)
    # "B) Google Dorks perché ..." / "B, perché ...": togli l'eventuale nome della carta prima di "perché"
    low = s.lower()
    for k in ("perché", "perche", "poiché", "così", "per "):
        i = low.find(k)
        if 0 < i < 60:
            return s[i:].strip()
    return s.strip().strip('"').strip()


CHIAVI = {
    "PRINCIPALE": "p",
    "ALTERNATIVA": "a",
    "CONTROMOSSA": "c",
    "RISCHIO": "c",
    "PERCORSO": "k",
}


def parse_three_lines(text: str, options: list[str], side: str, has_paths: bool = False, has_b: bool = False) -> dict:
    n = len(options)
    righe = {"p": "", "a": "", "c": "", "k": ""}
    corrente = None
    for raw_line in text.splitlines():
        line = re.sub(r"^[\s\-*•#>\d.)]+", "", raw_line).replace("**", "").strip()
        if not line:
            continue
        up = line.upper()
        chiave = next((v for k, v in CHIAVI.items() if up.startswith(k)), None)
        if chiave:
            corrente = chiave
            resto = re.sub(r"^[A-ZÀ-Ü ]+\s*[:\-–]?\s*", "", line, count=1) if ":" not in line[:20] else line.split(":", 1)[1]
            righe[chiave] = resto.strip()
        elif corrente and len(righe[corrente]) < 200:
            # il modello a volte va a capo prima della spiegazione
            righe[corrente] = (righe[corrente] + " - " + line) if righe[corrente] else line
    p_line, a_line, c_line, k_line = righe["p"], righe["a"], righe["c"], righe["k"]

    p_idx = _letter_index(p_line, n)
    if p_idx is None:
        p_idx = _match_option(p_line, options)
    if p_idx is None:
        p_idx = 0  # opzioni già mescolate: niente bias fisso sulla mossa del motore
    a_idx = _letter_index(a_line, n)
    if a_idx is None:
        a_idx = _match_option(a_line, options)
    if a_idx is None or a_idx == p_idx:
        a_idx = next((i for i in range(n) if i != p_idx), p_idx)

    def clean_exp(exp: str, fallback: str) -> str:
        low = exp.lower()
        if not exp or len(exp) < 12 or "opzioni:" in low or "stato:" in low or "domanda del giocatore" in low:
            return fallback
        return exp[:220]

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

    scelte = [options[p_idx]] + ([options[a_idx]] if a_idx != p_idx else [])
    return {
        "strategia_principale": {
            "titolo": "Piano A (LLM locale)",
            # testo esatto della mossa legale: il frontend lo aggancia alla carta tramite il codice
            "mossa": _strip_tags(options[p_idx]),
            "spiegazione": clean_exp(_explanation(p_line), fb_p),
        },
        "strategia_alternativa": {
            "titolo": "Piano B alternativo",
            "mossa": _strip_tags(options[a_idx]),
            "spiegazione": clean_exp(_explanation(a_line), fb_a),
        },
        "rischio_avversario": clean_exp(c_line, "L'avversario preparerà contromisure sulle aree più esposte."),
        "mitre": extract_mitre(scelte, side),
        "percorso": parse_percorso(k_line, side, has_b) if has_paths else None,
    }


def parse_percorso(line: str, side: str, has_b: bool) -> dict:
    m = re.match(r"^\s*\(?\s*(?:percorso\s+|kill chain\s+)?([12ABab])\b", line, re.I)
    scelta = {"1": "A", "2": "B"}.get(m.group(1), m.group(1).upper()) if m else "A"
    if scelta == "B" and not has_b:
        scelta = "A"
    spieg = _explanation(re.sub(r"^\s*(?:percorso\s+|kill chain\s+)?[12]\b", "", line, flags=re.I)) if line else ""
    if len(spieg) < 12:
        spieg = (
            "È la catena con meno rischio di essere fermata rispetto alle difese e al profilo noti della clinica."
            if side == "Red"
            else "È la catena che il Red può completare prima: conviene coprire subito il suo primo attacco scoperto."
        )
    return {"scelta": scelta, "spiegazione": spieg[:220]}


def query_ollama(side: str, state: dict, question: str) -> dict:
    options = pick_options(state)
    system, user_msg = build_prompt(side, state, question, options)
    payload = {
        "model": MODEL,
        "stream": False,
        "keep_alive": "60m",
        "options": {
            # temperatura più alta + seed casuale: risposte diverse a parità di stato
            "temperature": 0.8,
            "top_p": 0.9,
            "seed": random.randint(1, 2**31 - 1),
            "num_predict": 150,
            # 384 tagliava l'inizio del prompt (istruzioni comprese): ora ci sta tutto
            "num_ctx": 1024,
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
    advice = parse_three_lines(
        content, options, side, has_paths=bool(state.get("percorsoA")), has_b=bool(state.get("percorsoB"))
    )
    return {
        "ok": True,
        "model": MODEL,
        "elapsedSec": elapsed,
        "advice": advice,
        # testo grezzo del modello: serve per capire come risponde e migliorare il parser
        "raw": content[:600],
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
