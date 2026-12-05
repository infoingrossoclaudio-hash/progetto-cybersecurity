import { CondizioneId, modificatoreCondizioni } from './condizioni';
import { AREA_VULN_POOLS, BLUE_CARDS, DANNI_K7, RED_CARDS, RED_CARDS_LIST, THREAT_AGENTS_CONFIG, VULNS_BY_SIM_ID } from './data';
import { getUnlockedSet } from './rules';
import { AREAS, AreaId, Categoria, GameVista } from './types';

/**
 * Pianificatore della Kill Chain usato dall'AI Coach.
 * Cerca nell'albero delle carte Red i percorsi completi fino a un'azione finale (K7),
 * usando SOLO le informazioni della vista di chi chiede (niente informazioni nascoste).
 *
 * - Red: "dove posso arrivare e come", con un percorso principale e uno alternativo
 *   che entra da un'altra parte (nessun attacco in comune).
 * - Blue: "da dove arriverà probabilmente il Red" e in quale passo conviene fermarlo.
 */

export interface PassoPercorso {
  cardId: string;
  fase: number;
  nome: string;
  categoria: Categoria | null;
  /** Forza prevista (con i punti forti/deboli noti della clinica). Null per K1/K2. */
  forza: number | null;
  costo: number;
  /** Già nella catena del Red. */
  fatto: boolean;
  /** Avvisi: falla da verificare, punto forte della clinica, difesa nota... */
  note: string[];
  /** Solo per il Blue: difesa già schierata che copre il passo (nome) o null. */
  copertoDa?: string | null;
}

export interface Percorso {
  passi: PassoPercorso[];
  obiettivo: string;
  puntiObiettivo: number;
  costoRestante: number;
  roundStimati: number;
  rischio: 'basso' | 'medio' | 'alto';
  /** Categorie degli attacchi (fasi 3-7) toccate dal percorso. */
  categorie: Categoria[];
  punteggio: number;
  /** Tool reali di HexStrike AI che hanno orientato/confermato questo percorso (se il lab è online). */
  guidatoDaHexStrike?: string[];
}

/** Mappa tool reali di HexStrike AI -> carte e categorie BREACH per pesare la Kill Chain. */
const HEXSTRIKE_TOOL_HINTS: Record<string, { cardIds: string[]; categorie: Categoria[] }> = {
  nmap: { cardIds: ['K1-09'], categorie: ['RETE'] },
  httpx: { cardIds: ['K1-02', 'K1-11'], categorie: ['WEB'] },
  katana: { cardIds: ['K1-10'], categorie: ['WEB'] },
  dirb: { cardIds: ['K1-10'], categorie: ['WEB'] },
  gobuster: { cardIds: ['K1-10'], categorie: ['WEB'] },
  ffuf: { cardIds: ['K1-10'], categorie: ['WEB'] },
  nikto: { cardIds: ['K1-12'], categorie: ['WEB'] },
  wpscan: { cardIds: ['K1-11'], categorie: ['WEB'] },
  sqlmap: { cardIds: ['K4-03', 'K3-03'], categorie: ['WEB', 'DATI'] },
  hydra: { cardIds: ['K4-05'], categorie: ['ACCESSI'] },
};

export interface PianoBlue {
  /** Primo passo del percorso non ancora coperto da una difesa sufficiente. */
  passoDaFermare: PassoPercorso | null;
  /** Carta in mano che lo fermerebbe (id) o null. */
  cartaConsigliata: string | null;
}

interface Valutazione {
  ok: boolean;
  forza: number | null;
  rischio: number;
  note: string[];
  copertoDa?: string | null;
}

const MAX_PASSI = 8;

function falleNote(v: GameVista): { aperte: Set<string>; chiuse: Set<string>; ignote: number } {
  const aperte = new Set<string>();
  const chiuse = new Set<string>();
  let ignote = 0;
  for (const a of AREAS) {
    const s = v.superficie[a];
    if (s.vulnId === null) ignote += s.chiusa ? 0 : 1;
    else if (s.chiusa) chiuse.add(s.vulnId);
    else if (s.vulnId !== 'SAFE') aperte.add(s.vulnId);
  }
  return { aperte, chiuse, ignote };
}

/** Probabilità che almeno una delle falle richieste ci sia, guardando solo le aree non ancora esplorate. */
function probFalla(v: GameVista, test: (vulnId: string) => boolean): number {
  let nessuna = 1;
  for (const a of AREAS) {
    const s = v.superficie[a];
    if (s.vulnId !== null || s.chiusa) continue;
    const pool = AREA_VULN_POOLS[a as AreaId];
    nessuna *= 1 - pool.filter(test).length / pool.length;
  }
  return 1 - nessuna;
}

