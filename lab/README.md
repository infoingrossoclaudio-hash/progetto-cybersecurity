# Laboratorio BREACH — Kali Linux vs Metasploitable

Il gioco **BREACH** è la parte teorica: mostra la Kill Chain, le tecniche MITRE ATT&CK e i comandi, ma non esegue niente di reale (il dominio `santavenera.lab` è di fantasia).

Questo laboratorio è la parte pratica: una vera macchina **Kali Linux** attacca una macchina volutamente vulnerabile, **Metasploitable 2**, in una **rete isolata** sul tuo computer. Qui i comandi che vedi nel gioco li esegui davvero.

> **Perché non dentro il gioco.** Una macchina virtuale ha bisogno della virtualizzazione (VirtualBox/VMware) installata sul computer: non può girare dentro una pagina web né su GitHub Pages. Per questo il laboratorio è separato dal gioco e si monta sul proprio PC.

---

## ⚠️ Regole di sicurezza (leggere prima di tutto)

1. **Si attacca SOLO Metasploitable**, dentro questo laboratorio. Usare questi strumenti su sistemi, siti o reti che non sono tuoi e senza autorizzazione scritta è **reato** (in Italia art. 615-ter e seguenti del Codice Penale).
2. **Rete isolata.** La rete del laboratorio è *host-only*: Kali e Metasploitable si vedono tra loro ma **non** vedono Internet né la rete di casa/scuola. Metasploitable è pieno di falle: se finisse su Internet verrebbe bucata in pochi minuti. Non darle mai una scheda di rete "con NAT" o "con ponte".
3. **Metasploitable resta nel laboratorio.** Non copiarla su chiavette condivise, non esporla in rete, spegnila quando hai finito.
4. Il laboratorio è a scopo **didattico**, nell'ambito del corso. Tutto ciò che impari qui serve a **difendere**, non ad attaccare persone.

---

## Cosa ti serve

| Componente | Cos'è | Dove si prende |
|---|---|---|
| **VirtualBox** | Il programma che fa girare le macchine virtuali (gratis) | virtualbox.org |
| **Kali Linux** (immagine per VirtualBox) | La macchina dell'attaccante, con tutti gli strumenti | kali.org/get-kali → "Virtual Machines" |
| **Metasploitable 2** | La macchina bersaglio, volutamente vulnerabile | Cerca "Metasploitable 2 download" (Rapid7 / SourceForge) |

Vanno bene anche VMware, UTM (su Mac con chip Apple) o un Kali già installato: cambia solo come si importa la macchina, il resto del laboratorio è identico. Su Mac Apple Silicon (M1/M2/M3) Metasploitable 2 è x86: serve un emulatore come UTM/QEMU, oppure si lavora in due su un PC con Windows/Linux.

---

## 1. Installare VirtualBox

Scarica VirtualBox dal sito ufficiale e installalo. Su Windows installa anche, se richiesto, il "VirtualBox Extension Pack".

## 2. Importare Kali

1. Dal sito di Kali scarica la versione **"Virtual Machines" → VirtualBox** (è un file `.7z` che contiene un `.vbox` e un disco `.vdi`).
2. Estrai il file.
3. In VirtualBox: `Macchina → Aggiungi` e scegli il file `.vbox` di Kali.
4. Avviala. Utente e password predefiniti: **`kali` / `kali`**.

## 3. Importare Metasploitable 2

1. Scarica `metasploitable-linux-2.0.0.zip` ed estrailo: dentro c'è un file `.vmdk` (il disco).
2. In VirtualBox: `Macchina → Nuova`.
   - Nome: `Metasploitable2` · Tipo: `Linux` · Versione: `Ubuntu (64-bit)` (o 32-bit).
   - Memoria: 512 MB bastano.
   - Disco: **"Usa un file di disco rigido virtuale esistente"** e scegli il `.vmdk` di Metasploitable.
3. **Non avviarla ancora**: prima la rete isolata (passo 4).

Metasploitable si accede con **`msfadmin` / `msfadmin`**, ma per il laboratorio non ti serve entrarci: la attacchi da fuori.

## 4. La rete isolata (host-only) — il passo più importante

Serve una rete privata che collega solo le due macchine, senza Internet.

1. In VirtualBox apri `File → Strumenti → Gestore di rete` (o `Host Network Manager`).
2. Crea una rete **"Host-only"**. Di solito nasce come `vboxnet0` con indirizzi tipo `192.168.56.x`. Lascia pure l'impostazione predefinita.
3. Per **entrambe** le macchine (Kali e Metasploitable), a macchina spenta: `Impostazioni → Rete → Scheda 1`:
   - **Abilita scheda di rete**
   - **Connessa a: Solo host (Host-only)**
   - Scheda: la rete host-only creata prima.
   - Lascia **una sola** scheda attiva. Niente NAT, niente "con ponte".

Così Metasploitable non tocca Internet. Kali, per scaricare strumenti, puoi accenderle una seconda scheda NAT **solo quando ti serve** e spegnerla prima degli esercizi — ma per cominciare non serve, ha già tutto.

## 5. Accendere e trovarsi

1. Avvia Metasploitable, aspetta che arrivi alla riga di login (non devi fare il login).
2. Avvia Kali e apri un terminale.
3. Trova l'IP di Kali:
   ```bash
   ip a
   ```
   Cerca la scheda con un indirizzo tipo `192.168.56.x`.
4. Trova Metasploitable sulla rete:
   ```bash
   nmap -sn 192.168.56.0/24
   ```
   L'IP che compare oltre a quello di Kali (e del gateway) è **Metasploitable**. Nella guida lo chiamo `$BERSAGLIO`. Impostalo nel terminale per comodità (metti l'IP vero):
   ```bash
   export BERSAGLIO=192.168.56.101
   ```

Ora sei pronto: apri **[laboratorio_kali.md](laboratorio_kali.md)** e segui gli esercizi fase per fase, in parallelo con la Kill Chain del gioco.

---

## Come è collegato al gioco

Ogni fase del laboratorio corrisponde a una fase della Kill Chain di BREACH, e molti esercizi sono la versione **reale** di una carta del gioco.

| Carta nel gioco (bersaglio finto) | Esercizio nel lab (bersaglio Metasploitable) |
|---|---|
| Nmap | Scansione delle porte di Metasploitable |
| Dirb / Nikto | Scansione del sito web (DVWA, Mutillidae) |
| SQL injection sul portale | SQL injection vera con sqlmap su DVWA |
| Exploit pubblico + Metasploit | vsftpd 2.3.4 backdoor, Samba usermap, UnrealIRCd |
| Credenziali di default | Tomcat manager, MySQL senza password |
| Movimento laterale / shell | Shell di root ottenuta via Metasploit |

La **[scheda_studente.md](scheda_studente.md)** è il foglio da compilare durante il laboratorio: per ogni esercizio annoti comando, risultato e la difesa che lo avrebbe fermato. È il collante tra il gioco (difesa) e il lab (attacco).
