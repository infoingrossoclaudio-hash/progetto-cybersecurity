# BREACH — Terminale Kali reale nel browser (Docker)

Questo è il laboratorio "server-side": una **vera Kali Linux** che gira in un container Docker, con un **terminale dentro il browser**, e un **bersaglio** volutamente vulnerabile (DVWA). Qui i comandi del gioco — `nmap`, `hydra`, `sqlmap`, `msfconsole` — si eseguono **davvero**.

A differenza del gioco (che è su GitHub Pages ed è solo teoria), questo ha bisogno di un computer che fa da server: il tuo PC durante la presentazione, oppure un piccolo server della scuola.

> **È sicuro?** Sì, se segui questo file. La rete del laboratorio ha `internal: true`: Kali può attaccare **solo** il bersaglio del laboratorio e **non può raggiungere Internet**, quindi non può essere usata per attaccare siti esterni. Il terminale è legato a `127.0.0.1` (solo il tuo computer) ed è protetto da login.

---

## 1. Cosa serve
- **Docker Desktop** (Windows/Mac) o **Docker Engine** (Linux). È gratis: docker.com.
- Qualche GB di spazio e di rete per la prima build (scarica Kali e gli strumenti).

## 2. Avviare il laboratorio
Dalla cartella `cyber-range/`:
```bash
docker compose up -d --build
```
La prima volta ci mette alcuni minuti (scarica Kali + Metasploit). Le volte dopo è immediato.

Poi apri nel browser:
```
http://localhost:7681
```
Login: **`studente` / `breach`** (si cambiano nel file `.env`, vedi sotto).

Si apre un terminale Kali vero. Prova:
```bash
ping -c1 bersaglio
nmap -sV bersaglio
```

**Prima volta su DVWA:** apri `http://bersaglio/` dal browser di dentro Kali (o fai le prove via riga di comando), vai su `setup.php`, premi **Create / Reset Database**, poi accedi con `admin` / `password`.

## 3. Collegarlo al gioco
Nel gioco (menu **LABORATORIO → Terminale Kali**) c'è un campo per l'indirizzo del terminale: lascia `http://localhost:7681` e premi **Apri terminale Kali**. Si apre la Kali reale in una scheda, accanto al gioco.

## 4. Fermare tutto
```bash
docker compose down
```
Spegne e cancella i container. Per ripartire puliti la volta dopo, rilancia `up`.

### Azzerare il bersaglio senza spegnere
Se durante gli esercizi "sporchi" il bersaglio e vuoi ripartire da zero:
```bash
docker compose restart target
```

---

## Cambiare utente e password del terminale
Crea un file `.env` nella cartella `cyber-range/` (copia da `.env.example`):
```
TTYD_USER=prof
TTYD_PASS=unaPasswordTua
```
Poi `docker compose up -d` di nuovo.

---

## Aprirlo da un altro computer (per la verifica a distanza)

Di base il terminale è solo sul tuo PC. Se la prof deve aprirlo **da casa sua** mentre il tuo PC è acceso, usa un **tunnel** gratuito che pubblica `localhost:7681` su un indirizzo HTTPS temporaneo. Con Cloudflare Tunnel:
```bash
cloudflared tunnel --url http://localhost:7681
```
Ti dà un indirizzo `https://qualcosa.trycloudflare.com`: lo incolli nel campo del gioco al posto di `localhost`. Quando chiudi `cloudflared`, l'indirizzo sparisce. In alternativa `ngrok http 7681`.

> Quando esponi il terminale online, la password del punto 3 diventa la tua unica difesa: usane una vera. Kali resta comunque isolata da Internet grazie a `internal: true`, quindi anche se qualcuno indovinasse la password non potrebbe attaccare siti esterni, solo il bersaglio del laboratorio.

## Tenerlo acceso 24/7 su un server gratuito
Se la prof deve aprire il link **a qualsiasi ora** senza che tu tenga acceso il portatile, metti lo stesso laboratorio su una **VM Linux gratuita** (Oracle Cloud Free Tier, o crediti del GitHub Student Pack). La guida passo-passo, con uno script che fa quasi tutto da solo, è in **[deploy/DEPLOY.md](deploy/DEPLOY.md)**.

---

## Differenza con il laboratorio su VirtualBox (cartella `lab/`)
- **Questo** (`cyber-range/`, Docker): terminale nel browser, veloce da avviare, bersaglio **web** (DVWA). Ottimo per la demo e per la SQL injection.
- **Quello** (`lab/`, VirtualBox): Kali + **Metasploitable 2** complete, con anche gli exploit dei servizi di rete (vsftpd, Samba, Tomcat). Più completo, ma si installa con le macchine virtuali.

Puoi usarli tutti e due: gli esercizi di questo laboratorio sono in **[esercizi_range.md](esercizi_range.md)**.
