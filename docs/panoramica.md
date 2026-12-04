# Panoramica

## Obiettivo didattico

BREACH vuole far capire **come si svolge davvero un attacco informatico a un'organizzazione sanitaria** e come lo si contrasta, senza richiedere conoscenze tecniche iniziali. Ogni mossa del gioco:

- corrisponde a una fase della **Cyber Kill Chain** (dalla ricognizione all'azione finale sui dati);
- è collegata a una tecnica o mitigazione **MITRE ATT&CK** reale;
- mostra in un terminale simulato (o reale, se c'è il laboratorio) i comandi che un attaccante o un difensore userebbe.

Lo scenario è la **Clinica Santa Venera**: pazienti con cartelle cliniche, un portale web, una rete interna, fornitori esterni, dispositivi IoT e personale. Il danno non è astratto: gli attacchi riusciti fanno perdere fiducia ai pazienti e fatturato alla clinica.

## I due ruoli

| | Red Team | Blue Team |
|---|---|---|
| Obiettivo | Raggiungere i punti attacco del proprio livello, o portare il fatturato a zero | Resistere 10 round |
| Risorse | Risorse a ogni round (dipendono dal livello) | 5 Budget a ogni round |
| Cosa usa | L'albero della Kill Chain: ogni carta riuscita sblocca le successive | Una mano di carte di prevenzione, rilevamento e risposta |
| Cosa non vede | Le difese coperte del Blue, le falle non ancora esplorate, i punti forti della clinica non ancora scoperti | Le falle che non ha analizzato, le mosse future del Red |

Regola centrale: **una difesa ferma un attacco della stessa categoria se ha forza uguale o maggiore**. Le categorie sono sei: Rete, Web, Accessi, Persone, PC, Dati. Il dettaglio è in [regolamento.md](../regolamento.md).

## Livelli

Il livello è il tipo di attaccante (Threat Agent): Script kiddie (facile), Criminalità organizzata (normale), APT (difficile). Cambiano risorse per round, punti necessari per vincere e numero di attacchi per round.

## Modalità di gioco

- **Contro l'IA**, scegliendo il ruolo.
- **Due giocatori sullo stesso schermo**.
- **Online** con una lobby a codice (chi crea la partita fa da server).
- **Tutorial** guidato alla prima partita.

## Strumenti didattici in partita

- **Guida della Kill Chain**: in che fase sei e quali sono le prossime.
- **Mossa consigliata** con spiegazione del perché (modalità con consigli).
- **AI Coach (Qwen 2.5 3B + HexStrike AI)**: due Kill Chain complete calcolate sul momento, consigli strategici del modello linguistico locale (`qwen2.5:3b`) e integrazione con **HexStrike AI** (come attaccante reale su `bersaglio` quando giochi **Blue vs AI**, e come consigliere offensivo con telemetria e sonde reali al fianco di Qwen quando giochi **Red**). Vedi [ai-coach.md](ai-coach.md) e [laboratorio.md](laboratorio.md).
- **Profilo della clinica**: punti forti e deboli diversi a ogni partita. Vedi [profilo-clinica.md](profilo-clinica.md).
- **Matrice MITRE ATT&CK** aggiornata durante la partita.
- **Report PDF** a fine partita con tutta la Kill Chain, le difese e i comandi dei terminali.
- **App simulate**: terminale Kali, browser con il sito della clinica, posta di phishing, SIEM, schermata di riscatto.
