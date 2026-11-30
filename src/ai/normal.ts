import { BLUE_CARDS, DECK_COPIES, RED_CARDS, RED_CARDS_LIST, VULNS_BY_SIM_ID } from '../engine/data';
import { choice } from '../engine/rng';
import {
  AREAS,
  AreaId,
  GameAction,
  GameVista,
  TraceId,
} from '../engine/types';

const RED_COPY_COUNTS: Record<string, number> = (() => {
  const counts: Record<string, number> = {};
  for (const c of RED_CARDS_LIST) {
    if (c.phase > 1) counts[c.id] = 1;
  }
  for (const id of DECK_COPIES.red_extra_copies) {
    if (RED_CARDS[id].phase > 1) counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
})();

function getVistaUnlocked(v: GameVista): Set<string> {
  const unl = new Set<string>();
  for (const cid of v.red.catena) {
    const def = RED_CARDS[cid];
    if (def) {
      for (const u of def.unlocks) unl.add(u);
    }
  }
  return unl;
}

function isVulnOpenKnownToRedVista(v: GameVista, vulnSimId: string): boolean {
  const def = VULNS_BY_SIM_ID[vulnSimId];
  if (!def) return false;
  const s = v.superficie[def.area as AreaId];
  return s.vulnId === vulnSimId && !s.chiusa;
}

function hasAnyOpenRedVulnVista(v: GameVista, severeOnly: boolean): boolean {
  for (const area of AREAS) {
    const s = v.superficie[area];
    if (!s.vulnId || s.chiusa || s.vulnId === 'SAFE') continue;
    const def = VULNS_BY_SIM_ID[s.vulnId];
    if (!def) continue;
    if (!severeOnly || def.severity === 'Alta' || def.severity === 'Critica') {
      return true;
    }
  }
  return false;
}

function isPlayableFromVista(v: GameVista, cardId: string, unl: Set<string>): boolean {
  const c = RED_CARDS[cardId];
  if (!c) return false;
  if (v.threatAgent === 'Script kiddie' && (cardId === 'K2-01' || cardId === 'K2-06' || cardId === 'K3-07')) {
    return false;
  }
  if (v.threatAgent === 'APT' && cardId === 'K7-03') {
    return false;
  }
  if (c.phase > 1 && !unl.has(cardId)) return false;
  for (const cl of c.requires_clues) {
    if (!v.red.indizi.includes(cl)) return false;
  }
  if (c.requires_vuln === 'SEVERE') {
    if (!hasAnyOpenRedVulnVista(v, true)) return false;
  } else if (Array.isArray(c.requires_vuln) && c.requires_vuln.length > 0) {
    if (!c.requires_vuln.some((vid) => isVulnOpenKnownToRedVista(v, vid))) return false;
  }
  if (c.xforce && !hasAnyOpenRedVulnVista(v, false)) return false;
  if (cardId === 'K7-07' && !v.pazienti.some((p) => p.violato)) return false;
  return true;
}

function tracesOfVista(v: GameVista, cardId: string): TraceId[] {
  const t = [...RED_CARDS[cardId].traces];
  if (v.threatAgent === 'Insider' && RED_CARDS[cardId].phase >= 3 && !t.includes('AUTH')) {
    t.push('AUTH');
  }
  return t;
}

function attackScoreVista(v: GameVista, cardId: string): number {
  const c = RED_CARDS[cardId];
  let score = c.score ?? 0;
  if (c.iot) {
    score = isVulnOpenKnownToRedVista(v, 'IOT-1') ? 4 : 2;
  }
  if (c.vish && isVulnOpenKnownToRedVista(v, 'PERS-2')) {
    score += 1;
  }
  if (v.threatAgent === 'Hacktivista' && c.social) {
    score += 1;
  }
  return score;
}

function estBlockVista(v: GameVista, cardId: string): boolean {
  const T = new Set(tracesOfVista(v, cardId));
  const P = attackScoreVista(v, cardId);
  let sup = 0;
  for (const s of v.blue.slot) {
    if (!s.rivelata || !s.id) continue;
    const b = BLUE_CARDS[s.id];
    if (b.support && b.checklist.some((t) => T.has(t))) {
      sup += 1;
    }
  }
  sup = Math.min(2, sup);

  for (const s of v.blue.slot) {
    if (!s.rivelata || !s.id) continue;
    const b = BLUE_CARDS[s.id];
    if (b.score !== null && b.checklist.some((t) => T.has(t))) {
      const matched = new Set(b.checklist.filter((t) => T.has(t)));
      const force = b.score + Math.max(0, matched.size - 1) + sup;
      if (force >= P) return true;
    }
  }
  return false;
}

function redValueVista(v: GameVista, cardId: string, unl: Set<string>): number {
  const c = RED_CARDS[cardId];
  if (c.phase === 1) {
    const gain = c.gains.filter((g) => !v.red.indizi.includes(g)).length;
    let newPeek = 0;
    const wafRevealed = v.blue.slot.some((s) => s.rivelata && s.id === 'BP-04');
    if (c.peek === 'dorks') {
      newPeek = v.superficie.WEB.vulnId === null ? 0.25 : 0;
    } else if (Array.isArray(c.peek)) {
      for (const a of c.peek) {
        if (a === 'ANY') {
          newPeek += AREAS.some((ar) => v.superficie[ar].vulnId === null) ? 1 : 0;
        } else if (a === 'RETE|IOT') {
          newPeek +=
            v.superficie.RETE.vulnId === null || v.superficie.IOT.vulnId === null ? 1 : 0;
        } else {
          newPeek += v.superficie[a as AreaId]?.vulnId === null ? 1 : 0;
        }
      }
    }
    if (c.webtool && wafRevealed) {
      newPeek = 0;
    }
    if (c.xforce) {
      return !v.red.xforceAttivo ? 3 : 0;
    }
    if (gain + Math.floor(newPeek) === 0) return 0;
    return 2 + gain + Math.floor(newPeek) - (c.active ? 0.5 : 0);
  }

  if (c.phase === 2) {
    const newUnl = c.unlocks.filter((u) => !unl.has(u));
    const newGains = c.gains.filter((g) => !v.red.indizi.includes(g));
    if (newUnl.length === 0 && newGains.length === 0) return 0;
    return 6;
  }

  if (estBlockVista(v, cardId)) {
    return 0.5;
  }
  return 10 + c.phase * 2 + (c.score ?? 0) * 0.3;
}

function countKnownSeenCopies(v: GameVista, cardId: string): number {
  let count = 0;
  for (const id of v.red.mano ?? []) if (id === cardId) count++;
  for (const id of v.red.catena) if (id === cardId) count++;
  for (const id of v.red.scarti) if (id === cardId) count++;
  return count;
}

export function scegliAzioneRedNormale(
  v: GameVista,
  legal: GameAction[],
  rngState = 1
): GameAction {
  if (legal.length === 0) {
    throw new Error('Nessuna azione legale per Red AI');
  }
  if (legal.length === 1) return legal[0];

  if (v.fase === 'EVENTO_SCELTA_RED') {
    const [picked] = choice(rngState, legal);
    return picked;
  }

  if (v.fase === 'RICERCA_MIRATA_SCEGLI_MAZZO') {
    const unl = getVistaUnlocked(v);
    const handSet = new Set(v.red.mano ?? []);
    const availablePiles = new Set(
      legal
        .filter((a): a is Extract<GameAction, { type: 'RED_SCEGLI_MAZZO' }> => a.type === 'RED_SCEGLI_MAZZO')
        .map((a) => a.pile)
    );

    let want: 2 | 3 | 4 | 5 | 6 | 7 | null = null;
    for (const ph of [7, 6, 5, 4, 3, 2] as const) {
      if (!availablePiles.has(ph)) continue;
      const hasUsefulUnlocked = RED_CARDS_LIST.some((c) => {
        if (c.phase !== ph) return false;
        if (!unl.has(c.id) || handSet.has(c.id)) return false;
        const maxCopies = RED_COPY_COUNTS[c.id] ?? 1;
        return countKnownSeenCopies(v, c.id) < maxCopies;
      });
      if (hasUsefulUnlocked) {
        want = ph;
        break;
      }
    }
    if (want === null) {
      if (availablePiles.has(2)) want = 2;
      else if (availablePiles.has(3)) want = 3;
      else want = Array.from(availablePiles)[0];
    }
    return legal.find((a) => a.type === 'RED_SCEGLI_MAZZO' && a.pile === want) ?? legal[0];
  }

  if (v.fase === 'RICERCA_MIRATA_SCEGLI_CARTA' && v.red.ricercaCorrente) {
    const unl = getVistaUnlocked(v);
    const revealed = v.red.ricercaCorrente.revealed;
    let bestIdx = 0;
    let bestKey: [number, number] = [-1, -1];
    for (let i = 0; i < revealed.length; i++) {
      const cid = revealed[i];
      const ok = isPlayableFromVista(v, cid, unl) || unl.has(cid) ? 1 : 0;
      const sc = RED_CARDS[cid].score ?? 0;
      if (ok > bestKey[0] || (ok === bestKey[0] && sc >= bestKey[1])) {
        bestKey = [ok, sc];
        bestIdx = i;
      }
    }
    return legal.find((a) => a.type === 'RED_SCEGLI_CARTA_RICERCA' && a.cardIndex === bestIdx) ?? legal[0];
  }

  if (v.fase === 'RED_SCARTA') {
    const unl = getVistaUnlocked(v);
    const hand = v.red.mano ?? [];
    let worstIdx = 0;
    let worstKey: [number, number] = [99, 99];
    for (let i = 0; i < hand.length; i++) {
      const cid = hand[i];
      const pl = isPlayableFromVista(v, cid, unl) ? 1 : 0;
      const ph = RED_CARDS[cid].phase;
      if (pl < worstKey[0] || (pl === worstKey[0] && ph < worstKey[1])) {
        worstKey = [pl, ph];
        worstIdx = i;
      }
    }
    return legal.find((a) => a.type === 'RED_SCARTA_CARTA' && a.cardIndex === worstIdx) ?? legal[0];
  }

  if (v.fase === 'OPERAZIONI_RED') {
    const unl = getVistaUnlocked(v);
    let bestScore = 0;
    let bestTie = '';
    let tiedActions: GameAction[] = [];

    for (const action of legal) {
      let val = 0;
      let tieId = '';
      if (action.type === 'RED_USA_K1') {
        val = redValueVista(v, action.cardId, unl);
        if (action.cardId === 'K1-04' && action.targetAreas?.[0]) {
          const target = action.targetAreas[0];
          const prefer = v.superficie.RETE.vulnId === null ? 'RETE' : 'IOT';
          if (target !== prefer) val -= 0.1;
        }
        tieId = action.cardId;
      } else if (action.type === 'RED_GIOCA_CARTA') {
        const cid = (v.red.mano ?? [])[action.handIndex];
        val = redValueVista(v, cid, unl);
        tieId = cid;
      } else {
        continue;
      }

      if (val <= 0) continue;
      if (val > bestScore || (val === bestScore && tieId > bestTie)) {
        bestScore = val;
        bestTie = tieId;
        tiedActions = [action];
      } else if (val === bestScore && tieId === bestTie) {
        tiedActions.push(action);
      }
    }

    if (tiedActions.length > 0) {
      if (tiedActions.length === 1) return tiedActions[0];
      const [picked] = choice(rngState, tiedActions);
      return picked;
    }
    return legal.find((a) => a.type === 'RED_TERMINA_OPERAZIONI') ?? legal[0];
  }

  if (v.fase === 'RED_SCEGLI_BERSAGLIO' && v.bersaglioPendente) {
    const live = [...v.pazienti.filter((p) => !p.uscito)];
    if (v.threatAgent === 'Hacktivista') {
      live.sort((a, b) => (a.trust !== b.trust ? a.trust - b.trust : b.value - a.value));
    } else {
      live.sort((a, b) => {
        if (a.violato !== b.violato) return a.violato ? 1 : -1;
        return b.value - a.value;
      });
    }
    const desiredIds = live.slice(0, v.bersaglioPendente.count).map((p) => p.id);
    const exact = legal.find(
      (a) =>
        a.type === 'RED_SCEGLI_PAZIENTI' &&
        a.patientIds.length === desiredIds.length &&
        desiredIds.every((id) => a.patientIds.includes(id))
    );
    return exact ?? legal[0];
  }

  return legal[0];
}

const BLUE_SLOT_PRIO: Record<string, number> = {
  'BD-01': 9,
  'BP-03': 8,
  'BP-05': 7,
  'BD-05': 7,
  'BP-04': 6,
  'BD-04': 6,
  'BD-02': 5,
  'BP-06': 5,
  'BP-08': 4,
  'BP-09': 4,
  'BP-11': 5,
  'BP-07': 4,
  'BD-06': 3,
  'BP-14': 3,
  'BD-03': 4,
  'BP-10': 3,
  'BP-13': 3,
  'BP-12': 3,
  'BD-07': 2,
  'BD-08': 2,
};

function slotDeployScore(v: GameVista, cardId: string): number {
  const b = BLUE_CARDS[cardId];
  let s = BLUE_SLOT_PRIO[cardId] ?? 1;
  for (const t of b.checklist) {
    s += (v.tracceViste[t] ?? 0) * 1.5;
  }
  if (b.backup && v.ransomwareAttivo) {
    s += 10;
  }
  if (b.closes.length > 0) {
    const seesMatching = AREAS.some((a) => {
      const surf = v.superficie[a];
      return surf.vulnId !== null && b.closes.includes(surf.vulnId);
    });
    if (seesMatching) s += 3;
  }
  return s;
}

function computePrimaryForceVista(
  v: GameVista,
  cardId: string,
  traces: TraceId[],
  supportBonus: number
): number {
  const b = BLUE_CARDS[cardId];
  if (b.score === null) return 0;
  const matched = new Set(traces.filter((t) => b.checklist.includes(t)));
  if (matched.size === 0) return 0;
  let force = b.score + Math.max(0, matched.size - 1) + supportBonus;
  if (v.regoleEstese && v.umanoMalusQuestoRound > 0 && b.checklist.includes('UMANO')) {
    force -= v.umanoMalusQuestoRound;
  }
  return Math.max(0, force);
}

export function scegliAzioneBlueNormale(v: GameVista, legal: GameAction[]): GameAction {
  if (legal.length === 0) {
    throw new Error('Nessuna azione legale per Blue AI');
  }
  if (legal.length === 1) return legal[0];

  if (v.fase === 'BLUE_ORDINA_MAZZO' && v.blue.ordinaMazzoCorrente) {
    const cards = v.blue.ordinaMazzoCorrente.topCards;
    // Put highest-phase cards at index 0 (bottom) and lowest at end (top)
    const idxs = cards.map((_, i) => i);
    idxs.sort((a, b) => RED_CARDS[cards[b]].phase - RED_CARDS[cards[a]].phase);
    return legal.find(
      (a) =>
        a.type === 'BLUE_ORDINA_MAZZO_CONFERMA' &&
        a.order.every((val, pos) => val === idxs[pos])
    ) ?? legal[0];
  }

  if (v.fase === 'PIANIFICAZIONE_BLUE') {
    const hand = v.blue.mano ?? [];
    const playActions = legal.filter(
      (a): a is Extract<GameAction, { type: 'BLUE_GIOCA_CARTA' }> => a.type === 'BLUE_GIOCA_CARTA'
    );

    // 1) Useful instants (matching sim.py order, skipping BD-09/BR-01 unless helpful)
    for (let i = 0; i < hand.length; i++) {
      const cid = hand[i];
      const b = BLUE_CARDS[cid];
      if (b.play !== 'instant') continue;
      if (b.ti || b.irplan) continue; // sim.py keeps BR-01 for RISPOSTA_BLUE and doesn't auto-burn BD-09
      if (b.rotate && !v.red.indizi.includes('I-CRED')) continue;

      const matching = playActions.filter((a) => a.handIndex === i);
      if (matching.length === 0) continue;

      if (b.va > 0) {
        // Prioritize areas with red cubes
        let bestAct = matching[0];
        let bestCubes = -1;
        for (const a of matching) {
          const cubes = (a.targetAreas ?? []).filter((ar) => v.superficie[ar].cubettoRosso).length;
          if (cubes > bestCubes) {
            bestCubes = cubes;
            bestAct = a;
          }
        }
        return bestAct;
      }

      if (b.hunt) {
        let bestAct = matching[0];
        let bestPhase = -1;
        for (const a of matching) {
          const idx = a.targetChainIndex ?? 0;
          const ph = RED_CARDS[v.red.catena[idx]]?.phase ?? 0;
          if (ph > bestPhase) {
            bestPhase = ph;
            bestAct = a;
          }
        }
        return bestAct;
      }

      if (b.comms) {
        const low = v.pazienti
          .filter((p) => !p.uscito && p.trust <= 1)
          .sort((a, bPat) => bPat.value - a.value);
        if (low.length === 0) continue;
        const targetIds = low.slice(0, 2).map((p) => p.id);
        const found = matching.find((a) =>
          targetIds.every((id) => (a.targetPatientIds ?? []).includes(id))
        );
        return found ?? matching[0];
      }

      return matching[0];
    }

    // 2) Deploy slot cards respecting response reserve
    let reserve = 0;
    const responseCosts = hand
      .filter((id) => BLUE_CARDS[id].play === 'response')
      .map((id) => BLUE_CARDS[id].cost);
    if (responseCosts.length > 0) {
      reserve = Math.min(3, Math.min(...responseCosts));
    }

    const slotActions = playActions
      .filter((a) => BLUE_CARDS[hand[a.handIndex]].play === 'slot')
      .map((a) => {
        const cid = hand[a.handIndex];
        return { action: a, cid, cost: BLUE_CARDS[cid].cost, sc: slotDeployScore(v, cid) };
      })
      .sort((a, b) => b.sc - a.sc);

    for (const cand of slotActions) {
      if (cand.cost <= v.blue.budget - reserve || (cand.cost <= v.blue.budget && reserve > 0 && cand.sc > 12)) {
        return cand.action;
      }
    }

    return legal.find((a) => a.type === 'BLUE_TERMINA_PIANIFICAZIONE') ?? legal[0];
  }

  if (v.fase === 'RISPOSTA_BLUE' && v.attaccoInCorso) {
    const atk = v.attaccoInCorso;
    const tSet = new Set(atk.tracce);
    let sup = 0;
    for (const s of v.blue.slot) {
      if (!s.id) continue;
      const b = BLUE_CARDS[s.id];
      if (b.support && b.checklist.some((t) => tSet.has(t))) sup += 1;
    }
    sup = Math.min(2, sup);

    const hand = v.blue.mano ?? [];

    const evalAction = (a: Extract<GameAction, { type: 'BLUE_RISPONDI' }>) => {
      let force = 0;
      let cost = a.useIrPlanFromHand ? 2 : 0;
      for (const p of a.primaries) {
        if (p.source === 'slot') {
          const sl = v.blue.slot.find((s) => s.uid === p.slotUid);
          if (sl?.id) {
            force += computePrimaryForceVista(v, sl.id, atk.tracce, sup);
          }
        } else {
          const cid = hand[p.handIndex];
          cost += BLUE_CARDS[cid].cost;
          force += computePrimaryForceVista(v, cid, atk.tracce, sup);
        }
      }
      return { action: a, force, cost, count: a.primaries.length };
    };

    const respondActions = legal
      .filter((a): a is Extract<GameAction, { type: 'BLUE_RISPONDI' }> => a.type === 'BLUE_RISPONDI')
      .map(evalAction)
      .filter((x) => x.force >= atk.punteggio);

    const singles = respondActions.filter((x) => x.count === 1);
    if (singles.length > 0) {
      singles.sort((a, b) => (a.cost !== b.cost ? a.cost - b.cost : a.force - b.force));
      return singles[0].action;
    }

    const doubles = respondActions.filter((x) => x.count === 2);
    if (doubles.length > 0) {
      doubles.sort((a, b) => (a.cost !== b.cost ? a.cost - b.cost : b.force - a.force));
      return doubles[0].action;
    }

    return legal.find((a) => a.type === 'BLUE_PASSA_RISPOSTA') ?? legal[0];
  }

  return legal[0];
}
