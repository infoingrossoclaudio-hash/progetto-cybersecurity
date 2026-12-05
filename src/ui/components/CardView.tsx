import React from 'react';
import { BLUE_CARDS, RED_CARDS, VULNS_BY_SIM_ID } from '../../engine/data';
import { MITRE_BLUE, MITRE_RED } from '../../engine/mitre';
import { CardArtwork } from './CardArtwork';
import { CAT_LABEL, PHASE_LABEL, catTip } from '../glossary';

interface CardViewProps {
  side: 'Red' | 'Blue';
  cardId: string;
  costOverride?: number;
  playable?: boolean;
  recommended?: boolean;
  disabledReason?: string;
  compact?: boolean;
  size?: 'compact' | 'normal' | 'large';
  onClick?: () => void;
  onInspect?: (cardId: string) => void;
}

const RED_PHASE_THEMES: Record<
  number,
  {
    accent: string;
    headerBg: string;
    paperClass: string;
    label: string;
    artTone: 'red' | 'red-gold';
  }
> = {
  1: { accent: '#626b73', headerBg: '#394047', paperClass: 'paper-k1', label: 'RICOGNIZIONE', artTone: 'red' },
  2: { accent: '#b8741e', headerBg: '#7a4b12', paperClass: 'paper-k2', label: 'PREPARAZIONE', artTone: 'red' },
  3: { accent: '#bf342a', headerBg: '#8c221b', paperClass: 'paper-k3', label: 'CONSEGNA', artTone: 'red' },
  4: { accent: '#b81d24', headerBg: '#8f141a', paperClass: 'paper-k4', label: 'ACCESSO', artTone: 'red' },
  5: { accent: '#9c1b3b', headerBg: '#73132b', paperClass: 'paper-k5', label: 'CONTROLLO', artTone: 'red' },
  6: { accent: '#6e3278', headerBg: '#502257', paperClass: 'paper-k6', label: 'COMANDO', artTone: 'red' },
  7: { accent: '#b81d24', headerBg: '#1c1f24', paperClass: 'paper-k7', label: 'OBIETTIVO', artTone: 'red-gold' },
};

const BLUE_FAMILY_THEMES: Record<
  string,
  {
    accent: string;
    headerBg: string;
    paperClass: string;
    label: string;
    artTone: 'blue-prev' | 'blue-det' | 'blue-resp';
  }
> = {
  Prevenzione: {
    accent: '#1b75bc',
    headerBg: '#155c94',
    paperClass: 'paper-blue-prev',
    label: 'PREVENZIONE',
    artTone: 'blue-prev',
  },
  Rilevamento: {
    accent: '#167a70',
    headerBg: '#115e56',
    paperClass: 'paper-blue-det',
    label: 'RILEVAMENTO',
    artTone: 'blue-det',
  },
  Risposta: {
    accent: '#a86b18',
    headerBg: '#7d4e10',
    paperClass: 'paper-blue-resp',
    label: 'RISPOSTA',
    artTone: 'blue-resp',
  },
};

function formatVulnRequirement(req: string | string[]): string {
  if (Array.isArray(req)) {
    return req.map((id) => VULNS_BY_SIM_ID[id]?.name ?? id).join(' oppure ');
  }
  if (req === 'SEVERE') return 'qualsiasi falla grave scoperta';
  return VULNS_BY_SIM_ID[req]?.name ?? req;
}

function inferRedTargetBadge(c: (typeof RED_CARDS)[string]): string | null {
  if (c.categoria) return CAT_LABEL[c.categoria];
  if (Array.isArray(c.peek) && c.peek.length > 0) return c.peek.slice(0, 2).join(' · ');
  if (c.peek === 'dorks') return 'WEB · RETE';
  if (Array.isArray(c.requires_vuln)) {
    const areas = [...new Set(c.requires_vuln.map((v) => VULNS_BY_SIM_ID[v]?.area).filter((a): a is Exclude<typeof a, undefined | '(una per area)'> => Boolean(a) && a !== '(una per area)'))];
    if (areas.length > 0) return areas.slice(0, 2).join(' · ');
  }
  const nextCats = [...new Set(c.unlocks.map((u) => RED_CARDS[u]?.categoria).filter((x): x is NonNullable<typeof x> => Boolean(x)))];
  if (nextCats.length > 0) return CAT_LABEL[nextCats[0]];
  return null;
}

