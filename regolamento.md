# BREACH — Red Team vs Blue Team
### Gioco di carte sulla Cyber-Social Security in ambito sanitario — v3 (bilanciata con simulazione)

**Scenario:** Clinica Santa Venera, ospedale privato (nome e dominio `santavenera.lab` di fantasia).
**Asset:** i pazienti e le loro cartelle cliniche elettroniche (EHR).
**Red Team:** percorre la Cyber Kill Chain fino alle cartelle.
**Blue Team:** previene, rileva e risponde (Support Unit, SOC, CSIRT) e difende la fiducia dei pazienti.

La v1 è conservata in `regolamento_v1.md`. Questa versione riallinea il gioco ai contenuti del corso: Kill Chain Lockheed Martin in 7 fasi, Threat Agent, Vulnerability Assessment, strumenti di Kali e OSINT, triade CIA, Cyber-Social Security.

---

## 0. Dal corso al gioco

| Concetto del corso | Elemento di gioco |
|---|---|
| **Asset** (es. cartelle cliniche) | Carte Paziente, Archivio EHR |
| **Threat Agent** (script kiddie, criminalità organizzata, hacktivisti, terroristi, errori accidentali) | Carta **Threat Agent** scelta dal Red + mazzo **Eventi** per gli errori accidentali |
| **Vulnerabilità** (configurazione errata, porta aperta, cattivo backup, cattiva codifica) | Carte **Vulnerabilità** coperte nella *Superficie d'attacco* |
| **CVE / CVSS** | Gravità della vulnerabilità (Media, Alta, Critica), già inclusa nel punteggio dell'exploit |
| **Exploit** locale / remoto | Fase 4: l'exploit remoto non richiede una consegna (Delivery) |
| **Attacco passivo / attivo** | Ricognizione passiva (OSINT, nessuna traccia) / attiva (nmap, dirb, wpscan: lascia tracce) |
| **Rischio = Probabilità × Impatto** | Punteggio dell'attacco = Probabilità + Impatto |
| **Mitigazione / Controllo** | Difese di Prevenzione (controllo) e di Risposta (mitigazione) |
| **Cyber Kill Chain** (7 fasi) | Le 7 fasi del mazzo Red e la *Catena* |
| **Prevention / Detection / Response** | I tre tipi di carta Blue: Support Unit, SOC, CSIRT |
| **Vulnerability Assessment** e **Penetration Test** black/grey/white box | Carte Blue VA/PT + modalità di partita Black, Grey e White box |
| **Triade CIA** | Le azioni finali sono divise in Riservatezza, Integrità, Disponibilità |
| **Cyber-Social Security**: domini Cyber, Information, Cognitive, Physical; la fiducia come infrastruttura critica | Fiducia dei pazienti, traccia SOCIAL, azioni cognitive (dominio sosia, account compromesso), prebunking |

---

## 1. Componenti

- **Cassetta degli attrezzi Red** — le 15 carte K1, scoperte e sempre disponibili
- **Mazzi Red per fase** — 6 mazzi separati (K2, K3, K4, K5, K6, K7)
- **5 carte Threat Agent**
- **Mazzo Blue** — Prevenzione, Rilevamento, Risposta
- **Mazzo Vulnerabilità** — 13 vulnerabilità + 6 "Configurazione sicura"
- **Mazzo Pazienti** — 12 carte (8 in partita)
- **Mazzo Eventi** — 8 carte (una per round dal round 2)
- Segnalini Indizio, Fiducia, Durata, cubetti rossi "vulnerabilità scoperta"
- Tracciati Fatturato (0–25) e Cartelle violate (0–12)

---

## 2. La Superficie d'attacco

La Clinica ha **6 aree**. In ognuna c'è **una carta Vulnerabilità coperta**, che **nessuno dei due giocatori conosce** all'inizio. È il punto centrale del corso: firewall e antivirus non risolvono le vulnerabilità dei prodotti, bisogna prima scoprirle.

| Area | Cosa rappresenta |
|---|---|
| WEB | sito istituzionale WordPress, portale referti online |
| RETE | perimetro, VPN, servizi esposti |
| PERSONE | personale sanitario e amministrativo, help desk |
| FISICO | reparti, sala d'attesa, postazioni |
| FORNITORI | manutentori, laboratori esterni |
| IOT | dispositivi medici, PACS, telecamere |

**Setup:** per ogni area si mescolano le sue vulnerabilità con la sua "Configurazione sicura" e se ne mette una a caso, coperta.

- Il **Red** scopre le vulnerabilità con la Ricognizione. Le guarda di nascosto e ci mette sopra un cubetto rosso: il Blue sa *dove* il Red ha guardato, non *cosa* ha trovato.
- Il **Blue** le scopre con Vulnerability Assessment o Penetration Test, e le chiude con le carte di Prevenzione (patch, hardening).
- Una vulnerabilità **chiusa** si gira scoperta e barrata: gli exploit che la richiedono non si possono più giocare.

### Mazzo Vulnerabilità

