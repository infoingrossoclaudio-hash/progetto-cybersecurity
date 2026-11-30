import React, { useEffect, useState } from 'react';
import { AudioVolumes, soundEngine } from '../../audio/soundEngine';
import { GameMode, PlayerSide, THREAT_AGENTS, ThreatAgentId } from '../../engine/types';
import { THREAT_AGENTS_CONFIG } from '../../engine/data';
import { ReplayData } from '../../engine/replay';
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

export type PlayMode = 'vs_ai' | 'hotseat';
export type AiDifficulty = 'normal' | 'hard';

export interface MatchStartConfig {
  playMode: PlayMode;
  humanSide: PlayerSide;
  aiDifficulty: AiDifficulty;
  simplifiedMode: boolean;
  threatAgent?: ThreatAgentId;
  modalita: GameMode;
  seed?: string;
  replay?: ReplayData;
}

interface MainMenuProps {
  audio: AudioVolumes;
  onUpdateAudio: (partial: Partial<AudioVolumes>) => void;
  onStartMatch: (cfg: MatchStartConfig) => void;
  onStartTutorial: () => void;
}

type OverlayView = 'none' | 'setup' | 'audio' | 'credits' | 'exit' | 'disconnected';

const MENU_ITEMS = [
  { key: 'setup', label: 'NUOVA PARTITA', sub: 'Avvia Simulazione Cyber' },
  { key: 'tutorial', label: 'TUTORIAL', sub: 'Addestramento SOC' },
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
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [overlay, setOverlay] = useState<OverlayView>('none');

  // Setup state
  const [playMode, setPlayMode] = useState<PlayMode>('vs_ai');
  const [humanSide, setHumanSide] = useState<PlayerSide>('Blue');
  const [aiDifficulty, setAiDifficulty] = useState<AiDifficulty>('normal');
  const [simplifiedMode, setSimplifiedMode] = useState(true);
  const [threatAgentChoice, setThreatAgentChoice] = useState<ThreatAgentId | 'random'>('random');
  const [modalita, setModalita] = useState<GameMode>('black');
  const [seedInput, setSeedInput] = useState('');
  const [replayJson, setReplayJson] = useState('');
  const [replayError, setReplayError] = useState<string | null>(null);
  const [showAdvancedSetup, setShowAdvancedSetup] = useState(false);

  const activateMenuKey = (key: (typeof MENU_ITEMS)[number]['key']) => {
    soundEngine.unlock();
    soundEngine.playClick();
    soundEngine.startBgm();
    if (key === 'tutorial') {
      onStartTutorial();
      return;
    }
    setOverlay(key);
  };

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (overlay === 'exit') {
        if (e.key === 'y' || e.key === 'Y') {
          soundEngine.playClick();
          soundEngine.stopBgm();
          setOverlay('disconnected');
        } else if (e.key === 'n' || e.key === 'N' || e.key === 'Escape') {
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
      simplifiedMode,
      threatAgent: threatAgentChoice === 'random' ? undefined : threatAgentChoice,
      modalita,
      seed: seedInput.trim() || undefined,
    });
  };

  const handleLoadReplay = () => {
    try {
      const parsed = JSON.parse(replayJson) as ReplayData;
      if (!parsed || !Array.isArray(parsed.actions) || !parsed.threatAgent) {
        setReplayError('Formato replay non valido.');
        return;
      }
      setReplayError(null);
      soundEngine.playDeploy();
      onStartMatch({
        playMode: 'vs_ai',
        humanSide: 'Blue',
        aiDifficulty: 'normal',
        simplifiedMode: false,
        threatAgent: parsed.threatAgent,
        modalita: parsed.modalita,
        replay: parsed,
      });
    } catch {
      setReplayError('JSON replay non valido.');
    }
  };

  if (overlay === 'disconnected') {
    return (
      <div className="pp-menu-screen">
        <div className="paper-sheet modal-card" style={{ textAlign: 'center', maxWidth: 500 }}>
          <PixelTerminalIcon size={32} color="#2c6b3f" />
          <h2 className="pixel-title" style={{ color: 'var(--stamp-green)', marginTop: 12, fontSize: '1.1rem' }}>
            SESSIONE TERMINATA
          </h2>
          <p style={{ color: 'var(--ink-sepia)', fontSize: '0.84rem', lineHeight: 1.5 }}>
            Connessione alla console di sicurezza della Clinica Santa Venera chiusa correttamente.
          </p>
          <button
            type="button"
            className="pixel-btn pixel-btn-green"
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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 6 }}>
          <span className="badge badge-amber">SOC // CLINICA SANTA VENERA</span>
          <span style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.62rem', color: 'var(--text-muted)' }}>
            CYBER-DUEL v3 · TASTIERA O MOUSE
          </span>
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
              <span className="menu-item-sub">[{item.sub}]</span>
            </button>
          ))}
        </div>

        <div
          style={{
            marginTop: 18,
            paddingTop: 10,
            borderTop: '2px solid var(--booth-edge)',
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            fontFamily: 'var(--font-pixel)',
            fontSize: '0.62rem',
            color: 'var(--text-muted)',
          }}
        >
          <span>KILL CHAIN K1-K7 VS PREVENZIONE / RILEVAMENTO / RISPOSTA</span>
          <span>FATTURATO 25 · 10 ROUND</span>
        </div>
      </div>

      {/* SETUP MODAL — CLEAN QUICK-START + COLLAPSIBLE ADVANCED SPECS */}
      {overlay === 'setup' && (
        <div className="modal-backdrop">
          <div className="paper-sheet modal-card" style={{ maxWidth: 640 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: 10,
                marginBottom: 14,
                borderBottom: '3px double var(--ink-black)',
              }}
            >
              <div>
                <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.58rem', color: 'var(--stamp-red)' }}>
                  CLINICA SANTA VENERA
                </div>
                <h2 className="pixel-title" style={{ margin: '2px 0 0', fontSize: '1rem', color: 'var(--ink-black)' }}>
                  NUOVA PARTITA
                </h2>
              </div>
              <button type="button" className="pixel-btn pixel-btn-red" onClick={() => setOverlay('none')}>
                CHIUDI
              </button>
            </div>

            {/* QUICK START — 3 ESSENTIAL CHOICES */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.66rem', color: 'var(--ink-black)', marginBottom: 6 }}>
                  1. MODALITÀ
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className={`pixel-btn ${playMode === 'vs_ai' ? 'pixel-btn-green' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => {
                      soundEngine.playClick();
                      setPlayMode('vs_ai');
                    }}
                  >
                    CONTRO IA
                  </button>
                  <button
                    type="button"
                    className={`pixel-btn ${playMode === 'hotseat' ? 'pixel-btn-green' : ''}`}
                    style={{ flex: 1 }}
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
                  <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.66rem', color: 'var(--ink-black)', marginBottom: 6 }}>
                    2. FAZIONE
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className={`pixel-btn ${humanSide === 'Blue' ? 'btn-blue' : ''}`}
                      style={{ flex: 1 }}
                      onClick={() => {
                        soundEngine.playClick();
                        setHumanSide('Blue');
                      }}
                    >
                      <PixelShieldIcon size={14} /> BLUE TEAM (DIFESA)
                    </button>
                    <button
                      type="button"
                      className={`pixel-btn ${humanSide === 'Red' ? 'pixel-btn-red' : ''}`}
                      style={{ flex: 1 }}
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
                <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.66rem', color: 'var(--ink-black)', marginBottom: 6 }}>
                  {playMode === 'vs_ai' ? '3. LIVELLO GUIDA' : '2. LIVELLO GUIDA'}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className={`pixel-btn ${simplifiedMode ? 'pixel-btn-green' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => {
                      soundEngine.playClick();
                      setSimplifiedMode(true);
                    }}
                  >
                    GUIDATA (CONSIGLIATA)
                  </button>
                  <button
                    type="button"
                    className={`pixel-btn ${!simplifiedMode ? 'pixel-btn-green' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => {
                      soundEngine.playClick();
                      setSimplifiedMode(false);
                    }}
                  >
                    COMPLETA v3
                  </button>
                </div>
              </div>

              <button
                type="button"
                className="pixel-btn pixel-btn-green"
                style={{ width: '100%', padding: '12px 18px', fontSize: '0.84rem', marginTop: 4 }}
                onClick={handleLaunchGame}
              >
                <PixelRadarIcon size={15} /> AVVIA PARTITA
              </button>
            </div>

            {/* COLLAPSIBLE ADVANCED SPECS (All features preserved!) */}
            <div style={{ marginTop: 16 }}>
              <button
                type="button"
                className="pp-accordion-btn-paper"
                onClick={() => {
                  soundEngine.playClick();
                  setShowAdvancedSetup((v) => !v);
                }}
              >
                <span>OPZIONI AVANZATE (IA, THREAT AGENT, PENTEST BOX, SEME, REPLAY)</span>
                <span>{showAdvancedSetup ? '▲' : '▼'}</span>
              </button>

              {showAdvancedSetup && (
                <div
                  style={{
                    marginTop: 8,
                    padding: 12,
                    background: 'var(--paper-aged)',
                    border: '2px solid var(--ink-black)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  {playMode === 'vs_ai' && (
                    <div>
                      <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.62rem', color: 'var(--ink-black)', marginBottom: 5 }}>
                        DIFFICOLTÀ IA
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className={`pixel-btn ${aiDifficulty === 'normal' ? 'pixel-btn-green' : ''}`}
                          style={{ flex: 1 }}
                          onClick={() => {
                            soundEngine.playClick();
                            setAiDifficulty('normal');
                          }}
                        >
                          NORMALE
                        </button>
                        <button
                          type="button"
                          className={`pixel-btn ${aiDifficulty === 'hard' ? 'pixel-btn-yellow' : ''}`}
                          style={{ flex: 1 }}
                          onClick={() => {
                            soundEngine.playClick();
                            setAiDifficulty('hard');
                          }}
                        >
                          DIFFICILE
                        </button>
                      </div>
                    </div>
                  )}

                  <div>
                    <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.62rem', color: 'var(--ink-black)', marginBottom: 5 }}>
                      MODALITÀ PENTEST
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {(['black', 'grey', 'white'] as GameMode[]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          className={`pixel-btn ${modalita === m ? 'pixel-btn-green' : ''}`}
                          style={{ flex: 1, fontSize: '0.62rem', padding: '7px 5px' }}
                          onClick={() => {
                            soundEngine.playClick();
                            setModalita(m);
                          }}
                        >
                          {m.toUpperCase()} BOX
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.62rem', color: 'var(--ink-black)', marginBottom: 5 }}>
                      THREAT AGENT
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 6 }}>
                      <button
                        type="button"
                        className={`pixel-btn ${threatAgentChoice === 'random' ? 'pixel-btn-green' : ''}`}
                        style={{ justifyContent: 'space-between', fontSize: '0.64rem' }}
                        onClick={() => {
                          soundEngine.playClick();
                          setThreatAgentChoice('random');
                        }}
                      >
                        <span>CASUALE</span>
                        <span style={{ fontFamily: 'var(--font-ui)', fontSize: '0.64rem' }}>Da seme</span>
                      </button>
                      {THREAT_AGENTS.map((ag) => {
                        const cfg = THREAT_AGENTS_CONFIG[ag];
                        const selected = threatAgentChoice === ag;
                        return (
                          <button
                            key={ag}
                            type="button"
                            className={`pixel-btn ${selected ? 'pixel-btn-green' : 'pixel-btn-red'}`}
                            style={{ justifyContent: 'space-between', fontSize: '0.62rem', textAlign: 'left' }}
                            onClick={() => {
                              soundEngine.playClick();
                              setThreatAgentChoice(ag);
                            }}
                          >
                            <span>{ag}</span>
                            <span style={{ fontFamily: 'var(--font-ui)', fontSize: '0.62rem' }}>
                              Res {cfg.resources}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.62rem', color: 'var(--ink-black)', marginBottom: 5 }}>
                      SEME PARTITA (FACOLTATIVO)
                    </div>
                    <input
                      className="pp-input"
                      value={seedInput}
                      onChange={(e) => setSeedInput(e.target.value)}
                      placeholder="Es. 2026 o parola chiave"
                    />
                  </div>

                  <div style={{ paddingTop: 8, borderTop: '2px dashed var(--ink-muted)' }}>
                    <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.62rem', color: 'var(--ink-sepia)', marginBottom: 5 }}>
                      CARICA REPLAY SALVATO (JSON)
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        className="pp-input"
                        value={replayJson}
                        onChange={(e) => setReplayJson(e.target.value)}
                        placeholder='{"version":1,"seed":...}'
                        style={{ flex: 1 }}
                      />
                      <button type="button" className="pixel-btn" onClick={handleLoadReplay}>
                        CARICA
                      </button>
                    </div>
                    {replayError && (
                      <div style={{ color: 'var(--stamp-red)', fontSize: '0.72rem', fontWeight: 700, marginTop: 5 }}>
                        {replayError}
                      </div>
                    )}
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

      {/* CREDITI OVERLAY — ARCHIVAL PROJECT DOSSIER */}
      {overlay === 'credits' && (
        <div className="modal-backdrop">
          <div className="paper-sheet modal-card" style={{ maxWidth: 540, textAlign: 'center' }}>
            <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.62rem', color: 'var(--stamp-red)', marginBottom: 4 }}>
              ARCHIVIO PROGETTO CYBERSECURITY
            </div>
            <h2 className="pixel-title" style={{ color: 'var(--ink-black)', fontSize: '1.05rem', margin: '0 0 6px' }}>
              CREDITI // ARCHITETTI DI SISTEMA
            </h2>
            <p style={{ fontSize: '0.78rem', color: 'var(--ink-sepia)', margin: '0 0 18px', borderBottom: '2px double var(--ink-black)', paddingBottom: 10 }}>
              BREACH — Cyber-Duel (Clinica Santa Venera)
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
              {[
                'Salvatore Paolo Alfieri',
                'Claudio Ingrosso',
                'Antonio Buccoliero',
                'Leonardo Brancaccio',
              ].map((name, i) => (
                <div
                  key={name}
                  className="pixel-title"
                  style={{
                    fontSize: '0.82rem',
                    padding: '9px 12px',
                    border: '2px solid var(--ink-black)',
                    background: 'var(--paper-aged)',
                    color: 'var(--ink-black)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span style={{ color: 'var(--stamp-blue)', fontSize: '0.68rem' }}>0{i + 1}</span>
                  <span>{name}</span>
                  <span className="stamp-tag stamp-tag-green">OK</span>
                </div>
              ))}
            </div>
            <p style={{ fontSize: '0.74rem', color: 'var(--ink-sepia)', marginBottom: 16 }}>
              Team di progettazione regolamento cybersecurity, simulazione e design pixel-art.
            </p>
            <button
              type="button"
              className="pixel-btn"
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
          <div className="paper-sheet-red modal-card" style={{ maxWidth: 460, textAlign: 'center' }}>
            <PixelAlertIcon size={28} color="#9b2923" />
            <h2 className="pixel-title" style={{ color: 'var(--stamp-red)', fontSize: '0.92rem', marginTop: 10 }}>
              [Y/N] DISCONNETTERE DAL SISTEMA?
            </h2>
            <p style={{ fontSize: '0.78rem', color: 'var(--ink-sepia)' }}>
              Premi Y per chiudere la sessione operativa o N per restare nel menu.
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 16 }}>
              <button
                type="button"
                className="pixel-btn pixel-btn-red"
                onClick={() => {
                  soundEngine.playClick();
                  soundEngine.stopBgm();
                  setOverlay('disconnected');
                }}
              >
                <PixelLockIcon size={14} /> [Y] DISCONNETTI
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn-green"
                onClick={() => {
                  soundEngine.playClick();
                  setOverlay('none');
                }}
              >
                <PixelBookIcon size={14} /> [N] ANNULLA
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
