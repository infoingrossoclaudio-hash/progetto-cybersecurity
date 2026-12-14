import redCardsRaw from '../../data/red_cards.json';
import blueCardsRaw from '../../data/blue_cards.json';
import vulnerabilitiesRaw from '../../data/vulnerabilities.json';
import patientsRaw from '../../data/patients.json';
import {
  AREAS,
  AreaId,
  BlueCardDef,
  BlueRuolo,
  Categoria,
  PatientDef,
  RedCardDef,
  RedEffectCode,
  Severity,
  ThreatAgentConfig,
  ThreatAgentId,
  TRACCIA_CATEGORIA,
  TraceId,
  VulnerabilityDef,
} from './types';

/* ------------------------------------------------------------------ */
/*  Carte Red                                                           */
/* ------------------------------------------------------------------ */

/** Eccezioni alla regola "categoria = prima traccia". */
const CATEGORIA_RED_OVERRIDE: Record<string, Categoria> = {
  'K7-02': 'DATI', // esfiltrazione: è un furto di dati
};

/** Descrizioni delle carte Red riscritte per le regole v4. */
const EFFETTO_RED_V4: Record<string, string> = {
  'K1-02': 'Raccoglie email e nomi del personale: sblocca le prime armi di phishing.',
  'K1-03': 'Raccoglie informazioni su staff e reparti: sblocca chiavetta USB e deepfake.',
  'K1-08': 'Esplora l\'area Fornitori: sblocca l\'accesso remoto del fornitore.',
  'K1-11': 'Esplora l\'area Web cercando plugin vulnerabili.',
  'K1-14': 'Esplora l\'area Fisico: sblocca chiavetta USB e tailgating.',
  'K2-05': 'Ottiene password rubate del personale: sblocca credential stuffing e account social.',
  'K3-05': 'Inganna l\'help desk per farsi resettare una password.',
  'K5-02': 'Mantiene un accesso stabile che sopravvive ai riavvii.',
  'K7-01': 'Legge 1 cartella clinica: −1 Fiducia al paziente.',
  'K7-02': 'Ruba 2 cartelle cliniche: −2 Fiducia a ciascun paziente, −1 Fatturato di sanzione.',
  'K7-03': 'Scarica 1 cartella dal backup esposto: −2 Fiducia, −1 Fatturato di sanzione.',
  'K7-05': 'Cifra l\'archivio: tutti −1 Fiducia e −3 Fatturato (−1 se c\'è il Backup offline).',
  'K7-06': 'Blocca il portale prenotazioni: −3 Fatturato.',
  'K7-07': 'I pazienti già violati perdono −1 Fiducia.',
  'K7-08': 'Falso comunicato: tutti −1 Fiducia (0 se c\'è il Prebunking).',
  'K7-09': 'Falso scandalo dal profilo ufficiale: tutti −1 Fiducia (0 se c\'è il Prebunking).',
};

export const RED_CARDS_LIST: RedCardDef[] = (redCardsRaw as Array<Record<string, unknown>>).map((c) => {
  const id = String(c.id);
  const phase = Number(c.phase) as RedCardDef['phase'];
  const traces = (c.traces as TraceId[]) ?? [];
  const categoria: Categoria | null =
    phase >= 3 ? (CATEGORIA_RED_OVERRIDE[id] ?? (traces[0] ? TRACCIA_CATEGORIA[traces[0]] : null)) : null;
  return {
    id,
    phase,
    name: String(c.name),
    tool: c.tool ? String(c.tool) : undefined,
    command: c.command ? String(c.command) : undefined,
    kind: c.kind ? String(c.kind) : undefined,
    description: c.description ? String(c.description) : undefined,
    effect: EFFETTO_RED_V4[id] ?? (c.effect !== undefined ? (c.effect as string | null) : null),
    cost: Number(c.cost),
    score: c.score === null || c.score === undefined ? null : Number(c.score),
    traces,
    categoria,
    unlocks: (c.unlocks as string[]) ?? [],
    requires_vuln: (c.requires_vuln as string[] | 'SEVERE' | null) ?? null,
    peek: (c.peek as string[] | 'dorks' | null) ?? null,
    active: Boolean(c.active),
    effect_code: (c.effect_code as RedEffectCode | null) ?? null,
    webtool: id === 'K1-10' || id === 'K1-11' || id === 'K1-12',
    xforce: id === 'K1-07',
  };
});

