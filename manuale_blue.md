# Manuale del Blue Team
### BREACH — guida alla difesa della Clinica Santa Venera

Questo manuale **non tiene conto delle carte che hai in mano**. Per ogni traccia elenca le difese migliori **in assoluto**, dalla più efficace. Sta a te scegliere quale usare in base a mano, Budget e slot liberi.

**Come si legge:**
- **Forza** = forza contro un attacco che ha *solo* quella traccia. Tra parentesi la forza se l'attacco ha anche l'altra traccia che la difesa vede.
- **Ruolo**: *Blocca* (può essere difesa primaria), *Supporto* (+1 alla primaria), *Chiude* (elimina una vulnerabilità), *Bonifica* (toglie una carta dalla Catena del Red), *Mitiga* (riduce i danni).

---

## 1. Difese per traccia

### NET — traffico di rete anomalo
| # | Difesa | Ruolo | Forza | Perché |
|---|---|---|---|---|
| 1 | BR-02 Isolamento dell'host | Blocca + Bonifica | 4 (5 con END) | La più forte contro il ransomware; se blocca toglie anche una K4 |
| 2 | BP-05 Firewall e segmentazione | Blocca | 4 | Permanente: copre exploit VPN, movimento laterale, C2 |
| 3 | BD-02 IDS di rete | Blocca + rileva K1 | 3 | Ti fa vedere cosa ha trovato Nmap |
| 4 | BD-01 SIEM + SOC | Supporto | +1 | Da solo non blocca, ma porta il Firewall a 5 |
| 5 | BP-10 Gestione fornitori | Blocca + Chiude | 3 | Chiude le vulnerabilità FORNITORI prima che servano |

**Combo consigliata:** Firewall + SIEM = 5, ferma tutto tranne il ransomware.

### WEB — log del web server
| # | Difesa | Ruolo | Forza | Perché |
|---|---|---|---|---|
| 1 | BP-04 WAF | Blocca + acceca K1 | 4 | Dirb, Nikto e WPScan non trovano niente |
| 2 | BP-02 Hardening | Chiude | — | Chiude V-WEB-2: elimina la scorciatoia diretta alle cartelle |
| 3 | BP-01 Patch management | Chiude | — | Chiude V-WEB-1 e V-WEB-3 |
| 4 | BD-03 Analisi dei log web | Blocca + rileva K1 | 3 | Economica, ma a tempo |
| 5 | BD-01 SIEM + SOC | Supporto | +1 | WAF + SIEM = 5 |

### AUTH — autenticazioni anomale
| # | Difesa | Ruolo | Forza | Perché |
|---|---|---|---|---|
| 1 | BP-03 MFA | Blocca + cancella I-CRED | 5 | La difesa singola più forte del gioco su questa traccia |
| 2 | BP-11 Minimo privilegio / PAM | Blocca | 4 (5 con END) | Solo da K5 in poi, ma ferma l'escalation |
| 3 | BR-04 Rotazione delle credenziali | Bonifica + cancella I-CRED | — | Da usare subito dopo un phishing o vishing riuscito |
| 4 | BP-08 Callback all'help desk | Blocca + Chiude | 3 (4 con UMANO) | Ferma il vishing |
| 5 | BD-01 SIEM + SOC | Supporto | +1 | — |

### MAIL — email sospette
| # | Difesa | Ruolo | Forza | Perché |
|---|---|---|---|---|
| 1 | BP-06 Filtro email con sandbox | Blocca | 3 | Ferma tutto il phishing |
| 2 | BP-07 Formazione e simulazioni | Blocca | 2 (3 con UMANO) | Copre anche il vishing |
| 3 | BD-08 Canale di segnalazione interno | Supporto | +1 | Il personale formato segnala |
| 4 | BR-04 Rotazione delle credenziali | Bonifica | — | Se il phishing è passato |
| 5 | BD-09 Threat Intelligence | Previsione | — | Vedi se nel mazzo Red arriva un'ondata di phishing |

### END — attività sugli endpoint
| # | Difesa | Ruolo | Forza | Perché |
|---|---|---|---|---|
| 1 | BR-02 Isolamento dell'host | Blocca + Bonifica | 4 (5 con NET) | — |
| 2 | BD-04 EDR | Blocca | 4 | A tempo (4 round): ricordati di rinnovarlo |
| 3 | BP-11 Minimo privilegio / PAM | Blocca | 4 (5 con AUTH) | Solo K5–K7 |
| 4 | BP-09 Controllo accessi e blocco USB | Blocca + Chiude | 3 (4 con FIS) | Chiude V-FIS-2: niente Stuxnet |
| 5 | BD-01 SIEM + SOC | Supporto | +1 | — |

### FIS — eventi fisici
| # | Difesa | Ruolo | Forza | Perché |
|---|---|---|---|---|
| 1 | BP-09 Controllo accessi e blocco USB | Blocca + Chiude + cancella I-FIS | 3 (4 con END) | Copre tutto il lato fisico |
| 2 | BP-02 Hardening | Chiude | — | Chiude V-FIS-1 (blocco schermo) |
| 3 | BD-07 Vigilanza e videosorveglianza | Supporto | +1 | Economica |
| 4 | BR-03 Ricostruzione dell'incidente | Bonifica | — | Dopo un tailgating riuscito |

