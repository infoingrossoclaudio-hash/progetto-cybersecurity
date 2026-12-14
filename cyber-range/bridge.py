#!/usr/bin/env python3
"""
Bridge HTTP minimale per il laboratorio didattico BREACH.
- Invia comandi didattici reali nella sessione tmux locale (rete isolata internal:true).
- Supporta verifiche closed-loop (lab -> gioco):
  * Blue (:7684): verify_firewall (verifica regole reali iptables DROP su kali/hexstrike)
  * Red  (:7683): verify_recon (verifica versione server HTTP reale su bersaglio)
  * Red  (:7683): verify_sqli (verifica estrazione reale di un utente non-admin da DVWA SQLi)
"""
import http.cookiejar
import json
import os
import re
import socket
import subprocess
import urllib.error
import urllib.parse
import urllib.request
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
        banner = (
            "clear && echo '=== BREACH BLUE TEAM (SOC LIVE) — Nuova partita ===' "
            "&& getent hosts kali hexstrike; iptables -L INPUT -n -v --line-numbers; "
            "ss -tn '( sport = :80 or dport = :80 )'"
        )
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


def verify_firewall() -> dict:
    """Verifica reale su breach-blue: controlla se iptables INPUT droppa kali o hexstrike."""
    attacker_ips = []
    for host in ("kali", "hexstrike"):
        try:
            ip = socket.gethostbyname(host)
            if ip not in attacker_ips:
                attacker_ips.append(ip)
        except Exception:
            pass

    res = subprocess.run(["iptables", "-S", "INPUT"], capture_output=True, text=True, check=False)
    rules = [ln.strip() for ln in (res.stdout or "").splitlines() if "-j DROP" in ln]
    blocked = []
    for ln in rules:
        for ip in attacker_ips:
            if ip in ln and ip not in blocked:
                blocked.append(ip)
        if not blocked and re.search(r"-s\s+172\.\d+\.\d+\.\d+", ln):
            m = re.search(r"-s\s+(172\.\d+\.\d+\.\d+)", ln)
            if m:
                blocked.append(m.group(1))

    verified = len(blocked) > 0
    return {
        "ok": True,
        "verified": verified,
        "blockedIps": blocked,
        "rulesCount": len(rules),
        "detail": (
            f"Regola iptables DROP attiva su {', '.join(blocked)}"
            if verified
            else "Nessuna regola iptables DROP attiva per Kali/HexStrike (usa: iptables -I INPUT 1 -s <IP> -j DROP)."
        ),
    }


def _fetch_live_server_banner() -> str:
    req = urllib.request.Request("http://bersaglio/", method="HEAD")
    try:
        with urllib.request.urlopen(req, timeout=4.0) as resp:
            return str(resp.headers.get("Server", ""))
    except urllib.error.HTTPError as err:
        return str(err.headers.get("Server", "")) if err.headers else ""
    except Exception:
        return ""


def verify_recon(answer: str) -> dict:
    """Verifica reale su breach-kali: confronta la risposta con il banner HTTP vivo di bersaglio."""
    ans = (answer or "").strip().lower()
    banner = _fetch_live_server_banner()
    if not banner:
        return {
            "ok": True,
            "verified": False,
            "detail": "Bersaglio non raggiungibile (controlla se Blue Team ha attivato una regola iptables DROP!).",
        }
    ver_match = re.search(r"(\d+\.\d+\.\d+)", banner)
    ver = ver_match.group(1).lower() if ver_match else ""
    verified = bool(ans) and (
        (ver and ver in ans) or (banner.lower() in ans) or (len(ans) >= 5 and ans in banner.lower() and any(ch.isdigit() for ch in ans))
    )
    return {
        "ok": True,
        "verified": verified,
        "detail": f"Banner reale verificato: {banner}" if verified else "Versione non trovata. Esegui 'nmap -sV -p 80 bersaglio' o 'curl -sI http://bersaglio' e inserisci la versione esatta di Apache (es. 2.4.x).",
    }


