# Motore di gioco

File principali: `src/engine/types.ts`, `rules.ts`, `reducer.ts`, `vista.ts`, `rng.ts`.

## Principi

1. **Funzione pura di transizione.** `applica(state, action): GameState` clona lo stato (`structuredClone`) e restituisce il successivo; non muta l'input e non ha effetti esterni. Un'azione illegale solleva un'eccezione.
2. **Determinismo.** Tutta la casualità passa da un PRNG con stato esplicito (`state.rngState`). Stesso seed + stessa sequenza di azioni ⇒ stessa partita.
3. **Informazione nascosta per proiezione.** I client non ricevono mai `GameState`, ma `GameVista = vista(state, giocatore)`.
4. **Legalità centralizzata.** `azioniLegali(state, giocatore)` enumera tutte e sole le azioni accettate da `applica`; interfaccia, IA, pianificatore e LLM scelgono sempre tra queste.

## Modello dati

### `GameState` (estratto)

| Campo | Tipo | Significato |
|---|---|---|
| `seed`, `rngState` | `number` (uint32) | Seed normalizzato e stato corrente del PRNG |
| `round` | `1..10` | Round corrente |
| `fase` | `Phase` | `TURNO_BLUE` · `TURNO_RED` · `RISPOSTA_BLUE` · `FINE_PARTITA` |
| `threatAgent` | `ThreatAgentId` | Livello: risorse/round, punti vittoria, attacchi/round |
| `superficie` | `Record<AreaId, AreaSurfaceState>` | Per area: `vulnId`, `chiusa`, `vistaDalRed`, `vistaDalBlue`, `cubettoRosso` |
| `red` | oggetto | `risorse`, `catena` (carte acquisite, in ordine), `bruciateQuestoRound`, `strumentiUsatiQuestoRound`, `xforceAttivo`, `attacchiFattiQuestoRound`, `faseGiocataQuestoRound` |
| `blue` | oggetto | `budget`, `mano`, `mazzo`, `scarti`, `slot` (max 5, con flag `rivelata`), `irPlanAttivo`, `vedeOpzioniRed` |
| `pazienti` | `PatientState[]` | 8 pazienti con `value`, `trust`, `violato`, `uscito` |
| `fatturato`, `puntiCartelle` | `number` | Metriche di vittoria |
| `attaccoInCorso` | `PendingAttack \| null` | Attacco in attesa di risposta del Blue |
| `condizioni` | `{id, scopertaDalRed}[]` | Profilo della clinica, vedi [profilo-clinica.md](profilo-clinica.md) |
| `registro` | `LogEntry[]` | Eventi con visibilità `public` / `Red` / `Blue` |

`AreaId ∈ {WEB, RETE, PERSONE, FISICO, FORNITORI, IOT}`; `Categoria ∈ {RETE, WEB, ACCESSI, PERSONE, PC, DATI}`. Le aree descrivono la superficie d'attacco, le categorie accoppiano attacchi e difese.

### `GameAction`

| Tipo | Parametri | Fase |
|---|---|---|
| `BLUE_GIOCA_CARTA` | `handIndex`, `targetArea?`, `targetAreas?`, `sostituisciSlotUid?` | `TURNO_BLUE` |
| `BLUE_TERMINA_TURNO` | — | `TURNO_BLUE` |
| `BLUE_RISPOSTA` | `handIndex \| null` | `RISPOSTA_BLUE` |
| `RED_USA_K1` | `cardId`, `targetAreas?` | `TURNO_RED` |
| `RED_COMPRA` | `cardId` (fasi 2-7) | `TURNO_RED` |
| `RED_TERMINA_TURNO` | — | `TURNO_RED` |

## Macchina a stati

