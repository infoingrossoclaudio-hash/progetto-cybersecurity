import {
  AREA_VULN_POOLS,
  BLUE_CARDS,
  DECK_COPIES,
  EVENTS_LIST,
  PATIENTS_LIST,
  PERM_DURATION,
  RED_CARDS,
  RED_CARDS_LIST,
  THREAT_AGENTS_CONFIG,
  VULNS_BY_SIM_ID,
} from './data';
import {
  createLogEntry,
  eventConcept,
  formatBlueCardConcept,
  formatEventTitle,
  formatK1Log,
  formatVulnLabel,
  traceExplanation,
} from './log';
import { choice, nextInt, normalizeSeed, sample, shuffle } from './rng';
import {
  activePlayerForPhase,
  checkVictory,
  computeSinglePrimaryForce,
  computeSupportBonus,
  getAttackScore,
  getBlueCardCost,
  getRedCost,
  getTracesOfAttack,
} from './rules';
import {
  AREAS,
  AreaId,
  AreaSurfaceState,
  ClueId,
  EventId,
  GameAction,
  GameMode,
  GameState,
  PatientState,
  PlayerSide,
  SetupOptions,
  THREAT_AGENTS,
  TraceId,
} from './types';

function cloneState(state: GameState): GameState {
  return {
    ...state,
    superficie: {
      WEB: { ...state.superficie.WEB },
      RETE: { ...state.superficie.RETE },
      PERSONE: { ...state.superficie.PERSONE },
      FISICO: { ...state.superficie.FISICO },
      FORNITORI: { ...state.superficie.FORNITORI },
      IOT: { ...state.superficie.IOT },
    },
    red: {
      ...state.red,
      mano: [...state.red.mano],
      mazziFase: {
        2: [...state.red.mazziFase[2]],
        3: [...state.red.mazziFase[3]],
        4: [...state.red.mazziFase[4]],
        5: [...state.red.mazziFase[5]],
        6: [...state.red.mazziFase[6]],
        7: [...state.red.mazziFase[7]],
      },
      scarti: [...state.red.scarti],
      catena: [...state.red.catena],
      indizi: [...state.red.indizi],
      strumentiUsatiQuestoRound: [...state.red.strumentiUsatiQuestoRound],
      ricercaCorrente: state.red.ricercaCorrente
        ? {
            pile: state.red.ricercaCorrente.pile,
            revealed: [...state.red.ricercaCorrente.revealed],
          }
        : null,
    },
    blue: {
      ...state.blue,
      mano: [...state.blue.mano],
      mazzo: [...state.blue.mazzo],
      scarti: [...state.blue.scarti],
      slot: state.blue.slot.map((s) => ({ ...s })),
      ordinaMazzoCorrente: state.blue.ordinaMazzoCorrente
        ? {
            pile: state.blue.ordinaMazzoCorrente.pile,
            topCards: [...state.blue.ordinaMazzoCorrente.topCards],
          }
        : null,
    },
    pazienti: state.pazienti.map((p) => ({ ...p })),
    notifichePendenti: [...state.notifichePendenti],
    eventiMazzo: [...state.eventiMazzo],
    tracceViste: { ...state.tracceViste },
    attaccoInCorso: state.attaccoInCorso
      ? { ...state.attaccoInCorso, tracce: [...state.attaccoInCorso.tracce] }
      : null,
    bersaglioPendente: state.bersaglioPendente ? { ...state.bersaglioPendente } : null,
    registro: [...state.registro],
  };
}

function addLog(
  state: GameState,
  actor: PlayerSide | 'Sistema' | 'Evento',
  title: string,
  detail: string,
  concept: string,
  visibility: 'public' | 'Red' | 'Blue' = 'public',
  redDetail?: string,
  blueDetail?: string
): void {
  state.registro.push(
    createLogEntry(
      state.nextLogId++,
      state.round,
      actor,
      title,
      detail,
      concept,
      visibility,
      redDetail,
      blueDetail
    )
  );
}

function addClue(state: GameState, clue: ClueId): void {
  if (!state.red.indizi.includes(clue)) {
    state.red.indizi.push(clue);
  }
}

function removeClue(state: GameState, clue: ClueId): void {
  state.red.indizi = state.red.indizi.filter((c) => c !== clue);
}

function drawBlueUpTo(state: GameState, targetCount: number): void {
  while (state.blue.mano.length < targetCount && state.blue.mazzo.length > 0) {
    const card = state.blue.mazzo.pop()!;
    state.blue.mano.push(card);
  }
}

function setFinalVictory(state: GameState, winner: PlayerSide, cause: string): void {
  state.vincitore = winner;
  state.causaVittoria = cause;
  state.fase = 'FINE_PARTITA';
  const msg =
    winner === 'Red'
      ? `Vittoria Red Team (${state.threatAgent}): obiettivo raggiunto (${cause}).`
      : `Vittoria Blue Team: la Clinica Santa Venera ha resistito (${cause}).`;
  addLog(
    state,
    'Sistema',
    'Fine della partita',
    msg,
    winner === 'Red'
      ? 'La compromissione della riservatezza, integrità, disponibilità o fiducia dei pazienti ha superato la soglia critica.'
      : 'Prevenzione, rilevamento e risposta hanno contenuto l\'attaccante entro la fine del periodo operativo.'
  );
}

function checkAndApplyVictory(state: GameState): boolean {
  const v = checkVictory(state);
  if (v) {
    setFinalVictory(state, v.winner, v.cause);
    return true;
  }
  return false;
}

function checkPatientLeave(state: GameState, p: PatientState): void {
  if (p.timer === 0 && !p.uscito) {
    p.uscito = true;
    state.pazientiUsciti += 1;
    const penalty = p.value * 2 + (p.special === 'review' ? 1 : 0);
    state.fatturato -= penalty;
    addLog(
      state,
      'Sistema',
      `${p.shortName} cambia ospedale`,
      `${p.name} lascia la clinica (Fiducia 0). Impatto sul Fatturato: -${penalty}.`,
      'Nel modello Cyber-Social Security, il crollo della fiducia nel dominio cognitivo produce conseguenze fisiche ed economiche reali.'
    );
  }
}

function hitPatient(state: GameState, p: PatientState, damage: number): void {
  if (p.uscito || damage <= 0) return;
  p.trust = Math.max(0, p.trust - damage);
  if (p.trust <= 0 && p.timer === null) {
    p.timer = p.special === 'dialisi' ? 2 : 0;
  }
  checkPatientLeave(state, p);
}

