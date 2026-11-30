import { AREA_VULN_POOLS, BLUE_CARDS, RED_CARDS, RED_CARDS_LIST } from '../engine/data';
import { applica } from '../engine/reducer';
import { choice, nextInt, shuffle } from '../engine/rng';
import { activePlayerForPhase, azioniLegali } from '../engine/rules';
import { AREAS, GameAction, GameState, GameVista, PlayerSide } from '../engine/types';
import { vista } from '../engine/vista';
import { scegliAzioneBlueNormale, scegliAzioneRedNormale } from './normal';

/**
 * Reconstructs a plausible determinized GameState purely from the AI player's GameVista
 * without accessing any hidden opponent information from the real state.
 */
function determinizeFromVista(v: GameVista, rngStart: number): GameState {
  let rng = rngStart;
  const side = v.viewer;

  const superficie = {} as GameState['superficie'];
  for (const area of AREAS) {
    const va = v.superficie[area];
    let vulnId = va.vulnId;
    if (!vulnId) {
      [vulnId, rng] = choice(rng, AREA_VULN_POOLS[area]);
    }
    superficie[area] = {
      area,
      vulnId,
      chiusa: va.chiusa,
      vistaDalRed: side === 'Red' ? va.vulnId !== null : va.cubettoRosso,
      vistaDalBlue: side === 'Blue' ? va.vulnId !== null : false,
      cubettoRosso: va.cubettoRosso,
    };
  }

  // Reconstruct Red piles & hand
  const usedRed = new Set<string>([
    ...(v.red.mano ?? []),
    ...v.red.catena,
    ...v.red.scarti,
  ]);
  const poolByPhase: Record<2 | 3 | 4 | 5 | 6 | 7, string[]> = {
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
    7: [],
  };
  for (const c of RED_CARDS_LIST) {
    if (c.phase >= 2 && !usedRed.has(c.id)) {
      poolByPhase[c.phase as 2 | 3 | 4 | 5 | 6 | 7].push(c.id);
    }
  }
  const mazziFase = { 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] } as GameState['red']['mazziFase'];
  for (const ph of [2, 3, 4, 5, 6, 7] as const) {
    let shuf: string[];
    [shuf, rng] = shuffle(rng, poolByPhase[ph]);
    mazziFase[ph] = shuf.slice(0, v.red.mazziCount[ph]);
  }

  let redHand: string[];
  if (v.red.mano) {
    redHand = [...v.red.mano];
  } else {
    const allUnknownRed = [...mazziFase[2], ...mazziFase[3], ...mazziFase[4], ...mazziFase[5]];
    let shuf: string[];
    [shuf, rng] = shuffle(rng, allUnknownRed);
    redHand = shuf.slice(0, v.red.manoCount);
  }

  // Reconstruct Blue slots & hand
  const usedBlue = new Set<string>([
    ...(v.blue.mano ?? []),
    ...v.blue.scarti,
    ...v.blue.slot.map((s) => s.id).filter((id): id is string => id !== null),
  ]);
  const remainingBlue = Object.keys(BLUE_CARDS).filter((id) => !usedBlue.has(id));
  let shufBlue: string[];
  [shufBlue, rng] = shuffle(rng, remainingBlue);

  const slots = v.blue.slot.map((s) => {
    if (s.id) {
      return { uid: s.uid, id: s.id, durata: s.durata ?? 99, rivelata: s.rivelata };
    }
    const candidate = shufBlue.find((id) => BLUE_CARDS[id].play === 'slot') ?? 'BP-05';
    shufBlue = shufBlue.filter((x) => x !== candidate);
    return { uid: s.uid, id: candidate, durata: 4, rivelata: false };
  });

  const blueHand = v.blue.mano ? [...v.blue.mano] : shufBlue.slice(0, v.blue.manoCount);
  const blueDeck = shufBlue.slice(v.blue.mano ? 0 : v.blue.manoCount);

  return {
    seed: rng,
    rngState: rng,
    round: v.round,
    fase: v.fase,
    threatAgent: v.threatAgent,
    modalita: v.modalita,
    regoleEstese: v.regoleEstese,
    superficie,
    red: {
      risorse: v.red.risorse,
      mano: redHand,
      mazziFase,
      scarti: [...v.red.scarti],
      catena: [...v.red.catena],
      indizi: [...v.red.indizi],
      strumentiUsatiQuestoRound: [...v.red.strumentiUsatiQuestoRound],
      xforceAttivo: v.red.xforceAttivo,
      attacchiFattiQuestoRound: v.red.attacchiFattiQuestoRound,
      ricercheRimanenti: v.red.ricercheRimanenti,
      ricercaCorrente: v.red.ricercaCorrente ? structuredClone(v.red.ricercaCorrente) : null,
    },
    blue: {
      budget: v.blue.budget,
      mano: blueHand,
      mazzo: blueDeck,
      scarti: [...v.blue.scarti],
      slot: slots,
      irPlanAttivoQuestoRound: v.blue.irPlanAttivoQuestoRound,
      patchTuesdaySconto: v.blue.patchTuesdaySconto,
      manoRedVisibileRound: v.blue.manoRedVisibileRound,
      ordinaMazzoCorrente: v.blue.ordinaMazzoCorrente
        ? structuredClone(v.blue.ordinaMazzoCorrente)
        : null,
    },
    pazienti: structuredClone(v.pazienti),
    fatturato: v.fatturato,
    puntiCartelle: v.puntiCartelle,
    pazientiUsciti: v.pazientiUsciti,
    alterazioniRiuscite: v.alterazioniRiuscite,
    ransomwareAttivo: v.ransomwareAttivo,
    ransomwareRiuscito: v.ransomwareRiuscito,
    ddosRoundResidui: v.ddosRoundResidui,
    notifichePendenti: v.notifichePendenti ? [...v.notifichePendenti] : [],
    eventiMazzo: ['patchtue', 'news', 'xmas', 'newcve'],
    eventoCorrente: v.eventoCorrente,
    violazioneVeraQuestoRound: v.violazioneVeraQuestoRound,
    socialBonusQuestoRound: v.socialBonusQuestoRound,
    umanoMalusQuestoRound: v.umanoMalusQuestoRound,
    tracceViste: { ...v.tracceViste },
    attaccoInCorso: v.attaccoInCorso ? structuredClone(v.attaccoInCorso) : null,
    bersaglioPendente: v.bersaglioPendente ? structuredClone(v.bersaglioPendente) : null,
    nextSlotUid: 100,
    nextLogId: 1000,
    registro: [],
    vincitore: v.vincitore,
    causaVittoria: v.causaVittoria,
  };
}

