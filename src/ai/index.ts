import { BLUE_CARDS, DANNI_K7, RED_CARDS, VULNS_BY_SIM_ID } from '../engine/data';
import { modificatoreCondizioni } from '../engine/condizioni';
import { getUnlockedSet } from '../engine/rules';
import { AREAS, Categoria, CATEGORIE, GameAction, GameVista } from '../engine/types';

/**
 * IA v4. Gioca solo con la propria vista (nessuna informazione nascosta).
 * La versione "difficile" pesa di più i rischi e pianifica meglio la catena.
 */

/* ------------------------------------------------------------------ */
/*  Red                                                                 */
/* ------------------------------------------------------------------ */

/** Difesa nota al Red su una categoria (slot rivelati + supporti rivelati + forza osservata nei log di combattimento). */
function difesaNotaRed(v: GameVista, cat: Categoria): number {
  let f = 0;
  let bonus = 0;
  for (const s of v.blue.slot) {
    if (!s.id || !s.rivelata) continue;
    const b = BLUE_CARDS[s.id];
    if (b.ruolo === 'difesa' && b.categoria === cat) f = Math.max(f, b.score ?? 0);
    else if (b.ruolo === 'supporto' && (b.categoria === null || b.categoria === cat)) bonus += 1;
  }
  let best = f > 0 ? f + bonus : 0;
  if (best > 0 && v.registro?.length) {
    const maxSupportiCoperti = Math.min(2, v.blue.slot.filter((s) => !s.id).length);
    if (maxSupportiCoperti > 0) {
      const catLower = cat.toLowerCase();
      for (const entry of v.registro) {
        if (!entry.title.startsWith('Attacco fermato:')) continue;
        const d = entry.detail.toLowerCase();
        if (!d.includes(`difesa ${catLower}`) && !d.includes(`(${catLower} `)) continue;
        const m = entry.detail.match(/di forza (\d+)/i);
        if (m) {
          const logged = Number(m[1]);
          if (logged > best && logged <= best + maxSupportiCoperti) best = logged;
        }
      }
    }
  }
  return best;
}

function volteFermataNelLog(v: GameVista, cardName: string): number {
  const target = `Attacco fermato: ${cardName}`.toLowerCase();
  return (v.registro ?? []).filter((e) => e.title.toLowerCase() === target).length;
}

function nuoviSblocchi(v: GameVista, cardId: string): number {
  const unl = getUnlockedSet(v.red.catena);
  return RED_CARDS[cardId].unlocks.filter((u) => !unl.has(u) && !v.red.catena.includes(u)).length;
}

function valoreAcquisto(v: GameVista, cardId: string, difficile: boolean): number {
  const c = RED_CARDS[cardId];
  if (v.red.bruciateQuestoRound.includes(cardId)) return -1000;
  if (c.phase === 2) return 20 + nuoviSblocchi(v, cardId) * 6 - c.cost * 2;
  // Il Red usa solo i punti forti/deboli della clinica che ha già scoperto
  const forza = Math.max(0, (c.score ?? 0) + (v.red.xforceAttivo && c.requires_vuln ? 1 : 0) + modificatoreCondizioni(v.condizioni ?? [], cardId));
  const nota = difesaNotaRed(v, c.categoria!);
  if (forza <= 0 || nota >= forza) return -1000; // so già che verrà fermato
  const fermate = volteFermataNelLog(v, c.name);
  const k7Ripetuta = c.phase === 7 && v.red.catena.includes(cardId) ? 15 : 0;
  // Difese coperte: più slot nascosti, più rischio (stima grezza)
  const coperte = v.blue.slot.filter((s) => !s.id).length;
  const rischio = coperte * (difficile ? 2.5 : 1.5) * Math.max(0, 5 - forza) + fermate * 12 + k7Ripetuta;
  if (c.phase === 7) {
    const punti = c.effect_code ? DANNI_K7[c.effect_code].punti : 1;
    return 80 + punti * 15 + forza * 3 - rischio - c.cost;
  }
  return 30 + c.phase * 6 + nuoviSblocchi(v, cardId) * 5 + forza * 2 - rischio - c.cost * 2;
}

