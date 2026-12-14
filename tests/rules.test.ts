import { describe, expect, it } from 'vitest';
import {
  applica,
  azioniLegali,
  BLUE_CARDS,
  creaStato,
  forzaDifesa,
  motivoCartaRed,
  RED_CARDS,
  RED_CARDS_LIST,
  validateLoadedData,
  vista,
} from '../src/engine';
import { pianificaPercorsi } from '../src/engine/planner';
import { bonusDifesa, checkVictory, forzaAttacco, hasCompletedKillChain } from '../src/engine/rules';
import type { GameState } from '../src/engine/types';

// Profilo della clinica vuoto: questi test controllano le regole base, senza punti forti/deboli
const base = (): GameState => creaStato({ seed: 42, threatAgent: 'Criminalità organizzata', condizioni: [], indiziIniziali: false });

describe('BREACH v4 — regole', () => {
  it('dati caricati e coerenti', () => {
    expect(() => validateLoadedData()).not.toThrow();
    for (const c of RED_CARDS_LIST) if (c.phase >= 3) expect(c.categoria).not.toBeNull();
  });

  it('setup: round 1, turno Blue, 5 carte in mano, fatturato 25, 8 pazienti', () => {
    const s = base();
    expect(s.round).toBe(1);
    expect(s.fase).toBe('TURNO_BLUE');
    expect(s.blue.mano).toHaveLength(5);
    expect(s.fatturato).toBe(25);
    expect(s.pazienti).toHaveLength(8);
    expect(s.red.risorse).toBeGreaterThanOrEqual(5);
  });

  it('le carte di fase 2+ si comprano solo se sbloccate dalla catena', () => {
    const s = base();
    expect(motivoCartaRed(s, 'K2-01').tipo).toBe('bloccata');
    s.red.catena.push('K1-02');
    expect(motivoCartaRed(s, 'K2-01').tipo).toBe('ok');
  });

  it('le carte che richiedono una falla servono la falla scoperta e aperta', () => {
    const s = base();
    s.red.catena.push('K1-09', 'K2-04', 'K3-03');
    s.superficie.WEB.vulnId = 'WEB-1';
    expect(motivoCartaRed(s, 'K4-03').tipo).toBe('falla');
    s.superficie.WEB.vistaDalRed = true;
    expect(motivoCartaRed(s, 'K4-03').tipo).toBe('ok');
    s.superficie.WEB.chiusa = true;
    expect(motivoCartaRed(s, 'K4-03').tipo).toBe('falla');
  });

  it('regola della difesa: stessa categoria e forza uguale o maggiore', () => {
    let s = base();
    s.blue.slot.push({ uid: 'S9', id: 'BP-05', rivelata: false }); // Firewall, Rete 4
    expect(forzaDifesa(s, 'RETE')).toBe(4);
    expect(forzaDifesa(s, 'WEB')).toBe(0);
    s.blue.slot.push({ uid: 'S10', id: 'BD-01', rivelata: false }); // SIEM +1
    expect(forzaDifesa(s, 'RETE')).toBe(5);
    expect(forzaDifesa(s, 'WEB')).toBe(0); // il supporto da solo non difende

    // Exploit VPN (Rete 5) contro Firewall + SIEM (5): fermato
    s.fase = 'TURNO_RED';
    s.red.risorse = 10;
    s.red.catena.push('K1-09', 'K2-04', 'K3-03');
    s.superficie.RETE.vulnId = 'RETE-1';
    s.superficie.RETE.vistaDalRed = true;
    s = applica(s, { type: 'RED_COMPRA', cardId: 'K4-02' });
    expect(s.ultimoEsito?.riuscito).toBe(false);
    expect(s.red.catena).not.toContain('K4-02');
    expect(s.blue.slot.find((x) => x.id === 'BP-05')?.rivelata).toBe(true);
    // Fermata: non si può riprovare nello stesso round
    expect(motivoCartaRed(s, 'K4-02').tipo).toBe('bruciata');
  });

  it('attacco riuscito: entra nella catena e sblocca le fasi successive dal round dopo', () => {
    let s = base();
    s.fase = 'TURNO_RED';
    s.red.risorse = 10;
    s.red.catena.push('K1-02', 'K2-01');
    s.blue.mano = [];
    s = applica(s, { type: 'RED_COMPRA', cardId: 'K3-01' });
    expect(s.ultimoEsito?.riuscito).toBe(true);
    expect(s.red.catena).toContain('K3-01');
    // Nello stesso turno la fase K4 è bloccata dal limite "1 fase a turno"
    expect(motivoCartaRed(s, 'K4-01').tipo).toBe('fase_usata');
    // Al round successivo diventa acquistabile
    s = applica(s, { type: 'RED_TERMINA_TURNO' });
    s = applica(s, { type: 'BLUE_TERMINA_TURNO' });
    s.red.risorse = 10;
    expect(motivoCartaRed(s, 'K4-01').tipo).toBe('ok');
  });

  it('vincolo 1 fase a turno: se Red fa Ricognizione (K1) non può comprare K2 nello stesso turno', () => {
    let s = base();
    s.fase = 'TURNO_RED';
    s.red.risorse = 10;
    s = applica(s, { type: 'RED_USA_K1', cardId: 'K1-02', targetAreas: ['WEB'] });
    expect(s.red.faseGiocataQuestoRound).toBe(1);
    expect(s.red.catena).toContain('K1-02');
    // K2-01 è sbloccata da K1-02, ma bloccata fino al prossimo turno
    expect(motivoCartaRed(s, 'K2-01')).toEqual({ tipo: 'fase_usata', fase: 1 });
    // Dal turno successivo è acquistabile
    s = applica(s, { type: 'RED_TERMINA_TURNO' });
    s = applica(s, { type: 'BLUE_TERMINA_TURNO' });
    expect(s.red.faseGiocataQuestoRound).toBeNull();
    expect(motivoCartaRed(s, 'K2-01').tipo).toBe('ok');
  });

  it('il Blue può aggiungere una Risposta quando serve a fermare l\'attacco', () => {
    let s = base();
    s.blue.slot.push({ uid: 'S9', id: 'BD-04', rivelata: false }); // EDR, PC 4
    s.blue.mano = ['BR-02', 'BP-01', 'BP-02', 'BR-07', 'BR-06']; // BR-02 Risposta PC 4
    s.blue.budget = 5;
    s.fase = 'TURNO_RED';
    s.red.risorse = 10;
    s.red.catena.push('K1-09', 'K2-04', 'K3-03', 'K4-02', 'K5-03', 'K6-01');
    s = applica(s, { type: 'RED_COMPRA', cardId: 'K7-05' }); // Ransomware, PC 6
    expect(s.fase).toBe('RISPOSTA_BLUE');
    const legali = azioniLegali(s, 'Blue');
    expect(legali).toContainEqual({ type: 'BLUE_RISPOSTA', handIndex: 0 });
    s = applica(s, { type: 'BLUE_RISPOSTA', handIndex: 0 });
    expect(s.ultimoEsito?.riuscito).toBe(false);
    expect(s.fatturato).toBe(25);
  });

  it('azioni finali: danni ai pazienti e punti al Red', () => {
    let s = base();
    s.fase = 'TURNO_RED';
    s.red.risorse = 10;
    s.red.catena.push('K1-09', 'K2-04', 'K3-03', 'K4-02', 'K5-03', 'K6-01');
    s.blue.mano = [];
    s = applica(s, { type: 'RED_COMPRA', cardId: 'K7-02' }); // furto di 2 cartelle
    expect(s.ultimoEsito?.riuscito).toBe(true);
    expect(s.puntiCartelle).toBe(2);
    expect(s.ultimoEsito?.pazienti).toHaveLength(2);
    expect(s.sanzioniDaAnnullare).toBe(1);
    expect(hasCompletedKillChain(s.red.catena)).toBe(true);
  });

  it('Kill Chain obbligatoria: il Red non può saltare fasi né vincere senza tutte e 7 le fasi (1→7)', () => {
    const s = base();
    s.fase = 'TURNO_RED';
    s.red.risorse = 10;
    // Con la sola Ricognizione (K1-10 Dirb) NON si sblocca più K7-03 (nessun salto 1 -> 7)
    s.red.catena.push('K1-10');
    expect(motivoCartaRed(s, 'K7-03').tipo).toBe('bloccata');
    // Anche con punti artificialmente alti, senza tutte e 7 le fasi checkVictory è null
    s.puntiCartelle = 10;
    expect(hasCompletedKillChain(s.red.catena)).toBe(false);
    expect(checkVictory(s)).toBeNull();
    // Completando le fasi 2..7 diventa vittoria Red
    s.red.catena.push('K2-04', 'K3-03', 'K4-04', 'K5-07', 'K6-04', 'K7-03');
    expect(hasCompletedKillChain(s.red.catena)).toBe(true);
    expect(checkVictory(s)?.winner).toBe('Red');
  });

  it('la mano del Blue si rinnova a ogni round', () => {
    let s = base();
    const prima = [...s.blue.mano];
    s = applica(s, { type: 'BLUE_TERMINA_TURNO' });
    s = applica(s, { type: 'RED_TERMINA_TURNO' });
    expect(s.round).toBe(2);
    expect(s.blue.mano).toHaveLength(5);
    expect(s.blue.mano).not.toEqual(prima);
  });

  it('informazione nascosta: il Red non vede le difese coperte né la mano del Blue', () => {
    const s = base();
    s.blue.slot.push({ uid: 'S9', id: 'BP-05', rivelata: false });
    s.superficie.WEB.chiusa = true; // area non scansionata dal Red: resta black box
    s.blue.irPlanAttivo = true;
    const v = vista(s, 'Red');
    expect(v.blue.slot[0].id).toBeNull();
    expect(v.blue.mano).toBeNull();
    expect(v.blue.budget).toBe(0);
    expect(v.blue.irPlanAttivo).toBe(false);
    expect(v.superficie.WEB.chiusa).toBe(false);
    expect(vista(s, 'Blue').red.disponibili).toBeNull();
  });

  it('black box iniziale: il pianificatore Red (planner.ts) è completamente cieco sulle carte coperte del Blue', () => {
    const s1 = base();
    const s2 = base();
    // In s2 il Blue schiera 5 difese coperte diverse, cambia mano, attiva IR Plan e chiude aree non scansionate dal Red
    s2.blue.slot.push(
      { uid: 'S10', id: 'BP-03', rivelata: false },
      { uid: 'S11', id: 'BP-04', rivelata: false },
      { uid: 'S12', id: 'BP-05', rivelata: false },
      { uid: 'S13', id: 'BP-06', rivelata: false },
      { uid: 'S14', id: 'BP-07', rivelata: false }
    );
    s2.blue.mano = ['BR-02', 'BR-08', 'BR-09', 'BP-01', 'BP-02'];
    s2.blue.budget = 0;
    s2.blue.irPlanAttivo = true;
    s2.superficie.WEB.chiusa = true;
    s2.superficie.RETE.chiusa = true;

    const p1 = pianificaPercorsi(vista(s1, 'Red'));
    const p2 = pianificaPercorsi(vista(s2, 'Red'));
    expect(p1).toEqual(p2);
  });

  it('il Blue vince dopo 10 round', () => {
    let s = base();
    for (let r = 0; r < 10; r++) {
      s = applica(s, { type: 'BLUE_TERMINA_TURNO' });
      s = applica(s, { type: 'RED_TERMINA_TURNO' });
    }
    expect(s.vincitore).toBe('Blue');
  });

  it('sfide lab closed-loop (4 Red + 3 Blue): applicano premi, visibilità e bonus permanenti senza duplicati', () => {
    let s = base();
    const resStart = s.red.risorse;
    const budStart = s.blue.budget;
    const pcCard = RED_CARDS_LIST.find((c) => c.categoria === 'PC' && (c.score ?? 0) > 0)!;
    const datiCard = RED_CARDS_LIST.find((c) => c.categoria === 'DATI' && (c.score ?? 0) > 0)!;
    const basePcForza = forzaAttacco(s, pcCard.id).forza;
    const baseDatiForza = forzaAttacco(s, datiCard.id).forza;
    const baseAccessiDef = bonusDifesa(s, 'ACCESSI');

    s = applica(s, { type: 'LAB_CHALLENGE_VERIFIED', side: 'Red', challengeId: 'RED_DVWA_CMDI', detail: 'www-data' });
    s = applica(s, { type: 'LAB_CHALLENGE_VERIFIED', side: 'Red', challengeId: 'RED_DVWA_CMDI', detail: 'duplicato' });
    s = applica(s, { type: 'LAB_CHALLENGE_VERIFIED', side: 'Red', challengeId: 'RED_DVWA_LFI', detail: 'daemon' });
    s = applica(s, { type: 'LAB_CHALLENGE_VERIFIED', side: 'Blue', challengeId: 'BLUE_SOC_THREAT_HUNT', detail: '172.18.0.2' });
    s = applica(s, { type: 'LAB_CHALLENGE_VERIFIED', side: 'Blue', challengeId: 'BLUE_HTTP_AUDIT', detail: 'PHPSESSID' });

    expect(s.red.risorse).toBe(resStart + 3);
    expect(s.blue.budget).toBe(budStart + 2);
    expect(s.superficie.IOT.vistaDalRed).toBe(true);
    expect(s.superficie.RETE.vistaDalRed).toBe(true);
    expect(s.superficie.WEB.vistaDalBlue).toBe(true);
    expect(s.superficie.IOT.vistaDalBlue).toBe(true);
    expect(forzaAttacco(s, pcCard.id).forza).toBe(basePcForza + 1);
    expect(forzaAttacco(s, datiCard.id).forza).toBe(baseDatiForza + 1);
    expect(bonusDifesa(s, 'ACCESSI')).toBe(baseAccessiDef + 1);
    expect(s.labChallengesCompleted).toEqual(['RED_DVWA_CMDI', 'RED_DVWA_LFI', 'BLUE_SOC_THREAT_HUNT', 'BLUE_HTTP_AUDIT']);
  });

  it('ogni carta Red e Blue ha un nome', () => {
    for (const id of Object.keys(RED_CARDS)) expect(RED_CARDS[id].name.length).toBeGreaterThan(2);
    for (const id of Object.keys(BLUE_CARDS)) expect(BLUE_CARDS[id].effettoV4.length).toBeGreaterThan(5);
  });
});
