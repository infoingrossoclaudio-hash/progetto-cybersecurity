import { BLUE_CARDS, RED_CARDS, RED_CARDS_LIST, THREAT_AGENTS_CONFIG, VULNS_BY_SIM_ID } from '../engine/data';
import { getUnlockedSet } from '../engine/rules';
import type { Categoria, GameAction, GameVista, PlayerSide } from '../engine/types';
import { CAT_LABEL, PHASE_LABEL } from './glossary';

/**
 * Guida laterale alla Kill Chain: a che fase si trova l'attacco e quali sono i prossimi passi,
 * calcolati dalla vista del giocatore (nessuna informazione nascosta).
 */

export type StatoFase = 'fatta' | 'attuale' | 'prossima' | 'futura';

export interface FaseGuida {
  n: number;
  nome: string;
  stato: StatoFase;
  carte: string[];
}

export type TipoPasso = 'gioca' | 'pesca' | 'bloccato' | 'difendi' | 'chiudi' | 'info' | 'allarme';

export interface PassoGuida {
  tipo: TipoPasso;
  testo: string;
  dettaglio?: string;
}

export interface Guida {
  fasi: FaseGuida[];
  raggiunta: number;
  titolo: string;
  sottotitolo: string;
  passi: PassoGuida[];
}

const COSA_FA: Record<number, string> = {
  1: 'Studi la clinica: chi ci lavora, quali servizi sono esposti, dove sono le falle.',
  2: 'Prepari l\'arma sul tuo computer: documento infetto, sito clone, exploit. La clinica non vede nulla.',
  3: 'Fai arrivare l\'arma alla vittima: email, telefonata, chiavetta, upload.',
  4: 'L\'arma scatta: sfrutti una falla o un errore umano per ottenere il primo accesso.',
  5: 'Ti rendi stabile dentro: backdoor, privilegi da amministratore, movimento verso i server.',
  6: 'Apri un canale nascosto con il tuo server per dare ordini al malware.',
  7: 'Il danno vero: furto o alterazione delle cartelle, ransomware, DDoS, disinformazione.',
};

const COSA_ASPETTARSI: Record<number, string> = {
  1: 'Studierà la clinica. Gli strumenti passivi non si vedono, Nmap e scanner web sì.',
  2: 'Preparerà l\'arma fuori dalla rete: non lascia tracce, puoi solo prevenire.',
  3: 'Proverà a far arrivare l\'arma: email di phishing, telefonate, chiavette, upload sul portale.',
  4: 'Cercherà il primo accesso: exploit di falle note, password rubate, credenziali di fabbrica.',
  5: 'Proverà a restare dentro e a diventare amministratore.',
  6: 'Aprirà un canale di comando nascosto nel traffico web o DNS.',
  7: 'Punta al danno finale: dati dei pazienti, ransomware, blocco dei servizi.',
};

const nomeCarta = (id: string) => RED_CARDS[id]?.name ?? BLUE_CARDS[id]?.name ?? id;

function faseRaggiunta(catena: string[]): number {
  return catena.reduce((m, id) => Math.max(m, RED_CARDS[id]?.phase ?? 0), 0);
}

function fasi(catena: string[], raggiunta: number): FaseGuida[] {
  return [1, 2, 3, 4, 5, 6, 7].map((n) => {
    const carte = catena.filter((id) => RED_CARDS[id]?.phase === n).map(nomeCarta);
    let stato: StatoFase = 'futura';
    if (raggiunta === 0) stato = n === 1 ? 'attuale' : n === 2 ? 'prossima' : 'futura';
    else if (n < raggiunta) stato = 'fatta';
    else if (n === raggiunta) stato = 'attuale';
    else if (n === raggiunta + 1) stato = 'prossima';
    return { n, nome: PHASE_LABEL[n], stato, carte };
  });
}

/** Carte che sbloccano una data carta. */
function chiSblocca(cardId: string): string[] {
  return RED_CARDS_LIST.filter((c) => c.unlocks.includes(cardId)).map((c) => c.name);
}

function vulnNota(v: GameVista, id: string): boolean {
  return Object.values(v.superficie).some((s) => s.vulnId === id && !s.chiusa);
}

