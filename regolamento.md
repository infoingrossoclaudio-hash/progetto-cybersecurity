# BREACH — Red Team vs Blue Team
### Gioco di carte sulla Cyber-Social Security in ambito sanitario — v4 (regole semplificate)

**Scenario:** Clinica Santa Venera, ospedale privato (nome e dominio `santavenera.lab` di fantasia).
**Asset:** i pazienti e le loro cartelle cliniche elettroniche (EHR).
**Red Team:** percorre la Cyber Kill Chain fino alle cartelle.
**Blue Team:** previene, rileva e risponde, e difende la fiducia dei pazienti.

La v3 è conservata in `regolamento_v3.md`. La v4 tiene tutto ciò che insegna qualcosa del corso (Kill Chain, vulnerabilità, OSINT, prevenzione/rilevamento/risposta, fiducia dei pazienti) e toglie le regole che servivano solo a far girare il gioco: indizi, ricerca mirata, eventi, scadenze GDPR, durate delle difese, poteri speciali dei Threat Agent.

---

## 1. Componenti

- **Strumenti di ricognizione** — le 15 carte di fase 1, sempre disponibili
- **Albero della Kill Chain** — le 40 carte Red delle fasi 2-7, scoperte: il Red le compra quando le sblocca
- **Mazzo Blue** — 36 carte (+6 copie) di Prevenzione, Rilevamento e Risposta
- **Mazzo Vulnerabilità** — 13 vulnerabilità + 6 "Configurazione sicura"
- **Mazzo Pazienti** — 12 carte (8 in partita)
- Tracciato Fatturato (0-25) e Punti attacco

## 2. La Superficie d'attacco

La clinica ha **6 aree**: WEB, RETE, PERSONE, FISICO, FORNITORI, IOT. In ognuna c'è una carta Vulnerabilità coperta, scelta a caso tra le sue falle e una "Configurazione sicura". All'inizio **nessuno** la conosce.

- Il Red scopre le aree con la **ricognizione**.
- Il Blue le scopre con **Vulnerability Assessment**, **Penetration Test** e **Have I Been Pwned**, oppure vedendo le scansioni attive del Red.
- Una falla **chiusa** (Patch, Hardening e alcune difese) non si può più sfruttare.

## 3. Le 6 categorie

Ogni attacco (fasi 3-7) e ogni difesa hanno **una categoria** e **una forza**.

| Categoria | Cosa comprende |
|---|---|
| **Rete** | VPN, fornitori, server, canali di comando nascosti |
| **Web** | sito istituzionale, portale referti |
| **Accessi** | password rubate o deboli, privilegi da amministratore |
| **Persone** | phishing, telefonate, intrusioni fisiche, fake news |
| **PC** | malware, chiavette USB, backdoor, ransomware |
| **Dati** | lettura, furto e alterazione delle cartelle cliniche |

## 4. La Kill Chain

| Fase | Nome | Si può bloccare? |
|---|---|---|
| 1 | Ricognizione | No. La passiva non si vede, l'attiva può essere rilevata |
| 2 | Preparazione (Weaponization) | No: avviene sul computer dell'attaccante |
| 3 | Consegna | Sì |
| 4 | Accesso (Exploitation) | Sì |
| 5 | Controllo (Installation) | Sì |
| 6 | Comando (C2) | Sì |
| 7 | Obiettivo (Actions on Objectives) | Sì |

- Gli **strumenti di ricognizione** si usano una volta per round ciascuno. Entrano nella catena e sbloccano le prime armi.
- Una carta delle fasi 2-7 si può comprare solo se **una carta già nella catena la sblocca**, e se c'è la **falla** che richiede, scoperta e ancora aperta.
- Le carte di fase 2 entrano subito nella catena. Le carte di fase 3-7 sono **attacchi**: entrano nella catena solo se passano.
- Le azioni di fase 7 si possono ripetere; le altre carte una volta sola.
- Un attacco fermato non si può riprovare nello stesso round.

### Ricognizione attiva
Se il Red usa uno strumento attivo (Nmap, Dirb, WPScan, Nikto, OpenVAS, sopralluogo, telefonata) e il Blue ha in campo una difesa di quella categoria, **il Blue vede le stesse aree** scoperte dal Red. Il **WAF** rende inutili Dirb, WPScan e Nikto.

## 5. Livelli (Threat Agent)

| Livello | Threat Agent | Risorse a round | Vince con |
|---|---|---|---|
| Facile | Script kiddie | 4 | 4 punti |
| Normale | Criminalità organizzata | 5 | 4 punti |
| Difficile | APT | 6 | 14 punti |

