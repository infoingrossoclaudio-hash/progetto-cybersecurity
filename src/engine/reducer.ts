import {
  AREA_VULN_POOLS,
  BLUE_CARDS,
  BILANCIO,
  BLUE_EXTRA_COPIES,
  DANNI_K7,
  PATIENTS_LIST,
  RED_CARDS,
  THREAT_AGENTS_CONFIG,
  VULNS_BY_SIM_ID,
} from './data';
import { choice, normalizeSeed, sample, shuffle } from './rng';
import { CONDIZIONI, CondizioneId, condizioneTocca, estraiProfilo, rngDerivato } from './condizioni';
import {
  bersagliChiusura,
  checkVictory,
  difesaSchierata,
  filtroAccessi,
  filtroFasi3a6,
  forzaAttacco,
  forzaDifesa,
  k1Utilizzabile,
  motivoCartaBlue,
  motivoCartaRed,
  risposteUtili,
  ultimaCartaCatena,
} from './rules';
import {
  AREAS,
  AreaId,
  AreaSurfaceState,
  CATEGORIE,
  GameAction,
  GameState,
  PatientState,
  PlayerSide,
  SetupOptions,
  THREAT_AGENTS,
} from './types';

/* ------------------------------------------------------------------ */
/*  Utilità                                                             */
/* ------------------------------------------------------------------ */

function addLog(
  state: GameState,
  actor: PlayerSide | 'Sistema',
  title: string,
  detail: string,
  concept: string,
  visibility: 'public' | 'Red' | 'Blue' = 'public',
  redDetail?: string,
  blueDetail?: string
): void {
  state.registro.push({ id: state.nextLogId++, round: state.round, actor, title, detail, concept, visibility, redDetail, blueDetail });
}

const CAT_LABEL: Record<string, string> = {
  RETE: 'Rete',
  WEB: 'Web',
  ACCESSI: 'Accessi',
  PERSONE: 'Persone',
  PC: 'PC',
  DATI: 'Dati',
};

function drawBlueUpTo(state: GameState, n: number): void {
  while (state.blue.mano.length < n) {
    if (state.blue.mazzo.length === 0) {
      if (state.blue.scarti.length === 0) return;
      [state.blue.mazzo, state.rngState] = shuffle(state.rngState, state.blue.scarti);
      state.blue.scarti = [];
    }
    state.blue.mano.push(state.blue.mazzo.pop() as string);
  }
}

function finePartita(state: GameState, winner: PlayerSide, cause: string): void {
  state.vincitore = winner;
  state.causaVittoria = cause;
  state.fase = 'FINE_PARTITA';
  state.attaccoInCorso = null;
  addLog(state, 'Sistema', winner === 'Red' ? 'Vittoria del Red Team' : 'Vittoria del Blue Team', cause, 'Fine della simulazione.');
}

function controllaVittoria(state: GameState): boolean {
  const v = checkVictory(state);
  if (v) {
    finePartita(state, v.winner, v.cause);
    return true;
  }
  return false;
}

/** Toglie Fiducia a un paziente; a 0 cambia ospedale e il Blue perde Valore × 2. */
function colpisciPaziente(state: GameState, p: PatientState, danno: number): void {
  if (p.uscito || danno <= 0) return;
  p.trust = Math.max(0, p.trust - danno);
  if (p.trust === 0) {
    p.uscito = true;
    state.pazientiUsciti += 1;
    state.fatturato -= p.value * BILANCIO.perditaPaziente;
    addLog(
      state,
      'Sistema',
      `${p.shortName} cambia ospedale`,
      `Fiducia a zero: ${p.shortName} lascia la clinica (−${p.value * BILANCIO.perditaPaziente} Fatturato).`,
      'La fiducia è un\'infrastruttura critica: senza fiducia i pazienti se ne vanno, e con loro il fatturato.'
    );
  }
}

/** I pazienti più esposti: prima chi ha meno Fiducia, a parità chi vale di più. */
function bersagliPazienti(state: GameState, n: number): PatientState[] {
  return state.pazienti
    .filter((p) => !p.uscito)
    .sort((a, b) => a.trust - b.trust || b.value - a.value)
    .slice(0, n);
}

function haSlot(state: GameState, id: string): boolean {
  return state.blue.slot.some((s) => s.id === id);
}

/* ------------------------------------------------------------------ */
/*  Round                                                               */
/* ------------------------------------------------------------------ */

