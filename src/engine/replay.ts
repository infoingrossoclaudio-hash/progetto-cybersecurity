import { applica, creaStato } from './reducer';
import { GameAction, GameState, ThreatAgentId } from './types';

export interface ReplayData {
  version: 4;
  seed: number;
  threatAgent: ThreatAgentId;
  actions: GameAction[];
}

export function esportaReplay(state: GameState, actions: GameAction[]): ReplayData {
  return { version: 4, seed: state.seed, threatAgent: state.threatAgent, actions: structuredClone(actions) };
}

export function ricostruisciDaReplay(replay: ReplayData): GameState {
  let state = creaStato({ seed: replay.seed, threatAgent: replay.threatAgent });
  for (const act of replay.actions) state = applica(state, act);
  return state;
}
