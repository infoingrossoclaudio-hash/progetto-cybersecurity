import React from 'react';

interface CardArtworkProps {
  cardId: string;
  side: 'Red' | 'Blue';
  height?: number;
  tone?: 'red' | 'red-gold' | 'blue-prev' | 'blue-det' | 'blue-resp';
  showPlateCode?: boolean;
}

type Archetype =
  | 'dorks'
  | 'harvester'
  | 'osint'
  | 'radar'
  | 'breachdb'
  | 'webscan'
  | 'intel'
  | 'infiltrator'
  | 'vishing'
  | 'macrodoc'
  | 'phish'
  | 'usb'
  | 'exploit'
  | 'sqli'
  | 'creds'
  | 'unlocked_pc'
  | 'shell'
  | 'privesc'
  | 'c2'
  | 'botnet'
  | 'exfil'
  | 'tamper'
  | 'ransomware'
  | 'extortion'
  | 'patch'
  | 'mfa'
  | 'waf'
  | 'firewall'
  | 'mailfilter'
  | 'training'
  | 'callback'
  | 'usbblock'
  | 'vendor'
  | 'crypto'
  | 'backup'
  | 'siem'
  | 'edr'
  | 'dlp'
  | 'socialmon'
  | 'pentest'
  | 'honeypot'
  | 'irplan'
  | 'gdpr';

function getArchetype(cardId: string, side: 'Red' | 'Blue'): Archetype {
  if (side === 'Red') {
    if (cardId === 'K1-01') return 'dorks';
    if (cardId === 'K1-02') return 'harvester';
    if (cardId === 'K1-03') return 'osint';
    if (['K1-04', 'K1-09', 'K1-13'].includes(cardId)) return 'radar';
    if (['K1-05', 'K2-05'].includes(cardId)) return 'breachdb';
    if (['K1-06', 'K1-10', 'K1-11', 'K1-12'].includes(cardId)) return 'webscan';
    if (['K1-07', 'K1-08'].includes(cardId)) return 'intel';
    if (['K1-14', 'K3-06'].includes(cardId)) return 'infiltrator';
    if (['K1-15', 'K2-06', 'K3-05', 'K3-07', 'K5-08'].includes(cardId)) return 'vishing';
    if (['K2-01', 'K3-03', 'K4-01'].includes(cardId)) return 'macrodoc';
    if (['K2-02', 'K3-01', 'K3-02'].includes(cardId)) return 'phish';
    if (['K2-03', 'K3-04', 'K4-10'].includes(cardId)) return 'usb';
    if (['K2-04', 'K4-02', 'K4-03'].includes(cardId)) return 'exploit';
    if (cardId === 'K4-04') return 'sqli';
    if (['K4-05', 'K4-06', 'K4-07', 'K4-08', 'K5-06'].includes(cardId)) return 'creds';
    if (cardId === 'K4-09') return 'unlocked_pc';
    if (['K5-01', 'K5-02', 'K5-05'].includes(cardId)) return 'shell';
    if (['K5-03', 'K5-04'].includes(cardId)) return 'privesc';
    if (['K6-01', 'K6-02', 'K6-04', 'K6-05'].includes(cardId)) return 'c2';
    if (['K6-03', 'K7-06'].includes(cardId)) return 'botnet';
    if (['K5-07', 'K7-01', 'K7-02', 'K7-03'].includes(cardId)) return 'exfil';
    if (cardId === 'K7-04') return 'tamper';
    if (cardId === 'K7-05') return 'ransomware';
    if (['K7-07', 'K7-08', 'K7-09'].includes(cardId)) return 'extortion';
    return 'exploit';
  }

  if (['BP-01', 'BP-02'].includes(cardId)) return 'patch';
  if (['BP-03', 'BP-11', 'BR-04'].includes(cardId)) return 'mfa';
  if (cardId === 'BP-04') return 'waf';
  if (cardId === 'BP-05') return 'firewall';
  if (cardId === 'BP-06') return 'mailfilter';
  if (['BP-07', 'BP-14'].includes(cardId)) return 'training';
  if (['BP-08', 'BD-08'].includes(cardId)) return 'callback';
  if (['BP-09', 'BD-07'].includes(cardId)) return 'usbblock';
  if (cardId === 'BP-10') return 'vendor';
  if (cardId === 'BP-12') return 'crypto';
  if (['BP-13', 'BR-05'].includes(cardId)) return 'backup';
  if (['BD-01', 'BD-02', 'BD-03'].includes(cardId)) return 'siem';
  if (['BD-04', 'BR-02', 'BR-03'].includes(cardId)) return 'edr';
  if (cardId === 'BD-05') return 'dlp';
  if (['BD-06', 'BR-08', 'BR-09'].includes(cardId)) return 'socialmon';
  if (['BD-09', 'BD-10', 'BD-11', 'BD-12'].includes(cardId)) return 'pentest';
  if (cardId === 'BD-13') return 'honeypot';
  if (cardId === 'BR-01') return 'irplan';
  return 'gdpr';
}

