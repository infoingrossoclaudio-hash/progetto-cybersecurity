import { describe, expect, it } from 'vitest';
import { THREAT_AGENTS, ThreatAgentId } from '../src/engine/types';
import { runBatch } from './sim';

/** Vittorie Red attese (IA contro IA) per livello, con tolleranza ±6 punti. */
const ATTESE: Record<ThreatAgentId, number> = {
  'Script kiddie': 30,
  'Criminalità organizzata': 43,
  APT: 56,
};

describe('BREACH v4 — bilanciamento (1500 partite per livello)', () => {
  it('i tre livelli formano una scala di difficoltà vicina ai valori attesi', async () => {
    const righe: string[] = [];
    const pct: number[] = [];
    for (const a of THREAT_AGENTS) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      const r = runBatch(a, 1500, 1);
      pct.push(r.redPct);
      righe.push(`${a.padEnd(26)} Red ${r.redPct.toFixed(1)}% (atteso ${ATTESE[a]}%) · round ${r.rounds.toFixed(2)} · fatturato ${r.fatt.toFixed(1)} · punti ${r.punti.toFixed(1)}`);
    }
    console.log('\n' + righe.join('\n'));
    THREAT_AGENTS.forEach((a, i) => {
      expect(Math.abs(pct[i] - ATTESE[a])).toBeLessThanOrEqual(6);
    });
    expect(pct[0]).toBeLessThan(pct[1]);
    expect(pct[1]).toBeLessThan(pct[2]);
  }, 120_000);
});