Tutti possono fare **al massimo 2 attacchi per round** (fasi 3-7).

## 6. Il round (= una settimana, 10 round)

**Inizio partita:** Fatturato 25, 8 pazienti, nessuna difesa in campo.

1. **Rifornimento** — Red riceve le Risorse del livello, Blue 5 Budget. Si conservano al massimo 2 dal round prima. Il Blue rimette nel mazzo le carte non giocate e **pesca 5 carte nuove**.
2. **Turno Blue** — schiera difese in campo (massimo 5; una nuova può sostituirne una) e gioca carte istantanee.
3. **Turno Red** — usa gli strumenti di ricognizione e compra carte dall'albero della Kill Chain.

## 7. La regola della difesa

> **Un attacco viene fermato se il Blue ha in campo una difesa della stessa categoria con forza uguale o maggiore.**

```
Difesa = forza della difesa migliore della stessa categoria
       + 1 per ogni supporto (SIEM: tutte le categorie; Vigilanza e Canale di segnalazione: Persone)
       + 2 se nel round è attivo il Piano di risposta agli incidenti
```
- I supporti contano solo se c'è almeno una difesa (o una Risposta) di quella categoria.
- **Risposta:** se l'attacco sta per passare e il Blue ha in mano una carta Risposta della stessa categoria che basterebbe a fermarlo, il gioco gli chiede se usarla. Se la usa la paga, e la sua forza si somma.
- In caso di **pareggio vince la difesa**.
- Attacco fermato: la difesa che lo ha fermato si scopre. Attacco riuscito: entra nella catena del Red.

| Attacco | Difesa | Esito |
|---|---|---|
| Exploit della VPN, Rete 5 | Firewall e segmentazione, Rete 4 + SIEM | 5 contro 5: **fermato** |
| Exploit della VPN, Rete 5 | MFA, Accessi 5 | categoria diversa: **passa** |
| Credential stuffing, Accessi 2 | MFA, Accessi 5 | **fermato** |
| Ransomware, PC 6 | EDR, PC 4 + SIEM | 5 contro 6: **passa** |
| Ransomware, PC 6 | EDR 4 + SIEM + Risposta Isolamento dell'host (+4) | 9 contro 6: **fermato** |

## 8. Pazienti, Fiducia e danni

La Fiducia è la parte *Cyber-Social* del gioco: un attacco informatico produce informazioni che cambiano la percezione dei pazienti e li portano a cambiare ospedale.

| Azione finale | Punti | Danno |
|---|---|---|
| Consultazione delle cartelle | 1 | 1 paziente −1 Fiducia |
| Esfiltrazione dell'archivio | 2 | 2 pazienti −2 Fiducia, −1 Fatturato (sanzione) |
| Download del dump esposto | 1 | 1 paziente −2 Fiducia, −1 Fatturato (sanzione) |
| Alterazione delle cartelle | 2 | 1 paziente −2 Fiducia, −2 Fatturato |
| Ransomware | 2 | tutti −1 Fiducia, −3 Fatturato (−1 con Backup offline) |
| DDoS | 1 | −3 Fatturato |
| Doppia estorsione | 1 | i pazienti già violati −1 Fiducia |
| Falso comunicato, Account social | 1 | tutti −1 Fiducia (0 con Prebunking) |

- I pazienti colpiti sono **i più esposti**: chi ha meno Fiducia, a parità chi vale di più.
- Con la **Crittografia del database** i furti fanno −1 Fiducia invece di −2.
- **Fiducia 0:** il paziente cambia ospedale e il Blue perde Fatturato pari al suo Valore.
- **GDPR:** la sanzione di un furto si annulla giocando *Notifica al Garante* (+1 Fatturato).

## 9. Condizioni di vittoria

- **Red:** raggiunge i punti del suo livello, oppure porta il Fatturato a 0.
- **Blue:** arriva alla fine del round 10.

## 10. Bilanciamento

Simulazione IA contro IA (1500 partite per livello, `tests/balance.test.ts`):

| Livello | Vittorie Red |
|---|---|
| Facile (Script kiddie) | ~31% |
| Normale (Criminalità organizzata) | ~45% |
| Difficile (APT) | ~58% |

Il Blue è leggermente favorito al livello Normale: è voluto, perché un giocatore umano attacca meglio dell'IA.

---

## 11. Carte Red

