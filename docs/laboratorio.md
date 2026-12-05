# Laboratorio (cyber range)

File: `cyber-range/docker-compose.yml`, `docker-compose.hexstrike.yml`, `Dockerfile.kali`, `Dockerfile.blue`, `Dockerfile.hexstrike`, `bridge.py`, `login.sh`, `deploy/`. Variante VirtualBox (Kali + Metasploitable 2) in `lab/`, non collegata al gioco.

## Servizi

| Servizio | Immagine | Rete | Porte interne | Funzione |
|---|---|---|---|---|
| `kali` | build `Dockerfile.kali` (kali-rolling) | `lab` | 7681 ttyd, 7683 bridge | Red Team: nmap, hydra, sqlmap, nikto, dirb, whatweb, metasploit-framework, wordlists |
| `db` | `mariadb:11` | `lab` | 3306 | Database MariaDB isolato per DVWA (abilita le challenge SQLi reali) |
| `target` | `ghcr.io/digininja/dvwa:latest` | `lab` (alias `bersaglio`) | 80 | Applicazione web vulnerabile collegata a `db` |
| `blue` | build `Dockerfile.blue` (kali-rolling) | `network_mode: service:target` | 7682 ttyd, 7684 bridge | SOC: tshark, tcpdump, iptables; script `soc-http`, `soc-net`, `soc-status`, `ban-red`, `unban-red` |
| `proxy` | `alpine/socat` | `lab` + `host_bridge` | 7681, 7683 | Inoltro verso `kali` |
| `proxy-blue` | `alpine/socat` | `lab` + `host_bridge` | 7682, 7684 | Inoltro verso `bersaglio` (namespace condiviso con `blue`) |

Capacità aggiuntive: `NET_ADMIN`, `NET_RAW` per `kali` e `blue` (scansioni raw e regole iptables). Politica di riavvio: `unless-stopped`.

## Topologia di rete

```mermaid
graph TB
  subgraph VM[VM Ubuntu 22.04]
    subgraph lab[rete lab — internal: true]
      K[kali]
      subgraph ns[namespace di rete di target]
        T[target / DVWA]
        BL[blue / SOC]
      end
      P[proxy]
      PB[proxy-blue]
    end
    subgraph hb[rete host_bridge]
      P
      PB
    end
    L[127.0.0.1:7681-7684]
    AI[ai_advisor.py :7685 + Ollama :11434]
  end
  P --> L
  PB --> L
  L --> TS[Tailscale Funnel / Cloudflare Tunnel HTTPS]
  AI --> TS
  K -->|attacchi| T
  BL -.->|vede il traffico, iptables| T
```

### Isolamento

- `lab` è una rete bridge Docker con `internal: true`: nessuna route di default e nessun NAT verso l'interfaccia esterna. I container su `lab` comunicano solo tra loro.
- Ogni rete Docker è un bridge Linux; un container collegato a *n* reti ha *n* interfacce veth (`eth0`, `eth1`, …) con indirizzi in sottoreti distinte. Solo i due proxy sono dual-homed.
- I proxy eseguono `socat TCP-LISTEN:<porta> → TCP:<host>:<porta>` su porte fisse: non instradano pacchetti IP, quindi non offrono a `kali` un'uscita verso Internet.
- Le porte sono pubblicate solo su `127.0.0.1` della VM. L'esposizione esterna passa da un tunnel HTTPS in uscita (nessuna porta in ingresso aperta).
- ttyd richiede utente e password (`TTYD_USER`, `TTYD_PASS`).
- Il proxy esiste perché su Docker 28+ le reti `internal` non pubblicano porte sull'host.

### Separazione Red / Blue su una sola VM

- Immagini e strumenti distinti; la variabile `BREACH_TEAM` (`RED`/`BLUE`) determina banner, sessione tmux (`lab`/`blue`), porta del bridge e mappa dei comandi.
- `blue` condivide il namespace di rete di `target` (`network_mode: "service:target"`): stessa interfaccia, stesso IP, stesse regole iptables. Il SOC osserva il traffico in arrivo al bersaglio e può applicare `iptables -I INPUT -s <ip kali> -j DROP` (`ban-red`).

