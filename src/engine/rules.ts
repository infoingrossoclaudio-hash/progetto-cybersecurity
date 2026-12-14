import { BLUE_CARDS, RED_CARDS, RED_CARDS_LIST, THREAT_AGENTS_CONFIG, VULNS_BY_SIM_ID } from './data';
import { modificatoreCondizioni } from './condizioni';
import { AREAS, AreaId, Categoria, GameAction, GameState, PlayerSide } from './types';

/* ------------------------------------------------------------------ */
/*  Falle                                                               */
/* ------------------------------------------------------------------ */

export function isVulnOpenAndKnownToRed(state: GameState, vulnSimId: string): boolean {
  return AREAS.some((a) => {
    const s = state.superficie[a];
    return s.vulnId === vulnSimId && s.vistaDalRed && !s.chiusa;
  });
}

export function hasAnyOpenRedVuln(state: GameState, severeOnly: boolean): boolean {
  return AREAS.some((a) => {
    const s = state.superficie[a];
    if (!s.vistaDalRed || s.chiusa || s.vulnId === 'SAFE') return false;
    if (!severeOnly) return true;
    const sev = VULNS_BY_SIM_ID[s.vulnId]?.severity;
    return sev === 'Alta' || sev === 'Critica';
  });
}

/* ------------------------------------------------------------------ */
/*  Red: albero della Kill Chain                                        */
/* ------------------------------------------------------------------ */

export function getUnlockedSet(catena: string[]): Set<string> {
  const unlocked = new Set<string>();
  for (const cid of catena) for (const u of RED_CARDS[cid]?.unlocks ?? []) unlocked.add(u);
  return unlocked;
}

/** Restituisce l'insieme delle fasi della Kill Chain (1..7) già completate dal Red. */
export function fasiCompletateRed(catena: string[]): Set<number> {
  const fasi = new Set<number>();
  for (const cid of catena) {
    const p = RED_CARDS[cid]?.phase;
    if (p) fasi.add(p);
  }
  return fasi;
}

/** True solo quando il Red ha completato tutte e 7 le fasi della Cyber Kill Chain (1 -> 7). */
export function hasCompletedKillChain(catena: string[]): boolean {
  const fasi = fasiCompletateRed(catena);
  return [1, 2, 3, 4, 5, 6, 7].every((p) => fasi.has(p));
}

export type MotivoBlocco =
  | { tipo: 'ok' }
  | { tipo: 'bloccata'; serve: string[] }
  | { tipo: 'falla'; falle: string[] | 'SEVERE' }
  | { tipo: 'gia_in_catena' }
  | { tipo: 'bruciata' }
  | { tipo: 'nessun_violato' }
  | { tipo: 'risorse' }
  | { tipo: 'max_attacchi' }
  | { tipo: 'fase_usata'; fase: number };

/** Perché una carta di fase 2-7 si può (o non si può) comprare adesso. */
export function motivoCartaRed(state: GameState, cardId: string): MotivoBlocco {
  const c = RED_CARDS[cardId];
  if (!c || c.phase < 2) return { tipo: 'bloccata', serve: [] };
  if (state.red.catena.includes(cardId) && c.phase < 7) return { tipo: 'gia_in_catena' };
  const fasi = fasiCompletateRed(state.red.catena);
  for (let p = 1; p < c.phase; p++) {
    if (!fasi.has(p)) {
      return { tipo: 'bloccata', serve: RED_CARDS_LIST.filter((x) => x.phase === p).map((x) => x.id) };
    }
  }
  const unl = getUnlockedSet(state.red.catena);
  if (!unl.has(cardId)) {
    return { tipo: 'bloccata', serve: RED_CARDS_LIST.filter((x) => x.unlocks.includes(cardId)).map((x) => x.id) };
  }
  if (c.requires_vuln === 'SEVERE' && !hasAnyOpenRedVuln(state, true)) return { tipo: 'falla', falle: 'SEVERE' };
  if (Array.isArray(c.requires_vuln) && c.requires_vuln.length && !c.requires_vuln.some((v) => isVulnOpenAndKnownToRed(state, v))) {
    return { tipo: 'falla', falle: c.requires_vuln };
  }
  if (cardId === 'K7-07' && !state.pazienti.some((p) => p.violato && !p.uscito)) return { tipo: 'nessun_violato' };
  if (state.red.bruciateQuestoRound.includes(cardId)) return { tipo: 'bruciata' };
  if (state.red.faseGiocataQuestoRound !== null && state.red.faseGiocataQuestoRound !== c.phase) {
    return { tipo: 'fase_usata', fase: state.red.faseGiocataQuestoRound };
  }
  if (c.phase >= 3 && state.red.attacchiFattiQuestoRound >= THREAT_AGENTS_CONFIG[state.threatAgent].maxAttacks) {
    return { tipo: 'max_attacchi' };
  }
  if (c.cost > state.red.risorse) return { tipo: 'risorse' };
  return { tipo: 'ok' };
}

