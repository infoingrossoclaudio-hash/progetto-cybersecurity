import React, { useState } from 'react';

export interface FakeBrowserProps {
  url: string;
  onNavigate: (nextUrl: string) => void;
  noteOn: boolean;
}

type RouteKey =
  | 'home'
  | 'reparti'
  | 'referti'
  | 'contatti'
  | 'admin'
  | 'phish'
  | 'robots'
  | 'backup'
  | 'doc_org'
  | 'doc_turni'
  | 'mitre'
  | 'notfound';

function parseRoute(rawUrl: string): RouteKey {
  const u = rawUrl.trim().toLowerCase();
  if (u.includes('mitre')) return 'mitre';
  if (u.includes('santavenera-portal.org') || u.includes('santavenera-')) return 'phish';
  if (u.includes('robots.txt')) return 'robots';
  if (u.includes('organigramma')) return 'doc_org';
  if (u.includes('turni')) return 'doc_turni';
  if (u.includes('/backup') || u.includes('/docs/')) return 'backup';
  if (u.includes('/admin') || u.includes('/login') || u.includes('vpn.')) return 'admin';
  if (u.includes('/referti') || u.includes('referti.')) return 'referti';
  if (u.includes('/contatti') || u.includes('/staff')) return 'contatti';
  if (u.includes('/reparti') || u.includes('prenotazioni.')) return 'reparti';
  if (u.includes('santavenera') || u === '' || u === 'about:blank') return 'home';
  return 'notfound';
}

const REFERTI_DB = [
  { id: '101', paziente: 'Rossi Mario', esame: 'Emocromo completo', stato: 'Pronto', data: '2026-11-28' },
  { id: '102', paziente: 'Bianchi Giulia', esame: 'RMN Encefalo', stato: 'Refertato', data: '2026-11-30' },
  { id: '103', paziente: 'Verdi Luca', esame: 'ECG da sforzo', stato: 'In verifica', data: '2026-12-02' },
];

const SITE_NAV: { label: string; url: string; key: RouteKey }[] = [
  { label: 'Home', url: 'https://www.santavenera.lab/', key: 'home' },
  { label: 'Reparti', url: 'https://www.santavenera.lab/reparti', key: 'reparti' },
  { label: 'Area Referti', url: 'https://www.santavenera.lab/referti', key: 'referti' },
  { label: 'Staff & Contatti', url: 'https://www.santavenera.lab/contatti', key: 'contatti' },
  { label: 'Area Dipendenti', url: 'https://www.santavenera.lab/admin', key: 'admin' },
];

