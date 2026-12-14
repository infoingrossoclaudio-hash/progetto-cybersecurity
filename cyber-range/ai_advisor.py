#!/usr/bin/env python3
"""
AI Strategist locale (Ollama qwen2.5:3b) + bridge sicuro verso HexStrike AI per BREACH.
- Modalità 'advise' (default): genera strategia Kill Chain (Principale, Alternativa, Contromossa,
  Percorso A/B) con Ollama locale; per il lato Red allega l'analisi reale di HexStrike su bersaglio.
- Modalità 'hexstrike_probe': esegue una sonda didattica predefinita e sicura tramite HexStrike
  contro il solo target interno 'bersaglio' (rete Docker internal:true), usata sia dall'IA Red
  avversaria (vs Blue) sia dal pannello Consigliere Red.
"""
import json
import os
import random
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get("AI_PORT", "7685"))
TOKEN = os.environ.get("TTYD_PASS", "breach")
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434")
MODEL = os.environ.get("OLLAMA_MODEL", "qwen2.5:3b")
OLLAMA_THREADS = int(os.environ.get("OLLAMA_THREADS", "4"))
HEXSTRIKE_URL = os.environ.get("HEXSTRIKE_URL", "http://127.0.0.1:8888").rstrip("/")

# Cache (5 min) per l'intelligence HexStrike su bersaglio, così Qwen non attende mai
_HEX_INTEL_CACHE: dict = {"ts": 0.0, "data": None}
_HEX_INTEL_LOCK = threading.Lock()


def _http_json(url: str, payload: dict | None = None, timeout: float = 10.0) -> dict:
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {"Content-Type": "application/json"} if data is not None else {}
    req = urllib.request.Request(url, data=data, headers=headers, method="POST" if data is not None else "GET")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def check_ollama() -> tuple[bool, list[str]]:
    try:
        data = _http_json(f"{OLLAMA_URL}/api/tags", timeout=2.5)
        models = [m.get("name", "") for m in data.get("models", [])]
        return True, models
    except Exception:
        return False, []


def check_hexstrike() -> dict:
    try:
        data = _http_json(f"{HEXSTRIKE_URL}/health", timeout=2.5)
        tools_status = data.get("tools_status") or {}
        avail = sorted(k for k, v in tools_status.items() if v)
        return {
            "ok": data.get("status") == "healthy",
            "version": data.get("version", "6.0.0"),
            "toolsCount": len(avail),
            "tools": avail[:16],
        }
    except Exception:
        return {"ok": False, "version": None, "toolsCount": 0, "tools": []}


def fetch_hexstrike_intel(allow_wait: bool = True) -> dict | None:
    """Interroga gli endpoint intelligence di HexStrike sul solo target interno http://bersaglio."""
    now = time.time()
    if _HEX_INTEL_CACHE["data"] and (now - _HEX_INTEL_CACHE["ts"]) < 300.0:
        return _HEX_INTEL_CACHE["data"]
    if not allow_wait:
        threading.Thread(target=fetch_hexstrike_intel, args=(True,), daemon=True).start()
        return _HEX_INTEL_CACHE["data"]
    with _HEX_INTEL_LOCK:
        now = time.time()
        if _HEX_INTEL_CACHE["data"] and (now - _HEX_INTEL_CACHE["ts"]) < 300.0:
            return _HEX_INTEL_CACHE["data"]
        profile: dict = {}
        chain: dict = {}
        try:
            profile_res = _http_json(
                f"{HEXSTRIKE_URL}/api/intelligence/analyze-target",
                {"target": "http://bersaglio", "analysis_type": "comprehensive"},
                timeout=15.0,
            )
            profile = profile_res.get("target_profile") or {}
        except Exception as exc:
            print(f"[HEXSTRIKE] analyze-target warning: {exc}", file=sys.stderr, flush=True)
        try:
            chain_res = _http_json(
                f"{HEXSTRIKE_URL}/api/intelligence/create-attack-chain",
                {"target": "http://bersaglio", "objective": "comprehensive"},
                timeout=15.0,
            )
            chain = chain_res.get("attack_chain") or {}
        except Exception as exc:
            print(f"[HEXSTRIKE] create-attack-chain warning: {exc}", file=sys.stderr, flush=True)
        if not profile and not chain:
            return None
        steps = chain.get("steps") or []
        top_steps = []
        for s in steps[:3]:
            top_steps.append(
                {
                    "tool": str(s.get("tool", "nmap")),
                    "outcome": str(s.get("expected_outcome", ""))[:120],
                    "prob": round(float(s.get("success_probability", 0.5)) * 100),
                }
            )
        intel = {
            "ok": True,
            "target": "http://bersaglio",
            "ip": (profile.get("ip_addresses") or ["bersaglio"])[0],
            "riskLevel": str(profile.get("risk_level", chain.get("risk_level", "high"))),
            "attackSurfaceScore": profile.get("attack_surface_score", 7.5),
            "targetType": str(profile.get("target_type", "web_application")),
            "steps": top_steps,
        }
        _HEX_INTEL_CACHE["ts"] = time.time()
        _HEX_INTEL_CACHE["data"] = intel
        return intel


