# Manuale del Blue Team
### BREACH v4 — guida alla difesa della Clinica Santa Venera

**La regola è una sola:** un attacco si ferma se hai in campo una difesa della **stessa categoria** con **forza uguale o maggiore**. Il SIEM dà +1 a tutte le difese; vigilanza e canale di segnalazione danno +1 alle difese Persone.

**Come si legge:** per ogni categoria trovi le difese migliori in assoluto, dalla più forte. Non tiene conto delle carte che hai in mano: scegli in base a mano, Budget e posti liberi (massimo 5 in campo).

---

## 1. Difese per categoria

### RETE — VPN, fornitori, server, canali nascosti
| # | Difesa | Tipo | Forza | Perché |
|---|---|---|---|---|
| 1 | Firewall e segmentazione | In campo | 4 | Copre exploit della VPN, accessi dei fornitori, movimento laterale, C2 |
| 2 | IDS di rete | In campo | 3 | In più ti fa vedere cosa ha scoperto Nmap |
| 3 | Gestione fornitori | In campo | 3 | Chiude anche le falle dei fornitori |
| 4 | SIEM + SOC | Supporto | +1 | Firewall + SIEM = 5: ferma anche l'exploit della VPN |

**Attacchi tipici:** Exploit della VPN (5), DNS tunneling (4), DDoS (4), Beacon HTTPS (3).

### WEB — sito e portale referti
| # | Difesa | Tipo | Forza | Perché |
|---|---|---|---|---|
| 1 | WAF | In campo | 4 | In più acceca Dirb, Nikto e WPScan |
| 2 | Analisi dei log web | In campo | 3 | Economica |
| 3 | Patch management | Subito | — | Chiude il plugin WordPress e la SQL injection |
| 4 | Hardening | Subito | — | Chiude il backup esposto: elimina la scorciatoia verso le cartelle |

**Attacchi tipici:** Exploit del plugin WordPress (4), SQL injection (4), Web shell (3).

### ACCESSI — password rubate o deboli, privilegi
| # | Difesa | Tipo | Forza | Perché |
|---|---|---|---|---|
| 1 | MFA su VPN, EHR e social | In campo | 5 | La difesa singola più forte del gioco |
| 2 | Minimo privilegio / PAM | In campo | 4 | Ferma l'escalation dei privilegi |
| 3 | Callback all'help desk | In campo | 3 | Chiude anche la falla dell'help desk |
| 4 | Rotazione delle credenziali | Subito | — | Toglie dalla catena del Red l'ultimo attacco Accessi |

**Attacchi tipici:** Escalation dei privilegi (4), RDP con password debole (4), Credential stuffing (2).

### PERSONE — phishing, telefonate, intrusioni fisiche, fake news
| # | Difesa | Tipo | Forza | Perché |
|---|---|---|---|---|
| 1 | Prebunking ai pazienti | In campo | 4 | In più le azioni Social non tolgono Fiducia |
| 2 | Social media monitoring | In campo | 4 | Domini sosia e post falsi |
| 3 | Filtro email con sandbox | In campo | 3 | Ferma il phishing |
| 4 | Formazione e simulazioni | In campo | 2 | Economica |
| 5 | Vigilanza, Canale di segnalazione | Supporto | +1 | Solo per le difese Persone |
| 6 | Takedown del dominio sosia | Risposta | +5 | Durante un attacco Social |

**Attacchi tipici:** Deepfake vocale del direttore (4), Vishing (3), Phishing massivo (2).

### PC — malware, chiavette USB, ransomware
| # | Difesa | Tipo | Forza | Perché |
|---|---|---|---|---|
| 1 | EDR | In campo | 4 | Vede i processi sospetti |
| 2 | Controllo accessi e blocco USB | In campo | 3 | Chiude anche la falla delle porte USB |
| 3 | Isolamento dell'host | Risposta | +4 | EDR + SIEM + Isolamento = 9: ferma anche il ransomware |
| 4 | Backup offline immutabili | Effetto | — | Il ransomware fa solo −1 Fatturato |

**Attacchi tipici:** Ransomware (6), Living off the land (4), L'utente apre l'allegato (3).

### DATI — cartelle cliniche
| # | Difesa | Tipo | Forza | Perché |
|---|---|---|---|---|
| 1 | DLP sull'EHR | In campo | 5 | Accessi anomali alle cartelle |
| 2 | Cartella civetta (honeypot) | Risposta | +5 | Durante un attacco ai dati |
| 3 | Crittografia del database | Effetto | — | I furti di cartelle fanno meno danno |

**Attacchi tipici:** Esfiltrazione dell'archivio (5), Alterazione delle cartelle (5), Consultazione delle cartelle (4).

---

## 2. Carte da giocare subito

| Carta | Quando usarla |
|---|---|
| Vulnerability Assessment, Penetration Test | All'inizio: scopri dove sei vulnerabile prima del Red |
| Patch management, Hardening | Appena conosci una falla: chiuderla vale più di qualsiasi difesa |
| Have I Been Pwned | Se l'area Persone è ancora coperta |
| Threat Intelligence | Quando non sai cosa sta preparando il Red |
| Piano di risposta agli incidenti | Nel round in cui il Red è vicino alla fase 7: +2 a tutto |
| Ricostruzione incidente | Quando il Red ha appena superato una fase: lo rimandi indietro |
| Notifica al Garante | Dopo ogni furto di dati: recuperi la sanzione |
| Comunicazione verificata | Quando un paziente sta per andarsene (Fiducia 1) |

---

## 3. Strategia per fase dell'attacco

### Fase 1-2: il Red studia e si prepara
Non puoi fermare la ricognizione passiva né l'armamento. Usa questo tempo per **scoprire e chiudere le falle** (Vulnerability Assessment, Patch, Hardening) e per mettere in campo le prime difese **Persone** e **Accessi**: i primi attacchi sono quasi sempre phishing e password.

### Fase 3-4: il primo accesso
Guarda la guida Kill Chain a sinistra: ti dice quali categorie il Red ha già sbloccato. Copri quelle con la difesa più forte che hai.

### Fase 5-6: il Red è dentro
Ora conta la **Ricostruzione incidente**: rimuovere una carta dalla catena del Red gli fa perdere il lavoro fatto. Rete e PC diventano le categorie più importanti.

### Fase 7: il danno
Gli attacchi finali sono forti (5-6). Preparati con **SIEM**, **Piano di risposta** e una carta Risposta in mano. Backup e Crittografia riducono i danni se qualcosa passa.

---

## 4. Errori comuni
- **Difesa della categoria sbagliata:** l'MFA (Accessi) non ferma l'exploit della VPN (Rete), anche se ha forza 5.
- **SIEM da solo:** è un supporto, senza una difesa in quella categoria non ferma niente.
- **Ignorare le falle note:** una falla aperta sblocca attacchi forti; chiuderla costa 2 Budget.
- **Spendere tutto subito:** tenere 1-2 Budget permette di pagare una carta Risposta durante il turno del Red.