/** Penalità per un passo che dipende da una falla non ancora scoperta: più è improbabile, più pesa. */
function rischioFalla(p: number): number {
  return 2 + (1 - p) * 10;
}

/** Difese note a chi interroga il pianificatore: per il Red è una black box (solo slot già rivelati in combattimento). */
function difesaNota(v: GameVista, cat: Categoria, perBlue: boolean): { forza: number; nome: string | null } {
  let best = { forza: 0, nome: null as string | null };
  for (const s of v.blue.slot) {
    if (!s.id || (!perBlue && !s.rivelata)) continue;
    const b = BLUE_CARDS[s.id];
    if (b.ruolo === 'difesa' && b.categoria === cat && (b.score ?? 0) > best.forza) best = { forza: b.score ?? 0, nome: b.name };
  }
  return best;
}

function valuta(v: GameVista, cardId: string, cond: readonly CondizioneId[], perBlue: boolean): Valutazione {
  const c = RED_CARDS[cardId];
  const note: string[] = [];
  let rischio = 0;
  const falle = falleNote(v);

  if (Array.isArray(c.requires_vuln) && c.requires_vuln.length) {
    if (c.requires_vuln.some((x) => falle.aperte.has(x))) {
      // falla nota e aperta
    } else if (c.requires_vuln.every((x) => falle.chiuse.has(x)) || falle.ignote === 0) {
      return { ok: false, forza: null, rischio: 0, note: ['falla assente o chiusa'] };
    } else {
      const req = c.requires_vuln;
      const p = probFalla(v, (x) => req.includes(x));
      if (p === 0) return { ok: false, forza: null, rischio: 0, note: ['falla assente'] };
      const nomi = req.map((x) => VULNS_BY_SIM_ID[x]?.name ?? x).join(' o ');
      note.push(`serve la falla "${nomi}" (probabilità ${Math.round(p * 100)}%): prima va scoperta con la ricognizione`);
      rischio += rischioFalla(p);
    }
  }
  if (c.requires_vuln === 'SEVERE') {
    const severa = [...falle.aperte].some((x) => {
      const sev = VULNS_BY_SIM_ID[x]?.severity;
      return sev === 'Alta' || sev === 'Critica';
    });
    if (!severa) {
      const p = probFalla(v, (x) => {
        const sev = VULNS_BY_SIM_ID[x]?.severity;
        return sev === 'Alta' || sev === 'Critica';
      });
      if (p === 0) return { ok: false, forza: null, rischio: 0, note: ['nessuna falla grave'] };
      note.push(`serve una falla grave ancora da scoprire (probabilità ${Math.round(p * 100)}%)`);
      rischio += rischioFalla(p);
    }
  }
  if (cardId === 'K7-07') return { ok: false, forza: null, rischio: 0, note: [] };

  if (c.phase < 3) return { ok: true, forza: null, rischio, note };

  const mod = modificatoreCondizioni(cond, cardId);
  const forza = Math.max(0, (c.score ?? 0) + mod);
  if (mod < 0) note.push(`punto forte della clinica: forza ${mod}`);
  if (mod > 0) note.push(`punto debole della clinica: forza +${mod}`);
  if (forza <= 0) return { ok: false, forza, rischio: 0, note: [...note, 'non ha effetto su questa clinica'] };

  const dif = difesaNota(v, c.categoria!, perBlue);
  let copertoDa: string | null = null;
  if (perBlue) {
    // Il Blue vede tutte le sue difese: segna il passo come coperto, ma non lo esclude
    // (il Red non sa che c'è quella difesa e potrebbe provarci comunque).
    if (dif.forza >= forza) copertoDa = dif.nome;
  } else if (dif.forza >= forza) {
    return { ok: false, forza, rischio: 0, note: [...note, `${dif.nome} lo ferma`] };
  }
  // Più la forza è bassa, più è probabile che una difesa coperta la fermi
  rischio += Math.max(0, 5 - forza) * 0.8;
  return { ok: true, forza, rischio, note, copertoDa };
}