def _is_blocked_output(stdout: str, stderr: str, rc: int) -> bool:
    low = f"{stdout}\n{stderr}".lower()
    if "0 hosts up" in low or "host seems down" in low or "100% packet loss" in low:
        return True
    if "filtered" in low and " open" not in low:
        return True
    if "connection timed out" in low or "timed out" in low or "failed to connect" in low:
        return True
    if rc != 0 and not stdout.strip():
        return True
    return False


def run_hexstrike_probe(card_id: str) -> dict:
    """
    Esegue una sonda didattica predefinita tramite HexStrike contro il solo 'bersaglio'
    nella rete isolata internal:true. Nessun comando o target libero viene accettato dal client.
    """
    cid = re.sub(r"[^A-Z0-9-]", "", (card_id or "K1-09").upper())[:12] or "K1-09"
    prefix = cid.split("-")[0]
    t0 = time.time()

    # Mappa fissa lato server: ogni carta seleziona solo una sonda sicura su bersaglio
    if cid == "K1-09":
        tool = "nmap"
        endpoint = "/api/tools/nmap"
        payload = {"target": "bersaglio", "scan_type": "-sV", "ports": "80,443,22", "additional_args": "--host-timeout 8s"}
        label = "Scansione servizi e versioni (-sV)"
    elif cid == "K1-10":
        tool = "gobuster"
        endpoint = "/api/tools/nmap"
        payload = {"target": "bersaglio", "scan_type": "-sT", "ports": "80", "additional_args": "--script http-enum --host-timeout 10s"}
        label = "Enumerazione percorsi web (http-enum)"
    elif cid == "K1-11":
        tool = "httpx"
        endpoint = "/api/tools/nmap"
        payload = {"target": "bersaglio", "scan_type": "-sV", "ports": "80", "additional_args": "--script http-headers,http-server-header --host-timeout 8s"}
        label = "Fingerprinting HTTP e banner server"
    elif cid == "K1-12":
        tool = "nikto"
        endpoint = "/api/tools/nikto"
        payload = {"target": "http://bersaglio", "additional_args": "-Tuning 1 -maxtime 8s"}
        label = "Audit configurazioni web (Nikto)"
    elif prefix == "K2":
        tool = "hexstrike-planner"
        intel = fetch_hexstrike_intel()
        elapsed = round(time.time() - t0, 1)
        if not intel:
            return {"ok": False, "engine": "hexstrike", "cardId": cid, "error": "HexStrike non raggiungibile"}
        steps_txt = "\n".join(
            f"- {s['tool']}: {s['outcome']} (stima {s['prob']}%)" for s in intel.get("steps", [])
        )
        return {
            "ok": True,
            "engine": "hexstrike",
            "cardId": cid,
            "tool": tool,
            "label": "Pianificazione catena d'attacco HexStrike",
            "target": "http://bersaglio",
            "blocked": False,
            "elapsedSec": elapsed,
            "summary": f"Superficie {intel['attackSurfaceScore']}/10 · rischio {intel['riskLevel']} · target {intel['ip']}",
            "output": f"Target: {intel['target']} ({intel['ip']})\nRisk: {intel['riskLevel']} | Score: {intel['attackSurfaceScore']}\n{steps_txt}",
        }
    elif prefix in ("K3", "K4"):
        tool = "nmap-http"
        endpoint = "/api/tools/nmap"
        payload = {"target": "bersaglio", "scan_type": "-sV", "ports": "80", "additional_args": "--script http-title,http-methods --host-timeout 8s"}
        label = "Verifica superficie applicativa e metodi HTTP"
    elif prefix in ("K5", "K6", "K7"):
        tool = "nmap-check"
        endpoint = "/api/tools/nmap"
        payload = {"target": "bersaglio", "scan_type": "-sT", "ports": "80", "additional_args": "--script http-headers --host-timeout 8s"}
        label = "Verifica canale e raggiungibilità servizio HTTP"
    else:
        tool = "nmap"
        endpoint = "/api/tools/nmap"
        payload = {"target": "bersaglio", "scan_type": "-sV", "ports": "80", "additional_args": "--host-timeout 8s"}
        label = "Ricognizione attiva del bersaglio"

    # Pulisce la cache interna di HexStrike così ogni sonda invia traffico reale su lab
    # e rispetta in diretta eventuali regole iptables DROP del Blue Team.
    try:
        _http_json(f"{HEXSTRIKE_URL}/api/cache/clear", {}, timeout=3.0)
    except Exception:
        pass
    payload["use_cache"] = False
    res = _http_json(f"{HEXSTRIKE_URL}{endpoint}", payload, timeout=18.0)
    elapsed = round(time.time() - t0, 1)
    stdout = str(res.get("stdout") or "")
    stderr = str(res.get("stderr") or "")
    rc = int(res.get("return_code", 0 if res.get("success") else 1))
    blocked = _is_blocked_output(stdout, stderr, rc) or bool(res.get("timed_out"))

    lines = [ln.rstrip() for ln in stdout.splitlines() if ln.strip()]
    trimmed = "\n".join(lines[:18])[:1400]
    if blocked:
        summary = "Traffico bloccato dal firewall Blue Team (regola iptables DROP attiva)."
    else:
        open_line = next((ln for ln in lines if "/tcp" in ln and "open" in ln), "")
        server_line = next((ln for ln in lines if "server:" in ln.lower() or "apache" in ln.lower()), "")
        summary = open_line or server_line or f"Sonda {tool} completata su bersaglio in {elapsed}s."

    return {
        "ok": True,
        "engine": "hexstrike",
        "cardId": cid,
        "tool": tool,
        "label": label,
        "target": "bersaglio",
        "blocked": blocked,
        "elapsedSec": elapsed,
        "summary": summary[:220],
        "output": trimmed or (stderr[:400] if stderr else "(nessun output)"),
    }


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
    """Fino a 4 mosse legali (con tag MITRE), mantenendo in testa le opzioni prioritarie dei Percorsi A/B."""
    tutte = [str(m) for m in (state.get("mosseLegali") or []) if str(m).strip()]
    moves = [m for m in tutte if not m.lower().startswith("termina turno")][:4] or tutte[:1]
    if not moves:
        moves = ["Termina turno"]
    return moves


