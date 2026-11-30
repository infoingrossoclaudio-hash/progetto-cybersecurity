import { AREAS, type AreaId } from '../../engine/types';
import { VULNS_BY_SIM_ID } from '../../engine/data';
import { hex, L, SimCtx, SimLine } from './sim';

/** Output simulato delle 36 carte Blue quando vengono giocate. */
export interface BlueSim {
  run: (ctx: SimCtx) => SimLine[];
  spiega: string;
}

const chiuse = (ctx: SimCtx): AreaId[] =>
  AREAS.filter((a) => !ctx.prev.superficie[a].chiusa && ctx.next.superficie[a].chiusa);

const viste = (ctx: SimCtx): AreaId[] =>
  AREAS.filter((a) => !ctx.prev.superficie[a].vistaDalBlue && ctx.next.superficie[a].vistaDalBlue);

const nomeVuln = (id: string) => (id === 'SAFE' ? 'configurazione sicura' : VULNS_BY_SIM_ID[id]?.name ?? id);

const righeChiuse = (ctx: SimCtx, verbo: string): SimLine[] => {
  const c = chiuse(ctx);
  if (!c.length) return [L('[*] Nessuna falla nota da chiudere in questo momento.', 'dim', 200)];
  return c.map((a) => L(`[+] ${a}: ${verbo} -> "${nomeVuln(ctx.next.superficie[a].vulnId)}" CHIUSA`, 'ok', 300,
    'Una falla chiusa non si può più sfruttare: le carte Red che la richiedevano diventano inutili.'));
};

const righeViste = (ctx: SimCtx): SimLine[] => {
  const v = viste(ctx);
  if (!v.length) return [L('[*] Nessuna area nuova da analizzare.', 'dim', 200)];
  return v.map((a) => {
    const id = ctx.next.superficie[a].vulnId;
    return L(`[${id === 'SAFE' ? '-' : '!'}] ${a}: ${nomeVuln(id)}`, id === 'SAFE' ? 'dim' : 'warn', 400,
      id === 'SAFE' ? undefined : 'Il difensore ora conosce questa falla e può chiuderla con Patch o Hardening prima che il Red la usi.');
  });
};

