export const AREAS = ['WEB', 'RETE', 'PERSONE', 'FISICO', 'FORNITORI', 'IOT'] as const;
export type AreaId = (typeof AREAS)[number];

export const TRACES = ['NET', 'WEB', 'AUTH', 'MAIL', 'END', 'FIS', 'DATI', 'UMANO', 'SOCIAL'] as const;
export type TraceId = (typeof TRACES)[number];

export const CLUES = ['I-PERS', 'I-FIS', 'I-FORN', 'I-CRED'] as const;
export type ClueId = (typeof CLUES)[number];

export const THREAT_AGENTS = [
  'Script kiddie',
  'Criminalità organizzata',
  'Hacktivista',
  'Insider',
  'APT',
] as const;
export type ThreatAgentId = (typeof THREAT_AGENTS)[number];

export type GameMode = 'black' | 'grey' | 'white';
export type PlayerSide = 'Red' | 'Blue';
export type Severity = 'Media' | 'Alta' | 'Critica';
export type RedEffectCode =
  | 'read1'
  | 'exfil2'
  | 'exfil1'
  | 'alter'
  | 'ransom'
  | 'ddos'
  | 'extort'
  | 'fakenews'
  | 'account';

export type PatientSpecial = 'review' | 'vip' | 'dialisi' | 'fake' | 'staff' | null;

export interface RedCardDef {
  id: string;
  phase: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  name: string;
  tool?: string;
  command?: string;
  kind?: string;
  description?: string;
  exploit_type?: string;
  cia_domain?: string;
  effect?: string | null;
  cost: number;
  score: number | null;
  traces: TraceId[];
  unlocks: string[];
  requires_clues: ClueId[];
  requires_vuln: string[] | 'SEVERE' | null;
  gains: ClueId[];
  peek: string[] | 'dorks' | null;
  active: boolean;
  effect_code: RedEffectCode | null;
  // Derived flags matching sim.py
  webtool: boolean;
  xforce: boolean;
  vish: boolean;
  iot: boolean;
  tough: boolean;
  social: boolean;
}

export interface BlueCardDef {
  id: string;
  name: string;
  family: 'Prevenzione' | 'Rilevamento' | 'Risposta';
  play: 'instant' | 'slot' | 'response';
  cost: number;
  score: number | null;
  checklist: TraceId[];
  duration: number | 'permanente' | null;
  durationNum: number | null;
  support: boolean;
  min_phase: number | null;
  closes: string[];
  removes_clues: ClueId[];
  effect: string;
  // Derived flags matching sim.py
  waf: boolean;
  crypto: boolean;
  backup: boolean;
  prebunk: boolean;
  honeypot: boolean;
  irplan: boolean;
  isolate: boolean;
  hunt: boolean;
  rotate: boolean;
  restore: boolean;
  notify: boolean;
  comms: boolean;
  takedown: boolean;
  hibp: boolean;
  va: number;
  ti: boolean;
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
  actions: string;
  special: PatientSpecial;
}

export interface EventDef {
  id: EventId;
  name: string;
  effect: string;
}

export type EventId =
  | 'wrongmail'
  | 'patchtue'
  | 'newcve'
  | 'news'
  | 'xmas'
  | 'garante'
  | 'newforn'
  | 'fakenews';

export interface ThreatAgentConfig {
  id: ThreatAgentId;
  resources: number;
  win: string;
  winPts: number | null;
  winLeave: number | null;
  maxAttacks: number;
}

export interface AreaSurfaceState {
  area: AreaId;
  vulnId: string; // sim_id (e.g. "WEB-1") or "SAFE"
  chiusa: boolean;
  vistaDalRed: boolean;
  vistaDalBlue: boolean;
  cubettoRosso: boolean;
}

export interface BlueSlotState {
  uid: string;
  id: string;
  durata: number; // 99 for permanent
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
  actions: string;
  special: PatientSpecial;
  violato: boolean;
  uscito: boolean;
  timer: number | null; // null = not triggered, 2 = Esposito waiting, 0 = exited
  nervoso: boolean;
}