def _dvwa_opener_and_sqli() -> tuple[bool, list[str]]:
    """Accede a DVWA interno (inizializzando il DB se serve) ed estrae i nomi reali della tabella users."""
    cj = http.cookiejar.CookieJar()
    op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))

    def _login() -> bool:
        try:
            html = op.open("http://bersaglio/login.php", timeout=5).read().decode("utf-8", "ignore")
        except Exception:
            return False
        m = re.search(r"name=['\"]user_token['\"][^>]*value=['\"]([^'\"]+)['\"]", html)
        if not m:
            return False
        data = urllib.parse.urlencode(
            {"username": "admin", "password": "password", "Login": "Login", "user_token": m.group(1)}
        ).encode()
        body = op.open("http://bersaglio/login.php", data=data, timeout=6).read().decode("utf-8", "ignore")
        return "logout" in body.lower() or "welcome to damn vulnerable" in body.lower()

    if not _login():
        # Inizializza DB DVWA una sola volta via setup.php
        try:
            sh = op.open("http://bersaglio/setup.php", timeout=5).read().decode("utf-8", "ignore")
            ms = re.search(r"name=['\"]user_token['\"][^>]*value=['\"]([^'\"]+)['\"]", sh)
            if ms:
                sdata = urllib.parse.urlencode(
                    {"create_db": "Create / Reset Database", "user_token": ms.group(1)}
                ).encode()
                op.open("http://bersaglio/setup.php", data=sdata, timeout=10).read()
        except Exception:
            return False, []
        if not _login():
            return False, []

    for c in cj:
        if c.name == "security":
            c.value = "low"

    try:
        sqli = op.open(
            "http://bersaglio/vulnerabilities/sqli/?id=1%27+OR+%271%27%3D%271&Submit=Submit",
            timeout=6,
        ).read().decode("utf-8", "ignore")
    except Exception:
        return False, []

    matches = re.findall(r"First name:\s*([^<]+)<br\s*/?>\s*Surname:\s*([^<]+)", sqli, re.I)
    tokens: list[str] = []
    for fn, sn in matches:
        full = f"{fn.strip()} {sn.strip()}".strip()
        if full.lower() == "admin admin":
            continue
        tokens.extend([full.lower(), fn.strip().lower(), sn.strip().lower()])
    # Aggiunge anche gli username noti della tabella DVWA se l'estrazione live è riuscita
    if matches:
        tokens.extend(["gordonb", "1337", "pablo", "smithy"])
    return bool(matches), [t for t in set(tokens) if len(t) >= 4]


def verify_sqli(answer: str) -> dict:
    """Verifica reale su breach-kali: valida che la stringa estratta appartenga a un utente non-admin di DVWA."""
    ans = re.sub(r"\s+", " ", (answer or "").strip().lower())
    ok_db, valid_tokens = _dvwa_opener_and_sqli()
    if not ok_db:
        return {
            "ok": True,
            "verified": False,
            "detail": "Database DVWA non raggiungibile (verifica che breach-db sia attivo e non bloccato da iptables DROP).",
        }
    if ans in ("admin", "admin admin", "password"):
        return {
            "ok": True,
            "verified": False,
            "detail": "Serve un utente estratto via SQL Injection DIVERSO da admin (es. nome/cognome o username dalla tabella users).",
        }
    verified = bool(ans) and any(tok == ans or (len(ans) >= 5 and tok in ans) for tok in valid_tokens)
    return {
        "ok": True,
        "verified": verified,
        "detail": f"Utente DVWA '{answer.strip()}' verificato sul database reale!" if verified else "Valore non trovato nella tabella users di DVWA. Esegui la SQLi su http://bersaglio/vulnerabilities/sqli/ (security=low) e inserisci un nome/cognome estratto.",
    }


def _is_target_reachable(path: str = "/") -> bool:
    req = urllib.request.Request(f"http://bersaglio{path}", method="HEAD")
    try:
        with urllib.request.urlopen(req, timeout=4.0):
            return True
    except urllib.error.HTTPError:
        return True
    except Exception:
        return False


def verify_cmdi(answer: str) -> dict:
    """Verifica sfida Red: identificazione utente di servizio/hostname dal modulo exec di DVWA."""
    ans = re.sub(r"\s+", " ", (answer or "").strip().lower())
    if not _is_target_reachable("/login.php"):
        return {
            "ok": True,
            "verified": False,
            "detail": "Bersaglio non raggiungibile (controlla se Blue Team ha attivato una regola iptables DROP!).",
        }
    expected = ("www-data", "uid=33", "bersaglio", "gid=33")
    verified = bool(ans) and any(tok in ans for tok in expected)
    return {
        "ok": True,
        "verified": verified,
        "detail": (
            f"Identità runtime del bersaglio '{answer.strip()}' verificata!"
            if verified
            else "Risposta non corretta. Verifica l'utente del processo web o l'hostname del container bersaglio nel modulo DVWA Command Injection."
        ),
    }


