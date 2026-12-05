import { evidenzeScoperte } from './evidenze';
import { emails, hex, internalIp, L, RED_C2, RED_IP, SimCtx, SimLine, CLINIC_PUBLIC } from './sim';

/**
 * Output simulato delle 60 carte Red.
 * - run: cosa stampa il tool quando la carta viene giocata
 * - ok: cosa vede il Red se l'attacco va a segno
 * - dati: output quando il Red sceglie i pazienti colpiti (solo K7 sui dati)
 * - spiega: come leggere l'output, mostrato sotto il comando
 */
export interface RedSim {
  run: (ctx: SimCtx) => SimLine[];
  ok?: (ctx: SimCtx) => SimLine[];
  dati?: (ctx: SimCtx) => SimLine[];
  spiega: string;
}

const nessunaNovita = (ctx: SimCtx): SimLine[] =>
  ctx.scoperte.length === 0 ? [L('[*] Nessuna area nuova: quelle raggiungibili da questo tool erano già note.', 'dim', 200)] : [];

const indizi = (ctx: SimCtx): SimLine[] =>
  ctx.nuoviIndizi.length
    ? [L(`[+] Indizi ottenuti: ${ctx.nuoviIndizi.join(', ')}`, 'ok', 150, 'Gli indizi sono le informazioni che servono alle fasi successive: senza nomi ed email, per esempio, non si fa phishing mirato.')]
    : [];

const elapsed = (ctx: SimCtx, min: number, max: number) => `${ctx.int(min, max)}.${ctx.int(10, 99)}`;

/* ================================================================== */
/*  K1 — RICOGNIZIONE                                                   */
/* ================================================================== */

