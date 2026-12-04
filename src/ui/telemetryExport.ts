import { BLUE_CARDS, MITRE_BLUE, MITRE_RED, THREAT_AGENTS_CONFIG } from '../engine';
import type { GameAction, GameState, PlayerSide } from '../engine/types';
import type { AiDifficulty, AiOpponentMode, PlayMode } from './components/MainMenu';

export interface HexStrikeProbeEvent {
  cardId: string;
  tool: string;
  blocked: boolean;
  elapsedSec: number;
  source: 'ai_attacker' | 'red_advisor';
}

export interface AiCoachQueryEvent {
  model: string;
  elapsedSec: number;
  recommendedCardId: string | null;
  source: 'llm' | 'fallback';
}

export interface LlmOpponentTurnEvent {
  side: PlayerSide;
  chosenCardId: string | null;
  elapsedSec: number;
  fallback: boolean;
}

export interface MatchTelemetryAccumulator {
  startedAtMs: number;
  moveTimestampsMs: number[];
  aiCoachQueries: AiCoachQueryEvent[];
  aiCoachEvaluated: number;
  aiCoachFollowed: number;
  pendingLlmCardId: string | null;
  hexStrikeProbes: HexStrikeProbeEvent[];
  llmOpponentTurns: LlmOpponentTurnEvent[];
}

export function createTelemetryAccumulator(nowMs = Date.now()): MatchTelemetryAccumulator {
  return {
    startedAtMs: nowMs,
    moveTimestampsMs: [],
    aiCoachQueries: [],
    aiCoachEvaluated: 0,
    aiCoachFollowed: 0,
    pendingLlmCardId: null,
    hexStrikeProbes: [],
    llmOpponentTurns: [],
  };
}

export function actionCardId(action: GameAction, stateBefore: GameState): string | null {
  if (action.type === 'RED_USA_K1' || action.type === 'RED_COMPRA') return action.cardId;
  if (action.type === 'BLUE_GIOCA_CARTA') return stateBefore.blue.mano[action.handIndex] ?? null;
  if (action.type === 'BLUE_RISPOSTA' && action.handIndex !== null) return stateBefore.blue.mano[action.handIndex] ?? null;
  return null;
}

