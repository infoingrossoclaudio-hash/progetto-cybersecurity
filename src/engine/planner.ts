import { CondizioneId, modificatoreCondizioni } from './condizioni';
import { AREA_VULN_POOLS, BLUE_CARDS, DANNI_K7, RED_CARDS, RED_CARDS_LIST, THREAT_AGENTS_CONFIG, VULNS_BY_SIM_ID } from './data';
import { getUnlockedSet } from './rules';
import { AREAS, AreaId, Categoria, CATEGORIE, GameAction, GameVista } from './types';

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

/** Difese note a chi interroga il pianificatore: include supporti rivelati e forze osservate nei log di combattimento. */
export function difesaNota(v: GameVista, cat: Categoria, perBlue = v.viewer === 'Blue'): { forza: number; nome: string | null } {
  let best = { forza: 0, nome: null as string | null };
  let bonus = 0;
  for (const s of v.blue.slot) {
    if (!s.id || (!perBlue && !s.rivelata)) continue;
    const b = BLUE_CARDS[s.id];
    if (b.ruolo === 'difesa' && b.categoria === cat && (b.score ?? 0) > best.forza) {
      best = { forza: b.score ?? 0, nome: b.name };
    } else if (b.ruolo === 'supporto' && (b.categoria === null || b.categoria === cat)) {
      bonus += 1;
    }
  }
  if (best.forza > 0) best.forza += bonus;

  // Per il Red: se c'è già una difesa permanente rivelata su questa categoria, inferisce dal log
  // eventuali supporti coperti permanenti (es. Firewall 4 + SIEM coperto = 5), senza scambiare
  // per permanenti i picchi una tantum delle carte Risposta (BR-02/08/09, che vengono scartate).
  if (!perBlue && best.forza > 0 && v.registro?.length) {
    const maxSupportiCoperti = Math.min(2, v.blue.slot.filter((s) => !s.id).length);
    if (maxSupportiCoperti > 0) {
      const catLower = cat.toLowerCase();
      for (const entry of v.registro) {
        if (!entry.title.startsWith('Attacco fermato:')) continue;
        const d = entry.detail.toLowerCase();
        if (!d.includes(`difesa ${catLower}`) && !d.includes(`(${catLower} `)) continue;
        const m = entry.detail.match(/di forza (\d+)/i);
        if (m) {
          const f = Number(m[1]);
          if (f > best.forza && f <= best.forza + maxSupportiCoperti) {
            best = { forza: f, nome: `${best.nome ?? 'difesa'} + supporto` };
          }
        }
      }
    }
  }
  return best;
}

/** Verifica (usando SOLO informazioni visibili al Red) se un attacco di fase >= 3 verrà sicuramente fermato. */
export function attaccoGiaBloccato(
  v: GameVista,
  cardId: string
): { bloccato: boolean; forzaAttacco: number; difesaNotaForza: number; motivo?: string } {
  const c = RED_CARDS[cardId];
  if (!c || c.phase < 3 || !c.categoria) return { bloccato: false, forzaAttacco: 0, difesaNotaForza: 0 };
  if (v.red.bruciateQuestoRound.includes(cardId)) {
    return { bloccato: true, forzaAttacco: 0, difesaNotaForza: 0, motivo: 'già respinta in questo round' };
  }
  const mod = modificatoreCondizioni(v.condizioni ?? [], cardId);
  const xforce = v.red.xforceAttivo && c.requires_vuln ? 1 : 0;
  const forzaAttacco = Math.max(0, (c.score ?? 0) + xforce + mod);
  const dif = difesaNota(v, c.categoria, false);
  if (forzaAttacco <= 0) {
    return { bloccato: true, forzaAttacco, difesaNotaForza: dif.forza, motivo: 'forza azzerata dal profilo della clinica' };
  }
  if (dif.forza >= forzaAttacco) {
    return {
      bloccato: true,
      forzaAttacco,
      difesaNotaForza: dif.forza,
      motivo: `${dif.nome ?? `difesa ${c.categoria}`} (forza ${dif.forza}) ferma questo attacco (forza ${forzaAttacco})`,
    };
  }
  return { bloccato: false, forzaAttacco, difesaNotaForza: dif.forza };
}

/** Elenco compatto delle difese Blue già note al Red (slot rivelati + log di combattimento) per il contesto LLM. */
export function riepilogoDifeseNoteRed(v: GameVista): string[] {
  const out: string[] = [];
  for (const cat of CATEGORIE) {
    const d = difesaNota(v, cat, false);
    if (d.forza > 0) out.push(`${cat} >= ${d.forza} (${d.nome ?? 'difesa osservata'})`);
  }
  return out;
}

