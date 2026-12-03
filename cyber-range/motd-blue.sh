#!/bin/sh
# Messaggio di benvenuto per la postazione Blue Team (SOC live).
cat <<'BANNER'

  ██  BREACH — BLUE TEAM (SOC DIFESA LIVE)  ██
  Sei collegato alla scheda di rete del bersaglio (DVWA).
  Osserva gli attacchi di Red Team in tempo reale e rispondi con il firewall!

  Comandi rapidi Blue Team:
    soc-http      # richieste HTTP in diretta (sqlmap, nikto, hydra, dirb...)
    soc-net       # pacchetti live sul bersaglio (nmap, ping, shell...)
    soc-status    # connessioni attive e regole firewall
    ban-red       # BLOCCA subito l'IP di Red Team (iptables DROP)
    unban-red     # sblocca il firewall per il round successivo

BANNER
