#!/bin/bash
# Login interattivo nel terminale per compatibilità con tutti i browser
# (incluso Safari, che non invia HTTP Basic Auth sui WebSocket wss://).
trap 'exit 1' INT TERM TSTP
clear
TEAM="${BREACH_TEAM:-RED}"
if [ "$TEAM" = "BLUE" ]; then
  echo "=============================================="
  echo "   BREACH CYBER RANGE — BLUE TEAM (SOC LIVE)  "
  echo "=============================================="
  SESSION="blue"
else
  echo "=============================================="
  echo "   BREACH CYBER RANGE — RED TEAM (KALI + MSF) "
  echo "=============================================="
  SESSION="lab"
fi
echo ""
for i in 1 2 3; do
  read -r -p "Username: " u || exit 1
  read -r -s -p "Password: " p || exit 1
  echo ""
  VALID_USER="${TTYD_USER:-studente}"
  if { [ "$u" = "$VALID_USER" ] || { [ "$TEAM" = "BLUE" ] && [ "$u" = "difensore" ]; }; } && [ "$p" = "${TTYD_PASS:-breach}" ]; then
    trap - INT TERM TSTP
    exec tmux new -A -s "$SESSION"
  fi
  echo "Credenziali errate."
  sleep 1
done
echo "Troppi tentativi."
exit 1