/** Carte sbloccate e con i requisiti soddisfatti (anche se mancano Risorse, attacchi o la fase del round è già usata). */
export function carteSbloccateRed(state: GameState): string[] {
  const unl = getUnlockedSet(state.red.catena);
  return [...unl].filter((id) => {
    const m = motivoCartaRed(state, id);
    return m.tipo === 'ok' || m.tipo === 'risorse' || m.tipo === 'max_attacchi' || m.tipo === 'bruciata' || m.tipo === 'fase_usata';
  });
}

/** Carte che il Red può comprare adesso. */
export function carteAcquistabiliRed(state: GameState): string[] {
  return [...getUnlockedSet(state.red.catena)].filter((id) => motivoCartaRed(state, id).tipo === 'ok');
}

export function k1Utilizzabile(state: GameState, cardId: string): boolean {
  const c = RED_CARDS[cardId];
  if (!c || c.phase !== 1) return false;
  if (state.red.faseGiocataQuestoRound !== null && state.red.faseGiocataQuestoRound !== 1) return false;
  if (state.red.strumentiUsatiQuestoRound.includes(cardId)) return false;
  if (c.cost > state.red.risorse) return false;
  if (c.xforce && (state.red.xforceAttivo || !hasAnyOpenRedVuln(state, false))) return false;
  return true;
}

/* ------------------------------------------------------------------ */
/*  Forze                                                               */
/* ------------------------------------------------------------------ */

export function forzaAttacco(state: GameState, cardId: string): { forza: number; xforce: boolean; modProfilo: number } {
  const c = RED_CARDS[cardId];
  const xforce = Boolean(state.red.xforceAttivo && c.requires_vuln !== null);
  // Profilo della clinica: punti forti abbassano la forza, punti deboli la alzano (minimo 0)
  const modProfilo = modificatoreCondizioni(
    (state.condizioni ?? []).map((x) => x.id),
    cardId
  );
  const completed = state.labChallengesCompleted ?? [];
  const labBonus =
    (c.categoria === 'WEB' && completed.includes('RED_DVWA_SQLI') ? 1 : 0) +
    (c.categoria === 'PC' && completed.includes('RED_DVWA_CMDI') ? 1 : 0) +
    (c.categoria === 'DATI' && completed.includes('RED_DVWA_LFI') ? 1 : 0);
  return { forza: Math.max(0, (c.score ?? 0) + (xforce ? 1 : 0) + modProfilo + labBonus), xforce, modProfilo };
}

/** Bonus delle carte di supporto, del piano di risposta e del firewall reale su una categoria. */
export function bonusDifesa(state: GameState, cat: Categoria): number {
  let bonus = 0;
  for (const s of state.blue.slot) {
    const b = BLUE_CARDS[s.id];
    if (b.ruolo === 'supporto' && (b.categoria === null || b.categoria === cat)) bonus += 1;
  }
  if (state.blue.irPlanAttivo) bonus += 2;
  const completed = state.labChallengesCompleted ?? [];
  if ((cat === 'RETE' || cat === 'WEB') && completed.includes('BLUE_FIREWALL_ACTIVE')) {
    bonus += 1;
  }
  if ((cat === 'WEB' || cat === 'ACCESSI') && completed.includes('BLUE_HTTP_AUDIT')) {
    bonus += 1;
  }
  return bonus;
}