function attacchiFermatiNelLog(v: GameVista): Map<string, number> {
  const counts = new Map<string, number>();
  for (const entry of v.registro ?? []) {
    if (!entry.title.startsWith('Attacco fermato:')) continue;
    const name = entry.title.slice('Attacco fermato:'.length).trim().toLowerCase();
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return counts;
}

function valuta(v: GameVista, cardId: string, cond: readonly CondizioneId[], perBlue: boolean): Valutazione {
  const c = RED_CARDS[cardId];
  const note: string[] = [];
  let rischio = 0;
  const falle = falleNote(v);

  if (!perBlue && v.red.bruciateQuestoRound.includes(cardId)) {
    return { ok: false, forza: null, rischio: 0, note: ['già respinta in questo round'] };
  }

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
  // Se questa carta è già stata fermata in precedenza, penalizza fortemente per spingere a variare strategia
  if (!perBlue) {
    const fermate = attacchiFermatiNelLog(v).get(c.name.toLowerCase()) ?? 0;
    if (fermate > 0) {
      rischio += fermate * 6;
      note.push(`già bloccato ${fermate}x in precedenza: valuta un altro vettore`);
    }
  }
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
  // Penalizza scorciatoie irrealistiche Fase 1 -> Fase 7 rispetto a Kill Chain multi-stadio
  const hasMidPhases = passi.some((p) => p.fase >= 2 && p.fase <= 6);
  const shortcutPenalty = !hasMidPhases && passi.length <= 2 ? 14 : 0;
  const punteggio = punti * 6 - costo - rischio * 1.5 - passi.filter((p) => !p.fatto).length * 0.5 - shortcutPenalty;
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

  // Punti di partenza: carte già sbloccate (non ancora fatte, incluse K7 non ancora completate) e strumenti K1.
  const inizi = new Set<string>();
  for (const id of sbloccate) if (!catena.includes(id)) inizi.add(id);
  for (const c of RED_CARDS_LIST) if (c.phase === 1) inizi.add(c.id);

  const risultati: Percorso[] = [];
  const visita = (percorso: string[]) => {
    const ultimo = RED_CARDS[percorso[percorso.length - 1]];
    if (ultimo.phase === 7) {
      if (catena.includes(ultimo.id)) return; // K7 già eseguita: non riproporla
      // Il percorso mostra anche la parte di catena già fatta che porta qui
      const p = costruisciPercorso(v, [...prefissoFatto(catena, percorso[0]), ...percorso], cond, perBlue);
      if (p) risultati.push(p);
      return;
    }
    if (percorso.length >= MAX_PASSI) return;
    for (const u of ultimo.unlocks) {
      if (percorso.includes(u)) continue;
      if (catena.includes(u)) continue;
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
  // Categorie su cui il Red sa già che il Blue ha difese forti (evita di insistere su un vettore blindato)
  const categorieBlindate = new Set<Categoria>();
  if (!perBlue) {
    for (const cat of CATEGORIE) {
      if (difesaNota(v, cat, false).forza >= 3) categorieBlindate.add(cat);
    }
  }
  const normTools = (hexStrikeTools ?? [])
    .map((t) => t.trim().toLowerCase().split(/[\s(:-]/)[0])
    .filter((t) => {
      const hint = HEXSTRIKE_TOOL_HINTS[t];
      if (!hint) return false;
      // Se tutte le categorie del tool sono già blindate dal Blue, non spingere più quel vettore
      if (!perBlue && hint.categorie.length > 0 && hint.categorie.every((c) => categorieBlindate.has(c))) return false;
      return true;
    });

  const tutti = enumeraPercorsi(v, v.condizioni ?? [], perBlue)
    .map((p) => {
      // Bonus dinamico se il percorso continua carte già giocate nella catena o sfrutta falle già note
      const fatti = p.passi.filter((x) => x.fatto || catenaSet.has(x.cardId)).length;
      const bonusDinamico = fatti * 2.5 + (v.red.catena.length === 0 ? hashSeedVista(v, p) * 2.2 : 0);

      // Penalizza i percorsi i cui passi residui toccano categorie già blindate da difese note del Blue
      let penalitaBlindate = 0;
      if (!perBlue && categorieBlindate.size > 0) {
        const passiResiduiBlindati = p.passi.filter((x) => !x.fatto && x.categoria && categorieBlindate.has(x.categoria)).length;
        penalitaBlindate = passiResiduiBlindati * 4.5;
      }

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
          const catHit = hint.categorie.some((cat) => pathCats.has(cat) && !categorieBlindate.has(cat));
          if (cardHit || catHit) {
            hexBonus += cardHit ? 1.6 : 0.9;
            if (!matchedTools.includes(t)) matchedTools.push(t);
          }
        }
        hexBonus = Math.min(3.5, hexBonus);
      }

      return {
        ...p,
        punteggio: Math.round((p.punteggio + bonusDinamico + hexBonus - penalitaBlindate) * 100) / 100,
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

export interface HexStrikeStepInput {
  tool: string;
  outcome?: string;
  prob: number;
}

export interface HexStrikeCardSuggestion {
  cardId: string;
  fase: number;
  label: string;
  explain: string;
  probPct: number;
  tool?: string;
  giocabileOra: boolean;
  bloccataFaseTurno: boolean;
}

const HEXSTRIKE_RECON_META: Record<string, { cardId: string; label: string; explain: string }> = {
  nmap: {
    cardId: 'K1-09',
    label: 'K1-09 Nmap (Scansione porte & servizi)',
    explain: 'Scansiona porte TCP aperte e versioni dei servizi esposti (es. Apache/PHP) per individuare superfici vulnerabili.',
  },
  httpx: {
    cardId: 'K1-02',
    label: 'K1-02 theHarvester / Ricognizione HTTP',
    explain: 'Rileva endpoint web attivi, header HTTP e tecnologie server (equivalente alle carte di ricognizione Web).',
  },
  katana: {
    cardId: 'K1-10',
    label: 'K1-10 Dirb (Crawling & enumerazione directory)',
    explain: 'Mappa pagine nascoste, directory amministrative (/admin, /backup) e form di login sul portale clinico.',
  },
  dirb: {
    cardId: 'K1-10',
    label: 'K1-10 Dirb (Enumerazione directory web)',
    explain: 'Cerca percorsi e file non linkati pubblicamente sul server web bersaglio.',
  },
  gobuster: {
    cardId: 'K1-10',
    label: 'K1-10 Dirb (Enumerazione directory web)',
    explain: 'Scopre endpoint nascosti sul web server mediante dizionario.',
  },
  ffuf: {
    cardId: 'K1-10',
    label: 'K1-10 Dirb (Fuzzing & directory web)',
    explain: 'Individua risorse web non protette o parametri esposti.',
  },
  nikto: {
    cardId: 'K1-12',
    label: 'K1-12 Nikto (Analisi vulnerabilità web)',
    explain: 'Verifica configurazioni errate di Apache, file sensibili esposti e header di sicurezza mancanti.',
  },
  wpscan: {
    cardId: 'K1-11',
    label: 'K1-11 WPScan (Analisi CMS & plugin)',
    explain: 'Controlla versioni obsolete o plugin vulnerabili sul portale applicativo.',
  },
  sqlmap: {
    cardId: 'K4-03',
    label: 'K4-03 SQL Injection (Accesso database)',
    explain: 'Sfrutta input non sanificati (es. pagina referti) per estrarre dati dal database.',
  },
  hydra: {
    cardId: 'K4-05',
    label: 'K4-05 Credential stuffing (Brute-force login)',
    explain: 'Testa combinazioni di credenziali contro il portale di accesso.',
  },
};

function normHexProb(prob: number): number {
  return Math.max(5, Math.min(99, Math.round(prob <= 1 ? prob * 100 : prob)));
}

function toolKey(tool: string): string {
  return tool.trim().toLowerCase().split(/[\s(:-]/)[0];
}

/**
 * Adatta i consigli di HexStrike alla fase reale della Kill Chain del Red:
 * - prima della fase 1 (catena vuota): propone le ricognizioni K1 mappate dai tool HexStrike;
 * - dopo la fase 1 (catena non vuota): avanza dinamicamente alle carte K2–K7 coerenti con i percorsi
 *   pianificati e le mosse sbloccate, evitando di riproporre mosse di fase 1 già superate.
 */
export function suggerimentiHexStrike(
  v: GameVista,
  legal: readonly GameAction[],
  steps: readonly HexStrikeStepInput[],
  percorsi: { principale: Percorso | null; alternativo: Percorso | null }
): HexStrikeCardSuggestion[] {
  const legalCardIds = new Set<string>();
  for (const a of legal) {
    if (a.type === 'RED_USA_K1' || a.type === 'RED_COMPRA') legalCardIds.add(a.cardId);
  }

  const maxChainPhase = v.red.catena.reduce((mx, id) => Math.max(mx, RED_CARDS[id]?.phase ?? 0), 0);
  const baseProb = steps.length ? normHexProb(steps[0].prob) : 65;

  // Fino a quando il Red non ha ancora giocato la fase 1, mostra le ricognizioni K1 di HexStrike
  if (maxChainPhase === 0) {
    const out: HexStrikeCardSuggestion[] = [];
    const seen = new Set<string>();
    for (const s of steps) {
      const k = toolKey(s.tool);
      const meta = HEXSTRIKE_RECON_META[k] ?? {
        cardId: 'K1-09',
        label: `K1-09 Nmap (equivalente a ${s.tool})`,
        explain: 'Sonda di ricognizione attiva sulla superficie esposta del bersaglio.',
      };
      if (seen.has(meta.cardId)) continue;
      seen.add(meta.cardId);
      const c = RED_CARDS[meta.cardId];
      out.push({
        cardId: meta.cardId,
        fase: c?.phase ?? 1,
        label: meta.label,
        explain: meta.explain,
        probPct: normHexProb(s.prob),
        tool: s.tool,
        giocabileOra: legalCardIds.has(meta.cardId),
        bloccataFaseTurno: false,
      });
      if (out.length >= 4) break;
    }
    return out;
  }

  // Dopo la fase 1: seleziona carte di fase >= 2 coerenti con i percorsi e la frontiera sbloccata
  const candidates: string[] = [];
  const pushCand = (cid: string) => {
    const c = RED_CARDS[cid];
    if (!c || c.phase < 2) return;
    if (v.red.catena.includes(cid) && c.phase < 7) return;
    if (attaccoGiaBloccato(v, cid).bloccato) return;
    if (!candidates.includes(cid)) candidates.push(cid);
  };

  for (const p of [percorsi.principale, percorsi.alternativo]) {
    if (!p) continue;
    const nextStep = p.passi.find((x) => !x.fatto && x.fase >= 2);
    if (nextStep) pushCand(nextStep.cardId);
  }

  // Aggiungi eventuali carte K2-K7 giocabili subito in questo turno
  const legalPhase2Plus = legal
    .filter((a): a is Extract<GameAction, { type: 'RED_COMPRA' }> => a.type === 'RED_COMPRA')
    .map((a) => RED_CARDS[a.cardId])
    .filter((c): c is NonNullable<typeof c> => Boolean(c && c.phase >= 2))
    .sort((a, b) => b.phase - a.phase || a.cost - b.cost);
  for (const c of legalPhase2Plus) pushCand(c.id);

  // Aggiungi la frontiera sbloccata (utile subito dopo K1 quando K2 è bloccata fino al turno dopo)
  const unlocked = [...getUnlockedSet(v.red.catena)]
    .map((id) => RED_CARDS[id])
    .filter((c): c is NonNullable<typeof c> => Boolean(c && c.phase >= 2 && (!v.red.catena.includes(c.id) || c.phase === 7)))
    .sort((a, b) => a.phase - b.phase || a.cost - b.cost);
  for (const c of unlocked) pushCand(c.id);

  if (candidates.length > 0) {
    return candidates.slice(0, 3).map((cid, idx) => {
      const c = RED_CARDS[cid];
      // Cerca eventuale tool HexStrike allineato per carta o categoria
      let matchedStep: HexStrikeStepInput | undefined;
      for (const s of steps) {
        const hint = HEXSTRIKE_TOOL_HINTS[toolKey(s.tool)];
        if (!hint) continue;
        if (hint.cardIds.includes(cid) || (c.categoria && hint.categorie.includes(c.categoria))) {
          matchedStep = s;
          break;
        }
      }
      const giocabileOra = legalCardIds.has(cid);
      const bloccataFaseTurno = !giocabileOra && v.red.faseGiocataQuestoRound !== null && v.red.faseGiocataQuestoRound !== c.phase;
      const probPct = matchedStep ? normHexProb(matchedStep.prob) : Math.max(35, baseProb - idx * 6);
      const baseDesc = c.effect || c.description || `Avanza alla fase K${c.phase} della Kill Chain.`;
      const explain = matchedStep
        ? `${baseDesc} (Allineata a ${matchedStep.tool} su bersaglio)`
        : baseDesc;
      return {
        cardId: cid,
        fase: c.phase,
        label: `${c.id} ${c.name}`,
        explain,
        probPct,
        tool: matchedStep?.tool,
        giocabileOra,
        bloccataFaseTurno,
      };
    });
  }

  // Fallback estremo: nessuna carta fase >= 2 sbloccata/raggiungibile -> propone K1 non ancora usata
  const fallback: HexStrikeCardSuggestion[] = [];
  for (const s of steps) {
    const meta = HEXSTRIKE_RECON_META[toolKey(s.tool)];
    if (!meta || v.red.catena.includes(meta.cardId)) continue;
    if (fallback.some((x) => x.cardId === meta.cardId)) continue;
    fallback.push({
      cardId: meta.cardId,
      fase: 1,
      label: meta.label,
      explain: `${meta.explain} (Necessaria nuova ricognizione per aprire un altro ramo)`,
      probPct: normHexProb(s.prob),
      tool: s.tool,
      giocabileOra: legalCardIds.has(meta.cardId),
      bloccataFaseTurno: v.red.faseGiocataQuestoRound !== null && v.red.faseGiocataQuestoRound !== 1,
    });
    if (fallback.length >= 2) break;
  }
  return fallback;
}
