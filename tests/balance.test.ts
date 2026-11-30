import { describe, expect, it } from 'vitest';
import { scegliAzioneBlueNormale, scegliAzioneRedNormale } from '../src/ai';
import { activePlayerForPhase, applica, azioniLegali, creaStato, vista } from '../src/engine';
import { THREAT_AGENTS, ThreatAgentId } from '../src/engine/types';

const TARGETS: Record<ThreatAgentId, { targetPct: number; avgRounds: number }> = {
  'Script kiddie': { targetPct: 41, avgRounds: 8.8 },
  'Criminalità organizzata': { targetPct: 40, avgRounds: 8.7 },
  Hacktivista: { targetPct: 38, avgRounds: 8.8 },
  Insider: { targetPct: 29, avgRounds: 8.6 },
  APT: { targetPct: 42, avgRounds: 8.6 },
};

function runBatch(agent: ThreatAgentId, gamesCount: number, regoleEstese: boolean) {
  let redWins = 0;
  let totalRounds = 0;
  let totalFatt = 0;

  for (let i = 1; i <= gamesCount; i++) {
    let state = creaStato({
      seed: i,
      threatAgent: agent,
      modalita: 'black',
      regoleEstese,
    });
    let guard = 0;
    while (state.fase !== 'FINE_PARTITA' && guard < 1000) {
      const actor = activePlayerForPhase(state)!;
      const v = vista(state, actor);
      const legal = azioniLegali(state, actor);
      const act =
        actor === 'Red'
          ? scegliAzioneRedNormale(v, legal, state.rngState)
          : scegliAzioneBlueNormale(v, legal);
      state = applica(state, act);
      guard++;
    }
    if (state.vincitore === 'Red') redWins++;
    totalRounds += state.round;
    totalFatt += state.fatturato;
  }

  return {
    redPct: (redWins / gamesCount) * 100,
    avgRounds: totalRounds / gamesCount,
    avgFatt: totalFatt / gamesCount,
  };
}

describe('BREACH — Test di bilanciamento (2000 partite per Threat Agent)', () => {
  it('Mantiene le vittorie Red entro ±5 punti dai valori di riferimento di sim.py (§11)', () => {
    const N = 2000;
    const rows: string[] = [];

    const deltas: number[] = [];
    console.log('\n=== RISULTATI BILANCIAMENTO BREACH v3 (2000 partite / Threat Agent, IA Normale su vista) ===');
    for (const agent of THREAT_AGENTS) {
      const res = runBatch(agent, N, true);
      const ref = TARGETS[agent];
      const delta = res.redPct - ref.targetPct;
      deltas.push(delta);
      const line = `${agent.padEnd(26)} Red%: ${res.redPct.toFixed(1)}% (ref ${ref.targetPct}%, diff ${delta >= 0 ? '+' : ''}${delta.toFixed(1)}pp) | Round: ${res.avgRounds.toFixed(2)} | Fatt: ${res.avgFatt.toFixed(1)}`;
      console.log(line);
      rows.push(line);
    }

    for (const delta of deltas) {
      expect(Math.abs(delta)).toBeLessThanOrEqual(5.0);
    }
  });
});