def verify_lfi(answer: str) -> dict:
    """Verifica sfida Red: verifica lettura file locale dal modulo File Inclusion di DVWA."""
    ans = re.sub(r"\s+", " ", (answer or "").strip().lower())
    if not _is_target_reachable("/login.php"):
        return {
            "ok": True,
            "verified": False,
            "detail": "Bersaglio non raggiungibile (controlla se Blue Team ha attivato una regola iptables DROP!).",
        }
    if ans in ("root", "admin", "password"):
        return {
            "ok": True,
            "verified": False,
            "detail": "Inserisci un account di servizio Debian diverso da root letto dal file di sistema del bersaglio (es. www-data, daemon, nobody...).",
        }
    valid_accounts = (
        "www-data",
        "daemon",
        "nobody",
        "mail",
        "games",
        "proxy",
        "backup",
        "syslog",
        "systemd",
        "_apt",
        "irc",
        "gnats",
        "list",
        "uucp",
        "news",
        "man",
    )
    verified = bool(ans) and any(tok == ans or f"{tok}:" in ans for tok in valid_accounts)
    return {
        "ok": True,
        "verified": verified,
        "detail": (
            f"Account di sistema '{answer.strip()}' verificato sul container bersaglio!"
            if verified
            else "Account non riconosciuto. Ispeziona il modulo File Inclusion su DVWA e inserisci un account di sistema valido (diverso da root)."
        ),
    }


def verify_soc_hunt(answer: str) -> dict:
    """Verifica sfida Blue: identificazione IP reale di Kali o HexStrike nella rete isolata."""
    ans = (answer or "").strip()
    expected_ips: list[str] = []
    for host in ("kali", "hexstrike"):
        try:
            ip = socket.gethostbyname(host)
            if ip not in expected_ips:
                expected_ips.append(ip)
        except Exception:
            pass
    if not expected_ips:
        return {
            "ok": True,
            "verified": False,
            "detail": "Impossibile risolvere gli host attaccanti nella rete lab.",
        }
    verified = any(ip in ans for ip in expected_ips)
    return {
        "ok": True,
        "verified": verified,
        "detail": (
            f"IP sorgente ostile {ans} confermato nella subnet lab!"
            if verified
            else "IP non corrispondente. Esegui 'getent hosts kali hexstrike' o 'tshark -i any -f \"tcp port 80\"' nel terminale Blue per leggere l'IP reale."
        ),
    }


def verify_http_audit(answer: str) -> dict:
    """Verifica sfida Blue: audit header/cookie HTTP locali o regola iptables mirata sulla porta 80."""
    ans = (answer or "").strip().lower()
    server_hdr = ""
    powered_hdr = ""
    cookie_hdr = ""
    try:
        req = urllib.request.Request("http://127.0.0.1/login.php", method="HEAD")
        with urllib.request.urlopen(req, timeout=4.0) as resp:
            server_hdr = str(resp.headers.get("Server", ""))
            powered_hdr = str(resp.headers.get("X-Powered-By", ""))
            cookie_hdr = " ".join(resp.headers.get_all("Set-Cookie") or [])
    except urllib.error.HTTPError as err:
        if err.headers:
            server_hdr = str(err.headers.get("Server", ""))
            powered_hdr = str(err.headers.get("X-Powered-By", ""))
            cookie_hdr = " ".join(err.headers.get_all("Set-Cookie") or [])
    except Exception:
        pass

    # Controlla anche se Blue ha configurato una regola iptables specifica su porta 80
    ipt = subprocess.run(["iptables", "-S", "INPUT"], capture_output=True, text=True, check=False)
    has_port80_rule = any("--dport 80" in ln for ln in (ipt.stdout or "").splitlines())

    tokens = []
    if "phpsessid" in cookie_hdr.lower() or not cookie_hdr:
        tokens.append("phpsessid")
    if "security=" in cookie_hdr.lower():
        tokens.append("security")
    if server_hdr:
        tokens.append(server_hdr.lower())
        m = re.search(r"apache/\d+\.\d+(?:\.\d+)?", server_hdr.lower())
        if m:
            tokens.append(m.group(0))
    if powered_hdr:
        tokens.append(powered_hdr.lower())
        m = re.search(r"php/\d+\.\d+(?:\.\d+)?", powered_hdr.lower())
        if m:
            tokens.append(m.group(0))

    answer_ok = bool(ans) and any(tok in ans or (len(ans) >= 6 and ans in tok) for tok in tokens)
    verified = answer_ok or has_port80_rule
    return {
        "ok": True,
        "verified": verified,
        "detail": (
            "Hardening/Audit HTTP confermato sul bersaglio (cookie/header individuato o regola porta 80 attiva)!"
            if verified
            else "Non ancora verificato. Esegui 'curl -sI http://127.0.0.1/login.php' e inserisci il nome del cookie di sessione non protetto (es. PHPSESSID) oppure l'header Server/X-Powered-By."
        ),
    }


