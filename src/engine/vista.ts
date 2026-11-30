import { AREAS, AreaId, GameState, GameVista, PlayerSide, VistaArea, VistaBlueSlot } from './types';

export function vista(state: GameState, player: PlayerSide): GameVista {
  const isRed = player === 'Red';
  const isBlue = player === 'Blue';

  const superficie = {} as Record<AreaId, VistaArea>;
  for (const area of AREAS) {
    const s = state.superficie[area];
    const canSeeVuln = (isRed && s.vistaDalRed) || (isBlue && s.vistaDalBlue);
    superficie[area] = {
      area,
      vulnId: canSeeVuln ? s.vulnId : null,
      chiusa: s.chiusa,
      cubettoRosso: s.cubettoRosso,
      vistaDalRed: isRed ? s.vistaDalRed : undefined,
      vistaDalBlue: isBlue ? s.vistaDalBlue : undefined,
    };
  }

  const slot: VistaBlueSlot[] = state.blue.slot.map((s) => ({
    uid: s.uid,
    rivelata: s.rivelata,
    id: isBlue || s.rivelata ? s.id : null,
    durata: isBlue || s.rivelata ? s.durata : null,
  }));

  const mazziCount = {
    2: state.red.mazziFase[2].length,
    3: state.red.mazziFase[3].length,
    4: state.red.mazziFase[4].length,
    5: state.red.mazziFase[5].length,
    6: state.red.mazziFase[6].length,
    7: state.red.mazziFase[7].length,
  };

  const canBlueSeeRedHand = isBlue && state.blue.manoRedVisibileRound;

  const registro = state.registro
    .filter((entry) => entry.visibility === 'public' || entry.visibility === player)
    .map((entry) => ({
      id: entry.id,
      round: entry.round,
      actor: entry.actor,
      title: entry.title,
      detail:
        isRed && entry.redDetail
          ? entry.redDetail
          : isBlue && entry.blueDetail
            ? entry.blueDetail
            : entry.detail,
      concept: entry.concept,
    }));

  return {
    viewer: player,
    round: state.round,
    fase: state.fase,
    threatAgent: state.threatAgent,
    modalita: state.modalita,
    regoleEstese: state.regoleEstese,
    superficie,
    red: {
      risorse: state.red.risorse,
      mano: isRed || canBlueSeeRedHand ? [...state.red.mano] : null,
      manoCount: state.red.mano.length,
      mazziCount,
      scarti: [...state.red.scarti],
      catena: [...state.red.catena],
      indizi: [...state.red.indizi],
      strumentiUsatiQuestoRound: [...state.red.strumentiUsatiQuestoRound],
      xforceAttivo: state.red.xforceAttivo,
      attacchiFattiQuestoRound: state.red.attacchiFattiQuestoRound,
      ricercheRimanenti: state.red.ricercheRimanenti,
      ricercaCorrente: isRed && state.red.ricercaCorrente ? structuredClone(state.red.ricercaCorrente) : null,
    },
    blue: {
      budget: state.blue.budget,
      mano: isBlue ? [...state.blue.mano] : null,
      manoCount: state.blue.mano.length,
      mazzoCount: state.blue.mazzo.length,
      scarti: [...state.blue.scarti],
      slot,
      irPlanAttivoQuestoRound: state.blue.irPlanAttivoQuestoRound,
      patchTuesdaySconto: state.blue.patchTuesdaySconto,
      manoRedVisibileRound: state.blue.manoRedVisibileRound,
      ordinaMazzoCorrente:
        isBlue && state.blue.ordinaMazzoCorrente
          ? structuredClone(state.blue.ordinaMazzoCorrente)
          : null,
    },
    pazienti: structuredClone(state.pazienti),
    fatturato: state.fatturato,
    puntiCartelle: state.puntiCartelle,
    pazientiUsciti: state.pazientiUsciti,
    alterazioniRiuscite: state.alterazioniRiuscite,
    ransomwareAttivo: state.ransomwareAttivo,
    ransomwareRiuscito: state.ransomwareRiuscito,
    ddosRoundResidui: state.ddosRoundResidui,
    notifichePendentiCount: state.notifichePendenti.length,
    notifichePendenti: isBlue ? [...state.notifichePendenti] : null,
    eventoCorrente: state.eventoCorrente,
    violazioneVeraQuestoRound: state.violazioneVeraQuestoRound,
    socialBonusQuestoRound: state.socialBonusQuestoRound,
    umanoMalusQuestoRound: state.umanoMalusQuestoRound,
    tracceViste: { ...state.tracceViste },
    attaccoInCorso: state.attaccoInCorso ? structuredClone(state.attaccoInCorso) : null,
    bersaglioPendente: state.bersaglioPendente ? structuredClone(state.bersaglioPendente) : null,
    registro,
    vincitore: state.vincitore,
    causaVittoria: state.causaVittoria,
  };
}
