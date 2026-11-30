import React, { useState } from 'react';
import { GameVista } from '../../engine/types';
import { ReplayData } from '../../engine/replay';
import { IconShield, IconSkull } from './PixelIcons';

interface VictoryOverlayProps {
  vista: GameVista;
  replay: ReplayData;
  onRematch: () => void;
  onMainMenu: () => void;
}

export const VictoryOverlay: React.FC<VictoryOverlayProps> = ({
  vista,
  replay,
  onRematch,
  onMainMenu,
}) => {
  const [copied, setCopied] = useState(false);
  const isRedWin = vista.vincitore === 'Red';
  const replayText = JSON.stringify(replay);

  const handleCopy = () => {
    navigator.clipboard
      ?.writeText(replayText)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {
        /* appunti non disponibili: il replay resta visibile nella casella di testo */
      });
  };

  return (
    <div className="modal-backdrop">
      <div className="ledger-screen">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingBottom: 10,
            marginBottom: 14,
            borderBottom: '3px solid var(--booth-edge)',
          }}
        >
          <span style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
            RAPPORTO FINALE SOC // CLINICA SANTA VENERA
          </span>
          <span style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.68rem', color: 'var(--stamp-amber-bright)' }}>
            ROUND {vista.round}/10
          </span>
        </div>

        {/* Big Stamped Outcome Banner */}
        <div style={{ textAlign: 'center', marginBottom: 18 }}>
          <div style={{ color: isRedWin ? 'var(--stamp-red-bright)' : 'var(--stamp-green-bright)', marginBottom: 8 }}>
            {isRedWin ? <IconSkull size={38} /> : <IconShield size={38} />}
          </div>

          <div
            style={{
              display: 'inline-block',
              padding: '8px 18px',
              border: `4px solid ${isRedWin ? 'var(--stamp-red-bright)' : 'var(--stamp-green-bright)'}`,
              color: isRedWin ? 'var(--stamp-red-bright)' : 'var(--stamp-green-bright)',
              fontFamily: 'var(--font-pixel)',
              fontSize: '1.2rem',
              letterSpacing: '0.08em',
              transform: 'rotate(-2deg)',
              marginBottom: 10,
            }}
          >
            {isRedWin ? 'VITTORIA RED TEAM' : 'VITTORIA BLUE TEAM'}
          </div>

          <p style={{ fontSize: '0.82rem', color: 'var(--paper-cream)', margin: '6px 0 0' }}>
            Esito: <strong style={{ color: 'var(--stamp-amber-bright)' }}>{vista.causaVittoria?.toUpperCase()}</strong>
          </p>
        </div>

        {/* End-of-Day Accounting Ledger Rows */}
        <div style={{ marginBottom: 18, padding: '8px 12px', background: '#191614', border: '2px solid var(--booth-edge)' }}>
          <div className="ledger-row">
            <span style={{ color: 'var(--text-muted)' }}>FATTURATO CLINICA RESIDUO</span>
            <span style={{ color: vista.fatturato <= 6 ? 'var(--stamp-red-bright)' : 'var(--stamp-green-bright)' }}>
              {vista.fatturato} / 25
            </span>
          </div>
          <div className="ledger-row">
            <span style={{ color: 'var(--text-muted)' }}>PUNTI CARTELLE RED TEAM</span>
            <span style={{ color: 'var(--stamp-red-bright)' }}>{vista.puntiCartelle}</span>
          </div>
          <div className="ledger-row">
            <span style={{ color: 'var(--text-muted)' }}>PAZIENTI USCITI</span>
            <span style={{ color: 'var(--stamp-amber-bright)' }}>{vista.pazientiUsciti} / 8</span>
          </div>
          <div className="ledger-row" style={{ borderBottom: 'none' }}>
            <span style={{ color: 'var(--text-muted)' }}>SEME SIMULAZIONE</span>
            <span style={{ color: 'var(--paper-cream)' }}>{replay.seed}</span>
          </div>
        </div>

        {/* Deterministic Replay Export */}
        <div style={{ textAlign: 'left', marginBottom: 18 }}>
          <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.62rem', color: 'var(--text-muted)', marginBottom: 5 }}>
            REPLAY DETERMINISTICO ({replay.actions.length} AZIONI REGISTRATE)
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="pp-input-dark"
              readOnly
              value={replayText}
              style={{ flex: 1, fontSize: '0.7rem' }}
            />
            <button type="button" className="btn-pixel btn-green" onClick={handleCopy}>
              {copied ? 'COPIATO' : 'COPIA JSON'}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn-pixel btn-blue" onClick={onRematch}>
            NUOVA PARTITA
          </button>
          <button type="button" className="btn-pixel" onClick={onMainMenu}>
            MENU PRINCIPALE
          </button>
        </div>
      </div>
    </div>
  );
};