/** Motivo esteso per cui il Red non può comprare una carta, con il suggerimento per sbloccarla. */
export function motivoBloccoRed(v: GameVista, cardId: string): string | null {
  const c = RED_CARDS[cardId];
  if (!c) return 'Non disponibile.';
  const unl = getUnlockedSet(v.red.catena);
  if (c.phase > 1 && !unl.has(cardId)) {
    const da = chiSblocca(cardId).slice(0, 3);
    return da.length ? `Prima serve una di queste: ${da.join(', ')}.` : 'Serve una fase precedente.';
  }
  if (c.phase > 1 && c.phase < 7 && v.red.catena.includes(cardId)) return 'È già nella tua catena.';
  if (c.requires_vuln === 'SEVERE' && !Object.values(v.superficie).some((s) => s.vulnId && s.vulnId !== 'SAFE' && !s.chiusa && ['Alta', 'Critica'].includes(VULNS_BY_SIM_ID[s.vulnId]?.severity ?? ''))) {
    return 'Serve una falla grave già scoperta: esplora le aree con la ricognizione.';
  }
  if (Array.isArray(c.requires_vuln) && c.requires_vuln.length && !c.requires_vuln.some((id) => vulnNota(v, id))) {
    const nomi = c.requires_vuln.map((id) => VULNS_BY_SIM_ID[id]?.name ?? id);
    const trovataDa = VULNS_BY_SIM_ID[c.requires_vuln[0]]?.found_by;
    return `Serve la falla "${nomi.join('" oppure "')}", scoperta e ancora aperta${trovataDa ? `. Si trova con: ${trovataDa}` : ''}.`;
  }
  if (cardId === 'K7-07' && !v.pazienti.some((p) => p.violato && !p.uscito)) return 'Serve almeno un paziente con la cartella già violata.';
  if (v.red.bruciateQuestoRound.includes(cardId)) return 'Fermata in questo round: riprova dal prossimo.';
  if (v.red.faseGiocataQuestoRound !== null && v.red.faseGiocataQuestoRound !== c.phase) {
    return `Hai già giocato la fase K${v.red.faseGiocataQuestoRound} in questo turno: una sola fase della Kill Chain per round.`;
  }
  if (c.phase >= 3 && v.red.attacchiFattiQuestoRound >= THREAT_AGENTS_CONFIG[v.threatAgent].maxAttacks) return 'Hai già fatto tutti gli attacchi di questo round.';
  if (c.cost > v.red.risorse) return `Costa ${c.cost} risorse, ne hai ${v.red.risorse}.`;
  return null;
}

/* ------------------------------------------------------------------ */
/*  Guida per il Red                                                    */
/* ------------------------------------------------------------------ */

function guidaRed(v: GameVista, legal: GameAction[]): Guida {
  const catena = v.red.catena;
  const raggiunta = faseRaggiunta(catena);
  const passi: PassoGuida[] = [];
  const acquistabili = new Set(legal.filter((a) => a.type === 'RED_COMPRA').map((a) => (a as { cardId: string }).cardId));

  [...acquistabili]
    .map((id) => RED_CARDS[id])
    .sort((a, b) => b.phase - a.phase)
    .slice(0, 2)
    .forEach((c) =>
      passi.push({
        tipo: 'gioca',
        testo: `Puoi comprare "${c.name}" (fase ${c.phase}, ${PHASE_LABEL[c.phase]})`,
        dettaglio: c.categoria ? `Attacco ${CAT_LABEL[c.categoria]} forza ${c.score}. ${c.effect ?? ''}` : (c.effect ?? undefined),
      })
    );

  if (raggiunta === 0) {
    passi.push({
      tipo: 'info',
      testo: 'Usa uno strumento di ricognizione',
      dettaglio: 'Parti da quelli passivi (Google Dorks, theHarvester, Shodan): non lasciano tracce, scoprono le aree e sbloccano le prime armi.',
    });
  }

  // Carte della fase successiva ancora bloccate: cosa manca
  const unl = getUnlockedSet(catena);
  const prossima = Math.max(2, raggiunta + 1);
  const bloccate = [...unl]
    .filter((id) => !acquistabili.has(id) && RED_CARDS[id]?.phase >= 2 && !(catena.includes(id) && RED_CARDS[id].phase < 7))
    .sort((a, b) => Math.abs(RED_CARDS[a].phase - prossima) - Math.abs(RED_CARDS[b].phase - prossima))
    .slice(0, 2);
  for (const id of bloccate) {
    const m = motivoBloccoRed(v, id);
    if (m) passi.push({ tipo: 'bloccato', testo: `"${RED_CARDS[id].name}" non ancora`, dettaglio: m });
  }

  if (!acquistabili.size && raggiunta > 0) {
    passi.push({
      tipo: 'info',
      testo: 'Esplora altre aree',
      dettaglio: 'Molti attacchi richiedono una falla scoperta: usa la ricognizione sulle aree che non conosci ancora.',
    });
  }

  const attuale = Math.max(1, raggiunta);
  return {
    fasi: fasi(catena, raggiunta),
    raggiunta,
    titolo: `Sei alla fase ${attuale}: ${PHASE_LABEL[attuale]}`,
    sottotitolo:
      raggiunta === 0
        ? COSA_FA[1]
        : raggiunta >= 7
          ? COSA_FA[7]
          : `Prossima: fase ${raggiunta + 1}, ${PHASE_LABEL[raggiunta + 1]}. ${COSA_FA[raggiunta + 1]}`,
    passi: passi.slice(0, 5),
  };
}