function inizioRound(state: GameState): void {
  const agent = THREAT_AGENTS_CONFIG[state.threatAgent];
  state.red.risorse = Math.min(state.red.risorse, 2) + agent.resources;
  state.red.strumentiUsatiQuestoRound = [];
  state.red.faseGiocataQuestoRound = null;
  state.red.bruciateQuestoRound = [];
  state.red.attacchiFattiQuestoRound = 0;
  state.blue.budget = Math.min(state.blue.budget, 2) + 5;
  state.blue.irPlanAttivo = false;
  state.blue.vedeOpzioniRed = false;
  // Mano nuova a ogni round: le carte non giocate tornano negli scarti
  state.blue.scarti.push(...state.blue.mano);
  state.blue.mano = [];
  drawBlueUpTo(state, 5);
  state.fase = 'TURNO_BLUE';
  addLog(
    state,
    'Sistema',
    `Inizio round ${state.round}`,
    `Red riceve ${agent.resources} Risorse, Blue 5 Budget. Tocca al Blue preparare le difese.`,
    'Ogni round è una settimana di lavoro della clinica.'
  );
}

function fineRound(state: GameState): void {
  if (state.round >= 10) {
    finePartita(state, 'Blue', 'La clinica ha resistito per 10 round: il Blue Team vince.');
    return;
  }
  state.round += 1;
  inizioRound(state);
}

/* ------------------------------------------------------------------ */
/*  Setup                                                               */
/* ------------------------------------------------------------------ */

export function creaStato(options: SetupOptions = {}): GameState {
  const numericSeed = normalizeSeed(options.seed ?? 1);
  let rng = numericSeed;

  let agent = options.threatAgent;
  if (!agent) [agent, rng] = choice(rng, THREAT_AGENTS);

  const superficie = {} as Record<AreaId, AreaSurfaceState>;
  for (const area of AREAS) {
    let vulnId: string;
    [vulnId, rng] = choice(rng, AREA_VULN_POOLS[area]);
    superficie[area] = { area, vulnId, chiusa: false, vistaDalRed: false, vistaDalBlue: false, cubettoRosso: false };
  }

  let mazzo: string[];
  [mazzo, rng] = shuffle(rng, [...Object.keys(BLUE_CARDS), ...BLUE_EXTRA_COPIES]);

  let scelti;
  [scelti, rng] = sample(rng, PATIENTS_LIST, 8);
  const pazienti: PatientState[] = scelti.map((p, i) => ({
    id: `P${i + 1}`,
    name: p.name,
    shortName: p.name.split(',')[0],
    traits: p.traits,
    value: p.value,
    trust: p.trust,
    maxTrust: p.trust,
    reaction: p.reaction,
    violato: false,
    uscito: false,
  }));

  const state: GameState = {
    seed: numericSeed,
    rngState: rng,
    round: 1,
    fase: 'TURNO_BLUE',
    threatAgent: agent,
    superficie,
    red: { risorse: 0, catena: [], bruciateQuestoRound: [], strumentiUsatiQuestoRound: [], faseGiocataQuestoRound: null, xforceAttivo: false, attacchiFattiQuestoRound: 0 },
    blue: { budget: 0, mano: [], mazzo, scarti: [], slot: [], irPlanAttivo: false, vedeOpzioniRed: false },
    pazienti,
    fatturato: 25,
    puntiCartelle: 0,
    pazientiUsciti: 0,
    ransomwareSubiti: 0,
    ransomwareRipristinati: 0,
    sanzioniDaAnnullare: 0,
    attaccoInCorso: null,
    ultimoEsito: null,
    nextSlotUid: 1,
    nextLogId: 1,
    registro: [],
    vincitore: null,
    causaVittoria: null,
    condizioni: (options.condizioni ?? estraiProfilo(numericSeed)).map((id) => ({ id, scopertaDalRed: false })),
    labChallengesCompleted: [],
  };

  const cfg = THREAT_AGENTS_CONFIG[agent];
  addLog(
    state,
    'Sistema',
    'Avvio simulazione BREACH — Clinica Santa Venera',
    `Attaccante: ${agent} (livello ${cfg.livello}). Obiettivo del Red: completare tutte e 7 le fasi della Kill Chain (1→7) e raggiungere ${cfg.winPts} punti attacco (oppure Fatturato a zero). Il Blue vince se resiste 10 round.`,
    'Ogni area della clinica nasconde una falla o una configurazione sicura: va scoperta prima di poterla sfruttare o chiudere.'
  );

  if (state.condizioni.length) {
    addLog(
      state,
      'Sistema',
      'Profilo della clinica',
      state.condizioni
        .map((c) => `${CONDIZIONI[c.id].tipo === 'forte' ? 'Punto forte' : 'Punto debole'}: ${CONDIZIONI[c.id].nome} (${CONDIZIONI[c.id].effetto})`)
        .join(' '),
      'Ogni organizzazione è diversa: la stessa Kill Chain non funziona ovunque. Il Red deve scoprire i punti forti e deboli con la ricognizione.',
      'Blue'
    );
  }

  if (options.indiziIniziali !== false) indiziDiPartenza(state);

  inizioRound(state);
  return state;
}

