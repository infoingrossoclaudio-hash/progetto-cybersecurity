import { RED_CARDS } from './data';
import { Categoria } from './types';

/**
 * Profilo della clinica: a ogni partita la Clinica Santa Venera ha punti forti e punti deboli diversi.
 * Così la Kill Chain migliore cambia da una partita all'altra (es. il personale è formato e
 * non ci casca col phishing, ma i PC di reparto sono obsoleti).
 *
 * Il Blue conosce il profilo della sua clinica. Il Red lo scopre con la ricognizione giusta
 * oppure "a sue spese", quando un attacco ne viene influenzato.
 */

export const CONDIZIONI_IDS = [
  'FORMAZIONE_PHISHING',
  'MFA',
  'PATCH',
  'SEGMENTAZIONE',
  'VIGILANZA',
  'EDR',
  'PERSONALE_STANCO',
  'PC_OBSOLETI',
  'PORTALE_TRASCURATO',
  'PASSWORD_CONDIVISE',
] as const;
export type CondizioneId = (typeof CONDIZIONI_IDS)[number];

export interface CondizioneDef {
  id: CondizioneId;
  tipo: 'forte' | 'debole';
  nome: string;
  /** Cosa succede nel gioco. */
  effetto: string;
  /** Il corrispettivo nel mondo reale (per la parte didattica). */
  realta: string;
  /** Modificatore alla forza degli attacchi colpiti (negativo = la clinica resiste). */
  modificatore: number;
  /** Attacchi colpiti: per categoria e/o per carta. */
  categoria?: Categoria;
  carte?: string[];
  /** Categoria "occupata" dalla condizione: due condizioni della stessa partita non si sovrappongono. */
  ambito: Categoria;
  /** Carte di ricognizione (K1) che rivelano la condizione al Red. */
  rivelataDa: string[];
  /** Mitigazione MITRE ATT&CK collegata (solo per i punti forti). */
  mitre?: string;
}

export const CONDIZIONI: Record<CondizioneId, CondizioneDef> = {
  FORMAZIONE_PHISHING: {
    id: 'FORMAZIONE_PHISHING',
    tipo: 'forte',
    nome: 'Personale formato contro il phishing',
    effetto: 'Phishing massivo, spear phishing e allegato infetto: forza −2. Il personale segnala le email sospette.',
    realta: 'Campagne di phishing simulato e formazione periodica riducono drasticamente i clic sui link malevoli.',
    modificatore: -2,
    carte: ['K3-01', 'K3-02', 'K4-01'],
    ambito: 'PERSONE',
    rivelataDa: ['K1-02', 'K1-03', 'K1-15'],
    mitre: 'M1017 User Training',
  },
  MFA: {
    id: 'MFA',
    tipo: 'forte',
    nome: 'Autenticazione a più fattori (MFA)',
    effetto: 'Tutti gli attacchi Accessi: forza −2. Una password rubata da sola non basta.',
    realta: 'Con l\'MFA il credential stuffing e il furto di password perdono gran parte dell\'efficacia.',
    modificatore: -2,
    categoria: 'ACCESSI',
    ambito: 'ACCESSI',
    rivelataDa: ['K1-05', 'K1-13'],
    mitre: 'M1032 Multi-factor Authentication',
  },
  PATCH: {
    id: 'PATCH',
    tipo: 'forte',
    nome: 'Aggiornamenti installati ogni mese',
    effetto: 'Exploit della VPN, del plugin WordPress e SQL injection: forza −2.',
    realta: 'Un patch management regolare chiude le vulnerabilità note prima che gli exploit pubblici circolino.',
    modificatore: -2,
    carte: ['K4-02', 'K4-03', 'K4-04'],
    ambito: 'WEB',
    rivelataDa: ['K1-09', 'K1-11', 'K1-12', 'K1-13'],
    mitre: 'M1051 Update Software',
  },
  SEGMENTAZIONE: {
    id: 'SEGMENTAZIONE',
    tipo: 'forte',
    nome: 'Rete divisa per reparti',
    effetto: 'Movimento laterale, beacon HTTPS e DNS tunneling: forza −2.',
    realta: 'La segmentazione impedisce a chi entra da un PC di raggiungere i server dei dati clinici.',
    modificatore: -2,
    carte: ['K5-04', 'K6-01', 'K6-02'],
    ambito: 'RETE',
    rivelataDa: ['K1-04', 'K1-09'],
    mitre: 'M1030 Network Segmentation',
  },
  VIGILANZA: {
    id: 'VIGILANZA',
    tipo: 'forte',
    nome: 'Badge e vigilanza in corsia',
    effetto: 'Tailgating, USB in sala d\'attesa e PC sbloccato: forza −2.',
    realta: 'Controllo degli accessi fisici e porte a badge fermano chi prova a entrare fingendosi paziente.',
    modificatore: -2,
    carte: ['K3-06', 'K3-04', 'K4-09'],
    ambito: 'PERSONE',
    rivelataDa: ['K1-14'],
  },
  EDR: {
    id: 'EDR',
    tipo: 'forte',
    nome: 'Antivirus EDR su tutti i PC',
    effetto: 'Tutti gli attacchi PC: forza −1.',
    realta: 'Un EDR riconosce i comportamenti tipici di malware e ransomware e isola il PC.',
    modificatore: -1,
    categoria: 'PC',
    ambito: 'PC',
    rivelataDa: ['K1-13'],
    mitre: 'M1040 Behavior Prevention on Endpoint',
  },
  PERSONALE_STANCO: {
    id: 'PERSONALE_STANCO',
    tipo: 'debole',
    nome: 'Personale stanco e sotto organico',
    effetto: 'Tutti gli attacchi Persone: forza +1.',
    realta: 'Turni lunghi e fretta sono il terreno ideale per l\'ingegneria sociale.',
    modificatore: 1,
    categoria: 'PERSONE',
    ambito: 'PERSONE',
    rivelataDa: ['K1-03', 'K1-15'],
  },
  PC_OBSOLETI: {
    id: 'PC_OBSOLETI',
    tipo: 'debole',
    nome: 'PC di reparto con sistema obsoleto',
    effetto: 'Tutti gli attacchi PC: forza +1.',
    realta: 'Sistemi operativi fuori supporto non ricevono più patch di sicurezza.',
    modificatore: 1,
    categoria: 'PC',
    ambito: 'PC',
    rivelataDa: ['K1-09', 'K1-13'],
  },
  PORTALE_TRASCURATO: {
    id: 'PORTALE_TRASCURATO',
    tipo: 'debole',
    nome: 'Portale web gestito da un fornitore poco attento',
    effetto: 'Tutti gli attacchi Web: forza +1.',
    realta: 'Siti affidati in outsourcing senza contratti di manutenzione restano vulnerabili per anni.',
    modificatore: 1,
    categoria: 'WEB',
    ambito: 'WEB',
    rivelataDa: ['K1-06', 'K1-10', 'K1-11', 'K1-12'],
  },
  PASSWORD_CONDIVISE: {
    id: 'PASSWORD_CONDIVISE',
    tipo: 'debole',
    nome: 'Password condivise tra colleghi',
    effetto: 'Tutti gli attacchi Accessi: forza +1.',
    realta: 'Account di reparto con la stessa password per tutti rendono inutile il tracciamento degli accessi.',
    modificatore: 1,
    categoria: 'ACCESSI',
    ambito: 'ACCESSI',
    rivelataDa: ['K1-05', 'K1-15'],
  },
};

