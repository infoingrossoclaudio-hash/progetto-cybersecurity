import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PlayerSide } from '../../engine/types';
import { TerminalEntry } from '../terminalCommands';
import { AppWindow } from './AppScreens';

interface CyberTerminalProps {
  entries: TerminalEntry[];
  viewerSide: PlayerSide;
  activeActor: PlayerSide | null;
}

export const CyberTerminal: React.FC<CyberTerminalProps> = ({
  entries,
  viewerSide,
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

  /* ---------------- Schermate delle app ---------------- */
  // Una schermata compare quando il comando che l'ha prodotta ha finito di girare nel terminale.
  const screens = useMemo(
    () => ownEntries.filter((e) => e.schermo && e.id <= doneUpTo[viewerSide]),
    [ownEntries, doneUpTo, viewerSide]
  );
  const [tab, setTab] = useState<'term' | 'scr'>('term');
  const [screenIdx, setScreenIdx] = useState(0);
  const [autoScr, setAutoScr] = useState<boolean>(() => {
    try {
      return localStorage.getItem('breach.kali.auto') !== 'off';
    } catch {
      return true;
    }
  });
  const lastScreenIdRef = useRef<number>(screens.length ? screens[screens.length - 1].id : 0);

  useEffect(() => {
    if (!screens.length) return;
    const latest = screens[screens.length - 1];
    if (latest.id !== lastScreenIdRef.current) {
      lastScreenIdRef.current = latest.id;
      setScreenIdx(screens.length - 1);
      if (autoScr) setTab('scr');
    }
  }, [screens, autoScr]);

  // Nuovo comando in esecuzione: si torna a vedere il terminale
  useEffect(() => {
    if (activeTypingEntry) setTab('term');
  }, [activeTypingEntry?.id]); // eslint-disable-line react-hooks/exhaustive-deps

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

  const currentScreen = screens[Math.min(screenIdx, screens.length - 1)] ?? null;

  // Tornando al terminale si riparte dal fondo
  useEffect(() => {
    const el = scrollRef.current;
    if (tab === 'term' && el) el.scrollTop = el.scrollHeight;
  }, [tab]);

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

  return (
    <aside className={`kali-terminal ${isRed ? 'kali-border-red' : 'kali-border-blue'}`}>
      {/* Kali Window Title Bar (Colored Red/Blue border only, pure Kali inside) */}
      <div className={`kali-titlebar ${isRed ? 'kali-titlebar-red' : 'kali-titlebar-blue'}`}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <span className={`kali-led ${isRed ? 'kali-led-red' : 'kali-led-blue'}`} />
          <span className="kali-title-text">
            {isRed ? 'root@kali-red: ~' : 'soc@kali-blue: /srv/santavenera'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          <span
            className={`kali-mode-btn ${isRed ? 'active-red' : 'active-blue'}`}
            style={{ cursor: 'default' }}
          >
            {isRed ? 'RED OPS' : 'BLUE SOC'}
          </span>
          <button
            type="button"
            className={`kali-mode-btn ${noteOn ? (isRed ? 'active-red' : 'active-blue') : ''}`}
            onClick={toggleNote}
            title={noteOn ? 'Nascondi le spiegazioni' : 'Mostra le spiegazioni riga per riga'}
            aria-pressed={noteOn}
          >
            NOTE
          </button>
          {stillRunning && (
            <button type="button" className="kali-mode-btn" onClick={skipAnimation} title="Mostra subito tutto l'output">
              SKIP
            </button>
          )}
          <button
            type="button"
            className="kali-mode-btn"
            onClick={handleClear}
            title="Pulisci schermo terminale"
          >
            CLR
          </button>
        </div>
      </div>

      {/* Schede della postazione: terminale e schermate delle app */}
      <div className="ws-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'term'}
          className={`ws-tab ${tab === 'term' ? `ws-tab-on ws-tab-${isRed ? 'red' : 'blue'}` : ''}`}
          onClick={() => setTab('term')}
        >
          TERMINALE{stillRunning && tab !== 'term' ? ' ·' : ''}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'scr'}
          className={`ws-tab ${tab === 'scr' ? `ws-tab-on ws-tab-${isRed ? 'red' : 'blue'}` : ''}`}
          onClick={() => setTab('scr')}
          disabled={!screens.length}
        >
          SCHERMO{screens.length ? ` (${screens.length})` : ''}
        </button>
        <button
          type="button"
          className={`ws-auto ${autoScr ? 'on' : ''}`}
          onClick={toggleAuto}
          title="Apri automaticamente le schermate delle app"
          aria-pressed={autoScr}
        >
          AUTO
        </button>
      </div>

      {tab === 'scr' && currentScreen?.schermo && (
        <div className="ws-screen">
          <div className="ws-screen-nav">
            <button type="button" onClick={() => setScreenIdx((i) => Math.max(0, i - 1))} disabled={screenIdx <= 0} aria-label="Schermata precedente">
              ‹
            </button>
            <span>
              R{currentScreen.round} {currentScreen.cardId ? `[${currentScreen.cardId}]` : ''} · {Math.min(screenIdx, screens.length - 1) + 1}/{screens.length}
            </span>
            <button
              type="button"
              onClick={() => setScreenIdx((i) => Math.min(screens.length - 1, i + 1))}
              disabled={screenIdx >= screens.length - 1}
              aria-label="Schermata successiva"
            >
              ›
            </button>
          </div>
          <AppWindow schermo={currentScreen.schermo} note={noteOn} />
        </div>
      )}

      {/* Authentic Kali Linux Zsh Body */}
      <div ref={scrollRef} className="kali-body" style={tab === 'scr' && currentScreen ? { display: 'none' } : undefined}>
        <div className="kali-banner">
          {isRed ? (
            <>
              <div>Kali GNU/Linux Rolling [red-ops // tty1]</div>
              <div>Target: santavenera.lab · Session: RED TEAM</div>
            </>
          ) : (
            <>
              <div>Kali GNU/Linux Rolling [santavenera-soc // tty2]</div>
              <div>Host: soc.santavenera.lab · Session: BLUE TEAM</div>
            </>
          )}
        </div>

        {ownEntries.length === 0 ? (
          <div className="kali-entry">
            <div className="kali-prompt-line">
              <span className="kali-p-bracket">┌──(</span>
              <span className={isRed ? 'kali-p-user-red' : 'kali-p-user-blue'}>
                {isRed ? 'root㉿kali-red' : 'soc㉿kali-blue'}
              </span>
              <span className="kali-p-bracket">)-[</span>
              <span className="kali-p-path">{isRed ? '~' : '/srv/santavenera'}</span>
              <span className="kali-p-bracket">]</span>
            </div>
            <div className="kali-cmd-line">
              <span className="kali-p-bracket">└─{isRed ? '#' : '$'} </span>
              <span className="kali-cursor">█</span>
            </div>
            <div className="kali-out kali-tone-dim" style={{ marginTop: 8 }}>
              {isRed
                ? '# Gioca una carta o strumento K1 per eseguire il comando...'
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
                <div className="kali-prompt-line">
                  <span className="kali-p-bracket">┌──(</span>
                  <span className={isRed ? 'kali-p-user-red' : 'kali-p-user-blue'}>
                    {isRed ? 'root㉿kali-red' : 'soc㉿kali-blue'}
                  </span>
                  <span className="kali-p-bracket">)-[</span>
                  <span className="kali-p-path">{isRed ? '~' : '/srv/santavenera'}</span>
                  <span className="kali-p-bracket">]</span>
                </div>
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
                  <button
                    type="button"
                    className="kali-open-screen"
                    onClick={() => {
                      const i = screens.findIndex((x) => x.id === entry.id);
                      if (i >= 0) setScreenIdx(i);
                      setTab('scr');
                    }}
                  >
                    [ apri schermata: {entry.schermo.titolo} ]
                  </button>
                )}
                {noteOn && entry.spiega && (!isTyping || shownLines >= entry.output.length) && (
                  <div className={`kali-spiega ${isRed ? 'kali-spiega-red' : 'kali-spiega-blue'}`}>
                    <span className="kali-spiega-tag">{isRed
                        ? 'COSA STA SUCCEDENDO'
                        : entry.cardId?.startsWith('K')
                          ? 'COME LEGGERE QUESTI LOG'
                          : 'COSA FA QUESTA DIFESA'}</span>
                    {entry.spiega}
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Active waiting prompt at bottom when finished typing */}
        {ownEntries.length > 0 && !activeTypingEntry && (
            <div className="kali-entry" style={{ marginTop: 6 }}>
              <div className="kali-prompt-line">
                <span className="kali-p-bracket">┌──(</span>
                <span className={isRed ? 'kali-p-user-red' : 'kali-p-user-blue'}>
                  {isRed ? 'root㉿kali-red' : 'soc㉿kali-blue'}
                </span>
                <span className="kali-p-bracket">)-[</span>
                <span className="kali-p-path">{isRed ? '~' : '/srv/santavenera'}</span>
                <span className="kali-p-bracket">]</span>
              </div>
              <div className="kali-cmd-line">
                <span className="kali-p-bracket">└─{isRed ? '#' : '$'} </span>
                <span className="kali-cursor">█</span>
              </div>
            </div>
          )}
      </div>
    </aside>
  );
};
