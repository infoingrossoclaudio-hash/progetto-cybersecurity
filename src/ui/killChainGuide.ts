import { BLUE_CARDS, RED_CARDS, RED_CARDS_LIST, THREAT_AGENTS_CONFIG, VULNS_BY_SIM_ID } from '../engine/data';
import type { GameAction, GameVista, PlayerSide, TraceId } from '../engine/types';
import { CLUE_LABEL, PHASE_LABEL, TRACE_LABEL } from './glossary';

/**
 * Guida laterale alla Kill Chain: a che fase si trova l'attacco e quali sono i prossimi passi,
 * calcolati dalla vista del giocatore (nessuna informazione nascosta).
 */

export type StatoFase = 'fatta' | 'saltata' | 'attuale' | 'prossima' | 'futura';

export interface FaseGuida {
  n: number;
  nome: string;
  stato: StatoFase;
  /** Nomi delle carte giocate in questa fase. */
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
  /** Fase raggiunta (0 = nessuna carta giocata). */
  raggiunta: number;
  titolo: string;
  sottotitolo: string;
  passi: PassoGuida[];
}

/** Cosa succede in ogni fase, in una riga. */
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
  1: 'Sta studiando la clinica. Gli strumenti passivi non si vedono, Nmap e scanner web sì.',
  2: 'Sta preparando l\'arma fuori dalla rete: non lascia tracce, puoi solo prevenire.',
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
    else if (n < raggiunta) stato = carte.length ? 'fatta' : 'saltata';
    else if (n === raggiunta) stato = 'attuale';
    else if (n === raggiunta + 1) stato = 'prossima';
    return { n, nome: PHASE_LABEL[n], stato, carte };
  });
}

/** Carte che sbloccano una data carta. */
function chiSblocca(cardId: string): string[] {
  return RED_CARDS_LIST.filter((c) => c.unlocks.includes(cardId)).map((c) => c.name);
}

/** Strumenti K1 che danno un certo indizio. */
function chiDaIndizio(clue: string): string[] {
  return RED_CARDS_LIST.filter((c) => c.gains.includes(clue as never)).map((c) => c.name);
}

/** Motivo esteso per cui il Red non può giocare una carta, con il suggerimento per sbloccarla. */
function motivoBlocco(v: GameVista, cardId: string): string {
  const c = RED_CARDS[cardId];
  if (!c) return 'Non disponibile.';
  if (c.phase > 1 && !v.red.catena.some((id) => RED_CARDS[id]?.unlocks.includes(cardId))) {
    const da = chiSblocca(cardId).slice(0, 3);
    return da.length ? `Prima devi giocare una di queste: ${da.join(', ')}.` : 'Serve una fase precedente.';
  }
  const manca = c.requires_clues.find((cl) => !v.red.indizi.includes(cl));
  if (manca) {
    const da = chiDaIndizio(manca).slice(0, 3);
    return `Ti manca l'indizio ${CLUE_LABEL[manca]}${da.length ? `: lo ottieni con ${da.join(', ')}` : ''}.`;
  }
  if (c.requires_vuln === 'SEVERE') return 'Serve una falla grave già scoperta: esplora le aree con la ricognizione.';
  if (Array.isArray(c.requires_vuln) && c.requires_vuln.length) {
    const nomi = c.requires_vuln.map((id) => VULNS_BY_SIM_ID[id]?.name ?? id);
    const trovataDa = VULNS_BY_SIM_ID[c.requires_vuln[0]]?.found_by;
    return `Serve questa falla, scoperta e ancora aperta: ${nomi.join(' oppure ')}${trovataDa ? `. Si trova con: ${trovataDa}` : ''}.`;
  }
  const cfg = THREAT_AGENTS_CONFIG[v.threatAgent];
  if (c.phase >= 3 && v.red.attacchiFattiQuestoRound >= cfg.maxAttacks) return 'Hai già fatto tutti gli attacchi di questo round.';
  return 'Non hai abbastanza risorse in questo round.';
}

/* ------------------------------------------------------------------ */
/*  Guida per il Red                                                    */
/* ------------------------------------------------------------------ */

