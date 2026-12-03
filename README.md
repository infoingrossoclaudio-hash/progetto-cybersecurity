# BREACH — Cyber-Duel in ambito sanitario

Gioco di carte Red Team vs Blue Team sulla cybersecurity in un ospedale (Clinica Santa Venera, di fantasia), con un **laboratorio reale** Kali vs Metasploitable per fare davvero le tecniche che il gioco simula.

## 🎮 Gioca subito (nel browser)
**https://infoingrossoclaudio-hash.github.io/progetto-cybersecurity/**

Non serve installare niente. Si gioca contro l'IA, in due sullo stesso computer, o **online** (lobby con codice).

## 📘 Documenti
- **[regolamento.md](regolamento.md)** — le regole v4 e la mappa MITRE ATT&CK di tutte le carte
- **[manuale_red.md](manuale_red.md)** / **[manuale_blue.md](manuale_blue.md)** — guide all'attacco e alla difesa
- **[lab/](lab/)** — il laboratorio reale (vedi sotto)

## 🧪 Laboratorio reale — Kali vs Metasploitable
Il gioco è la teoria; il laboratorio è la pratica. Una vera macchina **Kali Linux** attacca **Metasploitable** (volutamente vulnerabile) in una **rete isolata**, ed esegue davvero i comandi delle carte.

- **[lab/README.md](lab/README.md)** — installazione, rete isolata e regole di sicurezza
- **[lab/laboratorio_kali.md](lab/laboratorio_kali.md)** — esercizi fase per fase, collegati alle carte e ad ATT&CK
- **[lab/scheda_studente.md](lab/scheda_studente.md)** — scheda da compilare

> Una macchina virtuale ha bisogno della virtualizzazione sul computer: non gira dentro il browser né su GitHub Pages. Per questo il laboratorio è separato dal gioco. Si attacca **solo** Metasploitable, in rete isolata e a scopo didattico.

## 💻 Sviluppo (solo per chi modifica il codice)
```bash
npm install
npm run dev      # avvia il gioco in locale
npm test         # regole, terminale, report, ATT&CK
npm run build    # build di produzione
```
A ogni push su `main`, GitHub Actions esegue i test e pubblica il gioco su GitHub Pages.

## Crediti
Salvatore Paolo Alfieri · Claudio Ingrosso · Antonio Buccoliero · Leonardo Brancaccio
