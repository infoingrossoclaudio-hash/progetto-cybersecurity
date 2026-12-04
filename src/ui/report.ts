import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AREAS, BLUE_CARDS, MITRE_BLUE, MITRE_RED, RED_CARDS, TATTICA_BY_ID, TATTICHE, THREAT_AGENTS_CONFIG, VULNS_BY_SIM_ID, applica, creaStato } from '../engine';
import type { AreaId, GameAction, GameState, ThreatAgentId } from '../engine/types';
import { KILL_CHAIN, realeCarta } from './didattica';
import { CAT_LABEL, PHASE_LABEL } from './glossary';
import { buildTerminalEntries, TerminalEntry } from './terminalCommands';

/**
 * Report PDF di fine partita: rigioca la partita mossa per mossa (il motore è deterministico)
 * e documenta tutto ciò che è successo: Kill Chain, cronologia, falle, difese, pazienti e lezioni.
 */

export interface DatiPartita {
  seed: number;
  threatAgent: ThreatAgentId;
  actions: GameAction[];
  /** Nomi dei giocatori (facoltativi, per l'online). */
  giocatori?: { Red?: string; Blue?: string };
  /** Output reali catturati dalle sessioni tmux del laboratorio (Red Kali & Blue SOC). */
  terminaliReali?: { red?: string; blue?: string };
}

interface RigaCronologia {
  round: number;
  squadra: 'Red' | 'Blue';
  mossa: string;
  dettagli: string;
  esito: string;
  tono: 'ok' | 'ko' | 'neutro';
}

interface Diario {
  finale: GameState;
  righe: RigaCronologia[];
  andamento: { round: number; fatturato: number; punti: number; usciti: number }[];
  scopertaRed: Partial<Record<AreaId, number>>;
  scopertaBlue: Partial<Record<AreaId, number>>;
  chiusaRound: Partial<Record<AreaId, number>>;
  attacchi: { cardId: string; riuscito: boolean; round: number; difese: string[] }[];
  difeseCheHannoFermato: Set<string>;
  /** Comandi eseguiti nei terminali di Red e Blue (con il loro output). */
  comandi: TerminalEntry[];
  /** Carte Red usate con successo (ricognizione, preparazione e attacchi riusciti). */
  redRiuscite: Set<string>;
  /** Carte Blue giocate. */
  blueGiocate: Set<string>;
}

const nomeFalla = (id: string) => (id === 'SAFE' ? 'Configurazione sicura' : VULNS_BY_SIM_ID[id]?.name ?? id);

/** Il font standard del PDF non ha alcuni simboli: li sostituisco con equivalenti leggibili. */
const pulisci = (t: string) =>
  t
    .replace(/−/g, '-')
    .replace(/→/g, '->')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, '...')
    .replace(/[^\n\x20-\x7E\u00A0-\u00FF]/g, '');