const K1: Record<string, RedSim> = {
  'K1-01': {
    spiega: 'Le "Google Dorks" sono ricerche con operatori avanzati: site: limita al dominio, filetype: al tipo di file, intitle: al titolo della pagina. Non si tocca la clinica: si legge solo ciò che Google ha già indicizzato.',
    run: (ctx) => [
      L('[*] Query 1/2: site:santavenera.lab filetype:pdf', 'info', 400),
      L('    organigramma_2026.pdf      https://www.santavenera.lab/docs/organigramma_2026.pdf', 'plain', 200,
        'Un organigramma pubblico dà nomi e ruoli: materiale perfetto per email di phishing credibili.'),
      L('    turni_reparto_nov.pdf      https://www.santavenera.lab/docs/turni_reparto_nov.pdf', 'plain', 80),
      L('[*] Query 2/2: intitle:"index of" site:santavenera.lab', 'info', 500),
      ...evidenzeScoperte(ctx, 'web'),
      ...indizi(ctx),
    ],
  },
  'K1-02': {
    spiega: 'theHarvester interroga motori di ricerca e banche dati pubbliche e raccoglie email e nomi host. È ricognizione passiva: la clinica non riceve alcun traffico.',
    run: (ctx) => {
      const em = emails(ctx, 6);
      return [
        L('*******************************************************************', 'dim', 100),
        L('*  theHarvester 4.6.0                                             *', 'dim', 20),
        L('*******************************************************************', 'dim', 20),
        L('[*] Target: santavenera.lab', 'info', 200),
        L('[*] Searching Bing, DuckDuckGo, crtsh, hackertarget, otx...', 'info', 900),
        L(`[*] Emails found: ${em.length}`, 'ok', 600),
        L('----------------------', 'dim', 20),
        ...em.map((e) => L(e, 'plain', 60)),
        L('[*] Hosts found: 5', 'ok', 200),
        L('www.santavenera.lab:198.51.100.20   referti.santavenera.lab   vpn.santavenera.lab', 'plain', 60),
        L('mail.santavenera.lab   prenotazioni.santavenera.lab', 'plain', 40,
          'Ogni sottodominio è una possibile porta d\'ingresso: referti, VPN, posta, prenotazioni.'),
        ...indizi(ctx),
      ];
    },
  },
  'K1-03': {
    spiega: 'OSINT sui social: profili LinkedIn e foto pubbliche rivelano ruoli, turni e perfino il badge aziendale. exiftool legge i metadati delle foto (data, telefono, a volte coordinate GPS).',
    run: (ctx) => [
      L('[*] Checking username santavenera_staff on 400+ sites', 'info', 300),
      L('[+] Instagram: https://www.instagram.com/santavenera_staff', 'ok', 500),
      L('[+] LinkedIn: 23 dipendenti dichiarano "Clinica Santa Venera" come datore di lavoro', 'ok', 300,
        'Nomi, ruoli e anzianità: con questi si capisce chi ha accessi privilegiati (amministrazione, IT, primari).'),
      L('[*] exiftool ./osint_photos/turno_notte.jpg', 'info', 400),
      L('Camera Model Name               : iPhone 14', 'plain', 60),
      L('Date/Time Original              : 2026:11:12 23:41:07', 'plain', 40),
      L('GPS Position                    : 40 deg 28\' 12.4" N, 17 deg 14\' 33.9" E', 'warn', 40,
        'Le coordinate GPS dicono dove è stata scattata la foto. Nella foto si vede anche il badge del reparto.'),
      ...indizi(ctx),
    ],
  },
  'K1-04': {
    spiega: 'Shodan è un motore di ricerca che scansiona continuamente Internet e cataloga i dispositivi esposti. L\'attaccante consulta i risultati senza toccare la clinica.',
    run: (ctx) => [
      L('[*] Searching Shodan: hostname:santavenera.lab OR org:"Clinica Santa Venera"', 'info', 600),
      L(`Total results: ${ctx.int(6, 11)}`, 'ok', 400),
      ...evidenzeScoperte(ctx, 'shodan'),
      ...nessunaNovita(ctx),
    ],
  },
  'K1-05': {
    spiega: 'h8mail interroga Have I Been Pwned e altre banche dati di breach: dice quali email aziendali compaiono in furti di dati subiti da altri siti. Chi riusa la password al lavoro è a rischio.',
    run: (ctx) => [
      L('[~] h8mail 2.5.6 - target pattern: @santavenera.lab (15 indirizzi)', 'info', 200),
      L('[~] Querying HaveIBeenPwned API v3...', 'info', 900),
      ...evidenzeScoperte(ctx, 'osint'),
      ...nessunaNovita(ctx),
    ],
  },
  'K1-06': {
    spiega: 'urlscan.io visita il sito al posto tuo e salva tecnologie, script e richieste. Chi attacca legge il report: la clinica vede solo una visita normale.',
    run: (ctx) => [
      L('{', 'dim', 600),
      L('  "page": { "domain": "www.santavenera.lab", "ip": "198.51.100.20", "server": "nginx/1.18.0" },', 'plain', 60),
      L('  "meta": { "wappalyzer": ["WordPress", "PHP 7.4", "jQuery 1.12.4", "Elementor"] },', 'plain', 60,
        'PHP 7.4 e jQuery 1.12 sono versioni vecchie: indizio che il sito non viene aggiornato spesso.'),
      L('}', 'dim', 20),
      ...evidenzeScoperte(ctx, 'web'),
      ...nessunaNovita(ctx),
    ],
  },
  'K1-07': {
    spiega: 'La threat intelligence (X-Force, CVE, IoC) è usata dai difensori, ma anche gli attaccanti la leggono: dice quali exploit funzionano davvero contro una falla.',
    run: () => [
      L('[*] X-Force Exchange: lookup santavenera.lab', 'info', 500),
      L('[*] Correlating known CVE with discovered services...', 'info', 700),
      L('[+] CVE dossier: exploit pubblico verificato, affidabilità "High", PoC su GitHub', 'ok', 300,
        'Sapere che un exploit è affidabile aumenta la probabilità di successo: nel gioco dà +1 al prossimo attacco su una falla nota.'),
      L('[+] Bonus attacco armato: +1 al prossimo exploit su falla scoperta', 'info', 100),
    ],
  },
  'K1-08': {
    spiega: 'whois dice chi ha registrato il dominio, dig interroga il DNS. Insieme ai certificati (crt.sh) rivelano sottodomini e fornitori collegati: spesso il punto debole è un fornitore.',
    run: (ctx) => [
      L('Domain Name: SANTAVENERA.LAB', 'plain', 400),
      L('Registrar: Example Registrar S.r.l.', 'plain', 40),
      L('Tech Contact: IT Service Partner (fornitore esterno)', 'warn', 40,
        'La gestione tecnica è affidata a un fornitore: un altro bersaglio possibile.'),
      L('Name Server: ns1.santavenera.lab', 'plain', 40),
      L('; <<>> DiG 9.18 <<>> santavenera.lab ANY +short', 'dim', 300),
      L('198.51.100.20', 'plain', 80),
      L('"v=spf1 include:mailprovider.lab include:medimaging-service.lab ~all"', 'warn', 60,
        'Il record SPF autorizza i server di un fornitore di imaging a mandare email per la clinica: ecco chi è il manutentore TAC.'),
      ...evidenzeScoperte(ctx, 'dns'),
      ...nessunaNovita(ctx),
      ...indizi(ctx),
    ],
  },
  'K1-09': {
    spiega: 'Nmap manda pacchetti a tutte le 65535 porte e ascolta chi risponde (-sS), poi chiede ai servizi la versione (-sV). È ricognizione attiva: funziona, ma un IDS la vede subito.',
    run: (ctx) => [
      L('Starting Nmap 7.95 ( https://nmap.org )', 'plain', 200),
      L('Nmap scan report for vpn.santavenera.lab (198.51.100.10)', 'plain', 1400),
      L('Host is up (0.021s latency).', 'plain', 60),
      L('Not shown: 65531 filtered tcp ports (no-response)', 'dim', 60,
        '"filtered": il firewall scarta i pacchetti. Restano visibili solo le porte lasciate aperte.'),
      L('PORT     STATE SERVICE  VERSION', 'info', 60),
      ...evidenzeScoperte(ctx, 'nmap'),
      ...nessunaNovita(ctx),
      L(`Nmap done: 2 IP addresses (2 hosts up) scanned in ${elapsed(ctx, 180, 340)} seconds`, 'plain', 400),
    ],
  },
  'K1-10': {
    spiega: 'Dirb prova migliaia di percorsi presi da una lista (wordlist) e annota quelli che rispondono con codice 200 (esiste) o 403 (esiste ma è vietato). Lascia migliaia di errori 404 nei log.',
    run: (ctx) => [
      L('-----------------', 'dim', 100),
      L('DIRB v2.22', 'plain', 20),
      L('-----------------', 'dim', 20),
      L('URL_BASE: https://www.santavenera.lab/', 'plain', 100),
      L('WORDLIST_FILES: /usr/share/wordlists/dirb/common.txt', 'plain', 40),
      L('GENERATED WORDS: 4612', 'plain', 200, 'Dirb proverà 4612 percorsi: ognuno è una richiesta nei log del server.'),
      L('---- Scanning URL: https://www.santavenera.lab/ ----', 'info', 300),
      L('+ https://www.santavenera.lab/wp-admin (CODE:302|SIZE:0)', 'plain', 600),
      L('+ https://www.santavenera.lab/wp-login.php (CODE:200|SIZE:4920)', 'plain', 300),
      ...evidenzeScoperte(ctx, 'dirb'),
      ...nessunaNovita(ctx),
      L(`DOWNLOADED: 4612 - FOUND: ${ctx.scoperte.some((s) => s.vuln === 'WEB-2') ? 4 : 2}`, 'plain', 400),
    ],
  },
  'K1-11': {
    spiega: 'WPScan è specifico per WordPress: trova versione, plugin, temi e nomi utente, e li confronta con un database di vulnerabilità note.',
    run: (ctx) => [
      L('_______________________________________________________________', 'dim', 100),
      L('         WordPress Security Scanner by the WPScan Team  v3.8.25', 'plain', 20),
      L('[+] URL: https://www.santavenera.lab/ [198.51.100.20]', 'plain', 300),
      L('[+] Enumerating Vulnerable Plugins (via Passive Methods)', 'info', 900),
      ...evidenzeScoperte(ctx, 'wpscan'),
      ...nessunaNovita(ctx),
      L('[+] Enumerating Users (via Author ID Brute Forcing)', 'info', 700),
      L('[i] User(s) Identified: admin, m.rinaldi, redazione', 'warn', 300,
        'I nomi utente servono dopo per indovinare le password: WordPress li mostra se non è configurato bene.'),
      ...indizi(ctx),
    ],
  },
  'K1-12': {
    spiega: 'Nikto cerca configurazioni web insicure: file dimenticati, header mancanti, errori del database. È molto rumoroso: la sua firma (User-Agent) è riconosciuta da ogni WAF.',
    run: (ctx) => [
      L('- Nikto v2.5.0', 'plain', 100),
      L('+ Target IP:          198.51.100.21', 'plain', 200),
      L('+ Target Hostname:    referti.santavenera.lab', 'plain', 20),
      L('+ Server: nginx/1.18.0', 'plain', 400),
      L('+ /: The X-Frame-Options header is not present.', 'warn', 300),
      L('+ /: The X-Content-Type-Options header is not set.', 'warn', 100),
      ...evidenzeScoperte(ctx, 'nikto'),
      ...nessunaNovita(ctx),
      L(`+ 8102 requests: 0 error(s) and ${ctx.int(6, 14)} item(s) reported on remote host`, 'plain', 500,
        '8102 richieste in pochi minuti: nei log del server si vede benissimo.'),
    ],
  },
  'K1-13': {
    spiega: 'OpenVAS (o Nessus) esegue migliaia di test di vulnerabilità su più servizi insieme. È il metodo più completo e anche il più rumoroso.',
    run: (ctx) => [
      L('<create_task_response status="201" status_text="OK, resource created" id="' + hex(ctx, 8) + '"/>', 'dim', 300),
      L('[*] Task "santavenera full and fast" started — 94817 NVT loaded', 'info', 500),
      L('[*] Progress: 25% ... 50% ... 75% ... 100%', 'info', 2200),
      L('Results (sorted by severity):', 'plain', 300),
      ...evidenzeScoperte(ctx, 'va'),
      ...nessunaNovita(ctx),
    ],
  },
  'K1-14': {
    spiega: 'Ricognizione fisica: l\'attaccante si presenta come paziente e osserva. Non serve nessun tool, solo occhi e un taccuino. Molti attacchi reali iniziano così.',
    run: (ctx) => [
      L('[obs 09:55] Ingresso principale: tornelli disattivati di giorno, nessun controllo badge.', 'plain', 500),
      L('[obs 10:20] Badge del personale: tecnologia HID Prox 125 kHz (clonabile).', 'warn', 400,
        'I badge a 125 kHz non sono cifrati: si copiano in pochi secondi avvicinando un lettore (Proxmark).'),
      ...evidenzeScoperte(ctx, 'fisico'),
      ...nessunaNovita(ctx),
      ...indizi(ctx),
    ],
  },
  'K1-15': {
    spiega: 'Una telefonata "innocua" (finto sondaggio) all\'help desk serve a capire come lavorano: quali domande fanno, se verificano l\'identità, chi è il responsabile.',
    run: (ctx) => [
      L('[call] Dialing helpdesk 0XX 555 0100 ... connected (00:00:04)', 'info', 700),
      L('[transcript] "Buongiorno, sono di un istituto di ricerca, sondaggio di 2 minuti sul servizio IT..."', 'plain', 500),
      ...evidenzeScoperte(ctx, 'osint'),
      ...nessunaNovita(ctx),
      L('[call] Duration 00:03:12 — recording saved pretext_helpdesk.wav', 'dim', 300),
    ],
  },
};

