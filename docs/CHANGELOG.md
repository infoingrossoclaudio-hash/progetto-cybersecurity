# Changelog

Storia delle modifiche di BREACH, dalla più recente. Ogni voce dice cosa cambia per chi gioca; i dettagli tecnici sono nei documenti collegati.

## 2026-12-17 — 2026-12-18

### CTF Arena: 3 sfide standalone multi-studente nel browser (`CtfArena.tsx`, `SimulatedKaliTerminal.tsx`, `ctfPngBuilder.ts`)
- **Nuova voce `CTF ARENA` nel Menu Principale (`MainMenu.tsx`, `App.tsx`, `CtfArena.tsx`):** hub in stile `MainMenu` con accesso a **3 sfide brevi (~5 min) standalone**, progettate per l'utilizzo simultaneo da parte di un'intera classe (30+ studenti in parallelo, 100% browser-native senza sessioni condivise) e raggiungibili tramite link diretti dedicati (`?ctf=1`, `?ctf=2`, `?ctf=3`) con formato flag uniforme `ctf{...}` e layout `100dvh` senza scroll pagina anche su Windows con scaling DPI 125%–150%.
  - **CTF 01 · Network Recon (`?ctf=1`):** terminale **Kali Linux ZSH simulato** (`SimulatedKaliTerminal.tsx`) identico al terminale reale (`ip a`, `ifconfig`, `hostname -I`, `nmap`, `curl -sI`, `whatweb`, `nikto`, pipe, cronologia ↑/↓, `Ctrl+L`, `Ctrl+C`), zero comandi suggeriti, per scoprire l'IP del bersaglio sulla sottorete interna e la versione di Apache.
  - **CTF 02 · SQL Injection & Forensics (`?ctf=2`):** portale di autenticazione SQL del database `santa_venera_prod` (superabile sia con credenziali di default sia tramite bypass SQLi classico) con tabelle cliniche e 5 allegati `.png` generati client-side con chunk PNG `tEXt` conformi allo standard e CRC32 IEEE 802.3 (`ctfPngBuilder.ts`, testato in `tests/ctf.test.ts`); ogni immagine incorpora un commento cifrato con un metodo diverso (**Base64**, **Hex ASCII**, **ROT13**, **Atbash**, **Morse**) senza indizi espliciti.
  - **CTF 03 · SOC Incident Response & OSINT (`?ctf=3`):** registro pulito degli accessi mattutini della clinica (privo di badge o alert colorati, filtrabile per account e testo) per correlare un accesso anomalo (*impossible travel*) e risalire tramite indagine esterna alla data richiesta in formato `ctf{gg_mese_aaaa}`.

### Ottimizzazione completa Mobile / Smartphone (`index.html`, `GameBoard.tsx`, `theme.css`)
- **Interfaccia touch responsive (`<= 860px` e `<= 560px`):** aggiunti `viewport-fit=cover` e `theme-color`, barra switcher sticky solo mobile (`PLANCIA & CARTE` | `KALI & BROWSER` | `IA · QWEN · LOG`), preservazione offscreen del pannello destro così la sessione live `ttyd` non si disconnette al cambio tab, mano di carte con scorrimento orizzontale `scroll-snap`, modali in stile *bottom-sheet* e blocco dell'auto-zoom iOS Safari (`font-size: 16px` sugli input).

### Fascia istituzionale fissa su tutte le schermate (`InstitutionalFooter.tsx`, `src/assets/logos/`)
- **Barra bianca istituzionale (`App.tsx`, `InstitutionalFooter.tsx`, `theme.css`):** aggiunta in fondo a ogni schermata la barra bianca con i loghi ufficiali **Università degli Studi di Bari Aldo Moro** e **SERLAB** a sinistra e il logo **DeliverTeam** accanto ai nomi dei componenti del gruppo a destra.

### Comandi SOC reali Blue Team, Selettore 3 livelli SQL & Modale Recap turno
- **Rimozione wrapper semplificati Blue Team (`cyber-range/bridge.py`, `CyberTerminal.tsx`, `motd-blue.sh`, `ai_advisor.py`):** eliminati `soc-status`, `soc-http`, `soc-net`, `ban-red` e `unban-red` dal codice, dalla UI e dal container live `breach-blue`; sostituiti ovunque con comandi Linux/SOC reali (`getent`, `iptables`, `ss`, `tshark`, `tcpdump`, `curl`).
- **Laboratorio SQL a 3 livelli nell'Area Referti (`FakeClinicBrowser.tsx`):** selettore didattico (*Base*, *Error-Based*, *Concatenate & Hardening con Prepared Statements*) per confrontare query vulnerabili e difese reali lato codice.
- **Recap di inizio turno (`TurnRecapModal.tsx`, `GameBoard.tsx`):** modale riepilogativo all'inizio del turno con stato pazienti, variazione fatturato, avanzamento Kill Chain `1–7` ed eventi visibili nel rispetto del Black-Box (con toggle auto-apertura e pulsante `RECAP` nell'HUD).

## 2026-12-06

