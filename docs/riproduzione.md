# Riprodurre l'ambiente e gli esperimenti (Artifact Evaluation)

Guida passo-passo per riprodurre l'intero artefatto BREACH (client web, motore deterministico, cyber range Docker isolato, HexStrike AI, Ollama `qwen2.5:3b`) e verificare in modo indipendente sicurezza, isolamento e prestazioni.

Le versioni e i digest SHA256 esatti dell'ambiente di riferimento sono tracciati in [`cyber-range/ARTIFACT-VERSIONS.md`](../cyber-range/ARTIFACT-VERSIONS.md).

## 1. Requisiti

| Componente | Requisito minimo | Ambiente di valutazione |
|---|---|---|
| Client / Test | Node.js ≥ 20, npm ≥ 10 | Node 22, Vitest 3 |
| Cyber Range + LLM | Linux `arm64` o `amd64`, ≥ 4 vCPU, ≥ 8 GB RAM (24 GB consigliati per 3B + MSF), ≥ 25 GB disco, Docker Engine ≥ 24 + Compose v2 | Ubuntu 22.04 `aarch64`, 4 OCPU ARM64, 24 GB RAM, 100 GB disco, Docker 29.10.1 (Oracle Always Free A1.Flex) |
| Esposizione opzionale | Tailscale (Funnel + Serve) oppure accesso locale `127.0.0.1` | Tailscale Funnel su 443 + Serve privato su 8888 |

## 2. Clone e verifica del motore di gioco (locale)

```bash
git clone https://github.com/infoingrossoclaudio-hash/progetto-cybersecurity.git
cd progetto-cybersecurity
# Per l'esatta revisione citata nell'articolo:
# git checkout v1.0-paper

npm ci
npm run build
npm test
```

Risultato atteso: build Vite/TypeScript senza errori e tutti i file di test verdi (`rules`, `condizioni`, `mitre`, `report`, `terminal`, `telemetry`, `balance` con 4500 partite simulate).

## 3. Avvio del Cyber Range isolato + HexStrike AI

Sulla VM Linux:

```bash
cd cyber-range
printf 'TTYD_USER=studente\nTTYD_PASS=breach\n' > .env

# 1. Stack base (Kali, DVWA, Blue SOC, proxy socat su 127.0.0.1:7681-7684)
sudo docker compose up -d --build

# 2. Overlay HexStrike AI (commit SHA fissato in Dockerfile.hexstrike, proxy su 127.0.0.1:8888)
sudo docker compose -f docker-compose.yml -f docker-compose.hexstrike.yml up -d --build
```

Inizializzazione unica del database DVWA (da dentro la rete `lab`):

```bash
sudo docker exec breach-kali python3 -c '
import http.cookiejar, re, urllib.parse, urllib.request
cj = http.cookiejar.CookieJar()
op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
html = op.open("http://bersaglio/setup.php", timeout=10).read().decode("utf-8", "ignore")
m = re.search(r"user_token'\'' value='\''([^'\'']+)", html)
if m:
    data = urllib.parse.urlencode({"create_db": "Create / Reset Database", "user_token": m.group(1)}).encode()
    op.open("http://bersaglio/setup.php", data=data, timeout=15)
    print("DVWA DB inizializzato")
'
```

## 4. Avvio Ollama (`qwen2.5:3b`) e servizio `breach-ai`

```bash
cd cyber-range
OLLAMA_MODEL=qwen2.5:3b OLLAMA_THREADS=4 bash deploy/setup-ai.sh
```

Per confrontare anche la baseline usata nel benchmark:

```bash
ollama pull qwen2.5:0.5b
```

## 5. Verifica automatizzata di sicurezza e isolamento

Lo script [`cyber-range/tests/verify-isolation.sh`](../cyber-range/tests/verify-isolation.sh) controlla 5 invarianti di sicurezza ripetibili:

```bash
bash cyber-range/tests/verify-isolation.sh
```

| Test | Proprietà verificata | Esito atteso |
|---|---|---|
| `T1` | `breach-kali` raggiunge `bersaglio` e non raggiunge Internet (`internal: true`) | `PASS` |
| `T2` | `breach-hexstrike` raggiunge `bersaglio` e non raggiunge Internet (`internal: true`) | `PASS` |
| `T3` | `ban-red` blocca realmente sia `kali` sia `hexstrike` (`blocked: true`), `unban-red` ripristina | `PASS` |
| `T4` | Token errato su `:7683`, `:7684`, `:7685` restituisce `HTTP 403` | `PASS` |
| `T5` | Porta `:8888` legata solo a `127.0.0.1` e assente da Tailscale Funnel | `PASS` |

## 6. Riproduzione del benchmark LLM (`0.5b` vs `3b`)

```bash
python3 cyber-range/bench_llm.py --models qwen2.5:0.5b qwen2.5:3b --out /tmp/bench-llm.json
```

I risultati misurati sulla VM ARM64 di riferimento sono documentati in [benchmark-llm.md](benchmark-llm.md).

## 7. Raccolta telemetria sperimentale (Export JSON)

Al termine di ogni partita, nella schermata finale (`VictoryOverlay`) il pulsante **ESPORTA DATI (JSON)** salva un file anonimo `breach-telemetry-seed-<seed>-<data>.json` (`schemaVersion: "1.0"`) contenente:

- configurazione (`seed`, `playMode`, `humanSide`, `aiDifficulty`, `aiOpponentMode`, `threatAgent`, `simplifiedMode`);
- esito (`winner`, `cause`, `totalRounds`, `finalFatturato`, `finalRedPoints`, `durationSec`, `avgMoveIntervalSec`);
- metriche AI Coach (`queriesTotal`, `model`, `avgLatencySec`, `recommendationsEvaluated`, `recommendationsFollowed`, `adherenceRate`);
- metriche HexStrike (`probesTotal`, `probesAiAttacker`, `probesRedAdvisor`, `probesBlockedByBlue`, `blockRate`, `toolsUsed`);
- metriche IA avversaria LLM (`turnsTotal`, `fallbackTurns`, `avgDecisionSec`);
- copertura MITRE ATT&CK (`redTechniques`, `blueMitigations`), profilo clinica e sequenza completa deterministica `actions[]`.
