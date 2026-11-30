import React from 'react';
import { creaStato } from '../../engine';
import type { AreaId, GameState } from '../../engine/types';
import { creaCtx } from '../kali/sim';
import { Schermo, SCHERMI_BLUE, SCHERMI_RED, SCHERMI_SOC } from '../kali/schermi';
import { AppWindow } from './AppScreens';

/**
 * Pagina di sviluppo (apri con ?galleria): mostra tutte le schermate simulate,
 * con le aree scoperte e alcune falle aperte, per controllarne la grafica.
 */
export const ScreenGallery: React.FC = () => {
  const prev: GameState = creaStato({ seed: 7, threatAgent: 'APT', modalita: 'black' });
  // Stato "dopo": tutte le aree scoperte con una falla tipica
  const next: GameState = JSON.parse(JSON.stringify(prev));
  const falle: Record<AreaId, string> = { WEB: 'WEB-2', RETE: 'RETE-1', PERSONE: 'PERS-1', FISICO: 'FIS-1', FORNITORI: 'FORN-1', IOT: 'IOT-2' };
  for (const a of Object.keys(falle) as AreaId[]) {
    prev.superficie[a].vistaDalRed = false;
    next.superficie[a].vistaDalRed = true;
    next.superficie[a].vulnId = falle[a];
  }
  const ctx = (k: string) => creaCtx(prev, next, k, { pazienti: ['Maria Lombardi', 'Antonio Russo', 'Giulia Conti'] });

  const voci: { id: string; s: Schermo }[] = [];
  for (const [id, g] of Object.entries(SCHERMI_RED)) {
    for (const f of ['run', 'ok', 'dati'] as const) {
      const s = g[f]?.(ctx(id));
      if (s) voci.push({ id: `${id} · Red ${f}`, s });
    }
  }
  for (const [id, g] of Object.entries(SCHERMI_SOC)) {
    const s = g(ctx(id));
    if (s) voci.push({ id: `${id} · SOC`, s });
  }
  for (const [id, g] of Object.entries(SCHERMI_BLUE)) {
    const s = g(ctx(id));
    if (s) voci.push({ id: `${id} · Blue`, s });
  }

  return (
    <div style={{ padding: 16, background: '#0b0e13', minHeight: '100vh' }}>
      <h1 style={{ color: '#e6edf3', fontFamily: 'monospace', fontSize: 16 }}>Galleria schermate ({voci.length})</h1>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, 330px)', gap: 14, alignItems: 'start' }}>
        {voci.map((v) => (
          <div key={v.id}>
            <div style={{ color: '#8b949e', fontFamily: 'monospace', fontSize: 11, marginBottom: 4 }}>{v.id}</div>
            <AppWindow schermo={v.s} note />
          </div>
        ))}
      </div>
    </div>
  );
};
