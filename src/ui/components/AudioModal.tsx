import React from 'react';
import { AudioSettings, soundEngine } from '../../audio/soundEngine';
import { IconVolume } from './PixelIcons';

interface AudioModalProps {
  settings: AudioSettings;
  onUpdate: (next: AudioSettings) => void;
  onClose: () => void;
}

export const AudioModal: React.FC<AudioModalProps> = ({ settings, onUpdate, onClose }) => {
  const setVal = (patch: Partial<AudioSettings>) => {
    onUpdate(soundEngine.updateSettings(patch));
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Opzioni Audio">
      <div className="modal-card pixel-box" style={{ maxWidth: 520 }}>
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
          <h2 className="pixel-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--paper-cream)', fontSize: '0.92rem' }}>
            <IconVolume size={18} />
            OPZIONI AUDIO // CONSOLE SOC
          </h2>
          <button
            type="button"
            className="btn-pixel btn-red"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
          >
            CHIUDI
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
          <label style={{ display: 'block' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 6 }}>
              <span>MASTER VOLUME (Volume Generale)</span>
              <span className="badge badge-amber">{Math.round(settings.master * 100)}%</span>
            </div>
            <input
              className="slider-8bit"
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(settings.master * 100)}
              onChange={(e) => setVal({ master: Number(e.target.value) / 100 })}
            />
          </label>

          <label style={{ display: 'block' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 6 }}>
              <span>BGM / MUSICA DI SOTTOFONDO</span>
              <span className="badge badge-amber">{Math.round(settings.bgm * 100)}%</span>
            </div>
            <input
              className="slider-8bit"
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(settings.bgm * 100)}
              onChange={(e) => {
                soundEngine.startBgm();
                setVal({ bgm: Number(e.target.value) / 100 });
              }}
            />
          </label>

          <label style={{ display: 'block' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 6 }}>
              <span>SFX / TIMBRI E SEGNALI SOC</span>
              <span className="badge badge-amber">{Math.round(settings.sfx * 100)}%</span>
            </div>
            <input
              className="slider-8bit"
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(settings.sfx * 100)}
              onChange={(e) => setVal({ sfx: Number(e.target.value) / 100 })}
            />
          </label>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '10px 12px',
              border: '2px solid var(--booth-shadow)',
              background: 'var(--booth-dark)',
            }}
          >
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>EFFETTO SCANLINE CRT</div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                Attiva o disattiva le linee di scansione retro sullo schermo
              </div>
            </div>
            <button
              type="button"
              className={`btn-pixel ${settings.scanlines ? 'btn-green' : ''}`}
              onClick={() => {
                soundEngine.playClick();
                setVal({ scanlines: !settings.scanlines });
              }}
            >
              {settings.scanlines ? 'ATTIVO' : 'DISATTIVO'}
            </button>
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-pixel btn-red"
              onClick={() => soundEngine.playBreach()}
            >
              TEST ALLARME BREACH
            </button>
            <button
              type="button"
              className="btn-pixel btn-blue"
              onClick={() => soundEngine.playBlocked()}
            >
              TEST DIFESA BLOCCATA
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