function violatePatient(
  state: GameState,
  p: PatientState,
  damage: number,
  kind: 'read' | 'exfil' | 'alter'
): void {
  if (p.uscito) return;
  const hasCrypto = state.blue.slot.some((s) => BLUE_CARDS[s.id].crypto);
  const actualDmg = hasCrypto && kind === 'exfil' ? 1 : damage;

  if (!p.violato) {
    p.violato = true;
    if (state.threatAgent !== 'Hacktivista') {
      state.puntiCartelle += p.value;
    }
    if (p.special === 'vip') {
      state.fatturato -= 2;
      addLog(
        state,
        'Sistema',
        `Scandalo VIP: ${p.shortName}`,
        `La violazione di ${p.name} finisce sui giornali: -2 Fatturato.`,
        'La compromissione di dati ad alta visibilità mediatica amplifica immediatamente il danno reputazionale ed economico.'
      );
    }
    if (p.special === 'staff') {
      addClue(state, 'I-PERS');
      addLog(
        state,
        'Sistema',
        `Dipendente violato: ${p.shortName}`,
        `Il Red ottiene I-PERS dai dati interni di ${p.name}.`,
        'Dati sanitari di personale interno possono esporre ruoli, turni e contatti utili per ulteriori attacchi.'
      );
    }
  }
  hitPatient(state, p, actualDmg);
}

function beginTargetedSearchOrAdvance(state: GameState): void {
  const totalCards = ([2, 3, 4, 5, 6, 7] as const).reduce(
    (sum, p) => sum + state.red.mazziFase[p].length,
    0
  );
  if (state.red.ricercheRimanenti > 0 && totalCards > 0) {
    state.fase = 'RICERCA_MIRATA_SCEGLI_MAZZO';
    return;
  }
  state.red.ricercheRimanenti = 0;
  if (state.red.mano.length > 7) {
    state.fase = 'RED_SCARTA';
    return;
  }
  if (state.red.mano.length === 0 && totalCards === 0) {
    setFinalVictory(state, 'Blue', 'esaurimento');
    return;
  }
  state.fase = 'PIANIFICAZIONE_BLUE';
}

function startRoundSupply(state: GameState, budMod: number): void {
  const agentCfg = THREAT_AGENTS_CONFIG[state.threatAgent];
  state.red.risorse = Math.min(state.red.risorse, 2) + agentCfg.resources;
  state.blue.budget = Math.max(0, Math.min(state.blue.budget, 2) + 5 + budMod);
  state.red.ricercheRimanenti = 3;
  state.red.ricercaCorrente = null;
  state.red.attacchiFattiQuestoRound = 0;
  state.red.strumentiUsatiQuestoRound = [];
  state.blue.irPlanAttivoQuestoRound = false;
  state.blue.manoRedVisibileRound = false;
  state.violazioneVeraQuestoRound = false;

  drawBlueUpTo(state, 5);

  addLog(
    state,
    'Sistema',
    `Rifornimento Round ${state.round}`,
    `Red: ${state.red.risorse} Risorse · Blue: ${state.blue.budget} Budget (pesca fino a 5 carte).`,
    'Ogni settimana (round) i team ricevono risorse limitate con accumulo massimo di 2 unità dall\'avanzo precedente.'
  );

  beginTargetedSearchOrAdvance(state);
}

function startNextRound(state: GameState): void {
  state.round += 1;
  state.socialBonusQuestoRound = 0;
  state.umanoMalusQuestoRound = 0;
  state.eventoCorrente = null;

  let budMod = 0;
  if (state.round >= 2 && state.eventiMazzo.length > 0) {
    const ev = state.eventiMazzo.pop()!;
    state.eventoCorrente = ev;
    const title = formatEventTitle(ev);
    const concept = eventConcept(ev);

    if (ev === 'wrongmail') {
      const live = state.pazienti.filter((p) => !p.uscito);
      if (live.length > 0) {
        let chosen: PatientState;
        [chosen, state.rngState] = choice(state.rngState, live);
        hitPatient(state, chosen, 1);
        addLog(
          state,
          'Evento',
          title,
          `Errore umano: ${chosen.name} perde 1 Fiducia. Aggiunta una Notifica al Garante.`,
          concept
        );
      } else {
        addLog(state, 'Evento', title, 'Aggiunta una Notifica al Garante.', concept);
      }
      state.notifichePendenti.push(state.round + 1);
      if (checkAndApplyVictory(state)) return;
    } else if (ev === 'patchtue') {
      state.blue.patchTuesdaySconto = true;
      addLog(
        state,
        'Evento',
        title,
        'La prossima carta BP-01 Patch management giocata dal Blue costerà 0.',
        concept
      );
    } else if (ev === 'newcve') {
      const unseen = AREAS.filter((a) => !state.superficie[a].vistaDalRed);
      if (unseen.length > 0) {
        addLog(
          state,
          'Evento',
          title,
          'Nuova CVE pubblicata: il Red Team sceglie gratis 1 area da osservare.',
          concept
        );
        state.fase = 'EVENTO_SCELTA_RED';
        return;
      }
      addLog(state, 'Evento', title, 'Tutte le aree sono già note al Red Team.', concept);
    } else if (ev === 'news') {
      budMod = 2;
      if (state.regoleEstese) {
        for (const p of state.pazienti) {
          if (!p.uscito && p.trust === 1) {
            p.nervoso = true;
          }
        }
      }
      addLog(
        state,
        'Evento',
        title,
        'La direzione assegna +2 Budget al Blue questo round; i pazienti con Fiducia 1 diventano nervosi (+1 al prossimo attacco SOCIAL).',
        concept
      );
    } else if (ev === 'xmas') {
      budMod = -1;
      if (state.regoleEstese) {
        state.umanoMalusQuestoRound = 1;
      }
      addLog(
        state,
        'Evento',
        title,
        'Personale ridotto: Blue -1 Budget questo round e difese UMANO con -1 Forza.',
        concept
      );
    } else if (ev === 'garante') {
      const penalty = 3 * state.notifichePendenti.length;
      state.fatturato -= penalty;
      addLog(
        state,
        'Evento',
        title,
        penalty > 0
          ? `Ispezione immediata: -${penalty} Fatturato per ${state.notifichePendenti.length} violazioni non ancora notificate.`
          : 'Ispezione superata: nessuna violazione pendente da notificare.',
        concept
      );
      if (checkAndApplyVictory(state)) return;
    } else if (ev === 'newforn') {
      const forn = state.superficie.FORNITORI;
      if (forn.vulnId === 'SAFE' || forn.chiusa) {
        let newV: string;
        [newV, state.rngState] = choice(state.rngState, ['FORN-1', 'FORN-2']);
        forn.vulnId = newV;
        forn.chiusa = false;
        forn.vistaDalRed = false;
        forn.vistaDalBlue = false;
        forn.cubettoRosso = false;
        addLog(
          state,
          'Evento',
          title,
          'Un nuovo fornitore introduce una vulnerabilità coperta nell\'area FORNITORI.',
          concept
        );
      } else {
        addLog(
          state,
          'Evento',
          title,
          'Nuovo fornitore verificato: l\'area FORNITORI aveva già una vulnerabilità aperta.',
          concept
        );
      }
    } else if (ev === 'fakenews') {
      if (state.regoleEstese) {
        state.socialBonusQuestoRound = 1;
      }
      addLog(
        state,
        'Evento',
        title,
        'Amplificatore mediatico: le azioni SOCIAL di questo round infliggono +1 danno Fiducia.',
        concept
      );
    }
  }

  startRoundSupply(state, budMod);
}