| ID | Area | Vulnerabilità | Gravità | Si scopre con | Sblocca | Si chiude con |
|---|---|---|---|---|---|---|
| V-WEB-1 | WEB | WordPress con plugin obsoleto e vulnerabile | Alta | WPScan, urlscan.io, Nikto, OpenVAS | K4-03 | Patch management |
| V-WEB-2 | WEB | Directory `/backup/` esposta con un vecchio dump del database | Critica | Dirb, Google Dorks, Nikto | K7-03 (scorciatoia) | Hardening |
| V-WEB-3 | WEB | Portale referti vulnerabile a SQL injection (cattiva codifica) | Alta | Nikto, OpenVAS | K4-04 | Patch management |
| V-RETE-1 | RETE | VPN con CVE critica non aggiornata | Critica | Nmap `-sV`, Shodan | K2-04 → K4-02 | Patch management |
| V-RETE-2 | RETE | RDP esposto su Internet, password debole | Alta | Nmap, Shodan | K4-07 | Hardening, MFA |
| V-PERS-1 | PERSONE | Email del personale in data breach, password riutilizzate | Alta | Have I Been Pwned | K2-05 | HIBP aziendale, Rotazione credenziali |
| V-PERS-2 | PERSONE | L'help desk resetta le password senza verificare l'identità | Media | Telefonata esplorativa | K3-05 diventa più forte | Procedura di callback |
| V-FIS-1 | FISICO | PC di reparto senza blocco schermo | Media | Sopralluogo | K4-09 | Hardening |
| V-FIS-2 | FISICO | Porte USB attive con esecuzione automatica (stile Stuxnet) | Alta | Sopralluogo | K4-10 | Controllo accessi e USB |
| V-FORN-1 | FORNITORI | Manutentore TAC con accesso remoto sempre attivo e password condivisa | Alta | Analisi DNS/whois + Shodan | K4-08 | Gestione fornitori |
| V-FORN-2 | FORNITORI | Account del laboratorio esterno mai disattivato | Media | Analisi DNS/whois | K4-08 | Gestione fornitori |
| V-IOT-1 | IOT | PACS (archivio immagini radiologiche) esposto con credenziali di default | Critica | Shodan, Nmap | K4-06 | Hardening |
| V-IOT-2 | IOT | Telecamere IP con password di fabbrica (`admin`/`admin`) | Media | Shodan, Nmap | K4-06, K6-03 (Mirai) | Hardening |
| V-SAFE ×6 | una per area | **Configurazione sicura**: niente da sfruttare | — | — | — | — |

---

## 3. Indizi e Tracce

### Indizi (cosa il Red sa)
Gli Indizi sono di due tipi:
1. le **vulnerabilità scoperte** (con il cubetto rosso);
2. i **segnalini Indizio**, cioè conoscenze sulle persone e sull'organizzazione:

| Segnalino | Cosa sa il Red | Si ottiene con | Il Blue lo cancella con |
|---|---|---|---|
| I-PERS | nomi, ruoli, email del personale | Google Dorks, theHarvester, OSINT social, WPScan (utenti) | — |
| I-FIS | planimetria, turni, badge | Sopralluogo, foto sui social | Controllo accessi |
| I-FORN | fornitori, sottodomini, hosting | whois, DNS | Gestione fornitori |
| I-CRED | credenziali valide | Combolist, phishing riuscito, vishing | MFA, Rotazione credenziali, HIBP aziendale |

### Tracce (cosa il Red lascia)
| Codice | Traccia | Chi la vede nel Blue | Esempio |
|---|---|---|---|
| NET | traffico anomalo | IDS, Firewall, SIEM | SYN scan di nmap, beacon verso IP esteri |
| WEB | log del web server | WAF, log web, SIEM | centinaia di 404 da dirb, user-agent di WPScan |
| AUTH | autenticazioni anomale | MFA, PAM, SIEM | login falliti, accesso notturno da un nuovo Paese |
| MAIL | email sospette | Filtro email | allegato `.docm`, mittente simile |
| END | attività sugli endpoint | EDR, SIEM | macro che lancia PowerShell, file cifrati |
| FIS | eventi fisici | Vigilanza, badge | persona senza badge in corsia |
| DATI | accessi anomali ai dati | DLP, SIEM | 500 cartelle aperte in 10 minuti |
| UMANO | segnalazione del personale | Formazione, help desk | "mi ha chiamato un finto tecnico" |
| SOCIAL | segnali nel dominio dell'informazione | Social monitoring | dominio sosia registrato, post virale |

---

## 4. La Catena (Cyber Kill Chain)

| Fase | Nome | Lascia tracce? | Si può bloccare? |
|---|---|---|---|
| K1 | Reconnaissance | Solo la ricognizione attiva | **No**: si può solo *rilevare* |
| K2 | Weaponization | No: avviene sulla macchina dell'attaccante | No |
| K3 | Delivery | Sì | Sì |
| K4 | Exploitation | Sì | Sì |
| K5 | Installation | Sì | Sì |
| K6 | Command & Control | Sì | Sì |
| K7 | Actions on Objectives | Sì | Sì |

**Regole della Catena**
- Le carte **K1** non sono in mano: stanno scoperte nella **Cassetta degli attrezzi** e si possono usare sempre, ognuna una volta per round. Su Kali gli strumenti ci sono tutti; il vero limite sono tempo e Risorse.
- Ogni altra carta richiede che **nella Catena ci sia una carta che la elenca tra le sue Mosse future**, più gli Indizi e le vulnerabilità indicati.
- Le carte **K2** non si possono bloccare: vanno direttamente nella Catena. Costano Risorse, cioè il tempo di preparazione.
- **Exploit remoto**: K2-04 (Exploit pubblico) sblocca direttamente K4 senza passare da K3, perché l'exploit viaggia in rete senza accesso preliminare.
- **Scorciatoie**: alcune vulnerabilità gravi (es. V-WEB-2, il backup esposto) portano direttamente a K7. Nel gioco, come nella realtà, una misconfigurazione può accorciare l'intera catena.
- Il Blue interrompe la catena **in qualsiasi fase**: bloccando un attacco, chiudendo una vulnerabilità oppure **bonificando** una carta della Catena (le mosse che sbloccava tornano bloccate).