function guidaRed(v: GameVista, legal: GameAction[]): Guida {
  const catena = v.red.catena;
  const raggiunta = faseRaggiunta(catena);
  const passi: PassoGuida[] = [];
  const mano = v.red.mano ?? [];

  // L'Insider è già dentro: parte con un accesso di fase 4 e tre indizi
  if (v.threatAgent === 'Insider') {
    passi.push({
      tipo: 'info',
      testo: 'Sei un Insider: parti già dalla fase 4',
      dettaglio:
        'Sei un dipendente scontento: hai già un account valido e conosci personale, spazi e password. Per questo le fasi 1-3 sono saltate. Ogni tuo attacco però lascia la traccia Accessi, perché usi il tuo account.',
    });
  }

  const giocabili = new Set(legal.filter((a) => a.type === 'RED_GIOCA_CARTA').map((a) => (a as { handIndex: number }).handIndex));
  const inMano = mano.map((id, i) => ({ id, i, c: RED_CARDS[id] })).filter((x) => x.c);

  // 1. Carte giocabili adesso, dalla fase più avanzata
  inMano
    .filter((x) => giocabili.has(x.i))
    .sort((a, b) => b.c.phase - a.c.phase)
    .slice(0, 2)
    .forEach((x) =>
      passi.push({
        tipo: 'gioca',
        testo: `Gioca "${x.c.name}" (fase ${x.c.phase}, ${PHASE_LABEL[x.c.phase]})`,
        dettaglio: x.c.effect ?? undefined,
      })
    );

  // 2. Nessun attacco ancora: si parte dalla ricognizione
  if (raggiunta === 0) {
    passi.push({
      tipo: 'info',
      testo: 'Usa uno strumento di ricognizione',
      dettaglio: 'Parti da quelli passivi (Google Dorks, theHarvester, Shodan): non lasciano tracce. Ti danno indizi e scoprono le falle delle aree.',
    });
  }

  // 3. Carte già sbloccate della fase successiva che non hai in mano
  const sbloccate = new Set(catena.flatMap((id) => RED_CARDS[id]?.unlocks ?? []));
  const prossima = Math.max(2, raggiunta + 1);
  const daPescare = [...sbloccate].filter((id) => RED_CARDS[id]?.phase === prossima && !mano.includes(id)).map(nomeCarta);
  if (daPescare.length && prossima <= 7) {
    passi.push({
      tipo: 'pesca',
      testo: `Pesca dal mazzo Fase ${prossima} (${PHASE_LABEL[prossima]})`,
      dettaglio: `Hai già sbloccato: ${daPescare.slice(0, 3).join(', ')}. La Ricerca mirata a inizio round ti fa scegliere il mazzo.`,
    });
  }

  // 4. Carte in mano bloccate, con il motivo
  inMano
    .filter((x) => !giocabili.has(x.i))
    .slice(0, 2)
    .forEach((x) =>
      passi.push({
        tipo: 'bloccato',
        testo: `"${x.c.name}" non si può ancora giocare`,
        dettaglio: motivoBlocco(v, x.id),
      })
    );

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

  if (v.threatAgent === 'Insider') {
    passi.push({
      tipo: 'info',
      testo: 'L\'attaccante è un Insider: è già dentro (fase 4)',
      dettaglio:
        'Un dipendente scontento ha già un account valido. Tutti i suoi attacchi lasciano la traccia Accessi: MFA, minimo privilegio e rotazione delle credenziali sono le difese chiave.',
    });
  }

  // 1. Attacco in corso
  if (v.attaccoInCorso) {
    const tracce = v.attaccoInCorso.tracce.map((t) => TRACE_LABEL[t]).join(', ');
    const utili = mano.filter((id) => BLUE_CARDS[id]?.checklist.some((t) => v.attaccoInCorso!.tracce.includes(t))).map(nomeCarta);
    passi.push({
      tipo: 'allarme',
      testo: `Attacco in arrivo (forza ${v.attaccoInCorso.punteggio}) con tracce: ${tracce}`,
      dettaglio: utili.length
        ? `Puoi rispondere con: ${utili.slice(0, 3).join(', ')}. Serve una difesa che sorvegli almeno una di queste tracce e abbia forza sufficiente.`
        : 'Rispondi con una difesa schierata o in mano che sorvegli almeno una di queste tracce.',
    });
  }

  // 2. Cosa aspettarsi dalla fase successiva e quali difese servono
  const prossima = Math.min(7, Math.max(raggiunta + 1, 3));
  const sbloccate = new Set(catena.flatMap((id) => RED_CARDS[id]?.unlocks ?? []));
  const tracceAttese = new Set<TraceId>();
  for (const id of sbloccate) {
    const c = RED_CARDS[id];
    if (c && c.phase >= 3 && c.phase <= prossima + 1) c.traces.forEach((t) => tracceAttese.add(t));
  }
  if (tracceAttese.size) {
    const lista = [...tracceAttese];
    const utili = mano.filter((id) => BLUE_CARDS[id]?.checklist.some((t) => lista.includes(t))).map(nomeCarta);
    passi.push({
      tipo: 'difendi',
      testo: `Prepara difese per: ${lista.map((t) => TRACE_LABEL[t]).join(', ')}`,
      dettaglio: `Sono le tracce degli attacchi che il Red ha già sbloccato.${utili.length ? ` In mano hai: ${utili.slice(0, 3).join(', ')}.` : ''}`,
    });
  }

  // 3. Falle note ancora aperte
  for (const s of Object.values(v.superficie)) {
    if (s.vulnId && s.vulnId !== 'SAFE' && !s.chiusa) {
      const vv = VULNS_BY_SIM_ID[s.vulnId];
      passi.push({
        tipo: 'chiudi',
        testo: `Chiudi la falla in ${s.area}: ${vv?.name ?? s.vulnId}`,
        dettaglio: vv?.closed_by ? `Si chiude con: ${vv.closed_by}.` : undefined,
      });
      if (passi.length >= 4) break;
    }
  }

  // 4. Aree esplorate dal Red
  const esplorate = Object.values(v.superficie).filter((s) => s.cubettoRosso && !s.chiusa).map((s) => s.area);
  if (esplorate.length) {
    passi.push({
      tipo: 'info',
      testo: `Il Red ha esplorato: ${esplorate.join(', ')}`,
      dettaglio: 'Lì potrebbe aver trovato una falla. Un Vulnerability Assessment o un Pentest ti dice cosa c\'è.',
    });
  }

  if (!passi.length) {
    passi.push({
      tipo: 'info',
      testo: 'Schiera le prime difese',
      dettaglio: 'All\'inizio conviene coprire le tracce più comuni: Email e Staff (phishing), Accessi (password), Rete.',
    });
  }

  return {
    fasi: fasi(catena, raggiunta),
    raggiunta,
    titolo: raggiunta === 0 ? 'L\'attaccante non ha ancora agito' : `L'attaccante è alla fase ${raggiunta}: ${PHASE_LABEL[raggiunta]}`,
    sottotitolo: COSA_ASPETTARSI[Math.min(7, raggiunta + 1)],
    passi: passi.slice(0, 6),
  };
}

export function calcolaGuida(v: GameVista, legal: GameAction[], side: PlayerSide): Guida {
  return side === 'Red' ? guidaRed(v, legal) : guidaBlue(v);
}