function endRoundPhase(state: GameState): void {
  // 1. Slot durations -1, remove expired
  for (const s of state.blue.slot) {
    if (s.durata !== PERM_DURATION) {
      s.durata -= 1;
    }
  }
  const expired = state.blue.slot.filter((s) => s.durata <= 0).map((s) => BLUE_CARDS[s.id].name);
  state.blue.slot = state.blue.slot.filter((s) => s.durata > 0);
  if (expired.length > 0) {
    addLog(
      state,
      'Sistema',
      'Difese temporanee scadute',
      `Rimosse dallo schieramento: ${expired.join(', ')}.`,
      'I controlli a tempo richiedono rinnovo o monitoraggio continuo per mantenere la copertura.'
    );
  }

  // 2. Ransomware & DDoS ongoing damage
  if (state.ransomwareAttivo) {
    state.fatturato -= 2;
    addLog(
      state,
      'Sistema',
      'Impatto continuo Ransomware',
      'EHR bloccato dal ransomware: -2 Fatturato a fine round.',
      'L\'indisponibilità prolungata dei sistemi clinici genera perdite operative continue fino al ripristino.'
    );
  }
  if (state.ddosRoundResidui > 0) {
    state.fatturato -= 2;
    state.ddosRoundResidui -= 1;
    addLog(
      state,
      'Sistema',
      'Impatto DDoS',
      'Portale prenotazioni irraggiungibile: -2 Fatturato.',
      'Gli attacchi di negazione del servizio (Disponibilità) bloccano l\'accesso dei pazienti ai servizi.'
    );
  }

  // 3. Patient timers (e.g. Esposito 2 rounds)
  for (const p of state.pazienti) {
    if (p.timer !== null && p.timer > 0) {
      p.timer -= 1;
      checkPatientLeave(state, p);
    }
  }

  // 4. Due GDPR notifications
  const due = state.notifichePendenti.filter((d) => d <= state.round);
  if (due.length > 0) {
    const fine = 3 * due.length;
    state.fatturato -= fine;
    state.notifichePendenti = state.notifichePendenti.filter((d) => d > state.round);
    addLog(
      state,
      'Sistema',
      'Sanzione GDPR art. 33',
      `${due.length} violazioni non notificate entro la scadenza: -${fine} Fatturato.`,
      'Il mancato rispetto della finestra legale di notifica al Garante comporta sanzioni pecuniarie.'
    );
  }

  // 5. Check victory
  if (checkAndApplyVictory(state)) return;

  // 6. Round 10 limit
  if (state.round >= 10) {
    setFinalVictory(state, 'Blue', 'sopravvivenza');
    return;
  }

  startNextRound(state);
}

function finalizeAttackSuccess(state: GameState, cardId: string): void {
  const c = RED_CARDS[cardId];
  for (const g of c.gains) {
    addClue(state, g);
  }
  if (c.phase < 7 || c.unlocks.length > 0) {
    state.red.catena.push(cardId);
  } else {
    state.red.scarti.push(cardId);
  }

  const act = c.effect_code;
  if (!act) {
    if (checkAndApplyVictory(state)) return;
    state.fase = 'OPERAZIONI_RED';
    return;
  }

  if (act === 'read1' || act === 'exfil1' || act === 'exfil2' || act === 'alter') {
    const live = state.pazienti.filter((p) => !p.uscito);
    const count = act === 'exfil2' ? 2 : 1;
    const damage = act === 'read1' ? 1 : 2;
    const kind = act === 'read1' ? 'read' : act === 'alter' ? 'alter' : 'exfil';

    if (act === 'alter') {
      state.fatturato -= 2;
      state.alterazioniRiuscite += 1;
    }

    if (live.length === 0) {
      state.violazioneVeraQuestoRound = true;
      state.notifichePendenti.push(state.round + 1);
      if (checkAndApplyVictory(state)) return;
      state.fase = 'OPERAZIONI_RED';
      return;
    }

    state.bersaglioPendente = {
      cardId,
      effectCode: act,
      count,
      damage,
      kind,
    };
    state.fase = 'RED_SCEGLI_BERSAGLIO';
    return;
  }

  if (act === 'ransom') {
    state.ransomwareAttivo = true;
    state.ransomwareRiuscito = true;
    state.violazioneVeraQuestoRound = true;
    for (const p of state.pazienti) {
      hitPatient(state, p, 1);
    }
    state.notifichePendenti.push(state.round + 1);
    addLog(
      state,
      'Red',
      `Ransomware riuscito (${cardId})`,
      'Tutti i pazienti perdono 1 Fiducia; -2 Fatturato a fine di ogni round fino a BP-13 + BR-05. Aggiunta notifica GDPR.',
      'Un ransomware cifra i sistemi sanitari compromettendo Disponibilità e continuità clinica.'
    );
  } else if (act === 'ddos') {
    state.ddosRoundResidui = 2;
    addLog(
      state,
      'Red',
      `DDoS riuscito (${cardId})`,
      'Portale prenotazioni bloccato: -2 Fatturato per i prossimi 2 round.',
      'Una botnet satura i servizi esposti compromettendo la Disponibilità senza necessariamente accedere ai dati.'
    );
  } else if (act === 'extort' || act === 'fakenews' || act === 'account') {
    const hasPrebunk = state.blue.slot.some((s) => BLUE_CARDS[s.id].prebunk);
    let baseDmg = 1;
    if (hasPrebunk) baseDmg -= 1;
    if (state.regoleEstese) {
      if (state.violazioneVeraQuestoRound) baseDmg += 1;
      if (state.socialBonusQuestoRound > 0) baseDmg += 1;
    }

    const targets = state.pazienti.filter((p) => {
      if (p.uscito) return false;
      if (act === 'extort') return p.violato;
      if (act === 'fakenews') return p.trust <= 1 || (p.special === 'fake' && p.trust <= 2);
      return true;
    });

    let affected = 0;
    for (const p of targets) {
      let dmg = baseDmg;
      if (state.regoleEstese && p.nervoso) {
        dmg += 1;
        p.nervoso = false;
      }
      dmg = Math.max(0, dmg);
      if (dmg > 0) {
        hitPatient(state, p, dmg);
        affected += 1;
      }
    }

    addLog(
      state,
      'Red',
      `Azione informativa riuscita (${c.name})`,
      hasPrebunk && baseDmg <= 0
        ? 'Il Prebunking ai pazienti attenua la campagna di disinformazione: nessun danno netto.'
        : `Campagna nel dominio cognitivo su ${affected} pazienti.`,
      'Le operazioni informative (doppia estorsione, domini sosia, account ufficiali compromessi) colpiscono la fiducia dei pazienti.'
    );
  }

  if (checkAndApplyVictory(state)) return;
  state.fase = 'OPERAZIONI_RED';
}