/* ================================================================== */
/*  K2 — ARMAMENTO (tutto avviene sul computer dell'attaccante)          */
/* ================================================================== */

const K2: Record<string, RedSim> = {
  'K2-01': {
    spiega: 'msfvenom crea il "payload", il programma che darà il controllo all\'attaccante, e lo nasconde in una macro di Word. Tutto avviene sul PC del Red: la clinica non vede nulla.',
    run: (ctx) => [
      L('[-] No platform was selected, choosing Msf::Module::Platform::Windows from the payload', 'dim', 300),
      L('[-] No arch selected, selecting arch: x86 from the payload', 'dim', 60),
      L(`Payload size: ${ctx.int(700, 800)} bytes`, 'plain', 500),
      L('Final size of vba file: 3481 bytes', 'plain', 60),
      L('Saved as: referto_macro.docm', 'ok', 100,
        'Il file sembra un referto. Se la vittima clicca "Abilita contenuto", la macro avvia il payload che si collega all\'attaccante (reverse_https, porta 443 come il traffico web normale).'),
    ],
  },
  'K2-02': {
    spiega: 'Evilginx è un "reverse proxy" di phishing: mostra il vero sito di login della clinica attraverso un dominio sosia e ruba password e cookie di sessione, aggirando anche alcuni MFA.',
    run: () => [
      L('[inf] loaded phishlet \'santavenera-login\' from \'./phishlets\'', 'info', 300),
      L('[inf] setting up certificates for phishlet \'santavenera-login\'...', 'info', 700),
      L('[inf] successfully set up SSL/TLS certificates for domain: login.santavenera-portal.org', 'ok', 500,
        'Il sito clone ha anche il lucchetto HTTPS: il lucchetto dice solo che la connessione è cifrata, non che il sito è quello vero.'),
      L('[inf] lure created: https://login.santavenera-portal.org/aB3xQ', 'ok', 200,
        'santavenera-portal.org al posto di santavenera.lab: un dominio sosia (typosquatting). A colpo d\'occhio sembra uguale.'),
    ],
  },
  'K2-03': {
    spiega: 'Una chiavetta USB "Rubber Ducky" si presenta al PC come una tastiera e digita comandi a velocità sovrumana. Il PC si fida delle tastiere: nessun antivirus la ferma.',
    run: () => [
      L('[*] Encoding DuckyScript payload_ehr.txt (42 lines)', 'info', 400),
      L('[*] DELAY 2000 / GUI r / STRING powershell -w hidden ...', 'dim', 200,
        'Lo script apre "Esegui" (Win+R) e lancia PowerShell nascosto: tutto in meno di 3 secondi.'),
      L('[+] inject.bin written to /media/usb (1.2 KB)', 'ok', 300),
      L('[+] Etichetta chiavetta: "Turni_Reparto_2026"', 'ok', 100, 'Un\'etichetta credibile aumenta la probabilità che qualcuno la inserisca.'),
    ],
  },
  'K2-04': {
    spiega: 'searchsploit cerca nel database Exploit-DB un exploit pubblico per la versione vulnerabile trovata. Sapere la versione esatta (grazie alla ricognizione) è ciò che rende possibile questo passo.',
    run: () => [
      L('  Exploit: SSL-VPN 6.2.x - Pre-Auth Remote Code Execution', 'plain', 500),
      L('      URL: https://www.exploit-db.com/exploits/5xxxx', 'dim', 60),
      L('     Path: /usr/share/exploitdb/exploits/linux/remote/vpn_rce_cve.py', 'dim', 40),
      L('    Codes: CVE-2026-3117', 'warn', 40),
      L(' Verified: True', 'ok', 40, 'Exploit verificato: funziona. Pre-Auth significa che non serve nessuna password.'),
      L('Copied to: /root/vpn_rce_cve.py', 'ok', 200),
    ],
  },
  'K2-05': {
    spiega: 'Una "combolist" è un elenco di email e password rubate in vecchi breach. L\'attaccante filtra quelle della clinica: se qualcuno riusa la password, l\'accesso è servito.',
    run: (ctx) => [
      L('[*] combolist_2026.txt: 1.4 miliardi di righe', 'info', 900),
      L(`[+] ${ctx.int(18, 41)} credenziali @santavenera.lab estratte -> creds_sv.txt`, 'ok', 400),
      L(`    ${ctx.pick(['m.rinaldi', 's.marino', 'a.deluca'])}@santavenera.lab:Estate2019!`, 'warn', 100,
        'Password del tipo Parola+Anno+! sono le più comuni: chi le riusa è vulnerabile al credential stuffing.'),
      L(`    ${ctx.pick(['f.gallo', 'l.bianchi'])}@santavenera.lab:Clinica2024!`, 'warn', 60),
      ...indizi(ctx),
    ],
  },
  'K2-06': {
    spiega: 'Con pochi secondi di voce (un video pubblico, un\'intervista) un modello di IA clona la voce di una persona. Il copione serve a creare urgenza e autorità.',
    run: () => [
      L('[*] Loading voice sample director_clip.wav (00:00:27)', 'info', 400),
      L('[*] Training speaker embedding... done (similarity 0.91)', 'info', 1200,
        '0.91 di somiglianza: al telefono, con un po\' di rumore di fondo, è indistinguibile.'),
      L('[+] Generated deepfake_urgent.wav from pretext_helpdesk.txt', 'ok', 400),
      L('    "Sono il direttore, sono in riunione col Ministero, mi serve un accesso SUBITO."', 'plain', 100,
        'Urgenza + autorità: le due leve dell\'ingegneria sociale che fanno saltare le procedure.'),
    ],
  },
};

