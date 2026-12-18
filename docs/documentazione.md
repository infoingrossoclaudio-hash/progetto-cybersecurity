# BREACH — Documentazione

**Gruppo:** DeliverTeam · **Progetto:** BREACH (Clinica Santa Venera)  
**Versione:** 4.5 · **Data di rilascio:** 18/12/2026  
**Corso:** Sicurezza Informatica — a.a. 2026/2027 [ICD] — Dipartimento di Informatica, Università degli Studi di Bari

> Nota: questa versione Markdown è la copia pubblica in repository (priva di matricole, indirizzi email personali o IP privati). La versione PDF completa (`BREACH_Documentazione.pdf`) è generata localmente per la consegna.

---

## Indice

1. [Specifica dei Requisiti](#1-specifica-dei-requisiti)
   - 1.1 Introduzione
   - 1.2 Stakeholder
   - 1.3 Requisiti funzionali (`IF-1` – `IF-30`)
   - 1.4 Requisiti non funzionali
2. [Architettura e Progettazione](#2-architettura-e-progettazione)
   - 2.1 Matrice Requisiti – Moduli
   - 2.2 Product Requirement Specification (Casi d'uso)
   - 2.3 System Architecture (Componenti e Interfacce)
   - 2.4 Detailed Product Design (Classi e Diagrammi di Sequenza)
   - 2.5 Data Modeling and Design
3. [Prompt](#3-prompt)
   - 3.1 Prompt Engineering per l'AI Coach (`Qwen 2.5 3B`)
   - 3.2 Qualità dei requisiti e verifica automatica
4. [Glossario](#4-glossario)
   - 4.1 Acronimi
   - 4.2 Definizioni

---

## 1. Specifica dei Requisiti

### 1.1 Introduzione

Il sistema software **BREACH** sviluppato dal **DeliverTeam** è una piattaforma didattica ibrida di simulazione **Red Team vs Blue Team** ambientata nello scenario ospedaliero della *Clinica Santa Venera*. Esso integra un gioco di carte tattico a turni (basato sulle 7 fasi sequenziali obbligatorie della Cyber Kill Chain e mappato su MITRE ATT&CK Enterprise), un **Cyber Range Docker isolato** accessibile da browser (`Kali Linux`, target vulnerabile `DVWA` con MariaDB, console SOC `Blue Team` con comandi Linux reali e agente offensivo `HexStrike AI 6.0.0`), un **AI Coach & Chatbot multi-turno locale** basato su LLM (`Qwen 2.5 3B` via Ollama), un **browser Firefox ESR multi-scheda simulato** con DevTools F12 e laboratorio SQL a 3 livelli, oltre a una **CTF Arena** con 3 sfide brevi standalone eseguibili simultaneamente nel browser da un'intera classe. L'interfaccia è ottimizzata anche per dispositivi mobili e affiancata dalla fascia istituzionale UniBa / SERLAB / DeliverTeam.

### 1.2 Stakeholder

**Studente / Giocatore Red Team**
- Pianificare catene d'attacco realistiche rispettando le 7 fasi sequenziali della Cyber Kill Chain e il ritmo di 1 fase per turno;
- Condurre ricognizioni (sia tramite carte sia su terminale Kali/browser con DevTools e Google Dorks) partendo da una reale condizione di *black box* sulle difese del Blue;
- Ricevere supporto strategico da AI Coach (`Qwen 2.5 3B`), Chatbot multi-turno e `HexStrike AI` coerente con la fase corrente e privo di attacchi già bloccati;
- Completare sfide pratiche sul Cyber Range (recon HTTP, SQL Injection, Command Injection, LFI su DVWA) per ottenere vantaggi in partita.

**Studente / Giocatore Blue Team**
- Proteggere pazienti e fatturato della clinica schierando difese coperte, supporti, patch e carte di Risposta;
- Monitorare il bersaglio reale via console SOC usando comandi Linux standard (`getent`, `ss`, `tshark`, `tcpdump`, `curl`) e contenere l'attaccante tramite `iptables`;
- Ricevere dall'AI Coach e dal Chatbot Qwen consigli concreti di remediation tecnica e un Path di Difesa prioritizzato sulle minacce del Red;
- Completare le 3 sfide closed-loop Blue Team (firewall `iptables DROP`, Threat Hunting IP ostile, Audit HTTP porta 80).

**Studente Scuole Superiori / Partecipante CTF Arena**
- Affrontare 3 sfide brevi (~5 min) autonome via link diretto (`?ctf=1`, `?ctf=2`, `?ctf=3`) in parallelo con il resto della classe senza collisioni di sessione;
- Sperimentare ricognizione di rete su terminale Kali simulato, autenticazione SQL / analisi metadati PNG con 5 cifrature diverse e analisi accessi SOC / OSINT.

**Docente / Valutatore**
- Configurare scenari riproducibili tramite seed deterministico e livelli di difficoltà tarati (`Script kiddie`, `Criminalità organizzata`, `APT`);
- Verificare la copertura del framework **MITRE ATT&CK** raggiunta durante l'esercitazione;
- Esportare report PDF e telemetria JSON anonimizzata per analisi didattiche e sperimentali.

**Amministratore Infrastruttura Cyber Range**
- Garantire isolamento totale della rete laboratorio (`internal: true`) verso Internet e mancata esposizione pubblica dell'API MCP di HexStrike (`:8888`);
- Verificare rapidamente gli invarianti di sicurezza e le prestazioni del modello LLM sulla VM ARM64.

### 1.3 Requisiti funzionali

#### 1.3.1 IF-1
*Come* giocatore, *Voglio* configurare una nuova partita scegliendo modalità (`vs IA`, `Hotseat`, `Online`), fazione (`Red`/`Blue`), livello del Threat Agent, eventuale seed e modalità IA avversaria (`Euristica` o `Qwen + HexStrike LLM`), *Così da* adattare la simulazione allo scenario didattico desiderato.

#### 1.3.2 IF-2
*Come* giocatore Blue Team, *Voglio* giocare carte di difesa, supporto, effetto o istantanee dal mio mazzo rispettando il budget di turno e il limite di 5 slot, *Così da* proteggere le categorie esposte e chiudere le vulnerabilità scoperte.

#### 1.3.3 IF-3
*Come* giocatore Red Team, *Voglio* eseguire azioni di Ricognizione (`K1`) sulle aree della clinica per scoprire falle e sbloccare la fase successiva, *Così da* individuare il vettore d'ingresso più efficace.

#### 1.3.4 IF-4
*Come* giocatore Red Team, *Voglio* avanzare lungo la Cyber Kill Chain acquistando carte di fase `K2`–`K7` con il vincolo di massimo una fase della Kill Chain per turno, *Così da* simulare un avanzamento realistico a round senza salti istantanei.

#### 1.3.5 IF-5
*Come* giocatore Blue Team, *Voglio* intervenire con una carta di Risposta nella finestra `RISPOSTA_BLUE` quando un attacco Red sta per superare le mie difese schierate, *Così da* bloccare attacchi critici in tempo reale.

#### 1.3.6 IF-6
*Come* sistema, *Voglio* risolvere ogni attacco confrontando forza d'attacco (inclusi modificatori clinica e `X-Force`) con difesa di categoria (slot + supporti + `IR Plan` + Risposta), aggiornando catena Red, fiducia pazienti, fatturato e condizioni di vittoria, *Così da* garantire coerenza deterministica delle regole.

#### 1.3.7 IF-7
*Come* giocatore Red Team, *Voglio* operare in isolamento *black box* rispetto alle carte coperte, alla mano, al budget, ai log privati e alle patch Blue su aree non ancora scansionate, *Così da* replicare l'asimmetria informativa di un pentest reale.

#### 1.3.8 IF-8
*Come* giocatore, *Voglio* consultare il mazzo esteso di 60 carte Red (incluse le 5 carte avanzate di Fase 5–6 `K5-06..08`, `K6-04..05`) e 36 carte Blue con dettagli, costi, categorie e mapping MITRE ATT&CK, *Così da* collegare ogni mossa tattica allo standard industriale.

#### 1.3.9 IF-9
*Come* giocatore, *Voglio* visualizzare i percorsi consigliati della Kill Chain (Percorso A e Percorso B) sincronizzati tra plancia, mano e pannello AI Coach, *Così da* avere suggerimenti coerenti e privi di attacchi già bloccati da difese rivelate.

#### 1.3.10 IF-10
*Come* giocatore Red o Blue, *Voglio* interrogare l'AI Coach locale (`Qwen 2.5 3B`) con eventuali domande libere ricevendo strategia principale, alternativa, contromossa e scelta percorso in italiano corretto, *Così da* comprendere le ragioni tattiche e tecniche di ogni scelta.

#### 1.3.11 IF-11
*Come* giocatore Red Team, *Voglio* consultare il pannello `HexStrike AI` ed eseguire una `SONDA REALE` sul bersaglio isolato ricevendo carte consigliate adattate alla fase corrente (`K1`–`K7`) e una guida didattica sull'output, *Così da* integrare l'analisi live del target nella strategia di gioco.

#### 1.3.12 IF-12
*Come* giocatore Blue Team in modalità `vs IA`, *Voglio* che le mosse Red dell'IA attivino sonde reali di HexStrike contro `bersaglio` e che il mio blocco firewall (`iptables -I INPUT -s <IP> -j DROP`) fermi concretamente il traffico, *Così da* osservare sui sensori SOC l'effetto diretto delle contromisure.

#### 1.3.13 IF-13
*Come* giocatore, *Voglio* interagire con un terminale Linux reale (`Kali` per Red, `SOC` per Blue) via `ttyd` con sblocco carte dopo il login sul terminale (o sblocco manuale offline), *Così da* associare ogni carta a comandi reali di rete e sistema.

#### 1.3.14 IF-14
*Come* giocatore, *Voglio* navigare il browser integrato stile Firefox ESR con portale della *Clinica Santa Venera*, certificato TLS cliccabile, pannello `</> DevTools` (Elements, Network, Cookies, Console), pagina Google Dorks, `/wp-login.php`, `/api/v1/status` e clone phishing realistico, *Così da* svolgere ricognizione web e analisi vulnerabilità realistiche.

#### 1.3.15 IF-15
*Come* giocatore Blue Team, *Voglio* verificare nel pannello `SFIDE` l'attivazione reale di una regola `iptables DROP` su `kali`/`hexstrike` per ottenere bonus in partita (`+1 Budget`, area `RETE` rivelata, `+1 Difesa`), *Così da* collegare la difesa di sistema all'andamento della simulazione.

#### 1.3.16 IF-16
*Come* giocatore Red Team, *Voglio* verificare nel pannello `SFIDE` la versione reale del server HTTP di `bersaglio` (`verify_recon`) per ottenere `+1 Risorsa` e rivelare l'area `WEB`, *Così da* premiare la ricognizione manuale sul terminale Kali.

#### 1.3.17 IF-17
*Come* giocatore Red Team, *Voglio* completare una challenge stile CTF estraendo via SQL Injection un utente non-admin dal database MariaDB reale di DVWA (`verify_sqli`) per ottenere `+2 Risorse` e `+1 Forza WEB`, *Così da* esercitare lo sfruttamento reale di vulnerabilità web.

#### 1.3.18 IF-18
*Come* giocatore, *Voglio* giocare una partita online 1v1 con un altro studente tramite codice stanza P2P (`PeerJS`) dove solo l'host detiene lo stato completo e trasmette le viste filtrate, *Così da* sfidarsi a distanza preservando l'informazione nascosta.

#### 1.3.19 IF-19
*Come* giocatore, *Voglio* visualizzare la mappa interattiva della clinica con cross-highlighting tra carte in mano, aree bersaglio e difese schierate, *Così da* leggere immediatamente relazioni spaziali e coperture.

#### 1.3.20 IF-20
*Come* giocatore, *Voglio* attivare la modalità Schermo Intero sia dal Menu Iniziale sia dalla plancia di gioco, *Così da* fruire dell'intera interfaccia in `100vh` senza distrazioni.

#### 1.3.21 IF-21
*Come* docente o studente, *Voglio* esportare a fine partita un report PDF completo (ricostruito deterministicamente da seed e log azioni) con riepilogo eventi, superficie e matrice MITRE ATT&CK, *Così da* documentare e valutare l'esercitazione svolta.

#### 1.3.22 IF-22
*Come* ricercatore o docente, *Voglio* esportare a fine partita la telemetria anonima in formato JSON (durata, aderenza ai consigli AI, sonde HexStrike bloccate, sfide CTF verificate, copertura MITRE), *Così da* condurre analisi quantitative su studi utente.

#### 1.3.23 IF-23
*Come* giocatore, *Voglio* poter giocare anche con la postazione simulata offline quando il laboratorio remoto non è raggiungibile, *Così da* garantire continuità didattica in qualsiasi aula o rete.

#### 1.3.24 IF-24
*Come* amministratore del Cyber Range, *Voglio* eseguire script automatici di verifica dell'isolamento di rete (`verify-isolation.sh`) e di benchmark LLM (`bench_llm.py`), *Così da* certificare sicurezza e prestazioni dell'infrastruttura prima delle sessioni in aula.

#### 1.3.25 IF-25
*Come* giocatore Red o Blue, *Voglio* conversare con un **Chatbot multi-turno basato su Qwen 2.5 3B** consapevole dello stato di partita (nel rispetto del Black-Box) e completare fino a **7 sfide closed-loop sul Cyber Range** (4 Red: Recon Apache, SQLi, Command Injection, LFI; 3 Blue: Firewall `iptables`, Threat Hunting SOC, Audit HTTP), *Così da* ricevere spiegazioni interattive e collegare attivamente gli esercizi pratici alla partita.

#### 1.3.26 IF-26
*Come* giocatore principiante, *Voglio* leggere spiegazioni in parole semplici direttamente sulle 96 carte e nella barra live **Lente Carta**, vedere un **Recap di inizio turno** (pazienti, fatturato, Kill Chain `1–7`, eventi) e rispettare il percorso obbligatorio e sequenziale `1 → 7` della Kill Chain per vincere, *Così da* comprendere subito ogni mossa e seguire una progressione realistica.

#### 1.3.27 IF-27
*Come* studente Blue Team, *Voglio* operare nel terminale SOC esclusivamente con comandi Linux reali (`getent`, `iptables`, `ss`, `tshark`, `tcpdump`, `curl`) senza wrapper semplificati, ed esplorare il **Laboratorio SQL a 3 livelli** (*Base*, *Error-Based*, *Concatenate & Hardening*) nel browser clinico multi-scheda, *Così da* acquisire competenze trasferibili a sistemi reali.

#### 1.3.28 IF-28
*Come* docente o studente delle scuole superiori, *Voglio* accedere alla sezione **CTF Arena** con **3 sfide brevi standalone** (`?ctf=1` Network Recon su terminale Kali ZSH simulato, `?ctf=2` SQL Injection + 5 foto PNG con chunk `tEXt` CRC32 e 5 cifrature diverse, `?ctf=3` Registro Accessi SOC + OSINT), *Così da* far giocare in contemporanea un'intera classe nel browser senza conflitti di sessione.

#### 1.3.29 IF-29
*Come* utente su smartphone o tablet, *Voglio* fruire del gioco principale tramite barra switcher sticky mobile (`PLANCIA & CARTE` | `KALI & BROWSER` | `IA · QWEN · LOG`), scorrimento carte touch e prevenzione dell'auto-zoom iOS senza disconnettere il terminale `ttyd`, *Così da* poter giocare anche da dispositivo mobile.

#### 1.3.30 IF-30
*Come* docente o visitatore istituzionale, *Voglio* vedere in ogni schermata la fascia istituzionale fissa con i loghi **Università degli Studi di Bari**, **SERLAB** e **DeliverTeam** accanto ai nomi dei membri del gruppo, *Così da* identificare chiaramente la paternità accademica del progetto.

### 1.4 Requisiti non funzionali

#### 1.4.1 Requisiti Informativi
- **Black Box rigorosa:** la proiezione `vista(state, 'Red')` deve celare completamente `blue.mano`, `blue.budget`, `irPlanAttivo`, `vedeOpzioniRed`, gli ID degli slot Blue non rivelati, `superficie[a].chiusa` per aree non scansionate dal Red e i log privati del Blue.
- **Privacy dei dati:** la telemetria JSON esportata non deve contenere dati personali identificativi (PII), indirizzi IP pubblici o credenziali.
- **Tracciabilità MITRE ATT&CK:** ogni carta Red (60/60) e Blue (36/36) deve possedere una mappatura ATT&CK verificata da test automatici.

#### 1.4.2 Requisiti di interfaccia
- **Layout `100dvh` multi-piattaforma:** menu iniziale, plancia principale e schermate CTF devono rientrare in un singolo viewport desktop (`1366×768`, Windows con scaling DPI 125%–150%, `1440×900` macOS) senza scroll esterno indesiderato, mantenendo sempre visibile la fascia istituzionale.
- **Supporto Mobile / Smartphone (`<= 860px` / `<= 560px`):** switcher sticky a 3 viste, preservazione offscreen degli iframe live `ttyd`, `scroll-snap` sulle carte e prevenzione auto-zoom iOS (`font-size: 16px` sugli input).
- **Contrasto e accessibilità:** conformità WCAG AA per testi su tema scuro, supporto daltonismo/icone semantiche, pulsante Schermo Intero con fallback Safari `webkitRequestFullscreen`.
- **Lingua italiana:** l'intera interfaccia e tutti gli output dell'AI Coach devono essere in italiano corretto (con sanitizzazione automatica di eventuali residui linguistici dell'LLM).

#### 1.4.3 Requisiti Qualitativi
- **Determinismo:** a parità di seed (`Mulberry32`) e sequenza di `GameAction`, il motore puro `applica(state, action)` deve produrre stati bit-a-bit identici.
- **Bilanciamento statistico:** su 4.500 partite simulate (1.500 per livello) con Kill Chain sequenziale obbligatoria `1 → 7`, i tassi di vittoria del Red mantengono l'ordine stretto `Script kiddie < Criminalità organizzata < APT` entro `±6` punti dai target `30% / 43% / 56%` (misurati: `32,7% / 39,5% / 51,3%`).
- **Scalabilità didattica CTF Arena:** tutte e 3 le sfide CTF operano al 100% lato client (terminale Kali simulato, generazione PNG con chunk `tEXt` e CRC32, bacheca accessi SOC), supportando decine di studenti simultanei senza carico sul server né interferenze tra sessioni.
- **Affidabilità LLM & Fallback:** `qwen2.5:3b` raggiunge l'`87,5%` di aderenza al formato strutturato su Oracle ARM64, con fallback locale deterministico trasparente in caso di timeout o rete assente.

#### 1.4.4 Altri Requisiti
- **Sicurezza Cyber Range:** rete Docker `lab` configurata `internal: true` (nessun accesso Internet da `breach-kali` o `breach-hexstrike`); API MCP HexStrike (`:8888`) vincolata esclusivamente a `127.0.0.1` / Tailscale privato (`tailscale serve`), mai esposta su Funnel pubblico (verificato `5/5 PASS` da `verify-isolation.sh`).
- **Riproducibilità:** commit SHA di HexStrike AI fissato in `Dockerfile.hexstrike` (`HEXSTRIKE_REF`) e versioni documentate in `cyber-range/ARTIFACT-VERSIONS.md`.

---

## 2. Architettura e Progettazione

### 2.1 Matrice Requisiti – Moduli

| Codice | Modulo di Sistema | Note |
|---|---|---|
| IF-1 | Motore & Regole | Setup partita, seed, profilo clinica e selettore IA |
| IF-2 | Motore & Regole | Meccaniche Blue: slot coperti, supporti, patch, audit |
| IF-3 | Motore & Regole | Carte Ricognizione `K1` e rivelazione superficie |
| IF-4 | Motore & Regole | Vincolo `1 fase Kill Chain/turno` (`faseGiocataQuestoRound`) |
| IF-5 | Motore & Regole | Finestra reattiva `RISPOSTA_BLUE` |
| IF-6 | Motore & Regole | Motore puro `applica()` e risoluzione attacchi |
| IF-7 | Motore & Regole | Hardening black box totale in `vista.ts`, `planner.ts`, `reducer.ts` |
| IF-8 | Motore & Regole | Catalogo esteso 60 carte Red (`K5-06..08`, `K6-04..05`) + MITRE |
| IF-9 | AI Coach & Planner | Unificazione Percorsi A/B tra `GameBoard`, `AiAdvisorPanel` e `planner.ts` |
| IF-10 | AI Coach & Planner | AI Coach `Qwen 2.5 3B`, filtro attacchi bloccati e prompt SOC |
| IF-11 | AI Coach & HexStrike | Integrazione `HexStrike AI 6.0.0` + adattamento per fase `K1–K7` |
| IF-12 | Cyber Range Docker | Attaccante reale HexStrike in `Blue vs IA` + blocco `iptables` |
| IF-13 | Cyber Range Docker | Terminali live `ttyd` + bridge HTTP + blocco pre-login |
| IF-14 | Browser & Simulazione | Browser Firefox ESR multi-scheda con DevTools F12, TLS, Dorks e Portale 2.0 |
| IF-15 | Cyber Range Docker | Sfida closed-loop Blue (`verify_firewall` su `iptables`) |
| IF-16 | Cyber Range Docker | Sfida closed-loop Red (`verify_recon` su banner HTTP DVWA) |
| IF-17 | Cyber Range Docker | Sfida CTF Red (`verify_sqli` su MariaDB DVWA reale) |
| IF-18 | Rete Online P2P | Multiplayer 1v1 P2P con `PeerJS` e viste filtrate |
| IF-19 | Interfaccia & UX | Mappa clinica SVG e cross-highlighting carte/difese |
| IF-20 | Interfaccia & UX | Layout `100dvh`, Schermo Intero e accessibilità WCAG AA |
| IF-21 | Export & Valutazione | Generatore report PDF deterministico (`jsPDF`) |
| IF-22 | Export & Valutazione | Export telemetria JSON anonimizzata (`telemetryExport.ts`) |
| IF-23 | Browser & Simulazione | Postazione Kali/SOC simulata offline (`src/ui/kali/`) |
| IF-24 | Cyber Range Docker | `verify-isolation.sh` (5/5 PASS) e `bench_llm.py` |
| IF-25 | AI Coach & Cyber Range | Chatbot multi-turno Qwen (`action: "chat"`) + 7 sfide Lab Reale |
| IF-26 | Motore & UX | Kill Chain sequenziale obbligatoria `1→7`, Lente Carta in parole semplici, `TurnRecapModal` |
| IF-27 | Cyber Range & Browser | Comandi reali Linux/SOC su `breach-blue` (rimossi wrapper) + Lab SQL a 3 livelli |
| IF-28 | CTF Arena | Sezione **CTF Arena** (`CtfArena.tsx`, `SimulatedKaliTerminal.tsx`, `ctfPngBuilder.ts`, link `?ctf=1|2|3`) |
| IF-29 | Interfaccia & UX | Ottimizzazione responsive Mobile/Smartphone + layout `100dvh` Windows DPI |
| IF-30 | Interfaccia & UX | Fascia istituzionale fissa (`InstitutionalFooter.tsx`) con loghi UniBa, SERLAB e DeliverTeam |

### 2.2 Product Requirement Specification

#### 2.2.1 Diagramma dei Casi d'uso

```mermaid
flowchart LR
  Player(("Giocatore"))
  Red(("Red Team"))
  Blue(("Blue Team"))
  CtfUser(("Studente CTF Arena"))
  Doc(("Docente / Valutatore"))
  AI(("«system» AI Coach / HexStrike"))

  Red -- "<<generalize>>" --> Player
  Blue -- "<<generalize>>" --> Player

  subgraph BREACH["Sistema BREACH — Clinica Santa Venera"]
    UC1(["UC-1 AvviaConfiguraPartita"])
    UC2(["UC-2 SchieraDifeseEPatch"])
    UC3(["UC-3 EseguiRicognizioneK1"])
    UC4(["UC-4 AcquistaCartaKillChain"])
    UC5(["UC-5 RispostaDifensivaImmediata"])
    UC6(["UC-6 ConsultaAiCoachEChat"])
    UC7(["UC-7 EseguiSondaHexStrike"])
    UC8(["UC-8 NavigaBrowserDevTools"])
    UC9(["UC-9 VerificaSfidaLabClosedLoop"])
    UC10(["UC-10 GiocaPartitaOnlineP2P"])
    UC11(["UC-11 EsportaReportETelemetria"])
    UC12(["UC-12 RisolviSfidaCtfArena"])
  end

  Player --- UC1
  Player --- UC6
  Player --- UC8
  Player --- UC9
  Player --- UC10
  Player --- UC11

  Red --- UC3
  Red --- UC4
  Red --- UC7

  Blue --- UC2
  Blue --- UC5

  CtfUser --- UC12
  Doc --- UC1
  Doc --- UC11
  Doc --- UC12

  UC6 --- AI
  UC7 --- AI

  UC5 -. "<<extend>>" .-> UC4
  UC7 -. "<<extend>>" .-> UC6
```

#### 2.2.2 Specifiche dei Casi d'uso (`UC-1` – `UC-12`)

| Campo | Specifica |
|---|---|
| **NOME** | `AvviaConfiguraPartita` (**ID:** `UC-1`) |
| **BREVE DESCRIZIONE** | Avvio di una nuova simulazione scegliendo modalità, fazione, livello Threat Agent, seed e motore IA avversario. |
| **ATTORI PRIMARI** | Giocatore (Red o Blue), Docente / Valutatore |
| **ATTORI SECONDARI** | Nessuno |
| **PRECONDIZIONI** | Applicazione web caricata sul Menu Iniziale. |
| **SEQUENZA PRINCIPALE** | 1. L'utente seleziona modalità (`vs IA`, `Hotseat`, `Online`), fazione e livello (`Script kiddie`, `Criminalità organizzata`, `APT`).<br>2. Opzionalmente imposta seed deterministico e IA avversaria (`Euristica` o `Qwen + HexStrike LLM`).<br>3. L'utente preme *Avvia Partita*.<br>4. Il sistema invoca `creaStato()`, inizializza superficie, profilo clinica, mazzo Blue, 8 pazienti e apre la plancia al Round 1 (`TURNO_BLUE`) mostrando il `TurnRecapModal`. |
| **POST CONDIZIONI** | `GameState` deterministico creato; `GameVista` proiettata per il lato attivo. |
| **SEQUENZA ALTERNATIVA** | `1.1 ModalitaOnline`: selezionando *Gioca Online* il flusso passa a `UC-10`. |

| Campo | Specifica |
|---|---|
| **NOME** | `SchieraDifeseEPatch` (**ID:** `UC-2`) |
| **BREVE DESCRIZIONE** | Il Blue Team gioca difese coperte, supporti, effetti o carte istantanee durante il proprio turno. |
| **ATTORI PRIMARI** | Giocatore Blue Team |
| **ATTORI SECONDARI** | Bridge SOC (`breach-blue`) |
| **PRECONDIZIONI** | `fase === 'TURNO_BLUE'`; carta legale in mano con `cost <= blue.budget`. |
| **SEQUENZA PRINCIPALE** | 1. Il Blue seleziona una carta dalla mano (consultando eventualmente la Lente Carta in parole semplici).<br>2. Se gli slot sono pieni (5/5), sceglie lo slot da sostituire.<br>3. Il sistema esegue `applica(state, BLUE_GIOCA_CARTA)`, scala il budget e colloca la carta coperta (`rivelata: false`) o applica la patch/istantanea.<br>4. Se il Cyber Range live è attivo, il bridge esegue i comandi Linux/SOC reali nel container `breach-blue` (`iptables -I INPUT`, `getent hosts`, `ss -tn`).<br>5. Al termine delle mosse il Blue preme *Fine Turno* passando a `TURNO_RED`. |
| **POST CONDIZIONI** | Stato aggiornato; le carte coperte e le patch su aree non scansionate restano invisibili al Red (*black box*). |
| **SEQUENZA ALTERNATIVA** | `2.1 TerminaleNonAutenticato`: se il lab live è attivo e il login terminale non è ancora avvenuto, la plancia blocca il gioco delle carte finché non si accede o si attiva la modalità offline. |

| Campo | Specifica |
|---|---|
| **NOME** | `EseguiRicognizioneK1` (**ID:** `UC-3`) |
| **BREVE DESCRIZIONE** | Il Red Team usa una carta di Fase 1 (`K1`) per scoprire vulnerabilità nelle aree della clinica e sbloccare la Fase 2. |
| **ATTORI PRIMARI** | Giocatore Red Team |
| **ATTORI SECONDARI** | Bridge Kali (`breach-kali`) |
| **PRECONDIZIONI** | `fase === 'TURNO_RED'`; `faseGiocataQuestoRound ∈ {null, 1}`; risorse sufficienti; strumento non ancora usato nel round. |
| **SEQUENZA PRINCIPALE** | 1. Il Red seleziona una carta `K1` (es. `K1-02`, `K1-09 Nmap`) e le eventuali aree bersaglio.<br>2. Il sistema esegue `RED_USA_K1`, imposta `faseGiocataQuestoRound = 1`, rivela le aree previste (`vistaDalRed = true`) e aggiunge la carta alla catena.<br>3. Se la carta è in `KALI_CLI_RED_CARDS`, il bridge esegue il comando reale su `breach-kali` contro `bersaglio`.<br>4. Le carte `K2` collegate risultano sbloccate ma giocabili dal round successivo (vincolo `1 fase/turno`). |
| **POST CONDIZIONI** | Superficie scoperta aggiornata; turno vincolato alla Fase 1. |
| **SEQUENZA ALTERNATIVA** | `3.1 WafAttivo`: se il Blue ha schierato il WAF (`BP-04`) e la carta è un `webtool` (`K1-10..12`), la scansione viene bloccata. |

| Campo | Specifica |
|---|---|
| **NOME** | `AcquistaCartaKillChain` (**ID:** `UC-4`) |
| **BREVE DESCRIZIONE** | Il Red Team avanza rigorosamente in sequenza lungo le fasi `K2`–`K7` (`1 → 7`) e risolve gli attacchi contro le difese Blue. |
| **ATTORI PRIMARI** | Giocatore Red Team |
| **ATTORI SECONDARI** | Giocatore Blue Team (eventuale estensione `UC-5`) |
| **PRECONDIZIONI** | `fase === 'TURNO_RED'`; carta sbloccata dalla fase precedente `phase - 1`, falla richiesta aperta/nota, `faseGiocataQuestoRound ∈ {null, c.phase}`, `attacchiFatti < maxAttacks`, `cost <= risorse`. |
| **SEQUENZA PRINCIPALE** | 1. Il Red seleziona una carta acquistabile `K2`–`K7`.<br>2. Il sistema invoca `RED_COMPRA` e imposta `faseGiocataQuestoRound = c.phase`.<br>3. Per `phase >= 3`, calcola `forzaAttacco` e `forzaDifesa`.<br>4. Se il Blue possiede una Risposta utile, il flusso estende in `UC-5` (`RISPOSTA_BLUE`); altrimenti risolve subito lo scontro.<br>5. Se riuscito, la carta entra in catena (in `K7` applica danni a pazienti/fatturato e verifica la vittoria tramite `hasCompletedKillChain`); se fermato, la difesa Blue viene rivelata (`rivelata = true`) e la carta va in `bruciateQuestoRound`. |
| **POST CONDIZIONI** | Catena Red, slot rivelati, indicatore `KILL CHAIN [1..7]` e stato di vittoria aggiornati. |
| **SEQUENZA ALTERNATIVA** | `4.1 FaseDiversaGiaGiocata`: `motivoCartaRed` restituisce `{ tipo: 'fase_usata' }` e l'UI mostra l'etichetta `1 fase/turno`. |

| Campo | Specifica |
|---|---|
| **NOME** | `RispostaDifensivaImmediata` (**ID:** `UC-5` — *estende `UC-4`*) |
| **BREVE DESCRIZIONE** | Il Blue Team interviene in tempo reale con una carta Risposta per bloccare un attacco Red in corso. |
| **ATTORI PRIMARI** | Giocatore Blue Team |
| **ATTORI SECONDARI** | Nessuno |
| **PRECONDIZIONI** | `fase === 'RISPOSTA_BLUE'`; budget sufficiente e almeno una carta Risposta in mano capace di portare `forzaDifesa >= forzaAttacco`. |
| **SEQUENZA PRINCIPALE** | 1. Il sistema mostra la finestra di risposta con l'attacco in corso e le sole carte Risposta efficaci.<br>2. Il Blue seleziona la carta Risposta (es. `BR-02`, `BR-08`, `BD-13`) oppure sceglie di non rispondere.<br>3. Il sistema esegue `BLUE_RISPOSTA`, ricalcola `forzaDifesa` con il bonus della Risposta, scarta la carta giocata e chiude lo scontro. |
| **POST CONDIZIONI** | Attacco bloccato (se risposta giocata) o risolto; ritorno a `TURNO_RED` o `FINE_PARTITA`. |
| **SEQUENZA ALTERNATIVA** | `5.1 NessunaRisposta`: il Blue rinuncia a rispondere per conservare budget/carte; l'attacco viene risolto con la difesa base. |

| Campo | Specifica |
|---|---|
| **NOME** | `ConsultaAiCoachEChat` (**ID:** `UC-6`) |
| **BREVE DESCRIZIONE** | Consultazione dell'AI Coach (`Qwen 2.5 3B`), della Chat multi-turno e dei percorsi Kill Chain sincronizzati. |
| **ATTORI PRIMARI** | Giocatore (Red o Blue) |
| **ATTORI SECONDARI** | Servizio `breach-ai` (Ollama `qwen2.5:3b`) |
| **PRECONDIZIONI** | Partita attiva; `GameVista` del giocatore corrente disponibile. |
| **SEQUENZA PRINCIPALE** | 1. Il client calcola `pianificaPercorsi(vista, hexStrikeTools)` condiviso tra `GameBoard` e `AiAdvisorPanel`.<br>2. Per il Red, il client rimuove da `mosseLegali` ogni attacco già destinato al blocco (`attaccoGiaBloccato`) e allega `difeseNoteRed`.<br>3. L'utente preme *Chiedi Strategia* (`action=advise`) oppure invia una domanda libera in **`CHAT QWEN`** (`action=chat`, o clicca *Spiega con Qwen* dalla Lente Carta).<br>4. `ai_advisor.py` interroga `qwen2.5:3b` rispettando il Black-Box e restituisce consigli sanitizzati in italiano corretto. |
| **POST CONDIZIONI** | Strategie coerenti con Percorsi A/B o risposta didattica multi-turno visualizzate con pulsanti `EVIDENZIA` / `APPLICA`. |
| **SEQUENZA ALTERNATIVA** | `6.1 FallbackLocale`: se `breach-ai` non risponde o va in timeout, `buildLocalFallback()` genera consigli deterministici legali. |

| Campo | Specifica |
|---|---|
| **NOME** | `EseguiSondaHexStrike` (**ID:** `UC-7` — *estende `UC-6`*) |
| **BREVE DESCRIZIONE** | Esecuzione di una sonda offensiva live sul bersaglio isolato tramite HexStrike AI 6.0.0 con adattamento alla fase Kill Chain corrente. |
| **ATTORI PRIMARI** | Giocatore Red Team |
| **ATTORI SECONDARI** | Servizio `breach-ai`, container `breach-hexstrike` (`:8888` privato) |
| **PRECONDIZIONI** | Fazione Red attiva; tab `HEXSTRIKE` aperto; Cyber Range online. |
| **SEQUENZA PRINCIPALE** | 1. Il Red seleziona *Sonda Reale* nel pannello HexStrike.<br>2. `ai_advisor.py` invia una richiesta allowlisted a `127.0.0.1:8888` (`nmap`/`nikto` verso `http://bersaglio`).<br>3. Il client riceve output e tool reali, aggiorna `hexStrikeTools` e calcola tramite `suggerimentiHexStrike()` carte coerenti con la fase attuale (`K1` solo a catena vuota, poi `K2`–`K7`). |
| **POST CONDIZIONI** | Percorsi A/B riallineati all'output reale; evento registrato in telemetria (`hexStrikeProbes`). |
| **SEQUENZA ALTERNATIVA** | `7.1 SondaBloccataDaFirewall`: se il Blue ha inserito `iptables DROP` su `hexstrike`, la sonda va in timeout (`blockedByFirewall: true`) e il bonus HexStrike viene azzerato. |

| Campo | Specifica |
|---|---|
| **NOME** | `NavigaBrowserDevTools` (**ID:** `UC-8`) |
| **BREVE DESCRIZIONE** | Navigazione nel browser Firefox ESR multi-scheda, laboratorio SQL a 3 livelli, certificati TLS e pannello `</> DevTools`. |
| **ATTORI PRIMARI** | Giocatore (Red o Blue) |
| **ATTORI SECONDARI** | Nessuno |
| **PRECONDIZIONI** | Finestra Browser aperta nella postazione desktop (o nel pannello mobile `KALI & BROWSER`). |
| **SEQUENZA PRINCIPALE** | 1. Il giocatore apre una o più schede (`+`) con cronologia indipendente e digita un URL o una Google Dork.<br>2. Naviga le rotte del portale (`/`, `/referti` con selettore 3 livelli SQL *Base* / *Error-Based* / *Hardening*, `/admin`, `/wp-login.php`, `/api/v1/status`, `/backup`, `login.santavenera-portal.org`).<br>3. Clicca il lucchetto TLS per verificare il certificato e apre `</> DevTools` (*Elements*, *Network*, *Cookies*, *Console*). |
| **POST CONDIZIONI** | Indizi OSINT/web e codice difensivo SQL ispezionati in ambiente completamente isolato. |
| **SEQUENZA ALTERNATIVA** | `8.1 HostEsterno`: un dominio fuori dal laboratorio mostra `DNS_PROBE_FINISHED_NXDOMAIN (internal: true)`. |

| Campo | Specifica |
|---|---|
| **NOME** | `VerificaSfidaLabClosedLoop` (**ID:** `UC-9`) |
| **BREVE DESCRIZIONE** | Validazione dal vivo di una delle 7 sfide tecniche sul Cyber Range (4 Red, 3 Blue) con accredito di bonus reali in partita. |
| **ATTORI PRIMARI** | Giocatore (Red o Blue) |
| **ATTORI SECONDARI** | `cyber-range/bridge.py`, container `breach-target` + `breach-db` |
| **PRECONDIZIONI** | Cyber Range raggiungibile; sfida non ancora completata nella partita corrente. |
| **SEQUENZA PRINCIPALE** | 1. Il giocatore esegue l'operazione tecnica reale nel terminale (Red: `nmap -sV`, SQLi, Command Injection o LFI su DVWA; Blue: `iptables -I INPUT ... -j DROP`, Threat Hunting IP con `getent`/`tshark`, Audit HTTP con `curl -sI`).<br>2. Apre il cassetto `SFIDE`, inserisce l'eventuale valore rilevato e preme *Verifica*.<br>3. `bridge.py` interroga lo stato vivo del container (`verify_recon`, `verify_sqli`, `verify_cmdi`, `verify_lfi`, `verify_firewall`, `verify_soc_hunt`, `verify_http_audit`).<br>4. Se verificata, il client invia `LAB_CHALLENGE_VERIFIED` al motore, accreditando il bonus permanente. |
| **POST CONDIZIONI** | Sfida registrata in `labChallengesCompleted` (idempotente) e tracciata in report PDF e telemetria JSON. |
| **SEQUENZA ALTERNATIVA** | `9.1 VerificaFallita`: il bridge restituisce un messaggio diagnostico senza assegnare bonus. |

| Campo | Specifica |
|---|---|
| **NOME** | `GiocaPartitaOnlineP2P` (**ID:** `UC-10`) |
| **BREVE DESCRIZIONE** | Partita 1v1 remota tra due studenti tramite stanza WebRTC (`PeerJS`) con autorità di stato sull'host e viste filtrate. |
| **ATTORI PRIMARI** | Giocatore Host, Giocatore Guest |
| **ATTORI SECONDARI** | Broker di signaling `PeerJS` |
| **PRECONDIZIONI** | Connessione Internet attiva per il signaling iniziale WebRTC. |
| **SEQUENZA PRINCIPALE** | 1. L'Host apre *Gioca Online*, crea una stanza generando un codice univoco e sceglie fazione e difficoltà.<br>2. Il Guest inserisce il codice stanza e si connette via DataChannel.<br>3. Ad ogni azione, solo l'Host applica `applica(state, action)` e invia al Guest esclusivamente la sua `GameVista` filtrata e le sue `azioniLegali`. |
| **POST CONDIZIONI** | Partita sincronizzata in tempo reale preservando il Black-Box tra i due dispositivi. |
| **SEQUENZA ALTERNATIVA** | `10.1 DisconnessioneAvversario`: la perdita del canale P2P notifica il giocatore tramite modale dedicato. |

| Campo | Specifica |
|---|---|
| **NOME** | `EsportaReportETelemetria` (**ID:** `UC-11`) |
| **BREVE DESCRIZIONE** | Esportazione a fine partita del report PDF deterministico e della telemetria sperimentale JSON anonimizzata. |
| **ATTORI PRIMARI** | Docente / Valutatore, Giocatore |
| **ATTORI SECONDARI** | Nessuno |
| **PRECONDIZIONI** | `fase === 'FINE_PARTITA'`. |
| **SEQUENZA PRINCIPALE** | 1. Nella schermata finale (`VictoryOverlay`) l'utente seleziona *Report PDF* oppure *Esporta Dati (JSON)*.<br>2. `report.ts` riesegue deterministicamente la partita da `(seed, actionsHistory)` generando il PDF completo con riepilogo e matrice MITRE ATT&CK.<br>3. `telemetryExport.ts` aggrega metriche anonime (tempi mossa, aderenza AI Coach, sonde HexStrike bloccate, sfide lab verificate) e avvia il download JSON. |
| **POST CONDIZIONI** | File PDF e/o JSON salvati localmente senza alcuna trasmissione di PII a server esterni. |
| **SEQUENZA ALTERNATIVA** | Nessuna. |

| Campo | Specifica |
|---|---|
| **NOME** | `RisolviSfidaCtfArena` (**ID:** `UC-12`) |
| **BREVE DESCRIZIONE** | Esecuzione di una delle 3 sfide CTF standalone browser-native multi-studente (`?ctf=1`, `?ctf=2`, `?ctf=3`). |
| **ATTORI PRIMARI** | Studente CTF Arena, Docente / Valutatore |
| **ATTORI SECONDARI** | Nessuno (100% client-side) |
| **PRECONDIZIONI** | Accesso da voce `CTF ARENA` nel Menu Principale oppure tramite link diretto `?ctf=1|2|3`. |
| **SEQUENZA PRINCIPALE** | 1. Lo studente apre la sfida assegnata (CTF 1: terminale Kali Linux ZSH simulato per ricognizione subnet e versione Apache; CTF 2: autenticazione SQL database + analisi file `.png` con metadati `tEXt` cifrati con 5 metodi diversi; CTF 3: analisi registro accessi SOC + indagine esterna).<br>2. Individua la soluzione e la invia nel formato obbligatorio `ctf{...}`.<br>3. Il componente `CtfArena` valida il formato e il valore della flag mostrando l'esito immediato. |
| **POST CONDIZIONI** | Esito validato localmente senza interferenze tra sessioni simultanee in aula. |
| **SEQUENZA ALTERNATIVA** | `12.1 FormatoNonValido`: l'invio senza involucro `ctf{...}` viene respinto con segnalazione di formato. |

### 2.3 System Architecture

#### 2.3.1 Diagramma delle Componenti

```mermaid
flowchart TB
  subgraph Client["Client Web SPA (React 19 + TypeScript + Vite)"]
    UI["<<component>>\nInterfacciaWeb\n(GameBoard, MainMenu, TurnRecapModal, Footer)"]
    CTF["<<component>>\nCtfArena\n(CtfArena, SimulatedKaliTerminal, ctfPngBuilder)"]
    BR["<<component>>\nBrowserSimulato\n(FakeClinicBrowser, DevTools, AppScreens)"]
    ENG["<<component>>\nMotoreGioco\n(reducer, rules, vista, rng, data, mitre)"]
    PLN["<<component>>\nPianificatoreKillChain\n(planner.ts, ai/index.ts)"]
    P2P["<<component>>\nModuloOnline\n(src/net/online.ts PeerJS)"]
    EXP["<<component>>\nModuloExport\n(report.ts PDF, telemetryExport.ts JSON)"]
  end

  subgraph Data["Cataloghi Statici"]
    JSON[("<<component>>\nCataloghiJSON\n(60 Red, 36 Blue, Vuln, Pazienti)")]
  end

  subgraph VM["Oracle Cloud ARM64 VM (Tailscale Funnel HTTPS)"]
    AIS["<<component>>\nServizioAiAdvisor\n(ai_advisor.py :7685 + Ollama qwen2.5:3b)"]
    subgraph Lab["Rete Docker Isolata (lab, internal: true)"]
      KALI["<<component>>\nbreach-kali\n(ttyd :7681 + bridge.py :7683)"]
      BLUE["<<component>>\nbreach-blue\n(ttyd :7682 + bridge.py :7684)"]
      TGT["<<component>>\nbreach-target + breach-db\n(DVWA + MariaDB 11)"]
      HEX["<<component>>\nbreach-hexstrike\n(HexStrike AI 6.0.0 MCP :8888 solo tailnet)"]
    end
  end

  UI --> ENG
  UI --> PLN
  UI --> BR
  UI --> CTF
  UI --> P2P
  UI --> EXP
  ENG --> JSON
  PLN --> ENG
  UI -- "HTTPS /api/ai" --> AIS
  UI -- "HTTPS /api/red, ttyd" --> KALI
  UI -- "HTTPS /blue/, /api/blue" --> BLUE
  AIS -- "127.0.0.1:8888" --> HEX
  KALI --> TGT
  HEX --> TGT
  BLUE -. "network_mode: service:target" .- TGT
```

#### 2.3.2 Specifica delle componenti

| Componente | Descrizione e responsabilità | Moduli / File principali |
|---|---|---|
| **MotoreGioco** | Funzione pura di transizione di stato, generazione casuale deterministica `Mulberry32`, validazione regole (`1 fase/turno`, falle, difese), proiezione black box `vista()` e mappatura MITRE ATT&CK. | `src/engine/reducer.ts`, `rules.ts`, `vista.ts`, `rng.ts`, `data.ts`, `condizioni.ts`, `mitre.ts`, `types.ts` |
| **PianificatoreKillChain** | Enumerazione dei percorsi legali `K1`–`K7` (Percorso A/B) integrati con i tool reali HexStrike, filtro `attaccoGiaBloccato()`, suggerimenti fase-aware `suggerimentiHexStrike()` e agente IA euristico Red/Blue. | `src/engine/planner.ts`, `src/ai/index.ts` |
| **InterfacciaWeb** | Plancia tattica in `100dvh` (desktop e mobile responsive), menu iniziale, fascia istituzionale, modale Recap turno, Lente Carta, mappa clinica con cross-highlighting, pannello AI Coach + Chat Qwen + HexStrike e schermata di vittoria. | `src/App.tsx`, `GameBoard.tsx`, `MainMenu.tsx`, `TurnRecapModal.tsx`, `InstitutionalFooter.tsx`, `AiAdvisorPanel.tsx`, `PercorsiCoach.tsx`, `CyberTerminal.tsx`, `VictoryOverlay.tsx` |
| **CtfArena** | Ambiente standalone multi-studente (`?ctf=1|2|3`) con 3 sfide browser-native: terminale Kali Linux ZSH simulato (`SimulatedKaliTerminal`), portale SQL/DB con generazione reale di file PNG + chunk `tEXt` CRC32 e 5 cifrature (`ctfPngBuilder`), e bacheca accessi SOC per indagine OSINT. | `src/ui/components/CtfArena.tsx`, `SimulatedKaliTerminal.tsx`, `src/ui/ctfPngBuilder.ts` |
| **BrowserSimulato** | Browser Firefox ESR multi-scheda con portale ospedaliero, certificato TLS ispezionabile, `</> DevTools` live (Elements/Network/Cookies/Console), Google Dorks, Laboratorio SQL a 3 livelli, WordPress, JSON API e clone phishing. | `src/ui/components/FakeClinicBrowser.tsx`, `AppScreens.tsx`, `src/ui/kali/*` |
| **ServizioAiAdvisor** | Servizio HTTP Python (`breach-ai`) che orchestra Ollama (`qwen2.5:3b`) per `advise`, `chat` multi-turno e `choose_move` e funge da bridge allowlisted verso HexStrike AI (`hexstrike_intel`, `hexstrike_probe`). | `cyber-range/ai_advisor.py`, `cyber-range/bench_llm.py` |
| **CyberRangeDocker** | Stack di 8 container Docker su rete isolata `internal: true`: `breach-kali`, `breach-target` (DVWA), `breach-db` (MariaDB 11), `breach-blue` (SOC condiviso con target), `breach-hexstrike` e proxy `socat`. | `cyber-range/docker-compose.yml`, `docker-compose.hexstrike.yml`, `bridge.py`, `Dockerfile.*` |
| **ModuloOnline** | Sincronizzazione 1v1 P2P tramite PeerJS con autorità di stato sull'host e trasmissione delle sole `GameVista` filtrate per fazione. | `src/net/online.ts`, `OnlineLobby.tsx`, `OnlineGuestGame.tsx` |
| **ModuloExport** | Generazione report didattico PDF da replay deterministico e telemetria JSON anonimizzata per valutazione sperimentale. | `src/ui/report.ts`, `src/ui/telemetryExport.ts` |

#### 2.3.3 Specifica delle interfacce

| Nome Interfaccia | Descrizione |
|---|---|
| **ServiziMotore** | Esposta da `MotoreGioco`: `creaStato(opts)`, `applica(state, action)`, `azioniLegali(state, side)`, `vista(state, side)`, `motivoCartaRed(state, id)`, `forzaDifesa(state, cat)`, `forzaAttacco(state, id)`. |
| **ServiziPianificazione** | Esposta da `PianificatoreKillChain`: `pianificaPercorsi(vista, hexTools)`, `attaccoGiaBloccato(vista, cardId)`, `riepilogoDifeseNoteRed(vista)`, `suggerimentiHexStrike(vista, legal, steps, percorsi)`, `pianoDifesaMultiplo(vista, p1, p2)`. |
| **ServiziAiCoach** | API HTTP JSON esposta da `ServizioAiAdvisor` su `/api/ai`: `GET /` (stato Ollama + HexStrike) e `POST /` con `action ∈ {advise, chat, choose_move, hexstrike_intel, hexstrike_probe}`. |
| **ServiziBridgeLab** | API HTTP JSON esposta da `bridge.py` su `/api/red` (`:7683`) e `/api/blue` (`:7684`): `run` (invio comando carta su `tmux`), `clear`, `capture`, `check_login`, `verify_firewall`, `verify_soc_hunt`, `verify_http_audit`, `verify_recon`, `verify_sqli`, `verify_cmdi`, `verify_lfi`. |
| **ServiziHexStrikeMCP** | Interfaccia REST locale (`127.0.0.1:8888`, mai su Funnel) usata solo da `ai_advisor.py`: `/health`, `/api/intelligence/analyze-target`, `/api/intelligence/create-attack-chain`, `/api/tools/nmap`, `/api/tools/nikto`, `/api/cache/clear`. |
| **ServiziOnlineP2P** | Protocollo messaggi PeerJS tra host e guest: `hello`, `state` (solo `GameVista` + `legal`), `action`, `ping`. |

### 2.4 Detailed Product Design

#### 2.4.1 Diagramma delle Classi

```mermaid
classDiagram
  class GameState {
    +number seed
    +number rngState
    +number round
    +Phase fase
    +ThreatAgentId threatAgent
    +number fatturato
    +number puntiCartelle
    +PlayerSide vincitore
    +LabChallengeId[] labChallengesCompleted
    +creaStato(opts) GameState
    +applica(state, action) GameState
    +azioniLegali(state, side) GameAction[]
  }

  class RedState {
    +number risorse
    +string[] catena
    +string[] bruciateQuestoRound
    +string[] strumentiUsatiQuestoRound
    +number faseGiocataQuestoRound
    +boolean xforceAttivo
    +number attacchiFattiQuestoRound
  }

  class BlueState {
    +number budget
    +string[] mano
    +string[] mazzo
    +string[] scarti
    +BlueSlot[] slot
    +boolean irPlanAttivo
    +boolean vedeOpzioniRed
  }

  class AreaSurfaceState {
    +AreaId area
    +string vulnId
    +boolean chiusa
    +boolean vistaDalRed
    +boolean vistaDalBlue
    +boolean cubettoRosso
  }

  class PatientState {
    +number id
    +string shortName
    +number value
    +number trust
    +boolean violato
    +boolean uscito
  }

  class GameVista {
    +PlayerSide viewer
    +number round
    +Phase fase
    +vista(state, player) GameVista
  }

  class Percorso {
    +PassoPercorso[] passi
    +string obiettivo
    +number costoRestante
    +number roundStimati
    +number punteggio
    +string[] guidatoDaHexStrike
    +pianificaPercorsi(v, tools)
    +attaccoGiaBloccato(v, id)
    +suggerimentiHexStrike(v, legal, steps, p)
  }

  class MatchTelemetry {
    +string schemaVersion
    +number totalRounds
    +number adherenceRate
    +number blockRate
    +string[] mitreRedCovered
    +buildMatchTelemetry(input)
  }

  GameState *-- "1" RedState
  GameState *-- "1" BlueState
  GameState *-- "6" AreaSurfaceState
  GameState *-- "8" PatientState
  GameState ..> GameVista : proietta (black box)
  GameVista ..> Percorso : pianifica
  GameState ..> MatchTelemetry : esporta
```

#### 2.4.2 Specifiche delle Classi principali

| Nome | Descrizione | Attributi principali | Metodi / Operazioni |
|---|---|---|---|
| **GameState** | Stato completo e immutabile della simulazione. | `seed`, `rngState`, `round`, `fase`, `threatAgent`, `superficie`, `red`, `blue`, `pazienti`, `fatturato`, `puntiCartelle`, `condizioni`, `registro`, `labChallengesCompleted` | `creaStato()`, `applica()`, `azioniLegali()`, `hasCompletedKillChain()`, `checkVictory()` |
| **RedState** | Stato del Red Team durante il round e la partita. | `risorse`, `catena`, `bruciateQuestoRound`, `strumentiUsatiQuestoRound`, `faseGiocataQuestoRound`, `xforceAttivo`, `attacchiFattiQuestoRound` | Gestito da `reducer.ts` (`RED_USA_K1`, `RED_COMPRA`, `inizioRound`) |
| **BlueState** | Stato del Blue Team (nascosto al Red salvo slot rivelati). | `budget`, `mano`, `mazzo`, `scarti`, `slot` (max 5), `irPlanAttivo`, `vedeOpzioniRed` | Gestito da `reducer.ts` (`BLUE_GIOCA_CARTA`, `BLUE_RISPOSTA`, `pesca`) |
| **GameVista** | Proiezione sicura dello stato per singolo giocatore (*black box*). | `viewer`, `superficie` (filtrata), `red`, `blue` (filtrata), `registro` (filtrato), `condizioni` (filtrate) | `vista(state, player)` |
| **Percorso** | Sequenza legale di carte dalla posizione attuale fino a un obiettivo `K7`. | `passi`, `obiettivo`, `puntiObiettivo`, `costoRestante`, `roundStimati`, `rischio`, `categorie`, `punteggio`, `guidatoDaHexStrike` | `pianificaPercorsi()`, `difesaNota()`, `attaccoGiaBloccato()`, `suggerimentiHexStrike()` |
| **AiAdvisorService** | Servizio backend Python per orchestrazione Ollama + HexStrike AI. | `MODEL`, `OLLAMA_URL`, `HEXSTRIKE_URL`, `_HEX_INTEL_CACHE` | `call_ollama()`, `build_prompt()`, `build_chat_prompt()`, `parse_three_lines()`, `fetch_hexstrike_intel()`, `run_hexstrike_probe()` |
| **LabBridge** | Bridge locale nei container Kali e Blue per esecuzione comandi e verifiche 7 sfide Lab. | `TEAM`, `SESSION`, `PORT`, `TOKEN` | `resolve_command()`, `send_to_tmux()`, `check_login()`, `verify_firewall()`, `verify_soc_hunt()`, `verify_http_audit()`, `verify_recon()`, `verify_sqli()`, `verify_cmdi()`, `verify_lfi()` |

#### 2.4.3 Diagrammi di Sequenza

**Sequenza 1 — Turno Red con vincolo 1 fase/turno e risoluzione attacco (`UC-4` / `UC-5`)**

```mermaid
sequenceDiagram
  actor Red as Giocatore Red
  participant UI as GameBoard
  participant Eng as MotoreGioco
  actor Blue as Giocatore Blue

  Red->>UI: Clicca carta K4-02 (Fase 4)
  UI->>Eng: applica(state, RED_COMPRA K4-02)
  Eng->>Eng: verifica motivoCartaRed (faseGiocataQuestoRound == null || 4)
  Eng->>Eng: calcola forzaAttacco vs forzaDifesa
  alt Blue ha Risposta utile in mano
    Eng-->>UI: fase = RISPOSTA_BLUE
    UI-->>Blue: mostra finestra Risposta
    Blue->>UI: gioca BR-02 / passa
    UI->>Eng: applica(state, BLUE_RISPOSTA)
  end
  alt difesa >= forza
    Eng->>Eng: slot.rivelata = true, aggiungi a bruciateQuestoRound
    Eng-->>UI: ultimoEsito.riuscito = false
  else forza > difesa
    Eng->>Eng: aggiungi a red.catena, imposta faseGiocataQuestoRound = 4
    Eng-->>UI: ultimoEsito.riuscito = true
  end
```

**Sequenza 2 — Consultazione AI Coach (`Qwen 2.5 3B` + `HexStrike AI`) con filtro attacchi bloccati (`UC-6`)**

```mermaid
sequenceDiagram
  actor Red as Giocatore Red
  participant Panel as AiAdvisorPanel
  participant Plan as planner.ts
  participant AI as ai_advisor.py
  participant Hex as HexStrike MCP
  participant LLM as Ollama qwen2.5:3b

  Red->>Panel: Premi "Chiedi Strategia"
  Panel->>Plan: pianificaPercorsi(vista, hexStrikeTools)
  Panel->>Plan: filtra legal con attaccoGiaBloccato() + riepilogoDifeseNoteRed()
  Panel->>AI: POST /api/ai (action=advise, mosseLegali filtrate, Percorsi A/B, difeseNoteRed)
  AI->>Hex: fetch_hexstrike_intel() (cache 5 min)
  Hex-->>AI: superficie + tool reali su bersaglio
  AI->>LLM: prompt strutturato italiano (opzioni A/B in testa)
  LLM-->>AI: PRINCIPALE / ALTERNATIVA / CONTROMOSSA / PERCORSO
  AI-->>Panel: JSON parsato + normalizzato PT_IT
  Panel-->>Red: mostra strategie coerenti con mano e Percorsi A/B
```

**Sequenza 3 — Verifica sfida CTF Closed-Loop SQL Injection (`UC-9`)**

```mermaid
sequenceDiagram
  actor Red as Giocatore Red
  participant Term as CyberTerminal
  participant Br as bridge.py (breach-kali)
  participant DB as DVWA + MariaDB (lab)
  participant Eng as MotoreGioco

  Red->>Term: Esegue SQLi su DVWA e inserisce utente estratto
  Term->>Br: POST /api/red (action=verify_sqli, answer)
  Br->>DB: verifica reale utenti non-admin tabella users
  DB-->>Br: elenco utenti reali
  alt Utente valido (non admin)
    Br-->>Term: verified = true
    Term->>Eng: LAB_CHALLENGE_VERIFIED (RED_DVWA_SQLI)
    Eng-->>Term: +2 Risorse e +1 Forza permanente WEB
  else Valore non trovato
    Br-->>Term: verified = false + hint didattico
  end
```

**Sequenza 4 — Sfida CTF Arena standalone multi-studente (`UC-12`, es. CTF 2)**

```mermaid
sequenceDiagram
  actor Stu as Studente CTF
  participant App as App.tsx
  participant Ctf as CtfArena
  participant Png as ctfPngBuilder

  Stu->>App: Apre link diretto (?ctf=2)
  App->>Ctf: mount(initialCtf = 'ctf2_db_exif')
  Stu->>Ctf: Invia login SQL (admin/admin o SQLi)
  Ctf-->>Stu: sblocca tabelle database santa_venera_prod
  Stu->>Ctf: Clicca "SCARICA .PNG" su un allegato
  Ctf->>Png: generateClinicRadiologyPng(spec + Comment cifrato)
  Png-->>Stu: download file .png con chunk tEXt e CRC32 valido
  Stu->>Ctf: Invia flag ctf{...}
  Ctf->>Ctf: extractCtfFlag() + validazione locale
  Ctf-->>Stu: esito (FLAG CONFERMATA / Flag non corretta)
```

### 2.5 Data Modeling and Design

#### 2.5.1 Modello logico dei Dati e del Database

```mermaid
erDiagram
  RED_CARDS ||--o{ RED_CARD_UNLOCKS : sblocca
  VULNERABILITIES ||--o{ RED_CARDS : richiesta_da
  VULNERABILITIES ||--o{ AREA_SURFACE : assegnata_a
  PATIENTS ||--o{ PATIENT_STATE : istanziato_in
  GAME_STATE ||--|{ AREA_SURFACE : possiede_6
  GAME_STATE ||--|{ PATIENT_STATE : monitora_8
  GAME_STATE ||--o| MATCH_TELEMETRY : esporta
  RED_CARDS {
    string id PK
    int phase
    string name
    int cost
    int score
    string categoria
    string requires_vuln FK
    string effect_code
  }
  BLUE_CARDS {
    string id PK
    string name
    string family
    string ruolo
    int cost
    int score
    string categoria
    string closes FK
  }
  VULNERABILITIES {
    string sim_id PK
    string area
    string name
    string severity
  }
  PATIENTS {
    int id PK
    string name
    int value
    int trust
  }
  AREA_SURFACE {
    string area PK
    uint32 game_seed FK
    string vuln_id FK
    bool chiusa
    bool vistaDalRed
    bool vistaDalBlue
  }
  PATIENT_STATE {
    int patient_id PK,FK
    uint32 game_seed FK
    int trust
    bool violato
    bool uscito
  }
  GAME_STATE {
    uint32 seed PK
    uint32 rngState
    int round
    string fase
    string threatAgent
    int fatturato
    int puntiCartelle
  }
  DVWA_USERS {
    int user_id PK
    string first_name
    string last_name
    string user
    string password
  }
  MATCH_TELEMETRY {
    string schemaVersion PK
    uint32 game_seed FK
    int totalRounds
    string winner
    float adherenceRate
    float blockRate
    int challengesCount
  }
```

#### 2.5.2 Struttura fisica e persistenza

- **Cataloghi statici JSON (`data/`):** `red_cards.json` (60 record), `blue_cards.json` (36 record), `vulnerabilities.json`, `patients.json`, validati all'avvio da `validateLoadedData()`.
- **Stato di gioco:** struttura immutabile TypeScript (`GameState`) in memoria con clonazione pura (`structuredClone`), ricostruibile integralmente da `(seed, threatAgent, actions[])`.
- **Database relazionale Cyber Range (`breach-db`):** istanza `MariaDB 11` isolata sulla rete Docker `lab` (tabella `dvwa.users` usata per login e challenge SQLi CTF reali).
- **Esportazioni:** file PDF generati lato client via `jsPDF` e file JSON anonimizzati scaricati localmente dal browser.

---

## 3. Prompt

### 3.1 Prompt Engineering per l'AI Coach (`Qwen 2.5 3B`)

Nel servizio `cyber-range/ai_advisor.py`, i prompt di sistema sono stati progettati con **vincoli strutturali rigorosi** per un modello locale compatto (`qwen2.5:3b` su 4 core ARM64):

- **Prompt Red Team:** impone il ruolo di coach tattico Cyber Kill Chain, vincola la scelta alle sole lettere delle opzioni fornite (`A` allineata a Kill Chain 1, `B` a Kill Chain 2), vieta esplicitamente di consigliare attacchi su categorie già blindate dalle difese Blue scoperte (`difeseNoteRed`), impone l'italiano corretto e un formato fisso a 4 righe (`PRINCIPALE`, `ALTERNATIVA`, `CONTROMOSSA`, `PERCORSO`).
- **Prompt Blue Team (SOC Architect):** impone il ruolo di Senior SOC & Blue Team Architect, richiede interventi di remediation tecnica reali (`iptables -I INPUT`, WAF, query parametrizzate, MFA, segmentazione, analisi con `getent`, `ss`, `tshark`, `tcpdump`, `curl`) e vieta di consigliare `"Termina turno"`.
- **Prompt Chat Multi-Turno (`chat`):** permette domande libere in italiano sullo stato live della partita e sulle 96 carte nel pieno rispetto del Black-Box (per il Red non espone mai difese coperte, budget o mano Blue).
- **Prompt Avversario LLM (`choose_move`):** budget ridotto (`num_predict: 48`, temperatura bassa) per scegliere una singola mossa legale in ~10s con fallback automatico all'euristica.

**Analisi critica e mitigazioni implementate:**
Durante i test iniziali su `qwen2.5:0.5b` (12,5% di aderenza al formato) e sulle prime iterazioni di `qwen2.5:3b`, il team ha rilevato tre anomalie critiche:
1. *Allucinazione di carte illegali o attacchi già bloccati* → risolta pre-filtrando `mosseLegali` tramite il motore deterministico (`attaccoGiaBloccato`) e ancorando `A`/`B` ai percorsi di `planner.ts`.
2. *Deriva linguistica occasionale (termini portoghesi come `detecção`, `proteção`)* → risolta rafforzando il vincolo linguistico nel prompt, aggiungendo la mappa `PT_IT` in `clean_exp()` e `sanitizeItalian()` lato client.
3. *Spiegazioni generiche sul Blue Team ("passa il turno")* → risolta separando il prompt Blue da quello Red e fornendo esempi concreti di remediation SOC.

Con `qwen2.5:3b` (4 thread ARM64), il benchmark riproducibile (`docs/benchmark-llm.md`) ha misurato un salto qualitativo dal **12,5% all'87,5%** di risposte perfettamente formattate con spiegazioni originali.

### 3.2 Qualità dei requisiti e verifica automatica

Ogni requisito funzionale e non funzionale è collegato a una verifica automatica ripetibile:
- **Suite Vitest (8 file, 41 test verdi):** `rules.test.ts` (regole, `1 fase/turno`, Kill Chain sequenziale `1→7`, invarianza black box), `mitre.test.ts` (copertura 60 Red + 36 Blue), `condizioni.test.ts`, `terminal.test.ts`, `report.test.ts`, `telemetry.test.ts` (telemetria, closed-loop CTF, HexStrike fase-aware, rete blindata), `ctf.test.ts` (generazione/parsing PNG `tEXt`, CRC32 IEEE 802.3, cifratura ROT13) e `balance.test.ts` (4.500 partite simulate).
- **Verifica sicurezza infrastrutturale (`cyber-range/tests/verify-isolation.sh`):** 5 invarianti verificati dal vivo (**5/5 PASS, 0 FAIL**).

---

## 4. Glossario

### 4.1 Acronimi

- **APT:** Advanced Persistent Threat (livello Difficile di BREACH).
- **C2:** Command and Control (Fase 6 della Cyber Kill Chain).
- **CTF:** Capture The Flag (sfide pratiche verificate sul Cyber Range).
- **DDoS:** Distributed Denial of Service.
- **DLP:** Data Loss Prevention.
- **DVWA:** Damn Vulnerable Web Application (bersaglio web vulnerabile del laboratorio).
- **EDR:** Endpoint Detection and Response.
- **EHR:** Electronic Health Record (cartelle cliniche della Clinica Santa Venera).
- **LLM:** Large Language Model (`qwen2.5:3b` locale via Ollama).
- **MCP:** Model Context Protocol (interfaccia di HexStrike AI, confinata su rete privata).
- **MFA:** Multi-Factor Authentication.
- **MITRE ATT&CK:** Adversarial Tactics, Techniques, and Common Knowledge.
- **OSINT:** Open Source Intelligence.
- **PRNG:** Pseudo-Random Number Generator (`Mulberry32`).
- **SIEM:** Security Information and Event Management.
- **SOC:** Security Operations Center.
- **SQLi:** SQL Injection.
- **SSO:** Single Sign-On.
- **TLS:** Transport Layer Security.
- **WAF:** Web Application Firewall.

### 4.2 Definizioni

- **BLACK BOX:** Condizione iniziale in cui il Red Team (e il suo pianificatore `planner.ts`) non conosce né le carte coperte/mano/budget del Blue né le aree patchate prima di averle scansionate.
- **CATENA D'ATTACCO:** Sequenza ordinata di carte Red giocate con successo che determina quali fasi successive della Kill Chain risultano sbloccate.
- **CLOSED-LOOP CYBER RANGE:** Architettura in cui azioni reali eseguite sui container Docker (`iptables`, `nmap`, SQLi su MariaDB) vengono verificate dal vivo dal bridge e producono bonus diretti nello stato del gioco.
- **DIFESA COPERTA:** Carta Blue collocata in uno dei 5 slot difensivi con identità celata al Red finché non ferma effettivamente un attacco.
- **FATTURATO:** Indicatore economico della clinica (inizialmente 25): cala per ransomware, sanzioni o uscita dei pazienti; a 0 vince il Red Team.
- **HEXSTRIKE AI:** Motore offensivo AI + MCP (v6.0.0) confinato nella rete Docker isolata `lab`, usato sia come attaccante reale in *Blue vs IA* sia come consigliere offensivo lato Red.
- **PERCORSO A / PERCORSO B:** I due piani completi fino alla Fase 7 calcolati da `planner.ts` (principale e alternativo disgiunto), orientati dai tool reali di HexStrike AI.
- **VINCOLO 1 FASE/TURNO:** Regola del motore per cui in ogni singolo turno il Red Team può giocare carte appartenenti a una sola fase della Kill Chain (`faseGiocataQuestoRound`).
