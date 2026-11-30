# Manuale del Red Team
### BREACH — guida all'attacco della Clinica Santa Venera

Questo manuale **non tiene conto delle carte che hai in mano**. Per ogni situazione elenca le mosse migliori **in assoluto**, dalla più efficace. Sta a te scegliere quale giocare in base a mano, Risorse, Indizi e Catena.

**Come si legge:** una mossa *aggira* una difesa quando nessuna delle sue tracce è nella Checklist di quella difesa: il Blue non la può usare come primaria.

---

## 1. Ricognizione: lo strumento migliore per ogni area

| Area | 1° (passivo, invisibile) | 2° | 3° (attivo, rumoroso) | Nota |
|---|---|---|---|---|
| WEB | K1-06 urlscan.io | K1-01 Google Dorks (solo per V-WEB-2) | K1-11 WPScan · K1-10 Dirb · K1-12 Nikto | WPScan dà anche I-PERS. Con il WAF in gioco Dirb, Nikto e WPScan non servono |
| RETE | K1-04 Shodan | K1-13 OpenVAS/Nessus | K1-09 Nmap | Nmap guarda due aree con un solo colpo |
| IOT | K1-04 Shodan | K1-09 Nmap | K1-13 OpenVAS/Nessus | — |
| PERSONE | K1-05 Have I Been Pwned | K1-02 theHarvester (I-PERS) | K1-15 Telefonata esplorativa | HIBP richiede I-PERS: gioca prima theHarvester |
| FISICO | K1-03 OSINT sui social (I-FIS) | — | K1-14 Sopralluogo | Il lato fisico ha poche difese |
| FORNITORI | K1-08 whois + DNS | K1-04 Shodan | — | — |

**Regola pratica:** prima tutto il passivo (non avverte il Blue), poi l'attivo solo dove serve. Ogni K1 attiva rilevata regala al Blue la stessa informazione.

---

## 2. Mosse migliori contro ogni difesa nota

Quando una difesa del Blue si gira, resta scoperta: usa questa tabella per evitarla.

| Difesa nota | Top 5 mosse che la aggirano |
|---|---|
| **BP-03 MFA** (AUTH) | K4-03 Exploit WordPress · K4-08 Fornitore · K4-01 Allegato · K6-02 DNS tunneling · K7-02 Esfiltrazione |
| **BP-04 WAF** (WEB) | K1-04 Shodan · K4-02 Exploit VPN · K3-01 Phishing · K4-08 Fornitore · K6-01 Beacon |
| **BP-05 Firewall e segmentazione** (NET) | K4-03 Exploit WordPress · K4-04 SQL injection · K3-05 Vishing · K7-01 Consultazione · K7-04 Alterazione |
| **BD-02 IDS** (NET) | stesse del Firewall + tutto l'OSINT passivo |
| **BD-04 EDR** (END) | K4-05 Credential stuffing · K4-07 RDP · K5-04 Movimento laterale · K6-02 DNS tunneling · K7-02 Esfiltrazione |
| **BD-05 DLP** (DATI) | K7-06 DDoS · K7-09 Account social · K7-08 Falso comunicato · K7-03 Dump esposto · K7-07 Doppia estorsione |
| **BD-13 Cartella civetta** (DATI, solo K7) | K7-06 DDoS · K7-08 · K7-09 · K7-03 · fermati a K6 e aspetta che venga usata |
| **BP-06 Filtro email** (MAIL) | K3-05 Vishing · K3-07 Deepfake · K3-04 USB · K3-06 Tailgating · K3-03 Referto sul portale |
| **BP-07 Formazione** (MAIL, UMANO) | K3-03 Referto sul portale · K3-04 USB · K3-06 Tailgating · K4-02 Exploit VPN · K4-03 Exploit WordPress |
| **BP-09 Controllo accessi** (FIS, END) | tutto il digitale: K3-01 · K4-02 · K4-03 · K4-05 · K3-05 |
| **BD-06 / BP-14 Social e Prebunking** (SOCIAL) | lascia stare il dominio cognitivo, punta su K7-01, K7-02, K7-04 |
| **BD-01 SIEM** | non blocca da solo: evita le mosse con NET, WEB, AUTH, END e DATI quando il Blue ha anche una primaria che le vede |

**Contro un Blue con MFA + Firewall + SIEM:** passa dal web (K4-03, K4-04) e dal lato umano o fisico (K3-04, K3-06).

---

## 3. Mosse migliori per ogni vulnerabilità scoperta

