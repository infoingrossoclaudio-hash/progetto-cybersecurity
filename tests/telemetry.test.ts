import { describe, expect, it } from 'vitest';
import { applica, azioniLegali, creaStato } from '../src/engine';
import { buildMatchTelemetry, createTelemetryAccumulator } from '../src/ui/telemetryExport';
import type { GameAction } from '../src/engine/types';

describe('Telemetria sperimentale JSON (paper export)', () => {
  it('calcola correttamente metriche di partita, aderenza AI Coach, HexStrike e copertura MITRE', () => {
    let state = creaStato({ seed: 2026, threatAgent: 'APT' });
    const actions: GameAction[] = [];
    const acc = createTelemetryAccumulator(1_000_000);

    // Simula 3 mosse legali iniziali
    for (let i = 0; i < 3; i++) {
      const side = state.fase === 'TURNO_BLUE' || state.fase === 'RISPOSTA_BLUE' ? 'Blue' : 'Red';
      const legali = azioniLegali(state, side);
      const act = legali[0];
      actions.push(act);
      acc.moveTimestampsMs.push(1_000_000 + (i + 1) * 4_000);
      state = applica(state, act);
    }

    acc.aiCoachQueries.push(
      { model: 'qwen2.5:3b', elapsedSec: 6.4, recommendedCardId: 'K1-09', source: 'llm' },
      { model: 'qwen2.5:3b', elapsedSec: 7.2, recommendedCardId: 'K2-01', source: 'llm' }
    );
    acc.aiCoachEvaluated = 2;
    acc.aiCoachFollowed = 1;
    acc.hexStrikeProbes.push(
      { cardId: 'K1-09', tool: 'nmap', blocked: false, elapsedSec: 6.2, source: 'ai_attacker' },
      { cardId: 'K3-01', tool: 'nmap-http', blocked: true, elapsedSec: 2.1, source: 'ai_attacker' }
    );
    acc.llmOpponentTurns.push({ side: 'Red', chosenCardId: 'K1-09', elapsedSec: 2.8, fallback: false });

    const out = buildMatchTelemetry({
      finalState: state,
      actions,
      config: {
        playMode: 'vs_ai',
        humanSide: 'Blue',
        aiDifficulty: 'normal',
        aiOpponentMode: 'llm_hexstrike',
        simplifiedMode: true,
      },
      acc,
      nowMs: 1_060_000,
    });

    expect(out.schemaVersion).toBe('1.0');
    expect(out.config.seed).toBe(2026);
    expect(out.config.aiOpponentMode).toBe('llm_hexstrike');
    expect(out.outcome.durationSec).toBe(60);
    expect(out.outcome.avgMoveIntervalSec).toBe(4);
    expect(out.aiCoach.queriesTotal).toBe(2);
    expect(out.aiCoach.avgLatencySec).toBe(6.8);
    expect(out.aiCoach.adherenceRate).toBe(0.5);
    expect(out.hexStrike.probesTotal).toBe(2);
    expect(out.hexStrike.probesBlockedByBlue).toBe(1);
    expect(out.hexStrike.blockRate).toBe(0.5);
    expect(out.hexStrike.toolsUsed).toEqual(['nmap', 'nmap-http']);
    expect(out.llmOpponent.turnsTotal).toBe(1);
    expect(out.llmOpponent.fallbackTurns).toBe(0);
    expect(out.actions.length).toBe(3);
  });
});
