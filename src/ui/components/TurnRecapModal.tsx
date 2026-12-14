import React, { useEffect } from 'react';
import { THREAT_AGENTS_CONFIG, VULNS_BY_SIM_ID } from '../../engine/data';
import { fasiCompletateRed } from '../../engine/rules';
import { AREAS, GameVista, PlayerSide } from '../../engine/types';
import { KILL_CHAIN } from '../didattica';
import { IconHeart, IconSkull } from './PixelIcons';

export interface TurnRecapDelta {
  fatturatoDelta: number;
  violatiDelta: number;
  uscitiDelta: number;
  recentEvents: GameVista['registro'];
}

interface TurnRecapModalProps {
  vista: GameVista;
  viewerSide: PlayerSide;
  delta: TurnRecapDelta;
  autoShow: boolean;
  onToggleAutoShow: (next: boolean) => void;
  onClose: () => void;
}

export const TurnRecapModal: React.FC<TurnRecapModalProps> = ({
  vista,
  viewerSide,
  delta,
  autoShow,
  onToggleAutoShow,
  onClose,
}) => {
  const isRed = viewerSide === 'Red';
  const agentCfg = THREAT_AGENTS_CONFIG[vista.threatAgent];
  const fasiDone = fasiCompletateRed(vista.red.catena);
  const nextPhase = [1, 2, 3, 4, 5, 6, 7].find((p) => !fasiDone.has(p)) ?? 7;

  const livePatients = vista.pazienti.filter((p) => !p.uscito);
  const violatiCount = vista.pazienti.filter((p) => p.violato).length;
  const uscitiCount = vista.pazienti.filter((p) => p.uscito).length;
  const atRiskPatients = livePatients.filter((p) => p.trust <= 1);
  const roundsLeft = Math.max(0, 10 - vista.round + 1);

  const openKnownVulns = AREAS.filter((a) => {
    const s = vista.superficie[a];
    const known = isRed ? s.vistaDalRed : s.vistaDalBlue;
    return known && !s.chiusa && s.vulnId !== 'SAFE';
  });

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const fattPct = Math.max(0, Math.min(100, Math.round((vista.fatturato / 25) * 100)));

  return (
    <div
      className="recap-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Recap inizio round ${vista.round}`}
      onClick={onClose}
    >
      <div
        className={`recap-card ${isRed ? 'recap-card-red' : 'recap-card-blue'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="recap-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className={`badge ${isRed ? 'badge-red' : 'badge-blue'}`}>
              {isRed ? 'RED TEAM · ATTACCO' : 'BLUE TEAM · DIFESA SOC'}
            </span>
            <strong className="recap-title">
              {vista.round === 1 ? 'BRIEFING INIZIO PARTITA' : `RECAP INIZIO ROUND ${vista.round}/10`}
            </strong>
          </div>
          <span className="recap-round-meta">
            {roundsLeft === 1 ? 'Ultimo round!' : `${roundsLeft} round alla fine`}
          </span>
        </div>

        {/* KPI principali: Fatturato, Pazienti, Kill Chain, Risorse/Budget */}
        <div className="recap-kpi-grid">
          <div className="recap-kpi">
            <div className="recap-kpi-top">
              <span>FATTURATO CLINICA</span>
              <strong>
                {vista.fatturato}/25
                {delta.fatturatoDelta !== 0 && (
                  <span className={delta.fatturatoDelta < 0 ? 'recap-delta-bad' : 'recap-delta-ok'}>
                    {' '}
                    ({delta.fatturatoDelta > 0 ? `+${delta.fatturatoDelta}` : delta.fatturatoDelta})
                  </span>
                )}
              </strong>
            </div>
            <div className="slim-meter-track" style={{ width: '100%' }}>
              <div
                className={`slim-meter-fill ${vista.fatturato <= 6 ? 'fill-crit' : 'fill-blue'}`}
                style={{ width: `${fattPct}%` }}
              />
            </div>
          </div>

          <div className="recap-kpi">
            <div className="recap-kpi-top">
              <span>PAZIENTI CLINICA</span>
              <strong>
                {livePatients.length}/8 attivi
                {delta.uscitiDelta > 0 && <span className="recap-delta-bad"> (-{delta.uscitiDelta})</span>}
              </strong>
            </div>
            <div className="recap-kpi-sub">
              <span>Violati: <strong>{violatiCount}</strong>{delta.violatiDelta > 0 ? ` (+${delta.violatiDelta})` : ''}</span>
              <span> · Usciti: <strong>{uscitiCount}</strong></span>
              <span> · A rischio: <strong style={{ color: atRiskPatients.length ? '#fbbf24' : '#4ade80' }}>{atRiskPatients.length}</strong></span>
            </div>
          </div>

          <div className="recap-kpi">
            <div className="recap-kpi-top">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <IconSkull size={11} />
                KILL CHAIN RED
              </span>
              <strong>
                {fasiDone.size}/7 · {vista.puntiCartelle}/{agentCfg.winPts} pt
              </strong>
            </div>
            <div style={{ display: 'flex', gap: 3, marginTop: 2 }}>
              {[1, 2, 3, 4, 5, 6, 7].map((p) => {
                const ok = fasiDone.has(p);
                return (
                  <span
                    key={p}
                    title={`Fase ${p}: ${KILL_CHAIN[p].nome}`}
                    style={{
                      flex: 1,
                      height: 16,
                      borderRadius: 3,
                      fontSize: '0.62rem',
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: ok ? '#dc2626' : 'rgba(148,163,184,0.14)',
                      color: ok ? '#fff' : '#64748b',
                      border: `1px solid ${ok ? '#f87171' : '#334155'}`,
                    }}
                  >
                    {p}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="recap-kpi">
            <div className="recap-kpi-top">
              <span>{isRed ? 'RISORSE TURNO' : 'BUDGET & DIFESE'}</span>
              <strong style={{ color: isRed ? '#ff7b72' : '#79c0ff' }}>
                {isRed ? `${vista.red.risorse} risorse` : `${vista.blue.budget} budget · ${vista.blue.slot.length}/5 slot`}
              </strong>
            </div>
            <div className="recap-kpi-sub">
              {isRed ? (
                <>Prossima tappa: <strong>Fase {nextPhase} ({KILL_CHAIN[nextPhase].nome})</strong></>
              ) : (
                <>
                  {vista.sanzioniDaAnnullare > 0
                    ? `Attenzione: ${vista.sanzioniDaAnnullare} sanzione GDPR da notificare!`
                    : 'Difendi le aree esposte e resisti fino al Round 10.'}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Quadro Pazienti (tutti gli 8 pazienti con fiducia e stato) */}
        <div className="recap-section">
          <div className="recap-section-title">SITUAZIONE PAZIENTI ({livePatients.length}/8 IN CLINICA)</div>
          <div className="recap-patients-grid">
            {vista.pazienti.map((p) => {
              const cls = p.uscito
                ? 'is-out'
                : p.violato
                  ? 'is-breached'
                  : p.trust <= 1
                    ? 'is-risk'
                    : 'is-ok';
              return (
                <div key={p.id} className={`recap-patient-chip ${cls}`} title={`${p.name} — ${p.traits}`}>
                  <span className="recap-patient-name">{p.shortName}</span>
                  <span className="recap-patient-meta">
                    {p.uscito ? (
                      <span className="recap-tag-out">USCITO</span>
                    ) : (
                      <>
                        {p.violato && <span className="recap-tag-viol">VIOLATO</span>}
                        <span className="recap-trust">
                          <IconHeart size={10} /> {p.trust}
                        </span>
                      </>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
          {atRiskPatients.length > 0 && (
            <div className="recap-alert-note">
              ⚠ <strong>Pazienti a bassa fiducia (≤1):</strong> {atRiskPatients.map((p) => p.shortName).join(', ')} — al prossimo colpo potrebbero lasciare la clinica (perdita Fatturato).
            </div>
          )}
        </div>

        {/* Aree note ancora vulnerabili */}
        {openKnownVulns.length > 0 && (
          <div className="recap-section">
            <div className="recap-section-title">
              {isRed ? 'FALLE SCOPERTE E SFRUTTABILI' : 'FALLE SCOPERTE ANCORA APERTE'}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {openKnownVulns.map((a) => {
                const vid = vista.superficie[a].vulnId;
                return (
                  <span key={a} className="recap-vuln-pill">
                    <strong>{a}:</strong> {(vid && VULNS_BY_SIM_ID[vid]?.name) || vid || 'Falla aperta'}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Ultimi avvenimenti (rispettando Black-Box) */}
        <div className="recap-section">
          <div className="recap-section-title">
            {vista.round === 1 && delta.recentEvents.length === 0
              ? 'OBIETTIVO DEL TURNO'
              : 'COSA È SUCCESSO NELL’ULTIMO TURNO'}
          </div>
          {delta.recentEvents.length > 0 ? (
            <div className="recap-events-list">
              {delta.recentEvents.slice(-4).map((ev) => (
                <div key={ev.id} className={`recap-event-row recap-ev-${ev.actor.toLowerCase()}`}>
                  <span className="recap-ev-actor">{ev.actor.toUpperCase()}</span>
                  <div className="recap-ev-body">
                    <strong>{ev.title}</strong>
                    <span>{ev.detail}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="recap-objective-box">
              {isRed
                ? `Completa tutte e 7 le fasi della Kill Chain (1→7, massimo 1 fase per turno) e raggiungi ${agentCfg.winPts} pt in Fase 7 (o porta il Fatturato a 0). Inizia con la Ricognizione (Fase 1)!`
                : 'Proteggi i pazienti e il Fatturato della Clinica Santa Venera per 10 round. Schiera difese preventive, chiudi le falle scoperte e tieni carte Risposta per fermare gli attacchi.'}
            </div>
          )}
        </div>

        <div className="recap-footer">
          <label className="recap-auto-toggle">
            <input
              type="checkbox"
              checked={autoShow}
              onChange={(ev) => onToggleAutoShow(ev.target.checked)}
            />
            <span>Mostra automaticamente a ogni inizio turno</span>
          </label>
          <button
            type="button"
            className={`btn-pixel ${isRed ? 'btn-red' : 'btn-blue'}`}
            style={{ padding: '7px 16px', fontSize: '0.78rem' }}
            onClick={onClose}
          >
            INIZIA ROUND {vista.round} →
          </button>
        </div>
      </div>
    </div>
  );
};
