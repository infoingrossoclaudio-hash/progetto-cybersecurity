# Laboratorio reale

Oltre al terminale simulato, BREACH può collegarsi a un **laboratorio vero**: una Kali Linux che attacca davvero un bersaglio volutamente vulnerabile, e una postazione SOC del Blue Team che vede gli attacchi e può bloccarli. Serve a mostrare che le carte del gioco corrispondono a strumenti e comandi reali.

Esistono due versioni:

| | Docker "cyber-range" | VirtualBox |
|---|---|---|
| Cartella | `cyber-range/` | `lab/` |
| Dove gira | Una VM cloud sempre accesa (o un PC) | Il PC dello studente |
| Accesso | Terminale nel browser, integrato nel gioco | Finestre delle VM |
| Bersaglio | DVWA (app web vulnerabile) | Metasploitable 2 |

Questo documento descrive la versione Docker, quella collegata al gioco.

## Le macchine

Tutte girano come container Docker sulla stessa VM (`cyber-range/docker-compose.yml`):

| Container | Ruolo | Accesso |
|---|---|---|
| `kali` | Red Team: Kali Linux con nmap, hydra, sqlmap, nikto, dirb, Metasploit | Terminale web ttyd, porta 7681; bridge carte 7683 |
| `target` | Bersaglio: DVWA, raggiungibile come `bersaglio` | Solo dalla rete del laboratorio |
| `blue` | Blue Team (SOC): strumenti di monitoraggio e firewall | Terminale web 7682; bridge carte 7684 |
| `proxy`, `proxy-blue` | Inoltrano le porte dei terminali verso l'esterno | Solo `127.0.0.1` della VM |

### Come una sola VM tiene separati Red e Blue

- Ogni container ha la sua immagine e i suoi strumenti; la variabile `BREACH_TEAM` decide se si comporta da Red o da Blue (banner, comandi, porta del bridge).
- Il Blue usa `network_mode: "service:target"`: **condivide la scheda di rete del bersaglio**, come un SOC installato sul server attaccato. Per questo vede il traffico che arriva da Kali e può bloccare il suo indirizzo con il firewall.
- Ogni rete Docker è uno switch virtuale (bridge Linux). Un container collegato a più reti ha una scheda virtuale per ciascuna. Solo i proxy stanno su due reti (`lab` e `host_bridge`) e inoltrano soltanto le porte dei terminali.

## Sicurezza

- La rete `lab` è `internal: true`: **nessuna uscita verso Internet**. Kali può attaccare solo il bersaglio del laboratorio, non siti esterni.
- I proxy inoltrano solo porte precise (non fanno da router): dall'esterno si entra nel terminale, ma da dentro non si esce.
- Le porte sono pubblicate solo su `127.0.0.1` della VM; l'accesso da fuori passa da un tunnel HTTPS.
- I terminali sono protetti da utente e password.
- Uso esclusivamente didattico; la VM va spenta quando il corso è finito.

## Collegamento al gioco

- **Bridge** (`cyber-range/bridge.py`): quando si gioca una carta, il gioco chiama il bridge del proprio lato, che esegue nel terminale reale il comando didattico corrispondente (ad esempio `nmap` per la ricognizione di rete) solo contro la rete isolata.
- Nel gioco il terminale reale è integrato a destra; sotto c'è un riquadro che spiega l'output e la tecnica MITRE ATT&CK.
- Il report PDF include la trascrizione dei comandi reali di entrambi i terminali.
- Sulla stessa VM gira anche l'LLM dell'AI Coach: vedi [ai-coach.md](ai-coach.md).

## Messa in opera

Istruzioni passo passo in `cyber-range/README.md` e `cyber-range/deploy/DEPLOY.md`. In sintesi, su una VM Ubuntu:

1. `cyber-range/deploy/setup.sh`: installa Docker, costruisce e avvia i container.
2. `cyber-range/deploy/tunnel.sh` (Cloudflare) oppure Tailscale Funnel: link HTTPS al terminale.
3. `cyber-range/deploy/setup-ai.sh`: Ollama, modello e servizio `breach-ai` per l'AI Coach.

Requisiti: con Metasploit servono almeno 4 GB di RAM; con 2 GB la build va in esaurimento memoria.

Per aggiornare la VM dopo una modifica del codice:

```bash
cd ~/progetto-cybersecurity && git pull
sudo systemctl restart breach-ai
```

Per i container: `docker compose up -d --build` dentro `cyber-range/`.