/* ================================================================== */
/*  K3 — CONSEGNA                                                       */
/* ================================================================== */

const K3: Record<string, RedSim> = {
  'K3-01': {
    spiega: 'GoPhish gestisce campagne di phishing: invia la stessa email a tutti e conta chi apre, chi clicca e chi inserisce la password. Basta una persona su cento.',
    run: () => [
      L('[*] Campaign "Aggiornamento turni HR" — 214 destinatari', 'info', 400),
      L('[*] Sending via smtp relay ... 214/214 sent', 'info', 1500),
      L('[*] Waiting for events...', 'dim', 600),
    ],
    ok: (ctx) => [
      L(`[+] Emails opened: ${ctx.int(60, 90)}  Clicked link: ${ctx.int(14, 26)}  Submitted data: ${ctx.int(3, 7)}`, 'ok', 800,
        'Numeri realistici: in media il 10-20% clicca e qualche persona inserisce la password.'),
      L(`[+] Credential captured: ${ctx.pick(['v.romano', 'p.greco', 'c.fontana'])}@santavenera.lab`, 'ok', 200),
    ],
  },
  'K3-02': {
    spiega: 'Spear phishing: un\'unica email su misura per una persona importante. swaks invia l\'email simulando un mittente credibile con un allegato.',
    run: (ctx) => [
      L('=== Trying mail.santavenera.lab:25...', 'dim', 300),
      L('<-  220 mail.santavenera.lab ESMTP Postfix', 'plain', 200),
      L(' -> MAIL FROM:<laboratorio.analisi@santavenera-portal.org>', 'plain', 100,
        'Il mittente viene da un dominio sosia: a colpo d\'occhio sembra il laboratorio interno.'),
      L(' -> RCPT TO:<primario@santavenera.lab>', 'plain', 60),
      L(' -> Subject: Referto urgente paziente letto 12 - verificare', 'plain', 60),
      L(` -> [attachment] referto_macro.docm (${ctx.int(40, 60)} KB)`, 'warn', 100),
      L('<-  250 2.0.0 Ok: queued as ' + hex(ctx, 10).toUpperCase(), 'ok', 400,
        '250 Ok: il server di posta ha accettato l\'email. Ora dipende tutto dal primario.'),
    ],
    ok: () => [L('[+] Allegato aperto dal destinatario (beacon di lettura ricevuto)', 'ok', 600)],
  },
  'K3-03': {
    spiega: 'L\'attaccante carica un file infetto nel modulo di upload del portale: non serve ingannare via email, il file arriva direttamente negli archivi interni.',
    run: () => [
      L('> POST /upload HTTP/1.1', 'dim', 200),
      L('> Content-Type: multipart/form-data; boundary=------------------------7d3f', 'dim', 40),
      L('< HTTP/1.1 200 OK', 'plain', 600),
      L('{"status":"ok","file":"referto_infetto.pdf","queue":"verifica_operatore"}', 'ok', 100,
        'Il portale accetta qualsiasi PDF e lo mette in coda: sarà un operatore della clinica ad aprirlo.'),
    ],
    ok: () => [L('[+] File aperto da un operatore del portale', 'ok', 500)],
  },
  'K3-04': {
    spiega: 'Baiting: si lascia una chiavetta con un\'etichetta interessante in un luogo frequentato. Studi reali mostrano che quasi metà delle chiavette trovate viene inserita.',
    run: () => [
      L('[ops 08:12] Chiavetta "Turni_Reparto_2026" lasciata su una sedia in sala d\'attesa', 'plain', 500),
      L('[ops] In attesa che qualcuno la raccolga...', 'dim', 800),
    ],
    ok: () => [L('[+] [ops 09:47] Chiavetta inserita sul PC dell\'accettazione', 'ok', 600)],
  },
  'K3-05': {
    spiega: 'Vishing (voice phishing): una telefonata all\'help desk fingendo urgenza e autorità per farsi resettare una password. Così fu violata MGM Resorts nel 2023.',
    run: () => [
      L('[call] Dialing helpdesk ... connected', 'info', 600),
      L('[transcript] "Sono Rinaldi dell\'amministrazione, sono fuori sede e non entro più, ho la chiusura di bilancio fra un\'ora..."', 'plain', 700,
        'Urgenza ("fra un\'ora") e ruolo ("amministrazione"): la persona al telefono vuole aiutare e salta i controlli.'),
    ],
    ok: (ctx) => [
      L('[transcript] Helpdesk: "Ok, le ho messo la password temporanea, la cambi al primo accesso."', 'ok', 600),
      L(`[+] Credenziali ottenute: m.rinaldi / Temp${ctx.int(1000, 9999)}!`, 'ok', 200),
      ...indizi(ctx),
    ],
  },
  'K3-06': {
    spiega: 'Tailgating: si entra in un\'area protetta dietro a qualcuno che ha il badge. Proxmark clona i badge non cifrati in pochi secondi.',
    run: () => [
      L('[usb] #db# Proxmark3 RDV4 — HID Prox clone', 'dim', 300),
      L('[+] HID Prox - 2004a1b2c3 cloned to T5577 card', 'ok', 600,
        'Il codice del badge è stato letto a distanza e copiato su una tessera vuota.'),
      L('[ops 14:02] Ingresso corsia B dietro a un operatore con carrello', 'plain', 500),
    ],
    ok: () => [L('[+] [ops 14:03] Dentro il reparto. Nessuno ha chiesto il badge.', 'ok', 500)],
  },
  'K3-07': {
    spiega: 'Chiamata con voce clonata del direttore all\'IT: l\'autorità e l\'urgenza fanno saltare le verifiche. Frodi reali con deepfake vocali hanno fatto perdere milioni.',
    run: () => [
      L('[sip] INVITE sip:it-urgenze@santavenera.lab  From: "Direttore Sanitario"', 'dim', 300,
        'L\'ID chiamante si falsifica facilmente: sul telefono dell\'IT compare "Direttore Sanitario".'),
      L('[sip] 200 OK — playing deepfake_urgent.wav', 'info', 700),
    ],
    ok: () => [L('[+] IT: "Certo direttore, le creo subito l\'account." Account temporaneo ottenuto.', 'ok', 700)],
  },
};

