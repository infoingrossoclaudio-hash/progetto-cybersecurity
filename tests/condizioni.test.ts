import { describe, expect, it } from 'vitest';
import {
  applica,
  CONDIZIONI,
  creaStato,
  estraiProfilo,
  forzaAttacco,
  pianificaPercorsi,
  vista,
} from '../src/engine';
import type { CondizioneId } from '../src/engine/condizioni';
import type { GameState } from '../src/engine/types';

const conProfilo = (condizioni: CondizioneId[]): GameState => {
  const s = creaStato({ seed: 7, threatAgent: 'Criminalità organizzata', condizioni });
  s.fase = 'TURNO_RED';
  s.red.risorse = 20;
  s.blue.mano = [];
  return s;
};

describe('Profilo della clinica', () => {
  it('estrae 2 punti forti e 1 debole in ambiti diversi, sempre uguale a parità di seed', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const p = estraiProfilo(seed);
      expect(p).toHaveLength(3);
      expect(p.filter((id) => CONDIZIONI[id].tipo === 'forte')).toHaveLength(2);
      expect(p.filter((id) => CONDIZIONI[id].tipo === 'debole')).toHaveLength(1);
      expect(new Set(p.map((id) => CONDIZIONI[id].ambito)).size).toBe(3);
      expect(estraiProfilo(seed)).toEqual(p);
    }
  });

  it('cambia da una partita all\'altra', () => {
    const profili = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) profili.add([...estraiProfilo(seed)].sort().join(','));
    expect(profili.size).toBeGreaterThanOrEqual(15);
  });

  it('personale formato: il phishing massivo non ha effetto e il Red lo scopre', () => {
    let s = conProfilo(['FORMAZIONE_PHISHING']);
    s.red.catena.push('K1-02', 'K2-01');
    expect(forzaAttacco(s, 'K3-01').forza).toBe(0);
    expect(vista(s, 'Red').condizioni).toEqual([]);
    s = applica(s, { type: 'RED_COMPRA', cardId: 'K3-01' });
    expect(s.ultimoEsito?.riuscito).toBe(false);
    expect(s.red.catena).not.toContain('K3-01');
    expect(vista(s, 'Red').condizioni).toEqual(['FORMAZIONE_PHISHING']);
  });

  it('punto debole: personale stanco alza la forza degli attacchi Persone', () => {
    const s = conProfilo(['PERSONALE_STANCO']);
    expect(forzaAttacco(s, 'K3-01').forza).toBe(3);
  });

  it('la ricognizione giusta rivela il profilo al Red, il Blue lo conosce da subito', () => {
    let s = conProfilo(['PERSONALE_STANCO', 'MFA']);
    expect(vista(s, 'Blue').condizioni).toEqual(['PERSONALE_STANCO', 'MFA']);
    expect(vista(s, 'Red').condizioniNascoste).toBe(2);
    s = applica(s, { type: 'RED_USA_K1', cardId: 'K1-03' }); // OSINT sui social
    expect(vista(s, 'Red').condizioni).toEqual(['PERSONALE_STANCO']);
    expect(vista(s, 'Red').condizioniNascoste).toBe(1);
  });
});

describe('Pianificatore della Kill Chain', () => {
  it('propone un percorso completo fino a K7 e un\'alternativa senza attacchi in comune', () => {
    const s = conProfilo([]);
    const { principale, alternativo } = pianificaPercorsi(vista(s, 'Red'));
    expect(principale).not.toBeNull();
    expect(principale!.passi[principale!.passi.length - 1].fase).toBe(7);
    expect(alternativo).not.toBeNull();
    const att = (p: typeof principale) => p!.passi.filter((x) => x.fase >= 3 && x.fase < 7).map((x) => x.cardId);
    expect(att(alternativo).some((id) => att(principale).includes(id))).toBe(false);
  });

  it('se il Red sa che il personale è formato, evita il phishing massivo', () => {
    const s = conProfilo(['FORMAZIONE_PHISHING']);
    s.condizioni[0].scopertaDalRed = true;
    const { principale, alternativo } = pianificaPercorsi(vista(s, 'Red'));
    for (const p of [principale, alternativo]) {
      if (p) expect(p.passi.map((x) => x.cardId)).not.toContain('K3-01');
    }
  });
});

describe('Situazione di partenza', () => {
  it('il Red parte conoscendo una falla vera, il Blue un\'altra area', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = creaStato({ seed, threatAgent: 'APT' });
      const red = Object.values(s.superficie).filter((a) => a.vistaDalRed);
      const blue = Object.values(s.superficie).filter((a) => a.vistaDalBlue);
      expect(red.length).toBeLessThanOrEqual(1);
      if (red.length) expect(red[0].vulnId).not.toBe('SAFE');
      expect(blue).toHaveLength(1);
      if (red.length) expect(blue[0].area).not.toBe(red[0].area);
    }
  });

  it('cambia da una partita all\'altra', () => {
    const partenze = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const s = creaStato({ seed, threatAgent: 'APT' });
      partenze.add(Object.values(s.superficie).filter((a) => a.vistaDalRed).map((a) => a.vulnId).join());
    }
    expect(partenze.size).toBeGreaterThanOrEqual(8);
  });
});
