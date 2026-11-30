import React, { useState } from 'react';
import type { EventId, GameAction, GameVista } from '../../engine/types';
import { spiegaEvento, spiegaMossa } from '../didattica';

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

/** Riquadro evento del round: effetto subito visibile + articolo completo espandibile */
export const EventCard: React.FC<{ id: EventId; defaultExpanded?: boolean }> = ({
  id,
  defaultExpanded = false,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const e = spiegaEvento(id);
  return (
    <div className="event-brief">
      <div className="event-brief-title">{e.nome}</div>
      <div className="event-row">
        <span className="coach-label">EFFETTO</span> {e.effetto}
      </div>
      <button
        type="button"
        className="pp-accordion-btn-paper"
        style={{ marginTop: 8, padding: '4px 8px', fontSize: '0.58rem' }}
        onClick={() => setExpanded((v) => !v)}
      >
        <span>{expanded ? 'NASCONDI ARTICOLO' : 'STORIA & LEZIONE CYBER'}</span>
        <span>{expanded ? '▲' : '▼'}</span>
      </button>
      {expanded && (
        <>
          <div className="event-row" style={{ marginTop: 7 }}>
            <span className="coach-label">CONTESTO</span> {e.racconto}
          </div>
          <div className="event-row event-lesson">
            <span className="coach-label">LEZIONE CYBER</span> {e.lezione}
          </div>
        </>
      )}
    </div>
  );
};

/** Prima pagina di giornale quotidiano compatta per l'evento del round */
export const EventNewsModal: React.FC<{ id: EventId; round: number; onClose: () => void }> = ({
  id,
  round,
  onClose,
}) => (
  <div className="modal-backdrop" onClick={onClose}>
    <div className="paper-sheet-news modal-card" style={{ maxWidth: 500 }} onClick={(ev) => ev.stopPropagation()}>
      <div
        style={{
          borderBottom: '4px double var(--ink-black)',
          paddingBottom: 6,
          marginBottom: 10,
          textAlign: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontFamily: 'var(--font-pixel)',
            fontSize: '0.56rem',
            color: 'var(--ink-sepia)',
            marginBottom: 3,
          }}
        >
          <span>CLINICA SANTA VENERA</span>
          <span>ROUND {round}</span>
        </div>
        <div
          style={{
            fontFamily: 'var(--font-pixel)',
            fontSize: '1.05rem',
            letterSpacing: '0.08em',
            color: 'var(--ink-black)',
          }}
        >
          BOLLETTINO CYBER
        </div>
      </div>

      <EventCard id={id} />

      <div style={{ textAlign: 'right', marginTop: 12 }}>
        <button type="button" className="btn-pixel btn-blue" onClick={onClose}>
          OK, PROCEDI
        </button>
      </div>
    </div>
  </div>
);
