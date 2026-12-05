import React from 'react';
import { VULNS_BY_SIM_ID } from '../../engine/data';
import { AREAS, AreaId, GameVista } from '../../engine/types';
import { IconLock } from './PixelIcons';

interface PlagueDualBarsProps {
  fatturato: number;
  attackCurrent: number;
  attackTarget: number;
  attackLabel: string;
  threatAgent: string;
  pazienti: GameVista['pazienti'];
  onOpenPatients: () => void;
}

/**
 * Signature Plague Inc. twin opposing progress bars:
 * Left = Cure / Difesa Blue (Fatturato Clinica)
 * Center = Pazienti status strip (clickable)
 * Right = Infection / Breach Red (Obiettivo Attacco)
 */
export const PlagueDualBars: React.FC<PlagueDualBarsProps> = ({
  fatturato,
  attackCurrent,
  attackTarget,
  attackLabel,
  threatAgent,
  pazienti,
  onOpenPatients,
}) => {
  const fattPct = Math.max(0, Math.min(100, Math.round((fatturato / 25) * 100)));
  const atkPct = Math.max(0, Math.min(100, Math.round((attackCurrent / Math.max(1, attackTarget)) * 100)));
  const livePatients = pazienti.filter((p) => !p.uscito).length;
  const isDanger = fatturato <= 6;

  return (
    <section className="plague-hud-bars" aria-label="Stato Difesa e Attacco">
      {/* LEFT: BLUE CURE-STYLE BAR (FATTURATO CLINICA) */}
      <div className="plague-bar-block plague-bar-blue" title={`Fatturato clinica: ${fatturato} su 25 (${fattPct}%)`}>
        <div className="plague-medallion plague-medallion-blue" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 3l7.5 3v5.5c0 4.6-3.1 8.4-7.5 10-4.4-1.6-7.5-5.4-7.5-10V6L12 3z"
              fill="#ffffff"
              fillOpacity="0.16"
              stroke="#ffffff"
              strokeWidth="1.9"
            />
            <path d="M12 8.2v7.6M8.2 12h7.6" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </div>
        <div className="plague-bar-content">
          <div className="plague-bar-head">
            <span className="plague-bar-title">STABILITÀ CLINICA · FATTURATO</span>
            <span className={`plague-bar-num ${isDanger ? 'danger-blink' : ''}`}>
              {fatturato}/25 <small>({fattPct}%)</small>
            </span>
          </div>
          <div className="plague-meter-track">
            <div
              className={`plague-meter-fill ${isDanger ? 'fill-critical' : 'fill-cure'}`}
              style={{ width: `${fattPct}%` }}
            />
            <div className="plague-meter-ticks" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* CENTER: COMPACT PATIENTS MONITOR (CLICKABLE) */}
      <button
        type="button"
        className="plague-patients-chip"
        onClick={onOpenPatients}
        title="Clicca per ispezionare tutti i pazienti della clinica"
      >
        <div className="plague-patients-top">
          <span className="plague-patients-lbl">PAZIENTI</span>
          <strong className="plague-patients-cnt">{livePatients}/{pazienti.length}</strong>
        </div>
        <div className="plague-patients-pips">
          {pazienti.map((p) => {
            const cls = p.uscito
              ? 'pip-gone'
              : p.trust <= 1
                ? 'pip-crit'
                : p.violato
                  ? 'pip-warn'
                  : 'pip-ok';
            return (
              <span
                key={p.id}
                className={`plague-pip ${cls}`}
                title={`${p.name} — Fiducia: ${p.uscito ? 'Uscito' : `${p.trust}/3`}`}
              />
            );
          })}
        </div>
      </button>

      {/* RIGHT: RED INFECTION-STYLE BAR (OBIETTIVO ATTACCO) */}
      <div className="plague-bar-block plague-bar-red" title={`${attackLabel}: ${attackCurrent} su ${attackTarget} (${threatAgent})`}>
        <div className="plague-bar-content">
          <div className="plague-bar-head">
            <span className="plague-bar-num plague-bar-num-red">
              {attackCurrent}/{attackTarget} <small>({atkPct}%)</small>
            </span>
            <span className="plague-bar-title" style={{ textAlign: 'right' }}>
              {attackLabel} · {threatAgent}
            </span>
          </div>
          <div className="plague-meter-track">
            <div
              className="plague-meter-fill fill-breach"
              style={{ width: `${atkPct}%`, marginLeft: 'auto' }}
            />
            <div className="plague-meter-ticks" aria-hidden="true" />
          </div>
        </div>
        <div className="plague-medallion plague-medallion-red" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="8.5" stroke="#ffffff" strokeWidth="1.9" fill="#ffffff" fillOpacity="0.14" />
            <circle cx="12" cy="12" r="3.2" fill="#ffffff" />
            <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </div>
      </div>
    </section>
  );
};

