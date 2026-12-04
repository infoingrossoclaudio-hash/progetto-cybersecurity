# Laboratorio (cyber range)

File: `cyber-range/docker-compose.yml`, `Dockerfile.kali`, `Dockerfile.blue`, `bridge.py`, `login.sh`, `deploy/`. Variante VirtualBox (Kali + Metasploitable 2) in `lab/`, non collegata al gioco.

## Servizi

| Servizio | Immagine | Rete | Porte interne | Funzione |
|---|---|---|---|---|
| `kali` | build `Dockerfile.kali` (kali-rolling) | `lab` | 7681 ttyd, 7683 bridge | Red Team: nmap, hydra, sqlmap, nikto, dirb, whatweb, metasploit-framework, wordlists |
| `target` | `ghcr.io/digininja/dvwa:latest` | `lab` (alias `bersaglio`) | 80 | Applicazione web vulnerabile |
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

`CyberTerminal.tsx` incorpora i terminali in iframe e, a ogni carta giocata, invia `POST {cardId}` al bridge del proprio lato. Indirizzi:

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

Requisiti: Ubuntu 22.04 amd64; ≥ 4 GB RAM con Metasploit (la build di `metasploit-framework` su 2 GB esaurisce la memoria), consigliato swap di 2 GB.

### Aggiornamento

```bash
cd ~/progetto-cybersecurity && git pull
sudo systemctl restart breach-ai                     # AI Coach
cd cyber-range && sudo docker compose up -d --build  # container (se cambiati Dockerfile o bridge)
```

`bridge.py` e `login.sh` sono montati in sola lettura nei container: dopo una modifica basta riavviare i container (`docker compose restart kali blue`), senza ricostruire le immagini.
