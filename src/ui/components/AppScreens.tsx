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
        <div className="scr-pad">
          <div className="scr-searchbox">{s.query}</div>
          <div className="scr-muted">Risultati totali: {s.totale}</div>
          {s.hosts.map((h, i) => (
            <div
              key={i}
              className={`scr-card ${h.evid ? 'scr-evid' : ''}`}
              onClick={() => onNavigate?.(h.host)}
              style={onNavigate ? { cursor: 'pointer' } : undefined}
              title={onNavigate ? `Apri ${h.host}` : undefined}
            >
              <div className="scr-row">
                <strong>{h.ip}</strong>
                <span className="scr-muted">{h.host}</span>
              </div>
              <div className="scr-ports">
                {h.porte.map((p) => (
                  <span key={p} className="scr-chip">
                    {p}
                  </span>
                ))}
              </div>
              <div className="scr-mono">{h.banner}</div>
              {h.vulns.length > 0 && (
                <div className="scr-vulns">
                  {h.vulns.map((v) => (
                    <span key={v} className="scr-chip scr-chip-red">
                      {v}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      );

    case 'breach':
      return (
        <div className="scr-pad">
          <div className="scr-big">
            {s.righe.length ? `${s.righe.length} account di ${s.dominio} compromessi` : `Nessun account di ${s.dominio} trovato`}
          </div>
          {s.righe.map((r, i) => (
            <div key={i} className="scr-card scr-evid">
              <div className="scr-mono">{r.email}</div>
              {r.password && <div className="scr-mono scr-red">password: {r.password}</div>}
              <div className="scr-muted">{r.fonti.join(' · ')}</div>
            </div>
          ))}
        </div>
      );

    case 'social':
      return (
        <div className="scr-pad">
          {s.profili.map((p, i) => (
            <div key={i} className="scr-card scr-profile">
              <div className="scr-avatar">{p.nome.split(' ').map((x) => x[0]).join('')}</div>
              <div>
                <div className="scr-result-title">{p.nome}</div>
                <div className="scr-muted">{p.ruolo}</div>
                {p.righe.map((r, j) => (
                  <div key={j} className="scr-small">
                    {r}
                  </div>
                ))}
                {note && p.evid && <div className="scr-flag">{p.evid}</div>}
              </div>
            </div>
          ))}
        </div>
      );

    case 'report':
      return (
        <div className="scr-pad">
          <div className="scr-big">{s.intestazione}</div>
          <table className="scr-table">
            <tbody>
              {s.righe.map((r, i) => (
                <tr key={i} className={r.evid ? 'scr-evid' : ''}>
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
                <tr key={i}>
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
          <div className="scr-doc-bar">{s.barra}</div>
          <div className="scr-doc-page">
            {s.corpo.map((c, i) => (
              <p key={i} className={i === 0 ? 'scr-doc-head' : ''}>
                {c}
              </p>
            ))}
          </div>
        </div>
      );

    case 'mail':
      return <Posta s={s} note={note} />;

    case 'login':
      return (
        <div className="scr-pad">
          <div className="scr-login">
            <div className="scr-login-brand">{s.marchio}</div>
            <div className="scr-input">nome.cognome@santavenera.lab</div>
            <div className="scr-input">••••••••••</div>
            <div className="scr-login-btn">Accedi</div>
          </div>
          {s.catturate.length > 0 && (
            <table className="scr-table">
              <tbody>
                {s.catturate.map((c, i) => (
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
/*  Client di posta: cartelle, elenco messaggi, lettura                 */
/* ------------------------------------------------------------------ */

type MailS = Extract<Schermo, { app: 'mail' }>;

const Posta: React.FC<{ s: MailS; note: boolean }> = ({ s, note }) => {
  const altri = [
    { da: 'Direzione Sanitaria', ogg: 'Riunione di reparto giovedì', ora: '08:12' },
    { da: 'Servizio Mensa', ogg: 'Menù della settimana', ora: 'ieri' },
  ];
  const nomeMitt = s.da.split('<')[0].trim();
  return (
    <div className="ml">
      <div className="ml-folders">
        <div className="ml-folder ml-on">
          Posta in arrivo <b>3</b>
        </div>
        <div className="ml-folder">Inviata</div>
        <div className="ml-folder">Bozze</div>
        <div className="ml-folder">Spam</div>
        <div className="ml-folder">Cestino</div>
      </div>
      <div className="ml-main">
        <div className="ml-list">
          <div className="ml-item ml-item-on">
            <span className="ml-unread" />
            <span className="ml-from">{nomeMitt}</span>
            <span className="ml-subj">{s.oggetto}</span>
            <span className="ml-time">adesso</span>
          </div>
          {altri.map((a, i) => (
            <div key={i} className="ml-item">
              <span className="ml-from">{a.da}</span>
              <span className="ml-subj">{a.ogg}</span>
              <span className="ml-time">{a.ora}</span>
            </div>
          ))}
        </div>
        <div className="scr-mail">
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
              <span className="scr-mail-btn" title="https://login.santavenera-portal.org/turni">
                {s.link}
              </span>
            )}
            {s.link && <div className="ml-hover">https://login.santavenera-portal.org/turni</div>}
            {s.allegato && <div className="scr-attach">{s.allegato}</div>}
          </div>
          <Segnali segnali={s.segnali} note={note} />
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
