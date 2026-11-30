# BREACH — Specifica di sviluppo del gioco digitale

> **Aggiornamento (v4):** il gioco digitale ora segue le regole semplificate di `regolamento.md` (v4). La v3 descritta qui sotto è archiviata in `regolamento_v3.md`, e `sim/sim.py` resta il simulatore di riferimento della v3. Il bilanciamento della v4 si verifica con `npm test` (`tests/balance.test.ts`), che simula le partite con il motore TypeScript.


Documento per l'agente di sviluppo (Antigravity). Descrive **cosa costruire** e **come devono funzionare le regole**. La grafica esiste già, è stata fatta a parte: questo documento riguarda motore di gioco, flusso delle partite, IA e integrazione con la grafica.

---

## 1. Obiettivo

Implementare **BREACH**, gioco di carte Red Team contro Blue Team sulla cybersecurity in un ospedale privato (Clinica Santa Venera, di fantasia).

Il gioco deve permettere di:
- giocare **in due sullo stesso dispositivo** (hot-seat), con schermata di passaggio per nascondere le carte;
- giocare **contro l'IA**, scegliendo di essere Red o Blue;
- consultare in partita i **manuali** con le mosse migliori;
- vedere un **registro della partita** che spiega ogni mossa con il concetto di sicurezza reale.

Lingua dell'interfaccia: **italiano**.

---

## 2. File di riferimento (in questa cartella)

| File | Ruolo | Priorità |
|---|---|---|
| `regolamento.md` | **Fonte di verità** delle regole (versione v3) | In caso di conflitto vince questo |
| `data/red_cards.json` | 55 carte Red (K1–K7) con tutti i campi meccanici | Dati da caricare, non riscrivere a mano |
| `data/blue_cards.json` | 36 carte Blue | idem |
| `data/vulnerabilities.json` | 13 vulnerabilità + "Configurazione sicura" | idem |
| `data/patients.json` | 12 pazienti | idem |
| `data/events.json` | 8 eventi | idem |
| `data/threat_agents.json` | 5 Threat Agent (valori bilanciati v3) | idem |
| `data/deck_copies.json` | carte presenti in doppia copia | idem |
| `manuale_blue.md`, `manuale_red.md` | Contenuto del pannello Consigli | Testo da mostrare |
| `sim/sim.py` | **Implementazione di riferimento** in Python: regole, euristiche IA, test di bilanciamento | Da usare come specifica eseguibile |

Il simulatore implementa la v3 con queste opzioni: `toolkit`, `phase_piles`, `draw_n: 3`, `hand_max: 7`, `fatt: 25`, più le soglie dei Threat Agent. In `sim.py` le modalità vecchie (mazzo unico, mulligan) restano solo per confronto: **non vanno implementate**.

---

## 3. Vincoli

- **Non cambiare regole né numeri.** Se qualcosa è ambiguo, segui `sim/sim.py`. Se anche lì non è definito, annotalo nell'elenco "Domande aperte" e scegli la soluzione più semplice.
- **Non rifare la grafica.** Integra quella esistente. Se manca un elemento grafico, usa un segnaposto neutro e segnalalo.
- **Niente emoji** nei testi o nell'interfaccia.
- Domini e comandi sulle carte sono di fantasia (`santavenera.lab`) e servono a scopo didattico: il gioco **non esegue nulla** sul sistema, sono solo testi.

---

## 4. Architettura

```
engine/   motore puro: stato, azioni legali, risoluzione. Nessuna dipendenza dalla UI.
data/     i JSON già pronti
ai/       giocatori automatici (Red e Blue)
ui/       collegamento alla grafica esistente
tests/    test delle regole + test di bilanciamento
```

- **Linguaggio:** usa lo stesso stack della grafica esistente. Se è web, motore in **TypeScript puro**.
- **Motore deterministico:** generatore casuale con seme. Stesso seme + stesse azioni = stessa partita (serve per test e replay).
- **Modello a riduttore:** `stato' = applica(stato, azione)`, con `azioniLegali(stato, giocatore)`. La UI e l'IA usano solo queste due funzioni.
- **Informazione nascosta:** una funzione `vista(stato, giocatore)` restituisce solo ciò che quel giocatore può vedere. La UI disegna sempre la *vista*, mai lo stato completo.

---

## 5. Stato di gioco

