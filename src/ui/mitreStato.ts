import { RED_CARDS } from '../engine/data';
import { MITRE_RED } from '../engine/mitre';
import type { GameVista } from '../engine/types';

export type StatoTecnica = 'riuscita' | 'fermata' | 'nessuna';

/**
 * Stato di ogni tecnica ATT&CK nella partita, dalla vista del giocatore.
 * Il Blue vede solo gli attacchi (fasi 3-7): ricognizione passiva e preparazione non lasciano tracce.
 */
export function statoTecniche(v: GameVista): Record<string, { stato: StatoTecnica; carte: string[] }> {
  const out: Record<string, { stato: StatoTecnica; carte: string[] }> = {};
  const visibile = (id: string) => v.viewer === 'Red' || (RED_CARDS[id]?.phase ?? 0) >= 3;
  const segna = (cardId: string, stato: StatoTecnica) => {
    if (!visibile(cardId)) return;
    for (const t of MITRE_RED[cardId]?.tecniche ?? []) {
      const cur = out[t.id];
      if (!cur) out[t.id] = { stato, carte: [cardId] };
      else {
        if (!cur.carte.includes(cardId)) cur.carte.push(cardId);
        if (stato === 'riuscita') cur.stato = 'riuscita';
      }
    }
  };
  // Attacchi fermati (dal registro pubblico)
  for (const e of v.registro) {
    const m = e.title.match(/^Attacco fermato: (.+)$/);
    if (!m) continue;
    const c = Object.values(RED_CARDS).find((x) => x.name === m[1]);
    if (c) segna(c.id, 'fermata');
  }
  // Mosse riuscite: la catena del Red
  for (const id of v.red.catena) segna(id, 'riuscita');
  return out;
}
