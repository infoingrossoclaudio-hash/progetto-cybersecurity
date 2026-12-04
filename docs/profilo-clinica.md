# Profilo della clinica e situazione di partenza

Ogni partita di BREACH è diversa per tre motivi, tutti derivati dal seed della partita (al momento della creazione è l'ora corrente, quindi cambia sempre):

1. **Le falle**: ogni area della clinica nasconde una falla diversa oppure è sicura (circa mille combinazioni). Era già così dalle regole v4.
2. **La situazione di partenza**: il Red parte conoscendo già una falla, il Blue un'area (vedi sotto).
3. **Il profilo della clinica**: due punti forti e un punto debole che cambiano la forza degli attacchi.

## Perché

Senza variabilità, una volta trovata la Kill Chain "migliore" la si ripeterebbe in ogni partita. Nella realtà invece **ogni organizzazione è diversa**: un ospedale ha il personale formato contro il phishing ma server non aggiornati, un altro ha l'autenticazione a più fattori ma il portale web trascurato. Un attaccante deve prima capire chi ha davanti.

Per questo a ogni partita la Clinica Santa Venera riceve un **profilo**: **due punti forti e un punto debole**, in ambiti diversi. Il profilo modifica la forza degli attacchi che tocca e quindi cambia quale Kill Chain conviene.

## Come funziona

- Il profilo è estratto all'inizio della partita in base al seed: la stessa partita ha sempre lo stesso profilo (utile per riprodurre e confrontare).
- Un **punto forte** abbassa la forza degli attacchi colpiti; un **punto debole** la alza.
- Se la forza di un attacco scende a 0, l'attacco **va a vuoto anche senza nessuna carta difesa**: è la clinica stessa a resistere ("il personale non ci casca").
- Il **Blue** conosce il profilo della propria clinica fin dall'inizio.
- Il **Red** no. Lo scopre in due modi:
  - con la **ricognizione giusta** (ad esempio l'OSINT sui social rivela che il personale è formato o sotto pressione);
  - **a sue spese**, quando prova un attacco influenzato da una caratteristica che non conosceva.

Così la fase di ricognizione ha un valore concreto: chi la salta rischia di sprecare risorse su attacchi destinati a fallire.

## Le caratteristiche

### Punti forti

| Caratteristica | Effetto nel gioco | Rivelata da | Mitigazione MITRE |
|---|---|---|---|
| Personale formato contro il phishing | Phishing massivo, spear phishing, allegato aperto: forza −2 | theHarvester, OSINT sui social, telefonata esplorativa | M1017 User Training |
| Autenticazione a più fattori (MFA) | Tutti gli attacchi Accessi: forza −2 | Have I Been Pwned, OpenVAS/Nessus | M1032 Multi-factor Authentication |
| Aggiornamenti installati ogni mese | Exploit VPN, exploit plugin WordPress, SQL injection: forza −2 | Nmap, WPScan, Nikto, OpenVAS/Nessus | M1051 Update Software |
| Rete divisa per reparti | Movimento laterale, beacon HTTPS, DNS tunneling: forza −2 | Shodan, Nmap | M1030 Network Segmentation |
| Badge e vigilanza in corsia | Tailgating, USB in sala d'attesa, PC sbloccato: forza −2 | Sopralluogo finto paziente | — |
| Antivirus EDR su tutti i PC | Tutti gli attacchi PC: forza −1 | OpenVAS/Nessus | M1040 Behavior Prevention on Endpoint |

### Punti deboli

| Caratteristica | Effetto nel gioco | Rivelata da |
|---|---|---|
| Personale stanco e sotto organico | Tutti gli attacchi Persone: forza +1 | OSINT sui social, telefonata esplorativa |
| PC di reparto con sistema obsoleto | Tutti gli attacchi PC: forza +1 | Nmap, OpenVAS/Nessus |
| Portale web gestito da un fornitore poco attento | Tutti gli attacchi Web: forza +1 | urlscan.io, Dirb, WPScan, Nikto |
| Password condivise tra colleghi | Tutti gli attacchi Accessi: forza +1 | Have I Been Pwned, telefonata esplorativa |

Due caratteristiche della stessa partita non toccano mai lo stesso ambito (ad esempio non escono insieme "personale formato" e "personale stanco").

## Dove si vede nel gioco

- Tab **AI COACH** e tab **FASI KILLCHAIN**: riquadro "Profilo della clinica". Il Red vede solo ciò che ha scoperto e quante caratteristiche restano da scoprire.
- **Cronologia mosse**: per il Blue il profilo all'inizio, per il Red ogni scoperta con la spiegazione del corrispettivo reale.
- Quando un attacco va a vuoto per il profilo, il registro lo dice esplicitamente ("Attacco a vuoto: … personale formato contro il phishing").

## Effetto misurato

Simulazione di 800 partite per livello, IA contro IA, con e senza profilo (2026-12-04):

| Livello | Red vince senza profilo | Red vince con profilo | Catena d'attacco più frequente, senza profilo | con profilo |
|---|---|---|---|---|
| Script kiddie | 31,9% | 30,8% | 26% delle partite | 19% |
| Criminalità organizzata | 44,9% | 47,5% | 24% | 17% |
| APT | 59,9% | 58,9% | 47% | 34% |

Il bilanciamento resta quasi invariato, mentre la Kill Chain più usata si ripete molto meno spesso: le partite sono più varie.

## Situazione di partenza

Prima di questa modifica tutte le partite iniziavano allo stesso modo per chi guardava lo schermo: sei aree coperte, nessuna informazione. Ora:

- il **Red** parte conoscendo **una falla vera**, scelta a caso tra le aree vulnerabili. Il registro dice da dove arriva, con una fonte diversa per area (un forum di sicurezza per il sito, un elenco di indirizzi venduto sul dark web per la rete, un ex dipendente per il personale, un broker di accessi iniziali per i fornitori...);
- il **Blue** parte conoscendo **un'altra area**, grazie all'audit dell'anno precedente: può essere una falla ancora da correggere oppure un'area già sicura.

Il Blue non sa quale falla conosce il Red. È quello che succede nella realtà: molti attacchi partono da informazioni già in circolazione, e il difensore ha una visione parziale della propria superficie d'attacco.

Effetto misurato insieme al profilo (800 partite per livello, 2026-12-04): Red vince 30,5% (Script kiddie), 49,3% (Criminalità organizzata), 58,3% (APT); la catena d'attacco più frequente scende al 18%, 15% e 36% delle partite.

## Codice

- Definizioni ed estrazione: `src/engine/condizioni.ts`
- Applicazione alla forza degli attacchi: `forzaAttacco` in `src/engine/rules.ts`
- Scoperta da parte del Red e attacco "a vuoto": `src/engine/reducer.ts`
- Cosa vede ciascuno: `src/engine/vista.ts` (`condizioni`, `condizioniNascoste`)
- Situazione di partenza: `indiziDiPartenza` in `src/engine/reducer.ts` (disattivabile con `indiziIniziali: false` in `creaStato`, usato nei test delle regole)
- Test: `tests/condizioni.test.ts`