export interface MatchTelemetryExport {
  schemaVersion: '1.0';
  exportedAtUtc: string;
  config: {
    seed: number;
    playMode: PlayMode;
    humanSide: PlayerSide;
    aiDifficulty: AiDifficulty;
    aiOpponentMode: AiOpponentMode;
    threatAgent: GameState['threatAgent'];
    simplifiedMode: boolean;
  };
  outcome: {
    winner: PlayerSide | null;
    cause: string | null;
    totalRounds: number;
    finalFatturato: number;
    finalRedPoints: number;
    winPointsTarget: number;
    patientsRemaining: number;
    patientsExited: number;
    durationSec: number;
    totalActions: number;
    avgMoveIntervalSec: number | null;
  };
  aiCoach: {
    queriesTotal: number;
    llmQueries: number;
    fallbackQueries: number;
    model: string | null;
    avgLatencySec: number | null;
    recommendationsEvaluated: number;
    recommendationsFollowed: number;
    adherenceRate: number | null;
  };
  hexStrike: {
    probesTotal: number;
    probesAiAttacker: number;
    probesRedAdvisor: number;
    probesBlockedByBlue: number;
    blockRate: number | null;
    avgProbeLatencySec: number | null;
    toolsUsed: string[];
  };
  llmOpponent: {
    turnsTotal: number;
    fallbackTurns: number;
    avgDecisionSec: number | null;
  };
  mitreCoverage: {
    redTechniques: string[];
    blueMitigations: string[];
  };
  clinicProfile: {
    conditionIds: string[];
    discoveredByRedIds: string[];
  };
  closedLoopLab: {
    challengesCompleted: string[];
    challengesCount: number;
  };
  actions: GameAction[];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function buildMatchTelemetry(params: {
  finalState: GameState;
  actions: GameAction[];
  config: {
    playMode: PlayMode;
    humanSide: PlayerSide;
    aiDifficulty: AiDifficulty;
    aiOpponentMode?: AiOpponentMode;
    simplifiedMode: boolean;
  };
  acc: MatchTelemetryAccumulator;
  nowMs?: number;
}): MatchTelemetryExport {
  const { finalState, actions, config, acc } = params;
  const nowMs = params.nowMs ?? Date.now();
  const durationSec = Math.max(0, round2((nowMs - acc.startedAtMs) / 1000));

  let avgMoveIntervalSec: number | null = null;
  if (acc.moveTimestampsMs.length >= 2) {
    let sum = 0;
    for (let i = 1; i < acc.moveTimestampsMs.length; i++) {
      sum += Math.max(0, acc.moveTimestampsMs[i] - acc.moveTimestampsMs[i - 1]);
    }
    avgMoveIntervalSec = round2(sum / (acc.moveTimestampsMs.length - 1) / 1000);
  }

  const llmQueries = acc.aiCoachQueries.filter((q) => q.source === 'llm');
  const coachAvgLat = llmQueries.length
    ? round2(llmQueries.reduce((s, q) => s + q.elapsedSec, 0) / llmQueries.length)
    : null;
  const lastModel = llmQueries.length ? llmQueries[llmQueries.length - 1].model : null;

  const probes = acc.hexStrikeProbes;
  const blockedCount = probes.filter((p) => p.blocked).length;
  const probeAvgLat = probes.length ? round2(probes.reduce((s, p) => s + p.elapsedSec, 0) / probes.length) : null;
  const toolsUsed = Array.from(new Set(probes.map((p) => p.tool).filter(Boolean))).sort();

  const llmTurns = acc.llmOpponentTurns;
  const llmTurnAvg = llmTurns.length
    ? round2(llmTurns.reduce((s, t) => s + t.elapsedSec, 0) / llmTurns.length)
    : null;

  const redTech = new Set<string>();
  const blueMit = new Set<string>();
  for (const cid of finalState.red.catena) {
    for (const t of MITRE_RED[cid]?.tecniche ?? []) redTech.add(`${t.id} ${t.nome}`);
  }
  for (const a of actions) {
    if (a.type === 'RED_USA_K1' || a.type === 'RED_COMPRA') {
      for (const t of MITRE_RED[a.cardId]?.tecniche ?? []) redTech.add(`${t.id} ${t.nome}`);
    }
  }
  for (const slot of finalState.blue.slot) {
    if (!slot.id) continue;
    for (const m of MITRE_BLUE[slot.id]?.mitigazioni ?? []) blueMit.add(`${m.id} ${m.nome}`);
  }
  for (const cid of finalState.blue.scarti) {
    if (!BLUE_CARDS[cid]) continue;
    for (const m of MITRE_BLUE[cid]?.mitigazioni ?? []) blueMit.add(`${m.id} ${m.nome}`);
  }

  const agentCfg = THREAT_AGENTS_CONFIG[finalState.threatAgent];
  const patientsExited = finalState.pazienti.filter((p) => p.uscito).length;

  return {
    schemaVersion: '1.0',
    exportedAtUtc: new Date(nowMs).toISOString(),
    config: {
      seed: finalState.seed,
      playMode: config.playMode,
      humanSide: config.humanSide,
      aiDifficulty: config.aiDifficulty,
      aiOpponentMode: config.aiOpponentMode ?? 'heuristic',
      threatAgent: finalState.threatAgent,
      simplifiedMode: config.simplifiedMode,
    },
    outcome: {
      winner: finalState.vincitore,
      cause: finalState.causaVittoria,
      totalRounds: finalState.round,
      finalFatturato: finalState.fatturato,
      finalRedPoints: finalState.puntiCartelle,
      winPointsTarget: agentCfg.winPts,
      patientsRemaining: finalState.pazienti.length - patientsExited,
      patientsExited,
      durationSec,
      totalActions: actions.length,
      avgMoveIntervalSec,
    },
    aiCoach: {
      queriesTotal: acc.aiCoachQueries.length,
      llmQueries: llmQueries.length,
      fallbackQueries: acc.aiCoachQueries.length - llmQueries.length,
      model: lastModel,
      avgLatencySec: coachAvgLat,
      recommendationsEvaluated: acc.aiCoachEvaluated,
      recommendationsFollowed: acc.aiCoachFollowed,
      adherenceRate: acc.aiCoachEvaluated > 0 ? round2(acc.aiCoachFollowed / acc.aiCoachEvaluated) : null,
    },
    hexStrike: {
      probesTotal: probes.length,
      probesAiAttacker: probes.filter((p) => p.source === 'ai_attacker').length,
      probesRedAdvisor: probes.filter((p) => p.source === 'red_advisor').length,
      probesBlockedByBlue: blockedCount,
      blockRate: probes.length > 0 ? round2(blockedCount / probes.length) : null,
      avgProbeLatencySec: probeAvgLat,
      toolsUsed,
    },
    llmOpponent: {
      turnsTotal: llmTurns.length,
      fallbackTurns: llmTurns.filter((t) => t.fallback).length,
      avgDecisionSec: llmTurnAvg,
    },
    mitreCoverage: {
      redTechniques: Array.from(redTech).sort(),
      blueMitigations: Array.from(blueMit).sort(),
    },
    clinicProfile: {
      conditionIds: (finalState.condizioni ?? []).map((c) => c.id),
      discoveredByRedIds: (finalState.condizioni ?? []).filter((c) => c.scopertaDalRed).map((c) => c.id),
    },
    closedLoopLab: {
      challengesCompleted: [...(finalState.labChallengesCompleted ?? [])],
      challengesCount: (finalState.labChallengesCompleted ?? []).length,
    },
    actions,
  };
}

export function downloadMatchTelemetryJson(data: MatchTelemetryExport): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const day = data.exportedAtUtc.slice(0, 10);
  a.href = url;
  a.download = `breach-telemetry-seed-${data.config.seed}-${day}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
