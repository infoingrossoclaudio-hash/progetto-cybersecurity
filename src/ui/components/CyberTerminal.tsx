import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PlayerSide } from '../../engine/types';
import { TerminalEntry } from '../terminalCommands';
import { Corpo, Finestra, finestraDi } from './AppScreens';
import { DIcon, NOME_FINESTRA } from './DesktopIcons';
import { MITRE_BLUE, MITRE_RED } from '../../engine/mitre';

type Win = Finestra | 'terminale';

const PromptLine: React.FC<{ isRed: boolean; prompt: string; cwd: string }> = ({ isRed, prompt, cwd }) => (
  <div className="kali-prompt-line">
    <span className="kali-p-bracket">┌──(</span>
    <span className={isRed ? 'kali-p-user-red' : 'kali-p-user-blue'}>{prompt}</span>
    <span className="kali-p-bracket">)-[</span>
    <span className="kali-p-path">{cwd}</span>
    <span className="kali-p-bracket">]</span>
  </div>
);

/** Cornice di una finestra del desktop simulato. */
const WinFrame: React.FC<{
  w: Win;
  title: string;
  toolbar?: React.ReactNode;
  maximized: boolean;
  onMin: () => void;
  onMax: () => void;
  onClose: (w: Win) => void;
  children: React.ReactNode;
}> = ({ w, title, toolbar, maximized, onMin, onMax, onClose, children }) => (
  <div className={`dk-win dk-win-${w}`}>
    <div className="dk-win-title">
      <span className="dk-win-icon">
        <DIcon name={w} size={12} />
      </span>
      <span className="dk-win-name">{title}</span>
      <span className="dk-win-ctrl">
        <button type="button" onClick={onMin} title="Riduci a icona" aria-label="Riduci a icona">
          <DIcon name="min" size={10} />
        </button>
        <button type="button" onClick={onMax} title={maximized ? 'Ripristina' : 'Ingrandisci'} aria-label="Ingrandisci">
          <DIcon name="max" size={10} />
        </button>
        {w !== 'terminale' && (
          <button type="button" className="dk-close" onClick={() => onClose(w)} title="Chiudi" aria-label="Chiudi">
            <DIcon name="chiudi" size={10} />
          </button>
        )}
      </span>
    </div>
    {toolbar}
    <div className="dk-win-body">{children}</div>
  </div>
);

interface CyberTerminalProps {
  entries: TerminalEntry[];
  viewerSide: PlayerSide;
  activeActor: PlayerSide | null;
  playMode?: 'vs_ai' | 'hotseat' | 'online';
}