function applySlotDefenseEffects(state: GameState, cardId: string): void {
  const b = BLUE_CARDS[cardId];
  for (const clue of b.removes_clues) {
    removeClue(state, clue);
  }
  if (b.isolate) {
    const idx = state.red.catena.findIndex((cid) => RED_CARDS[cid].phase === 4);
    if (idx !== -1) {
      const [removed] = state.red.catena.splice(idx, 1);
      state.red.scarti.push(removed);
      addLog(
        state,
        'Blue',
        'Isolamento host: bonifica K4',
        `BR-02 rimuove dalla Catena del Red la carta ${removed} (${RED_CARDS[removed].name}).`,
        'Isolare l\'endpoint compromesso interrompe la persistenza dell\'exploit nella Kill Chain.'
      );
    }
  }
  if (b.honeypot && state.red.mano.length > 0) {
    let dropIdx: number;
    [dropIdx, state.rngState] = nextInt(state.rngState, state.red.mano.length);
    const [dropped] = state.red.mano.splice(dropIdx, 1);
    state.red.scarti.push(dropped);
    addLog(
      state,
      'Blue',
      'Cartella civetta (Honeypot)',
      `L'inganno costringe il Red a scartare una carta dalla mano.`,
      'Gli honeypot individuano l\'intruso in fase finale e ne bruciano gli strumenti operativi.',
      'public',
      `Scartata dalla tua mano: ${dropped} (${RED_CARDS[dropped].name}).`
    );
  }
  if (b.takedown) {
    const idx = state.red.catena.indexOf('K2-02');
    if (idx !== -1) {
      const [removed] = state.red.catena.splice(idx, 1);
      state.red.scarti.push(removed);
      addLog(
        state,
        'Blue',
        'Takedown dominio sosia',
        'BR-08 bonifica K2-02 (Kit di phishing su dominio sosia) dalla Catena.',
        'La rimozione legale e tecnica dei domini sosia neutralizza le campagne Doppelgänger.'
      );
    }
  }
}

export function creaStato(options: SetupOptions = {}): GameState {
  const numericSeed = normalizeSeed(options.seed ?? 1);
  let rng = numericSeed;

  let agent = options.threatAgent;
  if (!agent) {
    [agent, rng] = choice(rng, THREAT_AGENTS);
  }
  const modalita: GameMode = options.modalita ?? 'black';
  const regoleEstese = options.regoleEstese ?? true;

  // Surface
  const superficie = {} as Record<AreaId, AreaSurfaceState>;
  for (const area of AREAS) {
    let vulnId: string;
    [vulnId, rng] = choice(rng, AREA_VULN_POOLS[area]);
    superficie[area] = {
      area,
      vulnId,
      chiusa: false,
      vistaDalRed: modalita === 'white',
      vistaDalBlue: false,
      cubettoRosso: false,
    };
  }

  // Red phase piles (K2..K7, excluding K1 toolkit)
  const redDeckAll = [...RED_CARDS_LIST.filter((c) => c.phase > 1).map((c) => c.id)];
  for (const extra of DECK_COPIES.red_extra_copies) {
    if (RED_CARDS[extra].phase > 1) {
      redDeckAll.push(extra);
    }
  }
  let shuffledRed: string[];
  [shuffledRed, rng] = shuffle(rng, redDeckAll);

  const mazziFase: Record<2 | 3 | 4 | 5 | 6 | 7, string[]> = {
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
    7: [],
  };
  for (const cid of shuffledRed) {
    const ph = RED_CARDS[cid].phase;
    if (ph >= 2 && ph <= 7) {
      mazziFase[ph as 2 | 3 | 4 | 5 | 6 | 7].push(cid);
    }
  }

  // Blue deck
  const blueDeckAll = [...Object.keys(BLUE_CARDS), ...DECK_COPIES.blue_extra_copies];
  let shuffledBlue: string[];
  [shuffledBlue, rng] = shuffle(rng, blueDeckAll);

  // Patients (8 out of 12)
  let pickedPatients;
  [pickedPatients, rng] = sample(rng, PATIENTS_LIST, 8);
  const pazienti: PatientState[] = pickedPatients.map((p, i) => ({
    id: `P${i + 1}`,
    name: p.name,
    shortName: p.name.split(',')[0],
    traits: p.traits,
    value: p.value,
    trust: p.trust,
    maxTrust: p.trust,
    reaction: p.reaction,
    actions: p.actions,
    special: p.special,
    violato: false,
    uscito: false,
    timer: null,
    nervoso: false,
  }));

  // Events
  const eventIds: EventId[] = EVENTS_LIST.map((e) => e.id);
  let shuffledEvents: EventId[];
  [shuffledEvents, rng] = shuffle(rng, eventIds);

  const indizi: ClueId[] = [];
  const catena: string[] = [];
  if (agent === 'Insider') {
    indizi.push('I-PERS', 'I-FIS', 'I-CRED');
    catena.push(options.startingK4 ?? 'K4-05');
  }
  if (modalita === 'grey') {
    if (!indizi.includes('I-PERS')) indizi.push('I-PERS');
    let greyAreas: AreaId[];
    [greyAreas, rng] = sample(rng, AREAS, 2);
    for (const a of greyAreas) {
      superficie[a].vistaDalRed = true;
    }
  }

  const tracceViste = {
    NET: 0,
    WEB: 0,
    AUTH: 0,
    MAIL: 0,
    END: 0,
    FIS: 0,
    DATI: 0,
    UMANO: 0,
    SOCIAL: 0,
  } as Record<TraceId, number>;

  const state: GameState = {
    seed: numericSeed,
    rngState: rng,
    round: 1,
    fase: 'RICERCA_MIRATA_SCEGLI_MAZZO',
    threatAgent: agent,
    modalita,
    regoleEstese,
    superficie,
    red: {
      risorse: 0,
      mano: [],
      mazziFase,
      scarti: [],
      catena,
      indizi,
      strumentiUsatiQuestoRound: [],
      xforceAttivo: false,
      attacchiFattiQuestoRound: 0,
      ricercheRimanenti: 3,
      ricercaCorrente: null,
    },
    blue: {
      budget: 0,
      mano: [],
      mazzo: shuffledBlue,
      scarti: [],
      slot: [],
      irPlanAttivoQuestoRound: false,
      patchTuesdaySconto: false,
      manoRedVisibileRound: false,
      ordinaMazzoCorrente: null,
    },
    pazienti,
    fatturato: 25,
    puntiCartelle: 0,
    pazientiUsciti: 0,
    alterazioniRiuscite: 0,
    ransomwareAttivo: false,
    ransomwareRiuscito: false,
    ddosRoundResidui: 0,
    notifichePendenti: [],
    eventiMazzo: shuffledEvents,
    eventoCorrente: null,
    violazioneVeraQuestoRound: false,
    socialBonusQuestoRound: 0,
    umanoMalusQuestoRound: 0,
    tracceViste,
    attaccoInCorso: null,
    bersaglioPendente: null,
    nextSlotUid: 1,
    nextLogId: 1,
    registro: [],
    vincitore: null,
    causaVittoria: null,
  };

  addLog(
    state,
    'Sistema',
    'Avvio simulazione BREACH — Clinica Santa Venera',
    `Threat Agent: ${agent} · Modalità: ${modalita.toUpperCase()} BOX · Seme: ${numericSeed}.`,
    'Ogni area dell\'ospedale nasconde una vulnerabilità o una Configurazione sicura da scoprire con ricognizione o VA.'
  );

  startRoundSupply(state, 0);
  return state;
}