### Fase 1 — Ricognizione
| Carta | Costo | Tipo | Esplora | Sblocca |
|---|---|---|---|---|
| Google Dorks | 1 | passiva | WEB (solo backup esposto) | Documento con macro, Phishing massivo |
| theHarvester | 1 | passiva | — | Documento con macro, Pretesto e deepfake vocale, Phishing massivo |
| OSINT sui social | 1 | passiva | — | Chiavetta USB armata, Pretesto e deepfake vocale |
| Shodan | 1 | passiva | RETE o IOT | Exploit pubblico |
| Have I Been Pwned | 1 | passiva | PERSONE | Combolist dal dark web |
| urlscan.io | 1 | passiva | WEB | Exploit pubblico |
| IBM X-Force Exchange | 1 | passiva | — | +1 al prossimo exploit |
| whois + DNS | 1 | passiva | FORNITORI | Accesso remoto del fornitore |
| Nmap | 1 | attiva | RETE, IOT | Exploit pubblico |
| Dirb | 1 | attiva | WEB | Download del dump esposto, Exploit pubblico |
| WPScan | 1 | attiva | WEB | Exploit pubblico, Exploit del plugin WordPress |
| Nikto | 1 | attiva | WEB | Exploit pubblico, SQL injection sul portale |
| OpenVAS / Nessus | 2 | attiva | area a scelta, area a scelta | Exploit pubblico |
| Sopralluogo finto paziente | 1 | attiva | FISICO | Chiavetta USB armata, Tailgating in corsia |
| Telefonata esplorativa | 1 | attiva | PERSONE | Pretesto e deepfake vocale |

### Fase 2 — Preparazione
| Carta | Costo | Serve | Sblocca |
|---|---|---|---|
| Documento con macro | 1 | — | Phishing massivo, Spear phishing al primario, Referto infetto sul portale |
| Sito clone di phishing | 2 | — | Phishing massivo, Spear phishing al primario, Falso comunicato su dominio sosia |
| Chiavetta USB armata | 1 | — | USB in sala d'attesa |
| Exploit pubblico | 1 | una falla grave scoperta | Exploit della VPN, Exploit del plugin WordPress, SQL injection sul portale, Credenziali di default, RDP con password debole |
| Combolist dal dark web | 2 | PERS-1 | Credential stuffing, Account social compromesso |
| Pretesto e deepfake vocale | 2 | — | Vishing all'help desk, Deepfake vocale del direttore |

### Fase 3 — Consegna
| Carta | Categoria | Forza | Costo | Serve la falla | Sblocca |
|---|---|---|---|---|---|
| Phishing massivo | Persone | 2 | 2 | — | L'utente apre l'allegato |
| Spear phishing al primario | Persone | 3 | 3 | — | L'utente apre l'allegato |
| Referto infetto sul portale | Web | 3 | 3 | — | L'utente apre l'allegato |
| USB in sala d'attesa | Persone | 2 | 2 | — | Esecuzione automatica da USB |
| Vishing all'help desk | Persone | 3 | 2 | — | Credential stuffing |
| Tailgating in corsia | Persone | 3 | 3 | — | PC di reparto sbloccato, Esecuzione automatica da USB |
| Deepfake vocale del direttore | Persone | 4 | 3 | — | Escalation dei privilegi |

### Fase 4 — Accesso
| Carta | Categoria | Forza | Costo | Serve la falla | Sblocca |
|---|---|---|---|---|---|
| L'utente apre l'allegato | PC | 3 | 3 | — | Backdoor persistente, Living off the land, MFA Fatigue & Impersonificazione interna |
| Exploit della VPN | Rete | 5 | 3 | RETE-1 | Backdoor persistente, Escalation dei privilegi, Movimento laterale, Abuso di token OAuth / Session Hijacking |
| Exploit del plugin WordPress | Web | 4 | 3 | WEB-1 | Web shell, Abuso di token OAuth / Session Hijacking |
| SQL injection sul portale | Web | 4 | 3 | WEB-3 | Web shell, Consultazione delle cartelle, Staging e Shadow Copy locale |
| Credential stuffing | Accessi | 2 | 2 | — | Escalation dei privilegi, Movimento laterale, Abuso di token OAuth / Session Hijacking |
| Credenziali di default | Accessi | 4 | 3 | IOT-1 o IOT-2 | Movimento laterale, Botnet IoT (stile Mirai), MFA Fatigue & Impersonificazione interna |
| RDP con password debole | Accessi | 4 | 3 | RETE-2 | Escalation dei privilegi, Movimento laterale |
| Accesso remoto del fornitore | Rete | 4 | 2 | FORN-1 o FORN-2 | Movimento laterale, Living off the land, Staging e Shadow Copy locale |
| PC di reparto sbloccato | Persone | 2 | 2 | FIS-1 | Backdoor persistente, Consultazione delle cartelle, Staging e Shadow Copy locale |
| Esecuzione automatica da USB | PC | 3 | 3 | FIS-2 | Backdoor persistente, MFA Fatigue & Impersonificazione interna |