def build_context(side: str, state: dict) -> str:
    parti = [f"Round {state.get('round', '?')}", f"fase {state.get('fase', '')}"]
    if side == "Red":
        parti.append(f"risorse {state.get('risorse', 0)}")
        catena = state.get("catena") or []
        parti.append("catena: " + (", ".join(catena[-3:]) if catena else "vuota"))
        parti.append(f"punti {state.get('puntiCartelle', 0)}/{state.get('winPts', '?')}")
        difese_note = state.get("difeseNoteRed") or state.get("difeseAttive") or []
        if difese_note:
            parti.append("difese Blue già scoperte (EVITA attacchi su queste categorie): " + ", ".join(difese_note[:4]))
    else:
        parti.append(f"budget {state.get('budget', 0)}")
        difese = state.get("difeseAttive") or []
        parti.append("difese: " + (", ".join(difese[:3]) if difese else "nessuna"))
        parti.append(f"fatturato {state.get('fatturato', 25)}/25")
    aree = str(state.get("aree", ""))
    scoperte = [a.split(":")[0].strip() for a in aree.split("|") if "SCOPERTA" in a]
    parti.append("aree scoperte: " + (", ".join(scoperte) if scoperte else "nessuna"))
    return "; ".join(parti)


def build_prompt(side: str, state: dict, question: str, options: list[str], hex_intel: dict | None = None) -> tuple[str, str]:
    avversario = "Blue" if side == "Red" else "Red"
    if side == "Blue":
        system = (
            "Sei un Senior SOC & Blue Team Architect per l'ospedale Clinica Santa Venera. "
            "Fornisci consigli concreti di cybersecurity difensiva e remediation reale (cosa migliorare e come intervenire: "
            "es. regole iptables -I INPUT -s <IP> -j DROP, WAF, query parametrizzate contro SQLi, MFA, segmentazione rete, patching Apache/PHP, analisi traffico con tshark/tcpdump/ss), "
            "INDIPENDENTEMENTE dalle meccaniche del gioco di carte. NON consigliare MAI di 'terminare il turno' o 'passare il turno'. "
            "Se tra le opzioni c'è una difesa utile scegli la lettera, ma nella spiegazione indica sempre l'intervento tecnico reale da eseguire. "
            "Rispondi ESCLUSIVAMENTE in italiano corretto (mai portoghese, spagnolo o inglese) e conciso, con esattamente queste righe, niente altro:\n"
            "PRINCIPALE: <lettera> - <cosa migliorare e come intervenire tecnicamente, max 24 parole>\n"
            "ALTERNATIVA: <altra lettera> - <secondo intervento di hardening/monitoraggio, max 24 parole>\n"
            f"CONTROMOSSA: <vettore d'attacco più probabile di {avversario} e come bloccarlo, max 24 parole>"
        )
    else:
        system = (
            f"Sei il coach {side} Team del gioco di cybersecurity BREACH (ospedale Clinica Santa Venera). "
            "Ragiona sulla Cyber Kill Chain e scegli tra le opzioni date usando SOLO la loro lettera (A è allineata a Kill Chain 1, B a Kill Chain 2). "
            "NON consigliare MAI attacchi su categorie già blindate dalle difese Blue scoperte: cambia vettore verso categorie scoperte. "
            "Rispondi ESCLUSIVAMENTE in italiano corretto (mai portoghese, spagnolo o inglese) e conciso, con esattamente queste righe, niente altro:\n"
            "PRINCIPALE: <lettera> - <perché tattico coerente con Kill Chain 1, max 22 parole>\n"
            "ALTERNATIVA: <altra lettera> - <perché coerente con Kill Chain 2 o altro vettore, max 22 parole>\n"
            f"CONTROMOSSA: <cosa farà {avversario}, max 22 parole>"
        )
    pa = str(state.get("percorsoA") or "").strip()
    pb = str(state.get("percorsoB") or "").strip()
    if pa:
        system += (
            "\nPERCORSO: <1 o 2> - <quale Kill Chain completa seguire e perché, max 24 parole>"
            if side == "Red"
            else "\nPERCORSO: <1 o 2> - <quale Kill Chain del Red presidiare per prima e perché, max 24 parole>"
        )
    opts = "\n".join(f"{LETTERS[i]}) {_strip_tags(m)}" for i, m in enumerate(options))
    user = f"Stato: {build_context(side, state)}.\nOpzioni:\n{opts}"
    if pa:
        user += f"\nKill Chain 1: {pa[:280]}"
        if pb:
            user += f"\nKill Chain 2: {pb[:280]}"
    if hex_intel and side == "Red":
        tools = ", ".join(s["tool"] for s in hex_intel.get("steps", [])[:3])
        user += f"\nTelemetria HexStrike sul lab DVWA: rischio {hex_intel.get('riskLevel')}, superficie {hex_intel.get('attackSurfaceScore')}/10, tool consigliati: {tools}."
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
    m = re.match(r"^\s*\(?\s*(?:opzione\s+)?[A-Da-d1-4]\b[^-]*?\s-\s+(.*)$", s, re.I)
    if m:
        return m.group(1).strip().strip('"').strip()
    if " - " in s:
        return s.split(" - ", 1)[1].strip().strip('"').strip()
    s = re.sub(r"^\s*\(?\s*(?:opzione\s+)?[A-Da-d]\b\s*\)?\s*[-:.),;]?\s*", "", s, flags=re.I)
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
        elif corrente and len(righe[corrente]) < 220:
            righe[corrente] = (righe[corrente] + " - " + line) if righe[corrente] else line
    p_line, a_line, c_line, k_line = righe["p"], righe["a"], righe["c"], righe["k"]

    p_idx = _letter_index(p_line, n)
    if p_idx is None:
        p_idx = _match_option(p_line, options)
    if p_idx is None:
        p_idx = 0
    a_idx = _letter_index(a_line, n)
    if a_idx is None:
        a_idx = _match_option(a_line, options)
    if a_idx is None or a_idx == p_idx:
        a_idx = next((i for i in range(n) if i != p_idx), p_idx)

    PT_IT = (
        ("detecção", "rilevamento"),
        ("detecções", "rilevamenti"),
        ("intercepção", "intercettazione"),
        ("responderà", "risponderà"),
        ("responderá", "risponderà"),
        ("proteção", "protezione"),
        ("invasão", "intrusione"),
        ("conexão", "connessione"),
        ("ação", "azione"),
        ("ações", "azioni"),
        ("informação", "informazione"),
        ("informações", "informazioni"),
        ("prevenção", "prevenzione"),
        ("mitigação", "mitigazione"),
        ("vulnerabilidade", "vulnerabilità"),
        ("atacante", "attaccante"),
        ("defesa", "difesa"),
    )

    def clean_exp(exp: str, fallback: str) -> str:
        low = exp.lower()
        if not exp or len(exp) < 12 or "opzioni:" in low or "stato:" in low or "domanda del giocatore" in low:
            return fallback
        fixed = exp
        for pt, it in PT_IT:
            fixed = re.sub(rf"\b{re.escape(pt)}\b", it, fixed, flags=re.IGNORECASE)
        return fixed[:240]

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
    return {"scelta": scelta, "spiegazione": spieg[:240]}


