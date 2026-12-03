import { describe, expect, it } from 'vitest';
import { BLUE_CARDS_LIST, MITRE_BLUE, MITRE_RED, RED_CARDS_LIST, TATTICA_BY_ID } from '../src/engine';

describe('MITRE ATT&CK', () => {
  it('ogni carta Red ha una mappatura (tecnica o nota che spiega perché manca)', () => {
    for (const c of RED_CARDS_LIST) {
      const m = MITRE_RED[c.id];
      expect(m, c.id).toBeDefined();
      expect(m.tecniche.length > 0 || Boolean(m.nota), c.id).toBe(true);
      for (const t of m.tecniche) {
        expect(t.id, c.id).toMatch(/^T\d{4}(\.\d{3})?$/);
        expect(TATTICA_BY_ID[t.tattica], `${c.id} ${t.tattica}`).toBeDefined();
      }
    }
  });
  it('ogni carta Blue ha una mappatura (mitigazione o nota)', () => {
    for (const b of BLUE_CARDS_LIST) {
      const m = MITRE_BLUE[b.id];
      expect(m, b.id).toBeDefined();
      expect(m.mitigazioni.length > 0 || Boolean(m.nota), b.id).toBe(true);
      for (const x of m.mitigazioni) expect(x.id, b.id).toMatch(/^M1\d{3}$/);
    }
  });
});