| Campo | Contenuto |
|---|---|
| `round` | 1–10 |
| `fase` | vedi §6 |
| `threatAgent` | uno dei 5 |
| `modalita` | black box / grey box / white box |
| `superficie` | per ognuna delle 6 aree: vulnerabilità coperta, `chiusa`, `vistaDalRed`, `vistaDalBlue`, `cubettoRosso` |
| `red` | Risorse, mano (max 7), 6 mazzi per fase (K2–K7), Catena, segnalini Indizio, strumenti della Cassetta usati in questo round, bonus X-Force |
| `blue` | Budget, mano (max 5 dopo la pesca), mazzo, slot difesa (max 5: carta, durata residua, rivelata sì/no) |
| `pazienti` | 8 in gioco: valore, fiducia, violato, uscito, timer d'uscita, effetto speciale |
| `fatturato` | parte da 25 |
| `puntiCartelle`, `pazientiUsciti`, `alterazioniRiuscite` | per le condizioni di vittoria |
| `ransomwareAttivo`, `ddosRoundResidui` | effetti in corso |
| `notifichePendenti` | scadenze GDPR (round entro cui notificare) |
| `eventi` | mazzo Eventi mescolato |
| `registro` | elenco delle azioni con testo spiegato (§10) |

---

## 6. Flusso del round

```
INIZIO PARTITA
  scelta Threat Agent e modalità
  superficie: per ogni area pesca a caso tra le sue vulnerabilità + 1 "Configurazione sicura"
  8 pazienti casuali su 12, Fatturato 25, Blue pesca 5
  modalità grey box: Red riceve I-PERS e guarda 2 aree · white box: Red vede tutte le aree

ROUND (x10)
  1. EVENTO          dal round 2: si gira un Evento e si applica
  2. RIFORNIMENTO    Red: Risorse = min(avanzo, 2) + Risorse del Threat Agent
                     Blue: Budget = min(avanzo, 2) + 5 (± modificatori degli Eventi)
                     Red: RICERCA MIRATA x3 (sceglie mazzo di fase, guarda le prime 3, ne tiene 1, le altre in fondo)
                          poi scarta fino a 7 carte in mano
                     Blue: pesca fino a 5
  3. PIANIFICAZIONE BLUE   istantanee + schieramento coperto negli slot
  4. OPERAZIONI RED        Cassetta K1 (ogni strumento 1 volta per round), K2, max 2 attacchi K3–K7 (APT: 3)
                           ogni attacco apre una FINESTRA DI RISPOSTA BLUE
  5. FINE ROUND            durate −1 (rimuovi difese scadute), ransomware −2, DDoS −2,
                           timer pazienti, sanzioni GDPR scadute (−3 ciascuna)
  controllo vittoria dopo ogni attacco riuscito e a fine round
FINE: dopo il round 10 vince il Blue se il Red non ha vinto
```

In hot-seat, tra la fase 3 e la 4 e dentro ogni finestra di risposta serve una **schermata di passaggio** ("Passa il dispositivo al Blue Team").

---

## 7. Regole di risoluzione

Implementale esattamente così: sono le stesse funzioni di `sim.py` (tra parentesi).

### 7.1 Giocabilità di una carta Red (`playable`)
Una carta è giocabile se:
1. le Risorse bastano (costo modificato dal Threat Agent, vedi `red_cost`);
2. non è vietata dal Threat Agent (Script kiddie: niente K2-01, K2-06, K3-07; APT: niente K7-03);
3. è **K1**, oppure il suo id compare negli `unlocks` di almeno una carta nella Catena;
4. il Red ha tutti i segnalini in `requires_clues`;
5. `requires_vuln`: almeno una delle vulnerabilità indicate è **presente nella sua area, vista dal Red e non chiusa**. `"SEVERE"` = una qualsiasi vulnerabilità vista e aperta di gravità Alta o Critica;
6. casi speciali: K1-07 richiede una vulnerabilità vista e aperta; K7-07 richiede almeno un paziente già violato.

### 7.2 Ricognizione (K1)
- Applica `gains` (segnalini) e `peek` (aree da guardare). `RETE|IOT` = la prima delle due non ancora vista; `ANY` = un'area non vista a caso; `dorks` = guarda WEB solo se contiene V-WEB-2.
- Se il Blue ha in uno slot il **WAF** (BP-04), gli strumenti web (K1-10, K1-11, K1-12) non guardano nulla.
- Ogni area guardata riceve il cubetto rosso (visibile al Blue).
- **Rilevamento:** se la K1 è attiva e una qualsiasi difesa negli slot ha nella checklist una delle sue tracce, il Blue vede le stesse aree.
- La K1 entra nella Catena. Non si può bloccare.