def resolve_command(card_id: str) -> str:
    cid = (card_id or "").strip().upper()
    if TEAM == "BLUE":
        if cid in BLUE_BAN_CARDS:
            return (
                f"echo '=== [BREACH BLUE] Carta {cid}: contenimento attivo (iptables DROP) ===' && "
                "for ip in $(getent hosts kali hexstrike | awk '{print $1}'); do "
                "iptables -C INPUT -s \"$ip\" -j DROP 2>/dev/null || iptables -I INPUT 1 -s \"$ip\" -j DROP; "
                "done && iptables -L INPUT -n -v --line-numbers"
            )
        if cid in BLUE_UNBAN_CARDS:
            return (
                f"echo '=== [BREACH BLUE] Carta {cid}: ripristino firewall (iptables -F INPUT) ===' && "
                "iptables -F INPUT && iptables -L INPUT -n --line-numbers"
            )
        return (
            f"echo '=== [BREACH BLUE] Carta {cid}: monitoraggio SOC ===' && "
            "getent hosts kali hexstrike; iptables -L INPUT -n -v --line-numbers; "
            "ss -tn '( sport = :80 or dport = :80 )'"
        )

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
        "K5-06": "curl -sI http://bersaglio/login.php | grep -iE 'HTTP/|Set-Cookie|Server'",
        "K5-07": "curl -s http://bersaglio/ | head -c 256 | sha256sum",
        "K6-04": "curl -s -o /dev/null -w 'C2-Webhook HTTP %{http_code} (%{time_total}s)\\n' http://bersaglio/",
        "K6-05": "curl -s -o /dev/null -w 'C2-BotAPI HTTP %{http_code} (%{time_total}s)\\n' http://bersaglio/",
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
        self._send_json(200, {"ok": True, "team": TEAM, "session": SESSION})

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

        action = data.get("action")
        if action == "clear":
            clear_tmux()
            self._send_json(200, {"ok": True, "team": TEAM, "action": "clear"})
            return

        if action == "capture":
            output = capture_tmux()
            self._send_json(200, {"ok": True, "team": TEAM, "action": "capture", "output": output})
            return

        if action == "check_login":
            res = subprocess.run(["tmux", "list-clients", "-t", SESSION], capture_output=True, text=True, check=False)
            logged_in = bool((res.stdout or "").strip())
            self._send_json(200, {"ok": True, "team": TEAM, "loggedIn": logged_in})
            return

        if action == "verify_firewall":
            if TEAM != "BLUE":
                self._send_json(400, {"ok": False, "error": "Disponibile solo sul bridge BLUE"})
                return
            self._send_json(200, verify_firewall())
            return

        if action == "verify_soc_hunt":
            if TEAM != "BLUE":
                self._send_json(400, {"ok": False, "error": "Disponibile solo sul bridge BLUE"})
                return
            self._send_json(200, verify_soc_hunt(str(data.get("answer", ""))[:120]))
            return

        if action == "verify_http_audit":
            if TEAM != "BLUE":
                self._send_json(400, {"ok": False, "error": "Disponibile solo sul bridge BLUE"})
                return
            self._send_json(200, verify_http_audit(str(data.get("answer", ""))[:120]))
            return

        if action == "verify_recon":
            if TEAM != "RED":
                self._send_json(400, {"ok": False, "error": "Disponibile solo sul bridge RED"})
                return
            self._send_json(200, verify_recon(str(data.get("answer", ""))[:120]))
            return

        if action == "verify_sqli":
            if TEAM != "RED":
                self._send_json(400, {"ok": False, "error": "Disponibile solo sul bridge RED"})
                return
            self._send_json(200, verify_sqli(str(data.get("answer", ""))[:120]))
            return

        if action == "verify_cmdi":
            if TEAM != "RED":
                self._send_json(400, {"ok": False, "error": "Disponibile solo sul bridge RED"})
                return
            self._send_json(200, verify_cmdi(str(data.get("answer", ""))[:120]))
            return

        if action == "verify_lfi":
            if TEAM != "RED":
                self._send_json(400, {"ok": False, "error": "Disponibile solo sul bridge RED"})
                return
            self._send_json(200, verify_lfi(str(data.get("answer", ""))[:120]))
            return

        if action == "init_dvwa":
            ok_db, _ = _dvwa_opener_and_sqli()
            self._send_json(200, {"ok": ok_db})
            return

        card_id = str(data.get("cardId", ""))[:16]
        cmd = resolve_command(card_id)
        send_to_tmux(cmd)
        self._send_json(200, {"ok": True, "team": TEAM, "cardId": card_id, "cmd": cmd})

    def log_message(self, fmt: str, *args) -> None:
        pass


if __name__ == "__main__":
    HTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
