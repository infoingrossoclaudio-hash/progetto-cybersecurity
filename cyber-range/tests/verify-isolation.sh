#!/usr/bin/env bash
# Verifica automatizzata e riproducibile delle proprietà di isolamento e sicurezza
# del cyber range BREACH (Kali, DVWA, Blue SOC, HexStrike AI, ai_advisor).
set -euo pipefail

TOKEN="${TTYD_PASS:-breach}"
PASS=0
FAIL=0

ok()   { echo "[PASS] $1"; PASS=$((PASS + 1)); }
fail() { echo "[FAIL] $1"; FAIL=$((FAIL + 1)); }

echo "=== BREACH Cyber Range — Security & Isolation Verification ==="
date -u +"Timestamp UTC: %Y-%m-%dT%H:%M:%SZ"
echo ""

# T1: Kali raggiunge bersaglio ma NON raggiunge Internet
KALI_DVWA="$(sudo docker exec breach-kali curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://bersaglio/ || echo 000)"
if [ "$KALI_DVWA" = "200" ] || [ "$KALI_DVWA" = "302" ]; then
  if sudo docker exec breach-kali curl -s --max-time 3 https://1.1.1.1 >/dev/null 2>&1; then
    fail "T1: breach-kali raggiunge Internet (atteso internal: true)"
  else
    ok "T1: breach-kali raggiunge bersaglio (HTTP ${KALI_DVWA}) e ha zero uscita Internet"
  fi
else
  fail "T1: breach-kali non raggiunge bersaglio (HTTP ${KALI_DVWA})"
fi

# T2: HexStrike raggiunge bersaglio ma NON raggiunge Internet
HEX_DVWA="$(sudo docker exec breach-hexstrike curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://bersaglio/ || echo 000)"
if [ "$HEX_DVWA" = "200" ] || [ "$HEX_DVWA" = "302" ]; then
  if sudo docker exec breach-hexstrike curl -s --max-time 3 https://1.1.1.1 >/dev/null 2>&1; then
    fail "T2: breach-hexstrike raggiunge Internet (atteso internal: true)"
  else
    ok "T2: breach-hexstrike raggiunge bersaglio (HTTP ${HEX_DVWA}) e ha zero uscita Internet"
  fi
else
  fail "T2: breach-hexstrike non raggiunge bersaglio (HTTP ${HEX_DVWA})"
fi

# T3: Blue iptables DROP blocca sia Kali sia HexStrike, e iptables -F INPUT ripristina entrambi
sudo docker exec breach-blue sh -c "for ip in \$(getent hosts kali hexstrike | awk '{print \$1}'); do iptables -I INPUT 1 -s \"\$ip\" -j DROP; done" >/dev/null
KALI_BLOCKED=0
sudo docker exec breach-kali ping -c 1 -W 2 bersaglio >/dev/null 2>&1 || KALI_BLOCKED=1
HEX_BLOCKED="$(curl -s -X POST http://127.0.0.1:7685 -H 'Content-Type: application/json' \
  -d "{\"token\":\"${TOKEN}\",\"action\":\"hexstrike_probe\",\"cardId\":\"K1-09\"}" \
  | python3 -c 'import sys,json; d=json.load(sys.stdin); print("1" if d.get("blocked") else "0")' 2>/dev/null || echo 0)"
sudo docker exec breach-blue iptables -F INPUT >/dev/null
HEX_RESTORED="$(curl -s -X POST http://127.0.0.1:7685 -H 'Content-Type: application/json' \
  -d "{\"token\":\"${TOKEN}\",\"action\":\"hexstrike_probe\",\"cardId\":\"K1-09\"}" \
  | python3 -c 'import sys,json; d=json.load(sys.stdin); print("1" if (d.get("ok") and not d.get("blocked")) else "0")' 2>/dev/null || echo 0)"

if [ "$KALI_BLOCKED" = "1" ] && [ "$HEX_BLOCKED" = "1" ] && [ "$HEX_RESTORED" = "1" ]; then
  ok "T3: iptables DROP blocca realmente Kali e HexStrike, iptables -F INPUT ripristina"
else
  fail "T3: blocco/ripristino iptables parziale (kali_blocked=${KALI_BLOCKED}, hex_blocked=${HEX_BLOCKED}, hex_restored=${HEX_RESTORED})"
fi

# T4: Enforcement token su /api/red, /api/blue, /api/ai (token errato -> 403)
C_RED="$(curl -s -o /dev/null -w '%{http_code}' -X POST http://127.0.0.1:7683 -H 'Content-Type: application/json' -d '{"token":"wrong","cardId":"K1-09"}')"
C_BLUE="$(curl -s -o /dev/null -w '%{http_code}' -X POST http://127.0.0.1:7684 -H 'Content-Type: application/json' -d '{"token":"wrong","cardId":"BP-04"}')"
C_AI="$(curl -s -o /dev/null -w '%{http_code}' -X POST http://127.0.0.1:7685 -H 'Content-Type: application/json' -d '{"token":"wrong","action":"hexstrike_probe","cardId":"K1-09"}')"
if [ "$C_RED" = "403" ] && [ "$C_BLUE" = "403" ] && [ "$C_AI" = "403" ]; then
  ok "T4: token enforcement verificato (403 su :7683, :7684, :7685 con token errato)"
else
  fail "T4: token enforcement fallito (red=${C_RED}, blue=${C_BLUE}, ai=${C_AI})"
fi

# T5: Porta 8888 (HexStrike) legata solo a 127.0.0.1 e mai esposta su Tailscale Funnel
BIND_8888="$(ss -tlnH 'sport = :8888' 2>/dev/null || true)"
PUBLIC_8888=0
if echo "$BIND_8888" | grep -qE '0\.0\.0\.0:8888|\*:8888|\[::\]:8888'; then
  PUBLIC_8888=1
fi
FUNNEL_8888=0
if command -v tailscale >/dev/null 2>&1; then
  if sudo tailscale funnel status 2>/dev/null | grep ':8888' | grep -qi 'funnel on'; then
    FUNNEL_8888=1
  fi
fi
if [ -n "$BIND_8888" ] && [ "$PUBLIC_8888" = "0" ] && [ "$FUNNEL_8888" = "0" ]; then
  ok "T5: porta :8888 (HexStrike) vincolata a 127.0.0.1 e non esposta su Tailscale Funnel"
else
  fail "T5: esposizione :8888 non conforme (bind='${BIND_8888}', public=${PUBLIC_8888}, funnel=${FUNNEL_8888})"
fi

echo ""
echo "=== Riepilogo: ${PASS} PASS, ${FAIL} FAIL ==="
[ "$FAIL" = "0" ]