function costruisciPercorso(v: GameVista, ids: string[], cond: readonly CondizioneId[], perBlue: boolean): Percorso | null {
  const passi: PassoPercorso[] = [];
  let costo = 0;
  let rischio = 0;
  for (const id of ids) {
    const c = RED_CARDS[id];
    const fatto = v.red.catena.includes(id);
    const val = fatto ? { ok: true, forza: null, rischio: 0, note: [] as string[] } : valuta(v, id, cond, perBlue);
    if (!val.ok) return null;
    if (!fatto) {
      costo += c.cost;
      rischio += val.rischio;
    }
    passi.push({
      cardId: id,
      fase: c.phase,
      nome: c.name,
      categoria: c.categoria,
      forza: fatto ? null : val.forza,
      costo: c.cost,
      fatto,
      note: val.note,
      copertoDa: perBlue ? (val.copertoDa ?? null) : undefined,
    });
  }
  const finale = RED_CARDS[ids[ids.length - 1]];
  const punti = finale.effect_code ? DANNI_K7[finale.effect_code].punti : 1;
  const risorseRound = Math.max(1, THREAT_AGENTS_CONFIG[v.threatAgent].resources);
  const fasiDaFare = new Set(passi.filter((p) => !p.fatto).map((p) => p.fase)).size;
  const roundStimati = Math.max(1, fasiDaFare, Math.ceil(Math.max(0, costo - v.red.risorse) / risorseRound) + 1);
  const categorie = [...new Set(passi.filter((p) => p.fase >= 3 && p.categoria).map((p) => p.categoria!))];
  const punteggio = punti * 6 - costo - rischio * 1.5 - passi.filter((p) => !p.fatto).length * 0.5;
  return {
    passi,
    obiettivo: finale.id,
    puntiObiettivo: punti,
    costoRestante: costo,
    roundStimati,
    rischio: rischio < 4 ? 'basso' : rischio < 9 ? 'medio' : 'alto',
    categorie,
    punteggio,
  };
}

/** Tutti i percorsi possibili dalla posizione attuale fino a una carta K7. */
function enumeraPercorsi(v: GameVista, cond: readonly CondizioneId[], perBlue: boolean): Percorso[] {
  const catena = v.red.catena;
  const sbloccate = getUnlockedSet(catena);

  // Punti di partenza: carte già sbloccate (non ancora fatte) e strumenti K1.
  // I K1 già usati restano "fatti" ma permettono di ripartire dai loro sblocchi.
  const inizi = new Set<string>();
  for (const id of sbloccate) if (!catena.includes(id) || RED_CARDS[id].phase === 7) inizi.add(id);
  for (const c of RED_CARDS_LIST) if (c.phase === 1) inizi.add(c.id);

  const risultati: Percorso[] = [];
  const visita = (percorso: string[]) => {
    const ultimo = RED_CARDS[percorso[percorso.length - 1]];
    if (ultimo.phase === 7) {
      // Il percorso mostra anche la parte di catena già fatta che porta qui
      const p = costruisciPercorso(v, [...prefissoFatto(catena, percorso[0]), ...percorso], cond, perBlue);
      if (p) risultati.push(p);
      return;
    }
    if (percorso.length >= MAX_PASSI) return;
    for (const u of ultimo.unlocks) {
      if (percorso.includes(u)) continue;
      if (catena.includes(u) && RED_CARDS[u].phase < 7) continue;
      visita([...percorso, u]);
    }
  };
  for (const id of inizi) visita([id]);
  return risultati;
}

/** Le carte già in catena che sbloccano (direttamente o no) la carta di partenza, nell'ordine giocato. */
function prefissoFatto(catena: string[], primo: string): string[] {
  const serve = new Set<string>([primo]);
  for (let i = catena.length - 1; i >= 0; i--) {
    const id = catena[i];
    if (RED_CARDS[id].unlocks.some((u) => serve.has(u))) serve.add(id);
  }
  return catena.filter((id) => serve.has(id) && id !== primo);
}

function attacchi(p: Percorso): Set<string> {
  return new Set(p.passi.filter((x) => !x.fatto && x.fase >= 3 && x.fase < 7).map((x) => x.cardId));
}