/** Da dove arriva la falla che il Red conosce già a inizio partita (una fonte diversa per area). */
const FONTE_INDIZIO: Record<AreaId, string> = {
  WEB: 'Un post su un forum di sicurezza segnala il sito della clinica:',
  RETE: 'Un elenco di indirizzi vulnerabili venduto sul dark web include la clinica:',
  PERSONE: 'Un ex dipendente scontento racconta in un gruppo Telegram:',
  FISICO: 'Una recensione di un paziente descrive la corsia:',
  FORNITORI: 'Un broker di accessi iniziali mette in vendita un ingresso:',
  IOT: 'Un motore di ricerca per dispositivi IoT mostra un apparato della clinica:',
};

/**
 * Situazione di partenza diversa a ogni partita: il Red parte conoscendo una falla
 * (come succede con le fughe di notizie e i broker di accessi), il Blue un'area dal suo ultimo audit.
 * Usa un generatore separato derivato dal seed, così falle e mazzo non cambiano.
 */
function indiziDiPartenza(state: GameState): void {
  const rnd = rngDerivato(state.seed, 0x51ed270b);
  const vulnerabili = AREAS.filter((a) => state.superficie[a].vulnId !== 'SAFE');
  let areaRed: AreaId | null = null;
  if (vulnerabili.length) {
    areaRed = vulnerabili[Math.floor(rnd() * vulnerabili.length)];
    const s = state.superficie[areaRed];
    s.vistaDalRed = true;
    addLog(
      state,
      'Red',
      `Informazione di partenza: ${areaRed}`,
      `${FONTE_INDIZIO[areaRed]} ${VULNS_BY_SIM_ID[s.vulnId]?.name}.`,
      'Molti attacchi reali partono da informazioni già in circolazione: fughe di dati, forum, broker che vendono accessi.',
      'Red'
    );
  }
  const altre = AREAS.filter((a) => a !== areaRed);
  const areaBlue = altre[Math.floor(rnd() * altre.length)];
  const sb = state.superficie[areaBlue];
  sb.vistaDalBlue = true;
  addLog(
    state,
    'Blue',
    `Ultimo audit: ${areaBlue}`,
    sb.vulnId === 'SAFE'
      ? `L'audit dell'anno scorso ha verificato l'area ${areaBlue}: è configurata in modo sicuro.`
      : `L'audit dell'anno scorso ha trovato in ${areaBlue}: ${VULNS_BY_SIM_ID[sb.vulnId]?.name}. Non è ancora stata corretta.`,
    'Un audit periodico dice al difensore dove sono le falle prima che le trovi un attaccante.',
    'Blue'
  );
}

/** Rivela al Red una condizione del profilo (una volta sola) e lo scrive nel registro. */
function scopriCondizione(state: GameState, id: CondizioneId, come: string): void {
  const c = state.condizioni.find((x) => x.id === id);
  if (!c || c.scopertaDalRed) return;
  c.scopertaDalRed = true;
  const d = CONDIZIONI[id];
  addLog(
    state,
    'Red',
    `${d.tipo === 'forte' ? 'Punto forte scoperto' : 'Punto debole scoperto'}: ${d.nome}`,
    `${come} ${d.effetto}`,
    d.realta,
    'Red'
  );
}

/* ------------------------------------------------------------------ */
/*  Effetti                                                             */
/* ------------------------------------------------------------------ */

function applicaAzioneFinale(state: GameState, cardId: string): string[] {
  const c = RED_CARDS[cardId];
  const code = c.effect_code;
  if (!code) return [];
  const colpiti: string[] = [];
  const furto = haSlot(state, 'BP-12') ? 1 : 2;
  const social = haSlot(state, 'BP-14') ? 0 : 1;

  const colpisci = (p: PatientState, d: number, violazione = true) => {
    colpiti.push(p.shortName);
    if (violazione) p.violato = true;
    colpisciPaziente(state, p, d);
  };

  switch (code) {
    case 'read1':
      for (const p of bersagliPazienti(state, 1)) colpisci(p, 1);
      break;
    case 'exfil2':
      for (const p of bersagliPazienti(state, 2)) colpisci(p, furto);
      state.fatturato -= 1;
      state.sanzioniDaAnnullare += 1;
      break;
    case 'exfil1':
      for (const p of bersagliPazienti(state, 1)) colpisci(p, furto);
      state.fatturato -= 1;
      state.sanzioniDaAnnullare += 1;
      break;
    case 'alter':
      for (const p of bersagliPazienti(state, 1)) colpisci(p, 2);
      state.fatturato -= 2;
      break;
    case 'ransom':
      for (const p of state.pazienti.filter((x) => !x.uscito)) colpisci(p, 1, false);
      state.fatturato -= haSlot(state, 'BP-13') ? 1 : BILANCIO.ransomFatturato;
      state.ransomwareSubiti += 1;
      break;
    case 'ddos':
      state.fatturato -= 3;
      break;
    case 'extort':
      for (const p of state.pazienti.filter((x) => x.violato && !x.uscito)) colpisci(p, 1, false);
      break;
    case 'fakenews':
    case 'account':
      for (const p of state.pazienti.filter((x) => !x.uscito)) colpisci(p, social, false);
      break;
  }
  state.puntiCartelle += DANNI_K7[code].punti;
  return colpiti;
}

