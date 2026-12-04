# BREACH — Documentazione tecnica

Riferimento tecnico del progetto BREACH: simulatore a carte Red Team / Blue Team su un'organizzazione sanitaria fittizia (Clinica Santa Venera), con motore deterministico, avversario automatico, pianificatore della Cyber Kill Chain, LLM locale e laboratorio reale containerizzato.

La documentazione è versionata con il codice: ogni commit che modifica comportamento, interfacce o infrastruttura aggiorna il documento corrispondente e [CHANGELOG.md](CHANGELOG.md).

## Indice

| Documento | Contenuto |
|---|---|
| [architettura.md](architettura.md) | Stack, moduli, dipendenze, flusso dati, build e deploy |
| [motore.md](motore.md) | Modello dati, macchina a stati, azioni e precondizioni, risoluzione, RNG, informazione nascosta |
| [profilo-clinica.md](profilo-clinica.md) | Variabilità per partita: estrazione delle falle, situazione di partenza, profilo della clinica |
| [ai-coach.md](ai-coach.md) | Pianificatore della Kill Chain (algoritmo, punteggio, complessità) e servizio LLM (API, prompt, parser) |
| [online.md](online.md) | Multigiocatore peer-to-peer: topologia, protocollo dei messaggi, modello di fiducia |
| [laboratorio.md](laboratorio.md) | Cyber range Docker: topologia di rete, isolamento, bridge carte→comandi, API |
| [riproduzione.md](riproduzione.md) | Guida Artifact Evaluation: versioni fissate, setup da zero, verifica sicurezza, export JSON |
| [benchmark-llm.md](benchmark-llm.md) | Benchmark misurato su Oracle ARM64 (`qwen2.5:0.5b` vs `qwen2.5:3b`) |
| [protocollo-valutazione.md](protocollo-valutazione.md) | Protocollo User Study (RQ1–RQ4, Pre/Post-Test, SUS, analisi statistica, etica) |
| [test.md](test.md) | Strategia di verifica: test unitari, simulazione Monte Carlo, metriche di bilanciamento |
| [panoramica.md](panoramica.md) | Sintesi del gioco e degli obiettivi didattici (contesto per i documenti tecnici) |
| [CHANGELOG.md](CHANGELOG.md) | Storia delle modifiche |

Documenti di gioco nella radice: [regolamento.md](../regolamento.md) (regole v4, carte, mappa MITRE ATT&CK), [manuale_red.md](../manuale_red.md), [manuale_blue.md](../manuale_blue.md).

## Convenzioni

- Percorsi di file relativi alla radice del repository (`src/engine/rules.ts`).
- Identificatori come nel codice (`GameState`, `applica`, `forzaAttacco`).
- Le carte sono indicate con il loro id: `K<fase>-<nn>` per il Red (fasi 1-7 della Kill Chain), `BP-`/`BD-`/`BR-` per il Blue (Prevenzione, Rilevamento, Risposta).
- Le falle con il loro `sim_id` (`WEB-1`, `RETE-2`, …); `SAFE` indica un'area senza falla.
- I valori numerici citati (costanti, percentuali) si riferiscono alla versione del commit in cui il documento è stato aggiornato.