export const RED_CARDS: Record<string, RedCardDef> = Object.fromEntries(RED_CARDS_LIST.map((c) => [c.id, c]));

/* ------------------------------------------------------------------ */
/*  Carte Blue                                                          */
/* ------------------------------------------------------------------ */

const RUOLO_BLUE: Record<string, BlueRuolo> = {
  'BP-01': 'istantanea',
  'BP-02': 'istantanea',
  'BP-12': 'effetto',
  'BP-13': 'effetto',
  'BD-01': 'supporto',
  'BD-07': 'supporto',
  'BD-08': 'supporto',
  'BD-09': 'istantanea',
  'BD-10': 'istantanea',
  'BD-11': 'istantanea',
  'BD-12': 'istantanea',
  'BD-13': 'risposta',
  'BR-01': 'istantanea',
  'BR-02': 'risposta',
  'BR-03': 'istantanea',
  'BR-04': 'istantanea',
  'BR-05': 'istantanea',
  'BR-06': 'istantanea',
  'BR-07': 'istantanea',
  'BR-08': 'risposta',
  'BR-09': 'risposta',
};

/** Forze ritoccate nella v4 (dove la v3 aveva limitazioni di fase). */
const FORZA_BLUE_OVERRIDE: Record<string, number> = {
  'BD-13': 5, // honeypot: nella v3 forza 6 ma solo contro la fase 7
};

/** Effetto di ogni carta Blue con le regole v4. */
export const EFFETTO_BLUE_V4: Record<string, string> = {
  'BP-01': 'Chiude una falla software che conosci (VPN, plugin WordPress, portale referti).',
  'BP-02': 'Chiude una falla di configurazione che conosci (backup esposto, RDP, PC sbloccato, password di fabbrica).',
  'BP-03': 'Difesa Accessi 5.',
  'BP-04': 'Difesa Web 4. Blocca anche le scansioni web del Red (Dirb, WPScan, Nikto).',
  'BP-05': 'Difesa Rete 4.',
  'BP-06': 'Difesa Persone 3 (email).',
  'BP-07': 'Difesa Persone 2 (personale formato).',
  'BP-08': 'Difesa Accessi 3. Chiude la falla dell\'help desk.',
  'BP-09': 'Difesa PC 3. Chiude la falla delle porte USB.',
  'BP-10': 'Difesa Rete 3. Chiude le falle dei fornitori.',
  'BP-11': 'Difesa Accessi 4.',
  'BP-12': 'I furti di cartelle fanno perdere 1 Fiducia invece di 2.',
  'BP-13': 'Il ransomware fa perdere solo 1 Fatturato invece di 3. Permette il Ripristino da backup.',
  'BP-14': 'Difesa Persone 4. Le azioni Social non tolgono Fiducia.',
  'BD-01': '+1 a tutte le tue difese.',
  'BD-02': 'Difesa Rete 3. Se il Red usa Nmap o OpenVAS, vedi anche tu le aree che ha scoperto.',
  'BD-03': 'Difesa Web 3. Se il Red usa scanner web, vedi anche tu le aree che ha scoperto.',
  'BD-04': 'Difesa PC 4.',
  'BD-05': 'Difesa Dati 5.',
  'BD-06': 'Difesa Persone 4 (social e domini sosia).',
  'BD-07': '+1 alle difese Persone.',
  'BD-08': '+1 alle difese Persone.',
  'BD-09': 'Per questo round vedi le carte che il Red può comprare.',
  'BD-10': 'Controlla l\'area Persone e chiude le password rubate, se ci sono.',
  'BD-11': 'Scopri 2 aree della clinica.',
  'BD-12': 'Scopri 3 aree della clinica e vedi le carte che il Red può comprare.',
  'BD-13': 'Risposta Dati 5: si aggiunge alla difesa quando arriva un attacco ai dati.',
  'BR-01': 'Per questo round tutte le tue difese hanno +2.',
  'BR-02': 'Risposta PC 4: si aggiunge alla difesa quando arriva un attacco ai PC.',
  'BR-03': 'Elimina l\'ultima carta di fase 3-6 dalla catena del Red.',
  'BR-04': 'Elimina l\'ultima carta Accessi dalla catena del Red.',
  'BR-05': 'Dopo un ransomware, recuperi 3 Fatturato. Serve il Backup offline schierato.',
  'BR-06': 'Annulla la sanzione dell\'ultimo furto di dati: +1 Fatturato.',
  'BR-07': '+1 Fiducia a 2 pazienti.',
  'BR-08': 'Risposta Persone 5: si aggiunge alla difesa contro le azioni Social.',
  'BR-09': 'Risposta Persone 4: si aggiunge alla difesa contro le azioni Social.',
};

