#!/usr/bin/env python3
"""
Bridge HTTP minimale per il laboratorio didattico BREACH.
Riceve l'ID della carta giocata in BREACH e invia nella sessione tmux locale
un comando didattico sicuro predefinito (whitelist lato server, nessuna shell arbitraria).
"""
import json
import os
import subprocess
from http.server import BaseHTTPRequestHandler, HTTPServer

TEAM = os.environ.get("BREACH_TEAM", "RED").upper()
SESSION = "blue" if TEAM == "BLUE" else "lab"
PORT = int(os.environ.get("BRIDGE_PORT", "7684" if TEAM == "BLUE" else "7683"))
TOKEN = os.environ.get("TTYD_PASS", "breach")

RED_MAP = {
    "K1-08": "dig bersaglio +short && ping -c 2 bersaglio",
    "K1-09": "nmap -sV -p 80,443,22,3306 bersaglio",
    "K1-10": "whatweb http://bersaglio && curl -sI http://bersaglio/login.php | head -n 10",
    "K1-12": "nikto -h http://bersaglio -Tuning 1 -maxtime 10s",
}

RED_PHASE_DEFAULT = {
    "K1": "nmap -F bersaglio",
    "K2": "ls -la /usr/share/metasploit-framework/modules/auxiliary/scanner/http/ | head -n 12",
    "K3": "curl -sI http://bersaglio/login.php | head -n 10",
    "K4": "nmap -sV -p 80 bersaglio",
    "K5": "curl -s -o /dev/null -w 'HTTP %{http_code} da bersaglio (%{time_total}s)\\n' http://bersaglio/",
    "K6": "ping -c 2 bersaglio",
    "K7": "curl -s http://bersaglio/login.php | grep -i title",
}

BLUE_BAN_CARDS = {"BP-04", "BP-05", "BR-01", "BR-02"}
BLUE_UNBAN_CARDS = {"BR-05", "BR-06"}


def resolve_command(card_id: str) -> str:
    cid = (card_id or "").strip().upper()
    if TEAM == "BLUE":
        if cid in BLUE_BAN_CARDS:
            return f"echo '=== [BREACH BLUE] Carta {cid}: contenimento attivo ===' && ban-red"
        if cid in BLUE_UNBAN_CARDS:
            return f"echo '=== [BREACH BLUE] Carta {cid}: ripristino servizi ===' && unban-red"
        return f"echo '=== [BREACH BLUE] Carta {cid}: monitoraggio SOC ===' && soc-status"

    base = RED_MAP.get(cid)
    if not base:
        prefix = cid.split("-")[0]
        base = RED_PHASE_DEFAULT.get(prefix, "nmap -sV -p 80 bersaglio")
    return f"echo '=== [BREACH RED] Carta {cid} ===' && {base}"


def send_to_tmux(cmd: str) -> None:
    has = subprocess.run(["tmux", "has-session", "-t", SESSION], capture_output=True)
    if has.returncode != 0:
        subprocess.run(["tmux", "new-session", "-d", "-s", SESSION], check=False)
    subprocess.run(["tmux", "send-keys", "-t", SESSION, cmd, "C-m"], check=False)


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