### 7.3 Weaponization (K2)
Paga, applica `gains`, entra nella Catena. Non si può bloccare.

### 7.4 Attacco (K3–K7) e Forza difesa
Punteggio dell'attacco:
- K4-06: 4 se è aperta V-IOT-1, altrimenti 2;
- K3-05: +1 se il Red ha visto V-PERS-2 aperta;
- Hacktivista: +1 sulle carte SOCIAL;
- X-Force (K1-07) attivo: +1 sul prossimo attacco che richiede una vulnerabilità, poi si consuma.

Tracce: quelle della carta; l'Insider aggiunge AUTH a ogni attacco K3+ se non c'è già.

Il Blue sceglie **una** difesa primaria tra:
- gli slot con punteggio, checklist che interseca le tracce e `min_phase` rispettata (gratis);
- le carte `response` in mano (paga il costo).

```
Forza = punteggio della primaria
      + (numero di tracce distinte dell'attacco presenti nella checklist della primaria − 1)
      + min(2, numero di slot di supporto la cui checklist interseca le tracce)
Bloccato se Forza ≥ Punteggio
```

**BR-01 Piano di risposta:** paga 2 e somma due primarie diverse.

Usare una difesa dallo slot la **rivela** (resta scoperta). Effetti al momento dell'uso:
- MFA rimuove I-CRED;
- Isolamento bonifica una K4;
- Cartella civetta fa scartare al Red una carta a caso;
- Takedown bonifica K2-02.

Attacco riuscito: la carta entra nella Catena (le K7 solo se hanno `unlocks`), si applicano `gains` ed `effect_code`.
Attacco bloccato: la carta va negli scarti.

