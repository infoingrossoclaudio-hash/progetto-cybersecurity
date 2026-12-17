import React, { useEffect, useState } from 'react';
import { AudioVolumes, soundEngine } from '../../audio/soundEngine';
import { PlayerSide, THREAT_AGENTS, ThreatAgentId } from '../../engine/types';
import { THREAT_AGENTS_CONFIG } from '../../engine/data';
import type { CtfId } from './CtfArena';
import {
  PixelAlertIcon,
  PixelBookIcon,
  PixelLockIcon,
  PixelRadarIcon,
  PixelShieldIcon,
  PixelSkullIcon,
  PixelSpeakerIcon,
  PixelTerminalIcon,
} from './PixelIcons';

export type PlayMode = 'vs_ai' | 'hotseat' | 'online';
export type AiDifficulty = 'normal' | 'hard';
export type AiOpponentMode = 'heuristic' | 'llm_hexstrike';

export interface MatchStartConfig {
  playMode: PlayMode;
  humanSide: PlayerSide;
  aiDifficulty: AiDifficulty;
  /** Motore decisionale dell'IA avversaria in vs_ai: euristica deterministica o Qwen LLM + HexStrike (sperimentale). */
  aiOpponentMode?: AiOpponentMode;
  simplifiedMode: boolean;
  threatAgent?: ThreatAgentId;
  seed?: string;
  /** Solo online: nomi dei giocatori. */
  nomi?: { Red?: string; Blue?: string };
}

interface MainMenuProps {
  audio: AudioVolumes;
  onUpdateAudio: (partial: Partial<AudioVolumes>) => void;
  onStartMatch: (cfg: MatchStartConfig) => void;
  onStartTutorial: () => void;
  onOpenOnline: () => void;
  onOpenCtf: (ctfId?: CtfId) => void;
}

type OverlayView = 'none' | 'setup' | 'audio' | 'credits' | 'lab' | 'exit' | 'disconnected';

const MENU_ITEMS = [
  { key: 'setup', label: 'NUOVA PARTITA', sub: 'Avvia Simulazione Cyber' },
  { key: 'online', label: 'GIOCA ONLINE', sub: 'Lobby con codice' },
  { key: 'ctf', label: 'CTF ARENA (3 SFIDE)', sub: 'Recon · DB & Metadati · SOC' },
  { key: 'tutorial', label: 'TUTORIAL', sub: 'Addestramento SOC' },
  { key: 'lab', label: 'LABORATORIO', sub: 'Kali vs Metasploitable' },
  { key: 'audio', label: 'OPZIONI AUDIO', sub: 'Console Audio & CRT' },
  { key: 'credits', label: 'CREDITI', sub: 'Team di Progetto' },
  { key: 'exit', label: 'ESCI', sub: 'Termina Sessione' },
] as const;

/** Plague Inc.-style Crimson/Steel Medallion Emblem */
const CyberClinicEmblem: React.FC = () => (
  <svg
    width="86"
    height="86"
    viewBox="0 0 96 96"
    shapeRendering="geometricPrecision"
    aria-hidden="true"
    style={{ display: 'block' }}
  >
    <circle cx="48" cy="48" r="44" fill="#181c20" stroke="#56606b" strokeWidth="2" />
    <circle
      cx="48"
      cy="48"
      r="38"
      fill="none"
      stroke="#b81d24"
      strokeWidth="4.5"
      strokeDasharray="78 16 78 16"
      transform="rotate(-35 48 48)"
    />
    <polygon
      points="48,17 75,32.5 75,63.5 48,79 21,63.5 21,32.5"
      fill="#8f141a"
      stroke="#e6eaed"
      strokeWidth="2"
    />
    <path
      d="M48 28l15 5.5v10.5c0 9-6.2 15.5-15 19.5-8.8-4-15-10.5-15-19.5V33.5L48 28z"
      fill="#1b75bc"
      stroke="#ffffff"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M48 37v16M40 45h16" stroke="#ffffff" strokeWidth="3.6" strokeLinecap="round" />
  </svg>
);