### Fase 5 — Controllo
| Carta | Categoria | Forza | Costo | Serve la falla | Sblocca |
|---|---|---|---|---|---|
| Web shell | Web | 3 | 2 | — | Beacon HTTPS, Consultazione delle cartelle, Canale C2 su Cloud / Webhook API |
| Backdoor persistente | PC | 3 | 3 | — | Beacon HTTPS, DNS tunneling, C2 via Bot di Messaggistica (Telegram / API) |
| Escalation dei privilegi | Accessi | 4 | 4 | — | Beacon HTTPS, DNS tunneling, Alterazione delle cartelle, Ransomware sull'EHR |
| Movimento laterale | Rete | 3 | 2 | — | Escalation dei privilegi, Beacon HTTPS |
| Living off the land | PC | 4 | 3 | — | Escalation dei privilegi, DNS tunneling, C2 via Bot di Messaggistica (Telegram / API) |
| Abuso di token OAuth / Session Hijacking | Accessi | 3 | 2 | — | Canale C2 su Cloud / Webhook API, Consultazione delle cartelle |
| Staging e Shadow Copy locale | Dati | 4 | 3 | — | Canale C2 su Cloud / Webhook API, Esfiltrazione dell'archivio, Download del dump esposto |
| MFA Fatigue & Impersonificazione interna | Persone | 3 | 3 | — | C2 via Bot di Messaggistica (Telegram / API), Alterazione delle cartelle |

### Fase 6 — Comando
| Carta | Categoria | Forza | Costo | Serve la falla | Sblocca |
|---|---|---|---|---|---|
| Beacon HTTPS | Rete | 3 | 3 | — | Consultazione delle cartelle, Esfiltrazione dell'archivio, Ransomware sull'EHR |
| DNS tunneling | Rete | 4 | 3 | — | Esfiltrazione dell'archivio, Alterazione delle cartelle |
| Botnet IoT (stile Mirai) | Rete | 3 | 3 | — | DDoS sul portale prenotazioni |
| Canale C2 su Cloud / Webhook API | Web | 4 | 3 | — | Consultazione delle cartelle, Esfiltrazione dell'archivio, Download del dump esposto |
| C2 via Bot di Messaggistica (Telegram / API) | Dati | 3 | 3 | — | Alterazione delle cartelle, Ransomware sull'EHR |

### Fase 7 — Obiettivo
| Carta | Categoria | Forza | Costo | Serve la falla | Sblocca |
|---|---|---|---|---|---|
| Consultazione delle cartelle | Dati | 4 | 3 | — | — |
| Esfiltrazione dell'archivio | Dati | 5 | 3 | — | Doppia estorsione |
| Download del dump esposto | Web | 3 | 3 | WEB-2 | — |
| Alterazione delle cartelle | Dati | 5 | 4 | — | — |
| Ransomware sull'EHR | PC | 6 | 3 | — | Doppia estorsione |
| DDoS sul portale prenotazioni | Rete | 4 | 3 | — | — |
| Doppia estorsione | Persone | 3 | 3 | — | — |
| Falso comunicato su dominio sosia | Persone | 3 | 3 | — | — |
| Account social compromesso | Persone | 4 | 3 | — | — |

---

## 12. Carte Blue