### Kill Chain completa obbligatoria (1→7) per vincere & Carte "in parole semplici"
- **Kill Chain rigorosamente sequenziale (`data/red_cards.json`, `rules.ts`, `reducer.ts`, `GameBoard.tsx`):** rimosse tutte le scorciatoie che saltavano fasi (es. `K1-10 Dirb -> K7-03`, `K2 -> K7`, `K4 -> K7`, `K5 -> K7`). Ora il Red Team deve attraversare e completare **tutte e 7 le fasi in sequenza (`1 → 2 → 3 → 4 → 5 → 6 → 7`)** sia per sbloccare le carte successive (`motivoCartaRed`) sia per ottenere la vittoria (`hasCompletedKillChain` in `checkVictory`). Aggiunto il contatore visivo `KILL CHAIN [1..7]` nella barra superiore della plancia e ricalibrati i Threat Agent su 4.500 partite simulate.
- **Spiegazioni "in parole semplici" su tutte le 96 carte (`didattica.ts`, `CardView.tsx`, `GameBoard.tsx`, `theme.css`):** ogni carta Red (60) e Blue (36) mostra subito sotto l'icona una traduzione in linguaggio quotidiano, affiancata dalla barra live **Lente Carta** sempre visibile sopra la mano con effetto in partita, contesto reale e pulsante **`SPIEGA CON QWEN`** per chiedere al chatbot una spiegazione da principiante.

