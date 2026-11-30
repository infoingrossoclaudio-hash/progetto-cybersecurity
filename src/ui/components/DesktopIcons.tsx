import React from 'react';
import type { Finestra } from './AppScreens';

/** Icone generiche delle app del desktop simulato (nessun marchio reale). */

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export type IconaApp = Finestra | 'terminale' | 'menu' | 'rete-stato' | 'volume' | 'max' | 'min' | 'chiudi';

export const DIcon: React.FC<{ name: IconaApp; size?: number }> = ({ name, size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    {name === 'terminale' && (
      <>
        <rect x="1.5" y="2.5" width="13" height="11" rx="1" {...P} />
        <path d="M4 6l2 2-2 2M8 10.5h4" {...P} />
      </>
    )}
    {name === 'browser' && (
      <>
        <circle cx="8" cy="8" r="6" {...P} />
        <path d="M2 8h12M8 2c2 2 2 10 0 12M8 2c-2 2-2 10 0 12" {...P} />
      </>
    )}
    {name === 'posta' && (
      <>
        <rect x="1.5" y="3.5" width="13" height="9" rx="1" {...P} />
        <path d="M2 4.5l6 4.5 6-4.5" {...P} />
      </>
    )}
    {name === 'rete' && (
      <>
        <circle cx="3.5" cy="12" r="1.6" {...P} />
        <circle cx="12.5" cy="12" r="1.6" {...P} />
        <circle cx="8" cy="3.5" r="1.6" {...P} />
        <path d="M7 5l-2.6 5.4M9 5l2.6 5.4M5.2 12h5.6" {...P} />
      </>
    )}
    {name === 'telefono' && (
      <>
        <rect x="4.5" y="1.5" width="7" height="13" rx="1.2" {...P} />
        <path d="M7 12.3h2" {...P} />
      </>
    )}
    {name === 'documenti' && (
      <>
        <path d="M4 1.5h5.5L12.5 4.5v10h-8.5z" {...P} />
        <path d="M9.5 1.5v3h3M6 8h4.5M6 10.5h4.5" {...P} />
      </>
    )}
    {name === 'edr' && <path d="M8 1.5l5.5 2v4.2c0 3.2-2.4 5.6-5.5 6.8-3.1-1.2-5.5-3.6-5.5-6.8V3.5z" {...P} />}
    {name === 'cctv' && (
      <>
        <rect x="1.5" y="4" width="9" height="6" rx="1" {...P} />
        <path d="M10.5 6l4-2v6l-4-2M4 10v3.5h4" {...P} />
      </>
    )}
    {name === 'riscatto' && (
      <>
        <rect x="3" y="7" width="10" height="7.5" rx="1" {...P} />
        <path d="M5.5 7V5a2.5 2.5 0 015 0v2" {...P} />
      </>
    )}
    {name === 'menu' && <path d="M2.5 4h11M2.5 8h11M2.5 12h11" {...P} />}
    {name === 'rete-stato' && <path d="M3 13v-2M6 13V9M9 13V6.5M12 13V4" {...P} />}
    {name === 'volume' && <path d="M2.5 6.5h2.5L8.5 3.5v9L5 9.5H2.5zM11 6a3 3 0 010 4M12.8 4.3a5.5 5.5 0 010 7.4" {...P} />}
    {name === 'max' && <path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" {...P} />}
    {name === 'min' && <path d="M3.5 12.5h9" {...P} />}
    {name === 'chiudi' && <path d="M4 4l8 8M12 4l-8 8" {...P} />}
  </svg>
);

export const NOME_FINESTRA: Record<Finestra | 'terminale', string> = {
  terminale: 'Terminale',
  browser: 'Browser',
  posta: 'Posta',
  rete: 'Analizzatore di rete',
  telefono: 'Softphone',
  documenti: 'Documenti',
  edr: 'Console EDR',
  cctv: 'Videosorveglianza',
  riscatto: 'AVVISO',
};