| Carta | Famiglia | Tipo | Categoria | Forza | Costo | Effetto |
|---|---|---|---|---|---|---|
| Patch management | Prevenzione | Subito | — | — | 2 | Chiude una falla software che conosci (VPN, plugin WordPress, portale referti). |
| Hardening | Prevenzione | Subito | — | — | 2 | Chiude una falla di configurazione che conosci (backup esposto, RDP, PC sbloccato, password di fabbrica). |
| MFA su VPN, EHR e social | Prevenzione | In campo | Accessi | 5 | 5 | Difesa Accessi 5. |
| WAF | Prevenzione | In campo | Web | 4 | 4 | Difesa Web 4. Blocca anche le scansioni web del Red (Dirb, WPScan, Nikto). |
| Firewall e segmentazione | Prevenzione | In campo | Rete | 4 | 4 | Difesa Rete 4. |
| Filtro email con sandbox | Prevenzione | In campo | Persone | 3 | 3 | Difesa Persone 3 (email). |
| Formazione e simulazioni di phishing | Prevenzione | In campo | Persone | 2 | 3 | Difesa Persone 2 (personale formato). |
| Procedura di callback all'help desk | Prevenzione | In campo | Accessi | 3 | 4 | Difesa Accessi 3. Chiude la falla dell'help desk. |
| Controllo accessi e blocco USB | Prevenzione | In campo | PC | 3 | 4 | Difesa PC 3. Chiude la falla delle porte USB. |
| Gestione fornitori | Prevenzione | In campo | Rete | 3 | 4 | Difesa Rete 3. Chiude le falle dei fornitori. |
| Minimo privilegio / PAM | Prevenzione | In campo | Accessi | 4 | 4 | Difesa Accessi 4. |
| Crittografia del database | Prevenzione | In campo (effetto) | — | — | 3 | I furti di cartelle fanno perdere 1 Fiducia invece di 2. |
| Backup offline immutabili | Prevenzione | In campo (effetto) | — | — | 3 | Il ransomware fa perdere solo 1 Fatturato invece di 3. Permette il Ripristino da backup. |
| Prebunking ai pazienti | Prevenzione | In campo | Persone | 4 | 4 | Difesa Persone 4. Le azioni Social non tolgono Fiducia. |
| SIEM + SOC | Rilevamento | In campo (supporto) | Tutte | +1 | 5 | +1 a tutte le tue difese. |
| IDS di rete (Snort/Suricata) | Rilevamento | In campo | Rete | 3 | 4 | Difesa Rete 3. Se il Red usa Nmap o OpenVAS, vedi anche tu le aree che ha scoperto. |
| Analisi dei log web | Rilevamento | In campo | Web | 3 | 3 | Difesa Web 3. Se il Red usa scanner web, vedi anche tu le aree che ha scoperto. |
| EDR | Rilevamento | In campo | PC | 4 | 4 | Difesa PC 4. |
| DLP sull'EHR | Rilevamento | In campo | Dati | 5 | 4 | Difesa Dati 5. |
| Social media monitoring | Rilevamento | In campo | Persone | 4 | 4 | Difesa Persone 4 (social e domini sosia). |
| Vigilanza e videosorveglianza | Rilevamento | In campo (supporto) | Persone | +1 | 2 | +1 alle difese Persone. |
| Canale di segnalazione interno | Rilevamento | In campo (supporto) | Persone | +1 | 2 | +1 alle difese Persone. |
| Threat Intelligence | Rilevamento | Subito | — | — | 2 | Per questo round vedi le carte che il Red può comprare. |
| Have I Been Pwned | Rilevamento | Subito | — | — | 1 | Controlla l'area Persone e chiude le password rubate, se ci sono. |
| Vulnerability Assessment | Rilevamento | Subito | — | — | 2 | Scopri 2 aree della clinica. |
| Penetration Test commissionato | Rilevamento | Subito | — | — | 3 | Scopri 3 aree della clinica e vedi le carte che il Red può comprare. |
| Cartella civetta (honeypot) | Rilevamento | Risposta | Dati | 5 | 3 | Risposta Dati 5: si aggiunge alla difesa quando arriva un attacco ai dati. |
| Piano di risposta agli incidenti | Risposta | Subito | — | — | 2 | Per questo round tutte le tue difese hanno +2. |
| Isolamento dell'host | Risposta | Risposta | PC | 4 | 3 | Risposta PC 4: si aggiunge alla difesa quando arriva un attacco ai PC. |
| Ricostruzione incidente | Risposta | Subito | — | — | 2 | Elimina l'ultima carta di fase 3-6 dalla catena del Red. |
| Rotazione delle credenziali | Risposta | Subito | — | — | 2 | Elimina l'ultima carta Accessi dalla catena del Red. |
| Ripristino da backup | Risposta | Subito | — | — | 2 | Dopo un ransomware, recuperi 3 Fatturato. Serve il Backup offline schierato. |
| Notifica al Garante (GDPR) | Risposta | Subito | — | — | 1 | Annulla la sanzione dell'ultimo furto di dati: +1 Fatturato. |
| Comunicazione verificata | Risposta | Subito | — | — | 2 | +1 Fiducia a 2 pazienti. |
| Takedown del dominio sosia | Risposta | Risposta | Persone | 5 | 3 | Risposta Persone 5: si aggiunge alla difesa contro le azioni Social. |
| Smentita rapida dal canale ufficiale | Risposta | Risposta | Persone | 4 | 2 | Risposta Persone 4: si aggiunge alla difesa contro le azioni Social. |

---

## 13. Carte Paziente

