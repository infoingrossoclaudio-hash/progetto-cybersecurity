import { BLUE_CARDS, RED_CARDS, THREAT_AGENTS_CONFIG, VULNS_BY_SIM_ID } from './data';
import {
  AREAS,
  AreaId,
  BlueCardDef,
  GameAction,
  GameState,
  PlayerSide,
  TraceId,
} from './types';

export function isVulnOpenAndKnownToRed(state: GameState, vulnSimId: string): boolean {
  const v = VULNS_BY_SIM_ID[vulnSimId];
  if (!v) return false;
  const area = v.area as AreaId;
  const s = state.superficie[area];
  return s.vulnId === vulnSimId && s.vistaDalRed && !s.chiusa;
}

export function hasAnyOpenRedVuln(state: GameState, severeOnly: boolean): boolean {
  for (const area of AREAS) {
    const s = state.superficie[area];
    if (!s.vistaDalRed || s.chiusa || s.vulnId === 'SAFE') continue;
    const def = VULNS_BY_SIM_ID[s.vulnId];
    if (!def) continue;
    if (!severeOnly || def.severity === 'Alta' || def.severity === 'Critica') {
      return true;
    }
  }
  return false;
}

export function getUnlockedSet(state: GameState): Set<string> {
  const unlocked = new Set<string>();
  for (const cid of state.red.catena) {
    const def = RED_CARDS[cid];
    if (def) {
      for (const u of def.unlocks) {
        unlocked.add(u);
      }
    }
  }
  return unlocked;
}

export function getRedCost(state: GameState, cardId: string): number {
  const c = RED_CARDS[cardId];
  let cost = c.cost;
  if (state.threatAgent === 'Script kiddie' && (c.active || cardId === 'K2-04')) {
    cost = 0;
  }
  if (state.threatAgent === 'Criminalità organizzata' && (cardId === 'K7-05' || cardId === 'K7-07')) {
    cost -= 1;
  }
  if (state.threatAgent === 'Hacktivista' && c.social) {
    cost -= 1;
  }
  return Math.max(0, cost);
}

export function isRedCardPlayable(state: GameState, cardId: string, unlocked?: Set<string>): boolean {
  const c = RED_CARDS[cardId];
  if (!c) return false;
  const unl = unlocked ?? getUnlockedSet(state);

  if (state.threatAgent === 'Script kiddie' && (cardId === 'K2-01' || cardId === 'K2-06' || cardId === 'K3-07')) {
    return false;
  }
  if (state.threatAgent === 'APT' && cardId === 'K7-03') {
    return false;
  }
  if (c.phase > 1 && !unl.has(cardId)) {
    return false;
  }
  for (const clue of c.requires_clues) {
    if (!state.red.indizi.includes(clue)) {
      return false;
    }
  }
  const reqVuln = c.requires_vuln;
  if (reqVuln === 'SEVERE') {
    if (!hasAnyOpenRedVuln(state, true)) return false;
  } else if (Array.isArray(reqVuln) && reqVuln.length > 0) {
    if (!reqVuln.some((vid) => isVulnOpenAndKnownToRed(state, vid))) {
      return false;
    }
  }
  if (c.xforce && !hasAnyOpenRedVuln(state, false)) {
    return false;
  }
  if (cardId === 'K7-07' && !state.pazienti.some((p) => p.violato)) {
    return false;
  }
  return true;
}

export function getTracesOfAttack(state: GameState, cardId: string): TraceId[] {
  const c = RED_CARDS[cardId];
  const traces = [...c.traces];
  if (state.threatAgent === 'Insider' && c.phase >= 3 && !traces.includes('AUTH')) {
    traces.push('AUTH');
  }
  return traces;
}

export function getAttackScore(state: GameState, cardId: string): { score: number; usesXForce: boolean } {
  const c = RED_CARDS[cardId];
  let score = c.score ?? 0;
  if (c.iot) {
    score = isVulnOpenAndKnownToRed(state, 'IOT-1') ? 4 : 2;
  }
  if (c.vish && isVulnOpenAndKnownToRed(state, 'PERS-2')) {
    score += 1;
  }
  if (state.threatAgent === 'Hacktivista' && c.social) {
    score += 1;
  }
  const usesXForce = Boolean(state.red.xforceAttivo && c.requires_vuln !== null);
  if (usesXForce) {
    score += 1;
  }
  return { score, usesXForce };
}