/* ------------------------------------------------------------------ */
/*  Guida per il Blue                                                   */
/* ------------------------------------------------------------------ */

function guidaBlue(v: GameVista): Guida {
  const catena = v.red.catena;
  const raggiunta = faseRaggiunta(catena);
  const passi: PassoGuida[] = [];
  const mano = v.blue.mano ?? [];

  if (v.attaccoInCorso) {
    const a = v.attaccoInCorso;
    passi.push({
      tipo: 'allarme',
      testo: `Attacco in arrivo: ${CAT_LABEL[a.categoria]} forza ${a.punteggio}`,
      dettaglio: `La tua difesa ${CAT_LABEL[a.categoria]} arriva a ${a.difesa}. Puoi aggiungere una carta Risposta della stessa categoria.`,
    });
  }

  // Minacce: categorie degli attacchi già sbloccati dal Red
  const unl = getUnlockedSet(catena);
  const minaccia: Partial<Record<Categoria, number>> = {};
  for (const id of unl) {
    const c = RED_CARDS[id];
    if (c?.categoria && c.phase >= 3) minaccia[c.categoria] = Math.max(minaccia[c.categoria] ?? 0, c.score ?? 0);
  }
  const difesa = (cat: Categoria) => {
    let f = 0;
    let bonus = 0;
    for (const s of v.blue.slot) {
      const b = s.id ? BLUE_CARDS[s.id] : null;
      if (b?.ruolo === 'difesa' && b.categoria === cat) f = Math.max(f, b.score ?? 0);
      if (b?.ruolo === 'supporto' && (b.categoria === null || b.categoria === cat)) bonus++;
    }
    return f > 0 ? f + bonus : 0;
  };
  const scoperte = (Object.entries(minaccia) as [Categoria, number][])
    .filter(([cat, f]) => difesa(cat) < f)
    .sort((a, b) => b[1] - a[1]);
  for (const [cat, f] of scoperte.slice(0, 2)) {
    const utili = mano.filter((id) => BLUE_CARDS[id]?.ruolo === 'difesa' && BLUE_CARDS[id].categoria === cat).map((id) => BLUE_CARDS[id].name);
    passi.push({
      tipo: 'difendi',
      testo: `Scoperto: ${CAT_LABEL[cat]} (attacchi fino a forza ${f}, la tua difesa è ${difesa(cat)})`,
      dettaglio: utili.length ? `In mano hai: ${utili.join(', ')}.` : 'Nessuna difesa di questa categoria in mano: forse al prossimo round.',
    });
  }

  for (const s of Object.values(v.superficie)) {
    if (s.vulnId && s.vulnId !== 'SAFE' && !s.chiusa) {
      const vv = VULNS_BY_SIM_ID[s.vulnId];
      passi.push({ tipo: 'chiudi', testo: `Chiudi la falla in ${s.area}: ${vv?.name ?? s.vulnId}`, dettaglio: vv?.closed_by ? `Si chiude con: ${vv.closed_by}.` : undefined });
      if (passi.length >= 4) break;
    }
  }

  const esplorate = Object.values(v.superficie).filter((s) => s.cubettoRosso && !s.chiusa).map((s) => s.area);
  if (esplorate.length) {
    passi.push({
      tipo: 'info',
      testo: `Il Red ha esplorato: ${esplorate.join(', ')}`,
      dettaglio: 'Lì potrebbe aver trovato una falla. Un Vulnerability Assessment ti dice cosa c\'è.',
    });
  }

  if (!passi.length) {
    passi.push({
      tipo: 'info',
      testo: 'Schiera le prime difese',
      dettaglio: 'All\'inizio i primi attacchi sono quasi sempre phishing e password: copri Persone e Accessi.',
    });
  }

  return {
    fasi: fasi(catena, raggiunta),
    raggiunta,
    titolo: raggiunta === 0 ? 'L\'attaccante non ha ancora agito' : `L'attaccante è alla fase ${raggiunta}: ${PHASE_LABEL[raggiunta]}`,
    sottotitolo:
      raggiunta >= 7
        ? COSA_ASPETTARSI[7]
        : `Prossimo passo probabile (fase ${raggiunta + 1}, ${PHASE_LABEL[raggiunta + 1]}): ${COSA_ASPETTARSI[raggiunta + 1]}`,
    passi: passi.slice(0, 5),
  };
}

export function calcolaGuida(v: GameVista, legal: GameAction[], side: PlayerSide): Guida {
  return side === 'Red' ? guidaRed(v, legal) : guidaBlue(v);
}