### Chatbot multi-turno con Qwen, +4 nuove sfide CTF/SOC (7 totali) & browser multi-scheda
- **Chatbot interattivo Qwen (`cyber-range/ai_advisor.py`, `AiAdvisorPanel.tsx`, `GameBoard.tsx`):** aggiunta la modalità `action: "chat"` su Ollama locale (`qwen2.5:3b`) con conversazione multi-turno consapevole dello stato live della partita (nel pieno rispetto dell'isolamento Black-Box Red), quick-prompt contestuali Red/Blue, fallback didattico locale e doppio punto d'accesso: sub-tab **`CHAT QWEN`** in `IA · CHAT QWEN` e pulsante rapido **`CHAT QWEN` / `Chiedi a Qwen`** direttamente dalla barra del terminale e dalle sfide.
- **Sfide Lab Reale ampliate da 3 a 7 (`cyber-range/bridge.py`, `types.ts`, `rules.ts`, `reducer.ts`, `CyberTerminal.tsx`):**
  - **Red Team (4 sfide):** aggiunte **Command Injection su DVWA (CWE-78)** (`RED_DVWA_CMDI`: `+2 Risorse`, rivela `IOT`, `+1 Forza` PC) e **File Inclusion / LFI su DVWA (CWE-22)** (`RED_DVWA_LFI`: `+1 Risorsa`, rivela `RETE`, `+1 Forza` DATI) accanto a Ricognizione Apache e SQL Injection.
  - **Blue Team (3 sfide):** aggiunte **Threat Hunting SOC** (`BLUE_SOC_THREAT_HUNT`: identifica IP sorgente `kali`/`hexstrike` → `+1 Budget`, rivela `WEB`) e **Audit & Hardening HTTP porta 80** (`BLUE_HTTP_AUDIT`: verifica cookie/header esposti su `127.0.0.1/login.php` o regola `iptables --dport 80` → `+1 Budget`, rivela `IOT`, `+1 Difesa` WEB e ACCESSI) accanto al contenimento `ban-red`.
- **Browser Firefox ESR multi-scheda (`CyberTerminal.tsx`, `FakeClinicBrowser.tsx`, `theme.css`):** il pulsante `+` ora apre vere schede separate con cronologia (`←`/`→`/`↻`) e stato indipendenti per scheda, chiusura con `✕` o click centrale e apertura preferiti in nuova scheda con `Cmd/Ctrl+Click`.

### Documentazione ufficiale di progetto in stile SERLAB (`docs/documentazione-serlab.md` + PDF locale)
- Aggiunta in [documentazione-serlab.md](documentazione-serlab.md) la documentazione completa di BREACH nel formato ufficiale SERLAB (Università degli Studi di Bari): **Product Backlog** (introduzione, contesto di business, stakeholder, 24 item funzionali `IF-1..IF-24`, item non funzionali), **Sprint Report** (Sprint Backlog su 4 sprint, Casi d'uso con diagramma e tabelle, Architettura Componenti e Interfacce, Detailed Design con Classi e Diagrammi di Sequenza, Data Modeling ER), **Prompt Engineering** (`Qwen 2.5 3B` + benchmark e verifica automatica) e **Glossario**.
- Escluso il PDF locale con i dati del frontespizio da Git tramite `.gitignore` per tutela privacy.

### Browser Firefox ESR iper-realistico con DevTools F12, Certificati TLS, Google Dorks & Portale Clinica 2.0
- **Chrome Firefox ESR + `</> DevTools` interattivi (`CyberTerminal.tsx`, `theme.css`):** aggiunti favicon dinamiche per scheda, barra di caricamento animata, omnibox che supporta anche ricerche dirette/Google Dorks, **lucchetto TLS cliccabile** (mostra CN, emittente, validità, protocollo e avviso sul dominio clone phishing) e pannello **`</> DevTools`** con 4 tab vivi: *Elements* (sorgente HTML con commenti dimenticati dai dev), *Network* (log live di navigazioni/POST con Response Headers cliccabili), *Cookies* (`PHPSESSID`, `oauth_token`, flag `HttpOnly`/`Secure`) e *Console*.
- **Portale Clinica Santa Venera & nuove rotte pentest (`FakeClinicBrowser.tsx`):** restyling grafico da vero portale sanitario (hero clinico, KPI, prenotazione interattiva, cookie banner GDPR, directory medici, errori SQLi realistici `mysqli_sql_exception`), aggiunte la pagina **Nuova Scheda (`about:newtab`) con Google Dorks funzionanti**, `/wp-login.php` (WordPress 6.4.1 con plugin `clinic-booking-pro 1.4.2`), `/api/v1/status` (JSON viewer) e una **dashboard Admin EHR multi-tab** dopo il login (inclusi token OAuth per `K5-06`).
- **Clone Phishing senza spoiler (`login.santavenera-portal.org`):** grafica identica al portale staff autentico; gli indizi prima dell'invio sono solo URL, certificato SSL cliccabile e `DevTools → Elements` (`action="https://drop.red-ops.net/harvest.php"`), con svelamento educativo dopo il submit.

## 2026-12-05

### Allineamento consigli mano ↔ Percorsi A/B, stop insistenza su vettori blindati & filtro Qwen
- **Unica fonte di verità tra plancia e AI Coach (`GameBoard.tsx`, `AiAdvisorPanel.tsx`):** `GameBoard` ora riceve gli stessi `hexStrikeTools` di `AiAdvisorPanel`/`PercorsiCoach` (azzerati se `ban-red` blocca la sonda reale), così i percorsi `PERCORSO 1`/`PERCORSO 2` e la carta `CONSIGLIATA` nella mano coincidono sempre con Percorso A/B (e propongono `FINE TURNO` se la fase del turno è già stata giocata e nessun passo A/B è disponibile).
- **Stop insistenza su categorie già blindate (`planner.ts`, `src/ai/index.ts`):** `difesaNotaRed` in `src/ai/index.ts` ora legge anche le difese osservate nei log di combattimento (`Attacco fermato: ... di forza X`); `pianificaPercorsi` azzera il bonus HexStrike sui tool la cui categoria è già blindata (es. `nmap` su `RETE >= 3`) e penalizza i passi residui su categorie fortificate per forzare il cambio vettore.
- **Qwen & HexStrike non consigliano più attacchi già bloccati (`planner.ts`, `AiAdvisorPanel.tsx`, `cyber-range/ai_advisor.py`):** introdotti `attaccoGiaBloccato()` e `riepilogoDifeseNoteRed()`; gli attacchi già destinati al blocco vengono rimossi dalle opzioni inviate a Qwen (`mosseLegali`), `pick_options()` preserva in testa le opzioni A/B senza rimescolarle e il prompt Red riceve le difese Blue scoperte con divieto esplicito di insistere su categorie blindate. Aggiunto test di regressione in `tests/telemetry.test.ts` e aggiornato [ai-coach.md](ai-coach.md).

### +5 nuove carte Red Team (Fase 5 & Fase 6 — totale 60 carte Red)
- **Nuove carte in `data/red_cards.json` (+3 Fase 5, +2 Fase 6):** aggiunte `K5-06` (*Abuso di token OAuth / Session Hijacking*), `K5-07` (*Staging e Shadow Copy locale*), `K5-08` (*MFA Fatigue & Impersonificazione interna*), `K6-04` (*Canale C2 su Cloud / Webhook API*) e `K6-05` (*C2 via Bot di Messaggistica (Telegram / API)*), con collegamenti in ingresso da `K4-01..K4-10`, `K5-01`, `K5-02`, `K5-05` per ampliare la varietà delle Kill Chain avanzate senza appesantire l'avvio partita né alterare il mazzo Blue.
- **Integrazione completa nel progetto:** aggiornati `validateLoadedData()` (`60` carte in `src/engine/data.ts`), mappature MITRE ATT&CK (`T1550.004`, `T1074.001`, `T1621`, `T1102.002`, `T1102`/`T1041` in `src/engine/mitre.ts`), iconografia (`CardArtwork.tsx`), comandi Kali/SOC/schermi simulati (`terminalCommands.ts`, `didattica.ts`, `kali/red.ts`, `kali/soc.ts`, `kali/schermi.ts`), `KALI_CLI_RED_CARDS` + `guidaOutputReale` (`CyberTerminal.tsx`, escludendo `K5-08` social/MFA) e `cyber-range/bridge.py`.
- **Verifica bilanciamento Monte Carlo (4.500 partite):** tarati i `winPts` dei Threat Agent (`Script kiddie` 4 pt → **35,0%**, `Criminalità organizzata` 6 pt → **46,3%**, `APT` 7 pt → **53,7%**, tutti entro ±6 punti dai target `30% / 43% / 56%`) per compensare i nuovi percorsi K5/K6 senza alterare il mazzo Blue.
- Aggiornati [architettura.md](architettura.md), [ai-coach.md](ai-coach.md), [motore.md](motore.md), [test.md](test.md) e [regolamento.md](../regolamento.md).

### Suggerimenti HexStrike dinamici per fase Kill Chain (`planner.ts`, `AiAdvisorPanel.tsx`)
- **Adattamento alla fase corrente (`suggerimentiHexStrike` in `src/engine/planner.ts`, `AiAdvisorPanel.tsx`):** risolto il problema per cui il pannello `HEXSTRIKE` e il riquadro *Adattamento dinamico* continuavano a proporre carte di fase 1 (`K1-02`, `K1-10`, `K1-09`) anche dopo la Ricognizione. Ora HexStrike propone le carte `K1` solo a catena vuota e, appena completata la fase 1, avanza dinamicamente alle carte `K2–K7` coerenti con i percorsi pianificati e la frontiera sbloccata, con badge `GIOCABILE ORA` / `PROSSIMO TURNO (1 fase/turno)` e pulsante rapido `EVIDENZIA`. Aggiunto test unitario in `tests/telemetry.test.ts` e aggiornato [ai-coach.md](ai-coach.md).

### Isolamento Black Box rigoroso per il Red (`vista.ts`, `planner.ts`, `reducer.ts`)
- **Zero fuga di informazioni Blue verso Red (`src/engine/vista.ts`, `reducer.ts`, `planner.ts`):** all'inizio partita (e prima della ricognizione/scontro) il lato difensivo è ora una **black box totale** per `planner.ts` e per la `GameVista` del Red: nascosti `superficie[a].chiusa` sulle aree non ancora scansionate dal Red, `blue.budget`, `manoCount`, `mazzoCount`, `irPlanAttivo`, `vedeOpzioniRed`, i costi delle difese coperte e i log di `BP-01`/`BP-02`/`BR-01`.
- **Guardia esplicita nel pianificatore & test di invarianza (`src/engine/planner.ts`, `tests/rules.test.ts`):** `difesaNota()` ignora esplicitamente qualsiasi slot non rivelato quando pianifica per il Red (considera una difesa Blue solo dopo che un attacco vi si è realmente scontrato e l'ha scoperta); aggiunto test unitario che verifica che `pianificaPercorsi(vista(state, 'Red'))` dia lo stesso identico risultato sia con 0 difese Blue sia con 5 difese coperte, mano diversa e patch su aree non scansionate. Aggiornato [motore.md](motore.md).

### Regola 1 fase Kill Chain per turno Red + Ribilanciamento Monte Carlo (4500 partite)
- **Massimo 1 fase della Kill Chain a turno per il Red (`src/engine/types.ts`, `rules.ts`, `reducer.ts`, `vista.ts`, `planner.ts`):** aggiunto `red.faseGiocataQuestoRound` (resettato ad ogni `inizioRound`). Giocare una carta di Ricognizione (K1) fissa il turno sulla fase 1 — quindi le carte K2 si sbloccano ma diventano giocabili dal turno successivo (e analogamente per qualsiasi transizione K2→K3, K3→K4, …, K6→K7). È comunque consentito giocare più carte della **stessa fase** nel medesimo turno entro i limiti di risorse e `maxAttacks`.
- **Feedback UI & stima turni (`GameBoard.tsx`, `killChainGuide.ts`, `planner.ts`):** etichetta `1 fase/turno` sulle carte bloccate di fase diversa, messaggi guida chiari sia nel tab Ricognizione sia nel tab Kill Chain e stima `roundStimati` aggiornata al numero di fasi distinte residue.
- **Ribilanciamento Threat Agent (`src/engine/data.ts`, `tests/balance.test.ts`):** tarati i parametri per compensare il nuovo ritmo a fasi (`Script kiddie`: 4 ris./4 pt → **33,6%** Red; `Criminalità organizzata`: 5 ris./5 pt → **46,4%** Red; `APT`: 7 ris./6 pt → **52,9%** Red su 1.500 partite per livello). Aggiunto test dedicato in `tests/rules.test.ts` e aggiornato [motore.md](motore.md).

### Kill Chain orientata da HexStrike AI + Fix percentuali & pre-caricamento telemetria
- **HexStrike integrato nel pianificatore Kill Chain (`src/engine/planner.ts`, `PercorsiCoach.tsx`, `AiAdvisorPanel.tsx`):** i tool reali restituiti da HexStrike AI (`nmap`, `httpx`, `katana`, `nikto`, `sqlmap`, `hydra`) vengono ora pre-caricati all'apertura del pannello e passati a `pianificaPercorsi(vista, hexStrikeTools)`, che alza la priorità dei percorsi legali allineati al target reale `bersaglio` mostrando il badge `HEXSTRIKE: ...` sui percorsi, mentre `planner.ts` garantisce zero mosse illegali.
- **Fix percentuali probabilità HexStrike (`AiAdvisorPanel.tsx`):** corretto doppio `* 100` sulle probabilità già espresse in 0–100 (es. `5600%` → `56%`) sia nella lista carte consigliate sia nel box *Adattamento dinamico*.
- **Verifica bilanciamento Monte Carlo (4500 partite):** confermata scala equilibrata (`Script kiddie` 32,4%, `Criminalità organizzata` 48,8% ~50/50, `APT` 57,0%) e aggiunto test unitario per il ranking HexStrike in `tests/telemetry.test.ts`.
- **Pulsante Schermo Intero anche nel Menu Iniziale (`MainMenu.tsx`, `GameBoard.tsx`):** aggiunto il pulsante `SCHERMO INTERO` / `RIMPICCIOLISCI` in alto a destra nella schermata iniziale (allineato allo stile della plancia di gioco e con fallback `webkitRequestFullscreen` per macOS Safari).
- **Rifinitura GUI da audit live (`GameBoard.tsx`, `theme.css`):** aggiunto `flexWrap` sul banner di sblocco terminale (evita clipping su viewport 1280px) e allineamento pulito di `.pause-threat-val` nel menu di pausa.
- Aggiornato [ai-coach.md](ai-coach.md).

### Restyling grafico delle carte (Mockup Neo-Dark Red & Blue)
- **Nuovo design carte (`CardView.tsx`, `theme.css`):** card verticali con `border-radius: 10px`, gradiente scuro `#18202c → #11161f`, hover con `translateY(-6px)` e glow di fazione (`#991b1b`/`#ef4444` Red, `#1e40af`/`#38bdf8` Blue).
- **Gerarchia interna uniforme:** badge `CONSIGLIATA` verde (`#10b981`) centrato sul bordo superiore, header con fase monospace a sinistra e costo quadrato arrotondato ad alto contrasto a destra, titolo centrato ad alta leggibilità (`min-height: 34px`), artwork centrato su sfondo radiale `#0b0f15` e footer con due pillole tattiche arrotondate (target/condizione `SOLO SE ATTACCO` in ambra e tipo azione).

### Bilanciamento & realismo Kill Chain (stop K7 ripetute e attacchi già bloccati)
- **Allineamento Strategia Principale & Alternativa ai Path A/B + Strategia HexStrike (`AiAdvisorPanel.tsx`):** `1. STRATEGIA PRINCIPALE` e `2. STRATEGIA ALTERNATIVA (PIANO B)` seguono ora sempre i prossimi passi effettivi di `Percorso A` e `Percorso B` (sia da Qwen sia in fallback); aggiunta la sezione **`3. STRATEGIA HEXSTRIKE (SONDA REALE)`** visibile solo dopo aver consultato il tool (`SONDA REALE`) quando suggerisce un vettore diverso dai due percorsi.
- **Stop Kill Chain `K7` già completate & scorciatoie `K1 → K7` (`planner.ts`, `ai/index.ts`):** `enumeraPercorsi` esclude ora le carte `K7` già presenti in `catena` (evitando che vengano riproposte dopo l'esecuzione) e penalizza le scorciatoie dirette a 2 passi `Fase 1 → Fase 7` rispetto alle Kill Chain multi-stadio complete.
- **Memoria difese rivelate, supporti e attacchi bloccati (`planner.ts`, `ai/index.ts`):** `difesaNota` e `difesaNotaRed` includono ora i bonus dei `supporto` rivelati in campo (`v.blue.slot`); le carte bruciate nel round o già respinte nei turni precedenti (`v.registro`) vengono penalizzate (`rischio += fermate * 6` nel pianificatore, `fermate * 12` + `k7Ripetuta = 15` nell'IA) senza bloccare la ripetibilità delle `K7` necessaria al bilanciamento (`29.3%` / `42.9%` / `52.3%` su `tests/balance.test.ts`).

### Auto-login Red/Blue unificato & Refactoring visivo UI/UX (WCAG AA, 60-30-10, 2 righe tab)
- **Fix falso sblocco automatico login terminale (`CyberTerminal.tsx`):** rimosso il fallback su `capture` (che rilevava il banner della sessione `tmux` ancora staccata prima del login); lo sblocco automatico avviene ora esclusivamente tramite `check_login` (`tmux list-clients`) dopo l'inserimento effettivo della password `breach`.
- **Tipografia, Contrasto WCAG AA & Daltoismo (`theme.css`, `TelemetryWidgets.tsx`):** font sans-serif geometrico/umanista ad alta leggibilità (`Inter`/`system-ui`) su carte, nodi e UI (`>= 13–14px`, `line-height: 1.4`), riservando il font condensato a titoli e contatori header; token `--text-muted: #a8b3c2`; aggiunte icone SVG distinte (scudo con spunta, triangolo di allerta, lucchetto) e bordi differenziati (continuo spesso vs tratteggiato) sui nodi della `PlagueClinicMap`.
- **Gerarchia 60-30-10, Spazio & Tab su 2 righe (`theme.css`, `GameBoard.tsx`):** gli 8 pulsanti laterali sono compattati su **2 righe × 4 colonne** con stile neutro/ghost (`#1E2530` / `#323D4D`), lasciando colori saturi solo a `FINE TURNO >>` e stati critici; compattate del ~35% le fasce `DIFESE SCHIERATE` e `CATENA ATTACCO` quando vuote (`.board-half-empty`, `.slots-row-empty`).
- **Terminale & Menu Iniziale (`CyberTerminal.tsx`, `MainMenu.tsx`, `theme.css`):** controlli `.dk-pill` dell'header terminale portati a `min-height: 28px`, box `GUIDA OUTPUT TERMINALE REALE` separato con sfondo `#192231` e bordo sinistro `#3B82F6`; rimosse parentesi quadre e corsivo dal menu iniziale con sfondo a trama topologica SVG (`opacity: 0.06`) e CTA verde `AVVIA PARTITA` separata dai selettori di setup.

### Refactoring UI/UX schermata principale, Menu iniziale & Blocco Login Terminale
- **Menu iniziale (`MainMenu`) & Modale Uscita (`ExitModal`):** compattato `.pp-menu-screen` / `.pp-menu-frame` / `.menu-item` in `theme.css` per far entrare l'intera schermata iniziale in `100vh` anche a 1366×768; equiparati altezza (`38px`) e allineamento dei pulsanti verde e rosso in `ExitModal.tsx`.
- **Blocco carte fino al login sul terminale:** aggiunto `action: "check_login"` in `cyber-range/bridge.py` (`tmux list-clients`) e polling in `CyberTerminal.tsx` (`terminalLoggedIn`), bloccando il gioco delle carte sia Red sia Blue finché l'utente non effettua il login (`breach`) nel terminale (con pulsante di sblocco manuale per sessioni offline).
- **Layout sezione HexStrike:** rielaborato il pannello `HEXSTRIKE` in `AiAdvisorPanel.tsx` con griglia metriche a 3 colonne, lista leggibile delle carte consigliate e riquadro **COSA TI COMUNICA HEXSTRIKE** (rimossa l'etichetta `(GUIDA DIDATTICA)`).
- **Header & contatori su riga unica:** `.slim-hud-bar` e `.hud-uniform-btn` compattati su un'unica riga (`height: 32px`, `flex-wrap: nowrap`) per far entrare l'intera schermata di gioco in `100vh`; contatori rinominati in `ATTACCHI RIUSCITI X/4` (icona teschio) e `MOSSE RIMANENTI Y/2` (icona fulmine, calcolo effettivo delle mosse residue). `FINE TURNO` spostato all'estrema destra con bordo luminoso e icona `>>`, affiancato da `MOSSA CONSIGLIATA` con stile secondario outline ciano.
- **Contrasto, log & guida didattica HexStrike:** alzato il contrasto di testi secondari su sfondo antracite (`.plague-zone-sub`, `.z-muted`, step inattivi della Kill Chain `#94A3B8`/`#CBD5E1`, `font-size >= 11–12px`), aggiunto syntax highlighting + `line-height: 1.5` nell'output HexStrike (`open` in verde, servizi/CVE in ambra/rosso), mappati i tool HexStrike (`httpx`, `katana`, `nmap`, `nikto`, `sqlmap`, `hydra`, ecc.) alle reali carte del gioco (`HEXSTRIKE_TOOL_MAP`) e aggiunto il riquadro didattico **COSA TI COMUNICA HEXSTRIKE**.
- **Plancia centrale, Catena, Cross-Highlighting & carte complete:** compattata del ~28% l'altezza verticale degli slot in `DIFESE SCHIERATE`; trasformati i badge di `CATENA ATTACCO` in pillole di storico piatte con spunta `✓` (`.chain-history-pill`); aggiunto **hover cross-highlighting** (anche per K1/K2 tramite `peek` e `unlocks`) tra carte in mano, nodi della `PlagueClinicMap` e slot di difesa associati; rimosso il limite `.slice(0, 5)` su `visibleK1List` così tutte le carte di Ricognizione consigliate dai percorsi (inclusa `whois + DNS`) restano sempre disponibili.
- **Mano di carte, area bersaglio & badge `CONSIGLIATA`:** fissata l'altezza delle carte nel dock con Flexbox (`height: 142px; justify-content: space-between`), mostrato il badge dell'area attaccata su tutte le carte (`inferRedTargetBadge`), integrato il tag `CONSIGLIATA` in linea nella barra superiore della carta senza coprire il costo e rimossa la barra di anteprima ridondante sopra le carte.
- **Pannello destro a 2 livelli:** riorganizzati gli 8 pulsanti in due fasce distinte: livello primario (`KALI`, `DETTAGLI CARTA`, `CHIEDI ALL'IA`, `HEXSTRIKE`) e livello consultazione/cronologia (`CRONOLOGIA MOSSE`, `MITRE ATT&CK`, `PAZIENTI`, `FASI KILLCHAIN`).

### UI tattica, Percorsi Kill Chain, Terminale selettivo & Facsimili Browser
- **Modalità Schermo Intero:** aggiunto pulsante `SCHERMO INTERO` / `RIMPICCIOLISCI` con icona a 4 angoli nella barra superiore (`GameBoard.tsx`) e classe uniforme `hud-uniform-btn` (stesse dimensioni di `MOSSA CONSIGLIATA` e `FINE TURNO`), sincronizzato con l'evento `fullscreenchange`.
- **Popover dettagli carta ancorato & fix glitch hover/scroll:** `.rec-hover-popover` calcola la posizione orizzontale sopra la carta selezionata (`dockRef`, `positionPopoverAbove`) e `.scratch-mid` / `.scratch-dock-preview` usano `scrollbar-gutter: stable`, `overflow-anchor: none` e `min-height` fisso per evitare salti al passaggio su `CATENA ATTACCO`.
- **Pannello destro a 8 tab (`CHIEDI ALL'IA` & `HEXSTRIKE` separati in alto):** la griglia superiore di `GameBoard.tsx` passa a 8 schede simmetriche su 4 righe (sostituendo `AI COACH` con `CHIEDI ALL'IA` e `HEXSTRIKE`), mantenendo `AiAdvisorPanel` montato con `display: none` per non perdere i risultati di `SONDA REALE`; prompt Blue e fallback locale aggiornati per fornire remediation tecniche reali (WAF, `iptables`/`ban-red`, MFA, segmentazione, `soc-http`/`soc-net`) senza suggerire `"Termina turno"`.
- **Italiano garantito nell'AI Coach:** rafforzato il prompt di `cyber-range/ai_advisor.py` con normalizzazione `PT_IT` in `clean_exp()` e aggiunto `sanitizeItalian()` in `AiAdvisorPanel.tsx` per eliminare residui in portoghese.
- **Kill Chain dinamiche, Path di Difesa Blue & `EVIDENZIA`/`APPLICA`:** `pianificaPercorsi` varia le Kill Chain iniziali e si adatta alle carte già giocate (affiancato dal riquadro Qwen + HexStrike); aggiunto `pianoDifesaMultiplo` per mostrare al Blue il **PATH DI DIFESA CONSIGLIATO** fino a 4 priorità; aggiunti `EVIDENZIA` e `APPLICA` anche nei consigli normali della Kill Chain, mantenendo la mossa consigliata sempre allineata al prossimo passo del **Percorso A**.
- **Terminale Kali selettivo + stop leak difese/attacchi tra lati:** `KALI_CLI_RED_CARDS` in `CyberTerminal.tsx` limita l'invio al terminale Kali live ai soli comandi CLI; filtrati `lastTriggered` e `liveStatus` per `viewerSide` (con reset al cambio lato) e reso generico l'alert `hexAttack` lato Blue (`SENSORE IDS` / `FIREWALL BLU`) senza esporre `cardId`, tool o output raw dell'attaccante.
- **Facsimili realistici in `AppScreens.tsx`:** ridisegnate le schermate `shodan` (tema dark-navy/rosso Shodan.io con porte e CVE), `breach` (facsimile Have I Been Pwned con banner `Oh no — pwned!` / `Good news`) e `documento` (viewer `.docm` con barra Office, avviso macro giallo, timbro `CONFIDENZIALE` e riquadro `VBA AutoOpen()`).

## 2026-12-04

### Architettura Closed-Loop (`lab ↔ gioco`) + MariaDB reale per DVWA
- **Database MariaDB reale (`breach-db`):** aggiunto `mariadb:11` in `cyber-range/docker-compose.yml` sulla rete isolata `lab` collegato a `breach-target` (`DB_SERVER=db`), rendendo pienamente operative login e challenge SQL Injection reali su DVWA.
- **3 sfide reali closed-loop nel motore (`LAB_CHALLENGE_VERIFIED`) e in `CyberTerminal.tsx` (pulsante `SFIDE`):**
  1. **Blue (`verify_firewall`):** verifica reale di `iptables -S INPUT` (`DROP` su `kali`/`hexstrike`) → `+1 Budget`, area `RETE` rivelata e `+1 Difesa` permanente su `RETE` e `WEB`.
  2. **Red (`verify_recon`):** verifica reale della versione server HTTP viva su `http://bersaglio/` → `+1 Risorsa` e falla `WEB` rivelata.
  3. **Red (`verify_sqli`):** verifica reale di un utente non-admin estratto via SQLi da DVWA (`security=low`) → `+2 Risorse` e `+1 Forza` permanente agli attacchi `WEB`.
- Tracciamento delle sfide verificate incluso in `src/ui/telemetryExport.ts` (`closedLoopLab`), nel report PDF (`src/ui/report.ts`), nei test (`tests/telemetry.test.ts`) e in [laboratorio.md](laboratorio.md).

### Suite sperimentale per articolo scientifico (Telemetria JSON, IA Avversaria LLM, Riproducibilità & User Study)
- **Export telemetria anonima (JSON):** aggiunti `src/ui/telemetryExport.ts`, test `tests/telemetry.test.ts` e pulsante **ESPORTA DATI (JSON)** nella schermata finale (`VictoryOverlay`) con metriche su durata, aderenza ai consigli Qwen (`adherenceRate`), sonde HexStrike bloccate da Blue (`blockRate`), turni IA LLM e copertura MITRE ATT&CK.
- **Modalità sperimentale IA avversaria (`Qwen + HexStrike LLM` vs `Euristica`):** nuovo selettore in `MainMenu` (*Opzioni avanzate*) e nuova azione `choose_move` in `cyber-range/ai_advisor.py` con fallback automatico all'euristica e indicatore `IA LLM...` in HUD.
- **Riproducibilità & sicurezza verificabile:** fissato `HEXSTRIKE_REF` al commit SHA verificato in `Dockerfile.hexstrike`, aggiunti `cyber-range/ARTIFACT-VERSIONS.md`, `cyber-range/tests/verify-isolation.sh` (5 invarianti di sicurezza ripetibili), `cyber-range/bench_llm.py` (`qwen2.5:0.5b` vs `qwen2.5:3b`), [riproduzione.md](riproduzione.md) e [protocollo-valutazione.md](protocollo-valutazione.md).
- **Benchmark misurato e sicurezza verificata su Oracle ARM64:** eseguiti `verify-isolation.sh` (**5/5 PASS**) e `bench_llm.py` (`qwen2.5:0.5b` 12.5% formato/spiegazioni vs `qwen2.5:3b` **87.5%**), risultati salvati in [benchmark-llm.md](benchmark-llm.md); timeout client `choose_move` tarato a `20s` sui tempi reali misurati (`p95 = 11.3s`). Tag di rilascio `v1.0-paper`.

### HexStrike AI integrato in partita + Qwen 2.5 3B su Oracle ARM64
- **HexStrike come attaccante AI (Blue vs AI):** quando giochi Blue contro l'IA, le carte Red giocate dall'IA eseguono sonde reali tramite HexStrike contro `bersaglio` (rete isolata `internal: true`) attraverso il bridge sicuro `/api/ai` (`action: "hexstrike_probe"`), senza esporre la porta `:8888`. Il banner nel terminale mostra l'esito, l'output reale espandibile e segnala subito se il firewall Blue (`ban-red`, rilevato anche su porte `filtered`) ha bloccato il traffico.
- **HexStrike come consigliere Red + Qwen 2.5 3B:** aggiornato `ai_advisor.py` e `setup-ai.sh` al modello `qwen2.5:3b` (4 thread ARM64 su Oracle Cloud 24 GB RAM) per ragionamenti Kill Chain più accurati. Dal lato Red, `AiAdvisorPanel` affianca a Qwen il riquadro **HexStrike AI · Consigliere offensivo** con superficie/rischio reali di `bersaglio` (pre-caricata in cache), catena d'attacco suggerita e pulsante **SONDA REALE** (con invalidazione cache HexStrike per riflettere in diretta `ban-red`).
- Fix grafico tab laterali (`GameBoard.tsx`, `CyberTerminal.tsx`): `isTabActive` nasconde correttamente gli iframe del terminale reale quando è aperto `AI COACH` o un altro tab, evitando sovrapposizioni senza ricaricare la sessione `ttyd`.
- Aggiornati [ai-coach.md](ai-coach.md), [laboratorio.md](laboratorio.md), [architettura.md](architettura.md) e [panoramica.md](panoramica.md).

### Laboratorio: overlay HexStrike AI isolato (MCP privato)
- Aggiunti `cyber-range/Dockerfile.hexstrike` (nativo `arm64`/`amd64` su `kali-rolling`), `cyber-range/docker-compose.hexstrike.yml` (overlay separato senza modificare il compose base) e `cyber-range/deploy/setup-hexstrike.sh`.
- Il container `breach-hexstrike` resta confinato nella rete `lab` (`internal: true`) con proxy `socat` su `127.0.0.1:8888`, esposto solo sul Tailscale privato (`tailscale serve`, mai Funnel) o via tunnel SSH.
- Aggiornati `ban-red` e `soc-status` in `cyber-range/Dockerfile.blue` per rilevare e bloccare anche l'IP di `hexstrike` accanto a `kali`.
- Aggiornata la documentazione in [laboratorio.md](laboratorio.md#hexstrike-ai-overlay-mcp-opzionale-solo-rete-privata).

### Documentazione tecnica
- `docs/` riscritta come riferimento tecnico: architettura e dipendenze, motore (modello dati, macchina a stati, formule di risoluzione, RNG e flussi derivati, informazione nascosta), variabilità per partita, pianificatore (algoritmo, punteggio, prestazioni misurate) e API del servizio LLM, protocollo online, topologia e API del laboratorio, strategia di test.
- Nuovi documenti: `motore.md`, `online.md`, `test.md`.

### AI Coach: motivazioni lette correttamente
- Dopo l'aggiornamento della VM le carte consigliate variavano, ma la spiegazione era sempre quella di riserva: il parser non riconosceva il modo in cui il modello va a capo o separa la motivazione.
- Parser reso tollerante (riga successiva, numerazione, grassetto, trattini lunghi, "perché") e campo `raw` con il testo originale del modello per i controlli.

### Situazione di partenza sempre diversa
- Il Red parte conoscendo già una falla vera (da un forum, dal dark web, da un ex dipendente...), il Blue un'altra area dal suo ultimo audit.
- La mappa a inizio partita non è più sempre "tutto coperto": cambia a ogni partita.
- Dettagli: [profilo-clinica.md](profilo-clinica.md#situazione-di-partenza).

### Profilo della clinica: ogni partita è diversa
- A ogni partita la clinica ha **due punti forti e un punto debole** estratti dal seed (es. personale formato contro il phishing, MFA, PC obsoleti). Modificano la forza degli attacchi che toccano.
- Un attacco con forza 0 **va a vuoto anche senza difese**: la clinica resiste da sola.
- Il Blue conosce il profilo; il Red lo scopre con la ricognizione giusta o quando un attacco ne viene influenzato.
- L'IA avversaria usa solo le caratteristiche che conosce.
- Bilanciamento invariato (scarti entro 3 punti percentuali); la Kill Chain più frequente passa, ad esempio con l'APT, dal 47% al 34% delle partite.
- Dettagli: [profilo-clinica.md](profilo-clinica.md).

### AI Coach: Kill Chain complete, non solo la prossima carta
- Nuovo **pianificatore** che calcola due Kill Chain complete fino all'azione finale: percorso A e percorso B alternativo, senza attacchi in comune.
- Per ogni passo: forza prevista, falle da scoprire (con probabilità), effetto del profilo della clinica.
- Per il Blue: Kill Chain più probabile del Red, attacchi coperti e scoperti, dove fermarlo e con quale carta.
- L'LLM riceve i due percorsi e indica quale seguire (o presidiare) e perché.
- Tasti **EVIDENZIA PASSO** / **EVIDENZIA CARTA**.
- Dettagli: [ai-coach.md](ai-coach.md).

### AI Coach: risposte varie e carta evidenziata
- Mosse proposte all'LLM in ordine casuale (prima la mossa del motore era sempre la prima e il modello la sceglieva quasi sempre).
- Il modello risponde con una lettera, il server rimette il nome esatto della carta.
- Più contesto di gioco nel prompt, temperatura più alta, seed casuale, contesto da 1024 token (prima 384, che tagliava le istruzioni).
- La carta consigliata dall'LLM diventa quella evidenziata nella mano, anche senza modalità consigli; tasto EVIDENZIA anche sul piano B.

### Documentazione
- Nuova cartella `docs/` con panoramica, architettura, profilo della clinica, AI Coach, laboratorio e questo changelog.

### Altre modifiche del giorno
- AI Coach con LLM locale (Ollama, Qwen2.5) sulla VM del laboratorio, tab AI COACH con strategia principale e alternativa, codici MITRE reali.
- Browser simulato cliccabile con il sito della Clinica Santa Venera (login, SQL injection sui referti, robots.txt, backup esposto), 404 e errori DNS realistici, cronologia con avanti/indietro.
- Tutte le schermate delle app rese cliccabili (OSINT, data breach, scansione vulnerabilità, posta di phishing, login).
- Terminale reale sempre attivo con riquadro didattico che spiega l'output e la tecnica MITRE.
- Report PDF con la trascrizione reale dei terminali Red e Blue.

## 2026-12-03
- Mappa **MITRE ATT&CK** di tutte le carte, matrice in partita e nel report.
- Pubblicazione automatica su **GitHub Pages**.
- **Laboratorio reale**: versione VirtualBox (Kali contro Metasploitable) e versione Docker (terminale Kali nel browser, bersaglio DVWA, rete isolata).
- Postazione **SOC del Blue Team** live e collegamento delle carte ai terminali reali tramite bridge.
- Online: terminale live separato per lato.

## 2026-12-02
- Partita **online** con lobby e codice (chi crea la partita fa da server).
- **Report PDF** della partita con tutta la Kill Chain e i comandi del terminale (sostituisce il replay deterministico).
- Le app (phishing, browser...) si aprono subito quando si gioca la carta.
- Correzioni al tutorial.

## 2026-12-01
- Interfaccia ridisegnata senza scorrimento, menu di pausa, consigli tattici, audio di fine partita.

## 2026-11-30
- Primo commit del progetto.
- Terminale Kali simulato, schermate delle app (Shodan, phishing...), guida laterale della Kill Chain, tutorial della prima partita.
- **Regole v4** semplificate: 6 categorie, regola "stessa categoria con forza uguale o maggiore", albero della Kill Chain al posto della mano per il Red.