export const FakeClinicBrowser: React.FC<FakeBrowserProps> = ({ url, onNavigate, noteOn }) => {
  const route = parseRoute(url);

  // Stato interattivo Area Referti
  const [refertoQuery, setRefertoQuery] = useState('101');
  const [refertoSubmitted, setRefertoSubmitted] = useState<string | null>(null);

  // Stato interattivo Login Dipendenti
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginState, setLoginState] = useState<'idle' | 'ok' | 'err'>('idle');

  // Stato interattivo Backup preview
  const [backupFile, setBackupFile] = useState<string | null>(null);

  // Stato interattivo Prenotazione rapida
  const [bookingSent, setBookingSent] = useState(false);

  if (route === 'phish') {
    return (
      <div style={{ padding: 14, fontFamily: 'system-ui, sans-serif', color: '#1f2328', background: '#fff5f5', minHeight: '100%' }}>
        <div style={{ background: '#cf222e', color: '#fff', padding: '8px 12px', borderRadius: 4, fontSize: '0.72rem', fontWeight: 700, marginBottom: 10 }}>
          ⚠ SITO CLONE PHISHING: <code>login.santavenera-portal.org</code> (dominio falso, NON <code>santavenera.lab</code>!)
        </div>
        <div style={{ ...cardStyle, maxWidth: 320, margin: '0 auto' }}>
          <div style={{ fontWeight: 800, color: '#0f3d5e', marginBottom: 8 }}>✚ Accesso Urgente Turni — Clinica Santa Venera</div>
          {loginState === 'ok' ? (
            <div style={{ background: '#ffebe9', border: '1px solid #ff8182', color: '#cf222e', padding: 8, borderRadius: 4, fontSize: '0.72rem' }}>
              <strong>CREDENZIALI CATTURATE (MITRE T1566.002)!</strong>
              <div style={{ fontFamily: 'var(--font-mono)', marginTop: 4 }}>
                {loginUser || 'operatore@santavenera.lab'} / {loginPass || '••••••'}
              </div>
              <button
                type="button"
                onClick={() => {
                  setLoginState('idle');
                  onNavigate('https://www.santavenera.lab/');
                }}
                style={{ ...secondaryBtnStyle, marginTop: 8 }}
              >
                Torna al sito vero →
              </button>
            </div>
          ) : (
            <form
              onSubmit={(ev) => {
                ev.preventDefault();
                setLoginState('ok');
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <input
                value={loginUser}
                onChange={(ev) => setLoginUser(ev.target.value)}
                placeholder="email@santavenera.lab"
                style={{ padding: '5px 7px', border: '1px solid #8c959f', borderRadius: 4 }}
              />
              <input
                type="password"
                value={loginPass}
                onChange={(ev) => setLoginPass(ev.target.value)}
                placeholder="Password"
                style={{ padding: '5px 7px', border: '1px solid #8c959f', borderRadius: 4 }}
              />
              <button type="submit" style={primaryBtnStyle}>
                Verifica account
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  if (route === 'doc_org' || route === 'doc_turni') {
    const isOrg = route === 'doc_org';
    return (
      <div style={{ background: '#323639', minHeight: '100%', padding: 12, fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#e8eaed', fontSize: '0.7rem', marginBottom: 10 }}>
          <span>📄 {isOrg ? 'organigramma_2026.pdf' : 'turni_reparto_nov.pdf'} — Visualizzatore PDF</span>
          <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/')} style={{ ...secondaryBtnStyle, fontSize: '0.66rem' }}>
            Portale Clinica
          </button>
        </div>
        <div style={{ background: '#fff', color: '#1f2328', padding: 14, borderRadius: 4, boxShadow: '0 4px 16px rgba(0,0,0,0.4)', fontSize: '0.74rem', lineHeight: 1.5 }}>
          {isOrg ? (
            <>
              <div style={{ borderBottom: '2px solid #0f3d5e', paddingBottom: 6, marginBottom: 10 }}>
                <strong style={{ color: '#0f3d5e', fontSize: '0.9rem' }}>CLINICA SANTA VENERA — ORGANIGRAMMA 2026</strong>
                <div style={{ fontSize: '0.66rem', color: '#57606a' }}>Documento interno (pubblicato per errore in /docs/)</div>
              </div>
              <p style={{ margin: '0 0 6px' }}><strong>Direttore Sanitario:</strong> Dott. Antonio Ferri — <code>primario@santavenera.lab</code></p>
              <p style={{ margin: '0 0 6px' }}><strong>Responsabile IT:</strong> Ing. Marco Rinaldi — <code>m.rinaldi@santavenera.lab</code></p>
              <p style={{ margin: '0 0 6px' }}><strong>Helpdesk &amp; Reset Password:</strong> <code>helpdesk@santavenera.lab</code> (int. 402)</p>
              <p style={{ margin: '0 0 10px' }}><strong>Accesso remoto staff:</strong> <code>vpn.santavenera.lab</code> ·{' '}
                <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/admin')} style={linkBtnStyle}>
                  Apri Area Dipendenti →
                </button>
              </p>
              {noteOn && (
                <div style={noteBoxStyle}>
                  <strong>NOTA DIDATTICA (Google Dorks / K1-01):</strong> Un PDF interno indicizzato per errore consegna a un attaccante nomi, ruoli, email e nomi di server interni senza inviare neanche un pacchetto alla rete della clinica!
                </div>
              )}
            </>
          ) : (
            <>
              <div style={{ borderBottom: '2px solid #0f3d5e', paddingBottom: 6, marginBottom: 10 }}>
                <strong style={{ color: '#0f3d5e', fontSize: '0.9rem' }}>TURNI DI REPARTO — NOVEMBRE 2026</strong>
                <div style={{ fontSize: '0.66rem', color: '#57606a' }}>Corsia B · Accettazione · Reparto Diagnostica</div>
              </div>
              <p style={{ margin: '0 0 6px' }}><strong>Corsia B (notte 22:00–06:00):</strong> 1 infermiere di turno, accesso con badge magnetico porta est.</p>
              <p style={{ margin: '0 0 6px' }}><strong>Accettazione — Sportello 3:</strong> postazione PC condivisa (utente <code>operatore</code>).</p>
              <p style={{ margin: '0 0 10px' }}><strong>Archivio Backup:</strong>{' '}
                <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/backup')} style={linkBtnStyle}>
                  /backup/ →
                </button>
              </p>
              {noteOn && (
                <div style={noteBoxStyle}>
                  <strong>NOTA DIDATTICA (OSINT / Fisica):</strong> Conoscere orari dei turni notturni e postazioni condivise aiuta un attaccante a pianificare accessi fisici (USB drop, tailgating) o chiamate di phishing mirate.
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  if (route === 'robots') {
    return (
      <div style={{ padding: 14, fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: '#1f2328', background: '#fff', minHeight: '100%' }}>
        <div style={{ color: '#57606a', marginBottom: 8 }}># https://www.santavenera.lab/robots.txt</div>
        <div>User-agent: *</div>
        <div>
          Disallow:{' '}
          <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/admin')} style={linkBtnStyle}>
            /admin/
          </button>
        </div>
        <div>
          Disallow:{' '}
          <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/backup')} style={linkBtnStyle}>
            /backup/
          </button>
        </div>
        <div>
          Disallow:{' '}
          <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/referti')} style={linkBtnStyle}>
            /referti/
          </button>
        </div>
        {noteOn && (
          <div style={noteBoxStyle}>
            <strong>NOTA DIDATTICA (OSINT / K1-10):</strong> Il file <code>robots.txt</code> serve ai motori di ricerca, ma spesso rivela agli attaccanti le cartelle riservate (clicca su <code>/backup/</code> o <code>/admin/</code> qui sopra!).
          </div>
        )}
      </div>
    );
  }

  if (route === 'backup') {
    return (
      <div style={{ padding: 14, fontFamily: 'var(--font-mono)', fontSize: '0.73rem', color: '#1f2328', background: '#fff', minHeight: '100%' }}>
        <h3 style={{ margin: '0 0 8px', fontSize: '0.95rem', fontFamily: 'system-ui, sans-serif' }}>Index of /backup/</h3>
        <hr style={{ border: 0, borderTop: '1px solid #d0d7de', margin: '6px 0 10px' }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/')} style={linkBtnStyle}>
            [Parent Directory]
          </button>
          <button type="button" onClick={() => setBackupFile('ehr_dump')} style={linkBtnStyle}>
            ehr_dump_2026.sql.gz &nbsp;&nbsp; 2026-11-30 03:12 &nbsp;&nbsp; 4.2M
          </button>
          <button type="button" onClick={() => setBackupFile('config')} style={linkBtnStyle}>
            config.php.bak &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; 2026-10-14 18:45 &nbsp;&nbsp; 2.1K
          </button>
          <button type="button" onClick={() => setBackupFile('turni')} style={linkBtnStyle}>
            turni_reparto_2026.pdf &nbsp; 2026-12-01 08:00 &nbsp;&nbsp; 310K
          </button>
        </div>

        {backupFile && (
          <div style={{ marginTop: 12, padding: 10, background: '#f6f8fa', border: '1px solid #d0d7de', borderRadius: 4 }}>
            {backupFile === 'ehr_dump' && (
              <>
                <div style={{ fontWeight: 700, color: '#cf222e', marginBottom: 4 }}>Anteprima ehr_dump_2026.sql.gz (esempio didattico)</div>
                <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '0.68rem' }}>
{`-- MySQL dump Clinica Santa Venera (FITTIZIO)
INSERT INTO utenti VALUES (1, 'admin', 'admin', 'Amministratore');
INSERT INTO pazienti VALUES (101, 'Rossi Mario', 'Cardiologia');`}
                </pre>
              </>
            )}
            {backupFile === 'config' && (
              <>
                <div style={{ fontWeight: 700, color: '#cf222e', marginBottom: 4 }}>Anteprima config.php.bak (file di backup esposto!)</div>
                <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '0.68rem' }}>
{`<?php
$DB_HOST = "172.18.0.3";
$DB_USER = "ehr_app";
$ADMIN_DEFAULT = "admin / admin"; // TODO: cambiare in produzione!`}
                </pre>
              </>
            )}
            {backupFile === 'turni' && (
              <div style={{ fontSize: '0.72rem' }}>
                <strong>turni_reparto_2026.pdf:</strong> Elenco turni personale — contiene email interne (<code>primario@santavenera.lab</code>, <code>helpdesk@santavenera.lab</code>) utili per campagne di phishing mirato.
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

  if (route === 'mitre') {
    const fasi = [
      { f: '1. Reconnaissance', t: 'TA0043 · T1595 Active Scanning', cmd: 'nmap -sn / nmap -A' },
      { f: '2. Weaponization', t: 'TA0042 · T1587 Develop Capabilities', cmd: 'msfconsole / moduli' },
      { f: '3. Delivery', t: 'TA0001 · T1566 Phishing / Web', cmd: 'Posta / endpoint HTTP' },
      { f: '4. Exploitation', t: 'TA0002 · T1190 Exploit Public App', cmd: 'SQLi / Brute Force / MSF' },
      { f: '5. Installation', t: 'TA0003 · T1505 Web Shell / Persistence', cmd: 'Backdoor / account' },
      { f: '6. Command & Control', t: 'TA0011 · T1071 Application Layer', cmd: 'Canale C2 / Beacon' },
      { f: '7. Actions on Objectives', t: 'TA0040 · T1486 / T1041 Exfil & Impact', cmd: 'Furto dati / Ransomware' },
    ];
    return (
      <div style={{ padding: 14, fontFamily: 'system-ui, sans-serif', fontSize: '0.76rem', color: '#1f2328', background: '#fff', minHeight: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, paddingBottom: 6, borderBottom: '2px solid #c63628' }}>
          <strong style={{ color: '#c63628', fontSize: '0.9rem' }}>MITRE ATT&amp;CK · Mappa Rapida BREACH</strong>
          <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/')} style={linkBtnStyle}>
            ← Torna alla Clinica
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {fasi.map((x) => (
            <div key={x.f} style={{ padding: '6px 8px', background: '#f6f8fa', border: '1px solid #d0d7de', borderRadius: 4 }}>
              <div style={{ fontWeight: 700 }}>{x.f}</div>
              <div style={{ color: '#57606a', fontSize: '0.7rem' }}>{x.t}</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color: '#0969da', marginTop: 2 }}>{x.cmd}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (route === 'notfound') {
    return (
      <div style={{ padding: 18, fontFamily: 'system-ui, sans-serif', color: '#1f2328', background: '#fff', minHeight: '100%' }}>
        <h3 style={{ margin: '0 0 6px' }}>404 — Pagina non trovata nella rete isolata</h3>
        <p style={{ fontSize: '0.76rem', color: '#57606a', margin: '0 0 10px' }}>
          L'indirizzo <code>{url}</code> non risponde nella intranet didattica. Prova il portale della clinica:
        </p>
        <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/')} style={primaryBtnStyle}>
          Apri Clinica Santa Venera
        </button>
      </div>
    );
  }

  // Layout principale del fake sito "Clinica Santa Venera"
  const isSqliInput = (q: string) => /('|--|or\s+1\s*=\s*1|union\s+select)/i.test(q);
  const refertiResult =
    refertoSubmitted === null
      ? []
      : isSqliInput(refertoSubmitted)
        ? REFERTI_DB
        : REFERTI_DB.filter((r) => r.id === refertoSubmitted.trim());

  return (
    <div style={{ fontFamily: 'system-ui, -apple-system, sans-serif', color: '#1f2328', background: '#f8fafc', minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header del fake sito */}
      <header style={{ background: '#0f3d5e', color: '#fff', padding: '10px 14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => onNavigate('https://www.santavenera.lab/')}
            style={{ background: 'none', border: 0, color: '#fff', fontWeight: 800, fontSize: '0.92rem', cursor: 'pointer', padding: 0, textAlign: 'left' }}
          >
            ✚ CLINICA SANTA VENERA
            <span style={{ display: 'block', fontSize: '0.64rem', fontWeight: 400, opacity: 0.85 }}>
              Poliambulatorio · Diagnostica · Portale Pazienti
            </span>
          </button>
          <span style={{ fontSize: '0.64rem', background: 'rgba(255,255,255,0.16)', padding: '2px 7px', borderRadius: 10 }}>
            Emergenze: 080-555-0199
          </span>
        </div>
        <nav style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
          {SITE_NAV.map((n) => (
            <button
              key={n.key}
              type="button"
              onClick={() => onNavigate(n.url)}
              style={{
                background: route === n.key ? '#fff' : 'rgba(255,255,255,0.14)',
                color: route === n.key ? '#0f3d5e' : '#fff',
                border: 0,
                borderRadius: 4,
                padding: '3px 8px',
                fontSize: '0.7rem',
                fontWeight: route === n.key ? 700 : 500,
                cursor: 'pointer',
              }}
            >
              {n.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Corpo della pagina */}
      <main style={{ padding: 14, flex: 1, fontSize: '0.76rem', lineHeight: 1.45 }}>
        {route === 'home' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ background: '#e8f3fb', border: '1px solid #b6d8f2', borderRadius: 6, padding: 12 }}>
              <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0f3d5e', marginBottom: 4 }}>
                Benvenuto sul Portale Online della Clinica Santa Venera
              </div>
              <p style={{ margin: '0 0 8px', color: '#2b4558' }}>
                Consulta i tuoi referti clinici, prenota visite specialistiche o accedi all'area riservata del personale sanitario.
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/referti')} style={primaryBtnStyle}>
                  Consulta Referti
                </button>
                <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/admin')} style={secondaryBtnStyle}>
                  Accesso Dipendenti
                </button>
                <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/robots.txt')} style={secondaryBtnStyle}>
                  robots.txt
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
              <div style={cardStyle}>
                <strong>Prenotazione rapida</strong>
                <div style={{ fontSize: '0.68rem', color: '#57606a', margin: '4px 0 6px' }}>Visita cardiologica o analisi</div>
                <button
                  type="button"
                  onClick={() => setBookingSent(true)}
                  style={{ ...secondaryBtnStyle, width: '100%' }}
                >
                  {bookingSent ? '✓ Richiesta inviata' : 'Prenota online'}
                </button>
              </div>
              <div style={cardStyle}>
                <strong>Servizi IT &amp; VPN</strong>
                <div style={{ fontSize: '0.68rem', color: '#57606a', margin: '4px 0 6px' }}>
                  Portale staff su <code>vpn.santavenera.lab</code>
                </div>
                <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/contatti')} style={{ ...secondaryBtnStyle, width: '100%' }}>
                  Elenco Staff
                </button>
              </div>
            </div>
          </div>
        )}

        {route === 'reparti' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h3 style={{ margin: 0, fontSize: '0.88rem', color: '#0f3d5e' }}>Reparti della Clinica</h3>
            {[
              ['Cardiologia', 'Primario: Dott. A. Ferri · Referti online attivi'],
              ['Radiologia & Diagnostica', 'Server immagini DICOM su rete interna'],
              ['Laboratorio Analisi', 'Referti scaricabili con codice numerico (es. 101, 102)'],
              ['Pronto Soccorso', 'Attivo H24 · Terminali connessi al database cartelle'],
            ].map(([nome, desc]) => (
              <div key={nome} style={cardStyle}>
                <strong>{nome}</strong>
                <div style={{ fontSize: '0.7rem', color: '#57606a', marginTop: 2 }}>{desc}</div>
              </div>
            ))}
          </div>
        )}

        {route === 'referti' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 style={{ margin: 0, fontSize: '0.88rem', color: '#0f3d5e' }}>Area Referti Online</h3>
            <p style={{ margin: 0, fontSize: '0.72rem', color: '#57606a' }}>
              Inserisci il codice del tuo referto (es. <code>101</code>) oppure prova un input SQLi didattico (es. <code>' OR 1=1 --</code>).
            </p>
            <form
              onSubmit={(ev) => {
                ev.preventDefault();
                setRefertoSubmitted(refertoQuery);
              }}
              style={{ display: 'flex', gap: 6 }}
            >
              <input
                value={refertoQuery}
                onChange={(ev) => setRefertoQuery(ev.target.value)}
                placeholder="Codice referto (es. 101)"
                style={{ flex: 1, padding: '5px 8px', border: '1px solid #8c959f', borderRadius: 4, fontFamily: 'var(--font-mono)', fontSize: '0.73rem' }}
              />
              <button type="submit" style={primaryBtnStyle}>
                Cerca
              </button>
            </form>

            {refertoSubmitted !== null && (
              <div style={cardStyle}>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.66rem', color: '#57606a', marginBottom: 6 }}>
                  Query eseguita: <code>SELECT * FROM referti WHERE id = '{refertoSubmitted}'</code>
                </div>
                {isSqliInput(refertoSubmitted) && (
                  <div style={{ background: '#ffebe9', border: '1px solid #ff8182', color: '#cf222e', padding: '6px 8px', borderRadius: 4, marginBottom: 8, fontSize: '0.7rem' }}>
                    <strong>⚠ SQL INJECTION RIUSCITA (MITRE T1190 / K4-04)!</strong> Senza query parametrizzate o WAF, la condizione sempre vera restituisce le cartelle di tutti i pazienti!
                  </div>
                )}
                {refertiResult.length ? (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.7rem' }}>
                    <thead>
                      <tr style={{ textAlign: 'left', borderBottom: '1px solid #d0d7de' }}>
                        <th>ID</th>
                        <th>Paziente</th>
                        <th>Esame</th>
                        <th>Stato</th>
                      </tr>
                    </thead>
                    <tbody>
                      {refertiResult.map((r) => (
                        <tr key={r.id} style={{ borderBottom: '1px solid #eaeef2' }}>
                          <td>{r.id}</td>
                          <td>{r.paziente}</td>
                          <td>{r.esame}</td>
                          <td>{r.stato}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div style={{ color: '#57606a', fontSize: '0.72rem' }}>Nessun referto trovato per "{refertoSubmitted}". Prova 101, 102 o 103.</div>
                )}
              </div>
            )}
          </div>
        )}

        {route === 'contatti' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h3 style={{ margin: 0, fontSize: '0.88rem', color: '#0f3d5e' }}>Staff &amp; Contatti Pubblici</h3>
            {[
              ['Dott. Antonio Ferri', 'Direttore Sanitario', 'primario@santavenera.lab'],
              ['Elena Conti', 'Responsabile Risorse Umane', 'hr@santavenera.lab'],
              ['Supporto Tecnico IT', 'Helpdesk interno (reset password)', 'helpdesk@santavenera.lab'],
            ].map(([nome, ruolo, mail]) => (
              <div key={mail} style={cardStyle}>
                <strong>{nome}</strong> — <span style={{ color: '#57606a' }}>{ruolo}</span>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: '#0969da', marginTop: 2 }}>{mail}</div>
              </div>
            ))}
            {noteOn && (
              <div style={noteBoxStyle}>
                <strong>NOTA DIDATTICA (OSINT / K1-02):</strong> Pubblicare nomi, ruoli e indirizzi email sul sito aziendale facilita lo <em>spear-phishing</em> e il <em>pretexting</em> verso l'helpdesk.
              </div>
            )}
          </div>
        )}

        {route === 'admin' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 style={{ margin: 0, fontSize: '0.88rem', color: '#0f3d5e' }}>Area Riservata Dipendenti</h3>
            {loginState === 'ok' ? (
              <div style={{ background: '#ffebe9', border: '1px solid #ff8182', borderRadius: 6, padding: 10 }}>
                <div style={{ fontWeight: 800, color: '#cf222e', marginBottom: 4 }}>
                  ⚠ ACCESSO AMMINISTRATORE OTTENUTO (MITRE T1078 / Credenziali deboli)
                </div>
                <p style={{ margin: '0 0 8px', fontSize: '0.72rem' }}>
                  Sei entrato senza MFA con credenziali predefinite/deboli. Da qui un attaccante può accedere ai backup o al database cartelle.
                </p>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" onClick={() => onNavigate('https://www.santavenera.lab/backup')} style={primaryBtnStyle}>
                    Apri /backup/
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginState('idle');
                      setLoginUser('');
                      setLoginPass('');
                    }}
                    style={secondaryBtnStyle}
                  >
                    Esci
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(ev) => {
                  ev.preventDefault();
                  const u = loginUser.trim().toLowerCase();
                  const p = loginPass.trim();
                  if ((u === 'admin' && (p === 'admin' || p === 'password')) || (u === 'operatore' && p === 'Clinica2024!')) {
                    setLoginState('ok');
                  } else {
                    setLoginState('err');
                  }
                }}
                style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 320 }}
              >
                <label style={{ fontSize: '0.7rem', fontWeight: 600 }}>
                  Username
                  <input
                    value={loginUser}
                    onChange={(ev) => setLoginUser(ev.target.value)}
                    placeholder="es. admin"
                    style={{ display: 'block', width: '100%', marginTop: 3, padding: '5px 7px', border: '1px solid #8c959f', borderRadius: 4 }}
                  />
                </label>
                <label style={{ fontSize: '0.7rem', fontWeight: 600 }}>
                  Password
                  <input
                    type="password"
                    value={loginPass}
                    onChange={(ev) => setLoginPass(ev.target.value)}
                    placeholder="es. admin"
                    style={{ display: 'block', width: '100%', marginTop: 3, padding: '5px 7px', border: '1px solid #8c959f', borderRadius: 4 }}
                  />
                </label>
                {loginState === 'err' && (
                  <div style={{ color: '#cf222e', fontSize: '0.7rem' }}>Credenziali errate. (Suggerimento didattico: prova admin / admin)</div>
                )}
                <button type="submit" style={primaryBtnStyle}>
                  Accedi
                </button>
              </form>
            )}
          </div>
        )}
      </main>

      {/* Footer con fingerprint realistico */}
      <footer style={{ background: '#eef2f6', borderTop: '1px solid #d0d7de', padding: '6px 14px', fontSize: '0.64rem', color: '#57606a', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
        <span>© 2026 Clinica Santa Venera (scenario didattico BREACH)</span>
        <span style={{ fontFamily: 'var(--font-mono)' }}>Apache/2.4.69 (Debian) · PHP 8.2</span>
      </footer>
    </div>
  );
};

const cardStyle: React.CSSProperties = {
  background: '#fff',
  border: '1px solid #d0d7de',
  borderRadius: 6,
  padding: 10,
};

const primaryBtnStyle: React.CSSProperties = {
  background: '#0f3d5e',
  color: '#fff',
  border: 0,
  borderRadius: 4,
  padding: '5px 10px',
  fontSize: '0.72rem',
  fontWeight: 600,
  cursor: 'pointer',
};

const secondaryBtnStyle: React.CSSProperties = {
  background: '#fff',
  color: '#0f3d5e',
  border: '1px solid #0f3d5e',
  borderRadius: 4,
  padding: '4px 9px',
  fontSize: '0.7rem',
  fontWeight: 600,
  cursor: 'pointer',
};

const linkBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 0,
  padding: 0,
  color: '#0969da',
  textDecoration: 'underline',
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: 'inherit',
  textAlign: 'left',
};

const noteBoxStyle: React.CSSProperties = {
  marginTop: 12,
  padding: '8px 10px',
  background: '#fff8c5',
  border: '1px solid #d4a72c',
  borderRadius: 4,
  fontFamily: 'system-ui, sans-serif',
  fontSize: '0.7rem',
  color: '#4d2d00',
};
