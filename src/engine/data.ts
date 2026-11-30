import redCardsRaw from '../../data/red_cards.json';
import blueCardsRaw from '../../data/blue_cards.json';
import vulnerabilitiesRaw from '../../data/vulnerabilities.json';
import patientsRaw from '../../data/patients.json';
import eventsRaw from '../../data/events.json';
import threatAgentsRaw from '../../data/threat_agents.json';
import deckCopiesRaw from '../../data/deck_copies.json';
import {
  AREAS,
  AreaId,
  BlueCardDef,
  ClueId,
  EventDef,
  EventId,
  PatientDef,
  PatientSpecial,
  RedCardDef,
  RedEffectCode,
  Severity,
  ThreatAgentConfig,
  ThreatAgentId,
  TraceId,
  VulnerabilityDef,
} from './types';

export const PERM_DURATION = 99;

const PATIENT_SPECIAL_MAP: Record<string, PatientSpecial> = {
  'Luca Ferri, 34': 'review',
  'Marco Bellini, 58': 'vip',
  'Giovanni Esposito, 75': 'dialisi',
  'Chiara Romano, 25': 'fake',
  'Paolo Ricci, 45': 'staff',
};

const EVENT_ID_MAP: Array<{ match: string; id: EventId }> = [
  { match: 'Email al destinatario sbagliato', id: 'wrongmail' },
  { match: 'Patch Tuesday', id: 'patchtue' },
  { match: 'Nuova CVE critica', id: 'newcve' },
  { match: 'Ransomware in un\'altra struttura', id: 'news' },
  { match: 'Ferie di Natale', id: 'xmas' },
  { match: 'Ispezione del Garante', id: 'garante' },
  { match: 'Nuovo fornitore', id: 'newforn' },
  { match: 'Fake news virale', id: 'fakenews' },
];

export const RED_CARDS_LIST: RedCardDef[] = (redCardsRaw as Array<Record<string, unknown>>).map((c) => {
  const id = String(c.id);
  const phase = Number(c.phase) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
  const traces = (c.traces as TraceId[]) ?? [];
  return {
    id,
    phase,
    name: String(c.name),
    tool: c.tool ? String(c.tool) : undefined,
    command: c.command ? String(c.command) : undefined,
    kind: c.kind ? String(c.kind) : undefined,
    description: c.description ? String(c.description) : undefined,
    exploit_type: c.exploit_type ? String(c.exploit_type) : undefined,
    cia_domain: c.cia_domain ? String(c.cia_domain) : undefined,
    effect: c.effect !== undefined ? (c.effect as string | null) : null,
    cost: Number(c.cost),
    score: c.score === null || c.score === undefined ? null : Number(c.score),
    traces,
    unlocks: (c.unlocks as string[]) ?? [],
    requires_clues: (c.requires_clues as ClueId[]) ?? [],
    requires_vuln: (c.requires_vuln as string[] | 'SEVERE' | null) ?? null,
    gains: (c.gains as ClueId[]) ?? [],
    peek: (c.peek as string[] | 'dorks' | null) ?? null,
    active: Boolean(c.active),
    effect_code: (c.effect_code as RedEffectCode | null) ?? null,
    webtool: id === 'K1-10' || id === 'K1-11' || id === 'K1-12',
    xforce: id === 'K1-07',
    vish: id === 'K3-05',
    iot: id === 'K4-06',
    tough: id === 'K5-02',
    social: traces.includes('SOCIAL'),
  };
});

export const RED_CARDS: Record<string, RedCardDef> = Object.fromEntries(
  RED_CARDS_LIST.map((c) => [c.id, c])
);

export const BLUE_CARDS_LIST: BlueCardDef[] = (blueCardsRaw as Array<Record<string, unknown>>).map((c) => {
  const id = String(c.id);
  const duration = (c.duration as number | 'permanente' | null) ?? null;
  return {
    id,
    name: String(c.name),
    family: c.family as BlueCardDef['family'],
    play: c.play as BlueCardDef['play'],
    cost: Number(c.cost),
    score: c.score === null || c.score === undefined ? null : Number(c.score),
    checklist: (c.checklist as TraceId[]) ?? [],
    duration,
    durationNum: duration === 'permanente' ? PERM_DURATION : duration === null ? null : Number(duration),
    support: Boolean(c.support),
    min_phase: c.min_phase === null || c.min_phase === undefined ? null : Number(c.min_phase),
    closes: (c.closes as string[]) ?? [],
    removes_clues: (c.removes_clues as ClueId[]) ?? [],
    effect: String(c.effect),
    waf: id === 'BP-04',
    crypto: id === 'BP-12',
    backup: id === 'BP-13',
    prebunk: id === 'BP-14',
    honeypot: id === 'BD-13',
    irplan: id === 'BR-01',
    isolate: id === 'BR-02',
    hunt: id === 'BR-03',
    rotate: id === 'BR-04',
    restore: id === 'BR-05',
    notify: id === 'BR-06',
    comms: id === 'BR-07',
    takedown: id === 'BR-08',
    hibp: id === 'BD-10',
    va: id === 'BD-11' ? 2 : id === 'BD-12' ? 3 : 0,
    ti: id === 'BD-09',
  };
});

