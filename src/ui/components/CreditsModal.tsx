import React from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { IconShield } from './PixelIcons';

interface CreditsModalProps {
  onClose: () => void;
}

const TEAM = [
  { name: 'Salvatore Paolo Alfieri', role: 'SYSTEM ARCHITECT // GAME DESIGN' },
  { name: 'Claudio Ingrosso', role: 'SYSTEM ARCHITECT // CYBER MECHANICS' },
  { name: 'Antonio Buccoliero', role: 'SYSTEM ARCHITECT // SECURITY SCENARIOS' },
  { name: 'Leonardo Brancaccio', role: 'SYSTEM ARCHITECT // ENGINE & UI' },
];

export const CreditsModal: React.FC<CreditsModalProps> = ({ onClose }) => {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Crediti">
      <div className="modal-card pixel-box-blue" style={{ maxWidth: 580, textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span className="badge badge-red">ARCADE CREDITS // v3.0</span>
          <button
            type="button"
            className="btn-pixel btn-blue"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
          >
            CHIUDI
          </button>
        </div>

        <h2
          className="credits-glitch"
          style={{
            margin: '8px 0 6px',
            fontSize: '1.6rem',
            color: 'var(--blue-neon)',
            textShadow: '2px 2px 0 var(--red-neon)',
          }}
        >
          SYSTEM ARCHITECTS
        </h2>
        <p style={{ margin: '0 0 20px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          BREACH — Clinica Santa Venera // Gioco didattico sulla Cyber-Social Security
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'left' }}>
          {TEAM.map((member) => (
            <div
              key={member.name}
              style={{
                padding: '12px 14px',
                border: '2px solid #2e3d6b',
                background: 'rgba(12, 18, 36, 0.9)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, color: 'var(--blue-ice)' }}>
                <IconShield size={15} />
                {member.name}
              </span>
              <span className="badge badge-green">{member.role}</span>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 20, fontSize: '0.75rem', color: 'var(--sys-green)' }}>
          RINGRAZIAMENTI SPECIALI AL CORSO DI CYBERSECURITY // TUTTI I DOMINI (SANTAVENERA.LAB) SONO DI FANTASIA
        </div>
      </div>
    </div>
  );
};