interface PlagueClinicMapProps {
  superficie: GameVista['superficie'];
  highlightedAreas?: Set<AreaId>;
}

const AREA_META: Record<
  AreaId,
  { subtitle: string; x: number; y: number; sector: string }
> = {
  WEB: { subtitle: 'Portale & Sito', x: 14, y: 27, sector: 'ZONA 01' },
  RETE: { subtitle: 'VPN & Core', x: 50, y: 23, sector: 'ZONA 02' },
  FORNITORI: { subtitle: 'Link Esterni', x: 86, y: 27, sector: 'ZONA 03' },
  PERSONE: { subtitle: 'Staff & Desk', x: 14, y: 74, sector: 'ZONA 04' },
  IOT: { subtitle: 'Dispositivi', x: 50, y: 77, sector: 'ZONA 05' },
  FISICO: { subtitle: 'Reparti & Badge', x: 86, y: 74, sector: 'ZONA 06' },
};

const MAP_ROUTES: [AreaId, AreaId][] = [
  ['WEB', 'RETE'],
  ['RETE', 'FORNITORI'],
  ['WEB', 'PERSONE'],
  ['RETE', 'IOT'],
  ['FORNITORI', 'FISICO'],
  ['PERSONE', 'IOT'],
  ['IOT', 'FISICO'],
  ['PERSONE', 'RETE'],
];

/**
 * Interactive Plague Inc.-style Clinical Network Map for the 6 hospital zones.
 * Features stylized tactical zone landmasses, vector transmission links,
 * and live red-alert / blue-secured markers.
 */