| Persona | Caratteristiche | Valore | Fiducia | Reazione |
|---|---|---|---|---|
| Maria Lombardi, 67 | Cardiopatica cronica, in cura da 15 anni | 1 | 3 | "Mi fidavo di voi da una vita." |
| Luca Ferri, 34 | Sportivo, ricostruzione del crociato | 1 | 1 | Arrabbiato, lo scrive su Google |
| Giulia Conti, 29 | Gravidanza a rischio | 2 | 2 | Ha paura per la bambina |
| Antonio Russo, 52 | Oncologia, chemioterapia in corso | 3 | 2 | Teme che lo sappia il datore di lavoro |
| Sara De Luca, 41 | Percorso psichiatrico | 3 | 1 | Vergogna, si sente esposta |
| Marco Bellini, 58 | Consigliere regionale, paziente VIP | 3 | 1 | Minaccia azioni legali |
| Elena Marino, 8 | Pediatria, cartella gestita dai genitori | 2 | 2 | I genitori sono furiosi |
| Giovanni Esposito, 75 | Dialisi tre volte a settimana | 2 | 3 | Spaventato ma dipende dalla clinica |
| Francesca Greco, 38 | Sieropositiva, in terapia | 3 | 1 | Terrore che si sappia in giro |
| Roberto Gallo, 58 | Diabete di tipo 2 | 1 | 2 | Infastidito più che preoccupato |
| Chiara Romano, 25 | Chirurgia estetica | 2 | 1 | Teme ricatti e foto diffuse |
| Paolo Ricci, 45 | Tecnico di radiologia, anche paziente | 1 | 2 | Si sente tradito due volte |

---

## 14. Varianti (per chi conosce già il gioco)

Dalla v3 restano come varianti da tavolo, non ancora nel gioco digitale:
- **Insider:** parte con una carta di fase 4 già nella catena, ma ogni attacco è anche Accessi.
- **Hacktivista:** vince se 3 pazienti cambiano ospedale.
- **Mazzo Eventi** (un evento per round dal round 2) e **modalità Grey / White box** del Penetration Test.

---

## 15. Mappa MITRE ATT&CK

Ogni carta Red corrisponde a una o più tecniche del framework MITRE ATT&CK (Enterprise), il catalogo mondiale delle tecniche usate dagli attaccanti reali. Ogni carta Blue corrisponde, quando esiste, a una mitigazione ATT&CK. Nel gioco la mappa si vede nella scheda **MITRE ATT&CK** e nel report PDF di fine partita. Riferimento: https://attack.mitre.org

