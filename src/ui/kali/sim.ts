import type { AreaId, GameState, TraceId } from '../../engine/types';

/* ------------------------------------------------------------------ */
/*  Tipi comuni dell'output simulato                                    */
/* ------------------------------------------------------------------ */

export type Tone = 'plain' | 'ok' | 'warn' | 'err' | 'info' | 'dim';

/** Una riga di output del terminale simulato. */
export interface SimLine {
  text: string;
  tone?: Tone;
  /** Pausa (ms) prima che la riga compaia: simula il tempo reale del tool. */
  ms?: number;
  /** Spiegazione didattica di questa riga, mostrata sotto quando le note sono attive. */
  nota?: string;
}

/** Costruttore compatto di una riga. */
export const L = (text: string, tone: Tone = 'plain', ms = 60, nota?: string): SimLine => ({
  text,
  tone,
  ms,
  ...(nota ? { nota } : {}),
});

/* ------------------------------------------------------------------ */
/*  Indirizzi di fantasia                                               */
/*  Si usano solo range riservati alla documentazione (RFC 5737) e      */
/*  reti private: nessun indirizzo reale.                               */
/* ------------------------------------------------------------------ */

export const RED_IP = '203.0.113.47';
export const RED_C2 = 'c2.red-ops.net';
export const CLINIC_PUBLIC: Record<AreaId, string> = {
  WEB: '198.51.100.20',
  RETE: '198.51.100.10',
  PERSONE: '198.51.100.25',
  FISICO: '10.10.40.15',
  FORNITORI: '198.51.100.31',
  IOT: '198.51.100.44',
};

/* ------------------------------------------------------------------ */
/*  Contesto della simulazione                                          */
/* ------------------------------------------------------------------ */

export interface AreaScoperta {
  area: AreaId;
  /** sim_id della vulnerabilità (es. 'WEB-1') o 'SAFE'. */
  vuln: string;
}

export interface SimCtx {
  prev: GameState;
  next: GameState;
  /** Generatore deterministico: stessa azione, stesso output. */
  rnd: () => number;
  int: (min: number, max: number) => number;
  pick: <T>(arr: readonly T[]) => T;
  /** Ora simulata hh:mm:ss, che avanza a ogni chiamata. */
  clock: () => string;
  /** Data del log in formato syslog (es. "Nov 30 14:02:11"). */
  syslog: () => string;
  /** Aree appena scoperte dal Red con questa azione. */
  scoperte: AreaScoperta[];
  /** Aree indicate come bersaglio (K1 a scelta, carte Blue). */
  bersagli: AreaId[];
  /** Indizi appena ottenuti dal Red (nella v4 non ci sono più: resta vuoto). */
  nuoviIndizi: string[];
  /** WAF attivo (blocca i tool web). */
  waf: boolean;
  /** Tracce dell'attacco in corso, se c'è. */
  tracce: TraceId[];
  /** Difese usate dal Blue nella risposta. */
  difese: string[];
  /** Nomi brevi dei pazienti coinvolti (K7). */
  pazienti: string[];
  /** Vulnerabilità aperta (non SAFE, non chiusa) nell'area indicata, se nota. */
  vulnIn: (area: AreaId) => string | null;
}

/** mulberry32: piccolo PRNG con seme. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const MESI = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function creaCtx(
  prev: GameState,
  next: GameState,
  seedKey: string,
  extra: Partial<Pick<SimCtx, 'bersagli' | 'difese' | 'pazienti'>> = {}
): SimCtx {
  const rnd = mulberry32(hashString(`${seedKey}|${prev.round}|${prev.nextLogId}`));
  const int = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)];

  // Ogni round della partita corrisponde a un giorno simulato, dal 30 novembre 2026.
  const data = new Date(2026, 10, 29 + prev.round);
  const giorno = data.getDate();
  const mese = MESI[data.getMonth()];
  let secondi = 9 * 3600 + int(0, 8 * 3600);
  const fmt = (n: number) => String(n).padStart(2, '0');
  const clock = () => {
    secondi += int(1, 4);
    const h = Math.floor(secondi / 3600) % 24;
    const m = Math.floor((secondi % 3600) / 60);
    const s = secondi % 60;
    return `${fmt(h)}:${fmt(m)}:${fmt(s)}`;
  };
  const syslog = () => `${mese} ${String(giorno).padStart(2, ' ')} ${clock()}`;

  const AREE: AreaId[] = ['WEB', 'RETE', 'PERSONE', 'FISICO', 'FORNITORI', 'IOT'];
  const scoperte = AREE.filter((a) => !prev.superficie[a].vistaDalRed && next.superficie[a].vistaDalRed).map(
    (a) => ({ area: a, vuln: next.superficie[a].vulnId })
  );

  const nuoviIndizi: string[] = [];
  const waf = prev.blue.slot.some((s) => s.id === 'BP-04');
  const tracce = next.attaccoInCorso?.tracce ?? prev.attaccoInCorso?.tracce ?? [];

  const vulnIn = (area: AreaId) => {
    const s = prev.superficie[area];
    if (!s || s.chiusa || s.vulnId === 'SAFE') return null;
    return s.vulnId;
  };

  return {
    prev,
    next,
    rnd,
    int,
    pick,
    clock,
    syslog,
    scoperte,
    bersagli: extra.bersagli ?? [],
    nuoviIndizi,
    waf,
    tracce,
    difese: extra.difese ?? [],
    pazienti: extra.pazienti ?? [],
    vulnIn,
  };
}

/* ------------------------------------------------------------------ */
/*  Piccoli generatori di dati finti ma credibili                       */
/* ------------------------------------------------------------------ */

export const STAFF = [
  'm.rinaldi',
  'a.deluca',
  's.marino',
  'f.gallo',
  'r.costa',
  'l.bianchi',
  'g.esposito',
  'v.romano',
  'p.greco',
  'c.fontana',
  'helpdesk',
  'direzione',
  'amministrazione',
  'radiologia',
  'cup',
];

export function emails(ctx: SimCtx, n: number): string[] {
  const out = new Set<string>();
  while (out.size < n) out.add(`${ctx.pick(STAFF)}@santavenera.lab`);
  return [...out];
}

export function hex(ctx: SimCtx, len: number): string {
  let s = '';
  for (let i = 0; i < len; i++) s += '0123456789abcdef'[ctx.int(0, 15)];
  return s;
}

export function internalIp(ctx: SimCtx, subnet = 20): string {
  return `10.10.${subnet}.${ctx.int(11, 240)}`;
}

/** Riga di separazione stile tool. */
export const SEP = (): SimLine => L('-'.repeat(52), 'dim', 20);