export function applica(prevState: GameState, action: GameAction): GameState {
  if (prevState.fase === 'FINE_PARTITA') {
    throw new Error('La partita è già terminata.');
  }
  const expectedActor = activePlayerForPhase(prevState);
  if (!expectedActor) {
    throw new Error(`Nessun giocatore attivo per la fase ${prevState.fase}`);
  }

  const state = cloneState(prevState);

  switch (action.type) {
    case 'EVENTO_SCEGLI_AREA': {
      if (state.fase !== 'EVENTO_SCELTA_RED') throw new Error('Fase non valida per EVENTO_SCEGLI_AREA');
      const surf = state.superficie[action.area];
      if (!surf || surf.vistaDalRed) throw new Error('Area già vista o non valida');
      surf.vistaDalRed = true;
      addLog(
        state,
        'Red',
        `CVE critica su ${action.area}`,
        `Il Red Team osserva gratuitamente l'area ${action.area}.`,
        'Le nuove CVE pubbliche orientano la ricognizione offensiva verso i servizi esposti.',
        'public',
        `Scoperto su ${action.area}: ${formatVulnLabel(surf.vulnId)}.`
      );
      startRoundSupply(state, 0);
      return state;
    }

    case 'RED_SCEGLI_MAZZO': {
      if (state.fase !== 'RICERCA_MIRATA_SCEGLI_MAZZO') {
        throw new Error('Fase non valida per RED_SCEGLI_MAZZO');
      }
      const pile = state.red.mazziFase[action.pile];
      if (!pile || pile.length === 0) {
        throw new Error(`Il mazzo K${action.pile} è vuoto`);
      }
      const count = Math.min(3, pile.length);
      const revealed = pile.slice(pile.length - count);
      state.red.ricercaCorrente = { pile: action.pile, revealed };
      state.fase = 'RICERCA_MIRATA_SCEGLI_CARTA';
      return state;
    }

    case 'RED_SCEGLI_CARTA_RICERCA': {
      if (state.fase !== 'RICERCA_MIRATA_SCEGLI_CARTA' || !state.red.ricercaCorrente) {
        throw new Error('Fase non valida per RED_SCEGLI_CARTA_RICERCA');
      }
      const { pile, revealed } = state.red.ricercaCorrente;
      if (action.cardIndex < 0 || action.cardIndex >= revealed.length) {
        throw new Error('Indice carta ricerca non valido');
      }
      const pileArr = state.red.mazziFase[pile];
      const chosenCard = revealed[action.cardIndex];
      // Remove all revealed from top of pile
      pileArr.splice(pileArr.length - revealed.length, revealed.length);
      // Put unchosen cards at bottom of pile (index 0)
      for (let i = 0; i < revealed.length; i++) {
        if (i !== action.cardIndex) {
          pileArr.unshift(revealed[i]);
        }
      }
      state.red.mano.push(chosenCard);
      state.red.ricercaCorrente = null;
      state.red.ricercheRimanenti -= 1;

      addLog(
        state,
        'Red',
        `Ricerca mirata K${pile}`,
        `Red preleva 1 carta dal mazzo di fase K${pile} (rimettendo le altre in fondo).`,
        'I mazzi separati per fase della Kill Chain modellano la ricerca mirata di strumenti adatti allo stato dell\'attacco.',
        'public',
        `Pescata dal mazzo K${pile}: ${chosenCard} (${RED_CARDS[chosenCard].name}).`
      );

      beginTargetedSearchOrAdvance(state);
      return state;
    }

    case 'RED_SCARTA_CARTA': {
      if (state.fase !== 'RED_SCARTA') throw new Error('Fase non valida per RED_SCARTA_CARTA');
      if (action.cardIndex < 0 || action.cardIndex >= state.red.mano.length) {
        throw new Error('Indice scarto non valido');
      }
      const [discarded] = state.red.mano.splice(action.cardIndex, 1);
      state.red.scarti.push(discarded);
      if (state.red.mano.length <= 7) {
        state.fase = 'PIANIFICAZIONE_BLUE';
      }
      return state;
    }

    case 'BLUE_GIOCA_CARTA': {
      if (state.fase !== 'PIANIFICAZIONE_BLUE') throw new Error('Fase non valida per BLUE_GIOCA_CARTA');
      if (action.handIndex < 0 || action.handIndex >= state.blue.mano.length) {
        throw new Error('Indice carta Blue non valido');
      }
      const cid = state.blue.mano[action.handIndex];
      const b = BLUE_CARDS[cid];
      const cost = getBlueCardCost(state, cid);
      if (cost > state.blue.budget) throw new Error('Budget insufficiente');

      state.blue.mano.splice(action.handIndex, 1);
      state.blue.budget -= cost;
      if (cid === 'BP-01' && state.blue.patchTuesdaySconto) {
        state.blue.patchTuesdaySconto = false;
      }

      if (b.play === 'slot') {
        if (state.blue.slot.length >= 5) throw new Error('Slot difensivi pieni');
        if (state.blue.slot.some((s) => s.id === cid)) throw new Error('Carta già schierata');
        state.blue.slot.push({
          uid: `S${state.nextSlotUid++}`,
          id: cid,
          durata: b.durationNum ?? PERM_DURATION,
          rivelata: false,
        });
        for (const v of b.closes) {
          const vDef = VULNS_BY_SIM_ID[v];
          if (vDef) {
            const surf = state.superficie[vDef.area as AreaId];
            if (surf.vulnId === v) {
              surf.chiusa = true;
            }
          }
        }
        if (cid === 'BP-08' || cid === 'BP-09' || cid === 'BP-10') {
          for (const clue of b.removes_clues) {
            removeClue(state, clue);
          }
        }
        addLog(
          state,
          'Blue',
          `Schieramento difesa coperta`,
          `Blue schiera una difesa coperta in uno slot (costo ${cost} Budget).`,
          formatBlueCardConcept(cid),
          'public',
          undefined,
          `Schierata negli slot: ${cid} (${b.name}).`
        );
        return state;
      }

      // Instant card goes to discard
      state.blue.scarti.push(cid);

      if (b.closes.length > 0) {
        const area = action.targetArea;
        if (!area) throw new Error('Serve targetArea per chiudere vulnerabilità');
        const surf = state.superficie[area];
        if (!surf.vistaDalBlue || surf.chiusa || !b.closes.includes(surf.vulnId)) {
          throw new Error('Vulnerabilità non valida per questa carta');
        }
        surf.chiusa = true;
        addLog(
          state,
          'Blue',
          `${b.name} (${cid})`,
          `Blue chiude ${formatVulnLabel(surf.vulnId)} nell'area ${area}.`,
          formatBlueCardConcept(cid)
        );
        return state;
      }

      if (b.va > 0) {
        const areas = action.targetAreas ?? [];
        const revealedLabels: string[] = [];
        for (const a of areas.slice(0, b.va)) {
          state.superficie[a].vistaDalBlue = true;
          revealedLabels.push(`${a}: ${formatVulnLabel(state.superficie[a].vulnId)}`);
        }
        if (cid === 'BD-12') {
          state.blue.manoRedVisibileRound = true;
        }
        addLog(
          state,
          'Blue',
          `${b.name} (${cid})`,
          `Blue analizza ${areas.length} aree della propria superficie${cid === 'BD-12' ? ' ed esamina la mano del Red' : ''}.`,
          formatBlueCardConcept(cid),
          'public',
          undefined,
          `Aree esaminate: ${revealedLabels.join(' · ')}.`
        );
        return state;
      }

      if (b.hibp) {
        const pers = state.superficie.PERSONE;
        pers.vistaDalBlue = true;
        let closedMsg = '';
        if (pers.vulnId === 'PERS-1' && !pers.chiusa) {
          pers.chiusa = true;
          closedMsg = ' V-PERS-1 individuata e chiusa (reset forzato).';
        }
        addLog(
          state,
          'Blue',
          `${b.name} (${cid})`,
          `Controllo Have I Been Pwned su PERSONE.${closedMsg}`,
          formatBlueCardConcept(cid),
          'public',
          undefined,
          `PERSONE: ${formatVulnLabel(pers.vulnId)}.${closedMsg}`
        );
        return state;
      }

      if (b.ti) {
        const pile = action.targetPile;
        if (!pile || state.red.mazziFase[pile].length === 0) {
          throw new Error('Mazzo Red non valido per BD-09');
        }
        const pArr = state.red.mazziFase[pile];
        const count = Math.min(3, pArr.length);
        const topCards = pArr.slice(pArr.length - count);
        state.blue.ordinaMazzoCorrente = { pile, topCards };
        state.fase = 'BLUE_ORDINA_MAZZO';
        addLog(
          state,
          'Blue',
          `${b.name} (${cid})`,
          `Blue analizza i feed IoC sulle prime ${count} carte del mazzo K${pile}.`,
          formatBlueCardConcept(cid)
        );
        return state;
      }

      if (b.irplan) {
        state.blue.irPlanAttivoQuestoRound = true;
        addLog(
          state,
          'Blue',
          `${b.name} (${cid})`,
          'Piano di risposta agli incidenti attivo: su un attacco di questo round Blue potrà sommare 2 difese primarie.',
          formatBlueCardConcept(cid)
        );
        return state;
      }

      if (b.hunt) {
        const idx = action.targetChainIndex;
        if (idx === undefined || idx < 0 || idx >= state.red.catena.length) {
          throw new Error('Indice Catena non valido per BR-03');
        }
        const [removed] = state.red.catena.splice(idx, 1);
        state.red.scarti.push(removed);
        addLog(
          state,
          'Blue',
          `${b.name} (${cid})`,
          `Threat hunting riuscito: bonificata ${removed} (${RED_CARDS[removed].name}) dalla Catena del Red.`,
          formatBlueCardConcept(cid)
        );
        return state;
      }

      if (b.rotate) {
        removeClue(state, 'I-CRED');
        const idx = state.red.catena.findIndex(
          (c) => RED_CARDS[c].phase === 4 && RED_CARDS[c].traces.includes('AUTH')
        );
        let removedMsg = '';
        if (idx !== -1) {
          const [removed] = state.red.catena.splice(idx, 1);
          state.red.scarti.push(removed);
          removedMsg = ` e bonificata ${removed} (${RED_CARDS[removed].name})`;
        }
        addLog(
          state,
          'Blue',
          `${b.name} (${cid})`,
          `Credenziali ruotate: scartato I-CRED${removedMsg}.`,
          formatBlueCardConcept(cid)
        );
        return state;
      }

      if (b.restore) {
        if (!state.ransomwareAttivo || !state.blue.slot.some((s) => s.id === 'BP-13')) {
          throw new Error('Ripristino non disponibile senza ransomware attivo e BP-13');
        }
        state.ransomwareAttivo = false;
        addLog(
          state,
          'Blue',
          `${b.name} (${cid})`,
          'Ripristino da backup offline immutabili completato: il ransomware è neutralizzato.',
          formatBlueCardConcept(cid)
        );
        return state;
      }

      if (b.notify) {
        if (state.notifichePendenti.length === 0) {
          throw new Error('Nessuna violazione da notificare');
        }
        state.notifichePendenti.shift();
        addLog(
          state,
          'Blue',
          `${b.name} (${cid})`,
          `Notifica al Garante inviata (restano ${state.notifichePendenti.length} scadenze pendenti).`,
          formatBlueCardConcept(cid)
        );
        return state;
      }

      if (b.comms) {
        const ids = action.targetPatientIds ?? [];
        const healed: string[] = [];
        for (const pid of ids.slice(0, 2)) {
          const pat = state.pazienti.find((p) => p.id === pid && !p.uscito);
          if (pat) {
            pat.trust += 1;
            pat.maxTrust = Math.max(pat.maxTrust, pat.trust);
            if (pat.trust > 0 && pat.timer !== null) {
              pat.timer = null;
            }
            healed.push(pat.shortName);
          }
        }
        addLog(
          state,
          'Blue',
          `${b.name} (${cid})`,
          `Comunicazione pubblica trasparente: +1 Fiducia a ${healed.join(', ')}.`,
          formatBlueCardConcept(cid)
        );
        return state;
      }

      return state;
    }

    case 'BLUE_ORDINA_MAZZO_CONFERMA': {
      if (state.fase !== 'BLUE_ORDINA_MAZZO' || !state.blue.ordinaMazzoCorrente) {
        throw new Error('Fase non valida per BLUE_ORDINA_MAZZO_CONFERMA');
      }
      const { pile, topCards } = state.blue.ordinaMazzoCorrente;
      if (action.order.length !== topCards.length) {
        throw new Error('Ordine non valido');
      }
      const pArr = state.red.mazziFase[pile];
      const reordered = action.order.map((idx) => topCards[idx]);
      pArr.splice(pArr.length - topCards.length, topCards.length, ...reordered);
      state.blue.ordinaMazzoCorrente = null;
      state.fase = 'PIANIFICAZIONE_BLUE';
      return state;
    }

    case 'BLUE_TERMINA_PIANIFICAZIONE': {
      if (state.fase !== 'PIANIFICAZIONE_BLUE') {
        throw new Error('Fase non valida per BLUE_TERMINA_PIANIFICAZIONE');
      }
      state.fase = 'OPERAZIONI_RED';
      return state;
    }

    case 'RED_USA_K1': {
      if (state.fase !== 'OPERAZIONI_RED') throw new Error('Fase non valida per RED_USA_K1');
      const cid = action.cardId;
      const c = RED_CARDS[cid];
      if (!c || c.phase !== 1) throw new Error('Carta K1 non valida');
      if (state.red.strumentiUsatiQuestoRound.includes(cid)) throw new Error('Strumento K1 già usato questo round');
      const cost = getRedCost(state, cid);
      if (cost > state.red.risorse) throw new Error('Risorse insufficienti');

      state.red.risorse -= cost;
      state.red.strumentiUsatiQuestoRound.push(cid);

      for (const g of c.gains) {
        addClue(state, g);
      }
      if (c.xforce) {
        state.red.xforceAttivo = true;
      }

      const hasWaf = state.blue.slot.some((s) => BLUE_CARDS[s.id].waf);
      const wafBlocked = Boolean(c.webtool && hasWaf);
      const peeked: AreaId[] = [];

      if (c.peek && !wafBlocked) {
        if (c.peek === 'dorks') {
          if (state.superficie.WEB.vulnId === 'WEB-2') {
            peeked.push('WEB');
          }
        } else {
          for (const spec of c.peek) {
            if (spec === 'ANY') {
              const target = (action.targetAreas ?? []).find(
                (a) => !state.superficie[a].vistaDalRed && !peeked.includes(a)
              );
              if (target) {
                peeked.push(target);
              } else {
                const unseen = AREAS.filter((a) => !state.superficie[a].vistaDalRed && !peeked.includes(a));
                if (unseen.length > 0) {
                  let chosen: AreaId;
                  [chosen, state.rngState] = choice(state.rngState, unseen);
                  peeked.push(chosen);
                }
              }
            } else if (spec === 'RETE|IOT') {
              const preferred = action.targetAreas?.[0];
              if (preferred === 'RETE' || preferred === 'IOT') {
                peeked.push(preferred);
              } else {
                peeked.push(!state.superficie.RETE.vistaDalRed ? 'RETE' : 'IOT');
              }
            } else {
              peeked.push(spec as AreaId);
            }
          }
        }
      }

      for (const a of peeked) {
        state.superficie[a].vistaDalRed = true;
        state.superficie[a].cubettoRosso = true;
      }

      let detected = false;
      if (c.active) {
        const tSet = new Set(c.traces);
        if (state.blue.slot.some((s) => BLUE_CARDS[s.id].checklist.some((t) => tSet.has(t)))) {
          detected = true;
          for (const a of peeked) {
            state.superficie[a].vistaDalBlue = true;
          }
        }
      }

      if (!state.red.catena.includes(cid)) {
        state.red.catena.push(cid);
      }

      const logInfo = formatK1Log(cid, peeked, detected, wafBlocked);
      // Informazione nascosta: il Blue non vede quale strumento ha usato il Red.
      addLog(state, 'Red', logInfo.title, logInfo.detail, logInfo.concept, 'Red', logInfo.redDetail);
      if (detected) {
        addLog(
          state,
          'Red',
          'Ricognizione rilevata',
          `I tuoi sistemi registrano una scansione (tracce: ${c.traces.join(', ')}). Aree sondate: ${peeked.join(', ')}.`,
          logInfo.concept,
          'Blue'
        );
      }
      return state;
    }

    case 'RED_GIOCA_CARTA': {
      if (state.fase !== 'OPERAZIONI_RED') throw new Error('Fase non valida per RED_GIOCA_CARTA');
      if (action.handIndex < 0 || action.handIndex >= state.red.mano.length) {
        throw new Error('Indice carta Red non valido');
      }
      const cid = state.red.mano[action.handIndex];
      const c = RED_CARDS[cid];
      const cost = getRedCost(state, cid);
      if (cost > state.red.risorse) throw new Error('Risorse insufficienti');

      state.red.mano.splice(action.handIndex, 1);
      state.red.risorse -= cost;

      if (c.phase === 2) {
        for (const g of c.gains) {
          addClue(state, g);
        }
        state.red.catena.push(cid);
        addLog(
          state,
          'Red',
          `Weaponization: ${c.name} (${cid})`,
          `Red prepara l'arma ${c.name} e la aggiunge alla Catena (non bloccabile).`,
          'La fase di Weaponization avviene sul sistema dell\'attaccante senza generare tracce sulla rete della clinica.',
          'Red'
        );
        addLog(
          state,
          'Red',
          'Il Red prepara qualcosa',
          'Il Red aggiunge una carta coperta alla sua Catena. Nessuna traccia nei tuoi sistemi.',
          'La fase di Weaponization avviene sul sistema dell\'attaccante senza generare tracce sulla rete della clinica.',
          'Blue'
        );
        return state;
      }

      // Phase 3-7 attack
      state.red.attacchiFattiQuestoRound += 1;
      const tracce = getTracesOfAttack(state, cid);
      for (const t of tracce) {
        state.tracceViste[t] = (state.tracceViste[t] ?? 0) + 1;
      }
      const { score, usesXForce } = getAttackScore(state, cid);
      state.attaccoInCorso = {
        cardId: cid,
        punteggio: score,
        tracce,
        xforceUsato: usesXForce,
      };
      state.fase = 'RISPOSTA_BLUE';

      addLog(
        state,
        'Red',
        `Attacco K${c.phase}: ${c.name} (${cid})`,
        `Red lancia ${c.name} con Punteggio ${score} (${traceExplanation(tracce)}). In attesa di risposta Blue.`,
        `Fase ${c.phase} della Cyber Kill Chain: il Blue può rispondere con una difesa la cui checklist intersechi le tracce dell'attacco.`
      );
      return state;
    }

    case 'RED_TERMINA_OPERAZIONI': {
      if (state.fase !== 'OPERAZIONI_RED') {
        throw new Error('Fase non valida per RED_TERMINA_OPERAZIONI');
      }
      endRoundPhase(state);
      return state;
    }

    case 'BLUE_RISPONDI': {
      if (state.fase !== 'RISPOSTA_BLUE' || !state.attaccoInCorso) {
        throw new Error('Fase non valida per BLUE_RISPONDI');
      }
      const atk = state.attaccoInCorso;
      const supportBonus = computeSupportBonus(state, atk.tracce);
      let totalForce = 0;
      let totalCost = 0;
      const usedNames: string[] = [];
      const handIndicesToRemove: number[] = [];

      if (action.useIrPlanFromHand) {
        const br01Idx = state.blue.mano.indexOf('BR-01');
        if (br01Idx === -1) throw new Error('BR-01 non presente in mano');
        totalCost += 2;
        state.blue.irPlanAttivoQuestoRound = true;
        handIndicesToRemove.push(br01Idx);
      }

      if (action.primaries.length > 1) {
        if (!state.blue.irPlanAttivoQuestoRound) {
          throw new Error('Servono i poteri di BR-01 per usare 2 difese primarie');
        }
        state.blue.irPlanAttivoQuestoRound = false;
      }

      // Remove hand cards in descending index order to preserve indices
      const resolvedCardIds: string[] = [];

      for (const p of action.primaries) {
        if (p.source === 'slot') {
          const slot = state.blue.slot.find((s) => s.uid === p.slotUid);
          if (!slot) throw new Error('Slot non trovato');
          slot.rivelata = true;
          const b = BLUE_CARDS[slot.id];
          totalForce += computeSinglePrimaryForce(state, b, atk.tracce, supportBonus);
          usedNames.push(`${b.name} (slot)`);
          resolvedCardIds.push(slot.id);
        } else {
          const cid = state.blue.mano[p.handIndex];
          if (!cid) throw new Error('Carta risposta non trovata in mano');
          const b = BLUE_CARDS[cid];
          totalCost += b.cost;
          totalForce += computeSinglePrimaryForce(state, b, atk.tracce, supportBonus);
          usedNames.push(`${b.name} (risposta)`);
          handIndicesToRemove.push(p.handIndex);
          resolvedCardIds.push(cid);
        }
      }

      if (totalCost > state.blue.budget) {
        throw new Error('Budget insufficiente per la risposta');
      }
      state.blue.budget -= totalCost;

      handIndicesToRemove.sort((a, b) => b - a);
      for (const idx of handIndicesToRemove) {
        const [removed] = state.blue.mano.splice(idx, 1);
        state.blue.scarti.push(removed);
      }

      if (atk.xforceUsato) {
        state.red.xforceAttivo = false;
      }

      const blocked = totalForce >= atk.punteggio;
      if (blocked) {
        // Apply on-use/block card effects
        for (const bId of resolvedCardIds) {
          applySlotDefenseEffects(state, bId);
        }
        state.red.scarti.push(atk.cardId);
        state.attaccoInCorso = null;
        state.fase = 'OPERAZIONI_RED';
        addLog(
          state,
          'Blue',
          `Attacco bloccato: ${RED_CARDS[atk.cardId].name}`,
          `Blue risponde con ${usedNames.join(' + ')}: Forza ${totalForce} >= Punteggio ${atk.punteggio}. L'attacco finisce negli scarti.`,
          'In caso di pareggio (Forza >= Punteggio) prevale la difesa, spezzando o ritardando la Kill Chain.'
        );
        return state;
      }

      // If not blocked, MFA still reveals and discards I-CRED per SPEC §7.4 ("Effetti al momento dell'uso")
      for (const bId of resolvedCardIds) {
        for (const clue of BLUE_CARDS[bId].removes_clues) {
          removeClue(state, clue);
        }
      }

      state.attaccoInCorso = null;
      addLog(
        state,
        'Red',
        `Difesa insufficiente contro ${RED_CARDS[atk.cardId].name}`,
        `Blue prova ${usedNames.join(' + ')} (Forza ${totalForce} < Punteggio ${atk.punteggio}): l'attacco riesce.`,
        'Se i controlli difensivi non raggiungono la soglia di rischio dell\'attacco, l\'avversario consolida la posizione.'
      );
      finalizeAttackSuccess(state, atk.cardId);
      return state;
    }

    case 'BLUE_PASSA_RISPOSTA': {
      if (state.fase !== 'RISPOSTA_BLUE' || !state.attaccoInCorso) {
        throw new Error('Fase non valida per BLUE_PASSA_RISPOSTA');
      }
      const atk = state.attaccoInCorso;
      if (atk.xforceUsato) {
        state.red.xforceAttivo = false;
      }
      state.attaccoInCorso = null;
      addLog(
        state,
        'Red',
        `Attacco a segno: ${RED_CARDS[atk.cardId].name}`,
        `Il Blue non oppone difese contro ${RED_CARDS[atk.cardId].name} (Punteggio ${atk.punteggio}).`,
        'Senza copertura sulle tracce generate, l\'azione della Kill Chain avanza senza opposizione.'
      );
      finalizeAttackSuccess(state, atk.cardId);
      return state;
    }

    case 'RED_SCEGLI_PAZIENTI': {
      if (state.fase !== 'RED_SCEGLI_BERSAGLIO' || !state.bersaglioPendente) {
        throw new Error('Fase non valida per RED_SCEGLI_PAZIENTI');
      }
      const pend = state.bersaglioPendente;
      const targets: PatientState[] = [];
      for (const pid of action.patientIds.slice(0, pend.count)) {
        const pat = state.pazienti.find((p) => p.id === pid && !p.uscito);
        if (pat && !targets.includes(pat)) {
          targets.push(pat);
        }
      }

      for (const pat of targets) {
        violatePatient(state, pat, pend.damage, pend.kind);
      }

      state.violazioneVeraQuestoRound = true;
      state.notifichePendenti.push(state.round + 1);
      state.bersaglioPendente = null;

      addLog(
        state,
        'Red',
        `Violazione cartelle (${RED_CARDS[pend.cardId].name})`,
        `Colpiti: ${targets.map((p) => p.name).join(', ')}. Aggiunta scadenza Notifica al Garante (fine Round ${state.round + 1}).`,
        'L\'accesso illecito o la sottrazione di cartelle cliniche attiva l\'obbligo di notifica GDPR art. 33 e riduce la fiducia dei pazienti.'
      );

      if (checkAndApplyVictory(state)) return state;
      state.fase = 'OPERAZIONI_RED';
      return state;
    }
  }
}