/* ================================================================== */
/*  K4 — SFRUTTAMENTO                                                   */
/* ================================================================== */

const K4: Record<string, RedSim> = {
  'K4-01': {
    spiega: 'Il "handler" di Metasploit resta in ascolto: quando la vittima apre l\'allegato e abilita le macro, il payload si collega all\'attaccante e apre una sessione Meterpreter.',
    run: () => [
      L('[*] Using configured payload windows/meterpreter/reverse_https', 'dim', 300),
      L('payload => windows/meterpreter/reverse_https', 'dim', 40),
      L('LPORT => 443', 'dim', 40),
      L(`[*] Started HTTPS reverse handler on https://${RED_IP}:443`, 'info', 500,
        '"reverse": è il PC della vittima a chiamare l\'attaccante. Così il firewall, che di solito lascia uscire il traffico HTTPS, non lo blocca.'),
    ],
    ok: (ctx) => [
      L(`[*] https://${RED_IP}:443 handling request from 198.51.100.25; (UUID: ${hex(ctx, 8)}) Staging x86 payload (176220 bytes) ...`, 'info', 900),
      L(`[*] Meterpreter session 1 opened (${RED_IP}:443 -> 198.51.100.25:${ctx.int(49152, 65000)})`, 'ok', 400,
        'Sessione aperta: ora l\'attaccante controlla il PC della vittima come se fosse seduto lì.'),
      L('meterpreter > getuid', 'plain', 300),
      L('Server username: SANTAVENERA\\primario', 'ok', 100),
    ],
  },
  'K4-02': {
    spiega: 'L\'exploit sfrutta la falla della VPN prima ancora del login (pre-auth). Basta che la patch non sia installata: è uno dei vettori più usati dai gruppi ransomware.',
    run: () => [
      L('[*] Started reverse TCP handler on ' + RED_IP + ':4444', 'info', 300),
      L('[*] Running automatic check ("set AutoCheck false" to disable)', 'dim', 300),
      L('[+] The target appears to be vulnerable. Version 6.2.4 detected', 'ok', 900,
        'Il modulo ha confermato la versione vulnerabile trovata in ricognizione.'),
      L('[*] Sending crafted request to /remote/hostcheck_validate ...', 'info', 500),
    ],
    ok: (ctx) => [
      L(`[*] Command shell session 1 opened (${RED_IP}:4444 -> ${CLINIC_PUBLIC.RETE}:${ctx.int(30000, 60000)})`, 'ok', 800),
      L('id', 'plain', 200),
      L('uid=0(root) gid=0(root) groups=0(root)', 'ok', 100,
        'uid=0 è root: l\'attaccante è amministratore del gateway VPN, cioè sta già dentro la rete.'),
    ],
  },
  'K4-03': {
    spiega: 'Il plugin vulnerabile permette di caricare un file PHP senza login. Il file viene eseguito dal server: l\'attaccante può lanciare comandi (qui "id").',
    run: () => [
      L('[*] Target: https://www.santavenera.lab/wp-content/plugins/wp-file-manager/', 'info', 300),
      L('[*] Uploading shell.php via connector.minimal.php ...', 'info', 700),
    ],
    ok: () => [
      L('[+] Upload OK -> /wp-content/plugins/wp-file-manager/lib/files/shell.php', 'ok', 500),
      L('[+] Exec "id": uid=33(www-data) gid=33(www-data) groups=33(www-data)', 'ok', 300,
        'www-data è l\'utente del web server: non è ancora amministratore, ma può eseguire comandi sul server.'),
    ],
  },
  'K4-04': {
    spiega: 'sqlmap prova in automatico decine di tecniche di SQL injection sul parametro id. Se una funziona, può leggere tutto il database del portale referti.',
    run: () => [
      L('        ___', 'dim', 100),
      L('       __H__     sqlmap/1.8.11', 'dim', 20),
      L('[INFO] testing connection to the target URL', 'info', 400),
      L('[INFO] testing if GET parameter \'id\' is dynamic', 'info', 400),
      L('[INFO] heuristic (basic) test shows that GET parameter \'id\' might be injectable (possible DBMS: \'MySQL\')', 'warn', 500,
        'Ha messo un apice nel parametro e il sito ha risposto con un errore MySQL: l\'input finisce nella query.'),
      L('[INFO] testing \'AND boolean-based blind - WHERE or HAVING clause\'', 'info', 700),
    ],
    ok: () => [
      L('[INFO] GET parameter \'id\' appears to be \'AND boolean-based blind\' injectable', 'ok', 600),
      L('[INFO] the back-end DBMS is MySQL', 'plain', 200),
      L('available databases [3]:', 'ok', 400),
      L('[*] information_schema', 'plain', 40),
      L('[*] mysql', 'plain', 40),
      L('[*] referti', 'ok', 40, 'Il database "referti" contiene i dati dei pazienti: ora l\'attaccante può leggerlo.'),
    ],
  },
  'K4-05': {
    spiega: 'Hydra prova in automatico le coppie email/password rubate sul portale (credential stuffing). Funziona solo con chi riusa la stessa password su più siti.',
    run: (ctx) => [
      L('Hydra v9.5 (c) 2023 by van Hauser/THC', 'dim', 200),
      L(`[DATA] max 16 tasks per 1 server, overall 16 tasks, ${ctx.int(18, 41)} login tries`, 'info', 300),
      L('[DATA] attacking https-post-form://portal.santavenera.lab:443/login', 'info', 300),
    ],
    ok: (ctx) => [
      L(`[443][http-post-form] host: portal.santavenera.lab   login: ${ctx.pick(['m.rinaldi', 's.marino'])}   password: Estate2019!`, 'ok', 1200,
        'Una delle password rubate altrove funziona anche qui: la persona l\'ha riusata.'),
      L('1 of 1 target successfully completed, 1 valid password found', 'ok', 200),
    ],
  },
  'K4-06': {
    spiega: 'Molti dispositivi IoT (telecamere, PACS) escono di fabbrica con admin/admin. Se nessuno la cambia, Medusa entra al primo tentativo.',
    run: () => [
      L('Medusa v2.2 [http://www.foofus.net]', 'dim', 200),
      L('ACCOUNT CHECK: [ssh] Host: iot-gw.santavenera.lab User: admin Password: admin', 'info', 700),
    ],
    ok: () => [
      L('ACCOUNT FOUND: [ssh] Host: iot-gw.santavenera.lab User: admin Password: admin [SUCCESS]', 'ok', 500,
        'Primo tentativo, primo successo: la password di fabbrica non è mai stata cambiata.'),
    ],
  },
  'K4-07': {
    spiega: 'Il Desktop Remoto di Windows (RDP) esposto su Internet con una password debole: uno dei modi più comuni con cui entrano i ransomware.',
    run: () => [
      L('[INFO][com.freerdp.client] - Connecting to rdp.santavenera.lab:3389', 'info', 600),
      L('[INFO][com.freerdp.core] - Negotiated security: TLS (NLA disabled)', 'warn', 400),
    ],
    ok: () => [
      L('[INFO][com.freerdp.client] - Logged on as SANTAVENERA\\operatore', 'ok', 900),
      L('[+] Desktop remoto aperto su AMM-RDP01 (rete amministrativa)', 'ok', 200,
        'L\'attaccante vede il desktop di un PC dell\'amministrazione come se fosse in ufficio.'),
    ],
  },
  'K4-08': {
    spiega: 'L\'accesso del manutentore è sempre attivo e la chiave è condivisa: chi la ottiene entra con la fiducia del fornitore. Fu così che venne violata Target nel 2013.',
    run: () => [
      L('debug1: Connecting to gw-fornitore.santavenera.lab port 22.', 'dim', 400),
      L('debug1: Server host key: ssh-ed25519 SHA256:' + 'Qm9r1f…', 'dim', 300),
      L('debug1: Offering public key: vendor_key.pem', 'info', 300,
        'La chiave del fornitore è uguale per tutti i tecnici e non scade mai.'),
    ],
    ok: () => [
      L('Authenticated to gw-fornitore.santavenera.lab using "publickey".', 'ok', 600),
      L('maint@gw-fornitore:~$ ip route', 'plain', 200),
      L('10.10.0.0/16 via 10.10.1.1 dev tun0', 'warn', 100, 'Dal gateway del fornitore si raggiunge tutta la rete interna 10.10.x.x: nessuna segmentazione.'),
    ],
  },
  'K4-09': {
    spiega: 'Un PC lasciato sbloccato: l\'attaccante si siede e lancia uno script dalla sua chiavetta di rete. Niente exploit, solo un\'occasione.',
    run: () => [L('PS C:\\Users\\infermiere> Set-ExecutionPolicy Bypass -Scope Process', 'plain', 500)],
    ok: () => [
      L('[+] dump_session.ps1: token di sessione EHR copiato', 'ok', 700,
        'Il token di sessione permette di usare l\'EHR come l\'infermiere, senza conoscerne la password.'),
    ],
  },
  'K4-10': {
    spiega: 'La chiavetta si presenta come tastiera o sfrutta l\'esecuzione automatica: il codice parte da solo appena inserita.',
    run: () => [L('[usb] Device 0x05ac:0x0201 "Keyboard" attached on /dev/sdb1', 'info', 500)],
    ok: (ctx) => [
      L('[+] stage2_loader.exe eseguito su ACC-PC03', 'ok', 600),
      L(`[+] Callback ricevuto da ${internalIp(ctx, 40)}`, 'ok', 300, 'Il PC infetto chiama l\'attaccante: primo accesso ottenuto.'),
    ],
  },
};

