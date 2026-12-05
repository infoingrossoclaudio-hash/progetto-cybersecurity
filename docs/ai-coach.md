# AI Coach

Due componenti con responsabilità separate:

| Componente | Dove gira | Ruolo | Disponibilità |
|---|---|---|---|
| Pianificatore della Kill Chain (`src/engine/planner.ts`) | Browser, sincrono | Enumera e valuta i percorsi fattibili fino a K7 | Sempre |
| Servizio LLM (`cyber-range/ai_advisor.py` + Ollama) | VM del laboratorio | Sceglie tra opzioni già valide e motiva in linguaggio naturale | Se l'endpoint risponde |

Il pianificatore è deterministico e verificabile; l'LLM non genera mosse ma seleziona tra mosse legali e percorsi già calcolati. In caso di errore o timeout dell'LLM, il client usa un fallback locale (`buildLocalFallback`) basato sulla mossa euristica e su `spiegaMossa`.

## 1. Pianificatore

### Input / output

```ts
pianificaPercorsi(v: GameVista, hexStrikeTools?: readonly string[]): { principale: Percorso | null; alternativo: Percorso | null }
pianoBlue(v: GameVista, p: Percorso | null): { passoDaFermare: PassoPercorso | null; cartaConsigliata: string | null }
percorsoInBreve(p: Percorso | null): string        // serializzazione per il prompt

interface Percorso {
  passi: PassoPercorso[];      // dalla parte di catena già fatta fino a K7
  obiettivo: string;           // id della carta K7
  puntiObiettivo: number;      // DANNI_K7[effect_code].punti
  costoRestante: number;       // Σ costi dei passi non ancora fatti
  roundStimati: number;
  rischio: 'basso' | 'medio' | 'alto';
  categorie: Categoria[];      // categorie degli attacchi (fase ≥ 3)
  punteggio: number;
  guidatoDaHexStrike?: string[]; // tool reali di HexStrike AI che orientano il percorso
}
```

Quando HexStrike AI è online, i tool reali restituiti da `/api/intelligence/create-attack-chain` su `bersaglio` vengono pre-caricati, condivisi con `GameBoard` (così la carta evidenziata nella mano coincide sempre con Percorso A/B) e passati sia a `pianificaPercorsi` sia a `suggerimentiHexStrike` (che adatta le carte consigliate alla fase K1–K7). Su categorie già blindate da difese Blue rivelate o osservate nei log di combattimento (`attaccoGiaBloccato`), il bonus HexStrike viene disattivato, il pianificatore cambia vettore e gli attacchi già destinati al blocco vengono esclusi dalle opzioni inviate a Qwen (`mosseLegali`), che riceve esplicitamente `difeseNoteRed` nel contesto.

L'unico input è la vista: il pianificatore del Red non conosce difese coperte, falle non esplorate né condizioni non scoperte.

### Grafo

Nodi: le 60 carte Red. Archi: `c → u` per ogni `u ∈ c.unlocks`. Il grafo contiene cicli (es. `K5-04 → K5-03`), gestiti escludendo i nodi già presenti nel percorso.

### Enumerazione

```
inizi ← { u ∈ getUnlockedSet(catena) : u ∉ catena ∨ fase(u) = 7 } ∪ { tutte le K1 }

visita(P):                                   // P = sequenza di id
  if fase(ultimo(P)) = 7:
     emetti costruisci(prefissoFatto(catena, P[0]) ++ P)
     return
  if |P| ≥ MAX_PASSI (8): return
  per u ∈ ultimo(P).unlocks:
     if u ∈ P: continua
     if u ∈ catena ∧ fase(u) < 7: continua  // già acquisita: si riparte dai suoi sblocchi tramite 'inizi'
     visita(P ++ [u])

per i ∈ inizi: visita([i])
```

`prefissoFatto` risale la catena acquisita fino alla carta di partenza, così il percorso mostrato include anche i passi già compiuti (marcati `fatto`).

### Valutazione di un passo (`valuta`)