export type Phase =
  | 'EVENTO_SCELTA_RED'
  | 'RICERCA_MIRATA_SCEGLI_MAZZO'
  | 'RICERCA_MIRATA_SCEGLI_CARTA'
  | 'RED_SCARTA'
  | 'PIANIFICAZIONE_BLUE'
  | 'BLUE_ORDINA_MAZZO'
  | 'OPERAZIONI_RED'
  | 'RISPOSTA_BLUE'
  | 'RED_SCEGLI_BERSAGLIO'
  | 'FINE_PARTITA';

export interface PendingAttack {
  cardId: string;
  punteggio: number;
  tracce: TraceId[];
  xforceUsato: boolean;
}

export interface PendingTargetSelection {
  cardId: string;
  effectCode: 'read1' | 'exfil1' | 'exfil2' | 'alter';
  count: number;
  damage: number;
  kind: 'read' | 'exfil' | 'alter';
}

export interface LogEntry {
  id: number;
  round: number;
  actor: PlayerSide | 'Sistema' | 'Evento';
  title: string;
  detail: string;
  concept: string;
  visibility: 'public' | 'Red' | 'Blue';
  redDetail?: string;
  blueDetail?: string;
}

export interface GameState {
  seed: number;
  rngState: number;
  round: number;
  fase: Phase;
  threatAgent: ThreatAgentId;
  modalita: GameMode;
  regoleEstese: boolean;
  superficie: Record<AreaId, AreaSurfaceState>;
  red: {
    risorse: number;
    mano: string[];
    mazziFase: Record<2 | 3 | 4 | 5 | 6 | 7, string[]>;
    scarti: string[];
    catena: string[];
    indizi: ClueId[];
    strumentiUsatiQuestoRound: string[];
    xforceAttivo: boolean;
    attacchiFattiQuestoRound: number;
    ricercheRimanenti: number;
    ricercaCorrente: {
      pile: 2 | 3 | 4 | 5 | 6 | 7;
      revealed: string[];
    } | null;
  };
  blue: {
    budget: number;
    mano: string[];
    mazzo: string[];
    scarti: string[];
    slot: BlueSlotState[];
    irPlanAttivoQuestoRound: boolean;
    patchTuesdaySconto: boolean;
    manoRedVisibileRound: boolean;
    ordinaMazzoCorrente: {
      pile: 2 | 3 | 4 | 5 | 6 | 7;
      topCards: string[];
    } | null;
  };
  pazienti: PatientState[];
  fatturato: number;
  puntiCartelle: number;
  pazientiUsciti: number;
  alterazioniRiuscite: number;
  ransomwareAttivo: boolean;
  ransomwareRiuscito: boolean;
  ddosRoundResidui: number;
  notifichePendenti: number[]; // round numbers when each breach becomes due
  eventiMazzo: EventId[];
  eventoCorrente: EventId | null;
  violazioneVeraQuestoRound: boolean;
  socialBonusQuestoRound: number;
  umanoMalusQuestoRound: number;
  tracceViste: Record<TraceId, number>;
  attaccoInCorso: PendingAttack | null;
  bersaglioPendente: PendingTargetSelection | null;
  nextSlotUid: number;
  nextLogId: number;
  registro: LogEntry[];
  vincitore: PlayerSide | null;
  causaVittoria: string | null;
}

export interface SetupOptions {
  seed?: number | string;
  threatAgent?: ThreatAgentId;
  modalita?: GameMode;
  startingK4?: string;
  regoleEstese?: boolean;
}