### Carte Red → tecniche
| Carta | Tattica | Tecnica |
|---|---|---|
| Google Dorks | Reconnaissance | T1593.002 Search Open Websites/Domains: Search Engines |
| theHarvester | Reconnaissance | T1589.002 Gather Victim Identity Information: Email Addresses |
| OSINT sui social | Reconnaissance | T1593.001 Search Open Websites/Domains: Social Media |
| Shodan | Reconnaissance | T1596.005 Search Open Technical Databases: Scan Databases |
| Have I Been Pwned | Reconnaissance | T1589.001 Gather Victim Identity Information: Credentials |
| urlscan.io | Reconnaissance | T1596.005 Search Open Technical Databases: Scan Databases |
| IBM X-Force Exchange | Resource Development | T1588.006 Obtain Capabilities: Vulnerabilities |
| whois + DNS | Reconnaissance | T1596.001 Search Open Technical Databases: DNS/Passive DNS; T1596.002 Search Open Technical Databases: WHOIS |
| Nmap | Reconnaissance | T1595.001 Active Scanning: Scanning IP Blocks |
| Dirb | Reconnaissance | T1595.003 Active Scanning: Wordlist Scanning |
| WPScan | Reconnaissance | T1595.002 Active Scanning: Vulnerability Scanning |
| Nikto | Reconnaissance | T1595.002 Active Scanning: Vulnerability Scanning |
| OpenVAS / Nessus | Reconnaissance | T1595.002 Active Scanning: Vulnerability Scanning |
| Sopralluogo finto paziente | Reconnaissance | T1591.001 Gather Victim Org Information: Determine Physical Locations (Il sopralluogo fisico in sé non è una tecnica ATT&CK: ATT&CK descrive le informazioni raccolte.) |
| Telefonata esplorativa | Reconnaissance | T1598.004 Phishing for Information: Spearphishing Voice |
| Documento con macro | Resource Development | T1587.001 Develop Capabilities: Malware |
| Sito clone di phishing | Resource Development | T1583.001 Acquire Infrastructure: Domains; T1608.005 Stage Capabilities: Link Target |
| Chiavetta USB armata | Resource Development | T1587.001 Develop Capabilities: Malware |
| Exploit pubblico | Resource Development | T1588.005 Obtain Capabilities: Exploits |
| Combolist dal dark web | Reconnaissance | T1597.002 Search Closed Sources: Purchase Technical Data |
| Pretesto e deepfake vocale | Resource Development | T1588.007 Obtain Capabilities: Artificial Intelligence |
| Phishing massivo | Initial Access | T1566.002 Phishing: Spearphishing Link |
| Spear phishing al primario | Initial Access | T1566.001 Phishing: Spearphishing Attachment |
| Referto infetto sul portale | Execution | T1204.002 User Execution: Malicious File |
| USB in sala d'attesa | Initial Access | T1091 Replication Through Removable Media |
| Vishing all'help desk | Initial Access | T1566.004 Phishing: Spearphishing Voice |
| Tailgating in corsia | — | non coperta: Il tailgating (entrare dietro a qualcuno con il badge) è un attacco fisico: ATT&CK non lo copre, perché descrive solo tecniche informatiche. |
| Deepfake vocale del direttore | Initial Access | T1566.004 Phishing: Spearphishing Voice |
| L'utente apre l'allegato | Execution | T1204.002 User Execution: Malicious File |
| Exploit della VPN | Initial Access | T1190 Exploit Public-Facing Application |
| Exploit del plugin WordPress | Initial Access | T1190 Exploit Public-Facing Application |
| SQL injection sul portale | Initial Access | T1190 Exploit Public-Facing Application |
| Credential stuffing | Credential Access | T1110.004 Brute Force: Credential Stuffing |
| Credenziali di default | Initial Access | T1078.001 Valid Accounts: Default Accounts |
| RDP con password debole | Credential Access, Initial Access | T1110.001 Brute Force: Password Guessing; T1133 External Remote Services |
| Accesso remoto del fornitore | Initial Access | T1199 Trusted Relationship |
| PC di reparto sbloccato | Initial Access | T1078 Valid Accounts (L'accesso al PC incustodito è fisico; ATT&CK descrive l'uso della sessione valida rimasta aperta.) |
| Esecuzione automatica da USB | Initial Access | T1091 Replication Through Removable Media |
| Web shell | Persistence | T1505.003 Server Software Component: Web Shell |
| Backdoor persistente | Persistence | T1053.005 Scheduled Task/Job: Scheduled Task |
| Escalation dei privilegi | Privilege Escalation | T1548.003 Abuse Elevation Control Mechanism: Sudo and Sudo Caching |
| Movimento laterale | Lateral Movement | T1550.002 Use Alternate Authentication Material: Pass the Hash |
| Living off the land | Execution | T1047 Windows Management Instrumentation; T1059.001 Command and Scripting Interpreter: PowerShell |
| Abuso di token OAuth / Session Hijacking | Lateral Movement | T1550.004 Use Alternate Authentication Material: Web Session Cookie |
| Staging e Shadow Copy locale | Collection | T1074.001 Data Staged: Local Data Staging |
| MFA Fatigue & Impersonificazione interna | Credential Access | T1621 Multi-Factor Authentication Request Generation |
| Beacon HTTPS | Command and Control | T1071.001 Application Layer Protocol: Web Protocols |
| DNS tunneling | Command and Control | T1071.004 Application Layer Protocol: DNS; T1572 Protocol Tunneling |
| Botnet IoT (stile Mirai) | Resource Development | T1584.005 Compromise Infrastructure: Botnet |
| Canale C2 su Cloud / Webhook API | Command and Control | T1102.002 Web Service: Bidirectional Communication |
| C2 via Bot di Messaggistica (Telegram / API) | Command and Control, Exfiltration | T1102 Web Service; T1041 Exfiltration Over C2 Channel |
| Consultazione delle cartelle | Collection | T1213 Data from Information Repositories |
| Esfiltrazione dell'archivio | Exfiltration | T1048 Exfiltration Over Alternative Protocol |
| Download del dump esposto | Collection | T1213 Data from Information Repositories |
| Alterazione delle cartelle | Impact | T1565.001 Data Manipulation: Stored Data Manipulation |
| Ransomware sull'EHR | Impact | T1486 Data Encrypted for Impact; T1490 Inhibit System Recovery |
| DDoS sul portale prenotazioni | Impact | T1499.001 Endpoint Denial of Service: OS Exhaustion Flood |
| Doppia estorsione | Impact | T1657 Financial Theft |
| Falso comunicato su dominio sosia | Resource Development | T1583.001 Acquire Infrastructure: Domains (La disinformazione non è in ATT&CK: la descrive il framework DISARM. ATT&CK copre solo il dominio sosia usato per pubblicarla.) |
| Account social compromesso | Resource Development | T1586.001 Compromise Accounts: Social Media Accounts (L'effetto sulla reputazione (falso scandalo) è disinformazione: la descrive il framework DISARM, non ATT&CK.) |

### Carte Blue → mitigazioni
| Carta | Mitigazione ATT&CK |
|---|---|
| Patch management | M1051 Update Software |
| Hardening | M1042 Disable or Remove Feature or Program; M1027 Password Policies |
| MFA su VPN, EHR e social | M1032 Multi-factor Authentication |
| WAF | M1050 Exploit Protection (Un WAF è l'esempio tipico di Exploit Protection per le applicazioni web.) |
| Firewall e segmentazione | M1030 Network Segmentation; M1037 Filter Network Traffic |
| Filtro email con sandbox | M1049 Antivirus/Antimalware; M1054 Software Configuration |
| Formazione e simulazioni di phishing | M1017 User Training |
| Procedura di callback all'help desk | M1017 User Training; M1018 User Account Management |
| Controllo accessi e blocco USB | M1034 Limit Hardware Installation; M1042 Disable or Remove Feature or Program |
| Gestione fornitori | M1032 Multi-factor Authentication; M1030 Network Segmentation |
| Minimo privilegio / PAM | M1026 Privileged Account Management |
| Crittografia del database | M1041 Encrypt Sensitive Information |
| Backup offline immutabili | M1053 Data Backup |
| Prebunking ai pazienti | — Il prebunking contro la disinformazione non è in ATT&CK: è una contromisura del framework DISARM. |
| SIEM + SOC | — Il SIEM è rilevamento, non mitigazione: in ATT&CK corrisponde alle "Detection" e alle fonti dati di ogni tecnica. |
| IDS di rete (Snort/Suricata) | M1031 Network Intrusion Prevention |
| Analisi dei log web | — Rilevamento: in ATT&CK è la fonte dati "Application Log" delle tecniche web. |
| EDR | M1040 Behavior Prevention on Endpoint |
| DLP sull'EHR | M1057 Data Loss Prevention |
| Social media monitoring | M1056 Pre-compromise |
| Vigilanza e videosorveglianza | — Sicurezza fisica: ATT&CK non la copre. |
| Canale di segnalazione interno | M1017 User Training |
| Threat Intelligence | M1019 Threat Intelligence Program |
| Have I Been Pwned | M1027 Password Policies |
| Vulnerability Assessment | M1016 Vulnerability Scanning |
| Penetration Test commissionato | M1016 Vulnerability Scanning |
| Cartella civetta (honeypot) | — Le esche (honeypot, record civetta) sono descritte da MITRE Engage e D3FEND, non dalle mitigazioni ATT&CK. |
| Piano di risposta agli incidenti | — Il piano di risposta agli incidenti fa parte della gestione degli incidenti (NIST SP 800-61), non di ATT&CK. |
| Isolamento dell'host | M1037 Filter Network Traffic (L'isolamento dell'host è una risposta: in D3FEND è "Network Isolation".) |
| Ricostruzione incidente | — Threat hunting e ricostruzione: in ATT&CK si usano le "Detection" delle tecniche per cercarle. |
| Rotazione delle credenziali | M1027 Password Policies; M1026 Privileged Account Management |
| Ripristino da backup | M1053 Data Backup |
| Notifica al Garante (GDPR) | — Obbligo di legge (GDPR art. 33): fuori dal perimetro di ATT&CK. |
| Comunicazione verificata | — Comunicazione di crisi: fuori dal perimetro di ATT&CK. |
| Takedown del dominio sosia | M1056 Pre-compromise |
| Smentita rapida dal canale ufficiale | — Risposta alla disinformazione: framework DISARM. |

## 16. Ogni partita è diversa

Oltre alle falle nascoste nelle aree, a ogni partita cambiano:

- **Situazione di partenza.** Il Red conosce già una falla vera (arriva da un forum, dal dark web, da un ex dipendente…). Il Blue conosce un'altra area grazie all'audit dell'anno precedente. Il Blue non sa quale falla conosce il Red.
- **Profilo della clinica.** Due punti forti e un punto debole, in ambiti diversi. Un punto forte toglie forza agli attacchi che tocca (es. *Personale formato contro il phishing*: phishing −2), un punto debole ne aggiunge (es. *PC di reparto con sistema obsoleto*: attacchi PC +1). Un attacco con forza 0 va a vuoto anche senza difese.
- Il Blue conosce il profilo della sua clinica. Il Red lo scopre con la ricognizione giusta oppure quando un attacco ne viene influenzato.

Elenco completo delle caratteristiche e di cosa le rivela: [docs/profilo-clinica.md](docs/profilo-clinica.md).