## Bridge carte → comandi (`bridge.py`)

Server HTTP (stdlib) avviato in ogni container accanto a ttyd. Riceve l'id della carta giocata e digita il comando corrispondente nella sessione tmux mostrata dal terminale web (`tmux send-keys`).

### API

| Metodo | Corpo | Effetto | Risposta |
|---|---|---|---|
| `GET /` | — | Stato | `{ok, team, session}` |
| `POST /` | `{token, cardId}` | Esegue il comando della carta | `{ok, team, cardId, cmd}` |
| `POST /` | `{token, action: "clear"}` | `Ctrl-C`, pulizia schermo e storico; per Blue anche `iptables -F INPUT` | `{ok, team, action}` |
| `POST /` | `{token, action: "capture"}` | `tmux capture-pane -S -400` | `{ok, team, action, output}` |
| `POST /` (Blue) | `{token, action: "verify_firewall"}` | Verifica regole reali `iptables -S INPUT` (`DROP` su `kali`/`hexstrike`) | `{ok, verified, blockedIps, detail}` |
| `POST /` (Red) | `{token, action: "verify_recon", answer}` | Confronta `answer` col banner HTTP reale di `http://bersaglio/` | `{ok, verified, detail}` |
| `POST /` (Red) | `{token, action: "verify_sqli", answer}` | Valida `answer` contro gli utenti non-admin reali estratti da DVWA SQLi | `{ok, verified, detail}` |

### Architettura Closed-Loop (`lab ↔ gioco`)

Nel pannello **SFIDE** del terminale (`CyberTerminal.tsx`), le verifiche reali sul cyber range producono effetti deterministici diretti nel motore di partita (`LAB_CHALLENGE_VERIFIED`, una volta per sfida a partita, riproducibili nel replay, nel PDF e nel JSON di telemetria):

1. **Blue — Contenimento Firewall (`BLUE_FIREWALL_ACTIVE`):** verificando una regola `iptables DROP` reale (`ban-red`) → **+1 Budget**, area `RETE` rivelata e **+1 Difesa permanente** su `RETE` e `WEB`.
2. **Red — Ricognizione reale (`RED_RECON_VERIFIED`):** validando la versione reale di Apache su `bersaglio` → **+1 Risorsa** e falla `WEB` rivelata.
3. **Red — Challenge SQL Injection DVWA (`RED_DVWA_SQLI`):** estraendo un utente non-admin reale dalla tabella `users` di DVWA (`security=low`) → **+2 Risorse**, falla `WEB` rivelata e **+1 Forza permanente** agli attacchi `WEB`.

Corpo ≤ 4 KiB, `cardId` troncato a 16 caratteri, token = `TTYD_PASS`. L'id della carta non viene mai interpolato in un comando: seleziona solo una voce di una mappa fissa.

### Mappa Red (estratto)

| Carta / fase | Comando |
|---|---|
| K1-01..04 | `nmap -sn <subnet>` |
| K1-08 | `dig +short bersaglio && nmap -sn <subnet>` |
| K1-09 | `nmap -A -p 80,443,22,445 bersaglio` |
| K1-10 | `timeout 8 dirb http://bersaglio <small.txt> -S -r` (ripiego `whatweb -v` se manca la wordlist) |
| K1-11 | `whatweb -v http://bersaglio` |
| K1-12 | `nikto -h http://bersaglio -Tuning 1 -maxtime 12s` |
| altre K1 | `nmap -sn <subnet> && whatweb http://bersaglio` |
| K2 | `msfconsole -q -x 'search name:http_version; exit'` |
| K3 | `curl -sI http://bersaglio/login.php` |
| K4 | `msfconsole … auxiliary/scanner/http/http_version … RHOSTS bersaglio` |
| K5 | `nmap --script http-headers,http-title -p 80 bersaglio` |
| K6 | `ping -c 3 bersaglio` |
| K7 | `curl` con codice HTTP e tempo di risposta |