const PLATE_PALETTES = {
  red: { bg: '#22262b', grid: '#31373f', hexBg: '#9e1920', hexRing: '#d9dadb', accent: '#ffffff', soft: '#f0f3f5', aux: '#f4c76b' },
  'red-gold': { bg: '#25231e', grid: '#38342b', hexBg: '#8c171d', hexRing: '#e0b050', accent: '#ffffff', soft: '#f5e7c4', aux: '#e0b050' },
  'blue-prev': { bg: '#1e262e', grid: '#2d3945', hexBg: '#1967a6', hexRing: '#d8e3ec', accent: '#ffffff', soft: '#ebf3fa', aux: '#82d4c2' },
  'blue-det': { bg: '#1d2828', grid: '#2b3b3b', hexBg: '#166b64', hexRing: '#cfe3e0', accent: '#ffffff', soft: '#e8f5f3', aux: '#8fd1ff' },
  'blue-resp': { bg: '#27241e', grid: '#3a352c', hexBg: '#996419', hexRing: '#e6dcc8', accent: '#ffffff', soft: '#faf3e6', aux: '#7cc2f5' },
} as const;

export const CardArtwork: React.FC<CardArtworkProps> = ({
  cardId,
  side,
  height = 68,
  tone,
}) => {
  const arch = getArchetype(cardId, side);
  const resolvedTone = tone ?? (side === 'Red' ? 'red' : 'blue-prev');
  const p = PLATE_PALETTES[resolvedTone];

  return (
    <div
      className="dossier-art-box"
      style={{
        height,
        backgroundColor: p.bg,
      }}
    >
      <svg
        viewBox="0 0 120 64"
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMid meet"
        shapeRendering="geometricPrecision"
        aria-hidden="true"
      >
        {/* Plague Inc. Brushed Tactical Backing + Hexagonal Trait Medallion */}
        <line x1="0" y1="32" x2="120" y2="32" stroke={p.grid} strokeWidth="1" />
        <line x1="60" y1="0" x2="60" y2="64" stroke={p.grid} strokeWidth="1" opacity="0.5" />
        {/* Outer Chamfered Hex Ring */}
        <polygon
          points="60,3 88,17.5 88,46.5 60,61 32,46.5 32,17.5"
          fill={p.hexBg}
          fillOpacity="0.22"
          stroke={p.hexRing}
          strokeOpacity="0.35"
          strokeWidth="1.2"
        />
        {/* Inner Plague Inc. Solid Medallion Disc */}
        <polygon
          points="60,7 84,19.5 84,44.5 60,57 36,44.5 36,19.5"
          fill={p.hexBg}
          stroke={p.hexRing}
          strokeWidth="1.8"
        />
        {/* Crisp Vector Icon Scaled Neatly Inside the Hex Medallion */}
        <g transform="translate(60 32) scale(0.62) translate(-60 -32)">

        {/* ==================== RED TEAM VECTOR ILLUSTRATIONS ==================== */}

        {arch === 'dorks' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="28" y="12" width="38" height="40" rx="4" fill="#182028" stroke={p.soft} strokeWidth="1.6" />
            <line x1="35" y1="22" x2="56" y2="22" stroke={p.soft} strokeWidth="2" opacity="0.6" />
            <line x1="35" y1="29" x2="60" y2="29" stroke={p.accent} strokeWidth="2" />
            <line x1="35" y1="36" x2="52" y2="36" stroke={p.soft} strokeWidth="2" opacity="0.5" />
            <circle cx="72" cy="30" r="12" fill={p.bg} stroke={p.accent} strokeWidth="2.2" />
            <circle cx="72" cy="30" r="7" fill={p.accent} fillOpacity="0.16" />
            <line x1="81" y1="39" x2="91" y2="49" stroke={p.aux} strokeWidth="3.2" />
          </g>
        )}

        {arch === 'harvester' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="22" y="16" width="24" height="32" rx="4" fill={p.accent} fillOpacity="0.14" stroke={p.soft} strokeWidth="1.8" />
            <line x1="27" y1="24" x2="41" y2="24" stroke={p.soft} strokeWidth="1.6" />
            <line x1="27" y1="32" x2="41" y2="32" stroke={p.soft} strokeWidth="1.6" />
            <line x1="27" y1="40" x2="41" y2="40" stroke={p.accent} strokeWidth="1.6" />
            <path d="M46 32h14M60 18v28M60 18h10M60 32h10M60 46h10" stroke={p.aux} strokeWidth="1.8" fill="none" />
            {[12, 26, 40].map((y) => (
              <g key={y}>
                <rect x="72" y={y} width="24" height="12" rx="2.5" fill="#182028" stroke={p.accent} strokeWidth="1.5" />
                <path d={`M73 ${y + 1.5}l11 5.5 11-5.5`} fill="none" stroke={p.soft} strokeWidth="1.3" />
              </g>
            ))}
          </g>
        )}

        {arch === 'osint' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="34" y="12" width="52" height="40" rx="5" fill="#182028" stroke={p.soft} strokeWidth="1.8" />
            <circle cx="49" cy="27" r="6" fill={p.accent} fillOpacity="0.22" stroke={p.accent} strokeWidth="1.8" />
            <path d="M40 43c0-5 4-8 9-8s9 3 9 8" fill="none" stroke={p.soft} strokeWidth="1.8" />
            <line x1="63" y1="23" x2="79" y2="23" stroke={p.soft} strokeWidth="2" />
            <line x1="63" y1="30" x2="75" y2="30" stroke={p.accent} strokeWidth="2" />
            <line x1="63" y1="37" x2="78" y2="37" stroke={p.aux} strokeWidth="2" />
          </g>
        )}

        {arch === 'radar' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <circle cx="60" cy="32" r="22" fill={p.accent} fillOpacity="0.08" stroke={p.accent} strokeWidth="1.8" />
            <circle cx="60" cy="32" r="14" fill="none" stroke={p.soft} strokeWidth="1.1" opacity="0.5" />
            <circle cx="60" cy="32" r="6" fill="none" stroke={p.soft} strokeWidth="1" opacity="0.4" />
            <line x1="60" y1="10" x2="60" y2="54" stroke={p.soft} strokeWidth="0.9" opacity="0.3" />
            <line x1="38" y1="32" x2="82" y2="32" stroke={p.soft} strokeWidth="0.9" opacity="0.3" />
            <path d="M60 32 L76 17 A22 22 0 0 1 82 32 Z" fill={p.accent} fillOpacity="0.28" />
            <line x1="60" y1="32" x2="76" y2="17" stroke={p.aux} strokeWidth="2" />
            <circle cx="71" cy="24" r="2.6" fill={p.accent} />
            <circle cx="49" cy="40" r="2.2" fill={p.aux} />
            <circle cx="60" cy="32" r="2.5" fill="#e6edf3" />
          </g>
        )}

        {arch === 'breachdb' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <ellipse cx="46" cy="18" rx="18" ry="6" fill={p.accent} fillOpacity="0.18" stroke={p.soft} strokeWidth="1.8" />
            <path d="M28 18v28c0 3.3 8 6 18 6s18-2.7 18-6V18" fill="#182028" fillOpacity="0.5" stroke={p.soft} strokeWidth="1.8" />
            <path d="M28 28c0 3.3 8 6 18 6s18-2.7 18-6M28 38c0 3.3 8 6 18 6s18-2.7 18-6" fill="none" stroke={p.soft} strokeWidth="1.3" opacity="0.6" />
            <rect x="66" y="24" width="24" height="22" rx="4" fill="#182028" stroke={p.accent} strokeWidth="1.8" />
            <path d="M72 24v-5a6 6 0 0 1 11-3" fill="none" stroke={p.aux} strokeWidth="2" />
            <circle cx="78" cy="35" r="2.5" fill={p.accent} />
          </g>
        )}

        {arch === 'webscan' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="26" y="12" width="68" height="40" rx="5" fill="#182028" stroke={p.soft} strokeWidth="1.7" />
            <line x1="26" y1="21" x2="94" y2="21" stroke={p.soft} strokeWidth="1.3" opacity="0.5" />
            <circle cx="33" cy="16.5" r="1.8" fill={p.accent} />
            <circle cx="39" cy="16.5" r="1.8" fill={p.aux} />
            <circle cx="45" cy="16.5" r="1.8" fill="#2ca67a" />
            <line x1="34" y1="30" x2="58" y2="30" stroke={p.soft} strokeWidth="2" opacity="0.7" />
            <line x1="34" y1="37" x2="52" y2="37" stroke={p.aux} strokeWidth="2" />
            <line x1="34" y1="44" x2="60" y2="44" stroke={p.accent} strokeWidth="2" />
            <circle cx="76" cy="36" r="9.5" fill={p.accent} fillOpacity="0.14" stroke={p.accent} strokeWidth="1.8" />
            <path d="M76 24v24M64 36h24" stroke={p.accent} strokeWidth="1.2" opacity="0.8" />
          </g>
        )}

        {arch === 'intel' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d="M60 32L34 18M60 32L86 18M60 32L34 46M60 32L86 46" stroke={p.soft} strokeWidth="1.5" opacity="0.6" />
            {[[34, 18], [86, 18], [34, 46], [86, 46]].map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r="6.5" fill="#182028" stroke={i === 3 ? p.aux : p.soft} strokeWidth="1.7" />
            ))}
            <circle cx="60" cy="32" r="11" fill={p.accent} fillOpacity="0.22" stroke={p.accent} strokeWidth="2" />
            <circle cx="60" cy="32" r="3.5" fill="#e6edf3" />
          </g>
        )}

        {arch === 'infiltrator' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="56" y="10" width="32" height="44" rx="3" fill="#182028" stroke={p.soft} strokeWidth="1.8" />
            <rect x="62" y="16" width="20" height="14" rx="2" fill={p.accent} fillOpacity="0.14" stroke={p.soft} strokeWidth="1.2" />
            <circle cx="81" cy="36" r="2" fill={p.aux} />
            <circle cx="40" cy="22" r="6" fill={p.accent} fillOpacity="0.22" stroke={p.accent} strokeWidth="1.9" />
            <path d="M29 48c0-8 5-13 11-13s11 5 11 13" fill={p.accent} fillOpacity="0.16" stroke={p.accent} strokeWidth="1.9" />
            <path d="M47 33h11M55 29l4 4-4 4" fill="none" stroke={p.aux} strokeWidth="1.8" />
          </g>
        )}

        {arch === 'vishing' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M32 18c0 16 12 28 28 28l5-6-8-5-4 4c-5-2-10-7-12-12l4-4-5-8-8 3z"
              fill={p.accent}
              fillOpacity="0.18"
              stroke={p.accent}
              strokeWidth="2"
            />
            {[64, 71, 78, 85, 92].map((x, i) => {
              const h = [10, 22, 30, 18, 12][i];
              return (
                <line
                  key={x}
                  x1={x}
                  y1={32 - h / 2}
                  x2={x}
                  y2={32 + h / 2}
                  stroke={i % 2 === 0 ? p.aux : p.soft}
                  strokeWidth="3"
                />
              );
            })}
          </g>
        )}

        {arch === 'macrodoc' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d="M36 10h26l12 12v32H36V10z" fill="#182028" stroke={p.soft} strokeWidth="1.8" />
            <path d="M62 10v12h12" fill="none" stroke={p.soft} strokeWidth="1.6" />
            <line x1="43" y1="26" x2="62" y2="26" stroke={p.soft} strokeWidth="1.8" opacity="0.6" />
            <line x1="43" y1="33" x2="66" y2="33" stroke={p.soft} strokeWidth="1.8" opacity="0.5" />
            <rect x="58" y="32" width="28" height="20" rx="4" fill={p.bg} stroke={p.accent} strokeWidth="1.9" />
            <path d="M66 39l-3 3 3 3M78 39l3 3-3 3M73 38l-2 8" fill="none" stroke={p.aux} strokeWidth="1.8" />
          </g>
        )}

        {arch === 'phish' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="30" y="22" width="60" height="32" rx="4" fill="#182028" stroke={p.soft} strokeWidth="1.8" />
            <path d="M31 24l29 17 29-17" fill="none" stroke={p.accent} strokeWidth="2" />
            <path d="M60 6v16a5 5 0 0 0 10 0v-2" fill="none" stroke={p.aux} strokeWidth="2.2" />
            <circle cx="60" cy="36" r="4" fill={p.accent} fillOpacity="0.3" stroke={p.accent} strokeWidth="1.6" />
          </g>
        )}

        {arch === 'usb' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="46" y="24" width="28" height="28" rx="4" fill={p.accent} fillOpacity="0.18" stroke={p.soft} strokeWidth="1.9" />
            <rect x="51" y="11" width="18" height="13" rx="2" fill="#182028" stroke={p.soft} strokeWidth="1.7" />
            <line x1="56" y1="15" x2="56" y2="19" stroke={p.soft} strokeWidth="2" />
            <line x1="64" y1="15" x2="64" y2="19" stroke={p.soft} strokeWidth="2" />
            <path d="M62 30l-6 9h5l-2 8 7-10h-5l1-7z" fill={p.aux} stroke="none" />
          </g>
        )}

        {arch === 'exploit' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="24" y="12" width="72" height="40" rx="5" fill="#182028" stroke={p.soft} strokeWidth="1.8" />
            <path d="M34 25l8 7-8 7" fill="none" stroke="#2ca67a" strokeWidth="2.4" />
            <line x1="46" y1="39" x2="60" y2="39" stroke={p.aux} strokeWidth="2.4" />
            <path d="M77 20l11 4v7c0 6-4 10-11 12-7-2-11-6-11-12v-7l11-4z" fill={p.accent} fillOpacity="0.2" stroke={p.accent} strokeWidth="1.8" />
            <path d="M79 22l-4 9 5 2-4 8" fill="none" stroke={p.aux} strokeWidth="1.8" />
          </g>
        )}

        {arch === 'sqli' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <ellipse cx="78" cy="18" rx="16" ry="5.5" fill={p.accent} fillOpacity="0.16" stroke={p.soft} strokeWidth="1.8" />
            <path d="M62 18v26c0 3 7 5.5 16 5.5s16-2.5 16-5.5V18" fill="#182028" fillOpacity="0.6" stroke={p.soft} strokeWidth="1.8" />
            <path d="M62 31c0 3 7 5.5 16 5.5s16-2.5 16-5.5" fill="none" stroke={p.soft} strokeWidth="1.3" opacity="0.6" />
            <rect x="22" y="25" width="24" height="14" rx="3" fill={p.accent} fillOpacity="0.22" stroke={p.accent} strokeWidth="1.8" />
            <path d="M46 32h18M58 27l6 5-6 5" fill="none" stroke={p.aux} strokeWidth="2.2" />
          </g>
        )}

        {arch === 'creds' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <circle cx="38" cy="32" r="10" fill={p.aux} fillOpacity="0.16" stroke={p.aux} strokeWidth="2.2" />
            <circle cx="38" cy="32" r="3.5" fill="none" stroke={p.aux} strokeWidth="1.8" />
            <path d="M48 32h22M60 32v7M67 32v9" fill="none" stroke={p.aux} strokeWidth="2.4" />
            <rect x="74" y="18" width="22" height="28" rx="4" fill="#182028" stroke={p.accent} strokeWidth="1.8" />
            <circle cx="85" cy="29" r="3" fill={p.accent} />
            <line x1="79" y1="38" x2="91" y2="38" stroke={p.soft} strokeWidth="2" />
          </g>
        )}

        {arch === 'unlocked_pc' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="30" y="11" width="60" height="36" rx="4" fill="#182028" stroke={p.soft} strokeWidth="1.8" />
            <line x1="48" y1="53" x2="72" y2="53" stroke={p.soft} strokeWidth="2.4" />
            <line x1="60" y1="47" x2="60" y2="53" stroke={p.soft} strokeWidth="2.4" />
            <rect x="38" y="19" width="16" height="16" rx="3" fill={p.accent} fillOpacity="0.2" stroke={p.accent} strokeWidth="1.5" />
            <path d="M46 22v10M41 27h10" stroke={p.soft} strokeWidth="2" />
            <line x1="60" y1="22" x2="82" y2="22" stroke="#2ca67a" strokeWidth="2" />
            <line x1="60" y1="29" x2="76" y2="29" stroke={p.soft} strokeWidth="2" opacity="0.6" />
            <line x1="60" y1="36" x2="80" y2="36" stroke={p.aux} strokeWidth="2" />
          </g>
        )}

        {arch === 'shell' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <polygon points="60,8 86,20 86,44 60,56 34,44 34,20" fill={p.accent} fillOpacity="0.14" stroke={p.accent} strokeWidth="1.9" />
            <rect x="44" y="22" width="32" height="20" rx="3" fill="#182028" stroke={p.soft} strokeWidth="1.6" />
            <path d="M50 28l5 4-5 4" fill="none" stroke={p.aux} strokeWidth="2" />
            <line x1="59" y1="36" x2="69" y2="36" stroke={p.accent} strokeWidth="2" />
          </g>
        )}

        {arch === 'privesc' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="26" y="38" width="18" height="14" rx="3" fill="#182028" stroke={p.soft} strokeWidth="1.6" />
            <rect x="51" y="26" width="18" height="14" rx="3" fill={p.accent} fillOpacity="0.18" stroke={p.aux} strokeWidth="1.7" />
            <rect x="76" y="12" width="20" height="16" rx="3" fill={p.accent} fillOpacity="0.28" stroke={p.accent} strokeWidth="2" />
            <path d="M80 23v-6l3 3 3-3 3 3 3-3v6H80z" fill={p.aux} />
            <path d="M44 41l7-6M69 29l7-6" stroke={p.aux} strokeWidth="2" />
          </g>
        )}

        {arch === 'c2' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d="M60 18L46 52h28L60 18z" fill={p.accent} fillOpacity="0.14" stroke={p.soft} strokeWidth="1.9" />
            <line x1="52" y1="38" x2="68" y2="38" stroke={p.soft} strokeWidth="1.4" />
            <circle cx="60" cy="15" r="3.2" fill={p.accent} />
            <path d="M46 14a16 16 0 0 0 0 22M38 10a24 24 0 0 0 0 30" fill="none" stroke={p.aux} strokeWidth="1.8" />
            <path d="M74 14a16 16 0 0 1 0 22M82 10a24 24 0 0 1 0 30" fill="none" stroke={p.aux} strokeWidth="1.8" />
          </g>
        )}

        {arch === 'botnet' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            {[16, 32, 48].map((y) => (
              <g key={y}>
                <circle cx="32" cy={y} r="5.5" fill={p.accent} fillOpacity="0.2" stroke={p.accent} strokeWidth="1.7" />
                <line x1="38" y1={y} x2="68" y2="32" stroke={p.aux} strokeWidth="1.6" strokeDasharray="3 2" />
              </g>
            ))}
            <rect x="70" y="15" width="24" height="34" rx="4" fill="#182028" stroke={p.soft} strokeWidth="1.8" />
            <path d="M84 21l-7 11h6l-2 11 8-13h-6l1-9z" fill={p.aux} />
          </g>
        )}

        {arch === 'exfil' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="24" y="14" width="28" height="36" rx="4" fill="#162533" stroke="#4a94c9" strokeWidth="1.8" />
            <line x1="31" y1="24" x2="45" y2="24" stroke="#87bee5" strokeWidth="2" />
            <line x1="31" y1="32" x2="45" y2="32" stroke="#87bee5" strokeWidth="2" />
            <line x1="31" y1="40" x2="45" y2="40" stroke="#87bee5" strokeWidth="2" />
            <path d="M54 32h18M66 26l6 6-6 6" fill="none" stroke={p.aux} strokeWidth="2.4" />
            <rect x="76" y="16" width="22" height="32" rx="4" fill={p.accent} fillOpacity="0.18" stroke={p.accent} strokeWidth="1.9" />
            <line x1="81" y1="25" x2="93" y2="25" stroke={p.soft} strokeWidth="1.8" />
            <line x1="81" y1="32" x2="91" y2="32" stroke={p.soft} strokeWidth="1.8" />
          </g>
        )}

        {arch === 'tamper' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="22" y="12" width="76" height="40" rx="5" fill="#182028" stroke={p.soft} strokeWidth="1.8" />
            <path d="M28 34h14l6-14 7 22 6-8h8" fill="none" stroke="#2ca67a" strokeWidth="2.2" />
            <path d="M69 34l6-11 6 15 5-9 6 5" fill="none" stroke={p.accent} strokeWidth="2.4" strokeDasharray="3 2" />
          </g>
        )}

        {arch === 'ransomware' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="36" y="27" width="48" height="27" rx="5" fill={p.accent} fillOpacity="0.2" stroke={p.accent} strokeWidth="2" />
            <path d="M46 27v-7a14 14 0 0 1 28 0v7" fill="none" stroke={p.aux} strokeWidth="2.8" />
            <circle cx="60" cy="39" r="4.5" fill={p.aux} />
            <line x1="60" y1="43" x2="60" y2="48" stroke={p.aux} strokeWidth="2.5" />
          </g>
        )}

        {arch === 'extortion' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d="M34 30l32-13v30L34 34v-4z" fill={p.accent} fillOpacity="0.22" stroke={p.accent} strokeWidth="2" />
            <rect x="26" y="28" width="8" height="8" rx="2" fill={p.aux} />
            <path d="M74 22l12-6M76 32h14M74 42l12 6" stroke={p.aux} strokeWidth="2.2" />
          </g>
        )}

        {/* ==================== BLUE TEAM VECTOR ILLUSTRATIONS ==================== */}

        {arch === 'patch' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="34" y="12" width="52" height="40" rx="7" fill={p.accent} fillOpacity="0.14" stroke={p.accent} strokeWidth="1.9" />
            <path d="M60 21v22M49 32h22" stroke={p.soft} strokeWidth="4.5" />
            <circle cx="42" cy="20" r="1.8" fill={p.aux} />
            <circle cx="78" cy="20" r="1.8" fill={p.aux} />
            <circle cx="42" cy="44" r="1.8" fill={p.aux} />
            <circle cx="78" cy="44" r="1.8" fill={p.aux} />
          </g>
        )}

        {arch === 'mfa' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d="M38 28v-6a11 11 0 0 1 22 0v6" fill="none" stroke={p.soft} strokeWidth="2.4" />
            <rect x="31" y="28" width="36" height="24" rx="4" fill={p.accent} fillOpacity="0.18" stroke={p.accent} strokeWidth="1.9" />
            <circle cx="49" cy="39" r="3" fill={p.aux} />
            <rect x="74" y="16" width="20" height="32" rx="4" fill="#182028" stroke={p.aux} strokeWidth="1.8" />
            <rect x="78" y="21" width="12" height="9" rx="1.5" fill={p.aux} fillOpacity="0.22" />
            <circle cx="84" cy="39" r="3.5" fill={p.accent} />
          </g>
        )}

        {arch === 'waf' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M60 9l24 8v14c0 12-9 20-24 25-15-5-24-13-24-25V17l24-8z"
              fill={p.accent}
              fillOpacity="0.18"
              stroke={p.accent}
              strokeWidth="2.1"
            />
            <path d="M49 32l7 7 15-15" fill="none" stroke="#2ca67a" strokeWidth="3.2" />
            <path d="M18 22h11M16 32h12M18 42h11" stroke="#cf5959" strokeWidth="2" opacity="0.8" />
          </g>
        )}

        {arch === 'firewall' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="26" y="14" width="68" height="36" rx="4" fill={p.accent} fillOpacity="0.14" stroke={p.accent} strokeWidth="1.9" />
            <path
              d="M26 26h68M26 38h68M48 14v12M72 14v12M38 26v12M60 26v12M82 26v12M48 38v12M72 38v12"
              stroke={p.soft}
              strokeWidth="1.5"
              opacity="0.7"
            />
            <circle cx="60" cy="32" r="6" fill="#2ca67a" fillOpacity="0.3" stroke="#6fd1aa" strokeWidth="1.8" />
          </g>
        )}

        {arch === 'mailfilter' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="24" y="19" width="44" height="26" rx="4" fill="#182028" stroke={p.soft} strokeWidth="1.8" />
            <path d="M25 21l21 13 21-13" fill="none" stroke={p.accent} strokeWidth="1.8" />
            <circle cx="82" cy="32" r="14" fill="#2ca67a" fillOpacity="0.18" stroke="#2ca67a" strokeWidth="2" />
            <path d="M76 32l4 4 8-9" fill="none" stroke="#6fd1aa" strokeWidth="2.6" />
          </g>
        )}

        {arch === 'training' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="24" y="11" width="72" height="38" rx="5" fill="#14211c" stroke={p.soft} strokeWidth="1.8" />
            <line x1="33" y1="22" x2="58" y2="22" stroke={p.soft} strokeWidth="2" />
            <line x1="33" y1="30" x2="52" y2="30" stroke={p.aux} strokeWidth="2" />
            <line x1="33" y1="38" x2="56" y2="38" stroke="#2ca67a" strokeWidth="2" />
            <circle cx="77" cy="30" r="10" fill={p.accent} fillOpacity="0.22" stroke={p.accent} strokeWidth="1.8" />
            <path d="M73 30l3 3 6-6" fill="none" stroke="#6fd1aa" strokeWidth="2.2" />
          </g>
        )}

        {arch === 'callback' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="26" y="16" width="32" height="32" rx="6" fill={p.accent} fillOpacity="0.16" stroke={p.accent} strokeWidth="1.8" />
            <path d="M35 26c0 9 7 15 15 15" fill="none" stroke={p.soft} strokeWidth="2.4" />
            <circle cx="78" cy="32" r="14" fill="#2ca67a" fillOpacity="0.18" stroke="#2ca67a" strokeWidth="2" />
            <path d="M72 32l4 4 8-9" fill="none" stroke="#6fd1aa" strokeWidth="2.6" />
          </g>
        )}

        {arch === 'usbblock' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="34" y="16" width="52" height="32" rx="5" fill="#182028" stroke={p.soft} strokeWidth="1.8" />
            <rect x="46" y="25" width="28" height="14" rx="2" fill={p.bg} stroke={p.accent} strokeWidth="1.5" />
            <circle cx="60" cy="32" r="17" fill="none" stroke="#cf5959" strokeWidth="2.4" />
            <line x1="48" y1="44" x2="72" y2="20" stroke="#cf5959" strokeWidth="2.4" />
          </g>
        )}

        {arch === 'vendor' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="26" y="12" width="34" height="40" rx="4" fill="#182028" stroke={p.soft} strokeWidth="1.7" />
            <path d="M33 23l3 3 5-5M33 33l3 3 5-5M33 43l3 3 5-5" fill="none" stroke="#2ca67a" strokeWidth="2" />
            <line x1="45" y1="24" x2="54" y2="24" stroke={p.soft} strokeWidth="1.8" />
            <line x1="45" y1="34" x2="54" y2="34" stroke={p.soft} strokeWidth="1.8" />
            <circle cx="80" cy="32" r="13" fill={p.accent} fillOpacity="0.18" stroke={p.accent} strokeWidth="1.9" />
            <path d="M74 32h12M80 26v12" stroke={p.soft} strokeWidth="2" />
          </g>
        )}

        {arch === 'crypto' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <ellipse cx="44" cy="18" rx="16" ry="5.5" fill={p.accent} fillOpacity="0.18" stroke={p.soft} strokeWidth="1.8" />
            <path d="M28 18v26c0 3 7 5.5 16 5.5s16-2.5 16-5.5V18" fill="#182028" fillOpacity="0.5" stroke={p.soft} strokeWidth="1.8" />
            <rect x="66" y="16" width="28" height="32" rx="4" fill="#182028" stroke="#2ca67a" strokeWidth="1.8" />
            <line x1="72" y1="24" x2="88" y2="24" stroke="#6fd1aa" strokeWidth="2" />
            <line x1="72" y1="31" x2="83" y2="31" stroke={p.accent} strokeWidth="2" />
            <line x1="72" y1="38" x2="87" y2="38" stroke="#6fd1aa" strokeWidth="2" />
          </g>
        )}

        {arch === 'backup' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="32" y="10" width="56" height="44" rx="6" fill="#182028" stroke={p.soft} strokeWidth="1.9" />
            <circle cx="60" cy="32" r="13" fill={p.accent} fillOpacity="0.15" stroke={p.accent} strokeWidth="2" />
            <circle cx="60" cy="32" r="4" fill={p.aux} />
            <path d="M60 19v6M60 39v6M47 32h6M67 32h6" stroke={p.soft} strokeWidth="2" />
          </g>
        )}

        {arch === 'siem' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M20 32s15-17 40-17 40 17 40 17-15 17-40 17-40-17-40-17z"
              fill={p.accent}
              fillOpacity="0.14"
              stroke={p.accent}
              strokeWidth="2"
            />
            <circle cx="60" cy="32" r="9.5" fill="#182028" stroke={p.soft} strokeWidth="2" />
            <circle cx="60" cy="32" r="4" fill={p.accent} />
          </g>
        )}

        {arch === 'edr' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="24" y="12" width="72" height="36" rx="5" fill="#182028" stroke={p.soft} strokeWidth="1.8" />
            <path d="M30 32h12l6-12 7 20 6-8h8l5-7 5 7h11" fill="none" stroke={p.accent} strokeWidth="2.4" />
            <line x1="48" y1="54" x2="72" y2="54" stroke={p.soft} strokeWidth="2.2" />
          </g>
        )}

        {arch === 'dlp' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d="M28 16h20l6 6h38v28H28V16z" fill={p.accent} fillOpacity="0.14" stroke={p.soft} strokeWidth="1.8" />
            <path d="M46 29v12M40 35h12" stroke={p.soft} strokeWidth="2.5" />
            <line x1="64" y1="27" x2="64" y2="43" stroke={p.accent} strokeWidth="2" />
            <line x1="72" y1="27" x2="72" y2="43" stroke={p.accent} strokeWidth="2" />
            <line x1="80" y1="27" x2="80" y2="43" stroke={p.accent} strokeWidth="2" />
          </g>
        )}

        {arch === 'socialmon' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <circle cx="44" cy="32" r="15" fill={p.accent} fillOpacity="0.14" stroke={p.accent} strokeWidth="1.9" />
            <path d="M44 32l10-10" stroke={p.soft} strokeWidth="2" />
            <rect x="66" y="16" width="28" height="32" rx="4" fill="#182028" stroke={p.soft} strokeWidth="1.7" />
            <line x1="72" y1="25" x2="88" y2="25" stroke={p.soft} strokeWidth="2" />
            <line x1="72" y1="32" x2="84" y2="32" stroke={p.soft} strokeWidth="1.8" opacity="0.6" />
            <rect x="72" y="38" width="16" height="5" rx="2" fill="#2ca67a" />
          </g>
        )}

        {arch === 'pentest' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="28" y="11" width="36" height="42" rx="4" fill="#182028" stroke={p.soft} strokeWidth="1.7" />
            <line x1="35" y1="22" x2="56" y2="22" stroke={p.soft} strokeWidth="2" />
            <line x1="35" y1="30" x2="52" y2="30" stroke="#2ca67a" strokeWidth="2" />
            <line x1="35" y1="38" x2="55" y2="38" stroke="#cf5959" strokeWidth="2" />
            <circle cx="74" cy="34" r="12" fill={p.bg} stroke={p.accent} strokeWidth="2.2" />
            <line x1="83" y1="43" x2="92" y2="52" stroke={p.accent} strokeWidth="3" />
          </g>
        )}

        {arch === 'honeypot' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <polygon points="60,9 82,21 82,43 60,55 38,43 38,21" fill="#c9933b" fillOpacity="0.18" stroke="#e3b868" strokeWidth="2" />
            <polygon points="60,18 73,25 73,39 60,46 47,39 47,25" fill="#182028" stroke={p.accent} strokeWidth="1.6" />
            <circle cx="60" cy="32" r="4.5" fill="#e3b868" />
          </g>
        )}

        {arch === 'irplan' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d="M46 13l15 5v10c0 9-6 14-15 18-9-4-15-9-15-18V18l15-5z" fill="#4a94c9" fillOpacity="0.2" stroke="#87bee5" strokeWidth="1.9" />
            <path d="M74 13l15 5v10c0 9-6 14-15 18-9-4-15-9-15-18V18l15-5z" fill="#2ca67a" fillOpacity="0.2" stroke="#6fd1aa" strokeWidth="1.9" />
            <path d="M56 30h8M60 26v8" stroke="#e3b868" strokeWidth="2.4" />
          </g>
        )}

        {arch === 'gdpr' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="26" y="13" width="34" height="38" rx="4" fill="#182028" stroke={p.soft} strokeWidth="1.7" />
            <line x1="33" y1="23" x2="52" y2="23" stroke={p.accent} strokeWidth="2" />
            <line x1="33" y1="31" x2="50" y2="31" stroke={p.soft} strokeWidth="1.8" opacity="0.6" />
            <circle cx="48" cy="41" r="4.5" fill="#2ca67a" fillOpacity="0.3" stroke="#6fd1aa" strokeWidth="1.5" />
            <rect x="67" y="18" width="22" height="11" rx="2.5" fill={p.accent} fillOpacity="0.22" stroke={p.soft} strokeWidth="1.8" />
            <line x1="78" y1="29" x2="78" y2="46" stroke={p.soft} strokeWidth="2.8" />
            <line x1="65" y1="48" x2="91" y2="48" stroke={p.accent} strokeWidth="2.8" />
          </g>
        )}
        </g>
      </svg>
    </div>
  );
};