export function costruisciDiario(dati: DatiPartita): Diario {
  let s = creaStato({ seed: dati.seed, threatAgent: dati.threatAgent });
  const righe: RigaCronologia[] = [];
  const andamento: Diario['andamento'] = [];
  const scopertaRed: Diario['scopertaRed'] = {};
  const scopertaBlue: Diario['scopertaBlue'] = {};
  const chiusaRound: Diario['chiusaRound'] = {};
  const attacchi: Diario['attacchi'] = [];
  const difeseCheHannoFermato = new Set<string>();
  let rispostaPendente: string | null = null;
  const comandi: TerminalEntry[] = [];
  const redRiuscite = new Set<string>();
  const blueGiocate = new Set<string>();
  let idTerm = 1;

  for (const a of dati.actions) {
    const prev = s;
    const round = prev.round;
    let next: GameState;
    try {
      next = applica(prev, a);
    } catch {
      continue;
    }
    try {
      comandi.push(...buildTerminalEntries(prev, a, next, () => idTerm++));
    } catch {
      /* il report non deve fallire per un comando */
    }

    for (const area of AREAS) {
      if (!prev.superficie[area].vistaDalRed && next.superficie[area].vistaDalRed) scopertaRed[area] ??= round;
      if (!prev.superficie[area].vistaDalBlue && next.superficie[area].vistaDalBlue) scopertaBlue[area] ??= round;
      if (!prev.superficie[area].chiusa && next.superficie[area].chiusa) chiusaRound[area] ??= round;
    }

    if (a.type === 'RED_USA_K1') {
      redRiuscite.add(a.cardId);
      const c = RED_CARDS[a.cardId];
      const viste = AREAS.filter((x) => !prev.superficie[x].vistaDalRed && next.superficie[x].vistaDalRed);
      righe.push({
        round,
        squadra: 'Red',
        mossa: `Ricognizione: ${c.name}`,
        dettagli: viste.length ? viste.map((x) => `${x}: ${nomeFalla(next.superficie[x].vulnId)}`).join('; ') : c.effect ?? '',
        esito: c.active ? 'Attiva (lascia tracce)' : 'Passiva (invisibile)',
        tono: 'neutro',
      });
    } else if (a.type === 'LAB_CHALLENGE_VERIFIED') {
      righe.push({
        round,
        squadra: a.side,
        mossa: `Sfida Lab Reale: ${a.challengeId}`,
        dettagli: a.detail ?? 'Verifica closed-loop sul cyber range Docker.',
        esito: 'Verificata sul lab reale',
        tono: 'ok',
      });
    } else if (a.type === 'RED_COMPRA') {
      const c = RED_CARDS[a.cardId];
      if (c.phase === 2) {
        redRiuscite.add(c.id);
        righe.push({
          round,
          squadra: 'Red',
          mossa: `Preparazione: ${c.name}`,
          dettagli: `Sblocca: ${c.unlocks.map((u) => RED_CARDS[u].name).join(', ')}`,
          esito: 'Pronta (non bloccabile)',
          tono: 'neutro',
        });
      }
    } else if (a.type === 'BLUE_GIOCA_CARTA') {
      const id = prev.blue.mano[a.handIndex];
      const b = BLUE_CARDS[id];
      blueGiocate.add(id);
      const chiuse = AREAS.filter((x) => !prev.superficie[x].chiusa && next.superficie[x].chiusa);
      righe.push({
        round,
        squadra: 'Blue',
        mossa: `${b.ruolo === 'istantanea' ? 'Azione' : 'Difesa in campo'}: ${b.name}`,
        dettagli:
          (b.ruolo === 'difesa' && b.categoria ? `${CAT_LABEL[b.categoria]} forza ${b.score}. ` : '') +
          (chiuse.length ? `Falla chiusa in ${chiuse.join(', ')}. ` : '') +
          (b.ruolo !== 'difesa' ? b.effettoV4 : ''),
        esito: chiuse.length ? 'Falla chiusa' : 'Attiva',
        tono: 'neutro',
      });
    } else if (a.type === 'BLUE_RISPOSTA' && a.handIndex !== null) {
      rispostaPendente = prev.blue.mano[a.handIndex];
      blueGiocate.add(rispostaPendente);
    }

    // Esito di un attacco (subito dopo l'acquisto o dopo la decisione del Blue)
    if (next.ultimoEsito && next.ultimoEsito !== prev.ultimoEsito && JSON.stringify(next.ultimoEsito) !== JSON.stringify(prev.ultimoEsito)) {
      const e = next.ultimoEsito;
      const c = RED_CARDS[e.cardId];
      const dFatt = next.fatturato - prev.fatturato;
      const dPunti = next.puntiCartelle - prev.puntiCartelle;
      attacchi.push({ cardId: e.cardId, riuscito: e.riuscito, round, difese: e.difeseUsate });
      if (e.riuscito) redRiuscite.add(e.cardId);
      if (!e.riuscito) e.difeseUsate.forEach((d) => difeseCheHannoFermato.add(d));
      righe.push({
        round,
        squadra: 'Red',
        mossa: `Attacco (fase ${c.phase}): ${c.name}${MITRE_RED[c.id]?.tecniche[0] ? ` [${MITRE_RED[c.id].tecniche[0].id}]` : ''}`,
        dettagli:
          `${CAT_LABEL[e.categoria]} forza ${e.punteggio} contro difesa ${e.difesa}` +
          (e.difeseUsate.length ? ` (${e.difeseUsate.map((d) => BLUE_CARDS[d]?.name ?? d).join(' + ')})` : ' (nessuna difesa di quella categoria)') +
          (rispostaPendente ? `. Risposta del Blue: ${BLUE_CARDS[rispostaPendente]?.name}` : '') +
          (e.pazienti.length ? `. Pazienti colpiti: ${e.pazienti.join(', ')}` : ''),
        esito: e.riuscito
          ? `RIUSCITO${dFatt < 0 ? `, Fatturato ${dFatt}` : ''}${dPunti > 0 ? `, +${dPunti} punti` : ''}`
          : 'FERMATO',
        tono: e.riuscito ? 'ko' : 'ok',
      });
      rispostaPendente = null;
    }

    if (next.round !== prev.round || next.fase === 'FINE_PARTITA') {
      andamento.push({ round, fatturato: next.fatturato, punti: next.puntiCartelle, usciti: next.pazientiUsciti });
    }
    s = next;
  }

  return { finale: s, righe, andamento, scopertaRed, scopertaBlue, chiusaRound, attacchi, difeseCheHannoFermato, comandi, redRiuscite, blueGiocate };
}

