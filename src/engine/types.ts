import type { CondizioneId } from './condizioni';

/**
 * BREACH v4 — tipi del motore di gioco (regole semplificate).
 * Vedi regolamento.md.
 */

export const AREAS = ['WEB', 'RETE', 'PERSONE', 'FISICO', 'FORNITORI', 'IOT'] as const;
export type AreaId = (typeof AREAS)[number];

/** Tracce originali delle carte (restano nei dati e nel terminale). */
export const TRACES = ['NET', 'WEB', 'AUTH', 'MAIL', 'END', 'FIS', 'DATI', 'UMANO', 'SOCIAL'] as const;
export type TraceId = (typeof TRACES)[number];

/** Le 6 categorie della v4: ogni attacco e ogni difesa ne ha una. */
export const CATEGORIE = ['RETE', 'WEB', 'ACCESSI', 'PERSONE', 'PC', 'DATI'] as const;
export type Categoria = (typeof CATEGORIE)[number];

export const TRACCIA_CATEGORIA: Record<TraceId, Categoria> = {
  NET: 'RETE',
  WEB: 'WEB',
  AUTH: 'ACCESSI',
  MAIL: 'PERSONE',
  UMANO: 'PERSONE',
  SOCIAL: 'PERSONE',
  FIS: 'PERSONE',
  END: 'PC',
  DATI: 'DATI',
};

/** Livelli di difficoltà (con il nome del Threat Agent). */
export const THREAT_AGENTS = ['Script kiddie', 'Criminalità organizzata', 'APT'] as const;
export type ThreatAgentId = (typeof THREAT_AGENTS)[number];

export type PlayerSide = 'Red' | 'Blue';
export type Severity = 'Media' | 'Alta' | 'Critica';

export type RedEffectCode = 'read1' | 'exfil2' | 'exfil1' | 'alter' | 'ransom' | 'ddos' | 'extort' | 'fakenews' | 'account';

export interface RedCardDef {
  id: string;
  phase: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  name: string;
  tool?: string;
  command?: string;
  kind?: string;
  description?: string;
  effect?: string | null;
  cost: number;
  score: number | null;
  traces: TraceId[];
  /** Categoria v4 (null per ricognizione e armamento). */
  categoria: Categoria | null;
  unlocks: string[];
  requires_vuln: string[] | 'SEVERE' | null;
  peek: string[] | 'dorks' | null;
  active: boolean;
  effect_code: RedEffectCode | null;
  webtool: boolean;
  xforce: boolean;
}

/** Ruolo di una carta Blue nella v4. */
export type BlueRuolo = 'difesa' | 'supporto' | 'effetto' | 'istantanea' | 'risposta';

export interface BlueCardDef {
  id: string;
  name: string;
  family: 'Prevenzione' | 'Rilevamento' | 'Risposta';
  ruolo: BlueRuolo;
  cost: number;
  /** Forza (difesa o risposta). */
  score: number | null;
  checklist: TraceId[];
  /** Categoria v4. Per i supporti: categoria a cui danno +1 (null = tutte). */
  categoria: Categoria | null;
  closes: string[];
  effect: string;
  /** Testo dell'effetto nella v4, mostrato sulla carta. */
  effettoV4: string;
}

export interface VulnerabilityDef {
  id: string;
  sim_id: string | null;
  area: AreaId | '(una per area)';
  severity: Severity | null;
  name: string;
  found_by?: string;
  unlocks?: string;
  closed_by?: string;
  copies?: number;
}

export interface PatientDef {
  name: string;
  traits: string;
  value: number;
  trust: number;
  reaction: string;
}

export interface ThreatAgentConfig {
  id: ThreatAgentId;
  livello: 'Facile' | 'Normale' | 'Difficile';
  resources: number;
  winPts: number;
  maxAttacks: number;
  descrizione: string;
}

export interface AreaSurfaceState {
  area: AreaId;
  vulnId: string; // sim_id (es. "WEB-1") o "SAFE"
  chiusa: boolean;
  vistaDalRed: boolean;
  vistaDalBlue: boolean;
  cubettoRosso: boolean;
}

export interface BlueSlotState {
  uid: string;
  id: string;
  rivelata: boolean;
}

export interface PatientState {
  id: string;
  name: string;
  shortName: string;
  traits: string;
  value: number;
  trust: number;
  maxTrust: number;
  reaction: string;
  violato: boolean;
  uscito: boolean;
}

export type Phase = 'TURNO_BLUE' | 'TURNO_RED' | 'RISPOSTA_BLUE' | 'FINE_PARTITA';

export interface PendingAttack {
  cardId: string;
  punteggio: number;
  /** Modificatore del profilo della clinica già incluso nel punteggio. */
  modProfilo?: number;
  categoria: Categoria;
  /** Forza della difesa schierata (già comprensiva di bonus). */
  difesa: number;
  /** Slot che difende, se c'è. */
  difesaSlotUid: string | null;
  xforceUsato: boolean;
  /** Tracce originali della carta, per il terminale. */
  tracce: TraceId[];
}

/** Esito dell'ultimo attacco risolto (per terminale e interfaccia). */
export interface EsitoAttacco {
  cardId: string;
  riuscito: boolean;
  punteggio: number;
  difesa: number;
  categoria: Categoria;
  difeseUsate: string[];
  pazienti: string[];
  round: number;
}

export interface LogEntry {
  id: number;
  round: number;
  actor: PlayerSide | 'Sistema';
  title: string;
  detail: string;
  concept: string;
  visibility: 'public' | 'Red' | 'Blue';
  redDetail?: string;
  blueDetail?: string;
}