/** Risolve l'attacco in corso: riuscito o fermato. */
function risolviAttacco(state: GameState, rispostaId: string | null): void {
  const atk = state.attaccoInCorso!;
  const c = RED_CARDS[atk.cardId];
  const rispostaForza = rispostaId ? (BLUE_CARDS[rispostaId].score ?? 0) : 0;
  const difesa = forzaDifesa(state, atk.categoria, rispostaForza);
  const fermato = difesa >= atk.punteggio;
  const difeseUsate: string[] = [];
  const slot = atk.difesaSlotUid ? state.blue.slot.find((s) => s.uid === atk.difesaSlotUid) : null;
  if (slot) difeseUsate.push(slot.id);
  if (rispostaId) difeseUsate.push(rispostaId);
  state.attaccoInCorso = null;

  if (fermato && difesa === 0) {
    // Nessuna difesa schierata: l'attacco è caduto per il profilo della clinica
    state.red.bruciateQuestoRound.push(atk.cardId);
    state.ultimoEsito = { cardId: atk.cardId, riuscito: false, punteggio: atk.punteggio, difesa, categoria: atk.categoria, difeseUsate, pazienti: [], round: state.round };
    const cause = state.condizioni.filter((x) => condizioneTocca(x.id, atk.cardId) && CONDIZIONI[x.id].tipo === 'forte');
    addLog(
      state,
      'Blue',
      `Attacco a vuoto: ${c.name}`,
      `${c.name} non ha effetto: ${cause.map((x) => CONDIZIONI[x.id].nome.toLowerCase()).join(', ') || 'la clinica resiste'}.`,
      'Non serve sempre una carta difesa: buone pratiche quotidiane (formazione, MFA, aggiornamenti) fermano molti attacchi da sole.'
    );
    return;
  }

  if (fermato) {
    if (slot) slot.rivelata = true;
    state.red.bruciateQuestoRound.push(atk.cardId);
    state.ultimoEsito = { cardId: atk.cardId, riuscito: false, punteggio: atk.punteggio, difesa, categoria: atk.categoria, difeseUsate, pazienti: [], round: state.round };
    addLog(
      state,
      'Blue',
      `Attacco fermato: ${c.name}`,
      `${c.name} (${CAT_LABEL[atk.categoria]} ${atk.punteggio}) fermato da una difesa ${CAT_LABEL[atk.categoria]} di forza ${difesa}.`,
      'Una difesa ferma gli attacchi della sua stessa categoria se ha forza uguale o maggiore.',
      'public',
      undefined,
      `Fermato da: ${difeseUsate.map((id) => BLUE_CARDS[id].name).join(' + ')}.`
    );
    return;
  }

  // Riuscito
  state.red.catena.push(atk.cardId);
  const colpiti = c.phase === 7 ? applicaAzioneFinale(state, atk.cardId) : [];
  state.ultimoEsito = { cardId: atk.cardId, riuscito: true, punteggio: atk.punteggio, difesa, categoria: atk.categoria, difeseUsate, pazienti: colpiti, round: state.round };
  addLog(
    state,
    'Red',
    `Attacco riuscito: ${c.name}`,
    `${c.name} (${CAT_LABEL[atk.categoria]} ${atk.punteggio}) supera la difesa (${difesa}).${c.phase === 7 && c.effect_code ? ` Effetto: ${DANNI_K7[c.effect_code].descrizione}.` : ' Entra nella catena e sblocca le fasi successive.'}${colpiti.length ? ` Pazienti colpiti: ${colpiti.join(', ')}.` : ''}`,
    c.phase === 7
      ? 'Le azioni finali colpiscono riservatezza, integrità o disponibilità dei dati, e la fiducia dei pazienti.'
      : 'Ogni fase riuscita porta l\'attaccante più vicino ai dati.'
  );
  controllaVittoria(state);
}

