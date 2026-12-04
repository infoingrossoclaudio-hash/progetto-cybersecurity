# Documentazione di BREACH

BREACH è un gioco di carte didattico sulla sicurezza informatica in ambito sanitario: un **Red Team** attacca la Clinica Santa Venera seguendo la Cyber Kill Chain, un **Blue Team** la difende. Ogni carta corrisponde a una tecnica reale, mappata su MITRE ATT&CK, e il gioco può essere collegato a un laboratorio vero (Kali Linux contro un bersaglio vulnerabile) in una rete isolata.

Questa cartella è la documentazione tecnica e didattica del progetto. Viene aggiornata **insieme a ogni modifica del codice**, nello stesso commit, così descrive sempre la versione presente nel repository.

## Indice

| Documento | Contenuto |
|---|---|
| [panoramica.md](panoramica.md) | Obiettivi didattici, a chi si rivolge, come si gioca in sintesi |
| [architettura.md](architettura.md) | Tecnologie, struttura del codice, motore di gioco, online, report PDF |
| [profilo-clinica.md](profilo-clinica.md) | Perché ogni partita è diversa: falle, situazione di partenza, punti forti e deboli della clinica |
| [ai-coach.md](ai-coach.md) | L'AI Coach: percorsi della Kill Chain calcolati dal motore e consigli dell'LLM locale |
| [laboratorio.md](laboratorio.md) | Il laboratorio reale (Kali, bersaglio DVWA, postazione SOC) e la sua sicurezza |
| [CHANGELOG.md](CHANGELOG.md) | Storia delle modifiche, giorno per giorno |

Documenti già presenti nella radice del progetto:

- [regolamento.md](../regolamento.md): regole complete (v4), elenco carte e mappa MITRE ATT&CK.
- [manuale_red.md](../manuale_red.md) e [manuale_blue.md](../manuale_blue.md): guide per i due ruoli.
- [lab/](../lab/) e [cyber-range/](../cyber-range/): istruzioni operative dei due laboratori.

## Regola di manutenzione

Ogni commit che cambia il comportamento del gioco, dell'AI Coach o del laboratorio deve:

1. aggiornare il documento di questa cartella che descrive la parte toccata;
2. aggiungere una voce in [CHANGELOG.md](CHANGELOG.md) con data e cosa cambia per chi gioca.
