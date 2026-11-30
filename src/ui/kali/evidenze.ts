import type { AreaId } from '../../engine/types';
import { CLINIC_PUBLIC, L, SimCtx, SimLine } from './sim';

/**
 * Come appare ogni vulnerabilità della clinica nell'output dei tool di ricognizione.
 * Il tipo di tool decide il formato: una porta in Nmap, un percorso in Dirb,
 * un plugin in WPScan, un appunto nel sopralluogo.
 */
export type ToolKind = 'nmap' | 'shodan' | 'web' | 'wpscan' | 'dirb' | 'nikto' | 'osint' | 'dns' | 'fisico' | 'va';

type Gen = (ctx: SimCtx) => SimLine[];

const EVIDENZE: Record<string, Partial<Record<ToolKind | 'any', Gen>>> = {
  'WEB-1': {
    wpscan: () => [
      L('[+] WordPress version 6.1.1 identified (Outdated, released on 2022-11-15).', 'warn', 300),
      L('[+] wp-file-manager', 'plain', 200),
      L(' | Location: https://www.santavenera.lab/wp-content/plugins/wp-file-manager/', 'dim', 40),
      L(' | Last Updated: 2026-09-02 | [!] The version is out of date, the latest version is 8.0.1', 'warn', 40),
      L(' | [!] 1 vulnerability identified:', 'err', 120),
      L(' | [!] Title: File Manager < 6.9 - Unauthenticated Arbitrary File Upload leading to RCE', 'err', 60,
        'RCE = Remote Code Execution: chiunque, senza login, può caricare un file PHP ed eseguirlo sul server. È la falla che sblocca la carta K4-03.'),
      L(' |     Fixed in: 6.9', 'ok', 40, 'Basterebbe aggiornare il plugin: è il lavoro della carta Blue "Patch management".'),
    ],
    any: () => [
      L('[+] https://www.santavenera.lab  WordPress 6.1.1, plugin wp-file-manager 6.0 (vulnerabile)', 'warn', 200,
        'Il sito dichiara versioni vecchie nel codice HTML: chi attacca le confronta con i database delle vulnerabilità note.'),
    ],
  },
  'WEB-2': {
    dirb: () => [
      L('+ https://www.santavenera.lab/backup/ (CODE:200|SIZE:1532)', 'err', 200,
        'CODE 200 = la cartella esiste ed è leggibile da chiunque. Una cartella /backup/ pubblica è un regalo per l\'attaccante.'),
      L('    ==> DIRECTORY: https://www.santavenera.lab/backup/', 'warn', 40),
      L('+ https://www.santavenera.lab/backup/ehr_dump_2026.sql.gz (CODE:200|SIZE:48211096)', 'err', 120,
        'Un dump del database (48 MB) lasciato sul sito: contiene le cartelle cliniche. Sblocca la carta K7-03.'),
    ],
    nikto: () => [
      L('+ /backup/: Directory indexing found.', 'err', 200, 'Il server elenca i file della cartella come una pagina "Index of": nessuno ha disattivato l\'indicizzazione.'),
      L('+ /backup/ehr_dump_2026.sql.gz: Database backup file found.', 'err', 80),
    ],
    any: () => [
      L('[+] Index of /backup  ->  ehr_dump_2026.sql.gz  (48 MB)', 'err', 200,
        'Google ha indicizzato una cartella che doveva restare privata. Si trova con una ricerca: intitle:"index of" site:santavenera.lab'),
    ],
  },
  'WEB-3': {
    nikto: () => [
      L('+ /referti/view?id=1: Parameter "id" may be vulnerable to SQL injection (error-based).', 'err', 300,
        'Nikto ha messo un apice \' nel parametro e il sito ha risposto con un errore del database: segno che l\'input finisce dentro la query SQL senza filtri.'),
      L('+ Server leaks database errors: "You have an error in your SQL syntax; check the manual..."', 'warn', 80),
    ],
    any: () => [
      L('[+] https://referti.santavenera.lab/view?id=  -> errore SQL con input \' (possibile SQL injection)', 'err', 200,
        'Il portale referti non controlla cosa scrive l\'utente nel parametro id: sblocca la carta K4-04.'),
    ],
  },
  'RETE-1': {
    nmap: () => [
      L('443/tcp  open  ssl/http  SV-SSLVPN gateway 6.2.4', 'warn', 300,
        'La porta 443 della VPN risponde e rivela la versione del software: 6.2.4.'),
      L('| vulners: CVE-2026-3117  9.8  https://vulners.com/cve/CVE-2026-3117', 'err', 120,
        'Punteggio CVSS 9.8 su 10: critica. Esiste un exploit pubblico e la patch non è installata. Sblocca K2-04 e K4-02.'),
    ],
    shodan: () => [
      L(`${CLINIC_PUBLIC.RETE}  vpn.santavenera.lab  443  "SV-SSLVPN 6.2.4"`, 'warn', 200),
      L('  Vulns: CVE-2026-3117 (critical, exploit pubblico)', 'err', 80,
        'Shodan ha già scansionato la VPN al posto tuo: l\'attaccante non manda neanche un pacchetto alla clinica.'),
    ],
  },
  'RETE-2': {
    nmap: () => [
      L('3389/tcp open  ms-wbt-server Microsoft Terminal Services', 'warn', 300,
        'La porta 3389 è il Desktop Remoto (RDP) di Windows, aperto su Internet: chiunque può provare a fare login.'),
      L('| rdp-ntlm-info: Target_Name: SANTAVENERA  DNS_Computer_Name: AMM-RDP01.santavenera.lab', 'plain', 80),
      L('| rdp-enum-encryption: NLA: not required', 'err', 80, 'Senza NLA il server mostra la schermata di login a chiunque: si possono provare password all\'infinito.'),
    ],
    shodan: () => [
      L(`${CLINIC_PUBLIC.RETE}  rdp.santavenera.lab  3389  "Remote Desktop Protocol"  screenshot: Windows Server 2016 login`, 'warn', 200,
        'Shodan conserva perfino lo screenshot della schermata di login del server.'),
    ],
  },
  'PERS-1': {
    any: (ctx) => [
      L(`[+] ${ctx.pick(['m.rinaldi', 'a.deluca', 's.marino'])}@santavenera.lab  -> trovata in 3 breach (Canva 2019, Wattpad 2020, ComboList-2026)`, 'err', 300,
        'Questa email compare in database rubati ad altri siti. Se la persona usa la stessa password anche al lavoro, l\'attaccante la conosce già.'),
      L(`[+] ${ctx.pick(['f.gallo', 'r.costa', 'l.bianchi'])}@santavenera.lab  -> trovata in 1 breach (LinkedIn 2021)`, 'warn', 120),
      L('[*] 7 indirizzi su 15 compaiono in data breach pubblici', 'info', 100),
    ],
  },
  'PERS-2': {
    any: () => [
      L('[transcript] Helpdesk: "Mi dica il nome utente e le resetto la password, la nuova arriva via SMS al numero che mi detta."', 'err', 400,
        'L\'operatore non ha chiesto nessuna prova di identità: chi chiama può farsi resettare la password di un altro. Rende più forte la carta K3-05.'),
      L('[note] Nessuna richiamata di verifica, nessun codice dipendente richiesto.', 'warn', 100),
    ],
  },
  'FIS-1': {
    any: () => [
      L('[obs 10:42] Corsia B, postazione infermieri: PC acceso con EHR aperto, nessun blocco schermo dopo 15 min.', 'err', 300,
        'Un PC lasciato sbloccato è un accesso già fatto: basta sedersi. Sblocca la carta K4-09.'),
    ],
  },
  'FIS-2': {
    any: () => [
      L('[obs 11:05] Sala attesa e accettazione: porte USB frontali attive, nessun blocco. Cartello "carica il telefono qui".', 'err', 300,
        'Se i PC eseguono in automatico ciò che c\'è sulla chiavetta, basta che qualcuno la inserisca. Sblocca K4-10.'),
    ],
  },
  'FORN-1': {
    dns: () => [
      L('tac-maint.santavenera.lab.   300  IN  CNAME  remote.medimaging-service.lab.', 'warn', 200,
        'Un sottodominio punta al fornitore della TAC: c\'è un canale di accesso remoto tra il fornitore e la clinica.'),
      L('[+] crt.sh: certificato per tac-maint.santavenera.lab emesso 2021, mai rinnovato con nuovo proprietario', 'plain', 120),
      L('[+] Porta 22 (SSH) aperta su tac-maint, banner "MediImaging Remote Support - shared account"', 'err', 120,
        '"Shared account": tutti i tecnici del fornitore usano la stessa password, sempre attiva. Sblocca K4-08.'),
    ],
    shodan: () => [
      L(`${CLINIC_PUBLIC.FORNITORI}  tac-maint.santavenera.lab  22  "SSH-2.0-OpenSSH_7.4 MediImaging Remote Support"`, 'err', 200,
        'Accesso remoto del manutentore TAC sempre acceso e raggiungibile da Internet.'),
    ],
  },
  'FORN-2': {
    dns: () => [
      L('lab-esterno.santavenera.lab.  300  IN  A  198.51.100.33', 'warn', 200),
      L('[+] Portale "Laboratorio Analisi Esterno" ancora online, ultimo aggiornamento contratto: 2023', 'err', 120,
        'Il contratto con il laboratorio è finito ma l\'account non è mai stato disattivato: un accesso dimenticato. Sblocca K4-08.'),
    ],
  },
  'IOT-1': {
    nmap: () => [
      L('104/tcp  open  dicom   Orthanc DICOM server 1.9.7', 'err', 300,
        'La porta 104 è il protocollo DICOM: il PACS, l\'archivio delle immagini radiologiche (TAC, risonanze), esposto in rete.'),
      L('8042/tcp open  http    Orthanc Explorer  (login: orthanc/orthanc)', 'err', 120,
        'Credenziali di fabbrica mai cambiate: chiunque entra nell\'archivio. Sblocca K4-06.'),
    ],
    shodan: () => [
      L(`${CLINIC_PUBLIC.IOT}  pacs.santavenera.lab  104  "DICOM Server Response: Orthanc"`, 'err', 200,
        'Shodan indicizza i server di immagini mediche esposti: in tutto il mondo ce ne sono migliaia.'),
    ],
  },
  'IOT-2': {
    nmap: () => [
      L('554/tcp  open  rtsp    IPCam RTSP stream', 'warn', 300, 'RTSP è il flusso video delle telecamere.'),
      L('80/tcp   open  http    IPCam web admin  (default creds admin/admin accepted)', 'err', 120,
        'Telecamere con password di fabbrica: possono essere prese e messe in una botnet (Mirai). Sblocca K4-06 e K6-03.'),
    ],
    shodan: () => [
      L(`${CLINIC_PUBLIC.IOT}  cam-ingresso.santavenera.lab  554  "IPCam RTSP"  (14 telecamere stesso firmware)`, 'err', 200,
        'Shodan trova le telecamere della clinica: tutte con lo stesso firmware e la stessa password.'),
    ],
  },
};