export type LabChallengeId =
  | 'BLUE_FIREWALL_ACTIVE'
  | 'BLUE_SOC_THREAT_HUNT'
  | 'BLUE_HTTP_AUDIT'
  | 'RED_RECON_VERIFIED'
  | 'RED_DVWA_SQLI'
  | 'RED_DVWA_CMDI'
  | 'RED_DVWA_LFI';

export interface GameState {
  seed: number;
  rngState: number;
  round: number;
  fase: Phase;
  threatAgent: ThreatAgentId;
  superficie: Record<AreaId, AreaSurfaceState>;
  red: {
    risorse: number;
    catena: string[];
    /** Carte fermate in questo round: non si possono riprovare fino al prossimo. */
    bruciateQuestoRound: string[];
    strumentiUsatiQuestoRound: string[];
    /** Fase della Kill Chain (1-7) già giocata dal Red in questo round (null = nessuna). */
    faseGiocataQuestoRound: number | null;
    xforceAttivo: boolean;
    attacchiFattiQuestoRound: number;
  };
  blue: {
    budget: number;
    mano: string[];
    mazzo: string[];
    scarti: string[];
    slot: BlueSlotState[];
    irPlanAttivo: boolean;
    /** Threat Intelligence: il Blue vede le carte che il Red può comprare (per questo round). */
    vedeOpzioniRed: boolean;
  };
  pazienti: PatientState[];
  fatturato: number;
  puntiCartelle: number;
  pazientiUsciti: number;
  ransomwareSubiti: number;
  ransomwareRipristinati: number;
  sanzioniDaAnnullare: number;
  attaccoInCorso: PendingAttack | null;
  ultimoEsito: EsitoAttacco | null;
  nextSlotUid: number;
  nextLogId: number;
  registro: LogEntry[];
  vincitore: PlayerSide | null;
  causaVittoria: string | null;
  /** Profilo della clinica per questa partita (punti forti e deboli). */
  condizioni: Array<{ id: CondizioneId; scopertaDalRed: boolean }>;
  /** Sfide reali del cyber range verificate in closed-loop durante la partita. */
  labChallengesCompleted: LabChallengeId[];
}

export interface SetupOptions {
  seed?: number | string;
  threatAgent?: ThreatAgentId;
  /** Forza un profilo della clinica (test, tutorial). Default: estratto dal seed. */
  condizioni?: CondizioneId[];
  /** Situazione di partenza: il Red conosce già una falla, il Blue un'area. Default true. */
  indiziIniziali?: boolean;
}

export type GameAction =
  | {
      type: 'BLUE_GIOCA_CARTA';
      handIndex: number;
      targetArea?: AreaId;
      targetAreas?: AreaId[];
      /** Slot da sostituire quando i 5 slot sono pieni. */
      sostituisciSlotUid?: string;
    }
  | { type: 'BLUE_TERMINA_TURNO' }
  | { type: 'RED_USA_K1'; cardId: string; targetAreas?: AreaId[] }
  | { type: 'RED_COMPRA'; cardId: string }
  | { type: 'RED_TERMINA_TURNO' }
  | { type: 'BLUE_RISPOSTA'; handIndex: number | null }
  | { type: 'LAB_CHALLENGE_VERIFIED'; side: PlayerSide; challengeId: LabChallengeId; detail?: string };

/* ------------------------------------------------------------------ */
/*  Vista per giocatore (informazione nascosta)                         */
/* ------------------------------------------------------------------ */

export interface VistaArea {
  area: AreaId;
  vulnId: string | null; // null se nascosta a questo giocatore
  chiusa: boolean;
  cubettoRosso: boolean;
  vistaDalRed?: boolean;
  vistaDalBlue?: boolean;
}

export interface VistaBlueSlot {
  uid: string;
  rivelata: boolean;
  id: string | null;
}

export interface GameVista {
  viewer: PlayerSide;
  round: number;
  fase: Phase;
  threatAgent: ThreatAgentId;
  superficie: Record<AreaId, VistaArea>;
  red: {
    risorse: number;
    catena: string[];
    bruciateQuestoRound: string[];
    strumentiUsatiQuestoRound: string[];
    /** Fase della Kill Chain (1-7) già giocata dal Red in questo round (null = nessuna). */
    faseGiocataQuestoRound: number | null;
    xforceAttivo: boolean;
    attacchiFattiQuestoRound: number;
    /** Carte acquistabili adesso (null se nascoste a questo giocatore). */
    disponibili: string[] | null;
  };
  blue: {
    budget: number;
    mano: string[] | null;
    manoCount: number;
    mazzoCount: number;
    slot: VistaBlueSlot[];
    irPlanAttivo: boolean;
    vedeOpzioniRed: boolean;
  };
  pazienti: PatientState[];
  fatturato: number;
  puntiCartelle: number;
  pazientiUsciti: number;
  ransomwareSubiti: number;
  ransomwareRipristinati: number;
  sanzioniDaAnnullare: number;
  attaccoInCorso: PendingAttack | null;
  ultimoEsito: EsitoAttacco | null;
  registro: Array<{
    id: number;
    round: number;
    actor: PlayerSide | 'Sistema';
    title: string;
    detail: string;
    concept: string;
  }>;
  vincitore: PlayerSide | null;
  causaVittoria: string | null;
  /** Condizioni del profilo note a chi guarda (il Blue le vede tutte, il Red solo quelle scoperte). */
  condizioni: CondizioneId[];
  /** Quante condizioni il Red non ha ancora scoperto (0 per il Blue). */
  condizioniNascoste: number;
  /** Sfide reali del cyber range già verificate in questa partita. */
  labChallengesCompleted: LabChallengeId[];
}