export const CONDIZIONI_FORTI = CONDIZIONI_IDS.filter((id) => CONDIZIONI[id].tipo === 'forte');
export const CONDIZIONI_DEBOLI = CONDIZIONI_IDS.filter((id) => CONDIZIONI[id].tipo === 'debole');

/** La condizione influenza questa carta d'attacco? */
export function condizioneTocca(id: CondizioneId, cardId: string): boolean {
  const d = CONDIZIONI[id];
  const c = RED_CARDS[cardId];
  if (!c || c.phase < 3) return false;
  if (d.carte?.includes(cardId)) return true;
  return Boolean(d.categoria && c.categoria === d.categoria);
}

/** Somma dei modificatori delle condizioni indicate su una carta d'attacco. */
export function modificatoreCondizioni(ids: readonly CondizioneId[], cardId: string): number {
  return ids.reduce((s, id) => s + (condizioneTocca(id, cardId) ? CONDIZIONI[id].modificatore : 0), 0);
}

/**
 * Estrae il profilo: 2 punti forti + 1 punto debole, in ambiti diversi.
 * Usa un generatore separato derivato dal seed, così il resto della partita
 * (falle, mazzo, pazienti) resta identico a prima a parità di seed.
 */
/** Generatore casuale separato, derivato dal seed con un "sale": non tocca la sequenza principale. */
export function rngDerivato(seed: number, sale: number): () => number {
  let x = (seed ^ sale) >>> 0;
  return () => {
    x = (x + 0x6d2b79f5) >>> 0;
    let t = x;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function estraiProfilo(seed: number): CondizioneId[] {
  const rnd = rngDerivato(seed, 0x9e3779b9);
  const pesca = (pool: CondizioneId[], esclusi: Set<Categoria>): CondizioneId | null => {
    const ok = pool.filter((id) => !esclusi.has(CONDIZIONI[id].ambito));
    return ok.length ? ok[Math.floor(rnd() * ok.length)] : null;
  };
  const scelte: CondizioneId[] = [];
  const ambiti = new Set<Categoria>();
  for (const pool of [CONDIZIONI_FORTI, CONDIZIONI_FORTI, CONDIZIONI_DEBOLI]) {
    const id = pesca(pool.filter((p) => !scelte.includes(p)), ambiti);
    if (id) {
      scelte.push(id);
      ambiti.add(CONDIZIONI[id].ambito);
    }
  }
  return scelte;
}