const NULLA: Record<AreaId, Partial<Record<ToolKind | 'any', string>>> = {
  WEB: {
    any: 'Nessuna versione vulnerabile o file esposto: sito aggiornato, header di sicurezza presenti.',
    dirb: 'Nessuna cartella sensibile trovata (solo /, /contatti, /reparti).',
  },
  RETE: { any: 'Solo 443/tcp aperta (HTTPS aggiornato). Nessun servizio di gestione esposto.' },
  PERSONE: { any: 'Nessuna email del personale in data breach noti. Help desk chiede il codice dipendente.' },
  FISICO: { any: 'Badge controllati all\'ingresso dei reparti, PC con blocco schermo, USB disattivate.' },
  FORNITORI: { any: 'Accessi dei fornitori tramite VPN dedicata con MFA. Nessun account orfano trovato.' },
  IOT: { any: 'Dispositivi medicali su VLAN isolata, non raggiungibili da Internet.' },
};

export function evidenza(ctx: SimCtx, area: AreaId, vuln: string, kind: ToolKind): SimLine[] {
  if (vuln === 'SAFE' || !EVIDENZE[vuln]) {
    const n = NULLA[area];
    return [
      L(`[-] ${area}: ${n[kind] ?? n.any ?? 'nessun risultato interessante.'}`, 'dim', 250,
        'Configurazione sicura: in quest\'area la clinica ha fatto i compiti. All\'attaccante conviene cercare altrove.'),
    ];
  }
  const e = EVIDENZE[vuln];
  const gen = e[kind] ?? e.any ?? Object.values(e)[0];
  return gen ? gen(ctx) : [];
}

/** Evidenze di tutte le aree appena scoperte. */
export function evidenzeScoperte(ctx: SimCtx, kind: ToolKind): SimLine[] {
  return ctx.scoperte.flatMap((s) => evidenza(ctx, s.area, s.vuln, kind));
}
