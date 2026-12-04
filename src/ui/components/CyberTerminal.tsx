import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PlayerSide } from '../../engine/types';
import { TerminalEntry } from '../terminalCommands';
import { DIcon } from './DesktopIcons';

interface CyberTerminalProps {
  entries: TerminalEntry[];
  viewerSide: PlayerSide;
  activeActor: PlayerSide | null;
  playMode?: 'vs_ai' | 'hotseat' | 'online';
  isWide?: boolean;
  onToggleWide?: () => void;
}

const DEFAULT_LAB_BASE = 'https://breach-lab.taila808af.ts.net';

export const CyberTerminal: React.FC<CyberTerminalProps> = ({
  entries,
  viewerSide,
  playMode,
  isWide = false,
  onToggleWide,
}) => {
  const isRed = viewerSide === 'Red';
  const [liveSide, setLiveSide] = useState<PlayerSide>(viewerSide);
  const [liveStatus, setLiveStatus] = useState<string>('Connesso (pwd: breach)');
  const [maximized, setMaximized] = useState(false);

  const labBase = useMemo(() => {
    try {
      const saved = localStorage.getItem('breach.lab.term');
      if (!saved || saved === 'http://localhost:7681') return DEFAULT_LAB_BASE;
      return saved.trim().replace(/\/+$/, '');
    } catch {
      return DEFAULT_LAB_BASE;
    }
  }, []);

  const redIframeUrl = `${labBase}/`;
  const blueIframeUrl = labBase.includes('localhost:7681')
    ? labBase.replace(':7681', ':7682')
    : `${labBase}/blue/`;

  const redApiUrl = labBase.includes('localhost:7681')
    ? labBase.replace(':7681', ':7683')
    : `${labBase}/api/red`;
  const blueApiUrl = labBase.includes('localhost:7681')
    ? labBase.replace(':7681', ':7684')
    : `${labBase}/api/blue`;

  useEffect(() => {
    setLiveSide(viewerSide);
  }, [viewerSide]);

  // Pulisce i terminali reali (clear all + reset firewall su Blue)
  const triggerClear = useCallback(
    (target: 'all' | 'Red' | 'Blue' = 'all') => {
      const endpoints: string[] = [];
      if (playMode === 'online') {
        endpoints.push(viewerSide === 'Red' ? redApiUrl : blueApiUrl);
      } else if (target === 'Red') {
        endpoints.push(redApiUrl);
      } else if (target === 'Blue') {
        endpoints.push(blueApiUrl);
      } else {
        endpoints.push(redApiUrl, blueApiUrl);
      }

      setLiveStatus('Clear...');
      Promise.all(
        endpoints.map((ep) =>
          fetch(ep, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'clear', token: 'breach' }),
          })
        )
      )
        .then((res) => {
          setLiveStatus(res.every((r) => r.ok) ? 'Pronto · clear ✓' : 'Lab non raggiungibile');
        })
        .catch(() => {
          setLiveStatus('Lab offline');
        });
    },
    [playMode, viewerSide, redApiUrl, blueApiUrl]
  );

  // Automatico all'inizio di ogni partita: esegue clear all sui terminali reali
  const clearedOnStartRef = useRef(false);
  useEffect(() => {
    if (clearedOnStartRef.current) return;
    clearedOnStartRef.current = true;
    triggerClear('all');
  }, [triggerClear]);

  // Ogni nuova carta giocata invia il comando reale al bridge tmux sulla VM
  const lastBridgedIdRef = useRef<number>(entries.reduce((m, e) => Math.max(m, e.id), 0));
  useEffect(() => {
    if (entries.length === 0 && lastBridgedIdRef.current > 0) {
      lastBridgedIdRef.current = 0;
      triggerClear('all');
      return;
    }
    const fresh = entries.filter((e) => e.id > lastBridgedIdRef.current);
    if (!fresh.length) return;
    lastBridgedIdRef.current = fresh.reduce((m, e) => Math.max(m, e.id), lastBridgedIdRef.current);

    for (const e of fresh) {
      if (!e.cardId) continue;
      if (playMode === 'online' && e.side !== viewerSide) continue;

      const isRedCard = e.side === 'Red' && e.cardId.startsWith('K');
      const isBlueCard = e.side === 'Blue' && /^(BP|BD|BR)-/.test(e.cardId);
      if (!isRedCard && !isBlueCard) continue;

      const endpoint = isRedCard ? redApiUrl : blueApiUrl;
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
          setLiveStatus('Lab offline');
        });
    }
  }, [entries, playMode, viewerSide, redApiUrl, blueApiUrl, triggerClear]);

  // Esc chiude lo schermo intero
  useEffect(() => {
    if (!maximized) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMaximized(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [maximized]);

  const round = entries.length ? entries[entries.length - 1].round : 1;

  return (
    <>
      {maximized && <div className="dk-backdrop" onClick={() => setMaximized(false)} />}
      <aside
        className={`kali-terminal dk ${isRed ? 'kali-red' : 'kali-blue'} ${maximized ? 'kali-terminal-max' : ''}`}
        aria-label={isRed ? 'Terminale Kali Red Team Reale' : 'Terminale SOC Blue Team Reale'}
      >
        {/* Barra superiore desktop */}
        <div className="dk-topbar">
          <span className="dk-appbtn" title="BREACH Cyber Range Reale">
            <DIcon name="menu" size={13} />
          </span>
          <span className={`dk-role ${liveSide === 'Red' ? 'dk-role-red' : 'dk-role-blue'}`}>
            {liveSide === 'Red' ? 'RED KALI LIVE' : 'BLUE SOC LIVE'}
          </span>
          <span className="dk-spacer" />
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.62rem',
              color: '#8b949e',
              marginRight: 4,
              whiteSpace: 'nowrap',
            }}
            title="Stato collegamento bridge"
          >
            {liveStatus}
          </span>
          {onToggleWide && !maximized && (
            <button
              type="button"
              className={`dk-pill ${isWide ? 'on' : ''}`}
              onClick={onToggleWide}
              title={isWide ? 'Ripristina larghezza normale' : 'Allarga il terminale per leggere meglio le righe'}
            >
              {isWide ? '↔ NORM' : '↔ LARGO'}
            </button>
          )}
          <span className="dk-clock" title={`Round ${round}`}>
            R{round}
          </span>
          <button
            type="button"
            className="dk-maxbtn"
            onClick={() => setMaximized((m) => !m)}
            title={maximized ? 'Riduci (Esc)' : 'Schermo intero'}
          >
            <DIcon name="max" size={12} />
          </button>
        </div>

        {/* Finestra terminale reale (sempre montata: mai ricaricata al cambio scheda) */}
        <div className="dk-area">
          <div className="dk-win dk-win-terminale">
            <div className="dk-menubar">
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
              <span className="dk-menubar-right">
                <button
                  type="button"
                  onClick={() => triggerClear(playMode === 'online' ? viewerSide : liveSide)}
                  title="Pulisci lo schermo del terminale reale"
                >
                  clear
                </button>
                <button
                  type="button"
                  onClick={() => window.open(liveSide === 'Red' ? redIframeUrl : blueIframeUrl, '_blank', 'noopener')}
                  title="Apri in una nuova scheda a tutto schermo"
                >
                  Nuova scheda
                </button>
              </span>
            </div>

            <div
              className="dk-win-body"
              style={{ flex: 1, position: 'relative', minHeight: 0, background: '#0b0e13', overflow: 'hidden' }}
            >
              {(playMode !== 'online' || isRed) && (
                <iframe
                  title="BREACH Red Team Kali Live"
                  src={redIframeUrl}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    border: 0,
                    background: '#0b0e13',
                    visibility: liveSide === 'Red' ? 'visible' : 'hidden',
                    pointerEvents: liveSide === 'Red' ? 'auto' : 'none',
                    zIndex: liveSide === 'Red' ? 2 : 1,
                  }}
                />
              )}
              {(playMode !== 'online' || !isRed) && (
                <iframe
                  title="BREACH Blue Team SOC Live"
                  src={blueIframeUrl}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    border: 0,
                    background: '#07101c',
                    visibility: liveSide === 'Blue' ? 'visible' : 'hidden',
                    pointerEvents: liveSide === 'Blue' ? 'auto' : 'none',
                    zIndex: liveSide === 'Blue' ? 2 : 1,
                  }}
                />
              )}
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
