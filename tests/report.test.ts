import { describe, expect, it } from 'vitest';
import { scegliAzioneBlueNormale, scegliAzioneRedNormale } from '../src/ai';
import { activePlayerForPhase, applica, azioniLegali, creaStato, vista } from '../src/engine';
import type { GameAction } from '../src/engine/types';
import { costruisciDiario, creaReportPdf } from '../src/ui/report';

function partita(seed: number) {
  let s = creaStato({ seed, threatAgent: 'Criminalità organizzata' });
  const actions: GameAction[] = [];
  let g = 0;
  while (s.fase !== 'FINE_PARTITA' && g++ < 2000) {
    const actor = activePlayerForPhase(s)!;
    const legal = azioniLegali(s, actor);
    const a = actor === 'Red' ? scegliAzioneRedNormale(vista(s, actor), legal) : scegliAzioneBlueNormale(vista(s, actor), legal);
    actions.push(a);
    s = applica(s, a);
  }
  return { seed, threatAgent: 'Criminalità organizzata' as const, actions, finale: s };
}

describe('Report PDF', () => {
  it('ricostruisce la partita identica e genera un PDF', () => {
    const p = partita(7);
    const d = costruisciDiario(p);
    expect(d.finale.fatturato).toBe(p.finale.fatturato);
    expect(d.finale.vincitore).toBe(p.finale.vincitore);
    expect(d.righe.length).toBeGreaterThan(5);
    const pdf = creaReportPdf(p).output('arraybuffer');
    expect(pdf.byteLength).toBeGreaterThan(5000);
  });
});