def choose_move_ollama(side: str, state: dict) -> dict:
    """Scelta rapida di una singola mossa legale da parte di Qwen per la modalità IA avversaria LLM."""
    options = pick_options(state)
    if len(options) == 1:
        return {"ok": True, "model": MODEL, "elapsedSec": 0.0, "move": _strip_tags(options[0]), "reason": "Unica mossa legale", "raw": ""}
    opts = "\n".join(f"{LETTERS[i]}) {_strip_tags(m)}" for i, m in enumerate(options))
    pa = str(state.get("percorsoA") or "").strip()
    system = (
        f"Sei l'IA avversaria {side} Team di BREACH. Scegli la MIGLIORE mossa tra le opzioni date. "
        "Rispondi con UNA sola riga esatta:\n"
        "MOSSA: <lettera> - <motivo tattico breve, max 12 parole>"
    )
    user_msg = f"Stato: {build_context(side, state)}.\nOpzioni:\n{opts}"
    if pa:
        user_msg += f"\nKill Chain prioritaria: {pa[:220]}"
    payload = {
        "model": MODEL,
        "stream": False,
        "keep_alive": "60m",
        "options": {
            "temperature": 0.55,
            "top_p": 0.9,
            "seed": random.randint(1, 2**31 - 1),
            "num_predict": 48,
            "num_ctx": 1024,
            "num_thread": OLLAMA_THREADS,
        },
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user_msg},
        ],
    }
    t0 = time.time()
    raw = _http_json(f"{OLLAMA_URL}/api/chat", payload, timeout=25.0)
    elapsed = round(time.time() - t0, 1)
    content = raw.get("message", {}).get("content", "").strip()
    first_line = next((ln.strip() for ln in content.splitlines() if ln.strip()), "")
    clean = re.sub(r"^\s*MOSSA\s*[:\-–]?\s*", "", first_line, flags=re.I)
    idx = _letter_index(clean, len(options))
    if idx is None:
        idx = _match_option(content, options)
    if idx is None:
        idx = 0
    return {
        "ok": True,
        "model": MODEL,
        "elapsedSec": elapsed,
        "move": _strip_tags(options[idx]),
        "reason": _explanation(clean)[:140],
        "raw": content[:240],
    }