| Vulnerabilità | Percorso consigliato | Round minimi |
|---|---|---|
| V-WEB-2 Backup esposto | K1-10 Dirb → K7-03 Dump | 1 (la scorciatoia più rapida del gioco) |
| V-WEB-3 SQL injection | K1-12 Nikto → K2-04 → K4-04 → K7-01 | 2 |
| V-WEB-1 Plugin WordPress | K1-11 WPScan → K2-04 → K4-03 → K5-01 Web shell → K6-01 → K7-02 | 3 |
| V-RETE-1 VPN Critica | K1-04 Shodan → K2-04 → K4-02 (P5) → K5-03 → K6-02 → K7-04 o K7-05 | 3–4 |
| V-RETE-2 RDP | K1-09 Nmap → K2-04 → K4-07 → K5-03 → K6-01 → K7-05 | 3–4 |
| V-PERS-1 Password in breach | K1-02 → K1-05 HIBP → K2-05 Combolist → K4-05 → K5-04 → K6-01 → K7-02 | 4 |
| V-PERS-2 Help desk debole | K1-15 → K2-06 → K3-05 Vishing (P4) → K4-05 → … | 4 |
| V-FIS-1 PC sbloccato | K1-14 Sopralluogo → K3-06 Tailgating → K4-09 → K7-01 | 2–3 |
| V-FIS-2 USB autorun | K1-14 → K2-03 → K3-04 → K4-10 → K5-02 → K6-01 → K7-05 | 4 |
| V-FORN-1/2 Fornitore | K1-08 whois → K4-08 → K5-04 → K6-02 → K7-02 | 3 |
| V-IOT-1 PACS | K1-04 Shodan → K2-04 → K4-06 (P4) → K5-04 → K6-01 → K7-02 | 3–4 |
| V-IOT-2 Telecamere | K1-04 → K2-04 → K4-06 → K6-03 Botnet → K7-06 DDoS | 3 |
| Configurazione sicura | Niente da fare: cambia area | — |

---

## 4. Mosse migliori per obiettivo (Threat Agent)

| Threat Agent | Obiettivo | Top 5 carte | Strategia |
|---|---|---|---|
| **Script kiddie** | 6 punti | K1-09 Nmap · K1-10 Dirb · K2-04 Exploit pubblico · K7-03 Dump · K4-04 SQL injection | Scansioni gratis ovunque, cerca la misconfigurazione e sfruttala subito |
| **Criminalità organizzata** | 10 punti o ransomware | K7-05 Ransomware · K7-07 Doppia estorsione · K5-03 Escalation · K4-02 VPN · K6-01 Beacon | Una catena solida fino al ransomware, poi estorsione |
| **Hacktivista** | 4 pazienti persi | K7-09 Account social · K7-08 Falso comunicato · K2-02 Dominio sosia · K7-06 DDoS · K7-07 Doppia estorsione | Le cartelle non contano: colpisci la fiducia (caso Doppelgänger e AP), meglio subito dopo una violazione vera (amplificatore) |
| **Insider** | 6 punti | K7-01 Consultazione · K4-09 PC sbloccato · K5-03 Escalation · K7-04 Alterazione · K7-02 Esfiltrazione | Hai già gli Indizi: vai dritto ai dati prima che il Blue metta la DLP |
| **APT** | Alterazione su 2 pazienti o 12 punti | K6-02 DNS tunneling · K5-05 Living off the land · K5-02 Backdoor · K7-04 Alterazione · K4-02 VPN | Lento e silenzioso: una traccia per carta, mai rumore |

---

## 5. Mosse migliori per traccia da evitare

Se il Blue è forte su una traccia, queste sono le carte più forti che **non** la lasciano:

| Il Blue è forte su | Top 5 mosse senza quella traccia |
|---|---|
| NET | K4-04 SQL injection (4) · K4-03 Exploit WordPress (4) · K4-07 RDP (4) · K7-04 Alterazione (5) · K7-01 Consultazione (4) |
| WEB | K4-02 Exploit VPN (5) · K7-02 Esfiltrazione (5) · K7-04 Alterazione (5) · K6-02 DNS tunneling (4) · K4-08 Fornitore (4) |
| AUTH | K7-02 Esfiltrazione (5) · K7-04 Alterazione (5) · K4-03 (4) · K4-08 (4) · K6-02 (4) |
| END | K4-02 (5) · K7-02 (5) · K7-04 (5) · K4-07 (4) · K6-02 (4) |
| DATI | K4-02 (5) · K5-03 Escalation (4) · K7-06 DDoS (4) · K7-09 Account social (4) · K6-02 (4) |
| UMANO / MAIL | K4-02 (5) · K4-03 (4) · K4-04 (4) · K3-06 Tailgating (3) · K3-03 Referto (3) |
| SOCIAL | K7-02 (5) · K7-04 (5) · K7-05 Ransomware (6, ma rumoroso) · K7-01 (4) · K7-03 (3) |

**Regola pratica:** il Blue ha 5 slot e 9 tracce da coprire. Trova la traccia scoperta e costruisci la catena attorno a quella.
