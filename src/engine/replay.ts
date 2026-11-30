import { applica, creaStato } from './reducer';
import { GameAction, GameMode, GameState, ThreatAgentId } from './types';

export interface ReplayData {
  version: 1;
  seed: number;
  threatAgent: ThreatAgentId;
  modalita: GameMode;
  startingK4?: string;
  regoleEstese: boolean;
  actions: GameAction[];
}

export function esportaReplay(state: GameState, actions: GameAction[]): ReplayData {
  return {
    version: 1,
    seed: state.seed,
    threatAgent: state.threatAgent,
    modalita: state.modalita,
    regoleEstese: state.regoleEstese,
    actions: structuredClone(actions),
  };
}

export function ricostruisciDaReplay(replay: ReplayData): GameState {
  let state = creaStato({
    seed: replay.seed,
    threatAgent: replay.threatAgent,
    modalita: replay.modalita,
    startingK4: replay.startingK4,
    regoleEstese: replay.regoleEstese,
  });
  for (const act of replay.actions) {
    state = applica(state, act);
  }
  return state;
}
