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
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--sys-yellow)', marginBottom: 10 }}>
          <IconAlert size={18} />
          <strong>ABBANDONARE LA PARTITA?</strong>
        </div>
        <p style={{ margin: '0 0 18px', fontSize: '0.9rem', lineHeight: 1.45, color: 'var(--text-main)' }}>
          Sei sicuro di voler uscire? La partita in corso verrà terminata e tornerai al menu principale.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-pixel btn-pause-resume"
            style={{ height: 38, padding: '0 14px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={() => {
              soundEngine.playClick();
              onCancel();
            }}
          >
            NO, RIPRENDI
          </button>
          <button
            type="button"
            className="btn-pixel btn-pause-quit"
            style={{ height: 38, padding: '0 14px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={() => {
              soundEngine.playClick();
              onConfirm();
            }}
          >
            SÌ, ABBANDONA PARTITA
          </button>
        </div>
      </div>
    </div>
  );
};