/* ================================================================== */
/*  K5 — INSTALLAZIONE                                                  */
/* ================================================================== */

const K5: Record<string, RedSim> = {
  'K5-01': {
    spiega: 'Una web shell è una pagina nascosta sul server che esegue i comandi passati nell\'URL. Il nome con il punto davanti (.cache.php) la nasconde nelle liste di file.',
    run: () => [L('$ curl -s "https://www.santavenera.lab/uploads/.cache.php?c=whoami"', 'dim', 300)],
    ok: () => [
      L('www-data', 'ok', 500),
      L('[+] Web shell persistente: risponde anche dopo il riavvio del server', 'ok', 200,
        'Anche se la falla originale viene chiusa, la web shell resta: per questo serve la "ricostruzione incidente".'),
    ],
  },
  'K5-02': {
    spiega: 'Un\'attività pianificata di Windows riavvia il malware a ogni login. Il nome SvHealthSync è scelto per sembrare un servizio della clinica.',
    run: () => [L('[*] Creating scheduled task "SvHealthSync" (trigger: ONLOGON, run as SYSTEM)...', 'info', 600)],
    ok: () => [L('SUCCESS: The scheduled task "SvHealthSync" has successfully been created.', 'ok', 600,
      'Ora il malware sopravvive a riavvii e cambi password: è "persistenza".')],
  },
  'K5-03': {
    spiega: 'linPEAS cerca automaticamente configurazioni sbagliate che permettono di diventare amministratore (root). sudo -l mostra cosa l\'utente può eseguire come root.',
    run: () => [
      L('╔══════════╣ Checking \'sudo -l\'', 'info', 600),
      L('User www-data may run the following commands on web01:', 'plain', 300),
      L('    (root) NOPASSWD: /usr/bin/find', 'err', 100,
        'find si può lanciare come root senza password, e find può eseguire comandi: è una scorciatoia per diventare root (vedi GTFOBins).'),
      L('$ sudo find . -exec /bin/sh \\; -quit', 'plain', 400),
    ],
    ok: () => [L('# id', 'plain', 300), L('uid=0(root) gid=0(root) groups=0(root)', 'ok', 100, 'Privilegi di amministratore ottenuti.')],
  },
  'K5-04': {
    spiega: 'Movimento laterale: con l\'hash della password di un amministratore (pass-the-hash) si entra su altri PC della rete senza conoscere la password in chiaro.',
    run: (ctx) => [
      L(`SMB  10.10.20.0/24  445  scanning ${ctx.int(40, 80)} hosts`, 'info', 900),
      L('SMB  10.10.20.14   445  EHR-DB01   [*] Windows Server 2019 (name:EHR-DB01) (domain:SANTAVENERA) (signing:False)', 'plain', 400,
        'Il server è raggiungibile via SMB (porta 445) dalla rete in cui si trova l\'attaccante: ora prova l\'hash dell\'amministratore su ogni macchina.'),
    ],
    ok: () => [
      L('SMB  10.10.20.14   445  EHR-DB01   [+] SANTAVENERA\\admin:(hash) (Pwn3d!)', 'ok', 700,
        '"Pwn3d!" vuol dire che l\'account è amministratore anche su quel server: il database delle cartelle.'),
      L('SMB  10.10.20.31   445  AMM-FS01   [+] SANTAVENERA\\admin:(hash) (Pwn3d!)', 'ok', 200),
    ],
  },
  'K5-05': {
    spiega: '"Living off the land": usare strumenti già presenti in Windows (WMIC, PowerShell) invece di malware. L\'antivirus vede programmi legittimi e non scatta.',
    run: () => [L('Executing (Win32_Process)->Create() on ehr-db.santavenera.lab', 'info', 500)],
    ok: () => [
      L('Method execution successful.', 'ok', 300),
      L('Out Parameters: ProcessId = 6612; ReturnValue = 0;', 'plain', 60,
        'powershell -enc nasconde il comando in Base64: nei log sembra solo una stringa illeggibile.'),
    ],
  },
  'K5-06': {
    spiega: 'Session Hijacking e abuso di token OAuth: riutilizzando un cookie o bearer token già emesso, l\'attaccante accede come l\'utente autenticato senza reinserire password né MFA.',
    run: () => [L('[*] Replaying stolen OAuth Bearer token against https://portal.santavenera.lab/api/me', 'info', 500)],
    ok: () => [
      L('HTTP/2 200 OK  {"user":"dr.bianchi","role":"clinico","mfa":"bypassed_by_token"}', 'ok', 400,
        'Il server accetta il token senza chiedere nuovamente le credenziali: sessione dirottata.'),
    ],
  },
  'K5-07': {
    spiega: 'Staging locale e Shadow Copy: prima dell\'esfiltrazione l\'attaccante raccoglie e cifra i referti in un archivio temporaneo nascosto per trasferirli in un unico blocco.',
    run: () => [L('[*] Collecting /var/ehr/referti -> /tmp/.sv_stage.tar.gz (AES-256-CBC)', 'info', 600)],
    ok: () => [
      L('[+] Staged 412 clinical records -> /tmp/.cache.bin (46.8 MB encrypted)', 'ok', 400,
        'L\'archivio cifrato in /tmp riduce i segnali DLP durante il successivo trasferimento.'),
    ],
  },
  'K5-08': {
    spiega: 'MFA Fatigue (push bombing): inviare decine di notifiche MFA in pochi minuti finché un operatore stanco o ingannato da un finto messaggio IT non preme "Approva".',
    run: () => [L('[*] Sending MFA push prompts #1..#18 to m.rossi@santavenera.lab ...', 'info', 700)],
    ok: () => [
      L('[+] Push #19 APPROVED by user m.rossi (session token issued)', 'ok', 400,
        'L\'operatore ha approvato per sfinimento: accesso autenticato ottenuto senza violare la crittografia.'),
    ],
  },
};