Esistono solo 4 difese utili contro FIS: è un punto debole voluto della clinica.

### DATI — accessi anomali alle cartelle
| # | Difesa | Ruolo | Forza | Perché |
|---|---|---|---|---|
| 1 | BD-13 Cartella civetta | Blocca | 6 | Solo contro K7, ma batte tutto tranne il ransomware |
| 2 | BD-05 DLP sull'EHR | Blocca | 5 | L'ultima linea prima delle cartelle |
| 3 | BP-12 Crittografia del database | Mitiga | — | Le esfiltrazioni valgono come letture |
| 4 | BP-13 + BR-05 Backup e Ripristino | Mitiga | — | L'unico modo di annullare il ransomware |
| 5 | BD-01 SIEM + SOC | Supporto | +1 | DLP + SIEM = 6 |

### UMANO — segnalazioni del personale
| # | Difesa | Ruolo | Forza | Perché |
|---|---|---|---|---|
| 1 | BP-08 Callback all'help desk | Blocca + Chiude | 3 (4 con AUTH) | La migliore contro il vishing |
| 2 | BP-07 Formazione e simulazioni | Blocca | 2 (3 con MAIL) | — |
| 3 | BD-08 Canale di segnalazione interno | Supporto | +1 | — |
| 4 | BR-04 Rotazione delle credenziali | Bonifica | — | — |
| 5 | BR-01 Piano di risposta agli incidenti | Combo | somma | Callback + Formazione = 5, ferma anche il deepfake |

### SOCIAL — dominio dell'informazione
| # | Difesa | Ruolo | Forza | Perché |
|---|---|---|---|---|
| 1 | BR-08 Takedown del dominio sosia | Blocca + Bonifica | 5 | Toglie K2-02: niente più phishing né falsi comunicati |
| 2 | BP-14 Prebunking ai pazienti | Blocca + Mitiga | 4 | Permanente; si prepara *prima* (caso Zelensky) |
| 3 | BD-06 Social media monitoring | Blocca | 4 | Trova i domini sosia |
| 4 | BR-09 Smentita rapida | Blocca | 4 | Contro l'account compromesso (caso AP) |
| 5 | BR-07 Comunicazione verificata | Mitiga | — | Recupera Fiducia, annulla la doppia estorsione |

---

## 2. Attacchi senza tracce

Le K1 passive (OSINT) e tutte le K2 (Weaponization) **non si possono vedere né bloccare**. Si contrastano solo togliendo al Red ciò che sta cercando:

| Il Red sta usando | Tu rispondi con |
|---|---|
| Shodan, urlscan.io, OpenVAS | BD-11 Vulnerability Assessment, poi BP-01/BP-02 sulle vulnerabilità trovate |
| Have I Been Pwned, Combolist | BD-10 HIBP aziendale, BP-03 MFA |
| theHarvester, Google Dorks, social | BP-07 Formazione (il nome noto serve a poco se il personale non abbocca) |
| Exploit pubblico (K2-04) | BP-01 Patch management: chiudi la vulnerabilità e l'exploit non si può giocare |
| Dominio sosia (K2-02) | BD-06 Social monitoring, BR-08 Takedown |

Un cubetto rosso su un'area = il Red ha visto qualcosa lì. È il momento di fare VA su quell'area.

---

## 3. Attacchi più pericolosi e come fermarli

| Attacco | P | Tracce | Combinazione minima per bloccarlo |
|---|---|---|---|
| K7-05 Ransomware | 6 | END, NET, DATI, UMANO | Isolamento (4) +1 NET + SIEM = 6 · Cartella civetta = 6 · DLP (5) + SIEM = 6 |
| K4-02 Exploit VPN | 5 | NET, AUTH | MFA = 5 · Firewall + SIEM = 5 |
| K7-02 Esfiltrazione | 5 | NET, DATI | DLP = 5 · Firewall + SIEM = 5 · Cartella civetta = 6 |
| K7-04 Alterazione | 5 | DATI | DLP = 5 · Cartella civetta = 6 |
| K3-07 Deepfake vocale | 4 | UMANO | Piano IR: Callback + Formazione = 5 |
| K7-09 Account social | 4 | SOCIAL, AUTH | MFA = 5 · Smentita / Social monitoring = 4 |

---

## 4. Dove spezzare la catena

| Fase | Strategia | Carte chiave |
|---|---|---|
| K1 | Rileva e accorcia il vantaggio del Red | IDS, Log web, WAF, VA |
| K2 | Togli il bersaglio prima che arrivi l'arma | Patch, Hardening, HIBP |
| K3 | La difesa più economica: le persone | Filtro email, Formazione, Callback, Controllo accessi |
| K4 | Un exploit fermato costa al Red 2–3 round | MFA, WAF, Firewall |
| K5–K6 | Bonifica: la catena torna indietro | Isolamento, Ricostruzione, PAM, EDR |
| K7 | Ultima linea | DLP, Cartella civetta, Backup |
| Dopo | Difendi la fiducia | Notifica al Garante, Comunicazione verificata, Prebunking |

**Regola pratica:** costruisci prima il SIEM e una difesa permanente per ogni traccia NET/AUTH/DATI, tieni in mano una Risposta (Isolamento o Ricostruzione) e una Notifica al Garante.
