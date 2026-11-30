# Game Design & UI/UX Specification: Cyber-Duel (8-Bit Vapor/Tech)

**Ruolo:** Senior Level & UI/UX Designer  
**Obiettivo:** Definire le linee guida visive, sonore, l'architettura dell'interfaccia di gioco (stile *Yu-Gi-Oh! Master Duel*), il flusso dei menu e i tool tattici in-game basati sul regolamento contenuto in `regolamento.md` (o file di regole di riferimento).

---

## 1. Direzione Artistica & Atmosfera (Vapor/Tech 8-Bit)

* **Stile Visivo:** Pixel Art ad alta definizione (HD-2D / 16-bit feel su griglia 8-bit) combinata con shader moderni per illuminazione dinamica, particellari fluidi (60 FPS) e distorsioni CRT leggere.
* **Palette Cromatica:**
  * **Sfondo / Ambiente:** Blu notte profondo (`#0B0E17`), Viola sintetico (`#2D1B4E`), griglie prospettiche stile Outrun/Synthwave.
  * **Blue Team (Difesa):** Ciano neon (`#00F3FF`), Blu elettrico (`#0066FF`), Bianco ghiaccio (`#E0FFFF`).
  * **Red Team (Attacco):** Magenta neon (`#FF0055`), Rosso scarlatto (`#FF2A2A`), Arancione ambra (`#FF9900`).
  * **Accenti Neutri / Sistema:** Verde terminale (`#00FF66`) per conferme, Giallo glitch (`#FFE600`) per alert.
* **Effetti Post-Processing:** Vignettatura leggera, scanline disattivabili dalle opzioni, effetto *chromatic aberration* durante gli impatti critici o le violazioni di sistema.

---

## 2. Architettura del Menu Principale

Il menu principale deve presentarsi come un **Terminale Olografico Fluttuante** sospeso sopra una rete neurale animata in pixel art.

### Voci del Menu (Navigabili via Mouse o Tastiera):
1. **NUOVA PARTITA (Start Breach):** Avvia la selezione fazione (Red Team vs Blue Team) e il caricamento della plancia.
2. **TUTORIAL (Training Simulation):** Avvia una partita guidata passo-passo (vedi Sezione 5).
3. **OPZIONI AUDIO (Audio Matrix):** Apre un pannello overlay con slider 8-bit per:
   * *Master Volume* (Volume Generale)
   * *BGM / Synthwave Track* (Musica di sottofondo)
   * *SFX / Chip-tunes* (Effetti sonori di carte, click, allarmi)
4. **CREDITI (System Architects):** Visualizza una schermata stile "titoli di coda arcade" con effetti glitch e ringraziamenti al team di sviluppo:
   * **Salvatore Paolo Alfieri**
   * **Claudio Ingrosso**
   * **Antonio Buccoliero**
   * **Leonardo Brancaccio**
5. **ESCI (Terminate Session):** Chiude l'applicazione (con finestra di conferma *"[Y/N] Disconnettere dal mainframe?"*).

---

## 3. Plancia di Gioco & Interfaccia (Stile Master Duel)

La visuale è una **prospettiva isometrica/angolata (2.5D)** su una plancia digitale divisa in due metà simmetriche che si fronteggiano.

### Struttura del Campo (Arena):
* **Metà Inferiore (Giocatore):** Terreno illuminato dal colore della fazione scelta.
* **Metà Superiore (Avversario):** Terreno speculare in prospettiva.
* **Linea di Demarcazione Centrale (The Firewall / DMZ):** Una barriera energetica al centro del campo che pulsa a ritmo della musica. Quando viene sferrato un attacco, i proiettili/pacchetti dati attraversano questa linea.
* **Zone del Terreno (per lato):**
  * **Main Grid (5 Slot):** Dove vengono schierate le carte principali (Server/Nodi per il Blue Team; Exploit/Botnet per il Red Team, secondo quanto definito in `regolamento.md`).
  * **Backrow / Protocol Zone (5 Slot):** Per carte trappola, firewall passivi, crittografia o script in background.
  * **Deck Zone (Mazzo):** Pila di carte olografiche in pixel art con contatore numerico flottante.
  * **Graveyard / Quarantine (Cimitero/Quarantena):** Slot con effetto vortice digitale dove finiscono le carte neutralizzate o patchate.
  * **HUD Laterali:** Barre dell'integrità del sistema (HP/Bandwidth) stile barra di caricamento retro-futuristica, indicatore dei turni e fase attuale (Draw, Recon/Setup, Action, End).

