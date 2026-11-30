import React, { useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { THREAT_AGENTS_CONFIG } from '../../engine/data';
import { ReplayData } from '../../engine/replay';
import { GameMode, PlayerSide, THREAT_AGENTS, ThreatAgentId } from '../../engine/types';
import { IconShield, IconSkull } from './PixelIcons';

export interface MatchConfig {
  playMode: 'ai' | 'hotseat';
  humanSide: PlayerSide;
  aiDifficulty: 'normal' | 'hard';
  threatAgentChoice: ThreatAgentId | 'random';
  modalita: GameMode;
  seedInput: string;
}

interface SetupModalProps {
  onStart: (cfg: MatchConfig) => void;
  onStartReplay: (replay: ReplayData) => void;
  onClose: () => void;
}

export const SetupModal: React.FC<SetupModalProps> = ({ onStart, onStartReplay, onClose }) => {
  const [playMode, setPlayMode] = useState<'ai' | 'hotseat'>('ai');
  const [humanSide, setHumanSide] = useState<PlayerSide>('Blue');
  const [aiDifficulty, setAiDifficulty] = useState<'normal' | 'hard'>('normal');
  const [threatAgentChoice, setThreatAgentChoice] = useState<ThreatAgentId | 'random'>('Criminalità organizzata');
  const [modalita, setModalita] = useState<GameMode>('black');
  const [seedInput, setSeedInput] = useState('');
  const [replayJson, setReplayJson] = useState('');
  const [replayError, setReplayError] = useState<string | null>(null);
  const [showReplayBox, setShowReplayBox] = useState(false);

  const handleReplay = () => {
    try {
      const parsed = JSON.parse(replayJson) as ReplayData;
      if (!parsed || typeof parsed.seed !== 'number' || !Array.isArray(parsed.actions)) {
        setReplayError('Formato replay non valido.');
        return;
      }
      setReplayError(null);
      soundEngine.playClick();
      onStartReplay(parsed);
    } catch {
      setReplayError('JSON replay non valido.');
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Nuova Partita">
      <div className="modal-card pixel-box-blue">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ margin: 0, color: 'var(--blue-neon)' }}>CONFIGURA SIMULAZIONE // START BREACH</h2>
          <button
            type="button"
            className="btn-pixel"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
          >
            INDIETRO
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
          <div className="pixel-box" style={{ padding: 12 }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--blue-ice)', marginBottom: 8 }}>MODALITÀ GIOCATORI</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className={`btn-pixel ${playMode === 'ai' ? 'btn-blue' : ''}`}
                onClick={() => {
                  soundEngine.playClick();
                  setPlayMode('ai');
                }}
              >
                CONTRO IA
              </button>
              <button
                type="button"
                className={`btn-pixel ${playMode === 'hotseat' ? 'btn-green' : ''}`}
                onClick={() => {
                  soundEngine.playClick();
                  setPlayMode('hotseat');
                }}
              >
                2 GIOCATORI (HOT-SEAT)
              </button>
            </div>

            {playMode === 'ai' && (
              <>
                <div style={{ fontSize: '0.78rem', color: 'var(--blue-ice)', margin: '12px 0 6px' }}>
                  SCEGLI FAZIONE
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className={`btn-pixel ${humanSide === 'Blue' ? 'btn-blue' : ''}`}
                    onClick={() => {
                      soundEngine.playClick();
                      setHumanSide('Blue');
                    }}
                  >
                    <IconShield size={14} /> BLUE TEAM
                  </button>
                  <button
                    type="button"
                    className={`btn-pixel ${humanSide === 'Red' ? 'btn-red' : ''}`}
                    onClick={() => {
                      soundEngine.playClick();
                      setHumanSide('Red');
                    }}
                  >
                    <IconSkull size={14} /> RED TEAM
                  </button>
                </div>

                <div style={{ fontSize: '0.78rem', color: 'var(--blue-ice)', margin: '12px 0 6px' }}>
                  LIVELLO IA
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className={`btn-pixel ${aiDifficulty === 'normal' ? 'btn-blue' : ''}`}
                    onClick={() => {
                      soundEngine.playClick();
                      setAiDifficulty('normal');
                    }}
                  >
                    NORMALE (SIM v3)
                  </button>
                  <button
                    type="button"
                    className={`btn-pixel ${aiDifficulty === 'hard' ? 'btn-yellow' : ''}`}
                    onClick={() => {
                      soundEngine.playClick();
                      setAiDifficulty('hard');
                    }}
                  >
                    DIFFICILE (MONTE CARLO)
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="pixel-box" style={{ padding: 12 }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--blue-ice)', marginBottom: 8 }}>
              MODALITÀ PENTEST
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {([
                ['black', 'BLACK BOX (Standard)'],
                ['grey', 'GREY BOX (I-PERS + 2 aree)'],
                ['white', 'WHITE BOX (Tutto visibile)'],
              ] as const).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  className={`btn-pixel ${modalita === m ? 'btn-blue' : ''}`}
                  onClick={() => {
                    soundEngine.playClick();
                    setModalita(m);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <div style={{ fontSize: '0.78rem', color: 'var(--blue-ice)', margin: '12px 0 6px' }}>
              SEME PARTITA (FACOLTATIVO)
            </div>
            <input
              type="text"
              value={seedInput}
              onChange={(e) => setSeedInput(e.target.value)}
              placeholder="Casuale se vuoto (es. 2026)"
              style={{
                width: '100%',
                padding: '8px 10px',
                background: '#090d18',
                border: '2px solid #354472',
                color: 'var(--text-main)',
                fontFamily: 'var(--font-pixel)',
                fontSize: '0.8rem',
              }}
            />
          </div>
        </div>

        <div className="pixel-box" style={{ padding: 12, marginTop: 14 }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--red-neon)', marginBottom: 8 }}>
            THREAT AGENT (AVVERSARIO / IDENTITÀ RED)
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {THREAT_AGENTS.map((ag) => (
              <button
                key={ag}
                type="button"
                className={`btn-pixel ${threatAgentChoice === ag ? 'btn-red' : ''}`}
                onClick={() => {
                  soundEngine.playClick();
                  setThreatAgentChoice(ag);
                }}
              >
                {ag}
              </button>
            ))}
            <button
              type="button"
              className={`btn-pixel ${threatAgentChoice === 'random' ? 'btn-yellow' : ''}`}
              onClick={() => {
                soundEngine.playClick();
                setThreatAgentChoice('random');
              }}
            >
              CASUALE
            </button>
          </div>
          {threatAgentChoice !== 'random' && (
            <div style={{ marginTop: 8, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Risorse/round: <strong style={{ color: 'var(--sys-yellow)' }}>{THREAT_AGENTS_CONFIG[threatAgentChoice].resources}</strong>
              {' · '}Obiettivo: <strong style={{ color: 'var(--red-neon)' }}>{THREAT_AGENTS_CONFIG[threatAgentChoice].win}</strong>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn-pixel"
            onClick={() => {
              soundEngine.playClick();
              setShowReplayBox((prev) => !prev);
            }}
          >
            {showReplayBox ? 'NASCONDI REPLAY' : 'CARICA REPLAY'}
          </button>

          <button
            type="button"
            className="btn-pixel btn-green"
            style={{ padding: '10px 22px', fontSize: '0.92rem' }}
            onClick={() => {
              soundEngine.playDeploy();
              onStart({
                playMode,
                humanSide,
                aiDifficulty,
                threatAgentChoice,
                modalita,
                seedInput,
              });
            }}
          >
            AVVIA PARTITA
          </button>
        </div>

        {showReplayBox && (
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border-dim)' }}>
            <textarea
              rows={4}
              value={replayJson}
              onChange={(e) => setReplayJson(e.target.value)}
              placeholder="Incolla qui il JSON di un replay esportato..."
              style={{
                width: '100%',
                background: '#090d18',
                border: '2px solid #354472',
                color: 'var(--text-main)',
                fontFamily: 'var(--font-pixel)',
                fontSize: '0.74rem',
                padding: 8,
              }}
            />
            {replayError && <div style={{ color: 'var(--red-scarlet)', fontSize: '0.76rem', marginTop: 4 }}>{replayError}</div>}
            <button type="button" className="btn-pixel btn-yellow" style={{ marginTop: 8 }} onClick={handleReplay}>
              RICOSTRUISCI PARTITA DA REPLAY
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