| Condizione | Esito |
|---|---|
| Falla richiesta nota e aperta | ok |
| Falle richieste tutte chiuse, oppure nessuna area ignota | percorso scartato |
| Falla possibile in aree non esplorate, probabilità `p` | ok con rischio `2 + 10·(1 − p)` |
| `'SEVERE'` senza falle gravi note | come sopra, con `p` = probabilità di almeno una falla Alta/Critica nelle aree ignote |
| `K7-07` | escluso (richiede pazienti già violati) |
| Fase ≥ 3: forza prevista = `max(0, score + modProfilo noto)` | se 0, percorso scartato |
| Red: difesa rivelata (+ supporti / forza osservata nei log) con forza ≥ forza prevista, oppure carta bruciata nel round | percorso scartato |
| Red: carta già bloccata nei turni precedenti (`v.registro`) | penalità crescente (`rischio +6` per blocco) per spingere a variare vettore |
| `K7` già presente in `v.red.catena` | esclusa dai nuovi percorsi (non viene più riproposta dopo l'esecuzione) |
| Scorciatoia diretta a 2 passi `Fase 1 → Fase 7` | penalità `-14` sul punteggio a favore di Kill Chain multi-stadio realistiche |
| Blue: difesa propria con forza ≥ forza prevista | passo marcato `copertoDa` (non scartato: il Red non la vede) |
| Fase ≥ 3, altrimenti | rischio `+ 0.8 · max(0, 5 − forza)` |

Probabilità della falla, assumendo estrazione uniforme per area:

```
p = 1 − Π_{a ∈ aree ignote} (1 − |{v ∈ POOL[a] : v soddisfa il requisito}| / |POOL[a]|)
```

### Punteggio e selezione

```
punteggio = 6·puntiObiettivo − costoRestante − 1.5·rischio − 0.5·#passiDaFare
rischio   ∈ basso (< 4) | medio (< 9) | alto
roundStimati = max(1, ⌈max(0, costoRestante − risorse) / resources_per_round⌉ + 1)
```

- **Principale**: massimo `punteggio`.
- **Alternativo**, primo criterio soddisfatto in ordine:
  1. nessun attacco (fasi 3-6 non fatte) in comune con il principale e insieme di categorie diverso;
  2. nessun attacco in comune;
  3. obiettivo K7 diverso.

### Vista Blue e Path di Difesa Multiplo

Il pianificatore gira sulla vista del Blue (difese proprie note, catena del Red pubblica, falle viste dal Blue, profilo completo) e restituisce la catena più probabile del Red. Oltre a `pianoBlue` (singolo passo prioritario), `pianoDifesaMultiplo` calcola fino a 4 priorità difensive sui percorsi A e B, mostrate nel riquadro **PATH DI DIFESA CONSIGLIATO** con pulsanti `EVIDENZIA` e `APPLICA`.

Lato LLM (`ai_advisor.py` e fallback in `AiAdvisorPanel.tsx`), per il Blue Team il prompt istruisce il modello come *Senior SOC & Blue Team Architect* a suggerire interventi tecnici reali di hardening e contenimento (`iptables`/`ban-red`, WAF, query parametrizzate, MFA, segmentazione, `soc-http`/`soc-net`), vietando risposte legate al gioco di carte come `"Termina turno"`.

### Prestazioni

Misurate su 2528 viste reali (200 partite APT, Red e Blue, Node 22, Apple Silicon): mediana 0,68 ms, p95 1,50 ms, massimo 3,16 ms. Nel 3,4% delle viste non esiste un percorso fattibile (servono altre ricognizioni o la catena è bloccata); l'interfaccia lo segnala.

### Esempio di output (vista Red, seed 3, round 3, `FORMAZIONE_PHISHING` scoperta)

```
A: K3-07 Deepfake vocale del direttore (PERSONE 4) > K5-03 Escalation dei privilegi (ACCESSI 4)
   > K7-05 Ransomware sull'EHR (PC 6)                                    rischio basso, ~2 round
B: K3-05 Vishing all'help desk (PERSONE 3) > K4-05 Credential stuffing (ACCESSI 2)
   > K5-04 Movimento laterale (RETE 3) > K6-01 Beacon HTTPS (RETE 3)
   > K7-02 Esfiltrazione dell'archivio (DATI 5)                          rischio medio
```

Il phishing massivo (`K3-01`, forza 0 con il personale formato) non compare in nessuno dei due.

## 2. Servizio LLM

### Infrastruttura

| Parametro | Valore |
|---|---|
| Runtime | Ollama, modello `qwen2.5:3b` (su 4 OCPU ARM64 / 24 GB RAM; fallback configurabile `OLLAMA_MODEL`) |
| Hardware | VM Oracle Cloud Always Free A1.Flex (4 OCPU ARM64, 24 GB RAM) |
| Servizio | `breach-ai` (systemd), `python3 ai_advisor.py`, bind `127.0.0.1:7685` |
| Esposizione | Tailscale Funnel, percorso `/api/ai` (`cyber-range/deploy/setup-ai.sh`) |
| Variabili | `AI_PORT`, `OLLAMA_URL` (default `http://127.0.0.1:11434`), `OLLAMA_MODEL`, `OLLAMA_THREADS` (default `4`), `HEXSTRIKE_URL` (default `http://127.0.0.1:8888`), `TTYD_PASS` (token) |
| Dipendenze | solo libreria standard Python |

Lo stato di gioco viene elaborato sulla VM del progetto; non viene inviato a servizi LLM esterni. Lo stesso servizio funge anche da **bridge sicuro a mappa fissa** verso HexStrike AI (`127.0.0.1:8888`), senza esporre mai `:8888` verso Internet.

### API

`GET /` — stato di Ollama e di HexStrike AI.

```json
{
  "ok": true, "model": "qwen2.5:3b", "models": ["qwen2.5:3b", "qwen2.5:0.5b"],
  "hexstrike": { "ok": true, "version": "6.0.0", "toolsCount": 13, "tools": ["dirb", "ffuf", "gobuster", "httpx", "hydra", "nikto", "nmap", "sqlmap"] }
}
```

`POST /` — supporta tre azioni (`action`):

- `advise` (default): richiede la strategia Kill Chain a Qwen; per il lato `Red` allega anche l'analisi reale di HexStrike su `http://bersaglio` (`analyze-target` + `create-attack-chain`, con cache 5 min).
- `choose_move`: scelta rapida di una singola mossa legale da parte di Qwen (`num_predict: 48`) usata nella modalità sperimentale **IA Avversaria: Qwen + HexStrike (LLM)** con fallback automatico all'euristica in caso di timeout o lab offline.
- `hexstrike_intel`: restituisce la sola analisi di superficie e catena suggerita da HexStrike su `http://bersaglio`.
- `hexstrike_probe`: esegue una sonda didattica predefinita (mappa fissa lato server per `cardId`, bersaglio sempre hardcoded su `bersaglio` nella rete `internal: true`) e segnala se il traffico è stato bloccato dal firewall Blue (`blocked: true`). Usata sia dall'IA Red avversaria in `vs_ai` (quando il giocatore è Blue) sia dal pulsante **SONDA REALE** nel pannello Consigliere Red.

```json
{
  "token": "breach",
  "side": "Red",
  "question": "testo libero opzionale",
  "state": {
    "round": 3, "fase": "TURNO_RED", "threatAgent": "APT",
    "risorse": 5, "budget": 7, "fatturato": 25, "puntiCartelle": 2, "winPts": 13,
    "catena": ["K1-02 theHarvester", "..."],
    "difeseAttive": ["BP-04 WAF"], "mano": ["..."],
    "aree": "WEB: SCOPERTA (WEB-3) | RETE: coperta | ...",
    "mosseLegali": ["K3-03 (Referto infetto sul portale, fase K3) [T1189 ...]", "..."],
    "mossaEuristica": "...",
    "percorsoA": "K3-03 ... > K4-01 ... > K7-02 ...",
    "percorsoB": "..."
  }
}
```

Risposta `200`:

```json
{
  "ok": true, "model": "qwen2.5:3b", "elapsedSec": 6.8,
  "advice": {
    "strategia_principale": { "titolo": "...", "mossa": "K3-03 (Referto infetto sul portale, fase K3)", "spiegazione": "..." },
    "strategia_alternativa": { "titolo": "...", "mossa": "...", "spiegazione": "..." },
    "rischio_avversario": "...",
    "mitre": "T1189 Drive-by Compromise · ...",
    "percorso": { "scelta": "A", "spiegazione": "..." }
  },
  "hexstrike": { "ok": true, "target": "http://bersaglio", "ip": "172.19.0.2", "riskLevel": "high", "attackSurfaceScore": 7.5, "steps": ["..."] },
  "raw": "testo originale del modello (max 600 caratteri)"
}
```

Errori: `400` JSON non valido, `403` token errato, `503` Ollama non raggiungibile, `500` altro. CORS aperto (`*`).

### Costruzione del prompt

1. `pick_options`: fino a 4 mosse legali, esclusa `Termina turno` se esistono alternative, **permutate casualmente** ed etichettate A-D. Il client mette in testa la mossa euristica; senza permutazione il modello sceglieva quasi sempre la prima.
2. `build_context`: stato compatto per lato (Red: risorse, ultime 3 carte della catena, punti; Blue: budget, prime 3 difese, fatturato; entrambi: aree con falla scoperta).
3. Kill Chain del pianificatore etichettate **1** e **2** (numeri, per non confonderle con le lettere delle mosse).
4. Domanda del giocatore troncata a 120 caratteri.

Template di sistema (Red):

```
Sei il coach Red Team del gioco di cybersecurity BREACH (ospedale Clinica Santa Venera).
Scegli tra le opzioni date usando SOLO la loro lettera. Rispondi in italiano con queste righe, niente altro:
PRINCIPALE: <lettera> - <perché tattico, max 18 parole>
ALTERNATIVA: <altra lettera> - <perché, max 18 parole>
CONTROMOSSA: <cosa farà Blue, max 18 parole>
PERCORSO: <1 o 2> - <quale Kill Chain completa seguire e perché, max 20 parole>
```

Nessun esempio con carte reali nel prompt: nelle prove il modello da 0,5B ricopiava gli esempi.

### Parametri di generazione

| Opzione Ollama | Valore | Motivo |
|---|---|---|
| `temperature` | 0.7 | Equilibrio tra varietà e aderenza alle istruzioni su `qwen2.5:3b` |
| `top_p` | 0.9 | Limita le code improbabili |
| `seed` | casuale per richiesta | Evita risposte identiche |
| `num_ctx` | 1536 | Contiene stato, Kill Chain A/B e telemetria HexStrike senza troncamenti |
| `num_predict` | 180 | 4 righe concise |
| `num_thread` | 4 | 4 OCPU ARM64 della VM Oracle |
| `keep_alive` | 60m | Modello residente in memoria, niente latenza di caricamento |

Timeout: 60 s lato server verso Ollama, 90 s lato client, 3 s per il controllo di stato.

### Parser della risposta

1. Normalizzazione di ogni riga: rimozione di numerazione, elenchi puntati, grassetto Markdown.
2. Riconoscimento delle chiavi `PRINCIPALE`, `ALTERNATIVA`, `CONTROMOSSA`/`RISCHIO`, `PERCORSO`; le righe senza chiave si accodano alla chiave precedente (motivazione su riga successiva).
3. Mossa: lettera A-D (`_letter_index`); in mancanza, ricerca del codice carta (`K\d-\d\d`) o del nome nelle opzioni (`_match_option`); in ultima istanza la prima opzione (già permutata). Se l'alternativa coincide con la principale si prende un'altra opzione.
4. Il campo `mossa` restituito è **il testo esatto dell'opzione**, non quello del modello: il client lo aggancia all'azione legale tramite il codice carta (`matchAdviceToLegal`).
5. Motivazione (`_explanation`): testo dopo il separatore (`-`, `–`, `—`, `:`), oppure da "perché"/"poiché" in poi; ripulito da `clean_exp()` (con mappa `PT_IT` per prevenire residui in portoghese); se più corta di 12 caratteri o se ripete il prompt, viene sostituita da un testo di riserva.
6. Percorso: `1`/`2` (o `A`/`B`) → `A`/`B`; `B` declassato ad `A` se il percorso alternativo non esiste.

### Integrazione nel client

- In `GameBoard`, la griglia superiore destra è organizzata su due livelli: tab primari (`KALI`, `DETTAGLI CARTA`, `CHIEDI ALL'IA`, `HEXSTRIKE`) e tab di consultazione/cronologia (`CRONOLOGIA MOSSE`, `MITRE ATT&CK`, `PAZIENTI`, `FASI KILLCHAIN`). `AiAdvisorPanel` riceve `activeSection` e resta montato (`display: none` quando è aperto un altro tab) per preservare lo stato di sonde (`hexProbe`), telemetria HexStrike (con mapping dei tool reali sulle carte di BREACH, syntax highlighting sui log e riquadro didattico **COSA TI COMUNICA HEXSTRIKE**) e consigli Qwen.
- `AiAdvisorPanel` applica `sanitizeItalian()` ai testi dell'LLM e allinea `1. STRATEGIA PRINCIPALE` e `2. STRATEGIA ALTERNATIVA (PIANO B)` ai prossimi passi effettivi di `Percorso A` e `Percorso B`; dopo aver consultato `SONDA REALE` (`hexConsulted`), se HexStrike suggerisce un vettore diverso compare anche la sezione **`3. STRATEGIA HEXSTRIKE`**.
- `PercorsiCoach` espone `EVIDENZIA` e `APPLICA` direttamente nei percorsi normali della Kill Chain e nel Path di Difesa Blue; il dock inferiore Red raggruppa le carte in **PERCORSO 1** (rosso), **PERCORSO 2** (arancione) e **ALTRE CARTE** (grigio).
- Quando Qwen + HexStrike sono attivi lato Red, `AiAdvisorPanel` mostra l'adattamento dinamico sulla catena già giocata con rischio live del bersaglio e prossimo vettore suggerito.
- URL: `https://<lab>/api/ai`, oppure `http://localhost:7685` se il lab configurato è locale.

### Limiti noti

- Il token (`breach` di default) è incluso nel client pubblico: protegge solo da chiamate accidentali, non è un controllo d'accesso. Per questo `hexstrike_probe` accetta solo `cardId` da una mappa fissa lato server contro il solo `bersaglio` nella rete `internal: true` (nessun comando o target libero).
- Il modello `qwen2.5:3b` su 4 OCPU ARM64 risponde in ~6–7 s a caldo con spiegazioni più coerenti rispetto allo `0.5b`; la correttezza legale delle opzioni resta comunque garantita dal pianificatore e dal motore.
- Il pianificatore stima la probabilità delle falle assumendo estrazione uniforme e ignora le difese coperte (Red): è un'euristica, non un ottimo garantito.