export const CardView: React.FC<CardViewProps> = ({
  side,
  cardId,
  costOverride,
  playable = false,
  recommended = false,
  disabledReason,
  compact = false,
  size,
  onClick,
  onInspect,
}) => {
  const resolvedSize = size ?? (compact ? 'compact' : 'normal');
  const isLarge = resolvedSize === 'large';
  const isCompact = resolvedSize === 'compact';

  if (side === 'Red') {
    const c = RED_CARDS[cardId];
    if (!c) return null;
    const cost = costOverride ?? c.cost;
    const isDiscounted = cost < c.cost;
    const theme = RED_PHASE_THEMES[c.phase] ?? RED_PHASE_THEMES[4];
    const desc = c.effect || c.description || '';
    const unlockedNames = c.unlocks
      .map((uid) => RED_CARDS[uid]?.name)
      .filter(Boolean)
      .slice(0, 3);

    return (
      <button
        type="button"
        className={`ygo-card dossier-card dossier-red ${theme.paperClass} ygo-size-${resolvedSize} ${
          playable ? 'playable' : 'unplayable'
        } ${recommended ? 'recommended-glow' : ''}`}
        style={{
          borderColor: recommended ? '#1b75bc' : playable ? '#49525c' : '#32383f',
        }}
        onClick={playable ? onClick : () => onInspect?.(cardId)}
        onMouseEnter={() => onInspect?.(cardId)}
        title={disabledReason ? `${c.name} — ${disabledReason}` : desc || c.name}
      >
        {/* Top Classified Caution Bar */}
        <div
          className={`dossier-hazard-bar ${c.phase === 7 ? 'dossier-hazard-critical' : 'dossier-hazard-red'}`}
          style={{ backgroundColor: theme.accent }}
        />

        {/* Phase Name, Recommended Pill & Cost Ticket */}
        <div className="dossier-serial-bar">
          <span className="dossier-serial-code" style={{ color: theme.accent }}>
            {theme.label}
          </span>
          {recommended && <span className="ygo-rec-ribbon">CONSIGLIATA</span>}
          <span
            className={`dossier-cost-ticket ${isDiscounted ? 'cost-discounted' : 'cost-red'}`}
            title={`Costo: ${cost} risorse${isDiscounted ? ` (scontato da ${c.cost})` : ''}`}
          >
            {isLarge && <span className="dossier-cost-unit">COSTO</span>}
            {cost}
          </span>
        </div>

        {/* Title Banner */}
        <div className="dossier-title-bar" style={{ background: theme.headerBg }}>
          <span className="ygo-name">{c.name}</span>
        </div>

        {/* 7-Segment Attack Phase Gauge */}
        <div className="dossier-meta-row">
          <span className="dossier-phase-label">
            {c.phase === 1 && c.kind
              ? c.kind.toUpperCase()
              : `FASE ${c.phase}/7`}
          </span>
          <span
            className="dossier-kc-gauge"
            aria-label={`Fase ${c.phase} di 7: ${PHASE_LABEL[c.phase]}`}
            title={`Fase ${c.phase} di 7 — ${PHASE_LABEL[c.phase]}`}
          >
            {[1, 2, 3, 4, 5, 6, 7].map((step) => (
              <span
                key={step}
                className={`dossier-kc-pip ${step <= c.phase ? (c.phase === 7 ? 'lit-gold' : 'lit-red') : ''}`}
              />
            ))}
          </span>
        </div>

        {/* Framed 1982 Pixel-Art Technical Plate */}
        <CardArtwork
          cardId={c.id}
          side="Red"
          height={isLarge ? 114 : isCompact ? 48 : 68}
          tone={theme.artTone}
        />

        {/* Body: Large full dossier, Normal brief/lock, Compact lock only */}
        {isLarge ? (
          <div className="ygo-effect-box">
            <div className="ygo-effect-text">{desc || 'Mossa della sequenza di attacco.'}</div>
            {c.command && <div className="ygo-command-line">$ {c.command}</div>}
            {c.requires_vuln && (
              <div className="dossier-req-line">
                Serve falla: {formatVulnRequirement(c.requires_vuln)}
              </div>
            )}
            {(MITRE_RED[c.id]?.tecniche.length ?? 0) > 0 && (
              <div className="ygo-mitre-line" title="Tecnica MITRE ATT&CK corrispondente">
                ATT&amp;CK {MITRE_RED[c.id].tecniche.map((t) => `${t.id} ${t.nome}`).join(' · ')}
              </div>
            )}
            {unlockedNames.length > 0 && (
              <div className="ygo-unlock-line">
                Sblocca: {unlockedNames.join(', ')}
                {c.unlocks.length > 3 ? ` (+${c.unlocks.length - 3})` : ''}
              </div>
            )}
          </div>
        ) : !playable && disabledReason ? (
          <div className="dossier-lock-stamp" title={disabledReason}>
            {disabledReason}
          </div>
        ) : !isCompact && desc ? (
          <div className="dossier-brief-box">{desc}</div>
        ) : null}

        {/* Footer: Readable Traces & Rubber-Stamp Attack Score */}
        <div className="ygo-stat-footer">
          <div className="ygo-traces-wrap">
            {(() => {
              const targetBadge = inferRedTargetBadge(c);
              if (targetBadge) {
                return (
                  <span
                    className="ygo-trace-chip ygo-trace-red"
                    title={c.categoria ? catTip(c.categoria) : `Area bersaglio: ${targetBadge}`}
                  >
                    {targetBadge}
                  </span>
                );
              }
              return !isCompact ? (
                <span className="dossier-quiet-tag">{c.phase === 1 && c.active ? 'LASCIA TRACCE' : 'SILENZIOSA'}</span>
              ) : null;
            })()}
          </div>
          <span className={`dossier-stat-stamp ${c.score !== null ? 'stamp-atk' : 'stamp-phase'}`}>
            {c.score !== null
              ? `FORZA ${c.score}`
              : c.phase === 1
                ? 'INDAGINE'
                : 'PREPARA'}
          </span>
        </div>
      </button>
    );
  }

  // ==================== BLUE TEAM CARD ====================
  const b = BLUE_CARDS[cardId];
  if (!b) return null;
  const cost = costOverride ?? b.cost;
  const isDiscounted = cost < b.cost;
  const theme = BLUE_FAMILY_THEMES[b.family] ?? BLUE_FAMILY_THEMES.Prevenzione;
  const inCampo = b.ruolo === 'difesa' || b.ruolo === 'supporto' || b.ruolo === 'effetto';
  const playLabel = inCampo ? 'IN CAMPO' : b.ruolo === 'istantanea' ? 'SUBITO' : 'RISPOSTA';
  const durLabel = inCampo ? 'FISSA' : '1 USO';
  const desc = b.effettoV4;
  const closedNames = b.closes
    .map((vid) => VULNS_BY_SIM_ID[vid]?.name ?? vid)
    .slice(0, 3);

  return (
    <button
      type="button"
      className={`ygo-card dossier-card dossier-blue ${theme.paperClass} ygo-size-${resolvedSize} ${
        playable ? 'playable' : 'unplayable'
      } ${recommended ? 'recommended-glow' : ''}`}
      style={{
        borderColor: recommended ? '#1b75bc' : playable ? '#49525c' : '#32383f',
      }}
      onClick={playable ? onClick : () => onInspect?.(cardId)}
      onMouseEnter={() => onInspect?.(cardId)}
      title={disabledReason ? `${b.name} — ${disabledReason}` : desc}
    >
      {/* Top Institutional Directive Bar */}
      <div className="dossier-hazard-bar" style={{ backgroundColor: theme.accent }} />

      {recommended && <div className="ygo-rec-ribbon">CONSIGLIATA</div>}

      {/* Family Name & Cost Ticket */}
      <div className="dossier-serial-bar">
        <span className="dossier-serial-code" style={{ color: theme.accent }}>
          <span className="dossier-clinic-plus" aria-hidden="true">+</span>
          {theme.label}
        </span>
        <span
          className={`dossier-cost-ticket ${isDiscounted ? 'cost-discounted' : 'cost-blue'}`}
          title={`Costo: ${cost} budget${isDiscounted ? ` (scontato da ${b.cost})` : ''}`}
        >
          {isLarge && <span className="dossier-cost-unit">COSTO</span>}
          {cost}
        </span>
      </div>

      {/* Institutional Title Banner */}
      <div className="dossier-title-bar" style={{ background: theme.headerBg }}>
        <span className="ygo-name">{b.name}</span>
      </div>

      {/* Deployment Mode & Duration Seal Row */}
      <div className="dossier-meta-row">
        <span className={`dossier-play-pill play-${inCampo ? 'slot' : b.ruolo === 'istantanea' ? 'instant' : 'response'}`}>{playLabel}</span>
        <span className="ygo-dur-pill">{durLabel}</span>
      </div>

      {/* Framed 1982 Pixel-Art Technical Plate */}
      <CardArtwork
        cardId={b.id}
        side="Blue"
        height={isLarge ? 114 : isCompact ? 48 : 68}
        tone={theme.artTone}
      />

      {/* Body: Large full directive, Normal brief/lock, Compact lock only */}
      {isLarge ? (
        <div className="ygo-effect-box">
          <div className="ygo-effect-text">{desc}</div>
          {(b.ruolo === 'difesa' || b.ruolo === 'risposta') && b.categoria && (
            <div className="ygo-effect-text" style={{ marginTop: 4, fontSize: '0.68rem' }}>
              <strong>Ferma:</strong> attacchi {CAT_LABEL[b.categoria]} con forza fino a {b.score}
            </div>
          )}
          {(MITRE_BLUE[b.id]?.mitigazioni.length ?? 0) > 0 && (
            <div className="ygo-mitre-line" title="Mitigazione MITRE ATT&CK corrispondente">
              ATT&amp;CK {MITRE_BLUE[b.id].mitigazioni.map((m) => `${m.id} ${m.nome}`).join(' · ')}
            </div>
          )}
          {closedNames.length > 0 && (
            <div className="dossier-blue-detail">
              Ripara: {closedNames.join(', ')}
              {b.closes.length > 3 ? ` (+${b.closes.length - 3})` : ''}
            </div>
          )}
        </div>
      ) : !playable && disabledReason ? (
        <div className="dossier-lock-stamp" title={disabledReason}>
          {disabledReason}
        </div>
      ) : !isCompact && desc ? (
        <div className="dossier-brief-box">{desc}</div>
      ) : null}

      {/* Footer: Readable Coverage Tags & Rubber-Stamp Defense Rating */}
      <div className="ygo-stat-footer">
        <div className="ygo-traces-wrap">
          {b.categoria ? (
            <span className="ygo-trace-chip ygo-trace-blue" title={catTip(b.categoria)}>
              {CAT_LABEL[b.categoria]}
            </span>
          ) : b.ruolo === 'supporto' ? (
            <span className="ygo-trace-chip ygo-trace-blue">Tutte</span>
          ) : (
            !isCompact && <span className="dossier-quiet-tag">{b.closes.length > 0 ? 'RIPARA' : 'AZIONE'}</span>
          )}
        </div>
        <span
          className={`dossier-stat-stamp ${
            b.ruolo === 'difesa' ? 'stamp-def' : b.ruolo === 'risposta' ? 'stamp-def' : b.ruolo === 'supporto' ? 'stamp-supp' : 'stamp-eff'
          }`}
        >
          {b.ruolo === 'difesa' ? `DIFESA ${b.score}` : b.ruolo === 'risposta' ? `+${b.score}` : b.ruolo === 'supporto' ? '+1 DIF' : 'EFFETTO'}
        </span>
      </div>
    </button>
  );
};

