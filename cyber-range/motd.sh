#!/bin/sh
# Messaggio che compare all'apertura del terminale Kali del laboratorio.
cat <<'BANNER'

  ██  BREACH — RED TEAM (KALI + METASPLOIT)  ██
  Ambiente didattico isolato. Si attacca SOLO il bersaglio del laboratorio.
  Questa Kali NON può raggiungere Internet: non puoi attaccare siti esterni.

  Bersaglio:  bersaglio   (DVWA, app web volutamente vulnerabile)
  Comandi rapidi Red Team:
    ping -c1 bersaglio         # verifica raggiungibilità
    nmap -sV bersaglio         # fase 1: ricognizione porte/servizi
    nikto -h http://bersaglio  # scansione vulnerabilità web
    msfconsole                 # avvia Metasploit Framework
  Esercizi completi: cartella cyber-range/esercizi_range.md del progetto.

BANNER
