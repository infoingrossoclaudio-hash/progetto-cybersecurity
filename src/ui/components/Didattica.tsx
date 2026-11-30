import React, { useState } from 'react';
import type { GameAction, GameVista } from '../../engine/types';
import { spiegaMossa } from '../didattica';

/** Pannello "Perché è consigliata?" — Compatto su 1 riga di default, espandibile al click */
export const CoachPanel: React.FC<{
  vista: GameVista;
  action: GameAction;
  compact?: boolean;
  onApply?: () => void;
}> = ({ vista, action, onApply }) => {
  const [open, setOpen] = useState(false);
  const s = spiegaMossa(vista, action);
  return (
    <div className="coach-panel">
      <div className="coach-head" style={{ padding: '6px 10px' }}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background: 'transparent',
            border: 'none',
            padding: 0,
            color: 'var(--ink-black)',
            font: 'inherit',
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          <span className="stamp-tag stamp-tag-green">CONSIGLIO</span>
          <strong style={{ color: 'var(--ink-black)', fontSize: '0.8rem' }}>{s.titolo}</strong>
          <span className="coach-toggle">{open ? '[▲ CHIUDI]' : '[▼ PERCHÉ?]'}</span>
        </button>
        {onApply && (
          <button
            type="button"
            className="btn-pixel btn-green"
            style={{ padding: '4px 10px', fontSize: '0.64rem', flexShrink: 0 }}
            onClick={onApply}
          >
            APPLICA
          </button>
        )}
      </div>
      {open && (
        <div className="coach-body">
          <div className="coach-label">PERCHÉ È CONSIGLIATA</div>
          <ul>
            {s.perche.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
          {s.mondoReale && (
            <div className="coach-real">
              <span className="coach-label">NEL MONDO REALE</span> {s.mondoReale}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