export interface DefensePrimaryOption {
  source: 'slot' | 'hand';
  cardId: string;
  slotUid?: string;
  handIndex?: number;
  cost: number;
  force: number;
}

export function computeSupportBonus(state: GameState, traces: TraceId[]): number {
  const tSet = new Set(traces);
  let count = 0;
  for (const s of state.blue.slot) {
    const def = BLUE_CARDS[s.id];
    if (def.support && def.checklist.some((t) => tSet.has(t))) {
      count += 1;
    }
  }
  return Math.min(2, count);
}

export function computeSinglePrimaryForce(
  state: GameState,
  card: BlueCardDef,
  traces: TraceId[],
  supportBonus: number
): number {
  if (card.score === null) return 0;
  const matchedDistinct = new Set(traces.filter((t) => card.checklist.includes(t)));
  if (matchedDistinct.size === 0) return 0;
  let force = card.score + Math.max(0, matchedDistinct.size - 1) + supportBonus;
  if (state.regoleEstese && state.umanoMalusQuestoRound > 0 && card.checklist.includes('UMANO')) {
    force -= state.umanoMalusQuestoRound;
  }
  return Math.max(0, force);
}

export function getDefenseOptions(
  state: GameState,
  attackCardId: string,
  attackTraces: TraceId[]
): DefensePrimaryOption[] {
  const attackPhase = RED_CARDS[attackCardId].phase;
  const tSet = new Set(attackTraces);
  const supportBonus = computeSupportBonus(state, attackTraces);
  const options: DefensePrimaryOption[] = [];

  for (const s of state.blue.slot) {
    const b = BLUE_CARDS[s.id];
    if (
      b.score !== null &&
      b.checklist.some((t) => tSet.has(t)) &&
      (b.min_phase === null || attackPhase >= b.min_phase)
    ) {
      options.push({
        source: 'slot',
        cardId: s.id,
        slotUid: s.uid,
        cost: 0,
        force: computeSinglePrimaryForce(state, b, attackTraces, supportBonus),
      });
    }
  }

  for (let i = 0; i < state.blue.mano.length; i++) {
    const id = state.blue.mano[i];
    const b = BLUE_CARDS[id];
    if (
      b.play === 'response' &&
      b.score !== null &&
      b.checklist.some((t) => tSet.has(t)) &&
      (b.min_phase === null || attackPhase >= b.min_phase)
    ) {
      options.push({
        source: 'hand',
        cardId: id,
        handIndex: i,
        cost: b.cost,
        force: computeSinglePrimaryForce(state, b, attackTraces, supportBonus),
      });
    }
  }

  return options;
}

export function getBlueCardCost(state: GameState, cardId: string): number {
  const b = BLUE_CARDS[cardId];
  if (cardId === 'BP-01' && state.blue.patchTuesdaySconto) {
    return 0;
  }
  return b.cost;
}

export function getRemovableChainIndicesForBR03(state: GameState): number[] {
  const hasSiem = state.blue.slot.some((s) => s.id === 'BD-01');
  const limit = 4 + (hasSiem ? 1 : 0);
  const indices: number[] = [];
  for (let i = 0; i < state.red.catena.length; i++) {
    const cid = state.red.catena[i];
    const rc = RED_CARDS[cid];
    if (rc.phase >= 3 && (rc.score ?? 0) <= limit && !(rc.tough && limit < 5)) {
      indices.push(i);
    }
  }
  return indices;
}

export function getRemovableChainIndicesForBR04(state: GameState): number[] {
  const indices: number[] = [];
  for (let i = 0; i < state.red.catena.length; i++) {
    const cid = state.red.catena[i];
    const rc = RED_CARDS[cid];
    if (rc.phase === 4 && rc.traces.includes('AUTH')) {
      indices.push(i);
    }
  }
  return indices;
}

