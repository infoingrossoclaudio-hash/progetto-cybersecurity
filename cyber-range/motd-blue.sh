#!/bin/sh
# Messaggio di benvenuto per la postazione Blue Team (SOC live).
cat <<'BANNER'

  ██  BREACH — BLUE TEAM (SOC DIFESA LIVE)  ██
  Sei collegato alla scheda di rete del bersaglio (DVWA).
  Osserva gli attacchi di Red Team in tempo reale e rispondi con il firewall!

  Comandi reali Blue Team (Linux / Kali SOC):
    getent hosts kali hexstrike                                  # IP reali attaccanti nella rete lab
    iptables -L INPUT -n -v --line-numbers                       # stato regole firewall attive
    ss -tn '( sport = :80 or dport = :80 )'                      # connessioni TCP attive sulla porta 80
    tshark -l -i any -f "tcp port 80" -Y "http.request" -T fields -e ip.src -e http.request.method -e http.request.uri
    tcpdump -i any -nn -l 'not port 7682'                        # cattura pacchetti live sul bersaglio
    iptables -I INPUT 1 -s <IP> -j DROP                          # BLOCCA l'IP ostile sul firewall
    iptables -F INPUT                                            # ripristina (svuota) le regole INPUT
    curl -sI http://127.0.0.1/login.php                          # audit intestazioni e cookie HTTP locali

BANNER
