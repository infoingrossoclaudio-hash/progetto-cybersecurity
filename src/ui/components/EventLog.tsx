import React, { useState } from 'react';
import { GameVista } from '../../engine/types';

interface EventLogProps {
  vista: GameVista;
}

export const EventLog: React.FC<EventLogProps> = ({ vista }) => {
  const [roundFilter, setRoundFilter] = useState<number | 'all'>('all');
  const entries = [...vista.registro]
    .reverse()
    .filter((e) => roundFilter === 'all' || e.round === roundFilter);

  const rounds = Array.from(new Set(vista.registro.map((e) => e.round))).sort((a, b) => b - a);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        <span style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.64rem', color: 'var(--paper-cream)' }}>
          REGISTRO SOC ({vista.registro.length})
        </span>
        <select
          value={roundFilter}
          onChange={(e) => setRoundFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          style={{
            background: '#171412',
            color: 'var(--paper-cream)',
            border: '2px solid var(--booth-edge)',
            fontSize: '0.64rem',
            padding: '3px 6px',
            fontFamily: 'var(--font-pixel)',
          }}
        >
          <option value="all">Tutti i round</option>
          {rounds.map((r) => (
            <option key={r} value={r}>
              Round {r}
            </option>
          ))}
        </select>
      </div>

      <div
        style={{
          maxHeight: 330,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          paddingRight: 4,
        }}
      >
        {entries.map((entry) => {
          const borderColor =
            entry.actor === 'Red'
              ? 'var(--stamp-red)'
              : entry.actor === 'Blue'
                ? 'var(--stamp-blue)'
                : entry.actor === 'Evento'
                  ? 'var(--stamp-amber)'
                  : '#5c5246';
          const bg =
            entry.actor === 'Red'
              ? 'var(--paper-pink)'
              : entry.actor === 'Evento'
                ? 'var(--paper-yellow)'
                : 'var(--paper-cream)';
          return (
            <div
              key={entry.id}
              style={{
                padding: '7px 8px',
                background: bg,
                color: 'var(--ink-black)',
                border: '2px solid var(--ink-black)',
                borderLeft: `6px solid ${borderColor}`,
                fontSize: '0.71rem',
                lineHeight: 1.4,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--ink-sepia)', fontFamily: 'var(--font-pixel)', fontSize: '0.56rem', gap: 4 }}>
                <span>
                  R{entry.round} · {entry.actor.toUpperCase()}
                </span>
                <span style={{ color: 'var(--ink-black)' }}>{entry.title}</span>
              </div>
              <div style={{ color: 'var(--ink-black)', marginTop: 3 }}>{entry.detail}</div>
              <div style={{ color: 'var(--stamp-green)', marginTop: 3, fontSize: '0.66rem', fontWeight: 700 }}>
                Concetto: {entry.concept}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