export function isBlueCardPlayableInPlanning(state: GameState, cardId: string): boolean {
  const b = BLUE_CARDS[cardId];
  const cost = getBlueCardCost(state, cardId);
  if (cost > state.blue.budget) return false;
  if (b.play === 'response') return false;

  if (b.play === 'slot') {
    if (state.blue.slot.length >= 5) return false;
    if (state.blue.slot.some((s) => s.id === cardId)) return false;
    return true;
  }

  // instant cards
  if (b.closes.length > 0) {
    return AREAS.some((area) => {
      const s = state.superficie[area];
      return s.vistaDalBlue && !s.chiusa && b.closes.includes(s.vulnId);
    });
  }
  if (b.va > 0) {
    return AREAS.some((area) => !state.superficie[area].vistaDalBlue);
  }
  if (b.hibp) {
    const pers = state.superficie.PERSONE;
    return !pers.vistaDalBlue || (pers.vulnId === 'PERS-1' && !pers.chiusa);
  }
  if (b.ti) {
    return ([2, 3, 4, 5, 6, 7] as const).some((p) => state.red.mazziFase[p].length > 0);
  }
  if (b.irplan) {
    return !state.blue.irPlanAttivoQuestoRound;
  }
  if (b.hunt) {
    return getRemovableChainIndicesForBR03(state).length > 0;
  }
  if (b.rotate) {
    return state.red.indizi.includes('I-CRED') || getRemovableChainIndicesForBR04(state).length > 0;
  }
  if (b.restore) {
    return state.ransomwareAttivo && state.blue.slot.some((s) => s.id === 'BP-13');
  }
  if (b.notify) {
    return state.notifichePendenti.length > 0;
  }
  if (b.comms) {
    return state.pazienti.some((p) => !p.uscito);
  }
  return false;
}

export function activePlayerForPhase(state: GameState): PlayerSide | null {
  switch (state.fase) {
    case 'EVENTO_SCELTA_RED':
    case 'RICERCA_MIRATA_SCEGLI_MAZZO':
    case 'RICERCA_MIRATA_SCEGLI_CARTA':
    case 'RED_SCARTA':
    case 'OPERAZIONI_RED':
    case 'RED_SCEGLI_BERSAGLIO':
      return 'Red';
    case 'PIANIFICAZIONE_BLUE':
    case 'BLUE_ORDINA_MAZZO':
    case 'RISPOSTA_BLUE':
      return 'Blue';
    case 'FINE_PARTITA':
      return null;
  }
}

export function checkVictory(state: GameState): { winner: PlayerSide; cause: string } | null {
  const cfg = THREAT_AGENTS_CONFIG[state.threatAgent];
  if (state.fatturato <= 0) {
    return { winner: 'Red', cause: 'fatturato' };
  }
  if (cfg.winPts !== null && state.puntiCartelle >= cfg.winPts) {
    return { winner: 'Red', cause: 'cartelle' };
  }
  if (cfg.winLeave !== null && state.pazientiUsciti >= cfg.winLeave) {
    return { winner: 'Red', cause: 'pazienti' };
  }
  if (state.threatAgent === 'Criminalità organizzata' && state.ransomwareRiuscito && state.fatturato <= 10) {
    return { winner: 'Red', cause: 'ransomware' };
  }
  if (state.threatAgent === 'APT' && state.alterazioniRiuscite >= 2) {
    return { winner: 'Red', cause: 'alterazione' };
  }
  return null;
}

