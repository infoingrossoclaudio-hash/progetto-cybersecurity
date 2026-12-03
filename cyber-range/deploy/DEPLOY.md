# Mettere il terminale Kali online 24/7 (server gratuito)

Obiettivo: un link HTTPS sempre attivo che la prof apre quando vuole, senza che tu debba tenere acceso il portatile. Usiamo una **VM Linux gratuita** (Oracle Cloud Free Tier) + Docker + un **tunnel Cloudflare** per l'HTTPS senza aprire porte.

> **Cosa faccio io e cosa fai tu.** Il codice e gli script sono già pronti nel progetto. L'account cloud e la VM li crei tu (serve la tua identità e una carta per la sola verifica, non ti addebitano nulla sul tier gratuito). Poi è un copia-incolla.

> **Sicurezza.** La Kali resta isolata da Internet (rete `internal`), protetta da password, e il tunnel Cloudflare non apre nessuna porta sul server. Resta comunque un ambiente da trattare con cura: usa una password robusta e spegni la VM quando il corso è finito.

---

## 1. Creare la VM gratuita (Oracle Cloud Free Tier)

1. Vai su **oracle.com/cloud/free** e crea un account (chiede una carta solo per la verifica; le risorse "Always Free" non si pagano).
2. Dalla console: **Compute → Instances → Create Instance**.
   - Immagine: **Canonical Ubuntu 22.04**.
   - Shape: una **Always Free**. Va bene la **Ampere A1 (ARM)** con 1 OCPU e 6 GB di RAM: ha abbastanza memoria per Kali + Metasploit. (La micro AMD da 1 GB è troppo poca per `msfconsole`.)
   - Aggiungi la tua **chiave SSH** (o fattene creare una e scarica la privata).
3. Crea l'istanza e segnati l'**IP pubblico**.

> Alternativa: con il **GitHub Student Developer Pack** (education.github.com/pack) hai crediti gratuiti su DigitalOcean o Azure; lì crei una piccola VM Ubuntu e i passi sono identici dal punto 2.

## 2. Entrare nella VM
Dal tuo computer:
```bash
ssh ubuntu@IP_DELLA_VM
```

## 3. Installare e avviare tutto (un comando)
Dentro la VM:
```bash
curl -fsSL https://raw.githubusercontent.com/infoingrossoclaudio-hash/progetto-cybersecurity/main/cyber-range/deploy/setup.sh | bash
```
Lo script: installa Docker, scarica il progetto, ti fa scegliere (o genera) la password del terminale, costruisce Kali + il bersaglio e li avvia. Alla fine stampa la **password** e il comando per il tunnel.

## 4. Pubblicare il link HTTPS (tunnel Cloudflare)
Sempre nella VM:
```bash
cd ~/progetto-cybersecurity/cyber-range/deploy && ./tunnel.sh
```
Ti dà un indirizzo tipo `https://qualcosa.trycloudflare.com`. **Quello è il link del terminale Kali**: lo incolli nel gioco (menu LABORATORIO → campo indirizzo) e lo dai alla prof. Login: `studente` e la password del punto 3.

Per tenerlo attivo anche dopo aver chiuso SSH, lo script usa `tmux`: il tunnel resta su finché la VM è accesa. Per riattaccarti e vederlo: `tmux attach -t tunnel`.

## 5. Gestione
Dentro `~/progetto-cybersecurity/cyber-range`:
```bash
docker compose ps          # stato
docker compose restart target   # azzera il bersaglio
docker compose down        # ferma tutto
docker compose up -d       # riaccende
```
Per aggiornare il laboratorio dopo un `git pull`: `docker compose up -d --build`.

## Quando il corso è finito
Ferma i container (`docker compose down`) e, se non ti serve più, **termina la VM** dalla console Oracle. Così chiudi anche la piccola superficie d'attacco che un server pubblico comporta.

---

### Link stabile (facoltativo)
Il tunnel rapido cambia indirizzo a ogni avvio. Se vuoi un link **fisso** (es. `https://breach-lab.tuodominio.com`) serve un dominio e un tunnel Cloudflare "con nome" (Zero Trust → Tunnels). È qualche passo in più sul sito di Cloudflare; per una verifica il link rapido basta.