/* ------------------------------------------------------------------ */
/*  Reducer                                                             */
/* ------------------------------------------------------------------ */

export function applica(prevState: GameState, action: GameAction): GameState {
  if (prevState.fase === 'FINE_PARTITA') return prevState;
  const state: GameState = structuredClone(prevState);

  switch (action.type) {
    /* ---------------- BLUE ---------------- */
    case 'BLUE_GIOCA_CARTA': {
      if (state.fase !== 'TURNO_BLUE') throw new Error('Non è il turno del Blue');
      const cid = state.blue.mano[action.handIndex];
      if (!cid) throw new Error('Carta Blue non valida');
      const b = BLUE_CARDS[cid];
      if (motivoCartaBlue(state, cid) !== 'ok') throw new Error(`Carta ${cid} non giocabile ora`);

      state.blue.mano.splice(action.handIndex, 1);
      state.blue.budget -= b.cost;

      if (b.ruolo === 'difesa' || b.ruolo === 'supporto' || b.ruolo === 'effetto') {
        if (state.blue.slot.length >= 5) {
          const idx = state.blue.slot.findIndex((s) => s.uid === action.sostituisciSlotUid);
          if (idx < 0) throw new Error('Slot pieni: indica quale difesa sostituire');
          const [old] = state.blue.slot.splice(idx, 1);
          state.blue.scarti.push(old.id);
        }
        state.blue.slot.push({ uid: `S${state.nextSlotUid++}`, id: cid, rivelata: false });
        const chiuse: string[] = [];
        for (const v of b.closes) {
          const area = VULNS_BY_SIM_ID[v]?.area as AreaId | undefined;
          if (area && state.superficie[area].vulnId === v && !state.superficie[area].chiusa) {
            state.superficie[area].chiusa = true;
            chiuse.push(area);
          }
        }
        addLog(
          state,
          'Blue',
          'Difesa schierata',
          'Il Blue schiera una difesa coperta.',
          'Le difese restano coperte: l\'attaccante scopre cosa c\'è solo quando lo ferma.',
          'public',
          undefined,
          `Schierata: ${b.name}${b.categoria ? ` (${CAT_LABEL[b.categoria]}${b.score ? ` ${b.score}` : ' +1'})` : ''} (${b.cost} Budget).${chiuse.length ? ` Falla chiusa in ${chiuse.join(', ')}.` : ''}`
        );
        return state;
      }

      // Istantanee
      state.blue.scarti.push(cid);
      let dettaglio = '';
      switch (cid) {
        case 'BP-01':
        case 'BP-02': {
          const area = action.targetArea ?? bersagliChiusura(state, cid)[0];
          if (!area || !bersagliChiusura(state, cid).includes(area)) throw new Error('Area non valida');
          state.superficie[area].chiusa = true;
          dettaglio = `Falla chiusa in ${area}: ${VULNS_BY_SIM_ID[state.superficie[area].vulnId]?.name}.`;
          break;
        }
        case 'BD-09':
          state.blue.vedeOpzioniRed = true;
          dettaglio = 'Per questo round il Blue vede le carte che il Red può comprare.';
          break;
        case 'BD-10': {
          const s = state.superficie.PERSONE;
          s.vistaDalBlue = true;
          if (s.vulnId === 'PERS-1') {
            s.chiusa = true;
            dettaglio = 'Password rubate trovate e cambiate: falla Persone chiusa.';
          } else dettaglio = 'Nessuna password del personale nei data breach.';
          break;
        }
        case 'BD-11':
        case 'BD-12': {
          const n = cid === 'BD-11' ? 2 : 3;
          const nascoste = AREAS.filter((a) => !state.superficie[a].vistaDalBlue);
          const scelte = (action.targetAreas ?? []).filter((a) => nascoste.includes(a)).slice(0, n);
          let resto = nascoste.filter((a) => !scelte.includes(a));
          while (scelte.length < n && resto.length) {
            let a: AreaId;
            [a, state.rngState] = choice(state.rngState, resto);
            scelte.push(a);
            resto = resto.filter((x) => x !== a);
          }
          for (const a of scelte) state.superficie[a].vistaDalBlue = true;
          if (cid === 'BD-12') state.blue.vedeOpzioniRed = true;
          dettaglio = `Aree analizzate: ${scelte.map((a) => `${a} (${state.superficie[a].vulnId === 'SAFE' ? 'sicura' : VULNS_BY_SIM_ID[state.superficie[a].vulnId]?.name})`).join('; ')}.`;
          break;
        }
        case 'BR-01':
          state.blue.irPlanAttivo = true;
          dettaglio = 'Piano di risposta attivo: +2 a tutte le difese per questo round.';
          break;
        case 'BR-03':
        case 'BR-04': {
          const idx = ultimaCartaCatena(state, cid === 'BR-03' ? filtroFasi3a6 : filtroAccessi);
          const [rimossa] = state.red.catena.splice(idx, 1);
          dettaglio = `Rimossa dalla catena del Red: ${RED_CARDS[rimossa].name}. Le mosse che sbloccava tornano chiuse.`;
          break;
        }
        case 'BR-05':
          state.ransomwareRipristinati += 1;
          state.fatturato = Math.min(25, state.fatturato + 3);
          dettaglio = 'Archivio ripristinato dal backup offline: +3 Fatturato.';
          break;
        case 'BR-06':
          state.sanzioniDaAnnullare -= 1;
          state.fatturato = Math.min(25, state.fatturato + 1);
          dettaglio = 'Violazione notificata in tempo: sanzione annullata (+1 Fatturato).';
          break;
        case 'BR-07': {
          const da = state.pazienti.filter((p) => !p.uscito && p.trust < p.maxTrust).sort((a, c2) => a.trust - c2.trust).slice(0, 2);
          for (const p of da) p.trust += 1;
          dettaglio = `+1 Fiducia a ${da.map((p) => p.shortName).join(', ')}.`;
          break;
        }
      }
      const soloBlue = cid === 'BP-01' || cid === 'BP-02' || cid === 'BD-09' || cid === 'BD-10' || cid === 'BD-11' || cid === 'BD-12' || cid === 'BR-01';
      addLog(state, 'Blue', b.name, dettaglio, b.effettoV4, soloBlue ? 'Blue' : 'public');
      return state;
    }

    case 'BLUE_TERMINA_TURNO': {
      if (state.fase !== 'TURNO_BLUE') throw new Error('Non è il turno del Blue');
      state.fase = 'TURNO_RED';
      return state;
    }

    case 'BLUE_RISPOSTA': {
      if (state.fase !== 'RISPOSTA_BLUE' || !state.attaccoInCorso) throw new Error('Nessun attacco in corso');
      let rispostaId: string | null = null;
      if (action.handIndex !== null) {
        if (!risposteUtili(state).includes(action.handIndex)) throw new Error('Risposta non valida');
        rispostaId = state.blue.mano[action.handIndex];
        state.blue.mano.splice(action.handIndex, 1);
        state.blue.budget -= BLUE_CARDS[rispostaId].cost;
        state.blue.scarti.push(rispostaId);
      }
      state.fase = 'TURNO_RED';
      risolviAttacco(state, rispostaId);
      return state;
    }

    /* ---------------- RED ---------------- */
    case 'RED_USA_K1': {
      if (state.fase !== 'TURNO_RED') throw new Error('Non è il turno del Red');
      const c = RED_CARDS[action.cardId];
      if (!k1Utilizzabile(state, action.cardId)) throw new Error('Strumento non utilizzabile');
      state.red.risorse -= c.cost;
      state.red.strumentiUsatiQuestoRound.push(c.id);
      state.red.faseGiocataQuestoRound = 1;
      if (c.xforce) state.red.xforceAttivo = true;

      const waf = haSlot(state, 'BP-04') && c.webtool;
      const viste: AreaId[] = [];
      if (c.peek && !waf) {
        if (c.peek === 'dorks') {
          if (state.superficie.WEB.vulnId === 'WEB-2') viste.push('WEB');
        } else {
          for (const spec of c.peek) {
            if (spec === 'ANY') {
              const voluta = (action.targetAreas ?? []).find((a) => !state.superficie[a].vistaDalRed && !viste.includes(a));
              const nascoste = AREAS.filter((a) => !state.superficie[a].vistaDalRed && !viste.includes(a));
              if (voluta) viste.push(voluta);
              else if (nascoste.length) {
                let a: AreaId;
                [a, state.rngState] = choice(state.rngState, nascoste);
                viste.push(a);
              }
            } else if (spec === 'RETE|IOT') {
              const voluta = action.targetAreas?.[0];
              viste.push(voluta === 'RETE' || voluta === 'IOT' ? voluta : !state.superficie.RETE.vistaDalRed ? 'RETE' : 'IOT');
            } else viste.push(spec as AreaId);
          }
        }
      }
      for (const a of viste) {
        state.superficie[a].vistaDalRed = true;
        if (c.active) state.superficie[a].cubettoRosso = true;
      }

      // Ricognizione attiva: se il Blue sorveglia quella categoria, vede anche lui le aree
      let rilevata = false;
      if (c.active && viste.length) {
        const cat = c.traces[0] === 'NET' ? 'RETE' : c.traces[0] === 'WEB' ? 'WEB' : 'PERSONE';
        if (difesaSchierata(state, cat).forza > 0) {
          rilevata = true;
          for (const a of viste) state.superficie[a].vistaDalBlue = true;
        }
      }

      if (!state.red.catena.includes(c.id)) state.red.catena.push(c.id);

      // La ricognizione giusta rivela il profilo della clinica
      if (!waf) {
        for (const x of state.condizioni) {
          if (CONDIZIONI[x.id].rivelataDa.includes(c.id)) scopriCondizione(state, x.id, `${c.name} rivela un dettaglio sulla clinica:`);
        }
      }

      const esito = waf
        ? 'Il WAF della clinica blocca lo scanner: nessuna informazione.'
        : viste.length
          ? `Aree esplorate: ${viste.map((a) => `${a} → ${state.superficie[a].vulnId === 'SAFE' ? 'sicura' : VULNS_BY_SIM_ID[state.superficie[a].vulnId]?.name}`).join('; ')}.`
          : 'Informazioni raccolte sul personale e sui servizi.';
      addLog(
        state,
        'Red',
        `Ricognizione: ${c.name}`,
        esito,
        c.active
          ? 'Ricognizione attiva: funziona, ma lascia tracce che il Blue può vedere.'
          : 'Ricognizione passiva: usa fonti pubbliche e non lascia tracce.',
        'Red'
      );
      if (c.active && viste.length) {
        addLog(
          state,
          'Sistema',
          'Attività sospetta rilevata',
          rilevata
            ? `I sistemi della clinica registrano una scansione su ${viste.join(', ')}: ora sai cosa ha visto l'attaccante.`
            : `Qualcuno ha sondato ${viste.join(', ')}, ma non hai una difesa che sorvegli quel tipo di traffico.`,
          'Una scansione attiva lascia tracce nei log: con il sensore giusto il difensore scopre la stessa falla.',
          'Blue'
        );
      }
      return state;
    }

    case 'RED_COMPRA': {
      if (state.fase !== 'TURNO_RED') throw new Error('Non è il turno del Red');
      const m = motivoCartaRed(state, action.cardId);
      if (m.tipo !== 'ok') throw new Error(`Carta ${action.cardId} non acquistabile (${m.tipo})`);
      const c = RED_CARDS[action.cardId];
      state.red.risorse -= c.cost;
      state.red.faseGiocataQuestoRound = c.phase;

      if (c.phase === 2) {
        state.red.catena.push(c.id);
        addLog(
          state,
          'Red',
          `Preparazione: ${c.name}`,
          `Arma pronta. Sblocca: ${c.unlocks.map((u) => RED_CARDS[u].name).join(', ')}.`,
          'L\'armamento avviene sul computer dell\'attaccante: la clinica non vede nulla.',
          'Red'
        );
        return state;
      }

      state.red.attacchiFattiQuestoRound += 1;
      const { forza, xforce, modProfilo } = forzaAttacco(state, c.id);
      // Il Red scopre "a sue spese" le condizioni che toccano questo attacco
      for (const x of state.condizioni) {
        if (condizioneTocca(x.id, c.id)) scopriCondizione(state, x.id, `Durante l'attacco "${c.name}" ti accorgi che:`);
      }
      if (xforce) state.red.xforceAttivo = false;
      const cat = c.categoria!;
      const schierata = difesaSchierata(state, cat);
      state.attaccoInCorso = {
        cardId: c.id,
        punteggio: forza,
        modProfilo,
        categoria: cat,
        difesa: forzaDifesa(state, cat),
        difesaSlotUid: schierata.slotUid,
        xforceUsato: xforce,
        tracce: c.traces,
      };
      addLog(
        state,
        'Red',
        `Attacco: ${c.name}`,
        `Il Red attacca: ${c.name}, categoria ${CAT_LABEL[cat]}, forza ${forza}.`,
        'Ogni attacco ha una categoria e una forza: lo ferma solo una difesa della stessa categoria.'
      );

      // Il Blue può aggiungere una carta Risposta solo se l'attacco sta per passare e la risposta serve
      const sta_per_passare = state.attaccoInCorso.difesa < forza;
      const utili = sta_per_passare
        ? risposteUtili(state).filter((i) => forzaDifesa(state, cat, BLUE_CARDS[state.blue.mano[i]].score ?? 0) >= forza)
        : [];
      if (utili.length) {
        state.fase = 'RISPOSTA_BLUE';
        return state;
      }
      risolviAttacco(state, null);
      return state;
    }

    case 'RED_TERMINA_TURNO': {
      if (state.fase !== 'TURNO_RED') throw new Error('Non è il turno del Red');
      fineRound(state);
      return state;
    }

    case 'LAB_CHALLENGE_VERIFIED': {
      if (!state.labChallengesCompleted) state.labChallengesCompleted = [];
      if (state.labChallengesCompleted.includes(action.challengeId)) return state;
      state.labChallengesCompleted.push(action.challengeId);
      const nota = action.detail ? ` (${action.detail})` : '';

      if (action.challengeId === 'BLUE_FIREWALL_ACTIVE') {
        state.blue.budget += 1;
        state.superficie.RETE.vistaDalBlue = true;
        addLog(
          state,
          'Blue',
          '[LAB REALE] Contenimento iptables verificato',
          `Regola DROP reale confermata sul bersaglio${nota}: +1 Budget, area RETE ispezionata e +1 Difesa permanente su RETE e WEB.`,
          'Closed-loop SOC: il contenimento eseguito davvero con iptables rafforza la postura difensiva della clinica.'
        );
      } else if (action.challengeId === 'BLUE_SOC_THREAT_HUNT') {
        state.blue.budget += 1;
        state.superficie.WEB.vistaDalBlue = true;
        addLog(
          state,
          'Blue',
          '[LAB REALE] Threat Hunting SOC completato',
          `IP sorgente ostile identificato nella subnet isolata${nota}: +1 Budget e area WEB ispezionata.`,
          'Closed-loop Detection: identificare la sorgente reale nei log SOC accelera la risposta agli incidenti (MITRE M1047).'
        );
      } else if (action.challengeId === 'BLUE_HTTP_AUDIT') {
        state.blue.budget += 1;
        state.superficie.IOT.vistaDalBlue = true;
        addLog(
          state,
          'Blue',
          '[LAB REALE] Audit & Hardening HTTP verificato',
          `Analisi intestazioni/cookie HTTP o filtro porta 80 confermata${nota}: +1 Budget, area IOT ispezionata e +1 Difesa permanente su WEB e ACCESSI.`,
          'Closed-loop Hardening: rimuovere banner esposti e proteggere i cookie di sessione (HttpOnly/Secure) riduce la superficie Web.'
        );
      } else if (action.challengeId === 'RED_RECON_VERIFIED') {
        state.red.risorse += 1;
        state.superficie.WEB.vistaDalRed = true;
        addLog(
          state,
          'Red',
          '[LAB REALE] Ricognizione bersaglio verificata',
          `Fingerprinting reale confermato su bersaglio${nota}: +1 Risorsa e falla WEB rivelata (${state.superficie.WEB.vulnId === 'SAFE' ? 'sicura' : VULNS_BY_SIM_ID[state.superficie.WEB.vulnId]?.name}).`,
          'Closed-loop Red Team: le informazioni raccolte davvero con Nmap/HTTP guidano la Kill Chain.',
          'Red'
        );
      } else if (action.challengeId === 'RED_DVWA_SQLI') {
        state.red.risorse += 2;
        state.superficie.WEB.vistaDalRed = true;
        addLog(
          state,
          'Red',
          '[LAB REALE] Challenge SQL Injection DVWA completata',
          `Estrazione reale dal database DVWA confermata${nota}: +2 Risorse, area WEB rivelata e +1 Forza permanente agli attacchi WEB.`,
          'Closed-loop Exploitation: la verifica pratica su DVWA isolato dimostra la vulnerabilità applicativa (CWE-89 / T1190).',
          'Red'
        );
      } else if (action.challengeId === 'RED_DVWA_CMDI') {
        state.red.risorse += 2;
        state.superficie.IOT.vistaDalRed = true;
        addLog(
          state,
          'Red',
          '[LAB REALE] Challenge Command Injection DVWA completata',
          `Identità runtime del container bersaglio verificata${nota}: +2 Risorse, area IOT rivelata e +1 Forza permanente agli attacchi PC.`,
          'Closed-loop Execution: la mancata sanificazione di input shell abilita esecuzione comandi sul server (CWE-78 / T1059).',
          'Red'
        );
      } else if (action.challengeId === 'RED_DVWA_LFI') {
        state.red.risorse += 1;
        state.superficie.RETE.vistaDalRed = true;
        addLog(
          state,
          'Red',
          '[LAB REALE] Challenge File Inclusion (LFI) completata',
          `Lettura di un file locale sul bersaglio confermata${nota}: +1 Risorsa, area RETE rivelata e +1 Forza permanente agli attacchi DATI.`,
          'Closed-loop Collection: un path traversal non filtrato espone file di configurazione e account di sistema (CWE-22 / T1005).',
          'Red'
        );
      }
      return state;
    }
  }
  return state;
}

/** Categorie in ordine fisso (utile per l'interfaccia). */
export const ORDINE_CATEGORIE = CATEGORIE;
