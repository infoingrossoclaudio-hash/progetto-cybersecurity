import React, { useEffect } from 'react';
import { PlayerSide } from '../../engine/types';
import { IconLock, IconShield, IconSkull } from './PixelIcons';

interface PassDeviceOverlayProps {
  targetSide: PlayerSide;
  reason: string;
  onConfirm: () => void;
}

export const PassDeviceOverlay: React.FC<PassDeviceOverlayProps> = ({
  targetSide,
  reason,
  onConfirm,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onConfirm();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onConfirm]);

  const isBlue = targetSide === 'Blue';

  return (
    <div className="shutter-backdrop">
      <div
        className={`${isBlue ? 'paper-sheet-blue' : 'paper-sheet-red'} modal-card`}
        style={{ maxWidth: 520, textAlign: 'center', padding: 28 }}
      >
        <div style={{ marginBottom: 12, color: isBlue ? 'var(--stamp-blue)' : 'var(--stamp-red)' }}>
          {isBlue ? <IconShield size={36} /> : <IconSkull size={36} />}
        </div>

        <div style={{ marginBottom: 10 }}>
          <span className="stamp-tag stamp-tag-amber">
            <IconLock size={11} /> CAMBIO OPERATORE · MODALITÀ HOT-SEAT
          </span>
        </div>

        <h2
          className="pixel-title"
          style={{
            margin: '8px 0 12px',
            fontSize: '1.08rem',
            color: isBlue ? 'var(--stamp-blue)' : 'var(--stamp-red)',
          }}
        >
          {isBlue ? 'PASSA IL DISPOSITIVO AL BLUE TEAM' : 'PASSA IL DISPOSITIVO AL RED TEAM'}
        </h2>

        <p style={{ fontSize: '0.82rem', color: 'var(--ink-sepia)', lineHeight: 1.5, marginBottom: 22 }}>
          {reason}
          <br />
          Le carte coperte e le informazioni riservate dell&apos;avversario sono schermate.
        </p>

        <button
          type="button"
          className={`btn-pixel ${isBlue ? 'btn-blue' : 'btn-red'}`}
          style={{ padding: '11px 22px', fontSize: '0.82rem' }}
          onClick={onConfirm}
        >
          CONFERMA: SONO IL {targetSide.toUpperCase()} TEAM [INVIO]
        </button>
      </div>
    </div>
  );
};