export const CardBackView: React.FC<{ side?: 'Red' | 'Blue'; label?: string; compact?: boolean }> = ({
  side = 'Blue',
  label = 'COPERTA',
  compact = true,
}) => (
  <div className={`ygo-card-back ${compact ? 'compact' : ''} ${side === 'Red' ? 'back-red' : 'back-blue'}`}>
    <div className="ygo-card-back-inner">
      <div className="card-back-top-code">{side === 'Red' ? 'ATTACCO' : 'DIFESA'}</div>

      {/* Smooth Vector Telemetry Emblem */}
      <svg
        width="40"
        height="40"
        viewBox="0 0 36 36"
        shapeRendering="geometricPrecision"
        aria-hidden="true"
        className="card-back-svg"
      >
        <circle
          cx="18"
          cy="18"
          r="15"
          fill="none"
          stroke={side === 'Blue' ? '#3b82b6' : '#c94a4a'}
          strokeWidth="1.4"
          strokeDasharray="4 3"
          opacity="0.7"
        />
        {side === 'Blue' ? (
          <g>
            <path
              d="M18 7l9 3.2v6c0 5-3.6 8.5-9 10.8-5.4-2.3-9-5.8-9-10.8v-6L18 7z"
              fill="#152838"
              stroke="#7eb7e0"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M18 12.5v8M14 16.5h8" stroke="#6fd1aa" strokeWidth="2" strokeLinecap="round" />
          </g>
        ) : (
          <g>
            <circle cx="18" cy="18" r="8" fill="#2a1618" stroke="#e08b8b" strokeWidth="1.6" />
            <circle cx="18" cy="18" r="3" fill="#c94a4a" />
            <path d="M18 7v4M18 25v4M7 18h4M25 18h4" stroke="#e08b8b" strokeWidth="1.5" strokeLinecap="round" />
          </g>
        )}
      </svg>

      <span className="ygo-card-back-label">{label}</span>
      <div className="card-back-bottom-code">RISERVATO</div>
    </div>
  </div>
);
