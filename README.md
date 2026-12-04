# BREACH — Cyber-Duel in ambito sanitario

Gioco di carte Red Team vs Blue Team sulla cybersecurity in un ospedale (Clinica Santa Venera, di fantasia), con un **laboratorio reale** Kali vs Metasploitable per fare davvero le tecniche che il gioco simula.

## 🎮 Gioca subito (nel browser)
**https://infoingrossoclaudio-hash.github.io/progetto-cybersecurity/**

Non serve installare niente. Si gioca contro l'IA, in due sullo stesso computer, o **online** (lobby con codice).

## 📘 Documenti

- [docs/](docs/README.md) — documentazione tecnica e didattica completa (architettura, profilo della clinica, AI Coach, laboratorio, changelog)
- **[regolamento.md](regolamento.md)** — le regole v4 e la mappa MITRE ATT&CK di tutte le carte
- **[manuale_red.md](manuale_red.md)** / **[manuale_blue.md](manuale_blue.md)** — guide all'attacco e alla difesa
- **[cyber-range/](cyber-range/)** e **[lab/](lab/)** — i laboratori reali (vedi sotto)

## 🧪 Laboratorio reale — Kali che attacca davvero
Il gioco è la teoria; il laboratorio è la pratica: una vera **Kali Linux** esegue `nmap`, `hydra`, `sqlmap`, `msfconsole` contro un bersaglio vulnerabile, in una **rete isolata** (non può toccare Internet). Due modi:

**Terminale Kali nel browser (Docker)** — il più veloce, e si può mettere online per la prof.
- **[cyber-range/README.md](cyber-range/README.md)** — `docker compose up` e il terminale è pronto
- **[cyber-range/deploy/DEPLOY.md](cyber-range/deploy/DEPLOY.md)** — metterlo online 24/7 su un server gratuito
- **[cyber-range/esercizi_range.md](cyber-range/esercizi_range.md)** — esercizi collegati alle carte

**Kali + Metasploitable 2 su VirtualBox** — più completo (anche exploit dei servizi di rete).
- **[lab/README.md](lab/README.md)** — installazione, rete isolata e sicurezza
- **[lab/laboratorio_kali.md](lab/laboratorio_kali.md)** — esercizi fase per fase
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