### La Ricognizione si rileva, non si blocca
Quando il Red gioca una K1 **attiva** e il Blue ha una difesa che vede quella traccia:
- la ricognizione riesce comunque;
- il Blue **guarda la stessa vulnerabilità** che ha visto il Red: ora sa cosa sa l'attaccante e può correre a chiuderla.

Unica eccezione: il **WAF** impedisce a Dirb, Nikto e WPScan di sbirciare (rate limiting e blocco dello user-agent).

---

## 5. Threat Agent

All'inizio il Red pesca o sceglie un Threat Agent: cambia risorse, poteri e obiettivo.

| Threat Agent | Risorse/round | Potere | Limite | Vince se |
|---|---|---|---|---|
| **Script kiddie** | 5 | Le K1 attive costano 0; K2-04 Exploit pubblico costa 0 | Non può giocare K2-01, K2-06, K3-07 (armi su misura) | 5 punti di cartelle violate |
| **Criminalità organizzata** (gang ransomware) | 5 | Ransomware e Doppia estorsione costano 1 in meno | — | 7 punti **oppure** Ransomware riuscito con Fatturato ≤ 10 |
| **Hacktivista** | 5 | Le azioni SOCIAL costano 1 in meno e danno +1 al punteggio | Le cartelle violate non danno punti | **3 pazienti** cambiano ospedale |
| **Insider** (dipendente scontento) | 3 | Parte con I-PERS, I-FIS, I-CRED e una K4 a scelta già nella Catena | Ogni suo attacco ha la traccia AUTH in più (usa il suo account) | 5 punti |
| **APT / gruppo terroristico** | 6 | Massimo 3 attacchi per round | Niente scorciatoie: almeno una carta per ogni fase | Alterazione (K7-04) riuscita su 2 pazienti, oppure 8 punti |

Gli **errori accidentali**, l'ultimo threat agent citato nelle slide, sono nel mazzo Eventi.

---

## 6. Il round (= una settimana, 10 round)

**Inizio partita:** Fatturato del Blue a **25**, 8 pazienti nell'Archivio, nessuna difesa schierata, il Blue pesca 5 carte, il Red parte con la mano vuota (la riempie con la prima ricerca mirata).

1. **Evento** (dal round 2): si gira una carta Evento.
2. **Rifornimento**: Red riceve le Risorse del suo Threat Agent, Blue **5 Budget**. Se ne possono conservare al massimo 2.
   - **Red — ricerca mirata**: pesca **3 carte**. Per ognuna sceglie un mazzo di fase, guarda le prime 3 carte, ne tiene 1 e mette le altre in fondo. Mano massima 7: l'eccesso si scarta.
   - **Blue**: pesca fino a 5 carte.