function evaluateStateForSide(s: GameState, side: PlayerSide): number {
  if (s.vincitore === side) return 1000;
  if (s.vincitore && s.vincitore !== side) return -1000;

  const avgTrust =
    s.pazienti.reduce((acc, p) => acc + (p.uscito ? 0 : p.trust), 0) / Math.max(1, s.pazienti.length);
  const maxPhase = s.red.catena.reduce((m, cid) => Math.max(m, RED_CARDS[cid]?.phase ?? 1), 1);

  const redScore =
    (25 - s.fatturato) * 2.2 +
    s.puntiCartelle * 5 +
    s.pazientiUsciti * 10 +
    s.alterazioniRiuscite * 12 +
    (s.ransomwareAttivo ? 8 : 0) +
    maxPhase * 2.5 -
    avgTrust * 3 -
    s.blue.slot.length * 1.5;

  return side === 'Red' ? redScore : -redScore;
}

export function scegliAzioneDifficile(
  v: GameVista,
  legal: GameAction[],
  rngSeed = 42,
  rollouts = 30
): GameAction {
  if (legal.length <= 1) return legal[0];

  // For fast phases or huge branching, fallback or trim candidates via Normal AI
  const defaultAction =
    v.viewer === 'Red'
      ? scegliAzioneRedNormale(v, legal, rngSeed)
      : scegliAzioneBlueNormale(v, legal);

  if (
    v.fase !== 'OPERAZIONI_RED' &&
    v.fase !== 'PIANIFICAZIONE_BLUE' &&
    v.fase !== 'RISPOSTA_BLUE'
  ) {
    return defaultAction;
  }

  // Cap candidate actions to keep UI responsive (<150ms)
  const candidates = legal.length <= 8 ? legal : [defaultAction, ...legal.filter((a) => a !== defaultAction).slice(0, 7)];

  let bestAction = defaultAction;
  let bestAvg = -Infinity;
  let rng = rngSeed;

  for (const candidate of candidates) {
    let total = 0;
    for (let r = 0; r < rollouts; r++) {
      let nextSeed: number;
      [nextSeed, rng] = nextInt(rng, 1000000);
      let sim = determinizeFromVista(v, nextSeed);
      try {
        sim = applica(sim, candidate);
      } catch {
        total -= 50;
        continue;
      }

      const startRound = sim.round;
      let steps = 0;
      while (sim.fase !== 'FINE_PARTITA' && sim.round <= startRound + 1 && steps < 35) {
        const actor = activePlayerForPhase(sim);
        if (!actor) break;
        const simVista = vista(sim, actor);
        const simLegal = azioniLegali(sim, actor);
        if (simLegal.length === 0) break;
        const act =
          actor === 'Red'
            ? scegliAzioneRedNormale(simVista, simLegal, sim.rngState)
            : scegliAzioneBlueNormale(simVista, simLegal);
        sim = applica(sim, act);
        steps += 1;
      }
      total += evaluateStateForSide(sim, v.viewer);
    }
    const avg = total / rollouts;
    if (avg > bestAvg) {
      bestAvg = avg;
      bestAction = candidate;
    }
  }

  return bestAction;
}