export type GameAction =
  | { type: 'EVENTO_SCEGLI_AREA'; area: AreaId }
  | { type: 'RED_SCEGLI_MAZZO'; pile: 2 | 3 | 4 | 5 | 6 | 7 }
  | { type: 'RED_SCEGLI_CARTA_RICERCA'; cardIndex: number }
  | { type: 'RED_SCARTA_CARTA'; cardIndex: number }
  | {
      type: 'BLUE_GIOCA_CARTA';
      handIndex: number;
      targetArea?: AreaId;
      targetAreas?: AreaId[];
      targetChainIndex?: number;
      targetPatientIds?: string[];
      targetPile?: 2 | 3 | 4 | 5 | 6 | 7;
    }
  | { type: 'BLUE_ORDINA_MAZZO_CONFERMA'; order: number[] }
  | { type: 'BLUE_TERMINA_PIANIFICAZIONE' }
  | { type: 'RED_USA_K1'; cardId: string; targetAreas?: AreaId[] }
  | { type: 'RED_GIOCA_CARTA'; handIndex: number }
  | { type: 'RED_TERMINA_OPERAZIONI' }
  | {
      type: 'BLUE_RISPONDI';
      primaries: Array<{ source: 'slot'; slotUid: string } | { source: 'hand'; handIndex: number }>;
      useIrPlanFromHand?: boolean;
    }
  | { type: 'BLUE_PASSA_RISPOSTA' }
  | { type: 'RED_SCEGLI_PAZIENTI'; patientIds: string[] };

export interface VistaArea {
  area: AreaId;
  vulnId: string | null; // null if hidden to this player
  chiusa: boolean;
  cubettoRosso: boolean;
  vistaDalRed?: boolean; // known only to Red or public cube
  vistaDalBlue?: boolean;
}

export interface VistaBlueSlot {
  uid: string;
  rivelata: boolean;
  id: string | null;
  durata: number | null;
}

export interface GameVista {
  viewer: PlayerSide;
  round: number;
  fase: Phase;
  threatAgent: ThreatAgentId;
  modalita: GameMode;
  regoleEstese: boolean;
  superficie: Record<AreaId, VistaArea>;
  red: {
    risorse: number;
    mano: string[] | null; // null for Blue unless BD-12 PT active this round
    manoCount: number;
    mazziCount: Record<2 | 3 | 4 | 5 | 6 | 7, number>;
    scarti: string[];
    catena: string[];
    indizi: ClueId[];
    strumentiUsatiQuestoRound: string[];
    xforceAttivo: boolean;
    attacchiFattiQuestoRound: number;
    ricercheRimanenti: number;
    ricercaCorrente: {
      pile: 2 | 3 | 4 | 5 | 6 | 7;
      revealed: string[];
    } | null;
  };
  blue: {
    budget: number;
    mano: string[] | null; // null for Red
    manoCount: number;
    mazzoCount: number;
    scarti: string[];
    slot: VistaBlueSlot[];
    irPlanAttivoQuestoRound: boolean;
    patchTuesdaySconto: boolean;
    manoRedVisibileRound: boolean;
    ordinaMazzoCorrente: {
      pile: 2 | 3 | 4 | 5 | 6 | 7;
      topCards: string[];
    } | null;
  };
  pazienti: PatientState[];
  fatturato: number;
  puntiCartelle: number;
  pazientiUsciti: number;
  alterazioniRiuscite: number;
  ransomwareAttivo: boolean;
  ransomwareRiuscito: boolean;
  ddosRoundResidui: number;
  notifichePendentiCount: number;
  notifichePendenti: number[] | null; // full deadlines for Blue
  eventoCorrente: EventId | null;
  violazioneVeraQuestoRound: boolean;
  socialBonusQuestoRound: number;
  umanoMalusQuestoRound: number;
  tracceViste: Record<TraceId, number>;
  attaccoInCorso: PendingAttack | null;
  bersaglioPendente: PendingTargetSelection | null;
  registro: Array<{
    id: number;
    round: number;
    actor: PlayerSide | 'Sistema' | 'Evento';
    title: string;
    detail: string;
    concept: string;
  }>;
  vincitore: PlayerSide | null;
  causaVittoria: string | null;
}
