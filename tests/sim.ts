import { scegliAzioneBlueNormale, scegliAzioneRedNormale } from '../src/ai';
import { activePlayerForPhase, applica, azioniLegali, creaStato, vista } from '../src/engine';
import type { ThreatAgentId } from '../src/engine/types';

export interface EsitoBatch {
  redPct: number;
  rounds: number;
  fatt: number;
  punti: number;
  attacchi: number;
  fermati: number;
  azioni: number;
}

/** Gioca n partite IA contro IA e restituisce le statistiche. */
export function runBatch(agent: ThreatAgentId, n: number, seedBase = 1): EsitoBatch {
  let red = 0;
  let rounds = 0;
  let fatt = 0;
  let punti = 0;
  let attacchi = 0;
  let fermati = 0;
  let azioni = 0;
  for (let i = 0; i < n; i++) {
    let s = creaStato({ seed: seedBase + i, threatAgent: agent });
    let guard = 0;
    while (s.fase !== 'FINE_PARTITA' && guard++ < 2000) {
      const actor = activePlayerForPhase(s)!;
      const legal = azioniLegali(s, actor);
      const v = vista(s, actor);
      const a = actor === 'Red' ? scegliAzioneRedNormale(v, legal, s.rngState) : scegliAzioneBlueNormale(v, legal);
      const prima = s.ultimoEsito;
      s = applica(s, a);
      if (s.ultimoEsito && s.ultimoEsito !== prima && (!prima || s.ultimoEsito.cardId !== prima.cardId || s.ultimoEsito.round !== prima.round || s.ultimoEsito.riuscito !== prima.riuscito)) {
        attacchi++;
        if (!s.ultimoEsito.riuscito) fermati++;
      }
    }
    azioni += guard;
    if (s.vincitore === 'Red') red++;
    rounds += s.round;
    fatt += s.fatturato;
    punti += s.puntiCartelle;
  }
  return { redPct: (red / n) * 100, rounds: rounds / n, fatt: fatt / n, punti: punti / n, attacchi: attacchi / n, fermati: fermati / n, azioni: azioni / n };
}