```mermaid
stateDiagram-v2
  [*] --> TURNO_BLUE: creaStato() / inizioRound()
  TURNO_BLUE --> TURNO_BLUE: BLUE_GIOCA_CARTA
  TURNO_BLUE --> TURNO_RED: BLUE_TERMINA_TURNO
  TURNO_RED --> TURNO_RED: RED_USA_K1 / RED_COMPRA fase 2 / attacco risolto subito
  TURNO_RED --> RISPOSTA_BLUE: RED_COMPRA fase ≥3 e una Risposta può fermarlo
  RISPOSTA_BLUE --> TURNO_RED: BLUE_RISPOSTA (risolviAttacco)
  TURNO_RED --> TURNO_BLUE: RED_TERMINA_TURNO, round < 10 (fineRound → inizioRound)
  TURNO_RED --> FINE_PARTITA: RED_TERMINA_TURNO, round = 10 (vince Blue)
  TURNO_RED --> FINE_PARTITA: attacco riuscito che soddisfa checkVictory (vince Red)
  RISPOSTA_BLUE --> FINE_PARTITA: idem
```

### Inizio round (`inizioRound`)

```
red.risorse   ← min(red.risorse, 2) + agent.resources       // max 2 di riporto
blue.budget   ← min(blue.budget, 2) + 5
reset: strumentiUsati, bruciate, attacchiFatti, faseGiocataQuestoRound, irPlanAttivo, vedeOpzioniRed
blue: mano → scarti, pesca 5 (rimescola gli scarti se il mazzo è vuoto)
fase ← TURNO_BLUE
```

| Livello | `resources` | `winPts` | `maxAttacks` |
|---|---|---|---|
| Script kiddie | 4 | 4 | 2 |
| Criminalità organizzata | 5 | 5 | 2 |
| APT | 7 | 6 | 2 |

## Regole del Red

### Albero della Kill Chain

Ogni carta definisce `unlocks: string[]`. L'insieme sbloccato è l'unione degli `unlocks` delle carte in `red.catena` (`getUnlockedSet`). **Vincolo di ritmo (1 fase per turno):** in un singolo turno il Red può giocare solo carte appartenenti alla **stessa fase** della Kill Chain (`red.faseGiocataQuestoRound`); ad esempio, se usa una carta di Ricognizione (K1), le carte di fase 2 (Armamento) si sbloccano ma diventano giocabili dal round successivo. Una carta di fase 2-7 è acquistabile se `motivoCartaRed(state, id).tipo === 'ok'`, cioè nell'ordine:

1. è sbloccata e non già in catena (le carte di fase 7 si possono ripetere);
2. coerenza di fase del round: `faseGiocataQuestoRound === null || faseGiocataQuestoRound === c.phase`;
3. `requires_vuln` soddisfatto: almeno una delle falle richieste è in un'area `vistaDalRed && !chiusa`; per `'SEVERE'` basta una falla nota aperta di severità Alta o Critica;
4. `K7-07` richiede almeno un paziente violato e non uscito;
5. non bruciata in questo round (fermata in precedenza);
6. per fase ≥ 3: `attacchiFattiQuestoRound < maxAttacks`;
7. `cost ≤ risorse`.

Le carte K1 (ricognizione) si usano con `RED_USA_K1` (solo se `faseGiocataQuestoRound === null || faseGiocataQuestoRound === 1`): una volta per round ciascuna, rivelano aree (`peek`), vengono aggiunte alla catena alla prima esecuzione e sbloccano le K2. Le K1 "attive" lasciano un marcatore (`cubettoRosso`) e, se il Blue ha una difesa nella categoria corrispondente, rivelano le stesse aree anche al Blue. Gli strumenti web (`K1-10..12`) sono neutralizzati dal WAF (`BP-04`).

### Forza di un attacco

```
forzaAttacco(c) = max(0, c.score + xforce + modProfilo(c))
  xforce     = 1 se X-Force (K1-07) è attivo e c richiede una falla (consumato all'uso)
  modProfilo = Σ modificatore delle condizioni del profilo che toccano c
```

## Regole del Blue

| Ruolo carta | Effetto | Posizione |
|---|---|---|
| `difesa` | Forza su una categoria | Slot (max 5; oltre, sostituzione obbligatoria) |
| `supporto` | +1 alle difese di una categoria (o di tutte) | Slot |
| `effetto` | Effetto passivo: `BP-12` crittografia del database (furti −1 Fiducia invece di −2), `BP-13` backup offline (ransomware −1 Fatturato invece di −3) | Slot |
| `istantanea` | Effetto immediato (chiudi falla, analisi aree, rimuovi carta dalla catena Red, ripristino…) | Scarti |
| `risposta` | Forza aggiuntiva giocabile solo durante `RISPOSTA_BLUE` | Scarti |