3. **Pianificazione Blue**: il Blue schiera difese **coperte** negli slot (massimo 5) e gioca le carte di Prevenzione istantanee (patch, VA).
4. **Operazioni Red**: il Red usa gli strumenti della Cassetta (ognuno **una volta per round**) e gioca le K2 quante ne può pagare e **massimo 2 carte da K3 a K7** (3 per l'APT). Per ogni carta che si può bloccare:
   1. il Red paga e rivela la carta (nome, punteggio, tracce);
   2. il Blue può rispondere con **una** difesa primaria che vede almeno una traccia: una schierata (gratis, si gira) o una Risposta dalla mano (la paga);
   3. **Forza difesa ≥ Punteggio** → attacco fallito. In caso di pareggio vince la difesa.
5. **Esito**: se l'attacco riesce, la carta va nella Catena, applica il suo effetto e sblocca le Mosse future. Se fallisce, va negli scarti.
6. **Fine round**: le difese a tempo perdono 1 Durata; si controllano notifiche GDPR e Fiducia.

### Forza difesa
```
Forza = Punteggio della difesa primaria
      + 1 per ogni traccia in più (oltre la prima) che la difesa vede
      + 1 per ogni difesa di Rilevamento attiva che vede almeno una traccia (max +2)
```

### Modalità di partita (dal Penetration Test)
| Modalità | Cosa sa il Red all'inizio | Uso consigliato |
|---|---|---|
| **Black box** | niente | partita standard |
| **Grey box** | I-PERS + guarda 2 vulnerabilità | partita più rapida, Red favorito |
| **White box** | tutte le vulnerabilità scoperte | lezione o dimostrazione: si studia solo la difesa |

---

## 7. Pazienti, Fiducia e dominio cognitivo

La Fiducia è la parte *Cyber-Social* del gioco: un attacco informatico (dominio Cyber) produce informazioni (Information) che cambiano la percezione dei pazienti (Cognitive) e li portano a cambiare ospedale (Physical, e il fatturato).

| Violazione | Effetto |
|---|---|
| Lettura di una cartella (C) | Fiducia −1 |
| Esfiltrazione (C) | Fiducia −2 |
| Alterazione della cartella (I) | Fiducia −2 e Fatturato −2 (rischio clinico) |
| Indisponibilità: ransomware, DDoS (A) | Fiducia −1 a tutti i pazienti |
| Azione SOCIAL (falsa notizia, estorsione) | Fiducia −1 ai pazienti indicati sulla carta |

- **Fiducia 0 → il paziente cambia ospedale**: esce dall'Archivio e il Blue perde Valore × 2 di Fatturato.
- **GDPR art. 33**: dopo ogni violazione il Blue ha tempo fino alla fine del round successivo per giocare *Notifica al Garante*, altrimenti −3 Fatturato.
- **Amplificatori e attenuatori** (modello CSS): un'azione SOCIAL fa −1 Fiducia in più se nello stesso round c'è stata una violazione vera, e −1 in meno se il Blue ha in gioco il *Prebunking*.

---

## 8. Condizioni di vittoria

- **Red**: raggiunge l'obiettivo del suo Threat Agent, oppure porta il Fatturato del Blue a 0.
- **Blue**: arriva alla fine del round 10, oppure il Red non può più giocare carte.

---

## 9. Bilanciamento

### Formule
```
Costo attacco = arrotonda per eccesso((Punteggio + Furtività) / 2)
                Furtività = 3 − numero di tracce (minimo 0)
                +1 se sblocca 3 o più mosse future · −1 se richiede 2 o più indizi/vulnerabilità
                minimo 1 · massimo 4
                K1 costa 1 (2 per OpenVAS/Nessus) · K2 costa 1 o 2 fissi

Costo difesa  = arrotonda per eccesso((Punteggio + tracce viste + fattore tempo) / 2)
                fattore tempo: Istantanea 0 · 2 round 1 · 3–4 round 2 · Permanente 3
                −1 se funziona solo contro alcune fasi · massimo 5
```
Il Punteggio degli exploit **include già la gravità** della vulnerabilità sfruttata (Media +0, Alta +1, Critica +2).

### Prove di confronto
| Attacco | Difesa | Calcolo | Esito |
|---|---|---|---|
| Exploit VPN, P5 (NET, AUTH) | MFA, P5 (AUTH) | 5 | Bloccato |
| Exploit VPN, P5 | IDS, P3 (NET) + SIEM | 3 + 1 = 4 | **Passa** |
| Exploit VPN, P5 | Firewall e segmentazione, P4 (NET) + SIEM | 4 + 1 = 5 | Bloccato |
| Exploit plugin WP, P4 (WEB) | WAF, P4 (WEB) | 4 | Bloccato |
| DNS tunneling, P4 (NET) | IDS + SIEM | 3 + 1 = 4 | Bloccato al pelo |
| Esfiltrazione, P5 (NET, DATI) | DLP, P5 (DATI) | 5 | Bloccato |
| Alterazione cartelle, P5 (DATI) | SIEM da solo | non può essere primaria | **Passa** |
| Ransomware, P6 (END, NET, DATI, UMANO) | EDR, P4 (END) + SIEM | 4 + 1 = 5 | **Passa** |
| Ransomware, P6 | Isolamento host, P4 (END, NET) + SIEM | 4 + 1 + 1 = 6 | Bloccato |
| Falso comunicato, P3 (SOCIAL) | Social monitoring, P4 (SOCIAL) | 4 | Bloccato |

Risultato: nessuna difesa ferma tutto; il SIEM serve sempre ma da solo non blocca; più un attacco è distruttivo, più è rumoroso.

### Lunghezza della partita
Il percorso completo (K1 → K7) richiede almeno 5–6 carte, cioè circa 3–4 round con 4–5 Risorse. Le scorciatoie (backup esposto, insider) arrivano prima ma valgono poco e hanno una sola traccia. Su 10 round il Red ha il tempo di tentare 2–3 catene: il Blue deve scegliere dove spezzarle.

---

## 10. Carte Red

Legenda: **P** = Punteggio (Probabilità + Impatto). I comandi sono esempi didattici contro il dominio di fantasia `santavenera.lab`.

### K1 — Reconnaissance
Passiva = nessuna traccia, non rilevabile. Attiva = lascia tracce, rilevabile ma non bloccabile.

| ID | Strumento | Comando / uso | Tipo | Tracce | Effetto | Mosse future | Costo |
|---|---|---|---|---|---|---|---|
| K1-01 | **Google Dorks** | `site:santavenera.lab filetype:pdf` · `intitle:"index of" site:santavenera.lab` | Passiva | — | I-PERS; guarda l'area WEB solo se c'è V-WEB-2 | K2-01, K3-01 | 1 |
| K1-02 | **theHarvester** | `theHarvester -d santavenera.lab -b all` | Passiva | — | I-PERS (email del personale) | K2-01, K2-06, K3-01 | 1 |
| K1-03 | **OSINT sui social** | LinkedIn, Facebook, foto del personale in reparto | Passiva | — | I-PERS + I-FIS | K2-03, K2-06 | 1 |
| K1-04 | **Shodan** | `hostname:santavenera.lab` · `org:"Clinica Santa Venera" port:3389` | Passiva | — | Guarda l'area RETE **o** IOT | K2-04 | 1 |
| K1-05 | **Have I Been Pwned** | ricerca delle email del dominio nei data breach | Passiva | — | Guarda l'area PERSONE (richiede I-PERS) | K2-05 | 1 |
| K1-06 | **urlscan.io** | scansione pubblica del sito: tecnologie, CMS, risorse esterne | Passiva | — | Guarda l'area WEB | K2-04 | 1 |
| K1-07 | **IBM X-Force Exchange** | dettagli e reputazione di una vulnerabilità o di un IP | Passiva | — | Richiede una vulnerabilità scoperta: il prossimo exploit su di essa ha +1 | — | 1 |
| K1-08 | **whois + DNS** | `whois santavenera.lab` · `dig santavenera.lab any` · sottodomini da crt.sh | Passiva | — | I-FORN; guarda l'area FORNITORI | K4-08 | 1 |
| K1-09 | **Nmap** | `nmap -sS -sV -p- vpn.santavenera.lab` | Attiva | NET | Guarda RETE **e** IOT | K2-04 | 1 |
| K1-10 | **Dirb** | `dirb https://www.santavenera.lab /usr/share/wordlists/dirb/common.txt` | Attiva | WEB | Guarda WEB; se c'è V-WEB-2 la trova di sicuro | K7-03, K2-04 | 1 |
| K1-11 | **WPScan** | `wpscan --url https://www.santavenera.lab --enumerate vp,u` | Attiva | WEB | Guarda WEB + I-PERS (utenti WordPress) | K2-04, K4-03 | 1 |
| K1-12 | **Nikto** | `nikto -h https://referti.santavenera.lab` | Attiva | WEB, WEB (rumorosissimo: conta 2 volte) | Guarda WEB | K2-04, K4-04 | 1 |
| K1-13 | **OpenVAS / Nessus** | scansione completa delle vulnerabilità | Attiva | NET, WEB | Guarda 2 aree a scelta | K2-04 | 2 |
| K1-14 | **Sopralluogo da finto paziente** | visita ai reparti, orari, badge | Attiva | FIS | I-FIS + guarda FISICO | K2-03, K3-06 | 1 |
| K1-15 | **Telefonata esplorativa** | finto sondaggio all'help desk | Attiva | UMANO | Guarda PERSONE | K2-06 | 1 |

### K2 — Weaponization (nessuna traccia, non bloccabile)
| ID | Arma | Descrizione | Requisiti | Mosse future | Costo |
|---|---|---|---|---|---|
| K2-01 | Documento con macro | `Turni_Dicembre.docm` che scarica un payload | I-PERS | K3-01, K3-02, K3-03 | 1 |
| K2-02 | Kit di phishing su dominio sosia | clone del portale referti su `santavenera-referti.lab` | I-PERS | K3-01, K3-02, K7-08 | 2 |
| K2-03 | Chiavetta USB armata | finta "Esiti esami", esecuzione automatica (stile Stuxnet) | I-FIS | K3-04 | 1 |
| K2-04 | Exploit pubblico | exploit già pronto (Exploit-DB / `searchsploit`) per una vulnerabilità scoperta | vulnerabilità Alta o Critica scoperta | K4-02, K4-03, K4-04, K4-06, K4-07 | 1 |
| K2-05 | Combolist dal dark web | password trapelate abbinate alle email del personale | V-PERS-1 scoperta | ottieni I-CRED → K4-05, K7-09 | 2 |
| K2-06 | Pretesto e deepfake vocale | copione + voce clonata del direttore sanitario | I-PERS | K3-05, K3-07 | 2 |

### K3 — Delivery
| ID | Nome | Descrizione | Requisiti | Tracce | Mosse future | P | Costo |
|---|---|---|---|---|---|---|---|
| K3-01 | Phishing massivo | "Nuovi turni di Natale" a tutto il personale | I-PERS | MAIL, UMANO | K4-01 | 2 (2+0) | 2 |
| K3-02 | Spear phishing al primario | finto referto da un collega | I-PERS | MAIL | K4-01 | 3 (1+2) | 3 |
| K3-03 | Referto infetto sul portale | upload di un documento con macro nel modulo "invia referto" | — | WEB | K4-01 | 3 (1+2) | 3 |
| K3-04 | USB in sala d'attesa | la chiavetta viene raccolta e inserita | — | FIS, END | K4-10 | 2 (1+1) | 2 |
| K3-05 | Vishing all'help desk | "Sono il dott. Bellini, sono in sala operatoria, resettami la password". Con V-PERS-2 scoperta: P+1 | I-PERS | UMANO, AUTH | ottieni I-CRED → K4-05 | 3 (2+1) | 2 |
| K3-06 | Tailgating in corsia | entra dietro a un'infermiera | I-FIS | FIS | K4-09, K4-10 | 3 (2+1) | 3 |
| K3-07 | Deepfake vocale del direttore | chiama l'IT e ordina di creare un account urgente | I-PERS | UMANO | K5-03 | 4 (1+3) | 3 |

### K4 — Exploitation
| ID | Nome | Tipo | Requisiti | Tracce | Mosse future | P | Costo |
|---|---|---|---|---|---|---|---|
| K4-01 | L'utente apre l'allegato | Locale | — | END | K5-02, K5-05 | 3 (2+1) | 3 |
| K4-02 | Exploit della VPN | Remoto | V-RETE-1 | NET, AUTH | K5-02, K5-03, K5-04 | 5 (2+1, +2 Critica) | 3 |
| K4-03 | Exploit del plugin WordPress | Remoto | V-WEB-1 | WEB | K5-01 | 4 (2+1, +1 Alta) | 3 |
| K4-04 | SQL injection sul portale referti | Remoto | V-WEB-3 | WEB, DATI | K5-01, K7-01 | 4 (1+2, +1 Alta) | 3 |
| K4-05 | Credential stuffing | Remoto | I-CRED | AUTH | K5-03, K5-04 | 2 (2+0) | 2 |
| K4-06 | Credenziali di default | Remoto | V-IOT-1 o V-IOT-2 | AUTH | K5-04, K6-03 | 4 con V-IOT-1, 2 con V-IOT-2 | 3 |
| K4-07 | RDP con password debole | Remoto | V-RETE-2 | AUTH | K5-03, K5-04 | 4 (2+1, +1 Alta) | 3 |
| K4-08 | Accesso remoto del fornitore | Remoto | V-FORN-1 o V-FORN-2, I-FORN | NET | K5-04, K5-05 | 4 | 2 |
| K4-09 | PC di reparto sbloccato | Locale | V-FIS-1 | FIS | K5-02, K7-01 | 2 (2+0) | 2 |
| K4-10 | Esecuzione automatica da USB | Locale | V-FIS-2 | END | K5-02 | 3 (1+1, +1 Alta) | 3 |

### K5 — Installation
| ID | Nome | Descrizione | Tracce | Mosse future | Effetto | P | Costo |
|---|---|---|---|---|---|---|---|
| K5-01 | Web shell | file PHP caricato sul server web | WEB, END | K6-01, K7-01 | — | 3 (2+1) | 2 |
| K5-02 | Backdoor persistente | task pianificato che si riattiva ogni notte | END | K6-01, K6-02 | Per bonificarla serve Forza ≥ 5 | 3 (2+1) | 3 |
| K5-03 | Escalation dei privilegi | credenziali di amministratore trovate in uno script | AUTH, END | K6-01, K6-02, K7-04, K7-05 | — | 4 (2+2) | 4 |
| K5-04 | Movimento laterale | dalla rete IoT o dei fornitori verso l'amministrazione | NET, AUTH | K5-03, K6-01 | — | 3 (2+1) | 2 |
| K5-05 | Living off the land | solo strumenti di sistema, niente malware | END | K5-03, K6-02 | — | 4 (2+2) | 3 |

### K6 — Command & Control
| ID | Nome | Descrizione | Tracce | Mosse future | P | Costo |
|---|---|---|---|---|---|---|
| K6-01 | Beacon HTTPS | il malware contatta il server dell'attaccante | NET | K7-01, K7-02, K7-05 | 3 (2+1) | 3 |
| K6-02 | DNS tunneling | comandi nascosti nelle query DNS | NET | K7-02, K7-04 | 4 (1+3) | 3 |
| K6-03 | Botnet IoT (stile Mirai) | le telecamere della clinica entrano in una botnet | NET | K7-06 | 3 (2+1) | 3 |

### K7 — Actions on Objectives
| ID | Nome | CIA / dominio | Tracce | Effetto | P | Costo |
|---|---|---|---|---|---|---|
| K7-01 | Consultazione delle cartelle | Riservatezza | DATI, AUTH | Viola 1 cartella (lettura) | 4 (2+2) | 3 |
| K7-02 | Esfiltrazione dell'archivio | Riservatezza | NET, DATI | Viola 2 cartelle (esfiltrazione) → K7-07 | 5 (2+3) | 3 |
| K7-03 | Download del dump esposto | Riservatezza | WEB | Viola 1 cartella (esfiltrazione). Scorciatoia da V-WEB-2 | 3 (2+1) | 3 |
| K7-04 | Alterazione delle cartelle | Integrità | DATI | Una cartella: allergia cancellata o dosaggio cambiato (vedi §7) | 5 (1+4*) | 4 |
| K7-05 | Ransomware sull'EHR | Disponibilità | END, NET, DATI, UMANO | Tutti i pazienti −1 Fiducia; Blue −2 Fatturato a ogni round fino al ripristino → K7-07 | 6 (3+3) | 3 |
| K7-06 | DDoS sul portale prenotazioni | Disponibilità | NET | Blue −2 Fatturato per 2 round | 4 (2+2) | 3 |
| K7-07 | Doppia estorsione | Cognitivo | SOCIAL | Pazienti già violati −1 Fiducia | 3 (3+0) | 3 |
| K7-08 | Falso comunicato su dominio sosia | Informazione / Cognitivo (caso Doppelgänger) | SOCIAL | "La clinica ha perso i vostri dati, chiedete il rimborso qui": pazienti con Fiducia 1 → −1 | 3 (2+1) | 3 |
| K7-09 | Account social della clinica compromesso | Informazione / Cognitivo (caso Associated Press) | SOCIAL, AUTH | Un falso annuncio di data breach dal canale ufficiale: tutti −1 Fiducia, anche senza violazione vera | 4 (2+2) | 3 |

\* K7-04 ha impatto fuori scala (rischio per la vita del paziente): l'unica eccezione alla regola 0–3.

**Totale Red:** 15 K1 + 6 K2 + 7 K3 + 10 K4 + 5 K5 + 3 K6 + 9 K7 = **55 carte uniche**. Per il mazzo base si consiglia 1 copia di ciascuna, più una seconda copia di K1-02, K1-09, K3-01 e K5-04 (59 carte).

---

## 11. Carte Blue

### Prevenzione — Support Unit (Configuration Management)
| ID | Nome | Checklist | Tempo | P | Costo | Effetto |
|---|---|---|---|---|---|---|
| BP-01 | Patch management | — | Istantanea | — | 2 | Chiudi una vulnerabilità che conosci (V-WEB-1, V-WEB-3, V-RETE-1) |
| BP-02 | Hardening | — | Istantanea | — | 2 | Chiudi V-WEB-2, V-RETE-2, V-FIS-1, V-IOT-1 o V-IOT-2 (password di default cambiate, directory chiuse) |
| BP-03 | MFA su VPN, EHR e social | AUTH | Permanente | 5 | 5 | Quando si rivela, il Red scarta I-CRED |
| BP-04 | WAF | WEB | Permanente | 4 | 4 | Dirb, Nikto e WPScan non guardano nulla |
| BP-05 | Firewall e segmentazione | NET | Permanente | 4 | 4 | Rete medicale e IoT separate dall'amministrazione |
| BP-06 | Filtro email con sandbox | MAIL | 4 round | 3 | 3 | — |
| BP-07 | Formazione e simulazioni di phishing | MAIL, UMANO | 3 round | 2 | 3 | — |
| BP-08 | Procedura di callback all'help desk | UMANO, AUTH | Permanente | 3 | 4 | Chiude V-PERS-2 |
| BP-09 | Controllo accessi e blocco USB | FIS, END | Permanente | 3 | 4 | Chiude V-FIS-2; il Red scarta I-FIS |
| BP-10 | Gestione fornitori | NET | Permanente | 3 | 4 | Chiude V-FORN-1 e V-FORN-2; il Red scarta I-FORN |
| BP-11 | Minimo privilegio / PAM | AUTH, END | Permanente | 4 | 4 | Solo contro K5–K7 |
| BP-12 | Crittografia del database | — | Permanente | — | 3 | Le esfiltrazioni contano come letture (−1 Fiducia invece di −2) |
| BP-13 | Backup offline immutabili | — | Permanente | — | 3 | Abilita BR-05 Ripristino |
| BP-14 | Prebunking ai pazienti | SOCIAL | Permanente | 4 | 4 | "Non vi chiederemo mai dati via SMS o email". Attenuatore delle azioni SOCIAL |

### Rilevamento — SOC (Monitoring and Detection)
| ID | Nome | Checklist | Tempo | P | Costo | Effetto |
|---|---|---|---|---|---|---|
| BD-01 | SIEM + SOC | NET, WEB, AUTH, END, DATI | Permanente | 1 | 5 | +1 a una difesa primaria. Non può essere primaria |
| BD-02 | IDS di rete (Snort/Suricata) | NET | Permanente | 3 | 4 | Rileva Nmap e OpenVAS |
| BD-03 | Analisi dei log web | WEB | 4 round | 3 | 3 | Rileva Dirb, Nikto, WPScan |
| BD-04 | EDR | END | 4 round | 4 | 4 | — |
| BD-05 | DLP sull'EHR | DATI | 4 round | 5 | 4 | Allarme sugli accessi anomali alle cartelle |
| BD-06 | Social media monitoring | SOCIAL | 4 round | 4 | 4 | Trova i domini sosia (es. `dnstwist`) e i post falsi |
| BD-07 | Vigilanza e videosorveglianza | FIS | 4 round | 1 | 2 | +1 come il SIEM |
| BD-08 | Canale di segnalazione interno | UMANO | Permanente | 1 | 2 | +1 come il SIEM |
| BD-09 | Threat Intelligence (IBM X-Force Exchange, feed di IoC) | — | Istantanea | — | 2 | Guarda le prime 3 carte del mazzo Red e rimettile in ordine |
| BD-10 | Have I Been Pwned per il dominio | — | Istantanea | — | 1 | Guarda l'area PERSONE; se c'è V-PERS-1 la chiudi (reset forzato) |
| BD-11 | Vulnerability Assessment | — | Istantanea | — | 2 | Nessus/OpenVAS interno: guarda 2 vulnerabilità della tua superficie |
| BD-12 | Penetration Test commissionato | — | Istantanea | — | 3 | Guarda 3 vulnerabilità **e** la mano del Red |
| BD-13 | Cartella civetta (honeypot) | DATI | Istantanea | 6 | 3 | Solo contro K7. Se blocca, il Red scarta 1 carta a caso |

### Risposta — CSIRT (Incident Response)
| ID | Nome | Checklist | P | Costo | Effetto |
|---|---|---|---|---|---|
| BR-01 | Piano di risposta agli incidenti | — | — | 2 | Questo round puoi usare 2 difese primarie su un attacco (sommi i punteggi) |
| BR-02 | Isolamento dell'host | END, NET | 4 | 3 | Se blocca, bonifica anche 1 carta K4 dalla Catena |
| BR-03 | Ricostruzione dell'incidente (threat hunting) | — | — | 2 | Bonifica 1 carta della Catena con P ≤ 4 (+1 se il SIEM è attivo) |
| BR-04 | Rotazione delle credenziali | — | — | 2 | Il Red scarta I-CRED; bonifica 1 carta K4 con traccia AUTH |
| BR-05 | Ripristino da backup | — | — | 2 | Richiede BP-13: annulla il ransomware |
| BR-06 | Notifica al Garante (GDPR art. 33) | — | — | 1 | Evita la sanzione di una violazione |
| BR-07 | Comunicazione verificata (Incident Public Announcement) | — | — | 2 | +1 Fiducia a 2 pazienti; annulla K7-07 |
| BR-08 | Takedown del dominio sosia | SOCIAL | 5 | 3 | Bonifica K2-02; annulla K7-08 |
| BR-09 | Smentita rapida dal canale ufficiale | SOCIAL | 4 | 2 | Annulla K7-09 se giocata nello stesso round |

**Totale Blue:** 14 + 13 + 9 = **36 carte uniche**. Per il mazzo base si consiglia una seconda copia di BP-01, BP-02, BP-07, BR-03, BR-06 e BR-07 (42 carte).

---

## 12. Carte Paziente

| Persona | Caratteristiche | Valore | Fiducia | Reazione emotiva | Azioni possibili |
|---|---|---|---|---|---|
| Maria Lombardi, 67 | Cardiopatica cronica, in cura da 15 anni | 1 | 3 | "Mi fidavo di voi da una vita." | Cambia ospedale |
| Luca Ferri, 34 | Sportivo, ricostruzione del crociato | 1 | 1 | Arrabbiato, lo scrive su Google | Cambia ospedale; recensione negativa: −1 Fatturato extra |
| Giulia Conti, 29 | Gravidanza a rischio | 2 | 2 | Ha paura per la bambina | Cambia ospedale |
| Antonio Russo, 52 | Oncologia, chemioterapia in corso | 3 | 2 | Teme che lo sappia il datore di lavoro | Cambia ospedale |
| Sara De Luca, 41 | Percorso psichiatrico | 3 | 1 | Vergogna, si sente esposta | Cambia ospedale |
| Marco Bellini, 58 | Consigliere regionale, paziente VIP | 3 | 1 | Minaccia azioni legali | Cambia ospedale; se violato, finisce sui giornali: −2 Fatturato |
| Elena Marino, 8 | Pediatria, cartella gestita dai genitori | 2 | 2 | I genitori sono furiosi | Cambia ospedale |
| Giovanni Esposito, 75 | Dialisi tre volte a settimana | 2 | 3 | Spaventato ma dipende dalla clinica | Cambia ospedale solo 2 round dopo essere arrivato a Fiducia 0 |
| Francesca Greco, 38 | Sieropositiva, in terapia | 3 | 1 | Terrore che si sappia in giro | Cambia ospedale |
| Roberto Gallo, 58 | Diabete di tipo 2 | 1 | 2 | Infastidito più che preoccupato | Cambia ospedale |
| Chiara Romano, 25 | Chirurgia estetica | 2 | 1 | Teme ricatti e foto diffuse | Cambia ospedale; è sensibile a K7-08 anche con Fiducia 2 |
| Paolo Ricci, 45 | Tecnico di radiologia, anche paziente | 1 | 2 | Si sente tradito due volte | Cambia ospedale; se violato, il Red ottiene I-PERS |

---

## 13. Mazzo Eventi

| Evento | Effetto |
|---|---|
| **Email al destinatario sbagliato** (errore accidentale) | Un paziente a caso −1 Fiducia; serve la Notifica al Garante. Il Red non prende punti |
| **Patch Tuesday** | La prossima BP-01 costa 0 |
| **Nuova CVE critica pubblicata** | Il Red guarda gratis 1 area a scelta |
| **Ransomware in un'altra struttura sanitaria al telegiornale** | La direzione si spaventa: Blue +2 Budget questo round; tutti i pazienti con Fiducia 1 sono "nervosi" (la prossima azione SOCIAL li colpisce di +1) |
| **Ferie di Natale, personale ridotto** | Blue −1 Budget; le difese UMANO hanno −1 questo round |
| **Ispezione del Garante** | −3 Fatturato per ogni violazione non notificata finora |
| **Nuovo fornitore** | Si aggiunge una nuova vulnerabilità coperta nell'area FORNITORI |
| **Fake news virale sulla sanità privata** | Amplificatore: le azioni SOCIAL di questo round hanno +1 |

---

## 14. Risultati della simulazione

Script in `sim/sim.py`: giocatori automatici con euristiche semplici, 2000 partite per Threat Agent.

### Cosa non funzionava nella v2
| Problema | Dato misurato | Correttivo v3 |
|---|---|---|
| **Mano bloccata**: il Red pesca "fino a 5"; se nessuna carta è giocabile non gioca, non scarta e la mano resta uguale per sempre | Red fermo 9,9 round su 10, vittorie Red 0% | Ricerca mirata nei mazzi per fase |
| Con un mazzo unico da 59 carte la carta che serve per continuare la catena non arriva quasi mai | anche con mulligan: vittorie Red 0–2% | Mazzi separati per fase + "guarda 3, tienine 1" |
| La ricognizione nel mazzo occupa la mano | — | Cassetta degli attrezzi K1 sempre disponibile |
| Soglie di vittoria troppo alte: in media il Red viola 2–3 punti di cartelle | vittorie "per cartelle" vicine allo 0% | Soglie ridotte (5–8 punti, 3 pazienti) |
| Il Red vinceva quasi solo facendo crollare il fatturato | circa 3 vittorie Red su 4 arrivavano dal fatturato | Fatturato iniziale 25 |

### Risultati v3
| Threat Agent | Vittorie Red | Durata media | Arriva a K7 | Come vince |
|---|---|---|---|---|
| Script kiddie | 41% | 8,8 round | 56% | metà cartelle, metà fatturato |
| Criminalità organizzata | 40% | 8,7 | 57% | soprattutto ransomware |
| Hacktivista | 38% | 8,8 | 57% | soprattutto pazienti persi |
| Insider | 29% | 8,6 | 35% | cartelle e fatturato |
| APT | 42% | 8,6 | 60% | soprattutto fatturato |

Il Blue è leggermente favorito: è voluto, perché giocatori umani attaccano meglio delle euristiche del simulatore. L'**Insider** resta il più debole: da rivedere nel playtest. Con 4 Risorse sale al 55% (troppo forte); la soluzione è probabilmente un potere iniziale, non più Risorse.

Per riprodurre i risultati:
```bash
cd sim && python3 sim.py 2000 '{"v3":{"toolkit":true,"phase_piles":true,"draw_n":3,"hand_max":7,"fatt":25,"agents":{"Script kiddie":{"win_pts":5,"res":5},"Criminalità org.":{"win_pts":7},"Hacktivista":{"win_leave":3,"res":5},"Insider":{"win_pts":5,"res":3},"APT":{"win_pts":8}}}}'
```

---

## 15. Prossimi passi
1. Playtest su carta con le modalità Grey box (più rapida) e Black box.
2. Sistemare l'Insider.
3. Ridurre i mazzi a una dimensione da stampa (circa 40 Red e 35 Blue) dopo i test.
4. Layout grafico delle carte: colore per fase della Kill Chain (Red) e per funzione Prevenzione/Rilevamento/Risposta (Blue).
