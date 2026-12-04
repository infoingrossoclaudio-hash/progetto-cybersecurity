# Architettura

## Tecnologie

| Parte | Tecnologia |
|---|---|
| Interfaccia | React 19 + TypeScript, compilato con Vite |
| Test | Vitest (regole, bilanciamento su migliaia di partite, MITRE, report, terminale) |
| Online | PeerJS (WebRTC): connessione diretta tra i browser, nessun server di gioco |
| Report | jsPDF + jspdf-autotable, generato nel browser |
| Pubblicazione | GitHub Actions → GitHub Pages a ogni push su `main` |
| Laboratorio | Docker Compose (Kali, DVWA, postazione SOC), ttyd, bridge in Python |
| AI Coach (LLM) | Ollama con `qwen2.5:0.5b` sulla VM del laboratorio, servizio Python `ai_advisor.py` |

## Struttura del codice

```
src/
  engine/        motore di gioco, senza interfaccia (testabile da solo)
    types.ts       tipi: stato, azioni, vista
    data.ts        carte, falle, pazienti, livelli (dai file JSON in data/)
    rules.ts       regole: cosa si può fare, forze, vittoria
    reducer.ts     applica(stato, azione) -> nuovo stato
    vista.ts       cosa vede ciascun giocatore
    condizioni.ts  profilo della clinica (punti forti e deboli)
    planner.ts     pianificatore delle Kill Chain per l'AI Coach
    mitre.ts       mappa carte -> MITRE ATT&CK
    rng.ts         generatore casuale con seed
  ai/            avversario automatico (Red e Blue)
  net/           partita online
  ui/            interfaccia, terminale, app simulate, report PDF
data/            carte e dati in JSON
cyber-range/     laboratorio Docker + bridge + AI Coach (lato server)
lab/             laboratorio alternativo con VirtualBox
tests/           test automatici
docs/            questa documentazione
```

## Motore di gioco

Il motore è **deterministico**: dato lo stesso seed e le stesse azioni, produce sempre la stessa partita. Lo stato non viene mai modificato direttamente: `applica(stato, azione)` restituisce uno stato nuovo. Questo rende possibili i test di bilanciamento (migliaia di partite IA contro IA), la partita online (l'host è l'unica fonte di verità) e il report finale.

L'interfaccia non riceve mai lo stato completo ma una **vista** (`vista(stato, giocatore)`): il Red non vede le difese coperte, le falle non esplorate e i punti forti della clinica che non ha ancora scoperto. Anche l'IA avversaria e l'AI Coach lavorano solo sulla vista, quindi non "barano".

## Partita online

Chi crea la partita ottiene un codice e fa da **server autorevole**: riceve le azioni dell'ospite, le applica con il motore e rimanda a ciascuno la propria vista. Non c'è un server di gioco centrale: la connessione è diretta tra i due browser tramite WebRTC.

## Report PDF

A fine partita si può esportare un PDF con la cronologia completa: la Kill Chain del Red passo per passo, le difese del Blue, gli esiti, le tecniche MITRE ATT&CK coinvolte e la trascrizione dei comandi dei terminali (simulati o reali).

## Bilanciamento

Il test `tests/balance.test.ts` gioca 1500 partite per livello con l'IA e controlla che le percentuali di vittoria del Red restino vicine ai valori attesi e in ordine crescente di difficoltà. Valori misurati al 2026-12-04 (800 partite per livello, IA contro IA):

| Livello | Red vince |
|---|---|
| Script kiddie | circa 30% |
| Criminalità organizzata | circa 49% |
| APT | circa 58% |