/** Difesa schierata migliore su una categoria (forza base, senza bonus). */
export function difesaSchierata(state: GameState, cat: Categoria): { forza: number; slotUid: string | null } {
  let best = { forza: 0, slotUid: null as string | null };
  for (const s of state.blue.slot) {
    const b = BLUE_CARDS[s.id];
    if (b.ruolo === 'difesa' && b.categoria === cat && (b.score ?? 0) > best.forza) {
      best = { forza: b.score ?? 0, slotUid: s.uid };
    }
  }
  return best;
}

/**
 * Forza difensiva totale su una categoria: difesa schierata + carta Risposta eventuale + bonus.
 * I bonus contano solo se c'è almeno una difesa o una risposta.
 */
export function forzaDifesa(state: GameState, cat: Categoria, rispostaForza = 0): number {
  const base = difesaSchierata(state, cat).forza + rispostaForza;
  return base > 0 ? base + bonusDifesa(state, cat) : 0;
}

/** Carte Risposta in mano che il Blue può usare (stessa categoria, budget sufficiente). */
export function risposteUtili(state: GameState): number[] {
  const atk = state.attaccoInCorso;
  if (!atk) return [];
  return state.blue.mano
    .map((id, i) => ({ id, i }))
    .filter(({ id }) => {
      const b = BLUE_CARDS[id];
      return b.ruolo === 'risposta' && b.categoria === atk.categoria && b.cost <= state.blue.budget;
    })
    .map((x) => x.i);
}

/* ------------------------------------------------------------------ */
/*  Blue: quando una carta si può giocare                               */
/* ------------------------------------------------------------------ */

export function bersagliChiusura(state: GameState, cardId: string): AreaId[] {
  const b = BLUE_CARDS[cardId];
  return AREAS.filter((a) => {
    const s = state.superficie[a];
    return s.vistaDalBlue && !s.chiusa && b.closes.includes(s.vulnId);
  });
}

export function ultimaCartaCatena(state: GameState, filtro: (id: string) => boolean): number {
  for (let i = state.red.catena.length - 1; i >= 0; i--) if (filtro(state.red.catena[i])) return i;
  return -1;
}

export const filtroAccessi = (id: string) => RED_CARDS[id]?.categoria === 'ACCESSI' && RED_CARDS[id].phase < 7;
export const filtroFasi3a6 = (id: string) => {
  const p = RED_CARDS[id]?.phase ?? 0;
  return p >= 3 && p <= 6;
};

export type MotivoBlue = 'ok' | 'budget' | 'slot_doppio' | 'nessun_bersaglio' | 'inutile' | 'solo_risposta';

export function motivoCartaBlue(state: GameState, cardId: string): MotivoBlue {
  const b = BLUE_CARDS[cardId];
  if (b.ruolo === 'risposta') return 'solo_risposta';
  if (b.cost > state.blue.budget) return 'budget';
  if (b.ruolo === 'difesa' || b.ruolo === 'supporto' || b.ruolo === 'effetto') {
    if (state.blue.slot.some((s) => s.id === cardId)) return 'slot_doppio';
    return 'ok';
  }
  switch (cardId) {
    case 'BP-01':
    case 'BP-02':
      return bersagliChiusura(state, cardId).length ? 'ok' : 'nessun_bersaglio';
    case 'BD-09':
      return state.blue.vedeOpzioniRed ? 'inutile' : 'ok';
    case 'BD-10':
      return state.superficie.PERSONE.chiusa ? 'inutile' : 'ok';
    case 'BD-11':
    case 'BD-12':
      return AREAS.some((a) => !state.superficie[a].vistaDalBlue) ? 'ok' : 'inutile';
    case 'BR-01':
      return state.blue.irPlanAttivo ? 'inutile' : 'ok';
    case 'BR-03':
      return ultimaCartaCatena(state, filtroFasi3a6) >= 0 ? 'ok' : 'nessun_bersaglio';
    case 'BR-04':
      return ultimaCartaCatena(state, filtroAccessi) >= 0 ? 'ok' : 'nessun_bersaglio';
    case 'BR-05':
      return state.ransomwareSubiti > state.ransomwareRipristinati && state.blue.slot.some((s) => s.id === 'BP-13')
        ? 'ok'
        : 'nessun_bersaglio';
    case 'BR-06':
      return state.sanzioniDaAnnullare > 0 ? 'ok' : 'nessun_bersaglio';
    case 'BR-07':
      return state.pazienti.some((p) => !p.uscito && p.trust < p.maxTrust) ? 'ok' : 'inutile';
    default:
      return 'ok';
  }
}