function valoreK1(v: GameVista, cardId: string): number {
  const c = RED_CARDS[cardId];
  const unl = getUnlockedSet(v.red.catena);
  const nuovi = c.unlocks.filter((u) => !unl.has(u)).length;
  let aree = 0;
  if (c.peek === 'dorks') aree = v.superficie.WEB.vistaDalRed ? 0 : 0.5;
  else if (c.peek) {
    for (const spec of c.peek) {
      if (spec === 'ANY') aree += AREAS.some((a) => !v.superficie[a].vistaDalRed) ? 1 : 0;
      else if (spec === 'RETE|IOT') aree += !v.superficie.RETE.vistaDalRed || !v.superficie.IOT.vistaDalRed ? 1 : 0;
      else aree += v.superficie[spec as keyof typeof v.superficie].vistaDalRed ? 0 : 1;
    }
  }
  if (c.xforce) return 6;
  if (nuovi === 0 && aree === 0) return -1;
  return 8 + nuovi * 4 + aree * 5 - (c.active ? 2 : 0) - c.cost;
}

function scegliRed(v: GameVista, legal: GameAction[], difficile: boolean): GameAction {
  let best: GameAction | null = null;
  let bestVal = 0;
  for (const a of legal) {
    let val = -Infinity;
    if (a.type === 'RED_COMPRA') val = valoreAcquisto(v, a.cardId, difficile);
    else if (a.type === 'RED_USA_K1') val = valoreK1(v, a.cardId);
    // Tieni da parte risorse per un attacco se c'è un bersaglio buono
    if (val > bestVal) {
      bestVal = val;
      best = a;
    }
  }
  return best ?? legal.find((a) => a.type === 'RED_TERMINA_TURNO') ?? legal[0];
}

export function scegliAzioneRedNormale(v: GameVista, legal: GameAction[], _rng?: number): GameAction {
  return scegliRed(v, legal, false);
}

/* ------------------------------------------------------------------ */
/*  Blue                                                                */
/* ------------------------------------------------------------------ */

/** Minaccia per categoria: forza massima degli attacchi già sbloccati dal Red (informazione pubblica). */
function minacce(v: GameVista): Record<Categoria, number> {
  const m = Object.fromEntries(CATEGORIE.map((c) => [c, 0])) as Record<Categoria, number>;
  const unl = getUnlockedSet(v.red.catena);
  for (const id of unl) {
    const c = RED_CARDS[id];
    // Il Blue conosce il profilo della sua clinica: un attacco già indebolito è meno minaccioso
    if (c.phase >= 3 && c.categoria) m[c.categoria] = Math.max(m[c.categoria], (c.score ?? 0) + (c.phase >= 6 ? 1 : 0) + modificatoreCondizioni(v.condizioni ?? [], id));
  }
  // Fase successiva probabile: anche le carte a un passo di distanza
  for (const id of unl) {
    for (const u of RED_CARDS[id].unlocks) {
      const c = RED_CARDS[u];
      if (c.phase >= 3 && c.categoria) m[c.categoria] = Math.max(m[c.categoria], (c.score ?? 0) - 1 + modificatoreCondizioni(v.condizioni ?? [], u));
    }
  }
  if (!v.red.catena.length) {
    // Inizio partita: le prime minacce tipiche sono phishing e accessi
    m.PERSONE = Math.max(m.PERSONE, 2);
    m.ACCESSI = Math.max(m.ACCESSI, 2);
    m.RETE = Math.max(m.RETE, 2);
  }
  return m;
}

function difesaAttuale(v: GameVista, cat: Categoria): number {
  let f = 0;
  let bonus = 0;
  for (const s of v.blue.slot) {
    const b = s.id ? BLUE_CARDS[s.id] : null;
    if (!b) continue;
    if (b.ruolo === 'difesa' && b.categoria === cat) f = Math.max(f, b.score ?? 0);
    if (b.ruolo === 'supporto' && (b.categoria === null || b.categoria === cat)) bonus += 1;
  }
  return f > 0 ? f + bonus : 0;
}

