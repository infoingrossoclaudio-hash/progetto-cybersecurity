#!/bin/sh
# Messaggio che compare all'apertura del terminale Kali del laboratorio.
cat <<'BANNER'

  ██  BREACH — LABORATORIO KALI  ██
  Ambiente didattico isolato. Si attacca SOLO il bersaglio del laboratorio.
  Questa Kali NON può raggiungere Internet: non puoi attaccare siti esterni.

  Bersaglio:  bersaglio   (DVWA, app web volutamente vulnerabile)
  Per iniziare:
    ping -c1 bersaglio         # verifica che il bersaglio risponda
    nmap -sV bersaglio         # fase 1: ricognizione
  Esercizi completi: cartella cyber-range/esercizi_range.md del progetto.

BANNER