def sanitize_it(text: str) -> str:
    PT_IT = (
        ("detecção", "rilevamento"),
        ("detecções", "rilevamenti"),
        ("intercepção", "intercettazione"),
        ("responderà", "risponderà"),
        ("responderá", "risponderà"),
        ("proteção", "protezione"),
        ("invasão", "intrusione"),
        ("conexão", "connessione"),
        ("ação", "azione"),
        ("ações", "azioni"),
        ("informação", "informazione"),
        ("informações", "informazioni"),
        ("prevenção", "prevenzione"),
        ("mitigação", "mitigazione"),
        ("vulnerabilidade", "vulnerabilità"),
        ("atacante", "attaccante"),
        ("defesa", "difesa"),
    )
    fixed = text
    for pt, it in PT_IT:
        fixed = re.sub(rf"\b{re.escape(pt)}\b", it, fixed, flags=re.IGNORECASE)
    return fixed


def chat_ollama(side: str, state: dict, messages: list[dict]) -> dict:
    """Chat didattica multi-turno con Qwen locale, consapevole dello stato live della partita."""
    ctx = build_context(side, state)
    pa = str(state.get("percorsoA") or "").strip()
    completed = state.get("sfideCompletate") or []
    sfide_txt = ", ".join(str(x) for x in completed) if completed else "nessuna ancora"

    if side == "Blue":
        system = (
            "Sei Qwen, il tutor interattivo Blue Team / SOC del laboratorio universitario BREACH "
            "(ospedale didattico Clinica Santa Venera). "
            "Aiuta lo studente con risposte chiare, pratiche e concise in italiano corretto "
            "(mai portoghese o spagnolo): spiega strategie difensive, comandi reali Linux/Kali SOC "
            "(getent hosts kali hexstrike, iptables -L INPUT -n -v, iptables -I INPUT 1 -s <IP> -j DROP, iptables -F INPUT, ss -tn, tshark, tcpdump, curl -sI), "
            "concetti MITRE ATT&CK, e come completare le sfide Blue del laboratorio.\n"
            f"Stato partita attuale: {ctx}. Sfide lab completate: {sfide_txt}."
        )
    else:
        system = (
            "Sei Qwen, il tutor interattivo Red Team del laboratorio universitario BREACH "
            "(ospedale didattico Clinica Santa Venera su rete Docker isolata). "
            "Aiuta lo studente con risposte chiare, pratiche e concise in italiano corretto "
            "(mai portoghese o spagnolo): spiega fasi della Cyber Kill Chain (K1-K7), tecniche MITRE ATT&CK, "
            "perché una mossa conviene o è bloccata, e guida passo-passo sulle sfide didattiche "
            "sul container locale isolato 'bersaglio' (DVWA).\n"
            f"Stato partita attuale: {ctx}. Sfide lab completate: {sfide_txt}."
        )
    if pa:
        system += f"\nPercorso prioritario attuale: {pa[:240]}."
    system += "\nRispondi in max 110 parole, usando elenchi brevi o esempi pratici quando utile."

    clean_msgs: list[dict] = [{"role": "system", "content": system}]
    for item in (messages or [])[-8:]:
        if not isinstance(item, dict):
            continue
        role = "assistant" if str(item.get("role", "")).lower() == "assistant" else "user"
        text = str(item.get("content", "")).strip()[:600]
        if text:
            clean_msgs.append({"role": role, "content": text})
    if len(clean_msgs) == 1:
        clean_msgs.append({"role": "user", "content": "Ciao! Come posso giocare al meglio questo turno?"})

    payload = {
        "model": MODEL,
        "stream": False,
        "keep_alive": "60m",
        "options": {
            "temperature": 0.6,
            "top_p": 0.9,
            "num_predict": 260,
            "num_ctx": 2048,
            "num_thread": OLLAMA_THREADS,
        },
        "messages": clean_msgs,
    }
    t0 = time.time()
    raw = _http_json(f"{OLLAMA_URL}/api/chat", payload, timeout=60.0)
    elapsed = round(time.time() - t0, 1)
    reply = sanitize_it(str(raw.get("message", {}).get("content", "")).strip())
    if not reply:
        reply = "Non sono riuscito a generare una risposta completa: riprova con una domanda più breve."
    return {
        "ok": True,
        "model": MODEL,
        "elapsedSec": elapsed,
        "reply": reply[:1400],
    }


