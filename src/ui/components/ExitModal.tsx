import React, { useEffect } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { IconAlert } from './PixelIcons';

interface ExitModalProps {
  onConfirm: () => void;
  onCancel: () => void;
}

export const ExitModal: React.FC<ExitModalProps> = ({ onConfirm, onCancel }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'y' || e.key === 'Y') {
        soundEngine.playClick();
        onConfirm();
      } else if (e.key === 'n' || e.key === 'N' || e.key === 'Escape') {
        soundEngine.playClick();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onConfirm, onCancel]);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Conferma uscita">
      <div className="modal-card pixel-box-red" style={{ maxWidth: 460 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--sys-yellow)', marginBottom: 12 }}>
          <IconAlert size={18} />
          <strong>TERMINATE SESSION</strong>
        </div>
        <p style={{ margin: '0 0 18px', fontSize: '0.92rem' }}>
          [Y/N] Disconnettere dal mainframe?
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn-pixel"
            onClick={() => {
              soundEngine.playClick();
              onCancel();
            }}
          >
            [N] ANNULLA
          </button>
          <button
            type="button"
            className="btn-pixel btn-red"
            onClick={() => {
              soundEngine.playClick();
              onConfirm();
            }}
          >
            [Y] DISCONNETTI
          </button>
        </div>
      </div>
    </div>
  );
};