function valoreCartaBlue(v: GameVista, a: Extract<GameAction, { type: 'BLUE_GIOCA_CARTA' }>, difficile: boolean): number {
  const id = v.blue.mano![a.handIndex];
  const b = BLUE_CARDS[id];
  const m = minacce(v);
  const sostituita = a.sostituisciSlotUid ? v.blue.slot.find((s) => s.uid === a.sostituisciSlotUid)?.id : null;
  const perdita = sostituita ? valoreSlot(v, sostituita) : 0;

  switch (b.ruolo) {
    case 'difesa': {
      const cat = b.categoria!;
      const maxInUso = v.blue.slot.reduce((mx, s) => {
        const sb = s.id ? BLUE_CARDS[s.id] : null;
        return sb?.ruolo === 'difesa' && sb.categoria === cat ? Math.max(mx, sb.score ?? 0) : mx;
      }, 0);
      if ((b.score ?? 0) < maxInUso) return -999;
      if (sostituita && BLUE_CARDS[sostituita]?.ruolo === 'difesa' && (BLUE_CARDS[sostituita].score ?? 0) > (b.score ?? 0)) {
        return -999;
      }
      const ora = difesaAttuale(v, cat);
      const dopo = Math.max(ora, (b.score ?? 0) + (ora > 0 ? 0 : bonusSupporti(v, cat)));
      const guadagno = Math.min(dopo, m[cat] + 1) - Math.min(ora, m[cat] + 1);
      // Chiusura falle dello slot (BP-08, BP-09, BP-10)
      const chiude = b.closes.some((x) => AREAS.some((ar) => v.superficie[ar].vulnId === x && !v.superficie[ar].chiusa)) ? 6 : 0;
      return guadagno * (difficile ? 12 : 10) + chiude + (m[cat] > 0 ? 2 : -4) - b.cost - perdita;
    }
    case 'supporto': {
      const coperte = CATEGORIE.filter((c) => difesaAttuale(v, c) > 0 && (b.categoria === null || b.categoria === c)).length;
      return coperte * 5 - b.cost - perdita;
    }
    case 'effetto': {
      const unl = getUnlockedSet(v.red.catena);
      if (id === 'BP-13') return (unl.has('K7-05') ? 25 : 4) - b.cost - perdita;
      if (id === 'BP-12') return (unl.has('K7-02') || unl.has('K7-03') ? 15 : 3) - b.cost - perdita;
      return 0;
    }
    case 'istantanea':
      switch (id) {
        case 'BP-01':
        case 'BP-02':
          return 40;
        case 'BD-11':
        case 'BD-12':
          return AREAS.filter((ar) => !v.superficie[ar].vistaDalBlue).length * 4 - b.cost;
        case 'BD-10':
          return v.superficie.PERSONE.vistaDalBlue ? 2 : 10;
        case 'BD-09':
          return 2;
        case 'BR-01':
          return v.red.catena.some((c) => RED_CARDS[c].phase >= 5) ? 12 : 1;
        case 'BR-03':
        case 'BR-04':
          return 30;
        case 'BR-05':
          return 35;
        case 'BR-06':
          return 12;
        case 'BR-07':
          return v.pazienti.some((p) => !p.uscito && p.trust === 1) ? 14 : 3;
      }
  }
  return 0;
}

function bonusSupporti(v: GameVista, cat: Categoria): number {
  let bonus = 0;
  for (const s of v.blue.slot) {
    const b = s.id ? BLUE_CARDS[s.id] : null;
    if (b?.ruolo === 'supporto' && (b.categoria === null || b.categoria === cat)) bonus += 1;
  }
  return bonus;
}

function valoreSlot(v: GameVista, id: string): number {
  const b = BLUE_CARDS[id];
  const m = minacce(v);
  if (b.ruolo === 'difesa') return (b.score ?? 0) + (m[b.categoria!] > 0 ? 6 : 0);
  if (b.ruolo === 'supporto') return 6;
  return 4;
}

function scegliBlue(v: GameVista, legal: GameAction[], difficile: boolean): GameAction {
  const risposte = legal.filter((a) => a.type === 'BLUE_RISPOSTA' && a.handIndex !== null);
  if (legal.some((a) => a.type === 'BLUE_RISPOSTA')) {
    if (!risposte.length) return { type: 'BLUE_RISPOSTA', handIndex: null };
    // Usa la risposta più economica che ferma l'attacco
    return risposte.sort((a, b) => {
      const ca = BLUE_CARDS[v.blue.mano![(a as { handIndex: number }).handIndex]].cost;
      const cb = BLUE_CARDS[v.blue.mano![(b as { handIndex: number }).handIndex]].cost;
      return ca - cb;
    })[0];
  }
  let best: GameAction | null = null;
  let bestVal = 3;
  for (const a of legal) {
    if (a.type !== 'BLUE_GIOCA_CARTA') continue;
    const val = valoreCartaBlue(v, a, difficile);
    if (val > bestVal) {
      bestVal = val;
      best = a;
    }
  }
  return best ?? { type: 'BLUE_TERMINA_TURNO' };
}

export function scegliAzioneBlueNormale(v: GameVista, legal: GameAction[]): GameAction {
  return scegliBlue(v, legal, false);
}

export function scegliAzioneDifficile(v: GameVista, legal: GameAction[], _rng?: number): GameAction {
  return v.viewer === 'Red' ? scegliRed(v, legal, true) : scegliBlue(v, legal, true);
}

/** Etichetta leggibile di una falla (usata nei consigli). */
export const nomeFalla = (id: string) => VULNS_BY_SIM_ID[id]?.name ?? id;
