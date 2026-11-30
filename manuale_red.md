# Manuale del Red Team
### BREACH v4 — guida all'attacco della Clinica Santa Venera

**Come funziona:** non hai una mano di carte. Hai l'**albero della Kill Chain**: vedi tutte le carte che hai sbloccato e compri quelle che vuoi con le Risorse. Ogni carta riuscita entra nella tua catena e sblocca quelle della fase dopo.

**La regola che devi battere:** il tuo attacco passa se il Blue **non** ha in campo una difesa della stessa categoria con forza uguale o maggiore. Le difese del Blue sono coperte: le scopri quando ti fermano.

---

## 1. Ricognizione: lo strumento migliore per ogni area

| Area | 1° (passivo, invisibile) | 2° | 3° (attivo, rumoroso) | Nota |
|---|---|---|---|---|
| WEB | urlscan.io | Google Dorks (solo per il backup esposto) | WPScan · Dirb · Nikto | Con il WAF in campo gli scanner web non trovano niente |
| RETE | Shodan | OpenVAS/Nessus | Nmap | Nmap guarda Rete e IoT insieme |
| IOT | Shodan | Nmap | OpenVAS/Nessus | — |
| PERSONE | Have I Been Pwned | theHarvester | Telefonata esplorativa | theHarvester sblocca anche le prime armi di phishing |
| FISICO | OSINT sui social | — | Sopralluogo | Il lato fisico ha poche difese |
| FORNITORI | whois + DNS | Shodan | — | whois sblocca l'accesso del fornitore |

**Regola pratica:** prima tutto il passivo (il Blue non lo vede), poi l'attivo solo dove serve. Se il Blue sorveglia quella categoria, una scansione attiva gli rivela la stessa falla che hai trovato tu.

---

## 2. Percorsi verso le cartelle

### Phishing (il più comune)
theHarvester → Documento con macro → Phishing massivo o Spear phishing → L'utente apre l'allegato → Backdoor o Living off the land → Beacon HTTPS o DNS tunneling → Esfiltrazione, Ransomware

### Falla tecnica (il più veloce)
Ricognizione sulla falla → Exploit pubblico → Exploit della VPN, del plugin WordPress, SQL injection, RDP → Escalation dei privilegi o Web shell → fase 6 → fase 7

### Scorciatoia del backup esposto
Dirb o Google Dorks trova la cartella /backup/ → Download del dump esposto (fase 7 diretta). Vale pochi punti ma costa poco.

### Ingegneria sociale
theHarvester → Pretesto e deepfake vocale → Vishing all'help desk o Deepfake del direttore → Credential stuffing o Escalation dei privilegi

---

## 3. Come scegliere l'attacco

| Situazione | Cosa fare |
|---|---|
| Il Blue ti ha fermato con una difesa | Ora la conosci: cambia **categoria**. Una difesa Rete non ferma un attacco Web |
| Non sai cosa ha schierato il Blue | Preferisci attacchi forti (4-5) o categorie che il Blue copre di rado (PC, Dati, Web) |
| Hai poche Risorse | Compra prima la Preparazione (fase 2): non si può bloccare e sblocca più strade |
| Il Blue chiude le falle | Muoviti presto: un exploit vale solo finché la patch non arriva |
| Sei in fase 6 | Punta alle azioni con più punti: Esfiltrazione, Alterazione e Ransomware valgono 2 |

---

## 4. Le azioni finali (fase 7)

| Azione | Categoria | Forza | Punti | Danno |
|---|---|---|---|---|
| Ransomware sull'EHR | PC | 6 | 2 | tutti −1 Fiducia, −3 Fatturato |
| Esfiltrazione dell'archivio | Dati | 5 | 2 | 2 pazienti −2 Fiducia, sanzione −1 |
| Alterazione delle cartelle | Dati | 5 | 2 | 1 paziente −2 Fiducia, −2 Fatturato |
| Consultazione delle cartelle | Dati | 4 | 1 | 1 paziente −1 Fiducia |
| DDoS sul portale prenotazioni | Rete | 4 | 1 | −3 Fatturato |
| Account social compromesso | Persone | 4 | 1 | tutti −1 Fiducia |
| Falso comunicato su dominio sosia | Persone | 3 | 1 | tutti −1 Fiducia |
| Doppia estorsione | Persone | 3 | 1 | i pazienti già violati −1 Fiducia |
| Download del dump esposto | Web | 3 | 1 | 1 paziente −2 Fiducia, sanzione −1 |

Un paziente con Fiducia 0 cambia ospedale e il Blue perde Fatturato. Vinci se raggiungi i punti del tuo livello oppure se il Fatturato arriva a zero.

---

## 5. Errori comuni
- **Riprovare subito un attacco fermato:** nello stesso round non puoi; dal prossimo sì, ma il Blue avrà ancora quella difesa.
- **Fare solo ricognizione:** ogni round hai al massimo 2 attacchi; le Risorse avanzate oltre 2 si perdono.
- **Dimenticare la catena:** se il Blue gioca Ricostruzione incidente perdi l'ultima fase raggiunta. Avere due strade aperte ti protegge.