Gli slot sono coperti per il Red finché una difesa non ferma un attacco (`rivelata = true`).

## Risoluzione di un attacco

```
cat      = categoria della carta
base     = max score delle difese in slot con categoria = cat   (0 se nessuna)
bonus    = #supporti con categoria ∈ {cat, null} + (irPlanAttivo ? 2 : 0)
difesa   = (base + rispostaScore) > 0 ? base + rispostaScore + bonus : 0
fermato  ⇔ difesa ≥ forza
```

- I bonus contano solo in presenza di almeno una difesa o una risposta.
- Finestra di risposta: si entra in `RISPOSTA_BLUE` solo se `difesa < forza` **e** esiste in mano una risposta della stessa categoria, con costo ≤ budget, che porterebbe `difesa ≥ forza`. Altrimenti l'attacco si risolve subito.
- **Fermato**: la carta va in `bruciateQuestoRound`; se c'era una difesa, lo slot viene rivelato. Se `difesa = 0` (forza azzerata dal profilo) l'esito è registrato come "attacco a vuoto".
- **Riuscito**: la carta entra in catena; se di fase 7 applica l'effetto (`applicaAzioneFinale`): danni a fiducia e fatturato, punti secondo `DANNI_K7`, poi `checkVictory`.

### Pazienti

`colpisciPaziente(p, d)`: `trust ← max(0, trust − d)`; a 0 il paziente esce e `fatturato −= value × BILANCIO.perditaPaziente`. Bersagli: pazienti attivi ordinati per fiducia crescente, a parità per valore decrescente.

### Vittoria

- Red: `fatturato ≤ 0` oppure `puntiCartelle ≥ winPts`.
- Blue: fine del round 10.

## Generatore casuale

`rng.ts` implementa **Mulberry32** in forma funzionale: ogni funzione riceve lo stato uint32 e restituisce `[valore, nextState]`.

| Funzione | Uso |
|---|---|
| `normalizeSeed(seed)` | Numero → uint32 (0 → 1); stringa → hash FNV-1a |
| `nextFloat`, `nextInt` | Valori in [0,1) e [0,n) |
| `shuffle` | Fisher-Yates |
| `choice`, `sample` | Estrazioni |

Ordine delle estrazioni in `creaStato` sul flusso principale: livello (se non fissato) → falla per ciascuna area nell'ordine di `AREAS` → mescolamento del mazzo Blue → 8 pazienti. Le estrazioni introdotte dopo (profilo della clinica, situazione di partenza) usano **flussi derivati** indipendenti (`rngDerivato(seed, sale)`), così non alterano la sequenza principale: a parità di seed falle, mazzo e pazienti restano quelli delle versioni precedenti.

| Flusso | Sale | Uso |
|---|---|---|
| principale | — | setup, pesca, scelte casuali durante la partita |
| profilo | `0x9e3779b9` | `estraiProfilo` |
| partenza | `0x51ed270b` | `indiziDiPartenza` |

In partita il seed vale `Date.now()` salvo seed esplicito nelle opzioni avanzate.

## Informazione nascosta (`vista` — black box)

| Dato | Red vede | Blue vede |
|---|---|---|
| `superficie[a].vulnId` e `chiusa` | solo se `vistaDalRed` (altrimenti `null` / `false`) | solo se `vistaDalBlue` |
| Slot del Blue | `id` solo se `rivelata` (dopo un attacco fermato) | tutti |
| Mano, mazzo, budget, `irPlanAttivo`, `vedeOpzioniRed` del Blue | nascosti (`null` / `0` / `false`) | tutti |
| Catena del Red | sì | sì (pubblica) |
| Carte acquistabili dal Red | sì | solo con Threat Intelligence attiva (`vedeOpzioniRed`) |
| Profilo della clinica (`condizioni`) | solo quelle scoperte + conteggio delle nascoste | tutte |
| Registro | voci `public` e `Red` (patch `BP-01`/`BP-02`, `BR-01` e costi delle difese coperte sono solo `Blue`) | voci `public` e `Blue` (con `blueDetail`) |

IA, pianificatore e LLM ricevono solo la vista del proprio lato: nessun componente decisionale accede allo stato completo.