export const MainMenu: React.FC<MainMenuProps> = ({
  audio,
  onUpdateAudio,
  onStartMatch,
  onStartTutorial,
  onOpenOnline,
  onOpenCtf,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [overlay, setOverlay] = useState<OverlayView>('none');

  // Setup state
  const [playMode, setPlayMode] = useState<PlayMode>('vs_ai');
  const [humanSide, setHumanSide] = useState<PlayerSide>('Blue');
  const [aiDifficulty, setAiDifficulty] = useState<AiDifficulty>('normal');
  const [aiOpponentMode, setAiOpponentMode] = useState<AiOpponentMode>('heuristic');
  const [simplifiedMode, setSimplifiedMode] = useState(true);
  const [threatAgentChoice, setThreatAgentChoice] = useState<ThreatAgentId | 'random'>('Criminalità organizzata');
  const [seedInput, setSeedInput] = useState('');
  const defaultLabUrl = 'https://breach-lab.taila808af.ts.net/';
  const [termUrl, setTermUrl] = useState(() => {
    try {
      const saved = localStorage.getItem('breach.lab.term');
      if (!saved || saved === 'http://localhost:7681') return defaultLabUrl;
      return saved;
    } catch {
      return defaultLabUrl;
    }
  });
  const [showAdvancedSetup, setShowAdvancedSetup] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' &&
    Boolean(document.fullscreenElement || (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement)
  );

  useEffect(() => {
    const onFsChange = () =>
      setIsFullscreen(
        Boolean(document.fullscreenElement || (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement)
      );
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  const toggleFullscreen = () => {
    const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> | void };
    const root = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
      else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
    } else if (doc.exitFullscreen) {
      doc.exitFullscreen().catch(() => {});
    } else if (doc.webkitExitFullscreen) {
      doc.webkitExitFullscreen();
    }
  };

  const activateMenuKey = (key: (typeof MENU_ITEMS)[number]['key']) => {
    soundEngine.unlock();
    soundEngine.playClick();
    soundEngine.startBgm();
    if (key === 'tutorial') {
      onStartTutorial();
      return;
    }
    if (key === 'online') {
      onOpenOnline();
      return;
    }
    if (key === 'ctf') {
      onOpenCtf('ctf1_recon');
      return;
    }
    setOverlay(key);
  };

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (overlay === 'exit') {
        if (e.key === 'Escape') {
          soundEngine.playClick();
          setOverlay('none');
        }
        return;
      }
      if (overlay !== 'none') {
        if (e.key === 'Escape') {
          soundEngine.playClick();
          setOverlay('none');
        }
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        soundEngine.playClick();
        setSelectedIdx((prev) => (prev - 1 + MENU_ITEMS.length) % MENU_ITEMS.length);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        soundEngine.playClick();
        setSelectedIdx((prev) => (prev + 1) % MENU_ITEMS.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        activateMenuKey(MENU_ITEMS[selectedIdx].key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleLaunchGame = () => {
    soundEngine.playDeploy();
    onStartMatch({
      playMode,
      humanSide,
      aiDifficulty,
      aiOpponentMode: playMode === 'vs_ai' ? aiOpponentMode : 'heuristic',
      simplifiedMode,
      threatAgent: threatAgentChoice === 'random' ? undefined : threatAgentChoice,
      seed: seedInput.trim() || undefined,
    });
  };



  if (overlay === 'disconnected') {
    return (
      <div className="pp-menu-screen">
        <div className="pause-card modal-card" style={{ textAlign: 'center', maxWidth: 480 }}>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <PixelTerminalIcon size={32} color="#34d399" />
          </div>
          <h2 className="pixel-title" style={{ color: '#34d399', margin: '8px 0 4px', fontSize: '1.1rem' }}>
            SESSIONE TERMINATA
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', lineHeight: 1.5, margin: '0 0 12px' }}>
            Connessione alla console di sicurezza della Clinica Santa Venera chiusa correttamente.
          </p>
          <button
            type="button"
            className="btn-pixel btn-pause-resume"
            style={{ justifyContent: 'center', padding: '10px 16px', fontSize: '0.84rem' }}
            onClick={() => {
              soundEngine.playClick();
              setOverlay('none');
            }}
          >
            RICONNETTI AL SISTEMA
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pp-menu-screen">
      <div className="pp-menu-frame">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <strong className="plague-brand-badge">BREACH</strong>
            <span className="badge badge-blue">SOC // CLINICA SANTA VENERA</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              CYBER-DUEL v4
            </span>
            <button
              type="button"
              className={`btn-pixel hud-uniform-btn ${isFullscreen ? 'btn-blue' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 30, padding: '0 10px', fontSize: '0.7rem' }}
              onClick={() => {
                soundEngine.playClick();
                toggleFullscreen();
              }}
              title={isFullscreen ? 'Rimpicciolisci (esci da schermo intero)' : 'Apri a schermo intero'}
            >
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" aria-hidden="true">
                {isFullscreen ? (
                  <path d="M6 2v4H2M10 2v4h4M6 14v-4H2M10 14v-4h4" />
                ) : (
                  <path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4" />
                )}
              </svg>
              <span>{isFullscreen ? 'RIMPICCIOLISCI' : 'SCHERMO INTERO'}</span>
            </button>
          </div>
        </div>

        <div className="pp-emblem-wrap">
          <CyberClinicEmblem />
          <div className="pp-stripe-bar" />
          <h1 className="menu-logo">BREACH</h1>
          <div className="pp-menu-subtitle">CLINICA SANTA VENERA · RED TEAM VS BLUE TEAM</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {MENU_ITEMS.map((item, idx) => (
            <button
              key={item.key}
              type="button"
              className={`menu-item ${selectedIdx === idx ? 'active' : ''}`}
              onMouseEnter={() => setSelectedIdx(idx)}
              onClick={() => activateMenuKey(item.key)}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ color: selectedIdx === idx ? 'var(--stamp-red)' : 'var(--stamp-amber-bright)' }}>
                  {selectedIdx === idx ? '▶' : ' '}
                </span>
                <span>{item.label}</span>
              </span>
              <span className="menu-item-sub" style={{ fontStyle: 'normal', color: '#a8b3c2' }}>{item.sub}</span>
            </button>
          ))}
        </div>

        <div className="menu-ctf-section">
          <div className="menu-ctf-header">
            <span>ACCESSO RAPIDO · SFIDE CTF (5 MIN)</span>
            <span>DESKTOP · STANDALONE</span>
          </div>
          <div className="menu-ctf-grid">
            <button
              type="button"
              className="menu-ctf-card red"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                onOpenCtf('ctf1_recon');
              }}
            >
              <span className="menu-ctf-tag">CTF 01 · RED</span>
              <strong>Network Recon</strong>
              <small>Trova IP e versione Apache</small>
            </button>
            <button
              type="button"
              className="menu-ctf-card amber"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                onOpenCtf('ctf2_db_exif');
              }}
            >
              <span className="menu-ctf-tag">CTF 02 · FORENSICS</span>
              <strong>DB & Metadati</strong>
              <small>Dump DB + foto cifrata</small>
            </button>
            <button
              type="button"
              className="menu-ctf-card blue"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                onOpenCtf('ctf3_soc_hexstrike');
              }}
            >
              <span className="menu-ctf-tag">CTF 03 · BLUE</span>
              <strong>Caccia a HexStrike</strong>
              <small>Trova IP nei log SOC</small>
            </button>
          </div>
        </div>

        <div
          style={{
            marginTop: 18,
            paddingTop: 10,
            borderTop: '1px solid #3c444d',
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            fontFamily: 'var(--font-mono)',
            fontSize: '0.74rem',
            color: 'var(--text-muted)',
          }}
        >
          <span>KILL CHAIN K1-K7 VS PREVENZIONE / RILEVAMENTO / RISPOSTA</span>
          <span>FATTURATO 25 · 10 ROUND</span>
        </div>
      </div>

      {/* SETUP MODAL — UNIFIED DARK CLINICAL TACTICAL STYLE */}
      {overlay === 'setup' && (
        <div className="modal-backdrop">
          <div className="pause-card modal-card" style={{ maxWidth: 620 }}>
            <div className="pause-head" style={{ justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <strong className="plague-brand-badge">NUOVA PARTITA</strong>
                <span className="badge badge-blue">CLINICA SANTA VENERA</span>
              </div>
              <button type="button" className="btn-pixel btn-red" onClick={() => setOverlay('none')}>
                CHIUDI
              </button>
            </div>

            {/* QUICK START — ESSENTIALS */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <div className="menu-section-label">1. MODALITÀ</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className={`btn-pixel ${playMode === 'vs_ai' ? 'btn-pause-resume' : ''}`}
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => {
                      soundEngine.playClick();
                      setPlayMode('vs_ai');
                    }}
                  >
                    CONTRO IA
                  </button>
                  <button
                    type="button"
                    className={`btn-pixel ${playMode === 'hotseat' ? 'btn-pause-resume' : ''}`}
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => {
                      soundEngine.playClick();
                      setPlayMode('hotseat');
                    }}
                  >
                    2 GIOCATORI
                  </button>
                </div>
              </div>

              {playMode === 'vs_ai' && (
                <div>
                  <div className="menu-section-label">2. FAZIONE</div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className={`btn-pixel ${humanSide === 'Blue' ? 'btn-blue' : ''}`}
                      style={{ flex: 1, justifyContent: 'center' }}
                      onClick={() => {
                        soundEngine.playClick();
                        setHumanSide('Blue');
                      }}
                    >
                      <PixelShieldIcon size={14} /> BLUE TEAM (DIFESA)
                    </button>
                    <button
                      type="button"
                      className={`btn-pixel ${humanSide === 'Red' ? 'btn-red' : ''}`}
                      style={{ flex: 1, justifyContent: 'center' }}
                      onClick={() => {
                        soundEngine.playClick();
                        setHumanSide('Red');
                      }}
                    >
                      <PixelSkullIcon size={14} /> RED TEAM (ATTACCO)
                    </button>
                  </div>
                </div>
              )}

              <div>
                <div className="menu-section-label">{playMode === 'vs_ai' ? '3. CONSIGLI' : '2. CONSIGLI'}</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className={`btn-pixel ${simplifiedMode ? 'btn-pause-resume' : ''}`}
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => {
                      soundEngine.playClick();
                      setSimplifiedMode(true);
                    }}
                  >
                    CON CONSIGLI
                  </button>
                  <button
                    type="button"
                    className={`btn-pixel ${!simplifiedMode ? 'btn-pause-resume' : ''}`}
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => {
                      soundEngine.playClick();
                      setSimplifiedMode(false);
                    }}
                  >
                    SENZA CONSIGLI
                  </button>
                </div>
              </div>

              <div>
                <div className="menu-section-label">{playMode === 'vs_ai' ? '4. ATTACCANTE (DIFFICOLTÀ)' : '3. ATTACCANTE (DIFFICOLTÀ)'}</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {THREAT_AGENTS.map((ag) => {
                    const cfg = THREAT_AGENTS_CONFIG[ag];
                    return (
                      <button
                        key={ag}
                        type="button"
                        className={`btn-pixel ${threatAgentChoice === ag ? 'btn-pause-resume' : ''}`}
                        style={{ flex: 1, flexDirection: 'column', gap: 2, padding: '8px 6px', justifyContent: 'center' }}
                        title={`${cfg.descrizione} Risorse ${cfg.resources} a round, vince con ${cfg.winPts} punti.`}
                        onClick={() => {
                          soundEngine.playClick();
                          setThreatAgentChoice(ag);
                        }}
                      >
                        <span>{cfg.livello.toUpperCase()}</span>
                        <span style={{ fontFamily: 'var(--font-ui)', fontSize: '0.72rem', opacity: 0.85 }}>{ag}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="setup-start-sep">
                <button
                  type="button"
                  className="btn-pixel setup-start-cta"
                  style={{ width: '100%', padding: '12px 18px', justifyContent: 'center' }}
                  onClick={handleLaunchGame}
                >
                  <PixelRadarIcon size={15} /> AVVIA PARTITA
                </button>
              </div>
            </div>

            {/* COLLAPSIBLE ADVANCED SPECS */}
            <div style={{ marginTop: 8 }}>
              <button
                type="button"
                className="pp-accordion-btn"
                onClick={() => {
                  soundEngine.playClick();
                  setShowAdvancedSetup((v) => !v);
                }}
              >
                <span>OPZIONI AVANZATE (IA, SEME)</span>
                <span>{showAdvancedSetup ? '▲' : '▼'}</span>
              </button>

              {showAdvancedSetup && (
                <div
                  style={{
                    marginTop: 8,
                    padding: 12,
                    background: 'rgba(15, 19, 24, 0.65)',
                    border: '1px solid #3c444d',
                    borderRadius: 3,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  {playMode === 'vs_ai' && (
                    <>
                      <div>
                        <div className="menu-section-label">MOTORE IA AVVERSARIA (SPERIMENTALE)</div>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className={`btn-pixel ${aiOpponentMode === 'heuristic' ? 'btn-pause-resume' : ''}`}
                            style={{ flex: 1, justifyContent: 'center' }}
                            title="Decisioni deterministiche istantanee; in Blue vs AI HexStrike esegue comunque le sonde reali"
                            onClick={() => {
                              soundEngine.playClick();
                              setAiOpponentMode('heuristic');
                            }}
                          >
                            EURISTICA (VELOCE)
                          </button>
                          <button
                            type="button"
                            className={`btn-pixel ${aiOpponentMode === 'llm_hexstrike' ? 'btn-red' : ''}`}
                            style={{ flex: 1, justifyContent: 'center' }}
                            title="Qwen 2.5 3B sceglie le carte dell'avversario (e HexStrike esegue le sonde sul lab)"
                            onClick={() => {
                              soundEngine.playClick();
                              setAiOpponentMode('llm_hexstrike');
                            }}
                          >
                            QWEN + HEXSTRIKE (LLM)
                          </button>
                        </div>
                      </div>

                      <div>
                        <div className="menu-section-label">DIFFICOLTÀ IA</div>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className={`btn-pixel ${aiDifficulty === 'normal' ? 'btn-pause-resume' : ''}`}
                            style={{ flex: 1, justifyContent: 'center' }}
                            onClick={() => {
                              soundEngine.playClick();
                              setAiDifficulty('normal');
                            }}
                          >
                            NORMALE
                          </button>
                          <button
                            type="button"
                            className={`btn-pixel ${aiDifficulty === 'hard' ? 'btn-pause-credits' : ''}`}
                            style={{ flex: 1, justifyContent: 'center' }}
                            onClick={() => {
                              soundEngine.playClick();
                              setAiDifficulty('hard');
                            }}
                          >
                            DIFFICILE
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  <div>
                    <div className="menu-section-label">SEME PARTITA (FACOLTATIVO)</div>
                    <input
                      className="pp-input"
                      value={seedInput}
                      onChange={(e) => setSeedInput(e.target.value)}
                      placeholder="Es. 2026 o parola chiave"
                    />
                  </div>

                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* AUDIO OVERLAY */}
      {overlay === 'audio' && (
        <div className="modal-backdrop">
          <div className="pixel-box modal-card" style={{ maxWidth: 520 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: 10,
                marginBottom: 14,
                borderBottom: '2px solid var(--booth-edge)',
              }}
            >
              <h2 className="pixel-title" style={{ margin: 0, fontSize: '0.94rem', color: 'var(--paper-cream)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <PixelSpeakerIcon size={16} /> CONSOLE AUDIO
              </h2>
              <button type="button" className="pixel-btn pixel-btn-red" onClick={() => setOverlay('none')}>
                CHIUDI
              </button>
            </div>

            {(
              [
                { key: 'master', label: 'Master Volume (Generale)' },
                { key: 'bgm', label: 'BGM / Musica di Sottofondo' },
                { key: 'sfx', label: 'SFX / Timbri e Segnali SOC' },
              ] as const
            ).map((sl) => (
              <div key={sl.key} style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 5 }}>
                  <span>{sl.label}</span>
                  <span className="badge badge-amber">{Math.round(audio[sl.key] * 100)}%</span>
                </div>
                <input
                  className="slider-8bit"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round(audio[sl.key] * 100)}
                  onChange={(e) => {
                    onUpdateAudio({ [sl.key]: Number(e.target.value) / 100 });
                  }}
                />
              </div>
            ))}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '10px 12px',
                background: 'var(--booth-dark)',
                border: '2px solid var(--booth-shadow)',
                marginTop: 10,
              }}
            >
              <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>Filtro Scanline Monitor CRT</span>
              <button
                type="button"
                className={`pixel-btn ${audio.scanlines ? 'pixel-btn-green' : 'pixel-btn-red'}`}
                onClick={() => {
                  soundEngine.playClick();
                  onUpdateAudio({ scanlines: !audio.scanlines });
                }}
              >
                {audio.scanlines ? 'ATTIVE [ON]' : 'DISATTIVE [OFF]'}
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
              <button type="button" className="pixel-btn btn-blue" onClick={() => soundEngine.playBlocked()}>
                TEST DIFESA
              </button>
              <button type="button" className="pixel-btn pixel-btn-red" onClick={() => soundEngine.playBreach()}>
                TEST VIOLAZIONE
              </button>
              <button type="button" className="pixel-btn pixel-btn-green" onClick={() => soundEngine.playPanelOpen()}>
                TEST MANUALE
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREDITI OVERLAY — UNIFIED DARK CLINICAL STYLE */}
      {overlay === 'lab' && (
        <div className="modal-backdrop">
          <div className="pause-card modal-card" style={{ maxWidth: 560 }}>
            <div className="pause-head" style={{ justifyContent: 'space-between' }}>
              <strong className="plague-brand-badge">LABORATORIO REALE</strong>
              <span className="badge badge-red">KALI REALE</span>
            </div>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
              BREACH è la parte teorica. Per <strong>fare davvero</strong> nmap, hydra, sqlmap e msfconsole c'è un
              laboratorio con una vera <strong>Kali Linux</strong> e un bersaglio vulnerabile, in una <strong>rete
              isolata</strong>. Ogni carta del gioco ha lì il suo comando reale.
            </p>

            <div className="pause-info-item" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                <strong>Red vs Blue reale nel browser.</strong> Password: <code>breach</code>.
                Il terminale reale è già integrato <strong>direttamente nella partita</strong> (pulsante <code>LIVE</code>): ogni carta giocata esegue il comando reale, e puoi anche scrivere tu a mano nel terminale!
              </div>
              <input
                className="pp-input"
                value={termUrl}
                onChange={(e) => {
                  setTermUrl(e.target.value);
                  try {
                    localStorage.setItem('breach.lab.term', e.target.value);
                  } catch {
                    /* ignore */
                  }
                }}
                placeholder="https://breach-lab.taila808af.ts.net/"
                style={{ width: '100%', fontFamily: 'var(--font-mono)', fontSize: '0.76rem' }}
              />
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-pixel btn-red"
                  style={{ flex: 1, justifyContent: 'center' }}
                  disabled={!/^https?:\/\//.test(termUrl.trim())}
                  onClick={() => {
                    soundEngine.playClick();
                    window.open(termUrl.trim(), '_blank', 'noopener');
                  }}
                >
                  RED TEAM (KALI + MSF)
                </button>
                <button
                  type="button"
                  className="btn-pixel btn-blue"
                  style={{ flex: 1, justifyContent: 'center' }}
                  disabled={!/^https?:\/\//.test(termUrl.trim())}
                  onClick={() => {
                    soundEngine.playClick();
                    const base = termUrl.trim().replace(/\/+$/, '');
                    const blueUrl = base.includes('localhost:7681')
                      ? base.replace(':7681', ':7682')
                      : `${base}/blue/`;
                    window.open(blueUrl, '_blank', 'noopener');
                  }}
                >
                  BLUE TEAM (SOC LIVE)
                </button>
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                Isolato da Internet (rete <code>internal</code>): si attacca solo il bersaglio del laboratorio.
              </div>
            </div>

            <div className="pause-info-item" style={{ padding: '10px 14px', fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              C'è anche la versione completa su VirtualBox (Kali + Metasploitable 2), nella cartella <code>lab/</code>.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <a
                className="btn-pixel btn-red"
                style={{ justifyContent: 'center', padding: '9px 14px', textDecoration: 'none' }}
                href="https://github.com/infoingrossoclaudio-hash/progetto-cybersecurity/blob/main/cyber-range/README.md"
                target="_blank"
                rel="noreferrer"
                onClick={() => soundEngine.playClick()}
              >
                GUIDA: TERMINALE KALI (DOCKER)
              </a>
              <a
                className="btn-pixel"
                style={{ justifyContent: 'center', padding: '9px 14px', textDecoration: 'none' }}
                href="https://github.com/infoingrossoclaudio-hash/progetto-cybersecurity/blob/main/lab/README.md"
                target="_blank"
                rel="noreferrer"
                onClick={() => soundEngine.playClick()}
              >
                GUIDA: LABORATORIO VIRTUALBOX
              </a>
              <a
                className="btn-pixel"
                style={{ justifyContent: 'center', padding: '9px 14px', textDecoration: 'none' }}
                href="https://github.com/infoingrossoclaudio-hash/progetto-cybersecurity/blob/main/cyber-range/deploy/DEPLOY.md"
                target="_blank"
                rel="noreferrer"
                onClick={() => soundEngine.playClick()}
              >
                METTERLO ONLINE 24/7 (SERVER GRATUITO)
              </a>
            </div>
            <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', margin: 0 }}>
              Si attacca solo il bersaglio del laboratorio, in rete isolata e a scopo didattico.
            </p>
            <button
              type="button"
              className="btn-pixel btn-blue"
              style={{ justifyContent: 'center', padding: '9px 14px' }}
              onClick={() => {
                soundEngine.playClick();
                setOverlay('none');
              }}
            >
              CHIUDI
            </button>
          </div>
        </div>
      )}

      {overlay === 'credits' && (
        <div className="modal-backdrop">
          <div className="pause-card modal-card" style={{ maxWidth: 520, textAlign: 'center' }}>
            <div className="pause-head" style={{ justifyContent: 'space-between' }}>
              <strong className="plague-brand-badge">CREDITI</strong>
              <span className="badge badge-blue">ARCHITETTI DI SISTEMA</span>
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0 }}>
              BREACH — Cyber-Duel (Clinica Santa Venera)
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                'Salvatore Paolo Alfieri',
                'Claudio Ingrosso',
                'Antonio Buccoliero',
                'Leonardo Brancaccio',
              ].map((name, i) => (
                <div
                  key={name}
                  className="pause-info-item"
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    padding: '10px 14px',
                  }}
                >
                  <span style={{ fontFamily: 'var(--font-mono)', color: '#60a5fa', fontSize: '0.78rem', fontWeight: 700 }}>
                    0{i + 1}
                  </span>
                  <strong style={{ fontSize: '0.92rem' }}>{name}</strong>
                </div>
              ))}
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
              Team di progettazione regolamento cybersecurity, simulazione e interfaccia tattica.
            </p>
            <button
              type="button"
              className="btn-pixel btn-blue"
              style={{ justifyContent: 'center', padding: '9px 14px' }}
              onClick={() => {
                soundEngine.playClick();
                setOverlay('none');
              }}
            >
              TORNA AL MENU
            </button>
          </div>
        </div>
      )}

      {/* EXIT CONFIRMATION */}
      {overlay === 'exit' && (
        <div className="modal-backdrop">
          <div className="pause-card modal-card" style={{ maxWidth: 440, textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <PixelAlertIcon size={28} color="#f87171" />
            </div>
            <h2 className="pixel-title" style={{ color: '#f87171', fontSize: '0.96rem', margin: '4px 0 0' }}>
              DISCONNETTERE DAL SISTEMA?
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0 }}>
              Vuoi chiudere la sessione operativa o restare nel menu?
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 6 }}>
              <button
                type="button"
                className="btn-pixel btn-pause-quit"
                style={{ marginTop: 0 }}
                onClick={() => {
                  soundEngine.playClick();
                  soundEngine.stopBgm();
                  setOverlay('disconnected');
                }}
              >
                <PixelLockIcon size={14} /> DISCONNETTI
              </button>
              <button
                type="button"
                className="btn-pixel btn-pause-resume"
                onClick={() => {
                  soundEngine.playClick();
                  setOverlay('none');
                }}
              >
                <PixelBookIcon size={14} /> ANNULLA
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