`<subnet>` è la /24 di `bersaglio`, risolta in Python. Tutti i bersagli sono interni alla rete `lab`.

### Mappa Blue

| Carte | Comando |
|---|---|
| BP-04, BP-05, BR-01, BR-02 | `ban-red` (DROP dell'IP di kali) |
| BR-05, BR-06 | `unban-red` (flush di INPUT) |
| altre | `soc-status` (IP di kali, regole iptables, connessioni sulla porta 80) |

### Integrazione nel client

`CyberTerminal.tsx` incorpora i terminali in iframe e invia `POST {cardId}` al bridge del proprio lato solo per le carte effettivamente eseguibili da riga di comando (`KALI_CLI_RED_CARDS` per il Red: es. `nmap`, `curl`, `sqlmap`, `nikto`, `wpscan`, `dirb`, `whois`); le carte non-CLI (documenti con macro, phishing, OSINT su browser, attacchi fisici) aggiornano lo stato di gioco e aprono la relativa schermata simulata in `AppScreens.tsx` (inclusi i facsimili **Shodan**, **Have I Been Pwned** e **Referto `.docm`**) senza sporcare il terminale Kali. I riquadri di stato/spiegazione in calce al terminale (`lastTriggered`, `liveStatus`) sono filtrati per `viewerSide` (con reset automatico al cambio lato) e il banner `hexAttack` mostrato al Blue in `vs_ai` segnala solo alert IDS/SOC generici (`SENSORE IDS` / `FIREWALL BLU`), così da non esporre né le difese nascoste del Blue né i dettagli/output delle carte d'attacco del Red. Inoltre `bridge.py` espone `action: "check_login"` (`tmux list-clients`) e `GameBoard.tsx` blocca il gioco delle carte finché il giocatore (Red o Blue) non effettua il login (`breach`) nel terminale live (o conferma manualmente in modalità offline). Indirizzi:

| Configurazione | Terminale Red / Blue | Bridge Red / Blue |
|---|---|---|
| Locale | `http://localhost:7681` / `:7682` | `:7683` / `:7684` |
| Pubblicata | `https://<lab>/` / `https://<lab>/blue/` | `https://<lab>/api/red` / `https://<lab>/api/blue` |

A fine partita il client richiede `capture` a entrambi i bridge e include la trascrizione nel report PDF.

## Deploy

| Script | Funzione |
|---|---|
| `deploy/setup.sh` | Installa Docker, clona il repository, genera la password, `docker compose up -d --build` |
| `deploy/tunnel.sh` | Cloudflare quick tunnel in sessione tmux `tunnel` |
| `deploy/setup-ai.sh` | Installa Ollama, scarica il modello, crea il servizio `breach-ai`, pubblica `/api/ai` con Tailscale Funnel |
| `deploy/setup-hexstrike.sh` | Avvia l'overlay `docker-compose.hexstrike.yml`, verifica l'isolamento `internal: true` e pubblica `:8888` solo sul Tailscale privato (`tailscale serve`) |

Requisiti: Ubuntu 22.04 `amd64` o `arm64` (es. Oracle Always Free A1.Flex 4 OCPU / 24 GB RAM); ≥ 4 GB RAM con Metasploit (la build di `metasploit-framework` su 2 GB esaurisce la memoria).

## HexStrike AI (overlay MCP opzionale, solo rete privata)

File: `cyber-range/Dockerfile.hexstrike`, `cyber-range/docker-compose.hexstrike.yml`, `cyber-range/deploy/setup-hexstrike.sh`.

Permette di affiancare al Red Team manuale un agente **AI Red Team** guidato da un client MCP (es. Claude Desktop / Claude Code) che orchestra strumenti reali (`nmap`, `nikto`, `dirb`, `gobuster`, `ffuf`, `sqlmap`, `hydra`, `whatweb`, opzionalmente `metasploit-framework` con `--build-arg WITH_MSF=1`) contro il bersaglio interno `bersaglio`.

### Servizi aggiuntivi (overlay)

| Servizio | Immagine | Rete | Porta interna | Funzione |
|---|---|---|---|---|
| `hexstrike` | build `Dockerfile.hexstrike` (`kali-rolling` arm64/amd64) | `lab` (`internal: true`) | `8888` | Server API `hexstrike_server.py` (`0x4m4/hexstrike-ai`) + strumenti nativi |
| `proxy-hexstrike` | `alpine/socat` | `lab` + `host_bridge` | `8888` → `127.0.0.1:8888` | Inoltro TCP locale verso `hexstrike` |

### Modello di sicurezza a 4 livelli

`hexstrike_server.py` ascolta su `0.0.0.0:8888` senza autenticazione applicativa integrata; per evitare qualunque rischio di esecuzione remota non autorizzata:

1. **Isolamento di rete (`internal: true`):** `breach-hexstrike` è collegato solo a `lab`; non ha route verso Internet e può raggiungere solo `bersaglio` e gli altri container interni.
2. **Bind su loopback:** `proxy-hexstrike` pubblica `:8888` solo su `127.0.0.1` della VM (inaccessibile dall'IP pubblico della VM).
3. **Solo canale privato (mai Tailscale Funnel):** l'accesso dal client MCP sul PC del ricercatore passa esclusivamente da `tailscale serve --bg --https=8888 http://127.0.0.1:8888` (raggiungibile solo dai dispositivi autenticati nella tailnet privata) oppure da un tunnel SSH locale (`ssh -N -L 8888:127.0.0.1:8888 ubuntu@<IP_VM>`).
4. **Contromisura Blue Team:** in `Dockerfile.blue`, `soc-status` elenca sia `kali` sia `hexstrike`, e `ban-red` applica `iptables DROP` su entrambi (o su un IP specifico `ban-red <IP>`), consentendo al SOC di osservare e bloccare in diretta anche l'AI Red Team.

### Integrazione in partita tramite `/api/ai` (bridge sicuro)

Oltre all'uso diretto via MCP privato, `ai_advisor.py` integra HexStrike nel gioco tramite una mappa fissa lato server (nessun comando o target libero dal browser, bersaglio sempre bloccato su `bersaglio` nella rete `internal: true`):

- **Blue vs AI (HexStrike come attaccante Red):** in modalità `vs_ai` dal lato Blue, le carte Red giocate dall'IA attivano sonde reali di HexStrike contro `bersaglio`. Nel terminale Blue si può osservare il traffico reale e bloccare anche HexStrike con `ban-red` (rilevato e mostrato nel banner del terminale).
- **Red (HexStrike come consigliere al fianco di Qwen):** nel tab `AI COACH`, accanto alla pianificazione Kill Chain di Qwen (`qwen2.5:3b`), HexStrike fornisce analisi della superficie (`analyze-target` + `create-attack-chain`) e il pulsante **SONDA REALE** per testare in diretta `bersaglio`.

### Avvio e collegamento client MCP

Sulla VM:

```bash
cd ~/progetto-cybersecurity/cyber-range
bash deploy/setup-hexstrike.sh
```

Sul Mac (dopo aver clonato `0x4m4/hexstrike-ai` in locale e installato `requirements.txt` in un venv):

```json
{
  "mcpServers": {
    "hexstrike-ai": {
      "command": "python3",
      "args": [
        "<PATH_LOCALE>/hexstrike-ai/hexstrike_mcp.py",
        "--server",
        "https://<HOST_TAILSCALE>:8888"
      ]
    }
  }
}
```

Se si usa un tunnel SSH invece di `tailscale serve`, sostituire `--server` con `http://127.0.0.1:8888`.

### Aggiornamento

```bash
cd ~/progetto-cybersecurity && git pull
sudo systemctl restart breach-ai                     # AI Coach
cd cyber-range && sudo docker compose up -d --build  # container (se cambiati Dockerfile o bridge)
```

`bridge.py` e `login.sh` sono montati in sola lettura nei container: dopo una modifica basta riavviare i container (`docker compose restart kali blue`), senza ricostruire le immagini.
