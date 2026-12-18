# Architettura

## Stack

| Livello | Tecnologia | Note |
|---|---|---|
| Client | React 19, TypeScript 5.7 (strict), Vite 6 | SPA statica, nessun backend di gioco |
| Motore | TypeScript puro, nessuna dipendenza | Importabile da test e script Node (`tsx`) |
| Test | Vitest 3 | Unitari + simulazione Monte Carlo |
| Rete | PeerJS 1.5 (WebRTC DataChannel) | Broker PeerJS pubblico solo per il signaling |
| Report | jsPDF 4 + jspdf-autotable 5 | Generazione PDF lato client |
| CI/CD | GitHub Actions → GitHub Pages | Build e deploy a ogni push su `main` (`.github/workflows/pages.yml`) |
| Lab | Docker Compose, Kali Rolling, DVWA, HexStrike AI, ttyd, tmux, socat | Vedi [laboratorio.md](laboratorio.md) |
| LLM & AI Red | Ollama (`qwen2.5:3b` Q4 su ARM64), HexStrike AI v6 (bridge sicuro), Python 3 stdlib | Servizio `breach-ai`, vedi [ai-coach.md](ai-coach.md) |
| Esposizione lab | Tailscale Funnel (HTTPS) / Cloudflare quick tunnel | Nessuna porta aperta sulla VM |

## Moduli

```
src/
├── engine/            motore (puro, deterministico, senza I/O)
│   ├── types.ts         GameState, GameAction, GameVista, definizioni carte
│   ├── data.ts          caricamento e normalizzazione di data/*.json, costanti
│   ├── rng.ts           Mulberry32 funzionale: (state) -> [valore, nextState]
│   ├── rules.ts         predicati e calcoli: legalità, forze, vittoria
│   ├── reducer.ts       creaStato(), applica(state, action)
│   ├── vista.ts         proiezione dello stato per giocatore
│   ├── condizioni.ts    profilo della clinica, RNG derivati
│   ├── planner.ts       ricerca dei percorsi della Kill Chain
│   ├── mitre.ts         mappa carte -> tecniche/mitigazioni ATT&CK
│   └── replay.ts        ricostruzione di uno stato da seed + azioni
├── ai/index.ts        politica euristica Red/Blue (normale, difficile)
├── net/online.ts      lobby e protocollo P2P
├── ui/                componenti React (GameBoard, MainMenu, CtfArena, SimulatedKaliTerminal, TurnRecapModal, InstitutionalFooter), terminale, app simulate, PNG tEXt builder, report
└── App.tsx            orchestrazione: stato partita, turni IA, online, deep-link CTF (?ctf=1|2|3)
data/                  carte, falle, pazienti, livelli (JSON)
cyber-range/           laboratorio Docker, bridge.py, ai_advisor.py, deploy/
tests/                 Vitest + harness di simulazione (tests/sim.ts)
```

### Dipendenze tra moduli

```mermaid
graph LR
  data[data/*.json] --> engineData[engine/data]
  engineData --> rules
  condizioni --> rules
  rules --> reducer
  condizioni --> reducer
  rules --> vista
  rules --> planner
  condizioni --> planner
  vista --> ai[ai/]
  condizioni --> ai
  reducer --> App
  vista --> App
  ai --> App
  planner --> ui[ui/ AiAdvisorPanel, PercorsiCoach]
  App --> ui
  App --> net[net/online]
  ui -->|HTTP| bridge[cyber-range/bridge.py]
  ui -->|HTTP| advisor[cyber-range/ai_advisor.py]
  advisor -->|HTTP| ollama[Ollama qwen2.5:3b]
  advisor -->|HTTP mappa fissa| hexstrike[HexStrike AI :8888]
```

Vincolo architetturale: `engine/` non importa nulla da `ui/`, `net/` o `ai/`. Tutta la logica di gioco è quindi testabile in Node senza DOM.

## Flusso dati in partita

```mermaid
sequenceDiagram
  participant UI as GameBoard (React)
  participant App as App.tsx
  participant E as engine
  participant AI as ai/
  UI->>App: onDispatch(action)
  App->>E: applica(state, action)
  E-->>App: state'
  App->>E: vista(state', viewer), azioniLegali(state', attivo)
  App-->>UI: vista, legal, recommendedAction
  alt turno dell'IA
    App->>E: vista(state', lato IA)
    App->>AI: scegliAzione*(vistaIA, legalIA)
    AI-->>App: action
    App->>E: applica(state', action)
  end
```

- Lo stato completo (`GameState`) vive solo in `App.tsx` (o nell'host, in partita online). L'interfaccia riceve esclusivamente `GameVista`.
- `recommendedAction` è calcolata con la stessa politica dell'IA (`scegliAzioneRedNormale` / `scegliAzioneBlueNormale`) sulla vista del giocatore umano. In `GameBoard`, per il Red viene allineata al prossimo passo di `pianificaPercorsi(vista).principale` (`path1AlignedRec`) e l'AI Coach può sovrascriverla localmente (`llmRecAction`), azzerata a ogni cambio di round, fase, giocatore attivo o numero di mosse legali.
- Lo storico delle azioni (`actionsHistory`) insieme a seed e livello basta a ricostruire l'intera partita (`replay.ts`); il report PDF rigioca la partita con `creaStato` + `applica`.

## Build e deploy

| Comando | Effetto |
|---|---|
| `npm run dev` | Server Vite di sviluppo |
| `npm run build` | `tsc --noEmit` + `vite build` in `dist/` (base `./`, funziona in sottocartella) |
| `npm test` | Tutti i test Vitest |
| `npm run test:balance` | Solo la simulazione di bilanciamento (circa 25 s) |

Il workflow `pages.yml` esegue build e pubblicazione su GitHub Pages a ogni push su `main`. Il lato server (VM) non è aggiornato dalla CI: richiede `git pull` e riavvio del servizio sulla VM (vedi [laboratorio.md](laboratorio.md#aggiornamento)).

## Dati

| File | Contenuto | Cardinalità |
|---|---|---|
| `data/red_cards.json` | Carte Red: fase, costo, forza, tracce, sblocchi, falle richieste, aree esplorate | 60 (verificato da `validateLoadedData`) |
| `data/blue_cards.json` | Carte Blue: famiglia, ruolo, costo, forza, categoria, falle chiuse | 36 (+6 copie extra nel mazzo) |
| `data/vulnerabilities.json` | Falle per area con severità | 13 con `sim_id` + `SAFE` |
| `data/patients.json` | Pazienti: valore, fiducia, reazione | 8 estratti per partita |
| `data/threat_agents.json` | Livelli | 3 |

La categoria v4 di una carta Red di fase ≥ 3 è derivata dalla prima traccia (`TRACCIA_CATEGORIA`), con eccezioni esplicite in `CATEGORIA_RED_OVERRIDE`.
