import { describe, expect, it } from 'vitest';
import { scegliAzioneBlueNormale, scegliAzioneRedNormale } from '../src/ai';
import {
  activePlayerForPhase,
  applica,
  azioniLegali,
  creaStato,
  esportaReplay,
  getAttackScore,
  getDefenseOptions,
  getRedCost,
  getTracesOfAttack,
  isRedCardPlayable,
  ricostruisciDaReplay,
  vista,
} from '../src/engine';
import { GameAction } from '../src/engine/types';

function playAiTurnToPhase(
  initialState: ReturnType<typeof creaStato>,
  stopCondition: (s: ReturnType<typeof creaStato>) => boolean,
  maxSteps = 400
) {
  let state = initialState;
  let steps = 0;
  while (state.fase !== 'FINE_PARTITA' && !stopCondition(state) && steps < maxSteps) {
    const actor = activePlayerForPhase(state);
    if (!actor) break;
    const v = vista(state, actor);
    const legal = azioniLegali(state, actor);
    const action =
      actor === 'Red'
        ? scegliAzioneRedNormale(v, legal, state.rngState)
        : scegliAzioneBlueNormale(v, legal);
    state = applica(state, action);
    steps++;
  }
  return state;
}

describe('BREACH — Regole v3 (§7 & §13)', () => {
  it('Setup iniziale conforme a v3 (superficie 6 aree, 8 pazienti, Fatturato 25, Insider, Grey/White box)', () => {
    const black = creaStato({ seed: 10, threatAgent: 'Script kiddie', modalita: 'black' });
    expect(black.round).toBe(1);
    expect(black.fatturato).toBe(25);
    expect(black.pazienti).toHaveLength(8);
    expect(black.blue.mano).toHaveLength(5);
    expect(black.red.risorse).toBe(5);
    expect(black.blue.budget).toBe(5);
    expect(black.red.ricercheRimanenti).toBe(3);
    expect(Object.values(black.superficie).every((a) => !a.vistaDalRed && !a.vistaDalBlue)).toBe(true);

    const grey = creaStato({ seed: 10, threatAgent: 'Insider', modalita: 'grey' });
    expect(grey.red.indizi).toEqual(expect.arrayContaining(['I-PERS', 'I-FIS', 'I-CRED']));
    expect(grey.red.catena).toContain('K4-05');
    expect(Object.values(grey.superficie).filter((a) => a.vistaDalRed)).toHaveLength(2);

    const white = creaStato({ seed: 10, threatAgent: 'APT', modalita: 'white' });
    expect(Object.values(white.superficie).every((a) => a.vistaDalRed)).toBe(true);
  });

  it('Modificatori di costo e restrizioni Threat Agent', () => {
    const sk = creaStato({ seed: 1, threatAgent: 'Script kiddie' });
    expect(getRedCost(sk, 'K1-09')).toBe(0); // K1 attiva gratis
    expect(getRedCost(sk, 'K2-04')).toBe(0); // K2-04 gratis
    expect(getRedCost(sk, 'K1-01')).toBe(1); // K1 passiva non gratis
    sk.red.catena.push('K1-02', 'K2-06');
    sk.red.indizi.push('I-PERS');
    expect(isRedCardPlayable(sk, 'K2-01')).toBe(false);
    expect(isRedCardPlayable(sk, 'K2-06')).toBe(false);
    expect(isRedCardPlayable(sk, 'K3-07')).toBe(false);

    const apt = creaStato({ seed: 1, threatAgent: 'APT' });
    apt.red.catena.push('K1-10');
    apt.superficie.WEB.vulnId = 'WEB-2';
    apt.superficie.WEB.vistaDalRed = true;
    expect(isRedCardPlayable(apt, 'K7-03')).toBe(false);

    const crim = creaStato({ seed: 1, threatAgent: 'Criminalità organizzata' });
    expect(getRedCost(crim, 'K7-05')).toBe(2);
    expect(getRedCost(crim, 'K7-07')).toBe(2);

    const hack = creaStato({ seed: 1, threatAgent: 'Hacktivista' });
    expect(getRedCost(hack, 'K7-08')).toBe(2);
    expect(getAttackScore(hack, 'K7-08').score).toBe(4);
  });

  it('Ricognizione K1: WAF blocca K1-10/11/12, rilevamento attivo rivela al Blue, X-Force +1 e consumo', () => {
    let s = creaStato({ seed: 5, threatAgent: 'Criminalità organizzata', modalita: 'black' });
    s.superficie.WEB.vulnId = 'WEB-2';
    s.superficie.RETE.vulnId = 'RETE-1';
    s.fase = 'OPERAZIONI_RED';
    s.red.risorse = 10;

    // Blue ha WAF in slot e IDS di rete
    s.blue.slot.push(
      { uid: 'S1', id: 'BP-04', durata: 99, rivelata: false },
      { uid: 'S2', id: 'BD-02', durata: 99, rivelata: false }
    );

    // K1-10 Dirb bloccata dal WAF
    s = applica(s, { type: 'RED_USA_K1', cardId: 'K1-10' });
    expect(s.superficie.WEB.vistaDalRed).toBe(false);
    expect(s.superficie.WEB.cubettoRosso).toBe(false);
    expect(s.red.catena).toContain('K1-10'); // entra comunque in catena

    // K1-09 Nmap rilevato da BD-02 (NET): entrambi vedono RETE e IOT
    s = applica(s, { type: 'RED_USA_K1', cardId: 'K1-09' });
    expect(s.superficie.RETE.vistaDalRed).toBe(true);
    expect(s.superficie.IOT.vistaDalRed).toBe(true);
    expect(s.superficie.RETE.cubettoRosso).toBe(true);
    expect(s.superficie.RETE.vistaDalBlue).toBe(true);
    expect(s.superficie.IOT.vistaDalBlue).toBe(true);

    // K1-07 X-Force: +1 sul prossimo attacco con requires_vuln e poi consumato
    s = applica(s, { type: 'RED_USA_K1', cardId: 'K1-07' });
    expect(s.red.xforceAttivo).toBe(true);
    s.red.catena.push('K2-04');
    s.red.mano.push('K4-02');
    const atkIdx = s.red.mano.indexOf('K4-02');
    s = applica(s, { type: 'RED_GIOCA_CARTA', handIndex: atkIdx });
    expect(s.attaccoInCorso?.punteggio).toBe(6); // 5 + 1 X-Force
    s = applica(s, { type: 'BLUE_PASSA_RISPOSTA' });
    expect(s.red.xforceAttivo).toBe(false);
  });

  it('Forza difesa con tracce multiple, supporti (max +2), min_phase, BR-01 e effetti on-use', () => {
    let s = creaStato({ seed: 3, threatAgent: 'Insider', modalita: 'white' });
    s.fase = 'RISPOSTA_BLUE';
    s.blue.budget = 10;
    s.blue.slot.push(
      { uid: 'S1', id: 'BD-01', durata: 99, rivelata: false }, // support NET,WEB,AUTH,END,DATI
      { uid: 'S2', id: 'BD-07', durata: 4, rivelata: false },  // support FIS
      { uid: 'S3', id: 'BD-08', durata: 99, rivelata: false }, // support UMANO
      { uid: 'S4', id: 'BP-11', durata: 99, rivelata: false }  // AUTH, END, min_phase 5
    );

    // Contro K4-05 (fase 4, tracce AUTH per Insider), BP-11 NON è eligibile (min_phase 5)
    const optsK4 = getDefenseOptions(s, 'K4-05', getTracesOfAttack(s, 'K4-05'));
    expect(optsK4.some((o) => o.cardId === 'BP-11')).toBe(false);

    // Contro K7-05 Ransomware (END, NET, DATI, UMANO + AUTH per Insider), score 6
    const tracesRansom = getTracesOfAttack(s, 'K7-05');
    expect(tracesRansom).toContain('AUTH');
    const optsRansom = getDefenseOptions(s, 'K7-05', tracesRansom);
    const pamOpt = optsRansom.find((o) => o.cardId === 'BP-11');
    // BP-11 score 4 + 1 (2 tracce AUTH & END) + 2 support cap (BD-01 + BD-08) = 7
    expect(pamOpt?.force).toBe(7);

    // Verifica BR-01 somma 2 primarie (es. BP-06 score 3 + BR-02 score 4 vs K7-05 P6 senza supporti)
    s.blue.slot = [];
    s.blue.mano = ['BR-01', 'BR-02', 'BP-03'];
    s.red.catena = ['K4-02'];
    s.attaccoInCorso = { cardId: 'K7-05', punteggio: 6, tracce: ['END', 'NET', 'DATI', 'UMANO'], xforceUsato: false };
    // BR-02 (4+1=5) da sola non basta contro 6, ma con BP-03? BP-03 non vede END/NET/DATI/UMANO, usiamo BP-06 in slot
    s.blue.slot.push({ uid: 'S5', id: 'BP-06', durata: 4, rivelata: false });
    s.attaccoInCorso.tracce = ['END', 'NET', 'MAIL'];
    s = applica(s, {
      type: 'BLUE_RISPONDI',
      useIrPlanFromHand: true,
      primaries: [
        { source: 'slot', slotUid: 'S5' }, // BP-06: 3
        { source: 'hand', handIndex: 1 }, // BR-02: 4+1 = 5 -> totale 8 >= 6
      ],
    });
    expect(s.fase).toBe('OPERAZIONI_RED');
    expect(s.red.scarti).toContain('K7-05');
    expect(s.red.catena).not.toContain('K4-02'); // BR-02 bonifica K4!
  });

  it('Crittografia BP-12, Prebunking BP-14, Amplificatore SOCIAL, Pazienti speciali e GDPR', () => {
    let s = creaStato({ seed: 2, threatAgent: 'Hacktivista', modalita: 'white' });
    s.fase = 'RISPOSTA_BLUE';
    s.blue.slot.push({ uid: 'S1', id: 'BP-12', durata: 99, rivelata: false });
    s.pazienti = [
      {
        id: 'P1',
        name: 'Giovanni Esposito, 75',
        shortName: 'Giovanni Esposito',
        traits: '',
        value: 2,
        trust: 1,
        maxTrust: 3,
        reaction: '',
        actions: '',
        special: 'dialisi',
        violato: false,
        uscito: false,
        timer: null,
        nervoso: false,
      },
      {
        id: 'P2',
        name: 'Paolo Ricci, 45',
        shortName: 'Paolo Ricci',
        traits: '',
        value: 1,
        trust: 1,
        maxTrust: 2,
        reaction: '',
        actions: '',
        special: 'staff',
        violato: false,
        uscito: false,
        timer: null,
        nervoso: false,
      },
      {
        id: 'P3',
        name: 'Chiara Romano, 25',
        shortName: 'Chiara Romano',
        traits: '',
        value: 2,
        trust: 2,
        maxTrust: 1,
        reaction: '',
        actions: '',
        special: 'fake',
        violato: false,
        uscito: false,
        timer: null,
        nervoso: false,
      },
    ];

    // Esfiltrazione K7-03 con BP-12 -> danno Fiducia 1 invece di 2
    s.attaccoInCorso = { cardId: 'K7-03', punteggio: 3, tracce: ['WEB'], xforceUsato: false };
    s = applica(s, { type: 'BLUE_PASSA_RISPOSTA' });
    expect(s.fase).toBe('RED_SCEGLI_BERSAGLIO');
    s = applica(s, { type: 'RED_SCEGLI_PAZIENTI', patientIds: ['P1'] }); // Esposito -> trust 0 -> timer 2, NON uscito
    expect(s.pazienti[0].trust).toBe(0);
    expect(s.pazienti[0].uscito).toBe(false);
    expect(s.pazienti[0].timer).toBe(2);
    expect(s.violazioneVeraQuestoRound).toBe(true);
    expect(s.notifichePendenti).toEqual([2]);

    // Amplificatore SOCIAL: violazioneVeraQuestoRound = true -> K7-08 fa 2 danni invece di 1,
    // colpisce sia Romano (trust 2, special fake) sia Ricci (trust 1) -> entrambi escono!
    s.fase = 'RISPOSTA_BLUE';
    s.attaccoInCorso = { cardId: 'K7-08', punteggio: 4, tracce: ['SOCIAL'], xforceUsato: false };
    s = applica(s, { type: 'BLUE_PASSA_RISPOSTA' });
    expect(s.pazienti[2].trust).toBe(0); // Romano 2 - 2 = 0 -> esce!
    expect(s.pazienti[2].uscito).toBe(true);
    expect(s.pazientiUsciti).toBe(2);

    // Con Prebunking BP-14 + violazioneVeraQuestoRound -> 1 - 1 + 1 = 1 danno su nuovo paziente
    s.pazienti.push({
      id: 'P4',
      name: 'Maria Lombardi, 67',
      shortName: 'Maria Lombardi',
      traits: '',
      value: 1,
      trust: 2,
      maxTrust: 3,
      reaction: '',
      actions: '',
      special: null,
      violato: false,
      uscito: false,
      timer: null,
      nervoso: false,
    });
    s.blue.slot.push({ uid: 'S2', id: 'BP-14', durata: 99, rivelata: false });
    s.fase = 'RISPOSTA_BLUE';
    s.attaccoInCorso = { cardId: 'K7-09', punteggio: 5, tracce: ['SOCIAL', 'AUTH'], xforceUsato: false };
    s = applica(s, { type: 'BLUE_PASSA_RISPOSTA' });
    expect(s.pazienti[3].trust).toBe(1); // Lombardi 2 - 1 = 1 (Prebunking attenua l'amplificatore)
  });

  it('BD-09 Threat Intelligence riordina le prime 3 carte di un mazzo di fase del Red', () => {
    let s = creaStato({ seed: 7, threatAgent: 'APT' });
    // Avanza fino a PIANIFICAZIONE_BLUE
    s = playAiTurnToPhase(s, (st) => st.fase === 'PIANIFICAZIONE_BLUE');
    const topBefore = s.red.mazziFase[4].slice(-3);
    expect(topBefore.length).toBeGreaterThan(0);

    s.blue.budget = 5;
    s.blue.mano = ['BD-09'];
    s = applica(s, { type: 'BLUE_GIOCA_CARTA', handIndex: 0, targetPile: 4 });
    expect(s.fase).toBe('BLUE_ORDINA_MAZZO');
    expect(s.blue.ordinaMazzoCorrente?.topCards).toEqual(topBefore);

    const revOrder = topBefore.map((_, idx) => topBefore.length - 1 - idx);
    s = applica(s, { type: 'BLUE_ORDINA_MAZZO_CONFERMA', order: revOrder });
    expect(s.fase).toBe('PIANIFICAZIONE_BLUE');
    expect(s.red.mazziFase[4].slice(-topBefore.length)).toEqual([...topBefore].reverse());
  });

  it('Ricerca mirata x3 mette le scartate in fondo al mazzo e scarta fino a 7', () => {
    let s = creaStato({ seed: 11, threatAgent: 'APT' });
    const pile2Before = [...s.red.mazziFase[2]];
    const top3 = pile2Before.slice(-3);
    s = applica(s, { type: 'RED_SCEGLI_MAZZO', pile: 2 });
    expect(s.red.ricercaCorrente?.revealed).toEqual(top3);
    s = applica(s, { type: 'RED_SCEGLI_CARTA_RICERCA', cardIndex: 1 });
    expect(s.red.mano).toContain(top3[1]);
    expect(s.red.mazziFase[2][0]).toBe(top3[2]);
    expect(s.red.mazziFase[2][1]).toBe(top3[0]);
  });

  it('Vista nasconde rigorosamente le informazioni segrete avversarie (§8)', () => {
    const s = creaStato({ seed: 12, threatAgent: 'Script kiddie', modalita: 'black' });
    s.blue.slot.push({ uid: 'S1', id: 'BP-05', durata: 99, rivelata: false });
    s.red.mano = ['K2-04'];
    s.superficie.RETE.vistaDalRed = true;
    s.superficie.RETE.cubettoRosso = true;

    const redView = vista(s, 'Red');
    expect(redView.blue.mano).toBeNull();
    expect(redView.blue.slot[0].id).toBeNull();
    expect(redView.superficie.RETE.vulnId).not.toBeNull();
    expect(redView.superficie.WEB.vulnId).toBeNull();

    const blueView = vista(s, 'Blue');
    expect(blueView.red.mano).toBeNull();
    expect(blueView.blue.slot[0].id).toBe('BP-05');
    expect(blueView.superficie.RETE.cubettoRosso).toBe(true);
    expect(blueView.superficie.RETE.vulnId).toBeNull();
  });

  it('Replay deterministico ricostruisce identicamente lo stato finale', () => {
    const start = creaStato({ seed: 99, threatAgent: 'Criminalità organizzata', modalita: 'grey' });
    let state = start;
    const actions: GameAction[] = [];
    let guard = 0;
    while (state.fase !== 'FINE_PARTITA' && guard < 800) {
      const actor = activePlayerForPhase(state)!;
      const v = vista(state, actor);
      const legal = azioniLegali(state, actor);
      const act =
        actor === 'Red'
          ? scegliAzioneRedNormale(v, legal, state.rngState)
          : scegliAzioneBlueNormale(v, legal);
      actions.push(act);
      state = applica(state, act);
      guard++;
    }
    expect(state.fase).toBe('FINE_PARTITA');
    const replay = esportaReplay(start, actions);
    const rebuilt = ricostruisciDaReplay(replay);
    expect(rebuilt).toEqual(state);
  });
});
