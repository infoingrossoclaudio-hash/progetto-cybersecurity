# Verifica e test

Esecuzione: `npm test` (tutti), `npm run test:rules`, `npm run test:balance`. I test girano in Node senza DOM grazie alla separazione del motore.

## Suite

| File | Tipo | Cosa verifica |
|---|---|---|
| `tests/rules.test.ts` | Unitari | Caricamento dati (55 Red, 36 Blue, categorie), setup, sblocchi dell'albero, requisiti di falla, forza della difesa con supporti, attacco fermato/riuscito, finestra di risposta, effetti K7, fine round. Stato con `condizioni: []` e `indiziIniziali: false` per isolare le regole base |
| `tests/condizioni.test.ts` | Unitari + proprietà su più seed | Estrazione del profilo (3 condizioni, 2+1, ambiti distinti, determinismo, ≥ 15 profili su 60 seed); attacco a vuoto e scoperta; punto debole; rivelazione con la ricognizione; vista Red/Blue; pianificatore (percorso fino a K7, alternativo disgiunto, esclusione degli attacchi neutralizzati); situazione di partenza (falla reale, aree distinte, ≥ 8 partenze diverse su 40 seed) |
| `tests/mitre.test.ts` | Unitari | Ogni carta Red e Blue ha una tecnica/mitigazione ATT&CK o una nota che ne motiva l'assenza |
| `tests/report.test.ts` | Integrazione | Una partita simulata viene ricostruita identica da seed + azioni e produce un PDF |
| `tests/terminal.test.ts` | Integrazione | Ogni carta ha output simulato e spiegazione (esito positivo da K3), ogni attacco con tracce ha una vista SOC; partite complete senza errori e con i log privati di ciascun lato non visibili all'altro |
| `tests/balance.test.ts` | Simulazione Monte Carlo | Bilanciamento tra livelli |

## Bilanciamento

`tests/sim.ts` (`runBatch`) gioca *n* partite IA contro IA con seed consecutivi: a ogni passo il giocatore attivo sceglie con `scegliAzioneRedNormale` / `scegliAzioneBlueNormale` sulla propria vista. Il test usa 1500 partite per livello e asserisce:

- `|redPct − atteso| ≤ 6` punti percentuali per ciascun livello;
- `redPct(Script kiddie) < redPct(Criminalità organizzata) < redPct(APT)`.

Con 1500 partite l'errore standard di una proporzione vicina al 50% è circa 1,3 punti, quindi la tolleranza di 6 punti assorbe la variabilità campionaria e intercetta regressioni reali.

## Misure ad hoc

Le metriche riportate in [profilo-clinica.md](profilo-clinica.md#metriche) e [ai-coach.md](ai-coach.md#prestazioni) sono prodotte con script Node (`tsx`) che riusano `creaStato`, `applica`, `vista` e l'IA, come `tests/sim.ts`:

- **varietà**: distribuzione della sequenza dei primi tre attacchi riusciti di fase ≥ 3 (numero di sequenze distinte, quota della più frequente);
- **prestazioni del pianificatore**: `performance.now()` attorno a `pianificaPercorsi` su viste campionate ogni 7 azioni in 200 partite.

## Servizio LLM

`ai_advisor.py` non ha una suite automatica nel repository. È verificato con:

- prove del parser su output simulati in formati diversi (righe numerate, grassetto, motivazione su riga successiva, nome carta al posto della lettera);
- chiamate reali all'endpoint con lo stesso stato ripetuto, controllando varietà delle mosse, aggancio al codice carta e presenza del campo `percorso`;
- campo `raw` nella risposta per ispezionare l'output originale del modello.

## Verifica dell'interfaccia

Le modifiche visibili vengono controllate avviando `npm run dev` e giocando una partita nel browser: evidenziazione della carta consigliata, pannello dei percorsi, profilo della clinica, falla di partenza sulla mappa.
