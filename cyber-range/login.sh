#!/bin/bash
# Login interattivo nel terminale per compatibilità con tutti i browser
# (incluso Safari, che non invia HTTP Basic Auth sui WebSocket wss://).
trap 'exit 1' INT TERM TSTP
clear
echo "=========================================="
echo "   BREACH CYBER RANGE — Terminale Kali    "
echo "=========================================="
echo ""
for i in 1 2 3; do
  read -r -p "Username: " u || exit 1
  read -r -s -p "Password: " p || exit 1
  echo ""
  if [ "$u" = "${TTYD_USER:-studente}" ] && [ "$p" = "${TTYD_PASS:-breach}" ]; then
    trap - INT TERM TSTP
    exec tmux new -A -s lab
  fi
  echo "Credenziali errate."
  sleep 1
done
echo "Troppi tentativi."
exit 1
