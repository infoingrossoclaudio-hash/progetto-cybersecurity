# Variabilità per partita

File: `src/engine/condizioni.ts`, `src/engine/reducer.ts` (`creaStato`, `indiziDiPartenza`, `scopriCondizione`), `src/engine/rules.ts` (`forzaAttacco`). Test: `tests/condizioni.test.ts`.

Tre sorgenti di variabilità, tutte funzioni del seed:

| Sorgente | Flusso RNG | Spazio | Visibilità iniziale |
|---|---|---|---|
| Falle per area | principale (`choice` su `AREA_VULN_POOLS[area]`) | 4 × 3⁵ = 972 combinazioni | nessuna |
| Situazione di partenza | derivato, sale `0x51ed270b` | area nota al Red × area nota al Blue | Red: 1 falla; Blue: 1 area |
| Profilo della clinica | derivato, sale `0x9e3779b9` | 2 forti + 1 debole in ambiti distinti | Blue: tutto; Red: nulla |

## 1. Falle per area

```
AREA_VULN_POOLS = {
  WEB:       [WEB-1, WEB-2, WEB-3, SAFE],
  RETE:      [RETE-1, RETE-2, SAFE],
  PERSONE:   [PERS-1, PERS-2, SAFE],
  FISICO:    [FIS-1, FIS-2, SAFE],
  FORNITORI: [FORN-1, FORN-2, SAFE],
  IOT:       [IOT-1, IOT-2, SAFE],
}
```

Una falla estratta uniformemente per area. Il numero atteso di aree vulnerabili è 3/4 + 5·2/3 ≈ 4,08.

## 2. Situazione di partenza

```
indiziDiPartenza(state):
  rnd ← rngDerivato(seed, 0x51ed270b)
  V   ← { a ∈ AREAS : superficie[a].vulnId ≠ SAFE }
  se V ≠ ∅:
     aR ← V[⌊rnd()·|V|⌋];  superficie[aR].vistaDalRed ← true
     log(Red, FONTE_INDIZIO[aR] + nome falla)
  aB ← (AREAS \ {aR})[⌊rnd()·5⌋]; superficie[aB].vistaDalBlue ← true
  log(Blue, esito audit: falla ancora aperta | area sicura)
```

- La falla nota al Red è sempre reale (mai `SAFE`); l'area nota al Blue è sempre diversa da quella del Red e può essere sicura.
- Il Blue non riceve informazioni su quale falla conosca il Red.
- `FONTE_INDIZIO` associa a ogni area una fonte plausibile (forum di sicurezza, elenchi venduti sul dark web, ex dipendente, recensione, broker di accessi iniziali, motore di ricerca IoT).
- Disattivabile con `creaStato({ indiziIniziali: false })` (usato in `tests/rules.test.ts` per isolare le regole base).

## 3. Profilo della clinica

### Struttura

```ts
interface CondizioneDef {
  id: CondizioneId;
  tipo: 'forte' | 'debole';
  modificatore: number;        // < 0 forte, > 0 debole
  categoria?: Categoria;       // tocca tutti gli attacchi di questa categoria
  carte?: string[];            // oppure carte specifiche
  ambito: Categoria;           // per il vincolo di non sovrapposizione
  rivelataDa: string[];        // carte K1 che la rivelano al Red
  mitre?: string;              // mitigazione ATT&CK corrispondente
}
```

### Catalogo

