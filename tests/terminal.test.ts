import { describe, expect, it } from 'vitest';
import { scegliAzioneBlueNormale, scegliAzioneRedNormale } from '../src/ai';
import {
  activePlayerForPhase,
  applica,
  azioniLegali,
  BLUE_CARDS_LIST,
  creaStato,
  RED_CARDS_LIST,
  vista,
} from '../src/engine';
import { THREAT_AGENTS } from '../src/engine/types';
import { BLUE_SIM } from '../src/ui/kali/blue';
import { RED_SIM } from '../src/ui/kali/red';
import { socView } from '../src/ui/kali/soc';
import { buildTerminalEntries, TerminalEntry } from '../src/ui/terminalCommands';
import { calcolaGuida } from '../src/ui/killChainGuide';

describe('Terminale Kali simulato', () => {
  it('ogni carta Red ha un output simulato e una spiegazione', () => {
    for (const c of RED_CARDS_LIST) {
      expect(RED_SIM[c.id], c.id).toBeDefined();
      expect(RED_SIM[c.id].spiega.length, c.id).toBeGreaterThan(20);
    }
  });

  it('ogni carta Red da K3 in poi ha anche l\'esito positivo', () => {
    for (const c of RED_CARDS_LIST.filter((c) => c.phase >= 3)) {
      expect(RED_SIM[c.id].ok, c.id).toBeDefined();
    }
  });

  it('ogni carta Blue ha un output simulato', () => {
    for (const b of BLUE_CARDS_LIST) {
      expect(BLUE_SIM[b.id], b.id).toBeDefined();
    }
  });

  it('ogni attacco che lascia tracce ha una vista per il SOC', () => {
    for (const c of RED_CARDS_LIST.filter((c) => c.phase >= 3 && c.traces.length > 0)) {
      expect(socView(c.id), c.id).not.toBeNull();
    }
  });

  it('partite complete: nessun errore, output non vuoto, ricognizione e log del SOC restano privati', () => {
    const tutti: TerminalEntry[] = [];
    for (const agent of THREAT_AGENTS) {
      for (let seed = 1; seed <= 6; seed++) {
        let state = creaStato({ seed, threatAgent: agent, modalita: 'black' });
        let id = 1;
        let guard = 0;
        while (state.fase !== 'FINE_PARTITA' && guard < 1000) {
          const actor = activePlayerForPhase(state)!;
          const legal = azioniLegali(state, actor);
          const act =
            actor === 'Red'
              ? scegliAzioneRedNormale(vista(state, actor), legal, state.rngState)
              : scegliAzioneBlueNormale(vista(state, actor), legal);
          // La guida laterale si calcola per entrambe le fazioni senza errori
          for (const side of ['Red', 'Blue'] as const) {
            const g = calcolaGuida(vista(state, side), azioniLegali(state, side), side);
            expect(g.fasi).toHaveLength(7);
            if (side === 'Blue') expect(g.passi.length).toBeGreaterThan(0);
          }
          const next = applica(state, act);
          const entries = buildTerminalEntries(state, act, next, () => id++);
          for (const e of entries) {
            expect(e.command.length).toBeGreaterThan(0);
            expect(e.output.length).toBeGreaterThan(0);
            for (const l of e.output) expect(typeof l.text).toBe('string');
            // La ricognizione del Red e i log interni del SOC non devono mai essere pubblici
            if (act.type === 'RED_USA_K1') expect(e.visibleTo).not.toBe('both');
            if (e.side === 'Blue' && e.command.startsWith('tail')) expect(e.visibleTo).toBe('Blue');
          }
          tutti.push(...entries);
          state = next;
          guard++;
        }
      }
    }
    // Le partite devono aver prodotto sia attacchi che log del SOC
    expect(tutti.some((e) => e.side === 'Red' && e.cardId?.startsWith('K4'))).toBe(true);
    expect(tutti.some((e) => e.side === 'Blue' && e.spiega)).toBe(true);
    // Le schermate delle app compaiono per entrambe le fazioni
    expect(tutti.some((e) => e.side === 'Red' && e.schermo)).toBe(true);
    expect(tutti.some((e) => e.side === 'Blue' && e.schermo)).toBe(true);
  });
});