export const PlagueClinicMap: React.FC<PlagueClinicMapProps> = ({
  superficie,
  highlightedAreas,
}) => {
  const securedCount = AREAS.filter((a) => superficie[a].chiusa || superficie[a].vulnId === 'SAFE').length;
  const exposedCount = AREAS.filter((a) => !superficie[a].chiusa && superficie[a].vulnId && superficie[a].vulnId !== 'SAFE').length;

  return (
    <div className="plague-map-panel">
      {/* Map Top Overlay Strip */}
      <div className="plague-map-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <strong className="plague-map-heading">MAPPA RETE — CLINICA SANTA VENERA</strong>
          <span className="plague-map-stat stat-blue">SICURE {securedCount}/6</span>
          {exposedCount > 0 && <span className="plague-map-stat stat-red">FALLE APERTE {exposedCount}</span>}
        </div>
      </div>

      {/* Tactical SVG Network Backdrop + 6 Area Nodes */}
      <div className="plague-map-canvas">
        <svg
          className="plague-map-svg"
          viewBox="0 0 600 180"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {/* Subtle world/blueprint lat-long grid */}
          <path
            d="M0 45h600M0 90h600M0 135h600M100 0v180M200 0v180M300 0v180M400 0v180M500 0v180"
            stroke="rgba(164, 198, 222, 0.08)"
            strokeWidth="1"
          />

          {/* Stylized hospital wing landmass silhouettes */}
          <polygon points="18,16 174,14 186,74 22,78" fill="rgba(155, 184, 206, 0.07)" stroke="rgba(155, 184, 206, 0.14)" strokeWidth="1" />
          <polygon points="212,12 388,12 396,76 206,76" fill="rgba(155, 184, 206, 0.08)" stroke="rgba(155, 184, 206, 0.15)" strokeWidth="1" />
          <polygon points="418,16 582,14 578,78 412,74" fill="rgba(155, 184, 206, 0.07)" stroke="rgba(155, 184, 206, 0.14)" strokeWidth="1" />
          <polygon points="22,102 186,104 176,166 18,164" fill="rgba(155, 184, 206, 0.07)" stroke="rgba(155, 184, 206, 0.14)" strokeWidth="1" />
          <polygon points="208,102 394,102 388,168 214,168" fill="rgba(155, 184, 206, 0.08)" stroke="rgba(155, 184, 206, 0.15)" strokeWidth="1" />
          <polygon points="414,104 578,102 582,164 422,166" fill="rgba(155, 184, 206, 0.07)" stroke="rgba(155, 184, 206, 0.14)" strokeWidth="1" />

          {/* Plague Inc.-style Curved Transmission Routes */}
          {MAP_ROUTES.map(([from, to], idx) => {
            const p1 = AREA_META[from];
            const p2 = AREA_META[to];
            const x1 = p1.x * 6;
            const y1 = p1.y * 1.8;
            const x2 = p2.x * 6;
            const y2 = p2.y * 1.8;
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2 - 10;

            const s1 = superficie[from];
            const s2 = superficie[to];
            const isAlert =
              (!s1.chiusa && s1.vulnId && s1.vulnId !== 'SAFE') ||
              (!s2.chiusa && s2.vulnId && s2.vulnId !== 'SAFE') ||
              s1.cubettoRosso ||
              s2.cubettoRosso;
            const isSafe =
              (s1.chiusa || s1.vulnId === 'SAFE') && (s2.chiusa || s2.vulnId === 'SAFE');

            const stroke = isSafe
              ? 'rgba(41, 137, 216, 0.5)'
              : isAlert
                ? 'rgba(214, 40, 40, 0.55)'
                : 'rgba(180, 204, 222, 0.22)';

            return (
              <path
                key={idx}
                d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`}
                fill="none"
                stroke={stroke}
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
            );
          })}
        </svg>

        {/* Interactive 6-Zone Grid on Top of Map */}
        <div className="plague-map-grid">
          {AREAS.map((area) => {
            const s = superficie[area];
            const meta = AREA_META[area];
            const vulnDef = s.vulnId && s.vulnId !== 'SAFE' ? VULNS_BY_SIM_ID[s.vulnId] : null;
            const isSafe = s.chiusa || s.vulnId === 'SAFE';
            const isVuln = !s.chiusa && s.vulnId !== null && s.vulnId !== 'SAFE';
            const stateClass = isSafe ? 'zone-safe' : isVuln ? 'zone-vuln' : s.cubettoRosso ? 'zone-probed' : 'zone-unknown';

            const isCrossHighlight = highlightedAreas?.has(area) ?? false;

            return (
              <div
                key={area}
                className={`plague-zone-card ${stateClass} ${isCrossHighlight ? 'is-cross-highlight' : ''}`}
                title={vulnDef ? `${area}: ${vulnDef.name}` : `${area} (${meta.subtitle})`}
              >
                <div className="plague-zone-head">
                  <div>
                    <span className="plague-zone-name">{area}</span>
                    <span className="plague-zone-sub">{meta.subtitle}</span>
                  </div>
                  <span className={`plague-zone-dot ${stateClass}`} aria-hidden="true">
                    {isSafe ? (
                      <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M8 1.5l5 2v4c0 3.4-2.1 5.8-5 7-2.9-1.2-5-3.6-5-7v-4l5-2z" />
                        <path d="M5.5 8l1.8 1.8 3.2-3.4" />
                      </svg>
                    ) : isVuln ? (
                      <svg width="11" height="11" viewBox="0 0 16 16" fill="#ffffff">
                        <path d="M8 1.5L1 14h14L8 1.5zm-.8 4.5h1.6v4H7.2V6zm0 5h1.6v1.6H7.2V11z" />
                      </svg>
                    ) : (
                      <IconLock size={10} color="#cbd5e1" />
                    )}
                  </span>
                </div>

                <div className="plague-zone-status">
                  {s.vulnId === null ? (
                    <span className="z-muted">
                      <IconLock size={11} /> Coperta
                    </span>
                  ) : s.vulnId === 'SAFE' ? (
                    <span className="z-safe">SICURA</span>
                  ) : s.chiusa ? (
                    <span className="z-safe">RIPARATA</span>
                  ) : (
                    <span className="z-vuln">{vulnDef?.name ?? 'Falla aperta'}</span>
                  )}

                  {s.cubettoRosso && (
                    <span className="plague-probed-tag" title="Area già esplorata dall'attaccante">
                      VISTA
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