export const BLUE_SIM: Record<string, BlueSim> = {
  /* ---------------- PREVENZIONE ---------------- */
  'BP-01': {
    spiega: 'Il patch management installa gli aggiornamenti di sicurezza. Ogni CVE chiusa è un exploit pubblico che smette di funzionare.',
    run: (ctx) => [
      L('Hit:1 http://deb.santavenera.lab/debian bookworm-security InRelease', 'dim', 400),
      L('Reading package lists... Done', 'plain', 300),
      L('The following packages will be upgraded: sv-sslvpn wordpress wp-file-manager referti-portal', 'info', 300),
      L('Unpacking ... Setting up ... done', 'plain', 1000),
      ...righeChiuse(ctx, 'patch installata'),
    ],
  },
  'BP-02': {
    spiega: 'L\'hardening toglie ciò che non serve e cambia le impostazioni di fabbrica: password di default, cartelle pubbliche, servizi esposti.',
    run: (ctx) => [
      L('PLAY [hardening santavenera] ***************************************', 'plain', 300),
      L('TASK [disable-default-creds] ****************************************', 'plain', 500),
      L('changed: [pacs.santavenera.lab]  changed: [cam-ingresso.santavenera.lab]', 'ok', 300),
      L('TASK [close-dir-index] **********************************************', 'plain', 400),
      L('changed: [www.santavenera.lab]', 'ok', 200),
      ...righeChiuse(ctx, 'configurazione corretta'),
      L(`PLAY RECAP  ok=14  changed=${3 + chiuse(ctx).length}  failed=0`, 'plain', 300),
    ],
  },
  'BP-03': {
    spiega: 'Con l\'autenticazione a più fattori (MFA) una password rubata non basta più: serve anche la chiave fisica o il telefono della persona.',
    run: () => [
      L('[+] MFA policy "FIDO2-required" enforced on: vpn, ehr, social', 'ok', 500),
      L('[+] 37 sessioni con sola password revocate', 'ok', 300,
        'Le credenziali rubate dal Red smettono di funzionare: per entrare servirebbe anche la chiave FIDO2.'),
    ],
  },
  'BP-04': {
    spiega: 'Un Web Application Firewall (ModSecurity con regole OWASP CRS) legge ogni richiesta HTTP e blocca quelle che somigliano ad attacchi: SQL injection, scanner, upload malevoli.',
    run: () => [
      L('ModSecurity: SecRuleEngine On (was DetectionOnly)', 'ok', 400,
        'DetectionOnly si limita a segnalare; On blocca davvero con 403 Forbidden.'),
      L('Loaded OWASP CRS v4.0 — 712 rules, paranoia level 2', 'info', 300),
    ],
  },
  'BP-05': {
    spiega: 'La segmentazione divide la rete in zone (VLAN): se l\'attaccante entra dall\'amministrazione, non raggiunge i dispositivi medicali o il database.',
    run: () => [
      L('table inet sv_filter {', 'dim', 300),
      L('  chain forward { policy drop;', 'plain', 60, '"policy drop": tutto ciò che non è esplicitamente permesso viene scartato.'),
      L('    iifname "vlan-amm" oifname "vlan-med" drop', 'plain', 40),
      L('    iifname "vlan-iot" oifname != "vlan-iot" drop', 'plain', 40),
      L('[+] Segmentazione attiva: VLAN-MED e VLAN-IOT isolate', 'ok', 300),
    ],
  },
  'BP-06': {
    spiega: 'Il filtro email con sandbox apre gli allegati in una macchina virtuale prima di consegnarli: se la macro prova a scaricare qualcosa, l\'email va in quarantena.',
    run: () => [
      L('rspamd: sandbox enabled for office/pdf attachments', 'ok', 400),
      L('rspamd: DMARC policy=reject for lookalike domains', 'ok', 200,
        'DMARC rifiuta le email che fingono di venire da domini non autorizzati.'),
    ],
  },
  'BP-07': {
    spiega: 'La formazione con simulazioni di phishing insegna al personale a riconoscere email sospette e a segnalarle invece di cliccare.',
    run: (ctx) => [
      L('[*] Campagna simulata "phishing_q2" inviata a 214 dipendenti', 'info', 500),
      L(`[*] Click: ${ctx.int(8, 14)}%  -> segnalazioni corrette: ${ctx.int(55, 70)}%`, 'ok', 400,
        'Chi clicca nella simulazione riceve subito una mini-lezione: la volta dopo segnala.'),
    ],
  },
  'BP-08': {
    spiega: 'Procedura di callback: l\'help desk non resetta password su richiesta telefonica, ma richiama la persona al numero interno registrato.',
    run: (ctx) => [L('[+] Policy help desk aggiornata: verifica fuori banda obbligatoria', 'ok', 400), ...righeChiuse(ctx, 'procedura introdotta')],
  },
  'BP-09': {
    spiega: 'USBGuard blocca le chiavette non autorizzate e il controllo accessi verifica i badge: si chiudono le porte fisiche dell\'attacco.',
    run: (ctx) => [
      L('usbguard: default policy = block', 'ok', 300, 'Una chiavetta sconosciuta non viene nemmeno montata: niente autorun, niente finta tastiera.'),
      L('badge-ctl: 3 varchi senza controllo riattivati, badge 125 kHz in sostituzione', 'ok', 300),
      ...righeChiuse(ctx, 'accessi controllati'),
    ],
  },
  'BP-10': {
    spiega: 'Gestione fornitori: accessi remoti solo quando servono, account personali e disattivati a fine contratto (Zero Trust).',
    run: (ctx) => [
      L('[+] Account condiviso "maint" disattivato, chiave vendor_key revocata', 'ok', 400),
      L('[+] Accesso fornitori via ZTNA con MFA e finestra oraria', 'ok', 300),
      ...righeChiuse(ctx, 'accesso fornitore rivisto'),
    ],
  },
  'BP-11': {
    spiega: 'Minimo privilegio: ogni utente ha solo i permessi che servono, e i privilegi da amministratore si chiedono solo per il tempo necessario (Just-In-Time).',
    run: () => [
      L('[+] 41 account rimossi dal gruppo "Domain Admins"', 'ok', 400),
      L('[+] Elevazione JIT: max 60 minuti, approvazione richiesta', 'ok', 200),
    ],
  },
  'BP-12': {
    spiega: 'Cifrare il database (TDE) fa sì che un file rubato sia illeggibile senza la chiave conservata in un modulo hardware (HSM).',
    run: () => [L('ALTER TABLE cartelle_cliniche ENABLE ENCRYPTION;  -- key: kms-hsm/ehr-2026', 'ok', 600)],
  },
  'BP-13': {
    spiega: 'Un backup offline e immutabile non può essere cancellato né cifrato dal ransomware: è l\'unica vera assicurazione contro il riscatto.',
    run: (ctx) => [
      L(`Archive name: ehr-2026-11-30  Number of files: ${ctx.int(200000, 260000)}`, 'plain', 1200),
      L('This archive:  212.48 GB   Deduplicated: 18.02 GB', 'plain', 100),
      L('[+] Vault in sola scrittura (WORM), scollegato dalla rete dopo la copia', 'ok', 300),
    ],
  },
  'BP-14': {
    spiega: 'Prebunking: avvisare i pazienti prima che arrivi la truffa ("non chiediamo mai dati via SMS") li rende resistenti alle fake news.',
    run: () => [L('[+] Messaggio inviato a 8.400 pazienti via app e sito', 'ok', 500)],
  },

  /* ---------------- RILEVAMENTO ---------------- */
  'BD-01': {
    spiega: 'Il SIEM raccoglie i log di tutti i sistemi e li correla: un singolo evento può sembrare innocuo, tre insieme raccontano un attacco.',
    run: () => [
      L('wazuh-manager is running...  agents active: 186', 'ok', 400),
      L('[+] Correlation rules loaded: 3.412 (MITRE ATT&CK mapping on)', 'info', 300),
    ],
  },
  'BD-02': {
    spiega: 'Suricata è un IDS: analizza i pacchetti di rete e li confronta con migliaia di firme di attacchi noti, ad esempio le scansioni Nmap.',
    run: () => [
      L('<Notice> - This is Suricata version 7.0.6 RELEASE running in SYSTEM mode', 'plain', 400),
      L('<Info> - 48212 signatures processed', 'info', 600),
    ],
  },
  'BD-03': {
    spiega: 'Analizzare i log del web server rivela gli scanner: migliaia di 404 in pochi minuti e User-Agent come "Nikto" o "WPScan".',
    run: () => [L('[+] goaccess: alerting on User-Agent ~ (dirb|nikto|wpscan|sqlmap)', 'ok', 400)],
  },
  'BD-04': {
    spiega: 'L\'EDR osserva cosa fanno i programmi sui PC (non solo cosa sono): Word che lancia PowerShell è un comportamento sospetto anche se nessun antivirus conosce il file.',
    run: () => [L('[+] EDR policy "block-office-child-process" attiva su 186 endpoint', 'ok', 500)],
  },
  'BD-05': {
    spiega: 'Il DLP sul database segnala accessi anomali alle cartelle: chi legge 200 cartelle in un minuto non è un medico in corsia.',
    run: () => [L('[+] DLP: soglia 10 record/min per utente, alert su export massivi', 'ok', 500)],
  },
  'BD-06': {
    spiega: 'dnstwist genera tutte le varianti del dominio (lettere scambiate, trattini, altre estensioni) e controlla quali sono state registrate: così si scoprono i siti clone.',
    run: () => [
      L('original*      santavenera.lab           198.51.100.20', 'plain', 600),
      L('addition       santavenera-portal.org    203.0.113.80  MX', 'err', 300,
        'Un dominio sosia registrato di recente e con server di posta: tipico per phishing.'),
      L('hyphenation    santa-venera.lab          -', 'dim', 100),
    ],
  },
  'BD-07': {
    spiega: 'Collegare videosorveglianza e log dei badge permette di vedere chi entra davvero e se qualcuno passa senza badge.',
    run: () => [L('[+] Correlazione badge/CCTV attiva su 6 varchi', 'ok', 500)],
  },
  'BD-08': {
    spiega: 'Un canale di segnalazione interno fa del personale un sensore: chi riceve una telefonata strana lo segnala in un click.',
    run: () => [L('[+] Pulsante "Segnala sospetto" attivo su posta e telefoni', 'ok', 500)],
  },
  'BD-09': {
    spiega: 'La threat intelligence studia le tattiche dei gruppi criminali: sapere cosa faranno permette di prepararsi alla mossa successiva.',
    run: () => [
      L('[*] Pulling IoC feeds: 3 sources, 1.204 new indicators', 'info', 600),
      L('[+] Profilo avversario aggiornato: prossime mosse probabili', 'ok', 300),
    ],
  },
  'BD-10': {
    spiega: 'Il servizio aziendale di Have I Been Pwned avvisa quando un\'email del dominio compare in un breach: si forza il cambio password prima che l\'attaccante la usi.',
    run: (ctx) => [
      L('[*] Domain search santavenera.lab: 7 account in breach pubblici', 'warn', 500),
      L('[+] Reset password forzato per 7 account', 'ok', 300),
      ...righeChiuse(ctx, 'password cambiate'),
    ],
  },
  'BD-11': {
    spiega: 'Un vulnerability assessment interno fa la stessa ricognizione dell\'attaccante, ma prima di lui: chi trova la falla per primo decide come va a finire.',
    run: (ctx) => [L(`[*] Scan interno avviato (task ${hex(ctx, 6)})`, 'info', 1200), ...righeViste(ctx)],
  },
  'BD-12': {
    spiega: 'Un penetration test commissionato: hacker etici attaccano la clinica con permesso e consegnano un report con tutte le falle trovate.',
    run: (ctx) => [
      L('[*] Report pentest ricevuto — 3 aree verificate, TTP dell\'avversario osservate', 'info', 900),
      ...righeViste(ctx),
      L('[+] Mosse preparate dal Red visibili per questo round', 'ok', 300),
    ],
  },
  'BD-13': {
    spiega: 'Una cartella civetta (honeypot) è un record finto che nessun medico apre mai: se qualcuno lo legge, è sicuramente un attaccante.',
    run: () => [L('[+] Record "Paziente_Civetta_00" inserito, alert su qualsiasi lettura', 'ok', 500)],
  },

  /* ---------------- RISPOSTA ---------------- */
  'BR-01': {
    spiega: 'Un piano di risposta agli incidenti scritto prima: quando succede, ognuno sa cosa fare e le difese lavorano insieme.',
    run: () => [L('[+] Playbook IR attivato: team di crisi convocato, difese coordinate', 'ok', 500)],
  },
  'BR-02': {
    spiega: 'Isolare l\'host lo stacca dalla rete (tranne che dal SOC): il malware resta lì ma non può più comunicare né spostarsi.',
    run: () => [L('[+] Host isolato: traffico consentito solo verso soc.santavenera.lab', 'ok', 500)],
  },
  'BR-03': {
    spiega: 'Velociraptor raccoglie artefatti da tutti i PC (attività pianificate, file recenti, connessioni) per ricostruire cosa ha fatto l\'attaccante ed eliminarlo.',
    run: (ctx) => {
      const out = [L('[*] Hunt "Windows.Persistence.ScheduledTasks" on 186 clients', 'info', 900)];
      if (ctx.prev.red.catena.length > ctx.next.red.catena.length) {
        out.push(L('[!] EHR-APP01: task "SvHealthSync" -> C:\\ProgramData\\svchost_upd.exe (unsigned)', 'warn', 400,
          'Un\'attività con nome credibile ma file non firmato in ProgramData: è la persistenza dell\'attaccante.'));
        out.push(L('[+] Artefatto rimosso, hash aggiunto alla blocklist', 'ok', 300));
      } else {
        out.push(L('[*] Nessun artefatto eliminabile con le prove attuali', 'dim', 300));
      }
      return out;
    },
  },
  'BR-04': {
    spiega: 'Ruotare tutte le credenziali (password, chiavi, token) rende inutile tutto ciò che l\'attaccante ha rubato finora.',
    run: () => [
      L('[+] 1.208 password e 34 chiavi API ruotate', 'ok', 700),
      L('[+] Tutte le sessioni attive terminate', 'ok', 200, 'Anche l\'attaccante viene buttato fuori e le password che aveva non valgono più.'),
    ],
  },
  'BR-05': {
    spiega: 'Ripristinare dal backup offline: si cancellano i sistemi cifrati e si ricaricano i dati puliti. Il riscatto non serve più.',
    run: (ctx) => [
      L('Extracting archive ehr-2026-11-30 ...', 'info', 1200),
      ctx.next.ransomwareRipristinati > ctx.prev.ransomwareRipristinati
        ? L('[+] EHR ripristinato da backup immutabile: ransomware neutralizzato', 'ok', 400)
        : L('[*] Ripristino completato (nessun dato cifrato da recuperare)', 'dim', 300),
    ],
  },
  'BR-06': {
    spiega: 'Il GDPR (art. 33) obbliga a notificare al Garante una violazione di dati personali entro 72 ore. Farlo in tempo evita sanzioni pesanti.',
    run: () => [L('[+] Notifica art. 33 inviata al Garante — protocollo GPDP-2026-' + '0471', 'ok', 600)],
  },
  'BR-07': {
    spiega: 'Comunicare in modo trasparente e verificato ai pazienti coinvolti recupera fiducia e toglie forza al ricatto degli attaccanti.',
    run: () => [L('[+] Comunicazione firmata inviata ai pazienti coinvolti, numero verde attivo', 'ok', 500)],
  },
  'BR-08': {
    spiega: 'Takedown: si chiede al registrar di sospendere il dominio sosia usato per phishing o falsi comunicati.',
    run: () => [L('[+] Abuse report accettato: santavenera-portal.org sospeso (clientHold)', 'ok', 700)],
  },
  'BR-09': {
    spiega: 'Una smentita rapida dal canale ufficiale (account ripristinato e verificato) ferma la disinformazione prima che si diffonda.',
    run: () => [L('[+] Account ripristinato, MFA attivato, smentita ufficiale pubblicata', 'ok', 600)],
  },
};
