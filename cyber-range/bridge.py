#!/usr/bin/env python3
"""
Bridge HTTP minimale per il laboratorio didattico BREACH.
Riceve l'ID della carta giocata in BREACH (o 'clear'/'capture') e invia
nella sessione tmux locale comandi didattici reali nella rete isolata internal:true.
"""
import json
import os
import socket
import subprocess
from http.server import BaseHTTPRequestHandler, HTTPServer

TEAM = os.environ.get("BREACH_TEAM", "RED").upper()
SESSION = "blue" if TEAM == "BLUE" else "lab"
PORT = int(os.environ.get("BRIDGE_PORT", "7684" if TEAM == "BLUE" else "7683"))
TOKEN = os.environ.get("TTYD_PASS", "breach")

BLUE_BAN_CARDS = {"BP-04", "BP-05", "BR-01", "BR-02"}
BLUE_UNBAN_CARDS = {"BR-05", "BR-06"}


def target_subnet() -> str:
    try:
        ip = socket.gethostbyname("bersaglio")
        parts = ip.split(".")
        if len(parts) == 4:
            return f"{parts[0]}.{parts[1]}.{parts[2]}.0/24"
    except Exception:
        pass
    return "172.18.0.0/24"


def dirb_cmd() -> str:
    for wl in ("/usr/share/dirb/wordlists/small.txt", "/usr/share/wordlists/dirb/small.txt"):
        if os.path.exists(wl):
            return f"timeout 8 dirb http://bersaglio {wl} -S -r"
    return "whatweb -v http://bersaglio"


def ensure_session() -> None:
    has = subprocess.run(["tmux", "has-session", "-t", SESSION], capture_output=True)
    if has.returncode != 0:
        subprocess.run(["tmux", "new-session", "-d", "-s", SESSION], check=False)


def send_to_tmux(cmd: str) -> None:
    ensure_session()
    subprocess.run(["tmux", "send-keys", "-t", SESSION, cmd, "C-m"], check=False)


def clear_tmux() -> None:
    ensure_session()
    subprocess.run(["tmux", "send-keys", "-t", SESSION, "C-c"], check=False)
    if TEAM == "BLUE":
        subprocess.run(["iptables", "-F", "INPUT"], check=False, capture_output=True)
        banner = "clear && echo '=== BREACH BLUE TEAM (SOC LIVE) — Nuova partita ===' && soc-status"
    else:
        banner = "clear && echo '=== BREACH RED TEAM (KALI + MSF) — Nuova partita ==='"
    subprocess.run(["tmux", "send-keys", "-t", SESSION, banner, "C-m"], check=False)
    subprocess.run(["tmux", "clear-history", "-t", SESSION], check=False)


def capture_tmux() -> str:
    ensure_session()
    res = subprocess.run(
        ["tmux", "capture-pane", "-t", SESSION, "-p", "-S", "-400"],
        capture_output=True,
        text=True,
        check=False,
    )
    lines = (res.stdout or "").splitlines()
    while lines and not lines[-1].strip():
        lines.pop()
    return "\n".join(lines[-250:])


def resolve_command(card_id: str) -> str:
    cid = (card_id or "").strip().upper()
    if TEAM == "BLUE":
        if cid in BLUE_BAN_CARDS:
            return f"echo '=== [BREACH BLUE] Carta {cid}: contenimento attivo ===' && ban-red"
        if cid in BLUE_UNBAN_CARDS:
            return f"echo '=== [BREACH BLUE] Carta {cid}: ripristino servizi ===' && unban-red"
        return f"echo '=== [BREACH BLUE] Carta {cid}: monitoraggio SOC ===' && soc-status"

    subnet = target_subnet()
    red_map = {
        "K1-01": f"nmap -sn {subnet}",
        "K1-02": f"nmap -sn {subnet}",
        "K1-03": f"nmap -sn {subnet}",
        "K1-04": f"nmap -sn {subnet}",
        "K1-08": f"dig +short bersaglio && nmap -sn {subnet}",
        "K1-09": "nmap -A -p 80,443,22,445 bersaglio",
        "K1-10": dirb_cmd(),
        "K1-11": "whatweb -v http://bersaglio",
        "K1-12": "nikto -h http://bersaglio -Tuning 1 -maxtime 12s",
    }
    red_phase_default = {
        "K1": f"nmap -sn {subnet} && whatweb http://bersaglio",
        "K2": "msfconsole -q -x 'search name:http_version; exit'",
        "K3": "curl -sI http://bersaglio/login.php | head -n 12",
        "K4": "msfconsole -q -x 'use auxiliary/scanner/http/http_version; set RHOSTS bersaglio; run; exit'",
        "K5": "nmap --script http-headers,http-title -p 80 bersaglio",
        "K6": "ping -c 3 bersaglio",
        "K7": "curl -s -o /dev/null -w 'HTTP %{http_code} da bersaglio (%{time_total}s)\\n' http://bersaglio/",
    }

    base = red_map.get(cid)
    if not base:
        prefix = cid.split("-")[0]
        base = red_phase_default.get(prefix, "nmap -A -p 80 bersaglio")
    return f"echo '=== [BREACH RED] Carta {cid} ===' && {base}"


class Handler(BaseHTTPRequestHandler):
    def _cors(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self) -> None:
        body = json.dumps({"ok": True, "team": TEAM, "session": SESSION}).encode()
        self.send_response(200)
        self._cors()
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self) -> None:
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(min(length, 4096))
        try:
            data = json.loads(raw.decode("utf-8"))
        except Exception:
            self.send_response(400)
            self._cors()
            self.end_headers()
            return

        if data.get("token") != TOKEN:
            self.send_response(403)
            self._cors()
            self.end_headers()
            return

        if data.get("action") == "clear":
            clear_tmux()
            body = json.dumps({"ok": True, "team": TEAM, "action": "clear"}).encode()
            self.send_response(200)
            self._cors()
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if data.get("action") == "capture":
            output = capture_tmux()
            body = json.dumps({"ok": True, "team": TEAM, "action": "capture", "output": output}).encode()
            self.send_response(200)
            self._cors()
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        card_id = str(data.get("cardId", ""))[:16]
        cmd = resolve_command(card_id)
        send_to_tmux(cmd)

        body = json.dumps({"ok": True, "team": TEAM, "cardId": card_id, "cmd": cmd}).encode()
        self.send_response(200)
        self._cors()
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt: str, *args) -> None:
        pass


if __name__ == "__main__":
    HTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