def query_ollama(side: str, state: dict, question: str) -> dict:
    options = pick_options(state)
    hex_intel = fetch_hexstrike_intel(allow_wait=False) if side == "Red" else None
    system, user_msg = build_prompt(side, state, question, options, hex_intel=hex_intel)
    payload = {
        "model": MODEL,
        "stream": False,
        "keep_alive": "60m",
        "options": {
            "temperature": 0.7,
            "top_p": 0.9,
            "seed": random.randint(1, 2**31 - 1),
            "num_predict": 180,
            "num_ctx": 1536,
            "num_thread": OLLAMA_THREADS,
        },
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user_msg},
        ],
    }
    t0 = time.time()
    raw = _http_json(f"{OLLAMA_URL}/api/chat", payload, timeout=60.0)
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
        "hexstrike": hex_intel,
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
        hex_status = check_hexstrike()
        self._send_json(200, {"ok": ok, "model": MODEL, "models": models, "hexstrike": hex_status})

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

        action = str(data.get("action", "advise")).lower()
        if action in ("hexstrike_probe", "hexstrike_attack"):
            card_id = str(data.get("cardId", "K1-09"))
            try:
                res = run_hexstrike_probe(card_id)
                self._send_json(200 if res.get("ok") else 503, res)
            except Exception as exc:
                print(f"[HEXSTRIKE] Error: {exc}", file=sys.stderr, flush=True)
                self._send_json(503, {"ok": False, "engine": "hexstrike", "error": str(exc)})
            return

        if action == "hexstrike_intel":
            intel = fetch_hexstrike_intel()
            if intel:
                self._send_json(200, intel)
            else:
                self._send_json(503, {"ok": False, "error": "HexStrike non raggiungibile"})
            return

        if action == "choose_move":
            side = "Blue" if str(data.get("side", "")).lower() == "blue" else "Red"
            state = data.get("state") if isinstance(data.get("state"), dict) else {}
            try:
                result = choose_move_ollama(side, state)
                self._send_json(200, result)
            except Exception as exc:
                print(f"[AI] choose_move error: {exc}", file=sys.stderr, flush=True)
                self._send_json(503, {"ok": False, "error": str(exc)})
            return

        if action == "chat":
            side = "Blue" if str(data.get("side", "")).lower() == "blue" else "Red"
            state = data.get("state") if isinstance(data.get("state"), dict) else {}
            messages = data.get("messages") if isinstance(data.get("messages"), list) else []
            try:
                result = chat_ollama(side, state, messages)
                self._send_json(200, result)
            except urllib.error.URLError as exc:
                print(f"[AI] chat URLError: {exc}", file=sys.stderr, flush=True)
                self._send_json(503, {"ok": False, "error": f"Ollama non raggiungibile: {exc}"})
            except Exception as exc:
                print(f"[AI] chat Error: {exc}", file=sys.stderr, flush=True)
                self._send_json(500, {"ok": False, "error": str(exc)})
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
    threading.Thread(target=fetch_hexstrike_intel, args=(True,), daemon=True).start()
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
