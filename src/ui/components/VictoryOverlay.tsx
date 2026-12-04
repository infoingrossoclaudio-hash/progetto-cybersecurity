import React, { useState } from 'react';
import { GameVista } from '../../engine/types';
import { IconShield, IconSkull } from './PixelIcons';

interface VictoryOverlayProps {
  vista: GameVista;
  onExportPdf: () => void;
  onExportJson?: () => void;
  onRematch?: () => void;
  onMainMenu: () => void;
}

export const VictoryOverlay: React.FC<VictoryOverlayProps> = ({
  vista,
  onExportPdf,
  onExportJson,
  onRematch,
  onMainMenu,
}) => {
  const [stato, setStato] = useState<'pronto' | 'creo' | 'fatto' | 'errore'>('pronto');
  const [jsonExported, setJsonExported] = useState(false);
  const isRedWin = vista.vincitore === 'Red';

  const handleExport = () => {
    setStato('creo');
    // Lascio aggiornare il pulsante prima di generare il PDF
    window.setTimeout(() => {
      try {
        onExportPdf();
        setStato('fatto');
      } catch {
        setStato('errore');
      }
    }, 50);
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

        </div>

        {/* Report PDF della partita */}
        <div style={{ textAlign: 'left', marginBottom: 18 }}>
          <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.62rem', color: 'var(--text-muted)', marginBottom: 5 }}>
            DOCUMENTAZIONE DELLA PARTITA
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 8 }}>
            Un PDF con la Kill Chain del Red, la cronologia di tutte le mosse, l'andamento round per round, le falle, le
            difese, i pazienti e cosa insegna ogni mossa nel mondo reale.
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn-pixel btn-green" onClick={handleExport} disabled={stato === 'creo'}>
              {stato === 'creo' ? 'CREO IL PDF...' : stato === 'fatto' ? 'PDF SCARICATO - SCARICA DI NUOVO' : stato === 'errore' ? 'ERRORE - RIPROVA' : 'SCARICA REPORT PDF'}
            </button>
            {onExportJson && (
              <button
                type="button"
                className="btn-pixel"
                title="Esporta telemetria anonima strutturata (JSON) per analisi sperimentale e ricerca"
                onClick={() => {
                  onExportJson();
                  setJsonExported(true);
                }}
              >
                {jsonExported ? 'JSON ESPORTATO ✓' : 'ESPORTA DATI (JSON)'}
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          {onRematch && (
            <button type="button" className="btn-pixel btn-blue" onClick={onRematch}>
              NUOVA PARTITA
            </button>
          )}
          <button type="button" className="btn-pixel" onClick={onMainMenu}>
            MENU PRINCIPALE
          </button>
        </div>
      </div>
    </div>
  );
};