### 7.5 Effetti finali (`effect_code`)
| Codice | Effetto |
|---|---|
| `read1` | viola 1 paziente, −1 Fiducia |
| `exfil2` | viola 2 pazienti, −2 Fiducia (−1 se c'è BP-12 Crittografia) |
| `exfil1` | viola 1 paziente, −2 Fiducia (−1 con Crittografia) |
| `alter` | viola 1 paziente, −2 Fiducia, −2 Fatturato, +1 alterazioni riuscite |
| `ransom` | tutti −1 Fiducia, ransomware attivo (−2 Fatturato a fine di ogni round finché non c'è BR-05 con BP-13 in slot) |
| `ddos` | −2 Fatturato per 2 round |
| `extort` | i pazienti già violati −1 Fiducia |
| `fakenews` | i pazienti con Fiducia 1 −1 (Romano anche con Fiducia 2) |
| `account` | tutti −1 Fiducia |

Le tre azioni SOCIAL non fanno danni se il Blue ha in slot BP-14 Prebunking.

**Violazione:**
- Il Red sceglie il bersaglio (l'IA prende il paziente non violato con Valore più alto; l'Hacktivista quello con meno Fiducia).
- La prima violazione di un paziente dà i suoi **punti Valore** al Red (tranne all'Hacktivista).
- Ogni violazione aggiunge una **notifica GDPR** con scadenza a fine del round successivo.
- Effetti speciali: Bellini −2 Fatturato; Ricci dà I-PERS al Red.

**Fiducia 0:** il paziente esce; Fatturato −(Valore × 2), Ferri −1 in più. Esposito esce 2 round dopo.

### 7.6 Pianificazione Blue
- Carte **instant**: si giocano solo in questa fase, con gli effetti descritti in `blue_cards.json`. Patch e Hardening richiedono che il Blue **conosca** l'area.
- Carte **slot**: si schierano coperte, massimo 5. Schierare BP-08, BP-09 o BP-10 chiude subito le vulnerabilità indicate e toglie i relativi segnalini.

### 7.7 Vittoria
Si controlla dopo ogni attacco riuscito e a fine round:
- Fatturato ≤ 0 → vince il Red;
- obiettivo del Threat Agent raggiunto (`threat_agents.json`) → vince il Red;
- fine del round 10 → vince il Blue.

---

## 8. Modalità e informazione nascosta

| Il Red vede | Il Blue vede |
|---|---|
| la sua mano, i suoi mazzi (solo quanti ne restano), la Catena | la sua mano |
| le vulnerabilità che ha guardato | le vulnerabilità che conosce (VA, PT, HIBP, rilevamento) |
| cubetti rossi | cubetti rossi (dove ha guardato il Red, non cosa ha trovato) |
| slot Blue: coperti, tranne quelli rivelati | i suoi slot, tutti |
| Indizi, Catena, pazienti, Fatturato (pubblici) | idem |

Opzioni di partita: Threat Agent (scelta o casuale), modalità black/grey/white box, seme (facoltativo, per rigiocare).

---

## 9. IA

Porta le euristiche di `sim.py` come livello **Normale**:
- **Red:** `red_turn`, `red_value`, `est_block`, `phase_draw`.
- **Blue:** `blue_plan`, `blue_respond`.

Facoltativo, livello **Difficile**: valuta ogni azione legale simulando 30–50 prosecuzioni con l'IA Normale e scegli la migliore.

L'IA deve giocare solo con la propria *vista* (§4): niente accesso alle carte coperte dell'avversario.

---

## 10. Pannello Consigli e registro didattico

**Consigli:** un pannello sempre apribile, con il contenuto dei manuali.
- Blue: le 5 difese migliori per ogni traccia.
- Red: le mosse migliori contro le difese note, per vulnerabilità e per Threat Agent.
- **Le classifiche sono assolute e non vanno filtrate né riordinate in base alle carte in mano.** Sceglie il giocatore. È ammesso solo un segno visivo leggero sulle voci che il giocatore ha in mano, senza cambiare l'ordine.
- Quando il Red rivela un attacco, il pannello del Blue si apre già sulla sezione delle sue tracce.

**Registro:** ogni azione genera una riga leggibile con il concetto reale. Esempio:
> Round 3 · Red usa Dirb sul sito: centinaia di richieste 404 nei log (traccia WEB). Il Blue la rileva con l'analisi dei log e vede la stessa area.

---

## 11. Test

1. **Regole:** test unitari per ogni punto del §7 (giocabilità, forza difesa con supporti e tracce multiple, WAF, rilevamento, ricerca mirata, crittografia, prebunking, GDPR, uscita dei pazienti, ogni condizione di vittoria).
2. **Bilanciamento:** fai giocare IA Normale contro IA Normale, 2000 partite per Threat Agent. Le vittorie Red devono restare entro **±5 punti** da questi valori (gli stessi di `sim.py`):

| Threat Agent | Vittorie Red | Durata media |
|---|---|---|
| Script kiddie | 41% | 8,8 round |
| Criminalità organizzata | 40% | 8,7 |
| Hacktivista | 38% | 8,8 |
| Insider | 29% | 8,6 |
| APT | 42% | 8,6 |

   Se i valori escono dalla fascia, il motore è diverso dal riferimento: correggi il motore, **non i numeri delle carte**.
3. **Replay:** una partita salvata (seme + azioni) deve ricostruire lo stesso stato finale.

---

## 12. Tappe

| # | Tappa | Fatto quando |
|---|---|---|
| 1 | Caricamento dati e modello di stato | i JSON sono caricati e validati, il setup produce uno stato valido |
| 2 | Motore completo | §7 implementato, test delle regole verdi |
| 3 | IA Normale + test di bilanciamento | i valori del §11 sono nella fascia |
| 4 | Collegamento con la grafica | partita completa giocabile contro l'IA |
| 5 | Hot-seat con schermate di passaggio | partita completa in due |
| 6 | Pannello Consigli + registro | contenuti dei manuali visibili, registro leggibile |
| 7 | Rifinitura | salvataggio/replay, scelta del seme, IA Difficile facoltativa |

---

## 13. Domande aperte (non bloccanti)

- **Insider** più debole degli altri (29%): in attesa di playtest, non modificarlo.
- **BD-09 Threat Intelligence** non è simulata in `sim.py`: implementa "guarda le prime 3 carte di un mazzo di fase del Red e rimettile nell'ordine che vuoi".
- **Eventi** "Patch Tuesday" e "Fake news virale" sono semplificati nel simulatore: implementali come da `regolamento.md`.
- **Amplificatori:** nel simulatore c'è solo il Prebunking (attenuatore). Implementa anche "+1 danno SOCIAL se nello stesso round c'è stata una violazione vera", come scritto nel §7 del regolamento. È una piccola differenza dal riferimento e va segnalata nei risultati di bilanciamento.
