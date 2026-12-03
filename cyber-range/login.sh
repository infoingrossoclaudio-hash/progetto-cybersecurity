#!/bin/bash
# Login rapido nel terminale (solo password) compatibile con tutti i browser e iframe.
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
  read -r -s -p "Password (breach): " p || exit 1
  echo ""
  if [ "$p" = "${TTYD_PASS:-breach}" ]; then
    trap - INT TERM TSTP
    exec tmux new -A -s "$SESSION"
  fi
  echo "Password errata."
  sleep 1
done
echo "Troppi tentativi."
exit 1