/* ================================================================== */
/*  K6 — COMANDO E CONTROLLO                                            */
/* ================================================================== */

const K6: Record<string, RedSim> = {
  'K6-01': {
    spiega: 'Il "beacon" di Sliver chiama il server dell\'attaccante a intervalli irregolari (jitter) mimetizzandosi nel traffico HTTPS normale, e riceve ordini.',
    run: () => [L('[*] Generating mTLS beacon implant (windows/amd64, jitter 30s)...', 'info', 700)],
    ok: (ctx) => [
      L(`[*] Beacon ${hex(ctx, 8)} SANTAVENERA\\svc_ehr EHR-APP01 (windows/amd64) - check-in every 60s +/- 30s`, 'info', 700,
        'Il jitter rende gli intervalli irregolari: un analista che cerca "chiamate ogni 60 secondi esatti" non lo trova.'),
      L(`[+] Channel: mTLS -> ${RED_C2}:443 (looks like: https://cdn-updates.lab)`, 'ok', 300),
    ],
  },
  'K6-02': {
    spiega: 'DNS tunneling: i comandi viaggiano dentro richieste DNS, che quasi nessuno blocca. Ogni "sottodominio" strano è in realtà un pezzo di dati codificato.',
    run: () => [L('[*] dnscat2 server listening on cdn-sv.net (authoritative NS)', 'info', 600)],
    ok: (ctx) => [
      L('dnscat2> New window created: 1', 'info', 600),
      L(`[*] query: ${hex(ctx, 24)}.cdn-sv.net  TXT`, 'dim', 200,
        'Quella stringa esadecimale è un pezzo di comando codificato: il DNS lo trasporta senza saperlo.'),
      L('dnscat2> Session 1 established (encrypted)', 'ok', 300),
    ],
  },
  'K6-03': {
    spiega: 'Mirai prende il controllo di telecamere e dispositivi IoT con password di fabbrica e li trasforma in una botnet, pronta per un attacco DDoS.',
    run: () => [L('[scan] telnet 10.10.60.0/24 ...', 'info', 900)],
    ok: () => [
      L('[scan] 14 hosts with admin/admin', 'info', 400),
      L('[+] Enrolled 14/14 bots (IPCam firmware 2.1)', 'ok', 400,
        'Le 14 telecamere della clinica ora obbediscono all\'attaccante. Nel 2016 Mirai fece cadere mezzo Internet così.'),
    ],
  },
  'K6-04': {
    spiega: 'C2 via Cloud / Webhook API: l\'impianto usa chiamate HTTPS verso servizi cloud legittimi per ricevere comandi, rendendo inefficaci le normali blacklist IP.',
    run: () => [L('[*] Registering webhook relay https://hooks.cloud-relay.example/v1/sync ...', 'info', 600)],
    ok: (ctx) => [
      L(`[+] Webhook C2 active (session ${hex(ctx, 8)}, TLS 1.3 outbound 443)`, 'ok', 400,
        'Il traffico appare come una comune integrazione API cloud verso un dominio con certificato valido.'),
    ],
  },
  'K6-05': {
    spiega: 'C2 via Bot di Messaggistica (Telegram/API): l\'impianto esegue polling cifrato sulle API del bot per scaricare comandi ed inviare piccoli pacchetti senza aprire porte in ingresso.',
    run: () => [L('[*] Polling bot API getUpdates (encrypted TLS outbound)...', 'info', 600)],
    ok: (ctx) => [
      L(`[+] Bot channel ready (chat_id=${ctx.int(100000, 999999)}, next poll 45s)`, 'ok', 400,
        'Nessuna porta aperta verso l\'esterno: tutto passa da normali richieste HTTPS verso le API di messaggistica.'),
    ],
  },
};

/* ================================================================== */
/*  K7 — AZIONI SUGLI OBIETTIVI                                         */
/* ================================================================== */