export const CyberTerminal: React.FC<CyberTerminalProps> = ({
  entries,
  viewerSide,
  playMode,
}) => {
  // Strictly isolated: Red sees ONLY the Red terminal, Blue sees ONLY the Blue terminal
  const [clearedBeforeId, setClearedBeforeId] = useState<{ Red: number; Blue: number }>({ Red: 0, Blue: 0 });

  // Coda di animazione: le voci vengono "eseguite" una alla volta, in ordine.
  // doneUpTo = id dell'ultima voce già mostrata per intero (la cronologia esistente non si rianima).
  const [doneUpTo, setDoneUpTo] = useState<{ Red: number; Blue: number }>(() => {
    const max = entries.reduce((m, e) => Math.max(m, e.id), 0);
    return { Red: max, Blue: max };
  });
  const [typedChars, setTypedChars] = useState<number>(0);
  const [shownLines, setShownLines] = useState<number>(0);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Collegamento al laboratorio reale (Kali Red + SOC Blue): attivo di default
  const [liveLab, setLiveLab] = useState<boolean>(() => {
    try {
      return localStorage.getItem('breach.kali.live') !== 'off';
    } catch {
      return true;
    }
  });
  const toggleLiveLab = () => {
    setLiveLab((v) => {
      try {
        localStorage.setItem('breach.kali.live', v ? 'off' : 'on');
      } catch {
        /* ignore */
      }
      return !v;
    });
  };
  const [liveSide, setLiveSide] = useState<PlayerSide>(viewerSide);
  const [liveStatus, setLiveStatus] = useState<string>('Pronto (pwd: breach)');
  const labBase = useMemo(() => {
    const def = 'https://breach-lab.taila808af.ts.net';
    try {
      const saved = localStorage.getItem('breach.lab.term');
      if (!saved || saved === 'http://localhost:7681') return def;
      return saved.trim().replace(/\/+$/, '');
    } catch {
      return def;
    }
  }, []);

  useEffect(() => {
    setLiveSide(viewerSide);
  }, [viewerSide]);

  // Ogni nuova carta giocata invia il corrispondente comando reale al bridge tmux sulla VM
  const lastBridgedIdRef = useRef<number>(entries.reduce((m, e) => Math.max(m, e.id), 0));
  useEffect(() => {
    const fresh = entries.filter((e) => e.id > lastBridgedIdRef.current);
    if (!fresh.length) return;
    lastBridgedIdRef.current = fresh.reduce((m, e) => Math.max(m, e.id), lastBridgedIdRef.current);
    if (!liveLab) return;

    for (const e of fresh) {
      if (!e.cardId) continue;
      // In modalità online ogni giocatore invia solo le carte del proprio lato (evita doppi comandi host+guest)
      if (playMode === 'online' && e.side !== viewerSide) continue;
      const isRedCard = e.side === 'Red' && e.cardId.startsWith('K');
      const isBlueCard = e.side === 'Blue' && /^(BP|BD|BR)-/.test(e.cardId);
      if (!isRedCard && !isBlueCard) continue;

      const endpoint = isRedCard
        ? (labBase.includes('localhost:7681') ? labBase.replace(':7681', ':7683') : `${labBase}/api/red`)
        : (labBase.includes('localhost:7681') ? labBase.replace(':7681', ':7684') : `${labBase}/api/blue`);

      setLiveStatus(`Invio ${e.cardId}...`);
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId: e.cardId, token: 'breach' }),
      })
        .then((r) => {
          if (r.ok) {
            setLiveStatus(`${isRedCard ? 'RED' : 'BLUE'} ✓ ${e.cardId}`);
          } else {
            setLiveStatus(`Lab HTTP ${r.status}`);
          }
        })
        .catch(() => {
          setLiveStatus('Lab offline (usa SIM)');
        });
    }
  }, [entries, liveLab, labBase, playMode, viewerSide]);

  // Spiegazioni didattiche: attive di default, scelta ricordata nel browser
  const [noteOn, setNoteOn] = useState<boolean>(() => {
    try {
      return localStorage.getItem('breach.kali.note') !== 'off';
    } catch {
      return true;
    }
  });
  const toggleNote = () => {
    setNoteOn((v) => {
      try {
        localStorage.setItem('breach.kali.note', v ? 'off' : 'on');
      } catch {
        /* ignore */
      }
      return !v;
    });
  };

  const ownEntries = useMemo(
    () =>
      entries.filter(
        (e) =>
          e.side === viewerSide &&
          (e.visibleTo === 'both' || e.visibleTo === viewerSide) &&
          e.id > clearedBeforeId[viewerSide]
      ),
    [entries, viewerSide, clearedBeforeId]
  );

  // La voce in esecuzione è la prima non ancora completata
  const activeTypingEntry = useMemo(
    () => ownEntries.find((e) => e.id > doneUpTo[viewerSide]) ?? null,
    [ownEntries, doneUpTo, viewerSide]
  );
  const typingEntryId = activeTypingEntry?.id ?? null;

  // Nuova voce in esecuzione: si riparte dal primo carattere
  useEffect(() => {
    setTypedChars(0);
    setShownLines(0);
  }, [typingEntryId]);

  useEffect(() => {
    if (!activeTypingEntry) return;
    const cmdLen = activeTypingEntry.command.length;
    const totalOut = activeTypingEntry.output.length;

    if (typedChars < cmdLen) {
      const step = cmdLen > 65 ? 3 : 2;
      const t = window.setTimeout(() => {
        setTypedChars((c) => Math.min(cmdLen, c + step));
      }, 16);
      return () => window.clearTimeout(t);
    }

    if (shownLines < totalOut) {
      // Ogni riga ha il suo tempo: una scansione Nmap è lenta, un "200 OK" è immediato
      const delay = Math.min(2500, Math.max(20, activeTypingEntry.output[shownLines]?.ms ?? 85));
      const t = window.setTimeout(() => {
        setShownLines((n) => n + 1);
      }, delay);
      return () => window.clearTimeout(t);
    }

    // Voce completata: breve pausa e si passa alla successiva in coda
    const t = window.setTimeout(() => {
      setDoneUpTo((d) => ({ ...d, [viewerSide]: Math.max(d[viewerSide], activeTypingEntry.id) }));
    }, 450);
    return () => window.clearTimeout(t);
  }, [activeTypingEntry, typedChars, shownLines, viewerSide]);

  // Auto-scroll to bottom on new output
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [ownEntries.length, typedChars, shownLines, viewerSide]);

  const isRed = viewerSide === 'Red';

  /* ================================================================ */
  /*  Desktop simulato: finestre delle app                              */
  /* ================================================================ */

  // Una schermata compare quando il comando che l'ha prodotta ha finito di girare nel terminale.
  const screens = useMemo(
    // Le schermate si aprono subito, insieme al comando che le produce
    () => ownEntries.filter((e) => e.schermo && (e.id <= doneUpTo[viewerSide] || e.id === typingEntryId)),
    [ownEntries, doneUpTo, viewerSide, typingEntryId]
  );

  const [activeWin, setActiveWin] = useState<Win>('terminale');
  // Finestre chiuse: si riaprono solo con una schermata più recente di questo id
  const [chiusaFino, setChiusaFino] = useState<Partial<Record<Win, number>>>({});
  const [tabChiuse, setTabChiuse] = useState<Set<number>>(new Set());
  const [browserTab, setBrowserTab] = useState<number | null>(null);
  const [storico, setStorico] = useState<Partial<Record<Finestra, number>>>({});
  const [maximized, setMaximized] = useState(false);
  const [autoScr, setAutoScr] = useState<boolean>(() => {
    try {
      return localStorage.getItem('breach.kali.auto') !== 'off';
    } catch {
      return true;
    }
  });

  const perFinestra = useMemo(() => {
    const m = new Map<Finestra, TerminalEntry[]>();
    for (const e of screens) {
      const f = finestraDi(e.schermo!);
      if (e.id <= (chiusaFino[f] ?? 0)) continue;
      if (f === 'browser' && tabChiuse.has(e.id)) continue;
      if (!m.has(f)) m.set(f, []);
      m.get(f)!.push(e);
    }
    return m;
  }, [screens, chiusaFino, tabChiuse]);

  // Ordine nella barra: terminale, poi le finestre nell'ordine in cui si sono aperte
  const finestreAperte = useMemo(() => {
    const list = [...perFinestra.entries()].sort((a, b) => a[1][0].id - b[1][0].id).map(([f]) => f);
    return ['terminale' as Win, ...list];
  }, [perFinestra]);

  const lastScreenIdRef = useRef<number>(screens.length ? screens[screens.length - 1].id : 0);
  useEffect(() => {
    if (!screens.length) return;
    const latest = screens[screens.length - 1];
    if (latest.id !== lastScreenIdRef.current) {
      lastScreenIdRef.current = latest.id;
      const f = finestraDi(latest.schermo!);
      if (f === 'browser') setBrowserTab(latest.id);
      setStorico((h) => ({ ...h, [f]: undefined }));
      if (autoScr || f === 'riscatto') setActiveWin(f);
    }
  }, [screens, autoScr]);

  // Nuovo comando in esecuzione: se apre un'app (browser, posta, rete...) la porta subito in primo piano,
  // altrimenti mostra il terminale. In modalità LIVE LAB tiene sempre visibile il terminale reale.
  useEffect(() => {
    if (!activeTypingEntry) return;
    if (liveLab) {
      setActiveWin('terminale');
      return;
    }
    const sch = activeTypingEntry.schermo;
    if (sch && autoScr) {
      const f = finestraDi(sch);
      lastScreenIdRef.current = activeTypingEntry.id;
      if (f === 'browser') setBrowserTab(activeTypingEntry.id);
      setStorico((h) => ({ ...h, [f]: undefined }));
      setActiveWin(f);
    } else {
      setActiveWin('terminale');
    }
  }, [activeTypingEntry?.id, liveLab]); // eslint-disable-line react-hooks/exhaustive-deps

  // Se la finestra attiva sparisce, si torna al terminale
  useEffect(() => {
    if (!finestreAperte.includes(activeWin)) setActiveWin('terminale');
  }, [finestreAperte, activeWin]);

  // Tornando al terminale si riparte dal fondo
  useEffect(() => {
    const el = scrollRef.current;
    if (activeWin === 'terminale' && el) el.scrollTop = el.scrollHeight;
  }, [activeWin]);

  // Esc chiude la modalità a schermo intero
  useEffect(() => {
    if (!maximized) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMaximized(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [maximized]);

  const toggleAuto = () => {
    setAutoScr((v) => {
      try {
        localStorage.setItem('breach.kali.auto', v ? 'off' : 'on');
      } catch {
        /* ignore */
      }
      return !v;
    });
  };

  const chiudiFinestra = (w: Win) => {
    if (w === 'terminale') return;
    const ultimo = perFinestra.get(w)?.slice(-1)[0]?.id ?? 0;
    setChiusaFino((c) => ({ ...c, [w]: ultimo }));
    setActiveWin('terminale');
  };

  const apriSchermata = (entryId: number) => {
    const e = screens.find((x) => x.id === entryId);
    if (!e) return;
    const f = finestraDi(e.schermo!);
    setChiusaFino((c) => ({ ...c, [f]: Math.min(c[f] ?? 0, entryId - 1) }));
    setTabChiuse((t) => {
      const n = new Set(t);
      n.delete(entryId);
      return n;
    });
    if (f === 'browser') setBrowserTab(entryId);
    else {
      const lista = screens.filter((x) => finestraDi(x.schermo!) === f);
      setStorico((h) => ({ ...h, [f]: lista.findIndex((x) => x.id === entryId) }));
    }
    setActiveWin(f);
  };

  const stillRunning = !!activeTypingEntry;

  /** Salta l'animazione e mostra subito tutto l'output in coda. */
  const skipAnimation = () => {
    const last = ownEntries.length ? ownEntries[ownEntries.length - 1].id : 0;
    setDoneUpTo((d) => ({ ...d, [viewerSide]: Math.max(d[viewerSide], last) }));
  };

  const handleClear = () => {
    const latestId = ownEntries.length > 0 ? ownEntries[ownEntries.length - 1].id : clearedBeforeId[viewerSide];
    setClearedBeforeId((prev) => ({ ...prev, [viewerSide]: latestId }));
  };

  /* ---------------- Orologio simulato ---------------- */
  const round = ownEntries.length ? ownEntries[ownEntries.length - 1].round : 1;
  const [minuti, setMinuti] = useState(() => new Date().getMinutes());
  useEffect(() => {
    const t = window.setInterval(() => setMinuti(new Date().getMinutes()), 20000);
    return () => window.clearInterval(t);
  }, []);
  const dataSim = new Date(2026, 10, 29 + round);
  const giorno = dataSim.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
  const ora = `${String(8 + round).padStart(2, '0')}:${String(minuti).padStart(2, '0')}`;

  const host = isRed ? 'kali-red' : 'soc-blue';
  const prompt = isRed ? 'root㉿kali-red' : 'soc㉿soc-blue';
  const cwd = isRed ? '~' : '/srv/santavenera';

  /* ---------------- Terminale ---------------- */
  const terminale = (
    <div ref={scrollRef} className="kali-body">
      <div className="kali-banner">
        {isRed ? (
          <>
            <div>Linux kali-red 6.11.2-amd64 #1 SMP x86_64 GNU/Linux</div>
            <div>Ultimo accesso: {giorno} {ora} da tty1 · bersaglio: santavenera.lab</div>
          </>
        ) : (
          <>
            <div>Linux soc-blue 6.11.2-amd64 #1 SMP x86_64 GNU/Linux</div>
            <div>Ultimo accesso: {giorno} {ora} da 10.10.1.5 · SOC Clinica Santa Venera</div>
          </>
        )}
      </div>

      {ownEntries.length === 0 ? (
        <div className="kali-entry">
          <PromptLine isRed={isRed} prompt={prompt} cwd={cwd} />
          <div className="kali-cmd-line">
            <span className="kali-p-bracket">└─{isRed ? '#' : '$'} </span>
            <span className="kali-cursor">█</span>
          </div>
          <div className="kali-out kali-tone-dim" style={{ marginTop: 8 }}>
            {isRed
              ? '# Gioca una carta o uno strumento di ricognizione per eseguire il comando...'
              : '# Schiera o gioca una carta difensiva per eseguire il comando...'}
          </div>
        </div>
      ) : (
        ownEntries.map((entry) => {
          // Le voci ancora in coda dietro a quella in esecuzione non si vedono
          if (typingEntryId !== null && entry.id > typingEntryId) return null;
          const isTyping = entry.id === typingEntryId;
          const visibleCmd = isTyping ? entry.command.slice(0, typedChars) : entry.command;
          const visibleOut = isTyping ? entry.output.slice(0, shownLines) : entry.output;
          const stillTypingCmd = isTyping && typedChars < entry.command.length;

          return (
            <div key={entry.id} className="kali-entry">
              <div className="kali-meta-stamp">
                <span>── R{entry.round}</span>
                {entry.cardId && <span>[{entry.cardId}]</span>}
              </div>
              <PromptLine isRed={isRed} prompt={prompt} cwd={cwd} />
              <div className="kali-cmd-line">
                <span className="kali-p-bracket">└─{isRed ? '#' : '$'} </span>
                <span className="kali-cmd-text">{visibleCmd}</span>
                {stillTypingCmd && <span className="kali-cursor">█</span>}
              </div>
              {visibleOut.length > 0 && (
                <div className="kali-out-block">
                  {visibleOut.map((line, i) => (
                    <React.Fragment key={i}>
                      <div className={`kali-out kali-tone-${line.tone ?? 'plain'}`}>{line.text}</div>
                      {noteOn && line.nota && <div className="kali-nota">{line.nota}</div>}
                    </React.Fragment>
                  ))}
                </div>
              )}
              {entry.schermo && entry.id <= doneUpTo[viewerSide] && (
                <button type="button" className="kali-open-screen" onClick={() => apriSchermata(entry.id)}>
                  [ apri: {NOME_FINESTRA[finestraDi(entry.schermo)]} — {entry.schermo.titolo} ]
                </button>
              )}
              {noteOn && entry.spiega && (!isTyping || shownLines >= entry.output.length) && (
                <div className={`kali-spiega ${isRed ? 'kali-spiega-red' : 'kali-spiega-blue'}`}>
                  <span className="kali-spiega-tag">
                    {isRed
                      ? 'COSA STA SUCCEDENDO'
                      : entry.cardId?.startsWith('K')
                        ? 'COME LEGGERE QUESTI LOG'
                        : 'COSA FA QUESTA DIFESA'}
                  </span>
                  {entry.spiega}
                  {entry.cardId && (MITRE_RED[entry.cardId]?.tecniche.length || MITRE_BLUE[entry.cardId]?.mitigazioni.length) ? (
                    <span className="kali-mitre">
                      MITRE ATT&amp;CK:{' '}
                      {(MITRE_RED[entry.cardId]?.tecniche ?? []).map((t) => `${t.id} ${t.nome}`).join(' · ') ||
                        (MITRE_BLUE[entry.cardId]?.mitigazioni ?? []).map((m) => `${m.id} ${m.nome}`).join(' · ')}
                    </span>
                  ) : null}
                </div>
              )}
            </div>
          );
        })
      )}

      {ownEntries.length > 0 && !activeTypingEntry && (
        <div className="kali-entry" style={{ marginTop: 6 }}>
          <PromptLine isRed={isRed} prompt={prompt} cwd={cwd} />
          <div className="kali-cmd-line">
            <span className="kali-p-bracket">└─{isRed ? '#' : '$'} </span>
            <span className="kali-cursor">█</span>
          </div>
        </div>
      )}
    </div>
  );

  const notaSchermo = (e: TerminalEntry | undefined) =>
    noteOn && e?.schermo?.nota ? <div className="scr-nota">{e.schermo.nota}</div> : null;

  const redIframeUrl = `${labBase}/`;
  const blueIframeUrl = labBase.includes('localhost:7681')
    ? labBase.replace(':7681', ':7682')
    : `${labBase}/blue/`;

  /* ---------------- Contenuto della finestra attiva ---------------- */
  let contenuto: React.ReactNode = null;
  if (activeWin === 'terminale') {
    contenuto = (
      <WinFrame
        maximized={maximized}
        onMin={() => setActiveWin('terminale')}
        onMax={() => setMaximized((m) => !m)}
        onClose={chiudiFinestra}
        w="terminale"
        title={
          liveLab
            ? liveSide === 'Red'
              ? 'RED LIVE — root@kali (reale · scrivi qui o gioca una carta)'
              : 'BLUE LIVE — soc@bersaglio (reale · scrivi qui o gioca una carta)'
            : `${isRed ? 'root' : 'soc'}@${host}: ${cwd}`
        }
        toolbar={
          <div className="dk-menubar">
            {liveLab ? (
              <>
                {playMode !== 'online' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setLiveSide('Red')}
                      style={{
                        borderColor: liveSide === 'Red' ? '#f85149' : undefined,
                        color: liveSide === 'Red' ? '#ff7b72' : undefined,
                        fontWeight: liveSide === 'Red' ? 700 : 400,
                      }}
                    >
                      RED (Kali)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLiveSide('Blue')}
                      style={{
                        borderColor: liveSide === 'Blue' ? '#58a6ff' : undefined,
                        color: liveSide === 'Blue' ? '#79c0ff' : undefined,
                        fontWeight: liveSide === 'Blue' ? 700 : 400,
                      }}
                    >
                      BLUE (SOC)
                    </button>
                  </>
                ) : (
                  <span style={{ color: isRed ? '#ff7b72' : '#79c0ff', fontWeight: 700 }}>
                    {isRed ? 'RED (Kali)' : 'BLUE (SOC)'}
                  </span>
                )}
                <span style={{ opacity: 0.85, marginLeft: 4 }}>{liveStatus}</span>
                <span className="dk-menubar-right">
                  <button
                    type="button"
                    onClick={() => window.open(liveSide === 'Red' ? redIframeUrl : blueIframeUrl, '_blank', 'noopener')}
                    title="Apri in una nuova scheda"
                  >
                    Nuova scheda
                  </button>
                  <button type="button" onClick={toggleLiveLab} title="Torna al terminale simulato">
                    Simulato
                  </button>
                </span>
              </>
            ) : (
              <>
                <span>File</span>
                <span>Modifica</span>
                <span>Visualizza</span>
                <span>Terminale</span>
                <span className="dk-menubar-right">
                  {stillRunning && (
                    <button type="button" onClick={skipAnimation} title="Mostra subito tutto l'output">
                      Salta animazione
                    </button>
                  )}
                  <button type="button" onClick={handleClear} title="Pulisci lo schermo (clear)">
                    clear
                  </button>
                </span>
              </>
            )}
          </div>
        }
      >
        {liveLab ? (
          <div style={{ flex: 1, position: 'relative', display: 'flex', minHeight: 0, background: '#0b0e13' }}>
            {(playMode !== 'online' || isRed) && (
              <iframe
                title="BREACH Red Team Kali Live"
                src={redIframeUrl}
                style={{
                  display: liveSide === 'Red' ? 'block' : 'none',
                  width: '100%',
                  height: '100%',
                  border: 0,
                  background: '#0b0e13',
                }}
              />
            )}
            {(playMode !== 'online' || !isRed) && (
              <iframe
                title="BREACH Blue Team SOC Live"
                src={blueIframeUrl}
                style={{
                  display: liveSide === 'Blue' ? 'block' : 'none',
                  width: '100%',
                  height: '100%',
                  border: 0,
                  background: '#07101c',
                }}
              />
            )}
          </div>
        ) : (
          terminale
        )}
      </WinFrame>
    );
  } else if (activeWin === 'browser') {
    const tabs = (perFinestra.get('browser') ?? []).slice(-6);
    const attiva = tabs.find((t) => t.id === browserTab) ?? tabs[tabs.length - 1];
    const url = attiva?.schermo?.url ?? '';
    const insicuro = url.startsWith('http://');
    contenuto = (
      <WinFrame
        maximized={maximized}
        onMin={() => setActiveWin('terminale')}
        onMax={() => setMaximized((m) => !m)}
        onClose={chiudiFinestra}
        w="browser"
        title={`${attiva?.schermo?.titolo.replace(/^Browser — /, '') ?? 'Nuova scheda'} — Browser`}
        toolbar={
          <>
            <div className="br-tabs">
              {tabs.map((t) => (
                <div key={t.id} className={`br-tab ${t.id === attiva?.id ? 'br-tab-on' : ''}`} onClick={() => setBrowserTab(t.id)}>
                  <span className="br-fav" />
                  <span className="br-tab-title">{t.schermo!.titolo.replace(/^Browser — /, '')}</span>
                  <button
                    type="button"
                    className="br-tab-x"
                    aria-label="Chiudi scheda"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      setTabChiuse((s2) => new Set(s2).add(t.id));
                    }}
                  >
                    <DIcon name="chiudi" size={8} />
                  </button>
                </div>
              ))}
              <span className="br-newtab">+</span>
            </div>
            <div className="br-nav">
              <span className="br-btn">‹</span>
              <span className="br-btn">›</span>
              <span className="br-btn">↻</span>
              <div className={`br-url ${insicuro ? 'br-url-warn' : ''}`}>
                {insicuro ? <span className="br-notsafe">Non sicuro</span> : <span className="scr-lock" aria-hidden="true" />}
                <span className={url.includes('santavenera-') ? 'scr-red' : ''}>{url}</span>
              </div>
            </div>
            <div className="br-bookmarks">
              <span>Strumenti</span>
              <span>Documentazione</span>
              <span>Note di lavoro</span>
            </div>
          </>
        }
      >
        <div className="scr-window scr-window-flat">{attiva?.schermo && <Corpo s={attiva.schermo} note={noteOn} />}</div>
        {notaSchermo(attiva)}
      </WinFrame>
    );
  } else {
    const lista = perFinestra.get(activeWin) ?? [];
    const idx = Math.min(storico[activeWin] ?? lista.length - 1, lista.length - 1);
    const e = lista[Math.max(0, idx)];
    if (activeWin === 'riscatto' && e?.schermo) {
      contenuto = (
        <div className="dk-takeover">
          <Corpo s={e.schermo} note={noteOn} />
          {notaSchermo(e)}
          <button type="button" className="dk-takeover-x" onClick={() => chiudiFinestra('riscatto')}>
            Chiudi avviso
          </button>
        </div>
      );
    } else if (e?.schermo) {
      contenuto = (
        <WinFrame
        maximized={maximized}
        onMin={() => setActiveWin('terminale')}
        onMax={() => setMaximized((m) => !m)}
        onClose={chiudiFinestra}
          w={activeWin}
          title={e.schermo.titolo}
          toolbar={
            lista.length > 1 ? (
              <div className="dk-menubar">
                <button type="button" disabled={idx <= 0} onClick={() => setStorico((h) => ({ ...h, [activeWin]: Math.max(0, idx - 1) }))}>
                  ‹ Precedente
                </button>
                <span className="dk-menubar-mid">
                  {idx + 1} di {lista.length}
                </span>
                <button
                  type="button"
                  disabled={idx >= lista.length - 1}
                  onClick={() => setStorico((h) => ({ ...h, [activeWin]: Math.min(lista.length - 1, idx + 1) }))}
                >
                  Successiva ›
                </button>
              </div>
            ) : undefined
          }
        >
          <div className="scr-window scr-window-flat">
            <Corpo s={e.schermo} note={noteOn} />
          </div>
          {notaSchermo(e)}
        </WinFrame>
      );
    }
  }

  return (
    <>
      {maximized && <div className="dk-backdrop" onClick={() => setMaximized(false)} />}
      <aside className={`kali-terminal dk ${isRed ? 'kali-border-red dk-red' : 'kali-border-blue dk-blue'} ${maximized ? 'dk-max' : ''}`}>
        {/* Barra superiore del desktop */}
        <div className="dk-panel">
          <span className="dk-menu" title="Applicazioni">
            <DIcon name="menu" size={13} />
          </span>
          <span className="dk-ws" aria-hidden="true">
            <i className="on">1</i>
            <i>2</i>
            <i>3</i>
            <i>4</i>
          </span>
          <span className={`dk-role ${isRed ? 'dk-role-red' : 'dk-role-blue'}`}>{isRed ? 'RED OPS' : 'BLUE SOC'}</span>
          <span className="dk-spacer" />
          <button
            type="button"
            className={`dk-pill ${liveLab ? 'on' : ''}`}
            onClick={toggleLiveLab}
            title={liveLab ? 'Terminale reale collegato alle carte (clicca per passare al simulato)' : 'Attiva il terminale reale Kali/SOC collegato alle carte'}
            aria-pressed={liveLab}
          >
            {liveLab ? 'LIVE' : 'SIM'}
          </button>
          <button
            type="button"
            className={`dk-pill ${noteOn ? 'on' : ''}`}
            onClick={toggleNote}
            title={noteOn ? 'Nascondi le spiegazioni' : 'Mostra le spiegazioni'}
            aria-pressed={noteOn}
          >
            NOTE
          </button>
          <button
            type="button"
            className={`dk-pill ${autoScr ? 'on' : ''}`}
            onClick={toggleAuto}
            title="Porta in primo piano le app quando si aprono"
            aria-pressed={autoScr}
          >
            AUTO
          </button>
          <span className="dk-sys" aria-hidden="true">
            <DIcon name="rete-stato" size={12} />
            <DIcon name="volume" size={12} />
          </span>
          <span className="dk-clock" title={`Round ${round}`}>
            {giorno} {ora}
          </span>
          <button type="button" className="dk-maxbtn" onClick={() => setMaximized((m) => !m)} title={maximized ? 'Riduci (Esc)' : 'Schermo intero'}>
            <DIcon name="max" size={12} />
          </button>
        </div>

        {/* Area di lavoro */}
        <div className="dk-area">{contenuto}</div>

        {/* Barra delle applicazioni */}
        <div className="dk-taskbar" role="tablist">
          {finestreAperte.map((w) => {
            const n = w === 'terminale' ? 0 : perFinestra.get(w as Finestra)?.length ?? 0;
            return (
              <button
                key={w}
                type="button"
                role="tab"
                aria-selected={activeWin === w}
                className={`dk-task ${activeWin === w ? 'on' : ''} ${w === 'terminale' && stillRunning && activeWin !== w ? 'busy' : ''}`}
                onClick={() => setActiveWin(w)}
                title={NOME_FINESTRA[w]}
              >
                <DIcon name={w} size={13} />
                <span className="dk-task-name">{NOME_FINESTRA[w]}</span>
                {n > 1 && <span className="dk-task-n">{n}</span>}
              </button>
            );
          })}
        </div>
      </aside>
    </>
  );
};