/* ------------------------------------------------------------------ */
/*  PDF                                                                 */
/* ------------------------------------------------------------------ */

const COL = {
  ink: [31, 35, 40] as [number, number, number],
  muted: [101, 109, 118] as [number, number, number],
  navy: [11, 18, 32] as [number, number, number],
  red: [180, 35, 24] as [number, number, number],
  blue: [29, 78, 216] as [number, number, number],
  redSoft: [253, 236, 234] as [number, number, number],
  blueSoft: [232, 240, 254] as [number, number, number],
  greenSoft: [230, 244, 234] as [number, number, number],
  line: [208, 213, 220] as [number, number, number],
};

/** Crea il documento PDF (senza scaricarlo). */
export function creaReportPdf(dati: DatiPartita): jsPDF {
  const d = costruisciDiario(dati);
  const f = d.finale;
  const cfg = THREAT_AGENTS_CONFIG[dati.threatAgent];
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const M = 14;
  let y = 0;

  const testo = (t: string, x: number, yy: number, opts: { size?: number; bold?: boolean; color?: [number, number, number]; maxW?: number } = {}) => {
    doc.setFont('helvetica', opts.bold ? 'bold' : 'normal');
    doc.setFontSize(opts.size ?? 10);
    doc.setTextColor(...(opts.color ?? COL.ink));
    const righe = doc.splitTextToSize(pulisci(t), opts.maxW ?? W - 2 * M);
    doc.text(righe, x, yy);
    return righe.length * (opts.size ?? 10) * 0.42;
  };

  const titolo = (t: string) => {
    if (y > 260) {
      doc.addPage();
      y = 18;
    }
    y += 4;
    doc.setDrawColor(...COL.red);
    doc.setLineWidth(0.8);
    doc.line(M, y, M + 8, y);
    y += 6;
    testo(t.toUpperCase(), M, y, { size: 12, bold: true });
    y += 5;
  };

  const ultimaY = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  /* ---------------- Intestazione ---------------- */
  doc.setFillColor(...COL.navy);
  doc.rect(0, 0, W, 34, 'F');
  doc.setFillColor(...COL.red);
  doc.rect(0, 34, W, 1.5, 'F');
  testo('BREACH', M, 15, { size: 22, bold: true, color: [255, 255, 255] });
  testo('Report della partita - Clinica Santa Venera', M, 23, { size: 11, color: [200, 208, 218] });
  const oggi = new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  testo(`${oggi} - Livello ${cfg.livello} (${dati.threatAgent})`, M, 29, { size: 9, color: [150, 160, 172] });
  y = 44;

  /* ---------------- Esito ---------------- */
  const vinceRed = f.vincitore === 'Red';
  doc.setFillColor(...(vinceRed ? COL.redSoft : COL.blueSoft));
  doc.setDrawColor(...(vinceRed ? COL.red : COL.blue));
  doc.roundedRect(M, y, W - 2 * M, 20, 1.5, 1.5, 'FD');
  testo(f.vincitore ? `VITTORIA ${f.vincitore === 'Red' ? 'RED TEAM (ATTACCO)' : 'BLUE TEAM (DIFESA)'}` : 'PARTITA NON CONCLUSA', M + 5, y + 8, {
    size: 13,
    bold: true,
    color: vinceRed ? COL.red : COL.blue,
  });
  testo(f.causaVittoria ?? `Interrotta al round ${f.round}.`, M + 5, y + 15, { size: 9.5, maxW: W - 2 * M - 10 });
  y += 26;
  if (dati.giocatori?.Red || dati.giocatori?.Blue) {
    testo(`Red Team: ${dati.giocatori?.Red ?? 'IA'}   -   Blue Team: ${dati.giocatori?.Blue ?? 'IA'}`, M, y, { size: 9.5, color: COL.muted });
    y += 6;
  }

  /* ---------------- Numeri ---------------- */
  const tentati = d.attacchi.length;
  const fermati = d.attacchi.filter((a) => !a.riuscito).length;
  autoTable(doc, {
    startY: y,
    theme: 'grid',
    head: [['Round giocati', 'Fatturato finale', 'Punti Red', 'Pazienti persi', 'Attacchi tentati', 'Fermati dal Blue']],
    body: [[`${f.round} / 10`, `${f.fatturato} / 25`, `${f.puntiCartelle} / ${cfg.winPts}`, `${f.pazientiUsciti} / 8`, `${tentati}`, `${fermati} (${tentati ? Math.round((fermati / tentati) * 100) : 0}%)`]],
    styles: { fontSize: 9.5, halign: 'center', textColor: COL.ink, lineColor: COL.line },
    headStyles: { fillColor: [238, 241, 244], textColor: COL.muted, fontSize: 8 },
    margin: { left: M, right: M },
  });
  y = ultimaY() + 4;

  /* ---------------- Kill Chain ---------------- */
  titolo('La Kill Chain del Red Team');
  y += testo('Le 7 fasi di un attacco informatico (modello Lockheed Martin) e fin dove si è spinto il Red in questa partita.', M, y, { size: 9, color: COL.muted }) + 2;
  const kcBody = [1, 2, 3, 4, 5, 6, 7].map((ph) => {
    const usate = new Set<string>();
    const fermate = new Set<string>();
    for (const r of d.righe) {
      const m = r.mossa.replace(/ \[T[\d.]+\]$/, '').match(/: (.+)$/);
      if (!m) continue;
      const card = Object.values(RED_CARDS).find((c) => c.name === m[1]);
      if (!card || card.phase !== ph || r.squadra !== 'Red') continue;
      if (r.esito === 'FERMATO') fermate.add(card.name);
      else usate.add(card.name);
    }
    return [
      `${ph}. ${PHASE_LABEL[ph]}`,
      [...usate].join(', ') || '-',
      [...fermate].join(', ') || '-',
      pulisci(KILL_CHAIN[ph].spiega),
    ];
  });
  autoTable(doc, {
    startY: y,
    theme: 'grid',
    head: [['Fase', 'Riuscite', 'Fermate dal Blue', 'Cosa significa']],
    body: kcBody.map((r) => r.map(pulisci)),
    styles: { fontSize: 8, cellPadding: 1.8, textColor: COL.ink, lineColor: COL.line, valign: 'top' },
    headStyles: { fillColor: COL.navy, textColor: [255, 255, 255] },
    columnStyles: { 0: { cellWidth: 28, fontStyle: 'bold' }, 1: { cellWidth: 45 }, 2: { cellWidth: 38 } },
    didParseCell: (h) => {
      if (h.section === 'body' && h.column.index === 1 && h.cell.raw !== '-') h.cell.styles.textColor = COL.red;
      if (h.section === 'body' && h.column.index === 2 && h.cell.raw !== '-') h.cell.styles.textColor = COL.blue;
    },
    margin: { left: M, right: M },
  });
  y = ultimaY() + 4;

  /* ---------------- MITRE ATT&CK ---------------- */
  titolo('La partita nella matrice MITRE ATT&CK');
  y += testo('MITRE ATT&CK è il catalogo mondiale delle tecniche usate dagli attaccanti reali: le tattiche sono lo scopo, le tecniche il modo. Ecco le tecniche corrispondenti alle mosse del Red in questa partita, e le mitigazioni ATT&CK messe in campo dal Blue.', M, y, { size: 9, color: COL.muted }) + 2;
  const fermateCarte = new Set(d.attacchi.filter((x) => !x.riuscito).map((x) => x.cardId));
  const righeMitre: { tattica: string; ordine: number; tecnica: string; carta: string; esito: string }[] = [];
  for (const id of new Set([...d.redRiuscite, ...fermateCarte])) {
    for (const t of MITRE_RED[id]?.tecniche ?? []) {
      righeMitre.push({
        tattica: `${TATTICA_BY_ID[t.tattica]?.nome} (${t.tattica})`,
        ordine: TATTICHE.findIndex((x) => x.id === t.tattica),
        tecnica: `${t.id} ${t.nome}`,
        carta: RED_CARDS[id].name,
        esito: d.redRiuscite.has(id) ? 'Riuscita' : 'Fermata',
      });
    }
  }
  righeMitre.sort((a2, b2) => a2.ordine - b2.ordine || a2.tecnica.localeCompare(b2.tecnica));
  autoTable(doc, {
    startY: y,
    theme: 'grid',
    head: [['Tattica', 'Tecnica ATT&CK', 'Carta del gioco', 'Esito']],
    body: righeMitre.length ? righeMitre.map((r) => [r.tattica, r.tecnica, r.carta, r.esito].map(pulisci)) : [['-', 'Nessuna tecnica usata', '', '']],
    styles: { fontSize: 7.8, cellPadding: 1.5, textColor: COL.ink, lineColor: COL.line, valign: 'top' },
    headStyles: { fillColor: [76, 29, 149], textColor: [255, 255, 255] },
    columnStyles: { 0: { cellWidth: 40, fontStyle: 'bold' }, 3: { cellWidth: 18 } },
    didParseCell: (h) => {
      if (h.section === 'body' && h.column.index === 3) h.cell.styles.textColor = h.cell.raw === 'Riuscita' ? COL.red : COL.blue;
    },
    margin: { left: M, right: M },
  });
  y = ultimaY() + 3;
  const mitig = [...d.blueGiocate].flatMap((id) => (MITRE_BLUE[id]?.mitigazioni ?? []).map((m) => [`${m.id} ${m.nome}`, BLUE_CARDS[id].name]));
  autoTable(doc, {
    startY: y,
    theme: 'grid',
    head: [['Mitigazione ATT&CK', 'Carta del Blue']],
    body: mitig.length ? mitig.map((r) => r.map(pulisci)) : [['Nessuna mitigazione giocata', '']],
    styles: { fontSize: 7.8, cellPadding: 1.5, textColor: COL.ink, lineColor: COL.line },
    headStyles: { fillColor: COL.blue, textColor: [255, 255, 255] },
    margin: { left: M, right: M },
  });
  y = ultimaY() + 4;

  /* ---------------- Cronologia ---------------- */
  titolo('Cronologia della partita');
  autoTable(doc, {
    startY: y,
    theme: 'grid',
    head: [['Round', 'Squadra', 'Mossa', 'Dettagli', 'Esito']],
    body: d.righe.map((r) => [String(r.round), r.squadra, pulisci(r.mossa), pulisci(r.dettagli), pulisci(r.esito)]),
    styles: { fontSize: 7.6, cellPadding: 1.5, textColor: COL.ink, lineColor: COL.line, valign: 'top' },
    headStyles: { fillColor: COL.navy, textColor: [255, 255, 255] },
    columnStyles: { 0: { cellWidth: 12, halign: 'center' }, 1: { cellWidth: 14 }, 2: { cellWidth: 48, fontStyle: 'bold' }, 4: { cellWidth: 30 } },
    didParseCell: (h) => {
      if (h.section !== 'body') return;
      const r = d.righe[h.row.index];
      h.cell.styles.fillColor = r.squadra === 'Red' ? [255, 248, 247] : [247, 250, 255];
      if (h.column.index === 4 && r.tono === 'ko') h.cell.styles.textColor = COL.red;
      if (h.column.index === 4 && r.tono === 'ok') h.cell.styles.textColor = COL.blue;
      if (h.column.index === 1) h.cell.styles.textColor = r.squadra === 'Red' ? COL.red : COL.blue;
    },
    margin: { left: M, right: M },
  });
  y = ultimaY() + 4;

  /* ---------------- Andamento ---------------- */
  titolo('Andamento round per round');
  autoTable(doc, {
    startY: y,
    theme: 'grid',
    head: [['Round', 'Fatturato a fine round', 'Punti Red', 'Pazienti persi']],
    body: d.andamento.map((a) => [String(a.round), `${a.fatturato} / 25`, String(a.punti), String(a.usciti)]),
    styles: { fontSize: 8.5, halign: 'center', textColor: COL.ink, lineColor: COL.line },
    headStyles: { fillColor: [238, 241, 244], textColor: COL.muted },
    margin: { left: M, right: M },
  });
  y = ultimaY() + 4;

  /* ---------------- Superficie ---------------- */
  titolo("Superficie d'attacco della clinica");
  autoTable(doc, {
    startY: y,
    theme: 'grid',
    head: [['Area', 'Cosa c\'era', 'Scoperta dal Red', 'Scoperta dal Blue', 'Stato finale']],
    body: AREAS.map((a) => {
      const sv = f.superficie[a];
      return [
        a,
        pulisci(nomeFalla(sv.vulnId)),
        d.scopertaRed[a] ? `round ${d.scopertaRed[a]}` : 'no',
        d.scopertaBlue[a] ? `round ${d.scopertaBlue[a]}` : 'no',
        sv.vulnId === 'SAFE' ? 'Sicura' : sv.chiusa ? `Chiusa (round ${d.chiusaRound[a] ?? '-'})` : 'Aperta',
      ];
    }),
    styles: { fontSize: 8.5, textColor: COL.ink, lineColor: COL.line },
    headStyles: { fillColor: COL.navy, textColor: [255, 255, 255] },
    didParseCell: (h) => {
      if (h.section === 'body' && h.column.index === 4) {
        h.cell.styles.textColor = h.cell.raw === 'Aperta' ? COL.red : COL.blue;
        h.cell.styles.fontStyle = 'bold';
      }
    },
    margin: { left: M, right: M },
  });
  y = ultimaY() + 4;

  /* ---------------- Difese e pazienti ---------------- */
  titolo('Difese in campo a fine partita');
  autoTable(doc, {
    startY: y,
    theme: 'grid',
    head: [['Difesa', 'Famiglia', 'Categoria', 'Forza', 'Ha fermato attacchi']],
    body: f.blue.slot.length
      ? f.blue.slot.map((sl) => {
          const b = BLUE_CARDS[sl.id];
          return [pulisci(b.name), b.family, b.categoria ? CAT_LABEL[b.categoria] : b.ruolo === 'supporto' ? 'Tutte' : '-', b.score ? String(b.score) : b.ruolo === 'supporto' ? '+1' : '-', d.difeseCheHannoFermato.has(sl.id) ? 'sì' : 'no'];
        })
      : [['Nessuna difesa in campo', '', '', '', '']],
    styles: { fontSize: 8.5, textColor: COL.ink, lineColor: COL.line },
    headStyles: { fillColor: COL.blue, textColor: [255, 255, 255] },
    margin: { left: M, right: M },
  });
  y = ultimaY() + 4;

  titolo('Pazienti');
  autoTable(doc, {
    startY: y,
    theme: 'grid',
    head: [['Paziente', 'Situazione clinica', 'Valore', 'Fiducia finale', 'Stato']],
    body: f.pazienti.map((p) => [pulisci(p.name), pulisci(p.traits), String(p.value), `${p.trust} / ${p.maxTrust}`, p.uscito ? 'Ha cambiato ospedale' : p.violato ? 'Cartella violata' : p.trust < p.maxTrust ? 'Fiducia ridotta' : 'Nessun danno']),
    styles: { fontSize: 8.2, textColor: COL.ink, lineColor: COL.line },
    headStyles: { fillColor: [238, 241, 244], textColor: COL.muted },
    didParseCell: (h) => {
      if (h.section === 'body' && h.column.index === 4) {
        const v = String(h.cell.raw);
        h.cell.styles.textColor = v.startsWith('Ha cambiato') ? COL.red : v.startsWith('Cartella') || v.startsWith('Fiducia') ? [180, 120, 0] : COL.blue;
      }
    },
    margin: { left: M, right: M },
  });
  y = ultimaY() + 4;

  /* ---------------- Output reali dei terminali (Kali Red & Blue SOC) ---------------- */
  titolo('Output reale dei terminali (Kali Red Team & Blue Team SOC)');
  const redReal = dati.terminaliReali?.red?.trim() ?? '';
  const blueReal = dati.terminaliReali?.blue?.trim() ?? '';
  if (redReal || blueReal) {
    y +=
      testo(
        'Trascrizione reale catturata dal laboratorio Docker isolato (rete internal:true) al termine della partita, inclusi sia i comandi attivati dalle carte sia quelli digitati manualmente.',
        M,
        y,
        { size: 9, color: COL.muted }
      ) + 2;

    const righeTerminali: string[][] = [];
    if (redReal) {
      const blocchi = pulisci(redReal).split('\n');
      for (let i = 0; i < blocchi.length; i += 45) {
        righeTerminali.push([
          i === 0 ? 'RED TEAM\n(Kali + MSF)' : 'RED (cont.)',
          blocchi.slice(i, i + 45).join('\n'),
        ]);
      }
    }
    if (blueReal) {
      const blocchi = pulisci(blueReal).split('\n');
      for (let i = 0; i < blocchi.length; i += 45) {
        righeTerminali.push([
          i === 0 ? 'BLUE TEAM\n(SOC Live)' : 'BLUE (cont.)',
          blocchi.slice(i, i + 45).join('\n'),
        ]);
      }
    }

    autoTable(doc, {
      startY: y,
      theme: 'grid',
      head: [['Terminale reale', 'Trascrizione catturata dalla sessione tmux']],
      body: righeTerminali,
      styles: { fontSize: 6.5, cellPadding: 1.8, textColor: COL.ink, lineColor: COL.line, valign: 'top', overflow: 'linebreak' },
      headStyles: { fillColor: COL.navy, textColor: [255, 255, 255], fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 26, fontStyle: 'bold' },
        1: { font: 'courier' },
      },
      didParseCell: (h) => {
        if (h.section !== 'body') return;
        const label = String(righeTerminali[h.row.index]?.[0] ?? '');
        const isRedRow = label.startsWith('RED');
        h.cell.styles.fillColor = isRedRow ? [255, 248, 247] : [247, 250, 255];
        if (h.column.index === 0) h.cell.styles.textColor = isRedRow ? COL.red : COL.blue;
      },
      margin: { left: M, right: M },
    });
  } else {
    y +=
      testo(
        'Nessun output catturato dal laboratorio live al momento dell\'esportazione (VM offline o non collegata). Qui sotto l\'elenco delle carte/azioni giocate in partita.',
        M,
        y,
        { size: 9, color: COL.muted }
      ) + 2;
    autoTable(doc, {
      startY: y,
      theme: 'grid',
      head: [['R.', 'Squadra', 'Carta / Tecnica giocata']],
      body: d.comandi.map((e) => [
        String(e.round),
        e.side === 'Red' ? 'Red (Kali)' : 'Blue (SOC)',
        pulisci(e.cardId ? `[${e.cardId}]` : '-'),
      ]),
      styles: { fontSize: 7.5, cellPadding: 1.5, textColor: COL.ink, lineColor: COL.line, valign: 'top' },
      headStyles: { fillColor: COL.navy, textColor: [255, 255, 255], fontSize: 8 },
      columnStyles: { 0: { cellWidth: 12, halign: 'center' }, 1: { cellWidth: 26 } },
      margin: { left: M, right: M },
    });
  }
  y = ultimaY() + 4;

  /* ---------------- Lezioni ---------------- */
  titolo('Cosa insegna questa partita: nel mondo reale');
  const carteRed = [...new Set(d.righe.filter((r) => r.squadra === 'Red').map((r) => r.mossa.replace(/ \[T[\d.]+\]$/, '').replace(/^.*?: /, '')))]
    .map((n) => Object.values(RED_CARDS).find((c) => c.name === n))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));
  const lezioni: string[][] = carteRed
    .map((c) => [`${c.name} (fase ${c.phase}, ${PHASE_LABEL[c.phase]})`, realeCarta('Red', c.id)])
    .filter((r) => r[1]);
  for (const id of d.difeseCheHannoFermato) {
    const txt = realeCarta('Blue', id);
    if (txt) lezioni.push([`${BLUE_CARDS[id].name} (difesa che ha funzionato)`, txt]);
  }
  autoTable(doc, {
    startY: y,
    theme: 'plain',
    body: lezioni.length ? lezioni.map((r) => r.map(pulisci)) : [['-', 'Nessuna mossa registrata.']],
    styles: { fontSize: 8.4, cellPadding: { top: 1.6, bottom: 1.6, left: 1.5, right: 1.5 }, textColor: COL.ink, valign: 'top' },
    columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold' } },
    didParseCell: (h) => {
      if (h.section === 'body' && h.row.index % 2 === 0) h.cell.styles.fillColor = [246, 247, 249];
    },
    margin: { left: M, right: M },
  });

  /* ---------------- Piè di pagina ---------------- */
  const pagine = doc.getNumberOfPages();
  for (let i = 1; i <= pagine; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(...COL.muted);
    doc.text(`BREACH - Report della partita - pagina ${i} di ${pagine}`, M, 290);
    doc.text('Laboratorio didattico isolato (rete internal:true) - Clinica Santa Venera.', W - M, 290, { align: 'right' });
  }

  return doc;
}