---

## 4. Strumenti Tattici Dinamici (Database Integrati)

Entrambe le fazioni hanno accesso rapido (tramite un'icona dedicata nell'angolo dell'HUD, apribile con un'animazione fluida tipo finestra OS) a un assistente tattico che legge dinamicamente i dati e le regole dal file `regolamento.md`.

### A. Per il Blue Team: "Aegis Codex" (Il Libro delle Difese)
* **Design:** Un grimorio digitale olografico con rilegatura cyber-runica ciano, pagine che scorrono con effetto pixel-dissolve.
* **Funzionalità:**
  * Analizza l'ultima carta o tipologia di attacco giocata dal Red Team.
  * Consulta la matrice delle regole in `regolamento.md` e suggerisce in tempo reale quali carte difensive, patch o contromisure presenti nel mazzo/mano sono più efficaci per mitigare o annullare la minaccia (es. *"Rilevato attacco SQL Injection -> Consigliato: Input Sanitization o WAF"*).
  * Include un glossario rapido degli stati alterati.

### B. Per il Red Team: "Zero-Day Grimoire / Recon Terminal" (Il Terminale di Ricognizione)
* **Design:** Un data-pad tattico scarlatto con interfaccia a schede stile *dark-web terminal* e radar di scansione animato.
* **Funzionalità:**
  * Esegue una valutazione in fase di ricognizione (Recon) sulle difese schierate dal Blue Team.
  * Incrocia le difese avversarie con le meccaniche descritte in `regolamento.md` per evidenziare le vulnerabilità strutturali e suggerire i vettori d'attacco migliori (es. *"Rilevato Server non aggiornato senza MFA -> Ottimale: Credential Stuffing o Phishing Spear"*).
  * Mostra le probabilità di successo o i requisiti di risorse per sfondare la difesa.

---

## 5. Modalità Tutorial (Simulazione Guidata)

* **Ambientazione:** Una variante "Wireframe Verde/Nero" della plancia principale (stile sala d'addestramento virtuale).
* **Struttura:**
  * **Step 1 - Interfaccia & Risorse:** Spiegazione dell'HUD, pescata e gestione dei punti azione/banda.
  * **Step 2 - Schieramento & Fasi:** Come posizionare le carte sul terreno (Frontline vs Backrow).
  * **Step 3 - Uso dei Tool Tattici:** Un turno simulato in cui il giocatore è obbligato ad aprire l'*Aegis Codex* (o il *Recon Terminal*) per trovare la risposta corretta all'azione dell'IA, basata sulle regole di `regolamento.md`.
  * **Step 4 - Risoluzione Scontro:** Dimostrazione delle animazioni d'attacco e della vittoria.

---

## 6. Animazioni Fluide & Sound Design (8-Bit Chip-Tune)

* **Animazioni delle Carte:**
  * *Hover:* La carta si solleva leggermente, i bordi pixelati brillano e mostra un'anteprima ingrandita leggibile.
  * *Evocazione/Giocata:* La carta si materializza sul terreno tramite un fascio di luce verticale (teleport beam) con particelle pixelate che si disperdono.
  * *Attacco/Difesa:* Le carte non restano statiche; quando attaccano, proiettano un'animazione dedicata (es. un fascio laser, uno sciame di pacchetti binari, uno scudo esagonale che si frantuma) con *screen-shake* calibrato.
* **Audio & Effetti Sonori (SFX):**
  * **Colonna Sonora:** Synthwave / Darksynth con bassline arpeggiate in stile chip-tune 8-bit, che accelera leggermente quando gli HP di un giocatore scendono sotto il 25%.
  * **SFX Specifici:**
    * *Click Menu / Pescata:* Suono secco di switch meccanico / blip elettronico.
    * *Apertura Aegis Codex / Recon Terminal:* Fruscio digitale misto a suono di caricamento modem/dati.
    * *Attacco Riuscito (Breach):* Allarme bit-crushed, suono di vetro digitale che si infrange.
    * *Difesa Efficace (Blocked):* Suono metallico/energetico profondo stile campo di forza.
```

Ho strutturato il file `graphics.md` coprendo l'atmosfera vapor/tech 8-bit, la plancia di gioco stile *Master Duel*, i menu con i crediti richiesti, il tutorial e i due assistenti tattici collegati al vostro file di regolamento. Fammi sapere se desideri approfondire qualche sezione specifica o adattare lo stile a un particolare engine di sviluppo!