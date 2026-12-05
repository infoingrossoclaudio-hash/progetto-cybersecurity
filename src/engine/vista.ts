import { carteSbloccateRed } from './rules';
import { AREAS, AreaId, GameState, GameVista, PlayerSide, VistaArea, VistaBlueSlot } from './types';

/** Ciò che un giocatore può vedere: l'interfaccia disegna sempre la vista, mai lo stato completo. */
export function vista(state: GameState, player: PlayerSide): GameVista {
  const isRed = player === 'Red';
  const isBlue = !isRed;

  const superficie = {} as Record<AreaId, VistaArea>;
  for (const area of AREAS) {
    const s = state.superficie[area];
    const vede = (isRed && s.vistaDalRed) || (isBlue && s.vistaDalBlue);
    superficie[area] = {
      area,
      vulnId: vede ? s.vulnId : null,
      chiusa: vede ? s.chiusa : false,
      cubettoRosso: s.cubettoRosso,
      vistaDalRed: isRed ? s.vistaDalRed : undefined,
      vistaDalBlue: isBlue ? s.vistaDalBlue : undefined,
    };
  }

  const slot: VistaBlueSlot[] = state.blue.slot.map((s) => ({
    uid: s.uid,
    rivelata: s.rivelata,
    id: isBlue || s.rivelata ? s.id : null,
  }));

  const registro = state.registro
    .filter((e) => e.visibility === 'public' || e.visibility === player)
    .map((e) => ({
      id: e.id,
      round: e.round,
      actor: e.actor,
      title: e.title,
      detail: isRed && e.redDetail ? e.redDetail : isBlue && e.blueDetail ? e.blueDetail : e.detail,
      concept: e.concept,
    }));

  return {
    viewer: player,
    round: state.round,
    fase: state.fase,
    threatAgent: state.threatAgent,
    superficie,
    red: {
      risorse: state.red.risorse,
      catena: [...state.red.catena],
      bruciateQuestoRound: [...state.red.bruciateQuestoRound],
      strumentiUsatiQuestoRound: isRed ? [...state.red.strumentiUsatiQuestoRound] : [],
      faseGiocataQuestoRound: state.red.faseGiocataQuestoRound,
      xforceAttivo: isRed ? state.red.xforceAttivo : false,
      attacchiFattiQuestoRound: state.red.attacchiFattiQuestoRound,
      disponibili: isRed || state.blue.vedeOpzioniRed ? carteSbloccateRed(state) : null,
    },
    blue: {
      budget: isBlue ? state.blue.budget : 0,
      mano: isBlue ? [...state.blue.mano] : null,
      manoCount: isBlue ? state.blue.mano.length : 0,
      mazzoCount: isBlue ? state.blue.mazzo.length : 0,
      slot,
      irPlanAttivo: isBlue ? state.blue.irPlanAttivo : false,
      vedeOpzioniRed: isBlue ? state.blue.vedeOpzioniRed : false,
    },
    pazienti: structuredClone(state.pazienti),
    fatturato: state.fatturato,
    puntiCartelle: state.puntiCartelle,
    pazientiUsciti: state.pazientiUsciti,
    ransomwareSubiti: state.ransomwareSubiti,
    ransomwareRipristinati: state.ransomwareRipristinati,
    sanzioniDaAnnullare: state.sanzioniDaAnnullare,
    attaccoInCorso: state.attaccoInCorso ? { ...state.attaccoInCorso } : null,
    ultimoEsito: state.ultimoEsito ? { ...state.ultimoEsito } : null,
    registro,
    vincitore: state.vincitore,
    causaVittoria: state.causaVittoria,
    condizioni: state.condizioni.filter((c) => isBlue || c.scopertaDalRed).map((c) => c.id),
    condizioniNascoste: isRed ? state.condizioni.filter((c) => !c.scopertaDalRed).length : 0,
    labChallengesCompleted: [...(state.labChallengesCompleted ?? [])],
  };
}