/* ------------------------------------------------------------------ */
/*  Turni e azioni legali                                               */
/* ------------------------------------------------------------------ */

export function activePlayerForPhase(state: GameState): PlayerSide | null {
  switch (state.fase) {
    case 'TURNO_BLUE':
    case 'RISPOSTA_BLUE':
      return 'Blue';
    case 'TURNO_RED':
      return 'Red';
    default:
      return null;
  }
}

export function azioniLegali(state: GameState, player: PlayerSide): GameAction[] {
  const out: GameAction[] = [];
  if (state.fase === 'FINE_PARTITA') return out;

  if (player === 'Blue' && state.fase === 'TURNO_BLUE') {
    state.blue.mano.forEach((cid, handIndex) => {
      if (motivoCartaBlue(state, cid) !== 'ok') return;
      const b = BLUE_CARDS[cid];
      if (cid === 'BP-01' || cid === 'BP-02') {
        for (const a of bersagliChiusura(state, cid)) out.push({ type: 'BLUE_GIOCA_CARTA', handIndex, targetArea: a });
        return;
      }
      if ((b.ruolo === 'difesa' || b.ruolo === 'supporto' || b.ruolo === 'effetto') && state.blue.slot.length >= 5) {
        for (const s of state.blue.slot) out.push({ type: 'BLUE_GIOCA_CARTA', handIndex, sostituisciSlotUid: s.uid });
        return;
      }
      out.push({ type: 'BLUE_GIOCA_CARTA', handIndex });
    });
    out.push({ type: 'BLUE_TERMINA_TURNO' });
  }

  if (player === 'Blue' && state.fase === 'RISPOSTA_BLUE') {
    for (const i of risposteUtili(state)) out.push({ type: 'BLUE_RISPOSTA', handIndex: i });
    out.push({ type: 'BLUE_RISPOSTA', handIndex: null });
  }

  if (player === 'Red' && state.fase === 'TURNO_RED') {
    for (const c of RED_CARDS_LIST) if (c.phase === 1 && k1Utilizzabile(state, c.id)) out.push({ type: 'RED_USA_K1', cardId: c.id });
    for (const id of carteAcquistabiliRed(state)) out.push({ type: 'RED_COMPRA', cardId: id });
    out.push({ type: 'RED_TERMINA_TURNO' });
  }

  return out;
}

export function checkVictory(state: GameState): { winner: PlayerSide; cause: string } | null {
  if (!hasCompletedKillChain(state.red.catena)) return null;
  if (state.fatturato <= 0) {
    return {
      winner: 'Red',
      cause: "Il Red ha completato l'intera Kill Chain (Fasi 1–7) azzerando il Fatturato della clinica.",
    };
  }
  const target = THREAT_AGENTS_CONFIG[state.threatAgent].winPts;
  if (state.puntiCartelle >= target) {
    return {
      winner: 'Red',
      cause: `Il Red ha completato l'intera Kill Chain (Fasi 1–7) raggiungendo ${state.puntiCartelle} punti attacco su ${target}.`,
    };
  }
  return null;
}