async function catturaTerminale(url: string): Promise<string | undefined> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 3000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'capture', token: 'breach' }),
      signal: ctrl.signal,
    });
    if (!res.ok) return undefined;
    const json = (await res.json()) as { ok?: boolean; output?: string };
    return json.ok && typeof json.output === 'string' ? json.output : undefined;
  } catch {
    return undefined;
  } finally {
    window.clearTimeout(timer);
  }
}

/** Cattura gli output reali dai terminali Red/Blue della VM, crea il report PDF e lo scarica. */
export async function generaReportPdf(dati: DatiPartita): Promise<void> {
  let labBase = 'https://breach-lab.taila808af.ts.net';
  try {
    const saved = localStorage.getItem('breach.lab.term');
    if (saved && saved !== 'http://localhost:7681') labBase = saved.trim().replace(/\/+$/, '');
  } catch {
    /* ignore */
  }
  const redApi = labBase.includes('localhost:7681') ? labBase.replace(':7681', ':7683') : `${labBase}/api/red`;
  const blueApi = labBase.includes('localhost:7681') ? labBase.replace(':7681', ':7684') : `${labBase}/api/blue`;

  const [red, blue] = await Promise.all([catturaTerminale(redApi), catturaTerminale(blueApi)]);
  const data = new Date().toISOString().slice(0, 10);
  creaReportPdf({ ...dati, terminaliReali: { red, blue } }).save(`BREACH_report_${data}.pdf`);
}
