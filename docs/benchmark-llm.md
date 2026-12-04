# Benchmark LLM locale su Oracle ARM64 (`qwen2.5:0.5b` vs `qwen2.5:3b`)

Valutazione quantitativa riproducibile eseguita con [`cyber-range/bench_llm.py`](../cyber-range/bench_llm.py) sulla pipeline di produzione (`cyber-range/ai_advisor.py`) in data `2026-12-04T21:15:21Z`.

## Ambiente di misura

| Parametro | Valore |
|---|---|
| Architettura | `aarch64` (Oracle Cloud Always Free `VM.Standard.A1.Flex`, 4 OCPU ARM64, 24 GB RAM, solo CPU) |
| Runtime | Ollama (`num_thread=4`, `keep_alive=60m`, warmup escluso dalle statistiche) |
| Scenari | 8 stati di gioco realistici (4 Red: early recon, mid delivery, late impact, blocked pivot; 4 Blue: early defense, mid containment, critical revenue, incident response) × 2 modalità (`advise` + `choose_move`) |
| Modelli confrontati | `qwen2.5:0.5b` (ID `a8b0c5157701`, 397 MB Q4) vs `qwen2.5:3b` (ID `357c53fb659c`, 1.9 GB Q4) |

## Risultati misurati

| Modello | Advise media (s) | Advise p50 (s) | Advise p95 (s) | Formato 4/4 | Spiegazioni reali (no fallback) | Piano A ≠ B | Percorso valido | IA Avversaria p50 (s) | IA Avversaria p95 (s) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `qwen2.5:0.5b` | 5.04 | 5.2 | 5.5 | **12.5%** | **12.5%** | 100.0% | 100.0% | 3.2 | 3.6 |
| `qwen2.5:3b` | 18.32 | 19.3 | 22.5 | **87.5%** | **87.5%** | 100.0% | 100.0% | 10.3 | 11.3 |

### Dettaglio per scenario (latenze in secondi)

| Scenario | Lato | `0.5b` advise | `0.5b` choose_move | `3b` advise | `3b` choose_move |
|---|---|---:|---:|---:|---:|
| `R1-early-recon` | Red | 4.4 | 3.0 | 10.4 | 9.7 |
| `R2-mid-delivery` | Red | 5.2 | 3.3 | 19.3 | 10.1 |
| `R3-late-impact` | Red | 5.3 | 3.6 | 21.5 | 11.0 |
| `R4-blocked-pivot` | Red | 5.5 | 2.9 | 20.3 | 11.3 |
| `B1-early-defense` | Blue | 5.0 | 3.2 | 22.5 | 10.2 |
| `B2-mid-containment` | Blue | 4.5 | 3.2 | 16.3 | 10.3 |
| `B3-critical-revenue` | Blue | 5.1 | 2.9 | 19.2 | 10.8 |
| `B4-incident-response` | Blue | 5.3 | 3.1 | 17.1 | 9.3 |

## Discussione (trade-off qualità / latenza su hardware Always Free)

1. **Salto di qualità strutturale (`+75` punti percentuali):** su un prompt multi-vincolo in italiano (4 campi strutturati + 2 percorsi della Cyber Kill Chain + telemetria HexStrike), `qwen2.5:0.5b` rispetta tutte le chiavi e genera motivazioni non di fallback solo nel **12.5%** degli scenari, mentre `qwen2.5:3b` raggiunge l'**87.5%** (**7×** di incremento).
2. **Garanzia di legalità del parser ibrido:** grazie alla separazione fra pianificatore deterministico (`src/engine/planner.ts`) e selezione guidata dell'LLM, entrambi i modelli mantengono **100%** di mosse legali distinte (`Piano A ≠ B`) e **100%** di scelte di percorso valide.
3. **Sostenibilità operativa a costo 0 €:** `qwen2.5:3b` gira interamente su CPU ARM64 Always Free con latenza `p50 = 19.3s` per l'analisi strategica completa (usata on-demand nel tab *AI Coach*) e `p50 = 10.3s` per la modalità sperimentale di IA avversaria generativa (timeout client impostato a `20s` con fallback automatico all'euristica).

## Verifica sicurezza e isolamento (`verify-isolation.sh`)

Eseguita sulla stessa VM (`2026-12-04T21:09:58Z`): **5/5 PASS, 0 FAIL**.

- `[PASS] T1`: `breach-kali` raggiunge `bersaglio` (`HTTP 302`) e ha zero uscita Internet (`internal: true`).
- `[PASS] T2`: `breach-hexstrike` raggiunge `bersaglio` (`HTTP 302`) e ha zero uscita Internet (`internal: true`).
- `[PASS] T3`: `ban-red` blocca realmente sia `kali` sia `hexstrike` (`iptables DROP`), `unban-red` ripristina entrambi.
- `[PASS] T4`: token enforcement verificato (`HTTP 403` su `:7683`, `:7684`, `:7685` con token errato).
- `[PASS] T5`: porta `:8888` (HexStrike) vincolata a `127.0.0.1` / `tailscale0` e non esposta su Tailscale Funnel.