const righePazienti = (ctx: SimCtx, campo: string): SimLine[] => {
  const nomi = ctx.pazienti.length ? ctx.pazienti : ['(nessuno)'];
  return [
    L(` id   | paziente              | ${campo}`, 'info', 400),
    L('------+-----------------------+------------------------------', 'dim', 20),
    ...nomi.map((n) => {
      const reale = ctx.prev.pazienti.find((x) => x.shortName === n || x.name.startsWith(n));
      const dato = reale?.traits ?? ctx.pick(['terapia in corso', 'diagnosi riservata', 'esami ematici', 'referto TAC']);
      return L(` ${ctx.int(1000, 9999)} | ${n.padEnd(21).slice(0, 21)} | ${dato}`, 'warn', 120);
    }),
    L(`(${nomi.length} rows)`, 'plain', 100),
  ];
};

const K7: Record<string, RedSim> = {
  'K7-01': {
    spiega: 'Con un accesso al database delle cartelle cliniche (EHR) l\'attaccante legge i dati dei pazienti con una semplice query SQL. È una violazione di riservatezza.',
    run: () => [L('Password for user ehr_ro: ********', 'dim', 400)],
    ok: () => [L('[+] Connesso a ehr-db (PostgreSQL 13). Scegli le cartelle da leggere.', 'ok', 400)],
    dati: (ctx) => righePazienti(ctx, 'dato'),
  },
  'K7-02': {
    spiega: 'Esfiltrazione: il database viene copiato (pg_dump), compresso e spedito fuori. Dati sanitari rubati valgono molto sul mercato nero e obbligano la clinica a notificare il Garante (GDPR).',
    run: () => [L('[*] pg_dump: dumping contents of table "cartelle_cliniche"...', 'info', 900)],
    ok: (ctx) => [
      L(`  % Total    % Received   Average Speed   Time`, 'dim', 300),
      L(`100  ${ctx.int(180, 260)}M  100  ${ctx.int(180, 260)}M    4.1M      0:01:02`, 'plain', 1200,
        'Centinaia di MB escono dalla rete in un minuto: un DLP o un IDS attento lo noterebbe.'),
      L('[+] Upload completato su drop.red-ops.net/dump.gz', 'ok', 200),
    ],
    dati: (ctx) => righePazienti(ctx, 'dato esfiltrato'),
  },
  'K7-03': {
    spiega: 'Il dump del database era già pubblico nella cartella /backup/ del sito: basta scaricarlo. Nessun exploit, solo un errore di configurazione.',
    run: () => [L('--2026-11-30--  https://www.santavenera.lab/backup/ehr_dump_2026.sql.gz', 'dim', 400)],
    ok: () => [
      L('HTTP request sent, awaiting response... 200 OK', 'ok', 500),
      L('Length: 48211096 (46M) [application/gzip]', 'plain', 100),
      L("'ehr_dump_2026.sql.gz' saved [48211096/48211096]", 'ok', 1100, 'Le cartelle cliniche erano su un link pubblico.'),
    ],
    dati: (ctx) => righePazienti(ctx, 'dato'),
  },
  'K7-04': {
    spiega: 'Alterare le cartelle è peggio che rubarle: una terapia sbagliata mette in pericolo il paziente. È una violazione di integrità.',
    run: () => [L('Password for user ehr_admin: ********', 'dim', 400)],
    ok: () => [
      L('UPDATE 1', 'err', 600, 'Il database conferma: 1 riga modificata. Nessun allarme, a meno che qualcuno controlli le modifiche (DLP).'),
    ],
    dati: (ctx) => [...righePazienti(ctx, 'terapia (ALTERATA)'), L('UPDATE ' + Math.max(1, ctx.pazienti.length), 'err', 200)],
  },
  'K7-05': {
    spiega: 'Il ransomware cifra i file dell\'EHR e lascia una richiesta di riscatto. Senza backup offline la clinica resta bloccata: è una violazione di disponibilità.',
    run: () => [L('[*] Enumerating /mnt/ehr_storage ...', 'info', 600)],
    ok: (ctx) => [
      L(`[*] Encrypting ${ctx.int(180000, 260000)} files (AES-256 + RSA-4096)...`, 'warn', 1400,
        'Ogni file è cifrato con una chiave che solo l\'attaccante possiede: senza backup non si recupera.'),
      L('[+] /mnt/ehr_storage/**/*.locked', 'err', 300),
      L('[+] RANSOM_NOTE.txt dropped in 1.204 directories', 'err', 200),
      L('    "I vostri dati sono cifrati. Pagate 40 BTC entro 72 ore."', 'err', 100),
    ],
  },
  'K7-06': {
    spiega: 'DDoS: hping3 inonda il portale di pacchetti SYN finché il server non riesce più a rispondere ai pazienti veri. È una violazione di disponibilità.',
    run: () => [
      L('HPING prenotazioni.santavenera.lab (eth0 198.51.100.40): S set, 40 headers + 0 data bytes', 'info', 400),
      L('hping in flood mode, no replies will be shown', 'warn', 200),
    ],
    ok: () => [
      L('[+] prenotazioni.santavenera.lab: HTTP 503 Service Unavailable (timeout 30s)', 'err', 1200,
        'Il portale non risponde: i pazienti non possono prenotare. Ogni ora di blocco è fatturato perso.'),
    ],
  },
  'K7-07': {
    spiega: 'Doppia estorsione: oltre a cifrare, i criminali minacciano di pubblicare i dati rubati su un sito di "leak". La pressione si sposta sui pazienti.',
    run: () => [L('[*] Preparing leak page "Clinica Santa Venera" — sample 2 GB', 'info', 600)],
    ok: () => [L('[+] Published. Countdown: 48:00:00', 'err', 700, 'Se la clinica non paga, i dati diventano pubblici. Pagare però non garantisce nulla.')],
  },
  'K7-08': {
    spiega: 'Un falso comunicato su un dominio sosia, in un momento di crisi, colpisce i pazienti più spaventati: disinformazione come arma.',
    run: () => [L('Building site... Total in 312 ms', 'info', 500)],
    ok: () => [L('[+] https://santavenera-news.org/comunicato-urgente online', 'err', 600)],
  },
  'K7-09': {
    spiega: 'Con l\'account social ufficiale compromesso, un post falso ha la credibilità della clinica: la fiducia di tutti i pazienti cala.',
    run: () => [L('[*] Login @ClinicaSantaVenera with stolen session cookie', 'info', 600)],
    ok: () => [L('[+] Post pubblicato: "Dati di tutti i pazienti in vendita online" — 1.2k condivisioni in 20 min', 'err', 900)],
  },
};

export const RED_SIM: Record<string, RedSim> = { ...K1, ...K2, ...K3, ...K4, ...K5, ...K6, ...K7 };