export function azioniLegali(state: GameState, player: PlayerSide): GameAction[] {
  const active = activePlayerForPhase(state);
  if (active !== player) return [];

  const actions: GameAction[] = [];

  switch (state.fase) {
    case 'EVENTO_SCELTA_RED': {
      for (const area of AREAS) {
        if (!state.superficie[area].vistaDalRed) {
          actions.push({ type: 'EVENTO_SCEGLI_AREA', area });
        }
      }
      return actions;
    }

    case 'RICERCA_MIRATA_SCEGLI_MAZZO': {
      for (const pile of [2, 3, 4, 5, 6, 7] as const) {
        if (state.red.mazziFase[pile].length > 0) {
          actions.push({ type: 'RED_SCEGLI_MAZZO', pile });
        }
      }
      return actions;
    }

    case 'RICERCA_MIRATA_SCEGLI_CARTA': {
      const cur = state.red.ricercaCorrente;
      if (!cur) return [];
      for (let i = 0; i < cur.revealed.length; i++) {
        actions.push({ type: 'RED_SCEGLI_CARTA_RICERCA', cardIndex: i });
      }
      return actions;
    }

    case 'RED_SCARTA': {
      for (let i = 0; i < state.red.mano.length; i++) {
        actions.push({ type: 'RED_SCARTA_CARTA', cardIndex: i });
      }
      return actions;
    }

    case 'BLUE_ORDINA_MAZZO': {
      const cur = state.blue.ordinaMazzoCorrente;
      if (!cur) return [];
      const n = cur.topCards.length;
      if (n === 1) return [{ type: 'BLUE_ORDINA_MAZZO_CONFERMA', order: [0] }];
      if (n === 2) {
        return [
          { type: 'BLUE_ORDINA_MAZZO_CONFERMA', order: [0, 1] },
          { type: 'BLUE_ORDINA_MAZZO_CONFERMA', order: [1, 0] },
        ];
      }
      const perms = [
        [0, 1, 2],
        [0, 2, 1],
        [1, 0, 2],
        [1, 2, 0],
        [2, 0, 1],
        [2, 1, 0],
      ];
      return perms.map((order) => ({ type: 'BLUE_ORDINA_MAZZO_CONFERMA', order }));
    }

    case 'PIANIFICAZIONE_BLUE': {
      for (let i = 0; i < state.blue.mano.length; i++) {
        const cid = state.blue.mano[i];
        if (!isBlueCardPlayableInPlanning(state, cid)) continue;
        const b = BLUE_CARDS[cid];
        if (b.play === 'slot' || b.hibp || b.irplan || b.rotate || b.restore || b.notify) {
          actions.push({ type: 'BLUE_GIOCA_CARTA', handIndex: i });
        } else if (b.closes.length > 0) {
          for (const area of AREAS) {
            const s = state.superficie[area];
            if (s.vistaDalBlue && !s.chiusa && b.closes.includes(s.vulnId)) {
              actions.push({ type: 'BLUE_GIOCA_CARTA', handIndex: i, targetArea: area });
            }
          }
        } else if (b.va > 0) {
          const unknown = AREAS.filter((a) => !state.superficie[a].vistaDalBlue);
          if (unknown.length <= b.va) {
            actions.push({ type: 'BLUE_GIOCA_CARTA', handIndex: i, targetAreas: unknown });
          } else {
            // Generate combinations of size b.va
            if (b.va === 2) {
              for (let x = 0; x < unknown.length; x++) {
                for (let y = x + 1; y < unknown.length; y++) {
                  actions.push({
                    type: 'BLUE_GIOCA_CARTA',
                    handIndex: i,
                    targetAreas: [unknown[x], unknown[y]],
                  });
                }
              }
            } else {
              for (let x = 0; x < unknown.length; x++) {
                for (let y = x + 1; y < unknown.length; y++) {
                  for (let z = y + 1; z < unknown.length; z++) {
                    actions.push({
                      type: 'BLUE_GIOCA_CARTA',
                      handIndex: i,
                      targetAreas: [unknown[x], unknown[y], unknown[z]],
                    });
                  }
                }
              }
            }
          }
        } else if (b.ti) {
          for (const pile of [2, 3, 4, 5, 6, 7] as const) {
            if (state.red.mazziFase[pile].length > 0) {
              actions.push({ type: 'BLUE_GIOCA_CARTA', handIndex: i, targetPile: pile });
            }
          }
        } else if (b.hunt) {
          for (const idx of getRemovableChainIndicesForBR03(state)) {
            actions.push({ type: 'BLUE_GIOCA_CARTA', handIndex: i, targetChainIndex: idx });
          }
        } else if (b.comms) {
          const live = state.pazienti.filter((p) => !p.uscito);
          if (live.length === 1) {
            actions.push({ type: 'BLUE_GIOCA_CARTA', handIndex: i, targetPatientIds: [live[0].id] });
          } else {
            for (let x = 0; x < live.length; x++) {
              for (let y = x + 1; y < live.length; y++) {
                actions.push({
                  type: 'BLUE_GIOCA_CARTA',
                  handIndex: i,
                  targetPatientIds: [live[x].id, live[y].id],
                });
              }
            }
          }
        }
      }
      actions.push({ type: 'BLUE_TERMINA_PIANIFICAZIONE' });
      return actions;
    }

    case 'OPERAZIONI_RED': {
      const unl = getUnlockedSet(state);
      const maxAtt = THREAT_AGENTS_CONFIG[state.threatAgent].maxAttacks;

      // K1 Toolkit
      for (const cid of Object.keys(RED_CARDS)) {
        const c = RED_CARDS[cid];
        if (c.phase !== 1) continue;
        if (state.red.strumentiUsatiQuestoRound.includes(cid)) continue;
        if (getRedCost(state, cid) > state.red.risorse) continue;
        if (!isRedCardPlayable(state, cid, unl)) continue;

        if (Array.isArray(c.peek) && c.peek.includes('RETE|IOT')) {
          actions.push({ type: 'RED_USA_K1', cardId: cid, targetAreas: ['RETE'] });
          actions.push({ type: 'RED_USA_K1', cardId: cid, targetAreas: ['IOT'] });
        } else if (Array.isArray(c.peek) && c.peek.includes('ANY')) {
          const unseen = AREAS.filter((a) => !state.superficie[a].vistaDalRed);
          if (unseen.length === 0) {
            actions.push({ type: 'RED_USA_K1', cardId: cid, targetAreas: [] });
          } else if (unseen.length <= 2) {
            actions.push({ type: 'RED_USA_K1', cardId: cid, targetAreas: unseen });
          } else {
            for (let x = 0; x < unseen.length; x++) {
              for (let y = x + 1; y < unseen.length; y++) {
                actions.push({ type: 'RED_USA_K1', cardId: cid, targetAreas: [unseen[x], unseen[y]] });
              }
            }
          }
        } else {
          actions.push({ type: 'RED_USA_K1', cardId: cid });
        }
      }

      // Hand cards (K2 and K3-K7)
      for (let i = 0; i < state.red.mano.length; i++) {
        const cid = state.red.mano[i];
        const c = RED_CARDS[cid];
        if (getRedCost(state, cid) > state.red.risorse) continue;
        if (!isRedCardPlayable(state, cid, unl)) continue;
        if (c.phase >= 3 && state.red.attacchiFattiQuestoRound >= maxAtt) continue;
        actions.push({ type: 'RED_GIOCA_CARTA', handIndex: i });
      }

      actions.push({ type: 'RED_TERMINA_OPERAZIONI' });
      return actions;
    }

    case 'RISPOSTA_BLUE': {
      const atk = state.attaccoInCorso;
      if (!atk) return [];
      const opts = getDefenseOptions(state, atk.cardId, atk.tracce);

      // Single primaries
      for (const o of opts) {
        if (o.cost <= state.blue.budget) {
          actions.push({
            type: 'BLUE_RISPONDI',
            primaries: [
              o.source === 'slot'
                ? { source: 'slot', slotUid: o.slotUid! }
                : { source: 'hand', handIndex: o.handIndex! },
            ],
          });
        }
      }

      // Two primaries via active IR plan or BR-01 from hand
      const canUseIrPlanActive = state.blue.irPlanAttivoQuestoRound;
      const br01Index = state.blue.mano.indexOf('BR-01');
      const canUseIrPlanFromHand = !canUseIrPlanActive && br01Index !== -1 && state.blue.budget >= 2;

      if ((canUseIrPlanActive || canUseIrPlanFromHand) && opts.length >= 2) {
        const irCost = canUseIrPlanFromHand ? 2 : 0;
        for (let i = 0; i < opts.length; i++) {
          for (let j = i + 1; j < opts.length; j++) {
            const a = opts[i];
            const b = opts[j];
            if (a.cardId === b.cardId && a.source === b.source && a.slotUid === b.slotUid) continue;
            if (a.cost + b.cost + irCost <= state.blue.budget) {
              actions.push({
                type: 'BLUE_RISPONDI',
                useIrPlanFromHand: canUseIrPlanFromHand,
                primaries: [
                  a.source === 'slot'
                    ? { source: 'slot', slotUid: a.slotUid! }
                    : { source: 'hand', handIndex: a.handIndex! },
                  b.source === 'slot'
                    ? { source: 'slot', slotUid: b.slotUid! }
                    : { source: 'hand', handIndex: b.handIndex! },
                ],
              });
            }
          }
        }
      }

      actions.push({ type: 'BLUE_PASSA_RISPOSTA' });
      return actions;
    }

    case 'RED_SCEGLI_BERSAGLIO': {
      const pend = state.bersaglioPendente;
      if (!pend) return [];
      const live = state.pazienti.filter((p) => !p.uscito);
      if (live.length === 0) {
        return [{ type: 'RED_SCEGLI_PAZIENTI', patientIds: [] }];
      }
      if (pend.count === 1 || live.length === 1) {
        return live.map((p) => ({ type: 'RED_SCEGLI_PAZIENTI', patientIds: [p.id] }));
      }
      // count === 2
      for (let i = 0; i < live.length; i++) {
        for (let j = i + 1; j < live.length; j++) {
          actions.push({ type: 'RED_SCEGLI_PAZIENTI', patientIds: [live[i].id, live[j].id] });
        }
      }
      return actions;
    }

    case 'FINE_PARTITA':
      return [];
  }
}
