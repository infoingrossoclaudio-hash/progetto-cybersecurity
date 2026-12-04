# Protocollo di valutazione empirica (User Study)

Protocollo sperimentale progettato per valutare l'efficacia didattica, l'usabilità e l'impatto dell'AI Coach (`qwen2.5:3b`) e del cyber range integrato con HexStrike AI in un corso universitario di Cybersecurity (es. SERLAB, Università di Bari).

## 1. Domande di ricerca (Research Questions)

- **RQ1 (Apprendimento):** L'uso di BREACH con laboratorio reale e AI Coach produce un miglioramento statisticamente significativo nella comprensione di Cyber Kill Chain, MITRE ATT&CK e difesa in profondità (Post-Test vs Pre-Test)?
- **RQ2 (Valore dell'AI generativa e del cyber range):** Gli studenti che giocano con **AI Coach locale + terminale reale + HexStrike** ottengono un guadagno di apprendimento maggiore rispetto a chi gioca solo con la componente strategica a carte?
- **RQ3 (Aderenza e fiducia nell'AI Coach):** In che misura gli studenti seguono i consigli dell'LLM (`adherenceRate` dal JSON di telemetria) e come varia tale aderenza tra principianti e studenti più esperti?
- **RQ4 (Avversario euristico vs generativo):** Giocare da Blue Team contro l'IA avversaria **LLM Qwen + HexStrike** viene percepito come più realistico/stimolante rispetto all'IA euristica deterministica?

## 2. Disegno sperimentale

Disegno **between-subjects** (o *crossover* su due sessioni di laboratorio da 60 minuti ciascuna), con partecipanti $N \ge 20$ studenti assegnati casualmente (stratificati per punteggio del Pre-Test) a due gruppi:

| Gruppo | Configurazione BREACH | Modalità consigliata |
|---|---|---|
| **Controllo (G1)** | Gioco a carte + guida statica Kill Chain (senza AI Coach LLM e senza terminale live) | Blue vs AI (Euristica), seed fissato (es. `2026`) |
| **Trattamento (G2)** | Gioco completo + AI Coach (`qwen2.5:3b`) + terminali reali Kali/Blue + HexStrike AI | 1 partita Blue vs AI (HexStrike attaccante, opzionalmente `QWEN + HEXSTRIKE`) + 1 partita Red vs AI (HexStrike consigliere) |

### Timeline della sessione (60 min)
1. **Min 0–5:** Consenso informato anonimo e assegnazione codice partecipante casuale (`P01`, `P02`, …).
2. **Min 5–13:** **Pre-Test** oggettivo (8 domande a scelta multipla, senza feedback immediato).
3. **Min 13–18:** Breve briefing sulle regole base (o Tutorial integrato in BREACH).
4. **Min 18–48:** Sessione di gioco (30 minuti). Al termine della partita ogni studente clicca **ESPORTA DATI (JSON)** e carica il file anonimo con il proprio codice `Pxx`.
5. **Min 48–56:** **Post-Test** (8 domande isomorfe al Pre-Test) + **SUS** (10 item) + **5 item Likert** specifici su Qwen/HexStrike/terminale reale.
6. **Min 56–60:** Debriefing collettivo con discussione della matrice MITRE ATT&CK.

## 3. Strumento Pre-Test / Post-Test (8 domande)

Punteggio: `1` punto per risposta corretta, `0` per errata (scala `0–8`). Guadagno normalizzato di Hake:

$$g = \frac{\text{Post} - \text{Pre}}{8 - \text{Pre}}$$

| # | Costrutto | Domanda (esempio Pre-Test) | Risposta corretta |
|---|---|---|---|
| Q1 | Cyber Kill Chain (ordine) | Quale fase precede direttamente la *Delivery* (Consegna) nella Cyber Kill Chain? | *Weaponization* (Preparazione) |
| Q2 | Recon attiva vs passiva | Quale azione genera traffico diretto verso il bersaglio ed è quindi osservabile dal SOC? | Scansione servizi con `nmap -sV` (vs OSINT passivo) |
| Q3 | MITRE ATT&CK | A quale tattica MITRE ATT&CK corrisponde la tecnica `T1595` (Active Scanning)? | *Reconnaissance* (`TA0043`) |
| Q4 | Difesa in profondità | Se un attaccante supera il perimetro Web con SQL Injection, quale misura limita la propagazione interna? | Segmentazione di rete / principio del privilegio minimo (`M1030`) |
| Q5 | Contenimento SOC | In Linux, quale regola `iptables` blocca immediatamente i pacchetti in ingresso da un IP attaccante? | `iptables -I INPUT -s <IP> -j DROP` |
| Q6 | Impatto clinico & priorità | Con budget limitato, quale fase della Kill Chain conviene interrompere prima per ridurre il rischio complessivo? | Il primo nodo scoperto lungo la catena più vicina a K7 |
| Q7 | Fingerprinting & audit | Cosa indica `80/tcp open http Apache httpd` nell'output di Nmap? | Servizio HTTP attivo esposto sulla porta 80 con banner versione |
| Q8 | AI & sicurezza del lab | Perché un agente AI offensivo in un cyber range deve operare in rete `internal: true` senza esposizione pubblica? | Per impedire esecuzione remota non autorizzata e traffico verso target esterni |

*(Per il Post-Test utilizzare domande isomorfe sullo stesso costrutto con scenari/esempi differenti per evitare effetto memoria.)*

## 4. Usabilità (SUS) e percezione didattica

### System Usability Scale (SUS — scala Likert 1–5: *1 = Fortemente in disaccordo*, *5 = Fortemente d'accordo*)
1. Penso che mi piacerebbe utilizzare questo sistema frequentemente.
2. Ho trovato il sistema inutilmente complesso.
3. Ho pensato che il sistema fosse facile da usare.
4. Penso che avrei bisogno del supporto di una persona tecnica per poter usare questo sistema.
5. Ho trovato le varie funzioni del sistema ben integrate.
6. Ho pensato che ci fossero troppe incongruenze nel sistema.
7. Immagino che la maggior parte delle persone imparerebbe a usare questo sistema molto rapidamente.
8. Ho trovato il sistema molto macchinoso da usare.
9. Mi sono sentito molto sicuro nell'usare il sistema.
10. Ho dovuto imparare molte cose prima di poter iniziare a usare questo sistema.

Formula standard SUS (`0–100`): $\text{SUS} = 2.5 \times \left(\sum_{i \in \{1,3,5,7,9\}} (x_i - 1) + \sum_{i \in \{2,4,6,8,10\}} (5 - x_i)\right)$. Soglia accettabile di letteratura: $\ge 68$.

### Item aggiuntivi BREACH (scala Likert 1–5)
- **E1:** I suggerimenti strategici dell'AI Coach (Qwen) mi hanno aiutato a capire come collegare le fasi della Kill Chain.
- **E2:** Vedere comandi ed esiti reali nei terminali Kali/SOC ha reso i concetti più concreti rispetto alle sole carte.
- **E3:** Sapere che l'avversario (o il consigliere) usa un tool offensivo reale (HexStrike AI) ha aumentato il mio coinvolgimento.
- **E4:** Il blocco reale tramite `ban-red` ha chiarito come funziona il contenimento in un SOC.
- **E5:** Consiglierei questo laboratorio per corsi introduttivi di cybersecurity.

## 5. Piano di analisi statistica e integrazione con la telemetria JSON

Ogni file `breach-telemetry-seed-*.json` esportato dal gioco viene incrociato tramite il solo codice anonimo `Pxx` con Pre/Post/SUS:

| Analisi | Variabili | Test statistico |
|---|---|---|
| Guadagno di apprendimento intra-gruppo (RQ1) | `Post - Pre` per ciascun gruppo | Test di Wilcoxon per dati appaiati (o *t*-test se Shapiro-Wilk $p > 0.05$) + effect size $r$ / Cohen's $d$ |
| Confronto Controllo vs Trattamento (RQ2) | Guadagno normalizzato $g$ tra G1 e G2 | Mann-Whitney U (due code, $\alpha = 0.05$) + Cliff's $\delta$ |
| Aderenza AI Coach vs apprendimento (RQ3) | `aiCoach.adherenceRate` vs `Post - Pre` | Correlazione di Spearman $\rho$ |
| Impatto contenimento reale | `hexStrike.blockRate` vs `outcome.finalFatturato` | Correlazione di Spearman $\rho$ e statistiche descrittive |
| Confronto IA Euristica vs LLM (RQ4) | `config.aiOpponentMode` vs durata, `E3`, esito | Statistiche descrittive + Mann-Whitney U |

## 6. Etica, privacy e GDPR

- Nessun dato personale identificativo (nome, email, matricola, IP) è salvato dal client BREACH né incluso nel JSON esportato.
- La telemetria vive esclusivamente in memoria nel browser e viene salvata localmente solo su azione esplicita dello studente (**ESPORTA DATI (JSON)**).
- La partecipazione allo studio è volontaria, anonima e del tutto indipendente dalla valutazione d'esame.