export const BLUE_CARDS_LIST: BlueCardDef[] = (blueCardsRaw as Array<Record<string, unknown>>).map((c) => {
  const id = String(c.id);
  const checklist = (c.checklist as TraceId[]) ?? [];
  const ruolo: BlueRuolo = RUOLO_BLUE[id] ?? 'difesa';
  let categoria: Categoria | null = checklist[0] ? TRACCIA_CATEGORIA[checklist[0]] : null;
  if (id === 'BD-01' || ruolo === 'effetto' || ruolo === 'istantanea') categoria = null;
  if (id === 'BD-07' || id === 'BD-08') categoria = 'PERSONE';
  const rawScore = c.score === null || c.score === undefined ? null : Number(c.score);
  return {
    id,
    name: String(c.name),
    family: c.family as BlueCardDef['family'],
    ruolo,
    cost: Number(c.cost),
    score: FORZA_BLUE_OVERRIDE[id] ?? rawScore,
    checklist,
    categoria,
    closes: (c.closes as string[]) ?? [],
    effect: String(c.effect),
    effettoV4: EFFETTO_BLUE_V4[id] ?? String(c.effect),
  };
});

export const BLUE_CARDS: Record<string, BlueCardDef> = Object.fromEntries(BLUE_CARDS_LIST.map((c) => [c.id, c]));

/** Copie extra nel mazzo Blue (carte istantanee più usate). */
export const BLUE_EXTRA_COPIES = ['BP-01', 'BP-02', 'BP-07', 'BR-03', 'BR-06', 'BR-07'];

/* ------------------------------------------------------------------ */
/*  Vulnerabilità e pazienti                                            */
/* ------------------------------------------------------------------ */

export const VULNERABILITIES_LIST: VulnerabilityDef[] = (vulnerabilitiesRaw as Array<Record<string, unknown>>).map((v) => ({
  id: String(v.id),
  sim_id: v.sim_id ? String(v.sim_id) : null,
  area: v.area as AreaId | '(una per area)',
  severity: (v.severity as Severity | null) ?? null,
  name: String(v.name),
  found_by: v.found_by ? String(v.found_by) : undefined,
  unlocks: v.unlocks ? String(v.unlocks) : undefined,
  closed_by: v.closed_by ? String(v.closed_by) : undefined,
  copies: v.copies ? Number(v.copies) : undefined,
}));

export const VULNS_BY_SIM_ID: Record<string, VulnerabilityDef> = Object.fromEntries(
  VULNERABILITIES_LIST.filter((v) => v.sim_id !== null).map((v) => [v.sim_id as string, v])
);