| id | tipo | mod | bersaglio | ambito | rivelataDa | MITRE |
|---|---|---|---|---|---|---|
| `FORMAZIONE_PHISHING` | forte | −2 | K3-01, K3-02, K4-01 | PERSONE | K1-02, K1-03, K1-15 | M1017 |
| `MFA` | forte | −2 | categoria ACCESSI | ACCESSI | K1-05, K1-13 | M1032 |
| `PATCH` | forte | −2 | K4-02, K4-03, K4-04 | WEB | K1-09, K1-11, K1-12, K1-13 | M1051 |
| `SEGMENTAZIONE` | forte | −2 | K5-04, K6-01, K6-02 | RETE | K1-04, K1-09 | M1030 |
| `VIGILANZA` | forte | −2 | K3-06, K3-04, K4-09 | PERSONE | K1-14 | — |
| `EDR` | forte | −1 | categoria PC | PC | K1-13 | M1040 |
| `PERSONALE_STANCO` | debole | +1 | categoria PERSONE | PERSONE | K1-03, K1-15 | — |
| `PC_OBSOLETI` | debole | +1 | categoria PC | PC | K1-09, K1-13 | — |
| `PORTALE_TRASCURATO` | debole | +1 | categoria WEB | WEB | K1-06, K1-10, K1-11, K1-12 | — |
| `PASSWORD_CONDIVISE` | debole | +1 | categoria ACCESSI | ACCESSI | K1-05, K1-15 | — |

### Estrazione

```
estraiProfilo(seed):
  rnd ← rngDerivato(seed, 0x9e3779b9)
  scelte ← [], ambiti ← ∅
  per pool in [FORTI, FORTI, DEBOLI]:
     candidati ← { c ∈ pool \ scelte : ambito(c) ∉ ambiti }
     c ← candidati[⌊rnd()·|candidati|⌋]
     scelte += c; ambiti += ambito(c)
  return scelte            // |scelte| = 3, ambiti distinti
```

Il vincolo sugli ambiti impedisce combinazioni contraddittorie (es. `FORMAZIONE_PHISHING` + `PERSONALE_STANCO`). Il test verifica almeno 15 profili distinti su 60 seed.

### Applicazione

```
condizioneTocca(cond, card) ⇔ card.phase ≥ 3 ∧ (card.id ∈ cond.carte ∨ card.categoria = cond.categoria)
modProfilo(card)            = Σ_{cond ∈ profilo, condizioneTocca} cond.modificatore
forzaAttacco(card)          = max(0, score + xforce + modProfilo)
```

Con forza 0 l'attacco è sempre fermato (`difesa ≥ 0`), anche senza difese schierate: viene registrato come "attacco a vuoto" con la condizione responsabile.

### Scoperta da parte del Red

`scopriCondizione(state, id, come)` imposta `scopertaDalRed = true` (idempotente) e scrive una voce visibile solo al Red con effetto e corrispettivo reale. Avviene:

- in `RED_USA_K1`, per ogni condizione con `card.id ∈ rivelataDa`, salvo che lo strumento sia bloccato dal WAF;
- in `RED_COMPRA` di fase ≥ 3, per ogni condizione che tocca la carta, **prima** della risoluzione (il Red impara a proprie spese).

La vista espone `condizioni` (scoperte, per il Red; tutte, per il Blue) e `condizioniNascoste` (solo Red).

### Uso da parte dei decisori

| Componente | Condizioni usate |
|---|---|
| IA Red (`ai/index.ts`, `valoreAcquisto`) | Solo quelle in `vista.condizioni`; scarta attacchi con forza prevista ≤ 0 |
| IA Blue (`minacce`) | Tutte; stima la minaccia per categoria con la forza modificata |
| Pianificatore | Quelle in vista; vedi [ai-coach.md](ai-coach.md) |

## Metriche

Simulazione IA contro IA, seed 1…800 per livello (script equivalente a `tests/sim.ts`), 2026-12-04. "Catena più frequente" = quota di partite con la stessa sequenza dei primi tre attacchi riusciti di fase ≥ 3.

| Livello | Red vince, base | + profilo | + profilo + partenza | Catena più frequente, base | finale |
|---|---|---|---|---|---|
| Script kiddie | 31,9% | 30,8% | 30,5% | 26% | 18% |
| Criminalità organizzata | 44,9% | 47,5% | 49,3% | 24% | 15% |
| APT | 59,9% | 58,9% | 58,3% | 47% | 36% |

Il tasso di vittoria resta entro la tolleranza del test di bilanciamento (±6 punti dal valore atteso, ordine crescente tra livelli); la ripetitività delle catene d'attacco si riduce di 8-12 punti.
