import React, { useState } from 'react';
import type { Schermo, Segnale, Sev } from '../kali/schermi';

/**
 * Le "finestre" simulate della postazione: browser, posta, dashboard SOC, EDR...
 * Grafica volutamente generica: nessun marchio reale.
 */

const Segnali: React.FC<{ segnali?: Segnale[]; note: boolean }> = ({ segnali, note }) =>
  note && segnali?.length ? (
    <div className="scr-segnali">
      <div className="scr-segnali-tag">SEGNALI D'ALLARME</div>
      <ol>
        {segnali.map((s, i) => (
          <li key={i}>{s.testo}</li>
        ))}
      </ol>
    </div>
  ) : null;

const SEV_CLASS: Record<Sev, string> = {
  Critica: 'scr-sev-crit',
  Alta: 'scr-sev-high',
  Media: 'scr-sev-med',
  Bassa: 'scr-sev-low',
  Info: 'scr-sev-info',
};

export function Corpo({
  s,
  note,
  onNavigate,
}: {
  s: Schermo;
  note: boolean;
  onNavigate?: (url: string) => void;
}): React.ReactElement {
  switch (s.app) {
    case 'ricerca':
      return (
        <div className="scr-pad">
          <div className="scr-searchbox">{s.query}</div>
          {s.risultati.map((r, i) => (
            <div
              key={i}
              className={`scr-result ${r.evid ? 'scr-evid' : ''}`}
              onClick={() => onNavigate?.(r.url)}
              role={onNavigate ? 'button' : undefined}
              tabIndex={onNavigate ? 0 : undefined}
              onKeyDown={(ev) => {
                if (onNavigate && (ev.key === 'Enter' || ev.key === ' ')) {
                  ev.preventDefault();
                  onNavigate(r.url);
                }
              }}
              style={onNavigate ? { cursor: 'pointer' } : undefined}
              title={onNavigate ? `Apri ${r.url}` : undefined}
            >
              <div className="scr-result-url">{r.url}</div>
              <div className="scr-result-title" style={onNavigate ? { textDecoration: 'underline' } : undefined}>
                {r.titolo}
              </div>
              <div className="scr-result-snip">{r.snippet}</div>
            </div>
          ))}
        </div>
      );

    case 'shodan':
      return (
        <div className="scr-shodan">
          <div className="scr-shodan-nav">
            <div className="scr-shodan-brand">
              <span className="scr-shodan-logo">SHODAN</span>
              <span className="scr-shodan-tag">Search Engine for the Internet of Everything</span>
            </div>
            <div className="scr-shodan-navlinks">
              <span>Explore</span>
              <span>Pricing</span>
              <span>Docs</span>
            </div>
          </div>
          <div className="scr-shodan-searchbar">
            <span className="scr-shodan-prompt">query:</span>
            <code className="scr-shodan-query">{s.query}</code>
            <span className="scr-shodan-btn">Search</span>
          </div>
          <div className="scr-shodan-meta">
            <span>
              Total Results: <strong>{s.totale}</strong>
            </span>
            <span>Facets: Port · Organization · Vulnerability</span>
          </div>
          <div className="scr-shodan-list">
            {s.hosts.map((h, i) => (
              <div
                key={i}
                className={`scr-shodan-host ${h.evid ? 'is-highlighted' : ''}`}
                onClick={() => onNavigate?.(h.host)}
                style={onNavigate ? { cursor: 'pointer' } : undefined}
                title={onNavigate ? `Apri ${h.host}` : undefined}
              >
                <div className="scr-shodan-host-top">
                  <div>
                    <span className="scr-shodan-ip">{h.ip}</span>
                    <span className="scr-shodan-hostname">{h.host}</span>
                  </div>
                  <div className="scr-ports">
                    {h.porte.map((p) => (
                      <span key={p} className="scr-shodan-port">
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
                <pre className="scr-shodan-banner">{h.banner}</pre>
                {h.vulns.length > 0 && (
                  <div className="scr-vulns">
                    {h.vulns.map((v) => (
                      <span key={v} className="scr-shodan-vuln">
                        {v}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      );

    case 'breach': {
      const pwned = s.righe.length > 0;
      return (
        <div className="scr-hibp">
          <div className="scr-hibp-nav">
            <span className="scr-hibp-logo">&apos;;--have i been pwned?</span>
            <div className="scr-hibp-links">
              <span>Home</span>
              <span>Notify me</span>
              <span>Domain search</span>
              <span>Who&apos;s been pwned</span>
            </div>
          </div>
          <div className={`scr-hibp-hero ${pwned ? 'is-pwned' : 'is-safe'}`}>
            <div className="scr-hibp-title">
              {pwned ? 'Oh no — pwned!' : 'Good news — no pwnage found!'}
            </div>
            <div className="scr-hibp-sub">
              {pwned
                ? `Trovati ${s.righe.length} account compromessi sul dominio ${s.dominio} in data breach noti.`
                : `Nessun account del dominio ${s.dominio} risulta esposto nei data breach indicizzati.`}
            </div>
          </div>
          <div className="scr-hibp-body">
            {s.righe.map((r, i) => (
              <div
                key={i}
                className="scr-hibp-card"
                onClick={() => onNavigate?.('https://www.santavenera.lab/admin')}
                style={onNavigate ? { cursor: 'pointer' } : undefined}
                title={onNavigate ? 'Prova accesso sul portale Clinica' : undefined}
              >
                <div className="scr-hibp-card-head">
                  <span className="scr-hibp-email">{r.email}</span>
                  <span className="scr-hibp-badge">EXPOSED</span>
                </div>
                {r.password && (
                  <div className="scr-hibp-pass">
                    <span>Password in chiaro / leak:</span> <code>{r.password}</code>
                  </div>
                )}
                <div className="scr-hibp-sources">
                  {r.fonti.map((f) => (
                    <span key={f} className="scr-hibp-source">
                      {f}
                    </span>
                  ))}
                </div>
                {onNavigate && (
                  <div className="scr-hibp-cta">Verifica credenziali su Area Dipendenti →</div>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'social':
      return <SocialOsint s={s} note={note} onNavigate={onNavigate} />;

    case 'report':
      return (
        <div className="scr-pad">
          <div className="scr-big">{s.intestazione}</div>
          <table className="scr-table">
            <tbody>
              {s.righe.map((r, i) => (
                <tr
                  key={i}
                  className={r.evid ? 'scr-evid' : ''}
                  onClick={() => {
                    if (!onNavigate) return;
                    const txt = `${r.k} ${r.v}`.toLowerCase();
                    if (txt.includes('refert')) onNavigate('https://www.santavenera.lab/referti');
                    else if (txt.includes('backup') || txt.includes('dir')) onNavigate('https://www.santavenera.lab/backup');
                    else if (txt.includes('vpn') || txt.includes('admin') || txt.includes('login')) onNavigate('https://www.santavenera.lab/admin');
                    else onNavigate('https://www.santavenera.lab/');
                  }}
                  style={onNavigate ? { cursor: 'pointer' } : undefined}
                  title={onNavigate ? 'Apri nel browser della clinica' : undefined}
                >
                  <td className="scr-k">{r.k}</td>
                  <td>{r.v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case 'vulnscan':
      return (
        <div className="scr-pad">
          <div className="scr-muted">Target: {s.target}</div>
          <table className="scr-table">
            <thead>
              <tr>
                <th>Gravità</th>
                <th>Vulnerabilità</th>
                <th>CVSS</th>
              </tr>
            </thead>
            <tbody>
              {s.righe.map((r, i) => (
                <tr
                  key={i}
                  onClick={() => {
                    if (!onNavigate) return;
                    const txt = `${r.nome} ${r.host}`.toLowerCase();
                    if (txt.includes('sql') || txt.includes('refert')) onNavigate('https://www.santavenera.lab/referti');
                    else if (txt.includes('backup') || txt.includes('index')) onNavigate('https://www.santavenera.lab/backup');
                    else onNavigate('https://www.santavenera.lab/admin');
                  }}
                  style={onNavigate ? { cursor: 'pointer' } : undefined}
                  title={onNavigate ? 'Ispeziona nel browser della clinica' : undefined}
                >
                  <td>
                    <span className={`scr-sev ${SEV_CLASS[r.sev]}`}>{r.sev}</span>
                  </td>
                  <td>
                    {r.nome}
                    <div className="scr-muted">{r.host}</div>
                  </td>
                  <td className="scr-mono">{r.cvss}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case 'documento':
      return (
        <div className="scr-doc">
          <div className="scr-doc-ribbon">
            <span className="scr-doc-app">W</span>
            <span className="scr-doc-filename">Referto_Clinico_Riservato.docm</span>
            <span className="scr-doc-ext">DOCM · MACRO ENABLED</span>
          </div>
          <div className="scr-doc-bar">
            <span className="scr-doc-warn-ico">!</span>
            <span>{s.barra}</span>
          </div>
          <div className="scr-doc-canvas">
            <div className="scr-doc-page">
              <div className="scr-doc-letterhead">
                <div>
                  <div className="scr-doc-org">CLINICA SANTA VENERA · S.R.L.</div>
                  <div className="scr-doc-suborg">U.O. Diagnostica &amp; Refertazione Digitale</div>
                </div>
                <span className="scr-doc-stamp">CONFIDENZIALE</span>
              </div>
              <div className="scr-doc-divider" />
              {s.corpo.map((c, i) => (
                <p key={i} className={i === 0 ? 'scr-doc-head' : 'scr-doc-line'}>
                  {c}
                </p>
              ))}
              <div className="scr-doc-macrobox">
                <span className="scr-doc-macro-tag">VBA AutoOpen()</span>
                <code>Shell &quot;powershell -nop -w hidden -enc ...&quot;</code>
              </div>
            </div>
          </div>
        </div>
      );

    case 'mail':
      return <Posta s={s} note={note} onNavigate={onNavigate} />;

    case 'login':
      return <PhishLogin s={s} note={note} />;

    case 'campagna': {
      const tot = Math.max(1, s.inviate);
      const barre: [string, number, string][] = [
        ['Inviate', s.inviate, '#8b949e'],
        ['Aperte', s.aperte, '#38bdf8'],
        ['Click sul link', s.click, '#facc15'],
        ['Password inserite', s.credenziali, '#f87171'],
      ];
      return (
        <div className="scr-pad">
          <div className="scr-big">{s.nome}</div>
          {barre.map(([l, v, c]) => (
            <div key={l} className="scr-bar-row">
              <span>{l}</span>
              <div className="scr-bar">
                <div style={{ width: `${Math.max(2, (v / tot) * 100)}%`, background: c }} />
              </div>
              <span className="scr-mono">{v}</span>
            </div>
          ))}
          <div className="scr-timeline">
            {s.eventi.map((e, i) => (
              <div key={i}>
                <span className="scr-mono scr-muted">{e.ora}</span> {e.testo}
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'chiamata':
      return (
        <div className="scr-call">
          <div className="scr-call-head">
            <div className="scr-big">{s.contatto}</div>
            <div className="scr-muted">
              {s.numero} · {s.durata}
            </div>
          </div>
          <div className="scr-call-body">
            {s.battute.map((b, i) => (
              <div key={i} className={`scr-bubble ${b.chi === 'attaccante' ? 'scr-bubble-a' : 'scr-bubble-v'}`}>
                {b.testo}
              </div>
            ))}
          </div>
          {s.esito && <div className="scr-call-esito">{s.esito}</div>}
        </div>
      );

    case 'dispositivo':
      return (
        <div className="scr-pad">
          <div className="scr-big">{s.intestazione}</div>
          <pre className="scr-pre">{s.righe.join('\n')}</pre>
        </div>
      );

    case 'ehr':
      return (
        <div className="scr-pad">
          <div className="scr-muted">Utente collegato: {s.utente}</div>
          <table className="scr-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Paziente</th>
                <th>Reparto</th>
                <th>Dato</th>
              </tr>
            </thead>
            <tbody>
              {s.righe.map((r, i) => (
                <tr key={i} className={r.alterato ? 'scr-evid' : ''}>
                  <td className="scr-mono">{r.id}</td>
                  <td>{r.paziente}</td>
                  <td>{r.reparto}</td>
                  <td className={r.alterato ? 'scr-red' : ''}>{r.dato}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case 'riscatto':
      return (
        <div className="scr-ransom">
          <div className="scr-ransom-title">I TUOI FILE SONO STATI CIFRATI</div>
          <p>{s.file.toLocaleString('it-IT')} file dell'archivio clinico sono stati cifrati con AES-256.</p>
          <p>Per riavere i dati paga {s.importo}. Dopo la scadenza la chiave verrà distrutta e i dati pubblicati.</p>
          <div className="scr-ransom-timer">{s.scadenza}</div>
        </div>
      );

    case 'leak':
      return (
        <div className="scr-leak">
          <div className="scr-leak-name">{s.vittima}</div>
          <div className="scr-row">
            <span>Dati: {s.dimensione}</span>
            <span className="scr-red scr-mono">{s.countdown}</span>
          </div>
          <p>{s.descrizione}</p>
        </div>
      );

    case 'post':
      return (
        <div className="scr-pad">
          <div className={`scr-post ${s.tipo === 'news' ? 'scr-post-news' : ''}`}>
            <div className="scr-row">
              <strong>{s.autore}</strong>
              {s.verificato && <span className="scr-chip">verificato</span>}
            </div>
            <p>{s.testo}</p>
            <div className="scr-muted">{s.condivisioni.toLocaleString('it-IT')} condivisioni</div>
          </div>
          <Segnali segnali={s.segnali} note={note} />
        </div>
      );

    case 'servizio': {
      const max = Math.max(...s.richieste, 1);
      return (
        <div className="scr-pad">
          <div className="scr-503">{s.stato}</div>
          <div className="scr-muted">Richieste al secondo</div>
          <div className="scr-spark">
            {s.richieste.map((v, i) => (
              <div key={i} style={{ height: `${Math.max(3, (v / max) * 100)}%` }} className={v > 1000 ? 'hot' : ''} />
            ))}
          </div>
        </div>
      );
    }

    case 'siem':
      return (
        <div className="scr-pad scr-dark">
          <div className="scr-histo" aria-hidden="true">
            {Array.from({ length: 24 }, (_, i) => {
              const h = i >= 19 ? 55 + ((i * 37) % 45) : 8 + ((i * 53) % 22);
              return <div key={i} style={{ height: `${h}%` }} className={i >= 19 ? 'hot' : ''} />;
            })}
          </div>
          <div className="scr-muted">Eventi nelle ultime 24 ore — picco adesso</div>
          <div className="scr-kpis">
            <div className="scr-kpi scr-kpi-crit">
              <b>{s.contatori.critici}</b>critici
            </div>
            <div className="scr-kpi scr-kpi-high">
              <b>{s.contatori.alti}</b>alti
            </div>
            <div className="scr-kpi">
              <b>{s.contatori.medi}</b>medi
            </div>
          </div>
          <table className="scr-table">
            <thead>
              <tr>
                <th>Ora</th>
                <th>Liv.</th>
                <th>Descrizione</th>
              </tr>
            </thead>
            <tbody>
              {s.regole.map((r, i) => (
                <tr key={i} className={r.evid ? 'scr-evid' : ''}>
                  <td className="scr-mono">{r.ora}</td>
                  <td>
                    <span className={`scr-sev ${r.livello >= 12 ? 'scr-sev-crit' : r.livello >= 8 ? 'scr-sev-high' : 'scr-sev-info'}`}>{r.livello}</span>
                  </td>
                  <td>
                    {r.descrizione}
                    <div className="scr-muted scr-mono">src {r.sorgente}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case 'edr':
      return (
        <div className="scr-pad scr-dark">
          <div className="scr-muted">Albero dei processi — {s.host}</div>
          <div className="scr-tree">
            {s.albero.map((n, i) => (
              <div key={i} className={`scr-node ${n.sospetto ? 'scr-node-bad' : ''}`} style={{ marginLeft: n.livello * 12 }}>
                <span className="scr-mono">{n.livello > 0 ? '└ ' : ''}{n.processo}</span>
                {n.cmd && <div className="scr-small scr-mono">{n.cmd}</div>}
              </div>
            ))}
          </div>
          {s.azione && <div className="scr-flag">{s.azione}</div>}
        </div>
      );

    case 'quarantena':
      return (
        <div className="scr-pad">
          <table className="scr-table">
            <thead>
              <tr>
                <th>Mittente / oggetto</th>
                <th>Punt.</th>
                <th>Stato</th>
              </tr>
            </thead>
            <tbody>
              {s.righe.map((r, i) => (
                <tr key={i} className={r.evid ? 'scr-evid' : ''}>
                  <td>
                    <div className="scr-mono">{r.da}</div>
                    <div className="scr-muted">{r.oggetto}</div>
                  </td>
                  <td className="scr-mono">{r.punteggio}</td>
                  <td>{r.stato}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case 'pacchetti':
      return <Pacchetti s={s} />;

    case 'cctv':
      return (
        <div className="scr-pad">
          <div className="scr-cctv">
            <span className="scr-rec">REC</span> Varco {s.varco}
          </div>
          {s.eventi.map((e, i) => (
            <div key={i} className={`scr-card ${e.evid ? 'scr-evid' : ''}`}>
              <span className="scr-mono scr-muted">{e.ora}</span> {e.testo}
            </div>
          ))}
        </div>
      );
  }
}

/* ------------------------------------------------------------------ */
/*  Analizzatore di rete: lista pacchetti, dettaglio e dump esadecimale */
/* ------------------------------------------------------------------ */

type PacchettiS = Extract<Schermo, { app: 'pacchetti' }>;

function protoClass(proto: string, info: string): string {
  if (info.includes('RST')) return 'pk-rst';
  if (proto.startsWith('DNS')) return 'pk-dns';
  if (proto.startsWith('TLS')) return 'pk-tls';
  if (info.includes('SYN, ACK')) return 'pk-synack';
  if (info.includes('SYN')) return 'pk-syn';
  return 'pk-tcp';
}

function hexDump(text: string): string[] {
  const bytes = Array.from(new TextEncoder().encode(text)).slice(0, 64);
  const header = [0x45, 0x00, 0x00, 0x3c, 0x1c, 0x46, 0x40, 0x00, 0x40, 0x06];
  const all = [...header, ...bytes];
  const rows: string[] = [];
  for (let i = 0; i < all.length; i += 16) {
    const chunk = all.slice(i, i + 16);
    const hx = chunk.map((b) => b.toString(16).padStart(2, '0')).join(' ');
    const asc = chunk.map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.')).join('');
    rows.push(`${i.toString(16).padStart(4, '0')}  ${hx.padEnd(47)}  ${asc}`);
  }
  return rows;
}

const Pacchetti: React.FC<{ s: PacchettiS }> = ({ s }) => {
  const first = Math.max(0, s.righe.findIndex((r) => r.evid));
  const [sel, setSel] = useState(first);
  const r = s.righe[Math.min(sel, s.righe.length - 1)];
  const porte = r?.info.match(/(\d+)\s*→\s*(\d+)/);
  const flags = r?.info.match(/\[([A-Z, ]+)\]/)?.[1];
  return (
    <div className="pk">
      <div className="pk-filter">
        <span className="pk-filter-lbl">Filtro:</span> {s.filtro}
      </div>
      <div className="pk-list">
        <table className="pk-table">
          <thead>
            <tr>
              <th>N.</th>
              <th>Tempo</th>
              <th>Origine</th>
              <th>Destinazione</th>
              <th>Proto</th>
              <th>Info</th>
            </tr>
          </thead>
          <tbody>
            {s.righe.map((x, i) => (
              <tr key={i} className={`${protoClass(x.proto, x.info)} ${i === sel ? 'pk-sel' : ''}`} onClick={() => setSel(i)}>
                <td>{x.n}</td>
                <td>{x.t}</td>
                <td>{x.src}</td>
                <td>{x.dst}</td>
                <td>{x.proto}</td>
                <td>{x.info}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {r && (
        <div className="pk-detail">
          <div>▸ Frame {r.n}: {60 + r.info.length} byte sul cavo</div>
          <div>▸ Ethernet II, Src: 00:1a:2b:{(r.n % 99).toString(16).padStart(2, '0')}:4c:5d, Dst: 00:50:56:c0:00:08</div>
          <div>▸ Internet Protocol Version 4, Src: {r.src}, Dst: {r.dst}</div>
          {r.proto.startsWith('DNS') ? (
            <div className="pk-open">▾ Domain Name System (query): {r.info.replace('Standard query ', '')}</div>
          ) : r.proto.startsWith('TLS') ? (
            <div className="pk-open">▾ Transport Layer Security: {r.info}</div>
          ) : (
            <div className="pk-open">
              ▾ Transmission Control Protocol, Src Port: {porte?.[1] ?? '—'}, Dst Port: {porte?.[2] ?? '—'}
              {flags && <div className="pk-flags">Flags: {flags}</div>}
            </div>
          )}
        </div>
      )}
      {r && <pre className="pk-hex">{hexDump(`${r.src}>${r.dst} ${r.info}`).join('\n')}</pre>}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  OSINT Social interattivo: profili espandibili + collegamenti       */
/* ------------------------------------------------------------------ */

type SocialS = Extract<Schermo, { app: 'social' }>;

const SocialOsint: React.FC<{ s: SocialS; note: boolean; onNavigate?: (url: string) => void }> = ({ s, note, onNavigate }) => {
  const [selected, setSelected] = useState<number | null>(0);
  return (
    <div className="scr-pad">
      {s.profili.map((p, i) => {
        const isOpen = selected === i;
        const guessEmail = `${p.nome.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.')}@santavenera.lab`;
        return (
          <div
            key={i}
            className="scr-card scr-profile"
            onClick={() => setSelected(isOpen ? null : i)}
            style={{ cursor: 'pointer', borderColor: isOpen ? '#0969da' : undefined }}
          >
            <div className="scr-avatar">{p.nome.split(' ').map((x) => x[0]).join('')}</div>
            <div style={{ flex: 1 }}>
              <div className="scr-result-title" style={{ textDecoration: 'underline' }}>
                {p.nome}
              </div>
              <div className="scr-muted">{p.ruolo}</div>
              {p.righe.map((r, j) => (
                <div key={j} className="scr-small">
                  {r}
                </div>
              ))}
              {note && p.evid && <div className="scr-flag">{p.evid}</div>}
              {isOpen && (
                <div
                  style={{
                    marginTop: 8,
                    padding: '7px 9px',
                    background: '#f6f8fa',
                    border: '1px solid #d0d7de',
                    borderRadius: 4,
                    fontSize: '0.7rem',
                  }}
                  onClick={(ev) => ev.stopPropagation()}
                >
                  <div style={{ fontWeight: 700, marginBottom: 3 }}>Dettagli OSINT estratti (EXIF &amp; profilo):</div>
                  <div className="scr-mono">Email stimata: {guessEmail}</div>
                  <div className="scr-muted">Metadati foto: Clinica Santa Venera · Reparto interno</div>
                  {onNavigate && (
                    <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => onNavigate('https://www.santavenera.lab/contatti')}
                        style={{ background: '#0f3d5e', color: '#fff', border: 0, borderRadius: 3, padding: '3px 7px', fontSize: '0.68rem', cursor: 'pointer' }}
                      >
                        Verifica in Rubrica Staff →
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('https://www.santavenera.lab/admin')}
                        style={{ background: '#fff', color: '#0f3d5e', border: '1px solid #0f3d5e', borderRadius: 3, padding: '3px 7px', fontSize: '0.68rem', cursor: 'pointer' }}
                      >
                        Apri Portale Login →
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Login Phishing interattivo: inserisci credenziali finte e cattura  */
/* ------------------------------------------------------------------ */

type LoginS = Extract<Schermo, { app: 'login' }>;

const PhishLogin: React.FC<{ s: LoginS; note: boolean }> = ({ s, note }) => {
  const [u, setU] = useState('operatore@santavenera.lab');
  const [p, setP] = useState('');
  const [extra, setExtra] = useState<{ ora: string; utente: string; password: string }[]>([]);
  const tutte = [...s.catturate, ...extra];

  return (
    <div className="scr-pad">
      <form
        className="scr-login"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!u.trim()) return;
          const now = new Date().toTimeString().slice(0, 5);
          setExtra((arr) => [...arr, { ora: now, utente: u.trim(), password: p || '(vuota)' }]);
          setP('');
        }}
      >
        <div className="scr-login-brand">{s.marchio}</div>
        <input
          className="scr-input"
          value={u}
          onChange={(ev) => setU(ev.target.value)}
          placeholder="nome.cognome@santavenera.lab"
          style={{ width: '100%', boxSizing: 'border-box' }}
        />
        <input
          className="scr-input"
          type="password"
          value={p}
          onChange={(ev) => setP(ev.target.value)}
          placeholder="Inserisci una password di prova..."
          style={{ width: '100%', boxSizing: 'border-box' }}
        />
        <button type="submit" className="scr-login-btn" style={{ width: '100%', border: 0, cursor: 'pointer' }}>
          Accedi
        </button>
      </form>
      {tutte.length > 0 && (
        <table className="scr-table">
          <tbody>
            {tutte.map((c, i) => (
              <tr key={i} className="scr-evid">
                <td>{c.ora}</td>
                <td className="scr-mono">{c.utente}</td>
                <td className="scr-mono">{c.password}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Segnali segnali={s.segnali} note={note} />
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Client di posta: cartelle, elenco messaggi, lettura                 */
/* ------------------------------------------------------------------ */

type MailS = Extract<Schermo, { app: 'mail' }>;

const Posta: React.FC<{ s: MailS; note: boolean; onNavigate?: (url: string) => void }> = ({ s, note, onNavigate }) => {
  const [selMail, setSelMail] = useState<number>(0);
  const [attachClicked, setAttachClicked] = useState(false);
  const altri = [
    {
      da: 'Direzione Sanitaria <direzione@santavenera.lab>',
      ogg: 'Riunione di reparto giovedì',
      ora: '08:12',
      corpo: ['Buongiorno a tutto il personale,', 'ricordiamo la riunione di coordinamento giovedì alle 10:00 in Aula Magna.'],
    },
    {
      da: 'Servizio Mensa <mensa@santavenera.lab>',
      ogg: 'Menù della settimana',
      ora: 'ieri',
      corpo: ['In allegato il menù settimanale della mensa interna della Clinica Santa Venera.'],
    },
  ];
  const nomeMitt = s.da.split('<')[0].trim();
  const isMain = selMail === 0;
  const other = !isMain ? altri[selMail - 1] : null;
  return (
    <div className="ml">
      <div className="ml-folders">
        <div className="ml-folder ml-on" onClick={() => setSelMail(0)} style={{ cursor: 'pointer' }}>
          Posta in arrivo <b>3</b>
        </div>
        <div className="ml-folder">Inviata</div>
        <div className="ml-folder">Bozze</div>
        <div className="ml-folder">Spam</div>
        <div className="ml-folder">Cestino</div>
      </div>
      <div className="ml-main">
        <div className="ml-list">
          <div className={`ml-item ${selMail === 0 ? 'ml-item-on' : ''}`} onClick={() => setSelMail(0)} style={{ cursor: 'pointer' }}>
            <span className="ml-unread" />
            <span className="ml-from">{nomeMitt}</span>
            <span className="ml-subj">{s.oggetto}</span>
            <span className="ml-time">adesso</span>
          </div>
          {altri.map((a, i) => (
            <div
              key={i}
              className={`ml-item ${selMail === i + 1 ? 'ml-item-on' : ''}`}
              onClick={() => setSelMail(i + 1)}
              style={{ cursor: 'pointer' }}
            >
              <span className="ml-from">{a.da.split('<')[0].trim()}</span>
              <span className="ml-subj">{a.ogg}</span>
              <span className="ml-time">{a.ora}</span>
            </div>
          ))}
        </div>
        <div className="scr-mail">
          {isMain ? (
            <>
              {s.banner && <div className="scr-mail-banner">{s.banner}</div>}
              <div className="scr-mail-head">
                <div className="scr-mail-subj">{s.oggetto}</div>
                <div>
                  <span className="scr-muted">Da: </span>
                  <span className={note ? 'scr-red' : ''}>{s.da}</span>
                </div>
                <div>
                  <span className="scr-muted">A: </span>
                  {s.a}
                </div>
              </div>
              <div className="scr-mail-body">
                {s.corpo.map((c, i) => (
                  <p key={i}>{c}</p>
                ))}
                {s.link && (
                  <button
                    type="button"
                    className="scr-mail-btn"
                    title="https://login.santavenera-portal.org/turni"
                    onClick={() => onNavigate?.('https://login.santavenera-portal.org/turni')}
                    style={{ border: 0, cursor: 'pointer' }}
                  >
                    {s.link}
                  </button>
                )}
                {s.link && <div className="ml-hover">https://login.santavenera-portal.org/turni</div>}
                {s.allegato && (
                  <button
                    type="button"
                    className="scr-attach"
                    onClick={() => setAttachClicked((v) => !v)}
                    style={{ cursor: 'pointer', textAlign: 'left' }}
                  >
                    {s.allegato}
                  </button>
                )}
                {attachClicked && (
                  <div className="scr-flag" style={{ marginTop: 6 }}>
                    ⚠ Allegato sospetto cliccato (MITRE T1566.001): in uno scenario reale questo documento con macro tenterebbe di eseguire un payload!
                  </div>
                )}
              </div>
              <Segnali segnali={s.segnali} note={note} />
            </>
          ) : other ? (
            <>
              <div className="scr-mail-head">
                <div className="scr-mail-subj">{other.ogg}</div>
                <div>
                  <span className="scr-muted">Da: </span>
                  {other.da}
                </div>
              </div>
              <div className="scr-mail-body">
                {other.corpo.map((c, i) => (
                  <p key={i}>{c}</p>
                ))}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};

/** Finestra del desktop in cui si apre una schermata. */
export type Finestra = 'browser' | 'posta' | 'rete' | 'telefono' | 'documenti' | 'edr' | 'cctv' | 'riscatto';

export function finestraDi(s: Schermo): Finestra {
  if (s.app === 'riscatto') return 'riscatto';
  if (s.app === 'mail' || s.app === 'quarantena') return 'posta';
  if (s.app === 'pacchetti') return 'rete';
  if (s.app === 'chiamata') return 'telefono';
  if (s.app === 'edr') return 'edr';
  if (s.app === 'cctv') return 'cctv';
  if (s.url) return 'browser';
  return 'documenti';
}

export const AppWindow: React.FC<{ schermo: Schermo; note: boolean }> = ({ schermo, note }) => (
  <div className="scr-window">
    <div className="scr-titlebar">
      <span className="scr-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="scr-title">{schermo.titolo}</span>
    </div>
    {schermo.url && (
      <div className="scr-urlbar">
        <span className="scr-lock" aria-hidden="true" />
        <span className={schermo.url.includes('santavenera-') ? 'scr-red' : ''}>{schermo.url}</span>
      </div>
    )}
    <div className="scr-content">
      <Corpo s={schermo} note={note} />
    </div>
    {note && schermo.nota && <div className="scr-nota">{schermo.nota}</div>}
  </div>
);