export const BLUE_CARDS: Record<string, BlueCardDef> = Object.fromEntries(
  BLUE_CARDS_LIST.map((c) => [c.id, c])
);

export const VULNERABILITIES_LIST: VulnerabilityDef[] = (
  vulnerabilitiesRaw as Array<Record<string, unknown>>
).map((v) => ({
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
    [
      ...VULNERABILITIES_LIST.filter((v) => v.sim_id !== null && v.area === area).map(
        (v) => v.sim_id as string
      ),
      'SAFE',
    ],
  ])
) as Record<AreaId, string[]>;

export const PATIENTS_LIST: PatientDef[] = (patientsRaw as Array<Record<string, unknown>>).map((p) => {
  const name = String(p.name);
  return {
    name,
    traits: String(p.traits),
    value: Number(p.value),
    trust: Number(p.trust),
    reaction: String(p.reaction),
    actions: String(p.actions),
    special: PATIENT_SPECIAL_MAP[name] ?? null,
  };
});

export const EVENTS_LIST: EventDef[] = (eventsRaw as Array<Record<string, unknown>>).map((e) => {
  const name = String(e.name);
  const found = EVENT_ID_MAP.find((m) => name.startsWith(m.match));
  if (!found) {
    throw new Error(`Unmapped event name in events.json: ${name}`);
  }
  return {
    id: found.id,
    name,
    effect: String(e.effect),
  };
});

export const EVENTS_BY_ID: Record<EventId, EventDef> = Object.fromEntries(
  EVENTS_LIST.map((e) => [e.id, e])
) as Record<EventId, EventDef>;

const threatRaw = threatAgentsRaw as Record<string, { resources: number; win: string; max_attacks?: number }>;

export const THREAT_AGENTS_CONFIG: Record<ThreatAgentId, ThreatAgentConfig> = {
  'Script kiddie': {
    id: 'Script kiddie',
    resources: threatRaw['Script kiddie'].resources,
    win: threatRaw['Script kiddie'].win,
    winPts: 5,
    winLeave: null,
    maxAttacks: threatRaw['Script kiddie'].max_attacks ?? 2,
  },
  'Criminalità organizzata': {
    id: 'Criminalità organizzata',
    resources: threatRaw['Criminalità organizzata'].resources,
    win: threatRaw['Criminalità organizzata'].win,
    winPts: 7,
    winLeave: null,
    maxAttacks: threatRaw['Criminalità organizzata'].max_attacks ?? 2,
  },
  Hacktivista: {
    id: 'Hacktivista',
    resources: threatRaw['Hacktivista'].resources,
    win: threatRaw['Hacktivista'].win,
    winPts: null,
    winLeave: 3,
    maxAttacks: threatRaw['Hacktivista'].max_attacks ?? 2,
  },
  Insider: {
    id: 'Insider',
    resources: threatRaw['Insider'].resources,
    win: threatRaw['Insider'].win,
    winPts: 5,
    winLeave: null,
    maxAttacks: threatRaw['Insider'].max_attacks ?? 2,
  },
  APT: {
    id: 'APT',
    resources: threatRaw['APT'].resources,
    win: threatRaw['APT'].win,
    winPts: 8,
    winLeave: null,
    maxAttacks: threatRaw['APT'].max_attacks ?? 3,
  },
};

export const DECK_COPIES = deckCopiesRaw as {
  red_extra_copies: string[];
  blue_extra_copies: string[];
};

export function validateLoadedData(): void {
  if (RED_CARDS_LIST.length !== 55) {
    throw new Error(`Expected 55 Red cards, got ${RED_CARDS_LIST.length}`);
  }
  if (BLUE_CARDS_LIST.length !== 36) {
    throw new Error(`Expected 36 Blue cards, got ${BLUE_CARDS_LIST.length}`);
  }
  if (VULNERABILITIES_LIST.length !== 14) {
    throw new Error(`Expected 14 Vulnerability entries, got ${VULNERABILITIES_LIST.length}`);
  }
  if (PATIENTS_LIST.length !== 12) {
    throw new Error(`Expected 12 Patients, got ${PATIENTS_LIST.length}`);
  }
  if (EVENTS_LIST.length !== 8) {
    throw new Error(`Expected 8 Events, got ${EVENTS_LIST.length}`);
  }
}

validateLoadedData();
