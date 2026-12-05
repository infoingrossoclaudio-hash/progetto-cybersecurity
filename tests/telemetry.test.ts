import { describe, expect, it } from 'vitest';
import { applica, azioniLegali, bonusDifesa, creaStato, forzaAttacco, vista } from '../src/engine';
import { pianificaPercorsi, suggerimentiHexStrike } from '../src/engine/planner';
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

  it('applica in closed-loop le 3 sfide reali del lab (idempotenti, bonus attacco WEB e difesa RETE/WEB)', () => {
    let state = creaStato({ seed: 42, threatAgent: 'APT', condizioni: [], indiziIniziali: false });
    const baseBudget = state.blue.budget;
    const baseRes = state.red.risorse;
    const baseWebAtk = forzaAttacco(state, 'K3-03').forza;
    const baseReteDef = bonusDifesa(state, 'RETE');

    // 1) Blue firewall verificato (+1 Budget, RETE vista, +1 difesa RETE/WEB)
    state = applica(state, { type: 'LAB_CHALLENGE_VERIFIED', side: 'Blue', challengeId: 'BLUE_FIREWALL_ACTIVE', detail: 'DROP 172.19.0.6' });
    expect(state.blue.budget).toBe(baseBudget + 1);
    expect(state.superficie.RETE.vistaDalBlue).toBe(true);
    expect(bonusDifesa(state, 'RETE')).toBe(baseReteDef + 1);
    expect(bonusDifesa(state, 'WEB')).toBe(1);

    // Idempotente: richiamarla non aggiunge budget una seconda volta
    state = applica(state, { type: 'LAB_CHALLENGE_VERIFIED', side: 'Blue', challengeId: 'BLUE_FIREWALL_ACTIVE' });
    expect(state.blue.budget).toBe(baseBudget + 1);

    // 2) Red recon verificata (+1 Risorsa, WEB vista)
    state = applica(state, { type: 'LAB_CHALLENGE_VERIFIED', side: 'Red', challengeId: 'RED_RECON_VERIFIED', detail: 'Apache/2.4.69' });
    expect(state.red.risorse).toBe(baseRes + 1);
    expect(state.superficie.WEB.vistaDalRed).toBe(true);

    // 3) Red SQLi DVWA completata (+2 Risorse, +1 Forza permanente sugli attacchi WEB)
    state = applica(state, { type: 'LAB_CHALLENGE_VERIFIED', side: 'Red', challengeId: 'RED_DVWA_SQLI', detail: 'Gordon Brown' });
    expect(state.red.risorse).toBe(baseRes + 3);
    expect(forzaAttacco(state, 'K3-03').forza).toBe(baseWebAtk + 1);

    const out = buildMatchTelemetry({
      finalState: state,
      actions: [],
      config: { playMode: 'vs_ai', humanSide: 'Red', aiDifficulty: 'normal', simplifiedMode: true },
      acc: createTelemetryAccumulator(),
    });
    expect(out.closedLoopLab.challengesCount).toBe(3);
    expect(out.closedLoopLab.challengesCompleted).toEqual([
      'BLUE_FIREWALL_ACTIVE',
      'RED_RECON_VERIFIED',
      'RED_DVWA_SQLI',
    ]);
  });

  it('pianificaPercorsi integra i tool reali di HexStrike AI nel ranking Kill Chain', () => {
    const st = creaStato({ seed: 7, threatAgent: 'Criminalità organizzata' });
    const vRed = vista(st, 'Red');
    const res = pianificaPercorsi(vRed, ['nmap', 'httpx', 'katana']);
    expect(res.principale).not.toBeNull();
    const haTag =
      Boolean(res.principale?.guidatoDaHexStrike?.length) ||
      Boolean(res.alternativo?.guidatoDaHexStrike?.length);
    expect(haTag).toBe(true);
  });

  it('suggerimentiHexStrike avanza di fase dopo la Ricognizione (non ripropone fase 1)', () => {
    const steps = [
      { tool: 'httpx', prob: 56 },
      { tool: 'katana', prob: 51 },
      { tool: 'nmap', prob: 48 },
    ];
    let st = creaStato({ seed: 42, threatAgent: 'Criminalità organizzata', condizioni: [], indiziIniziali: false });
    st = applica(st, { type: 'BLUE_TERMINA_TURNO' });

    // Round 1 prima della ricognizione: suggerisce fase 1 (K1)
    let vRed = vista(st, 'Red');
    let legali = azioniLegali(st, 'Red');
    let perc = pianificaPercorsi(vRed, ['httpx', 'katana', 'nmap']);
    let sugg = suggerimentiHexStrike(vRed, legali, steps, perc);
    expect(sugg.length).toBeGreaterThan(0);
    expect(sugg[0].fase).toBe(1);

    // Dopo K1 nello stesso turno: avanza già a fase 2 marcandola "prossimo turno" (1 fase/turno)
    st = applica(st, { type: 'RED_USA_K1', cardId: 'K1-02', targetAreas: ['WEB'] });
    vRed = vista(st, 'Red');
    legali = azioniLegali(st, 'Red');
    perc = pianificaPercorsi(vRed, ['httpx', 'katana', 'nmap']);
    sugg = suggerimentiHexStrike(vRed, legali, steps, perc);
    expect(sugg.length).toBeGreaterThan(0);
    expect(sugg.every((x) => x.fase >= 2)).toBe(true);
    expect(sugg[0].bloccataFaseTurno).toBe(true);

    // Round 2: fase 2 ora giocabile subito, mai fase 1
    st = applica(st, { type: 'RED_TERMINA_TURNO' });
    st = applica(st, { type: 'BLUE_TERMINA_TURNO' });
    vRed = vista(st, 'Red');
    legali = azioniLegali(st, 'Red');
    perc = pianificaPercorsi(vRed, ['httpx', 'katana', 'nmap']);
    sugg = suggerimentiHexStrike(vRed, legali, steps, perc);
    expect(sugg.length).toBeGreaterThan(0);
    expect(sugg[0].fase).toBe(2);
    expect(sugg[0].giocabileOra).toBe(true);
  });
});
