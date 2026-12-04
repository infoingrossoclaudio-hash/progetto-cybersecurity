# Multigiocatore online

File: `src/net/online.ts` (lobby e messaggi), `src/App.tsx` (logica host), `src/ui/components/OnlineLobby.tsx`, `OnlineGuestGame.tsx`.

## Topologia

```mermaid
graph LR
  H[Browser host<br/>GameState + motore] <-->|WebRTC DataChannel| G[Browser ospite<br/>solo GameVista]
  H -. signaling .-> B[(Broker PeerJS pubblico)]
  G -. signaling .-> B
```

- **Host autorevole.** Solo l'host possiede `GameState` ed esegue `applica`. L'ospite è un client sottile: invia azioni, riceve viste.
- Il broker PeerJS serve solo a scambiare le offerte WebRTC tramite l'id `breach-v4-lobby-<CODICE>`; i dati di gioco viaggiano direttamente tra i browser.
- Codice lobby: 6 caratteri da `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (esclusi caratteri ambigui), generati con `crypto.getRandomValues`. Spazio: 31⁶ ≈ 8,9·10⁸. In caso di id già occupato l'host ritenta fino a 3 volte con un nuovo codice.
- Una sola connessione ospite per lobby; le successive ricevono `piena`.

## Protocollo

Messaggi JSON con discriminante `t`.

### Ospite → host (`MsgOspite`)

| `t` | Campi | Semantica |
|---|---|---|
| `ciao` | `nome` | Ingresso in lobby |
| `mossa` | `action: GameAction` | Azione proposta |
| `sync` | — | Richiesta di reinvio dello stato corrente |
| `esci` | — | Abbandono |

### Host → ospite (`MsgHost`)

| `t` | Campi | Semantica |
|---|---|---|
| `benvenuto` | `lobby: InfoLobby`, `tuoLato` | Configurazione (nome host, lato host, livello, consigli) e lato assegnato |
| `piena` | — | Lobby occupata |
| `inizia` | — | Avvio partita |
| `stato` | `vista`, `legal`, `attivo`, `terminale`, `fine` | Snapshot per l'ospite |
| `esci` | — | Chiusura |

### Sequenza

```mermaid
sequenceDiagram
  participant G as Ospite
  participant H as Host
  G->>H: ciao {nome}
  H-->>G: benvenuto {lobby, tuoLato}
  H-->>G: inizia
  G->>H: sync
  H-->>G: stato {vista, legal, attivo, terminale, fine:null}
  loop partita
    G->>H: mossa {action}
    Note over H: valida action ∈ azioniLegali(state, latoOspite)<br/>state ← applica(state, action)
    H-->>G: stato {...}
  end
  H-->>G: stato {fine: {seed, threatAgent, actions, giocatori}}
```

## Modello di fiducia

- **Validazione lato host**: una `mossa` è applicata solo se uguale (confronto JSON) a un elemento di `azioniLegali(state, latoOspite)`. Un ospite modificato non può fare mosse illegali né giocare nel turno altrui.
- **Informazione nascosta**: l'ospite riceve `vista(state, latoOspite)` e le voci di terminale del proprio lato; non riceve mai `GameState`, la mano altrui o il profilo non scoperto.
- **Snapshot completo**: ogni messaggio `stato` sostituisce interamente lo stato dell'ospite (nessun delta), quindi un messaggio perso viene recuperato dal successivo o da `sync`.
- **Fine partita**: l'ospite riceve seed, livello e sequenza delle azioni, sufficienti a rigiocare la partita in locale e generare lo stesso report PDF.
- L'host, possedendo lo stato, potrebbe in teoria leggere le informazioni dell'ospite: il modello presuppone un host onesto, come in qualsiasi architettura client-server senza terza parte.

## Invio dello stato

`inviaStatoOspite()` è richiamata da un effetto React su ogni variazione di `gameState`, voci di terminale, configurazione o storico, e su richiesta `sync`. `legal` è vuoto quando non è il turno dell'ospite.
