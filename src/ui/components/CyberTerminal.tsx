import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PlayerSide } from '../../engine/types';
import { TerminalEntry } from '../terminalCommands';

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
  const lastEntryIdRef = useRef<{ Red: number; Blue: number }>({ Red: 0, Blue: 0 });

  // Typewriter state for the newest entry of the current side
  const [typingEntryId, setTypingEntryId] = useState<number | null>(null);
  const [typedChars, setTypedChars] = useState<number>(0);
  const [shownLines, setShownLines] = useState<number>(0);

  const scrollRef = useRef<HTMLDivElement | null>(null);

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

  // Trigger typewriter whenever a new command arrives for viewerSide
  useEffect(() => {
    if (ownEntries.length === 0) return;
    const latest = ownEntries[ownEntries.length - 1];
    if (latest.id !== lastEntryIdRef.current[viewerSide]) {
      lastEntryIdRef.current[viewerSide] = latest.id;
      setTypingEntryId(latest.id);
      setTypedChars(0);
      setShownLines(0);
    }
  }, [ownEntries, viewerSide]);

  const activeTypingEntry = useMemo(
    () => (typingEntryId !== null ? ownEntries.find((e) => e.id === typingEntryId) ?? null : null),
    [ownEntries, typingEntryId]
  );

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
      const t = window.setTimeout(() => {
        setShownLines((n) => n + 1);
      }, 85);
      return () => window.clearTimeout(t);
    }
  }, [activeTypingEntry, typedChars, shownLines]);

  // Auto-scroll to bottom on new output
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [ownEntries.length, typedChars, shownLines, viewerSide]);

  const isRed = viewerSide === 'Red';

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
            className="kali-mode-btn"
            onClick={handleClear}
            title="Pulisci schermo terminale"
          >
            CLR
          </button>
        </div>
      </div>

      {/* Authentic Kali Linux Zsh Body */}
      <div ref={scrollRef} className="kali-body">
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
                      <div key={i} className={`kali-out kali-tone-${line.tone ?? 'plain'}`}>
                        {line.text}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Active waiting prompt at bottom when finished typing */}
        {ownEntries.length > 0 &&
          (!activeTypingEntry ||
            (typedChars >= activeTypingEntry.command.length &&
              shownLines >= activeTypingEntry.output.length)) && (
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