function hashSeedVista(v: GameVista, p: Percorso): number {
  // Variabilità deterministica basata su superficie scoperta, condizioni note, pazienti e id del percorso
  const sig = [
    ...Object.entries(v.superficie).map(([a, s]) => `${a}:${s.vulnId ?? (s.chiusa ? 'X' : '?')}`),
    ...(v.condizioni ?? []),
    p.passi[0]?.cardId ?? '',
    p.obiettivo,
  ].join('|');
  let h = 2166136261;
  for (let i = 0; i < sig.length; i++) {
    h ^= sig.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

/** Percorso principale + alternativo (opzionalmente orientati dai tool reali di HexStrike AI). */
export function pianificaPercorsi(
  v: GameVista,
  hexStrikeTools?: readonly string[]
): { principale: Percorso | null; alternativo: Percorso | null } {
  const perBlue = v.viewer === 'Blue';
  const catenaSet = new Set(v.red.catena);
  const normTools = (hexStrikeTools ?? [])
    .map((t) => t.trim().toLowerCase().split(/[\s(:-]/)[0])
    .filter((t) => Boolean(HEXSTRIKE_TOOL_HINTS[t]));

  const tutti = enumeraPercorsi(v, v.condizioni ?? [], perBlue)
    .map((p) => {
      // Bonus dinamico se il percorso continua carte già giocate nella catena o sfrutta falle già note
      const fatti = p.passi.filter((x) => x.fatto || catenaSet.has(x.cardId)).length;
      const bonusDinamico = fatti * 2.5 + (v.red.catena.length === 0 ? hashSeedVista(v, p) * 2.2 : 0);

      // Integrazione HexStrike AI: se il server reale consiglia tool compatibili con questo percorso,
      // il planner deterministico ne alza la priorità garantendo sempre il 100% di legalità delle regole.
      let hexBonus = 0;
      const matchedTools: string[] = [];
      if (normTools.length > 0) {
        const pathIds = new Set(p.passi.map((x) => x.cardId));
        const pathCats = new Set(p.categorie);
        for (const t of normTools) {
          const hint = HEXSTRIKE_TOOL_HINTS[t];
          if (!hint) continue;
          const cardHit = hint.cardIds.some((id) => pathIds.has(id));
          const catHit = hint.categorie.some((cat) => pathCats.has(cat));
          if (cardHit || catHit) {
            hexBonus += cardHit ? 1.6 : 0.9;
            if (!matchedTools.includes(t)) matchedTools.push(t);
          }
        }
        hexBonus = Math.min(3.5, hexBonus);
      }

      return {
        ...p,
        punteggio: Math.round((p.punteggio + bonusDinamico + hexBonus) * 100) / 100,
        guidatoDaHexStrike: matchedTools.length > 0 ? matchedTools : undefined,
      };
    })
    .sort((a, b) => b.punteggio - a.punteggio);
  const principale = tutti[0] ?? null;
  if (!principale) return { principale: null, alternativo: null };
  const usati = attacchi(principale);
  const disgiunto = tutti.find((p) => p !== principale && [...attacchi(p)].every((id) => !usati.has(id)) && p.categorie.join() !== principale.categorie.join());
  const diverso =
    disgiunto ??
    tutti.find((p) => p !== principale && [...attacchi(p)].every((id) => !usati.has(id))) ??
    tutti.find((p) => p !== principale && p.obiettivo !== principale.obiettivo);
  return { principale, alternativo: diverso ?? null };
}

export interface DifesaConsigliata {
  passo: PassoPercorso;
  percorso: 'A' | 'B';
  cartaInMano: string | null;
}

/** Per il Blue: path di difesa multiplo fino a 4 priorità sui percorsi A e B. */
export function pianoDifesaMultiplo(v: GameVista, p1: Percorso | null, p2: Percorso | null): DifesaConsigliata[] {
  const mano = v.blue.mano ?? [];
  const out: DifesaConsigliata[] = [];
  const visti = new Set<string>();
  const aggiungi = (p: Percorso | null, label: 'A' | 'B') => {
    if (!p) return;
    for (const passo of p.passi) {
      if (passo.fatto || passo.fase < 3 || !passo.categoria || passo.forza === null || passo.copertoDa) continue;
      if (visti.has(passo.cardId)) continue;
      visti.add(passo.cardId);
      const carta = mano
        .filter((id) => {
          const b = BLUE_CARDS[id];
          return b.ruolo === 'difesa' && b.categoria === passo.categoria && (b.score ?? 0) >= (passo.forza ?? 0);
        })
        .sort((a, b) => BLUE_CARDS[a].cost - BLUE_CARDS[b].cost)[0];
      out.push({ passo, percorso: label, cartaInMano: carta ?? null });
      if (out.length >= 4) return;
    }
  };
  aggiungi(p1, 'A');
  if (out.length < 4) aggiungi(p2, 'B');
  return out;
}

/** Per il Blue: dove conviene fermare il percorso previsto e con quale carta della mano. */
export function pianoBlue(v: GameVista, p: Percorso | null): PianoBlue {
  if (!p) return { passoDaFermare: null, cartaConsigliata: null };
  const mano = v.blue.mano ?? [];
  for (const passo of p.passi) {
    if (passo.fatto || passo.fase < 3 || !passo.categoria || passo.forza === null || passo.copertoDa) continue;
    const carta = mano
      .filter((id) => {
        const b = BLUE_CARDS[id];
        return b.ruolo === 'difesa' && b.categoria === passo.categoria && (b.score ?? 0) >= (passo.forza ?? 0);
      })
      .sort((a, b) => BLUE_CARDS[a].cost - BLUE_CARDS[b].cost)[0];
    return { passoDaFermare: passo, cartaConsigliata: carta ?? null };
  }
  return { passoDaFermare: null, cartaConsigliata: null };
}

/** Riga compatta per l'LLM: "K1-03 OSINT > K2-06 Deepfake > K3-07 Deepfake del direttore (PERSONE 4) > ...". */
export function percorsoInBreve(p: Percorso | null): string {
  if (!p) return '';
  return p.passi
    .filter((x) => !x.fatto)
    .map((x) => `${x.cardId} ${x.nome}${x.forza !== null ? ` (${x.categoria} ${x.forza})` : ''}`)
    .join(' > ');
}