export const AREA_VULN_POOLS: Record<AreaId, string[]> = Object.fromEntries(
  AREAS.map((area) => [
    area,
    [...VULNERABILITIES_LIST.filter((v) => v.sim_id !== null && v.area === area).map((v) => v.sim_id as string), 'SAFE'],
  ])
) as Record<AreaId, string[]>;

export const PATIENTS_LIST: PatientDef[] = (patientsRaw as Array<Record<string, unknown>>).map((p) => ({
  name: String(p.name),
  traits: String(p.traits),
  value: Number(p.value),
  trust: Number(p.trust),
  reaction: String(p.reaction),
}));

/* ------------------------------------------------------------------ */
/*  Livelli (Threat Agent)                                              */
/* ------------------------------------------------------------------ */

export const THREAT_AGENTS_CONFIG: Record<ThreatAgentId, ThreatAgentConfig> = {
  'Script kiddie': {
    id: 'Script kiddie',
    livello: 'Facile',
    resources: 5,
    winPts: 2,
    maxAttacks: 2,
    descrizione: 'Ragazzo con strumenti scaricati da Internet: poche risorse, obiettivo piccolo.',
  },
  'Criminalità organizzata': {
    id: 'Criminalità organizzata',
    livello: 'Normale',
    resources: 7,
    winPts: 1,
    maxAttacks: 2,
    descrizione: 'Gang ransomware: vuole soldi, punta a completare la Kill Chain fino ai dati.',
  },
  APT: {
    id: 'APT',
    livello: 'Difficile',
    resources: 8,
    winPts: 1,
    maxAttacks: 3,
    descrizione: 'Gruppo sponsorizzato da uno Stato: molte risorse, punta a completare la Kill Chain.',
  },
};

/** Fatturato perso quando un paziente cambia ospedale: Valore × questo numero. */
export const BILANCIO = { perditaPaziente: 1, ransomFatturato: 3 };

/** Danni e punti delle azioni finali (fase 7). */
export const DANNI_K7: Record<RedEffectCode, { punti: number; descrizione: string }> = {
  read1: { punti: 1, descrizione: '1 paziente −1 Fiducia' },
  exfil2: { punti: 2, descrizione: '2 pazienti −2 Fiducia, −1 Fatturato (sanzione)' },
  exfil1: { punti: 1, descrizione: '1 paziente −2 Fiducia, −1 Fatturato (sanzione)' },
  alter: { punti: 2, descrizione: '1 paziente −2 Fiducia, −2 Fatturato' },
  ransom: { punti: 2, descrizione: 'tutti −1 Fiducia, −3 Fatturato (−1 con Backup offline)' },
  ddos: { punti: 1, descrizione: '−3 Fatturato' },
  extort: { punti: 1, descrizione: 'i pazienti già violati −1 Fiducia' },
  fakenews: { punti: 1, descrizione: 'tutti −1 Fiducia (0 con Prebunking)' },
  account: { punti: 1, descrizione: 'tutti −1 Fiducia (0 con Prebunking)' },
};

export function validateLoadedData(): void {
  if (RED_CARDS_LIST.length !== 60) throw new Error(`Attese 60 carte Red, trovate ${RED_CARDS_LIST.length}`);
  if (BLUE_CARDS_LIST.length !== 36) throw new Error(`Attese 36 carte Blue, trovate ${BLUE_CARDS_LIST.length}`);
  for (const c of RED_CARDS_LIST) {
    if (c.phase >= 3 && !c.categoria) throw new Error(`Carta ${c.id} senza categoria`);
    for (const u of c.unlocks) if (!RED_CARDS[u]) throw new Error(`Carta ${c.id} sblocca ${u} inesistente`);
  }
  for (const b of BLUE_CARDS_LIST) {
    if ((b.ruolo === 'difesa' || b.ruolo === 'risposta') && (b.score === null || !b.categoria)) {
      throw new Error(`Carta ${b.id} senza forza o categoria`);
    }
  }
}
