import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BLUE_CARDS, RED_CARDS, THREAT_AGENTS_CONFIG } from '../../engine/data';
import { MITRE_BLUE, MITRE_RED } from '../../engine/mitre';
import { AREAS, GameAction, GameVista, PlayerSide } from '../../engine/types';
import { spiegaMossa } from '../didattica';
import { attaccoGiaBloccato, percorsoInBreve, pianificaPercorsi, riepilogoDifeseNoteRed, suggerimentiHexStrike } from '../../engine/planner';
import { PercorsiCoach, ProfiloClinica, azionePerPasso } from './PercorsiCoach';
import type { AiCoachQueryEvent, HexStrikeProbeEvent } from '../telemetryExport';

interface StrategyItem {
  titolo?: string;
  mossa?: string;
  spiegazione?: string;
}

interface AiAdvice {
  strategia_principale: StrategyItem;
  strategia_alternativa: StrategyItem;
  rischio_avversario: string;
  mitre: string;
  /** Quale dei due percorsi della Kill Chain l'LLM consiglia e perché. */
  percorso?: { scelta: 'A' | 'B'; spiegazione: string } | null;
}

interface HexStrikeStatus {
  ok: boolean;
  version?: string | null;
  toolsCount?: number;
  tools?: string[];
}

interface HexStrikeIntel {
  ok: boolean;
  target: string;
  ip: string;
  riskLevel: string;
  attackSurfaceScore: number;
  targetType: string;
  steps: { tool: string; outcome: string; prob: number }[];
}

interface HexStrikeProbeResult {
  ok: boolean;
  cardId: string;
  tool?: string;
  label?: string;
  blocked?: boolean;
  elapsedSec?: number;
  summary?: string;
  output?: string;
  error?: string;
}

interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  model?: string;
  elapsedSec?: number;
  isFallback?: boolean;
}

interface AiAdvisorPanelProps {
  vista: GameVista;
  legal: GameAction[];
  viewerSide: PlayerSide;
  playMode?: 'vs_ai' | 'hotseat' | 'online';
  activeSection?: 'ask' | 'hexstrike';
  chatRequest?: { id: number; prompt?: string } | null;
  recommendedAction: GameAction | null;
  onLlmRecommendation?: (action: GameAction | null) => void;
  onApplyAction?: (action: GameAction) => void;
  onAiCoachEvent?: (ev: AiCoachQueryEvent) => void;
  onHexStrikeProbeEvent?: (ev: HexStrikeProbeEvent) => void;
  onHexStrikeToolsChange?: (tools: string[] | undefined) => void;
  /** Mossa che l'AI Coach sta evidenziando ora nella mano (null = consiglio del motore). */
  highlightedAction?: GameAction | null;
}

const HEXSTRIKE_TOOL_MAP: Record<string, { cardId: string; label: string; explain: string }> = {
  nmap: {
    cardId: 'K1-09',
    label: 'K1-09 Nmap (Scansione porte & servizi)',
    explain: 'Scansiona porte TCP aperte e versioni dei servizi esposti (es. Apache/PHP) per individuare superfici vulnerabili.',
  },
  httpx: {
    cardId: 'K1-02',
    label: 'K1-02 theHarvester / Ricognizione HTTP',
    explain: 'Rileva endpoint web attivi, header HTTP e tecnologie server (equivalente alle carte di ricognizione Web).',
  },
  katana: {
    cardId: 'K1-10',
    label: 'K1-10 Dirb (Crawling & enumerazione directory)',
    explain: 'Mappa pagine nascoste, directory amministrative (/admin, /backup) e form di login sul portale clinico.',
  },
  dirb: {
    cardId: 'K1-10',
    label: 'K1-10 Dirb (Enumerazione directory web)',
    explain: 'Cerca percorsi e file non linkati pubblicamente sul server web bersaglio.',
  },
  gobuster: {
    cardId: 'K1-10',
    label: 'K1-10 Dirb (Enumerazione directory web)',
    explain: 'Scopre endpoint nascosti sul web server mediante dizionario.',
  },
  ffuf: {
    cardId: 'K1-10',
    label: 'K1-10 Dirb (Fuzzing & directory web)',
    explain: 'Individua risorse web non protette o parametri esposti.',
  },
  nikto: {
    cardId: 'K1-12',
    label: 'K1-12 Nikto (Analisi vulnerabilità web)',
    explain: 'Verifica configurazioni errate di Apache, file sensibili esposti e header di sicurezza mancanti.',
  },
  wpscan: {
    cardId: 'K1-11',
    label: 'K1-11 WPScan (Analisi CMS & plugin)',
    explain: 'Controlla versioni obsolete o plugin vulnerabili sul portale applicativo.',
  },
  sqlmap: {
    cardId: 'K4-03',
    label: 'K4-03 SQL Injection (Accesso database)',
    explain: 'Sfrutta input non sanificati (es. pagina referti) per estrarre dati dal database.',
  },
  hydra: {
    cardId: 'K4-05',
    label: 'K4-05 Credential stuffing (Brute-force login)',
    explain: 'Testa combinazioni di credenziali contro il portale di accesso.',
  },
};

function mapHexStrikeStep(tool: string): { cardId: string; label: string; explain: string } {
  const key = tool.trim().toLowerCase().split(/[\s(:-]/)[0];
  return (
    HEXSTRIKE_TOOL_MAP[key] ?? {
      cardId: 'K1-09',
      label: `K1-09 Nmap (equivalente a ${tool})`,
      explain: 'Sonda di ricognizione attiva sulla superficie esposta del bersaglio.',
    }
  );
}

function renderHighlightedLog(output: string): React.ReactNode {
  const tokenRe = /(\bopen\b|\bfiltered\b|\bclosed\b|CVE-\d{4}-\d+|\b(?:CRITICAL|HIGH|VULNERABLE)\b|\b(?:apache|httpd|mysql|mariadb|ssh|http|https|php|smb|ftp|telnet)\b)/gi;
  return output.split('\n').map((line, lineIdx) => {
    const parts = line.split(tokenRe);
    return (
      <div key={lineIdx}>
        {parts.map((part, i) => {
          if (!part) return null;
          const low = part.toLowerCase();
          if (low === 'open') {
            return (
              <span key={i} style={{ color: '#4ade80', fontWeight: 700 }}>
                {part}
              </span>
            );
          }
          if (low.startsWith('cve-') || low === 'critical' || low === 'high' || low === 'vulnerable') {
            return (
              <span key={i} style={{ color: '#f87171', fontWeight: 700 }}>
                {part}
              </span>
            );
          }
          if (low === 'filtered' || low === 'closed' || /^(apache|httpd|mysql|mariadb|ssh|http|https|php|smb|ftp|telnet)$/.test(low)) {
            return (
              <span key={i} style={{ color: '#fbbf24', fontWeight: 600 }}>
                {part}
              </span>
            );
          }
          return <React.Fragment key={i}>{part}</React.Fragment>;
        })}
      </div>
    );
  });
}

function sameAction(a: GameAction | null | undefined, b: GameAction | null | undefined): boolean {
  return Boolean(a && b && JSON.stringify(a) === JSON.stringify(b));
}

const PT_TO_IT: Array<[RegExp, string]> = [
  [/\bdetec[çc][ãa]o\b/gi, 'rilevamento'],
  [/\bdetec[çc][õo]es\b/gi, 'rilevamenti'],
  [/\bintercep[çc][ãa]o\b/gi, 'intercettazione'],
  [/\bresponder[àá]\b/gi, 'risponderà'],
  [/\bprote[çc][ãa]o\b/gi, 'protezione'],
  [/\binvas[ãa]o\b/gi, 'intrusione'],
  [/\bconex[ãa]o\b/gi, 'connessione'],
  [/\ba[çc][ãa]o\b/gi, 'azione'],
  [/\ba[çc][õo]es\b/gi, 'azioni'],
  [/\binforma[çc][ãa]o\b/gi, 'informazione'],
  [/\binforma[çc][õo]es\b/gi, 'informazioni'],
  [/\bpreven[çc][ãa]o\b/gi, 'prevenzione'],
  [/\bmitiga[çc][ãa]o\b/gi, 'mitigazione'],
  [/\bvulnerabilidade\b/gi, 'vulnerabilità'],
  [/\batacante\b/gi, 'attaccante'],
  [/\bdefesa\b/gi, 'difesa'],
];

function sanitizeItalian(text?: string | null): string {
  if (!text) return '';
  let out = text;
  for (const [re, rep] of PT_TO_IT) out = out.replace(re, rep);
  return out;
}

const DEFAULT_LAB_BASE = 'https://breach-lab.taila808af.ts.net';

function mitreTag(cardId: string, side: PlayerSide): string {
  const ids =
    side === 'Red'
      ? (MITRE_RED[cardId]?.tecniche ?? []).map((t) => `${t.id} ${t.nome}`)
      : (MITRE_BLUE[cardId]?.mitigazioni ?? []).map((m) => `${m.id} ${m.nome}`);
  return ids.length ? ` [${ids[0]}]` : '';
}

function formatActionLabel(a: GameAction, vista: GameVista): string {
  switch (a.type) {
    case 'RED_USA_K1': {
      const aree = a.targetAreas?.length ? ` su ${a.targetAreas.join(', ')}` : '';
      return `${a.cardId} (${RED_CARDS[a.cardId]?.name ?? a.cardId})${aree}${mitreTag(a.cardId, 'Red')}`;
    }
    case 'RED_COMPRA':
      return `${a.cardId} (${RED_CARDS[a.cardId]?.name ?? a.cardId}, fase K${RED_CARDS[a.cardId]?.phase ?? '?'})${mitreTag(a.cardId, 'Red')}`;
    case 'RED_TERMINA_TURNO':
      return 'Termina turno Red';
    case 'BLUE_GIOCA_CARTA': {
      const cid = vista.blue.mano?.[a.handIndex] ?? `#${a.handIndex}`;
      const nome = BLUE_CARDS[cid]?.name ?? cid;
      const target = a.targetAreas?.length ? ` su ${a.targetAreas.join(', ')}` : a.targetArea ? ` su ${a.targetArea}` : '';
      return `${cid} (${nome})${target}${mitreTag(cid, 'Blue')}`;
    }
    case 'BLUE_RISPOSTA': {
      if (a.handIndex === null) return 'Nessuna risposta (subisci attacco)';
      const cid = vista.blue.mano?.[a.handIndex] ?? `#${a.handIndex}`;
      return `Risposta ${cid} (${BLUE_CARDS[cid]?.name ?? cid})${mitreTag(cid, 'Blue')}`;
    }
    case 'BLUE_TERMINA_TURNO':
      return 'Termina turno Blue';
    case 'LAB_CHALLENGE_VERIFIED':
      return `Sfida lab verificata (${a.challengeId})`;
  }
}

function buildLocalFallback(
  vista: GameVista,
  legal: GameAction[],
  viewerSide: PlayerSide,
  recommendedAction: GameAction | null,
  pathAAction?: GameAction | null,
  pathBAction?: GameAction | null
): AiAdvice {
  const nonEnd = legal.filter((a) => {
    if (a.type === 'RED_TERMINA_TURNO' || a.type === 'BLUE_TERMINA_TURNO') return false;
    if (viewerSide === 'Red' && a.type === 'RED_COMPRA' && attaccoGiaBloccato(vista, a.cardId).bloccato) return false;
    return true;
  });
  const safeRec =
    recommendedAction &&
    recommendedAction.type !== 'BLUE_TERMINA_TURNO' &&
    recommendedAction.type !== 'RED_TERMINA_TURNO' &&
    !(viewerSide === 'Red' && recommendedAction.type === 'RED_COMPRA' && attaccoGiaBloccato(vista, recommendedAction.cardId).bloccato)
      ? recommendedAction
      : null;
  const mainAct =
    (viewerSide === 'Red' ? pathAAction ?? pathBAction : null) ??
    safeRec ??
    nonEnd[0] ??
    null;
  const altAct =
    (viewerSide === 'Red' && pathBAction && pathBAction !== mainAct ? pathBAction : null) ??
    nonEnd.find((a) => a !== mainAct) ??
    null;
  const mainSp = mainAct ? spiegaMossa(vista, mainAct) : null;
  const altSp = altAct ? spiegaMossa(vista, altAct) : null;

  if (viewerSide === 'Blue') {
    return {
      strategia_principale: {
        titolo: mainSp?.titolo ?? 'Hardening & Contenimento SOC immediato',
        mossa: mainAct
          ? formatActionLabel(mainAct, vista)
          : 'Intervento SOC: ispeziona il traffico con tshark/tcpdump e blocca sorgenti ostili con iptables DROP',
        spiegazione:
          mainSp?.perche[0] ??
          'Rafforza perimetro Web e Rete: verifica richieste sospette su DVWA con tshark -i any -f "tcp port 80", applica regole iptables/WAF e chiudi servizi esposti non necessari.',
      },
      strategia_alternativa: {
        titolo: altSp?.titolo ?? 'Miglioramento postura (MFA, Patch & Segmentazione)',
        mossa: altAct
          ? formatActionLabel(altAct, vista)
          : 'Hardening applicativo: query parametrizzate, MFA sugli accessi e segmentazione VLAN',
        spiegazione:
          altSp?.perche[0] ??
          'Riduci la superficie d’attacco abilitando MFA per il personale sanitario, isolando la rete dei referti dal web pubblico e aggiornando Apache/PHP.',
      },
      rischio_avversario:
        'Red tenterà ricognizione su servizi esposti, SQLi sul portale referti o phishing/macro verso il personale; monitora i log e isola subito gli IP anomali.',
      mitre: 'M1030 Network Segmentation · M1047 Audit · M1051 Update Software',
    };
  }

  return {
    strategia_principale: {
      titolo: mainSp?.titolo ?? 'Consiglio principale',
      mossa: mainAct ? formatActionLabel(mainAct, vista) : 'Avanza nella ricognizione',
      spiegazione: mainSp?.perche[0] ?? 'Ottimizza risorse e avanzamento nella fase attuale.',
    },
    strategia_alternativa: {
      titolo: altSp?.titolo ?? 'Piano B alternativo',
      mossa: altAct ? formatActionLabel(altAct, vista) : 'Conserva risorse per il prossimo round',
      spiegazione:
        altSp?.perche[0] ??
        'In alternativa conserva risorse per concatenare più fasi della Kill Chain al turno successivo.',
    },
    rischio_avversario:
      'Blue può schierare difese preventive o attivare una carta di rilevamento/contenimento sulle aree scoperte.',
    mitre: 'TA0043 / TA0001 (Kill Chain K1–K7)',
  };
}

function cardIdOfAction(a: GameAction, vista: GameVista): string | null {
  if (a.type === 'RED_USA_K1' || a.type === 'RED_COMPRA') return a.cardId;
  if (a.type === 'BLUE_GIOCA_CARTA') return vista.blue.mano?.[a.handIndex] ?? null;
  if (a.type === 'BLUE_RISPOSTA' && a.handIndex !== null) return vista.blue.mano?.[a.handIndex] ?? null;
  return null;
}

function matchAdviceToLegal(mossaText: string | undefined, legal: GameAction[], vista: GameVista): GameAction | null {
  if (!mossaText) return null;
  const up = mossaText.toUpperCase();
  // 1) Match esatto per codice carta (es. K1-02, BP-05, BD-01, BR-02)
  const codeMatch = up.match(/\b(K[1-7]-\d{2}|B[PDR]-\d{2})\b/);
  if (codeMatch) {
    const cid = codeMatch[1];
    const hit = legal.find((a) => cardIdOfAction(a, vista)?.toUpperCase() === cid);
    if (hit) return hit;
  }
  // 2) Match per nome carta
  const lower = mossaText.toLowerCase();
  for (const a of legal) {
    const cid = cardIdOfAction(a, vista);
    if (!cid) continue;
    const name = (RED_CARDS[cid]?.name ?? BLUE_CARDS[cid]?.name ?? '').toLowerCase();
    if (name && name.length >= 4 && lower.includes(name)) return a;
  }
  return null;
}

const CHAT_QUICK_PROMPTS_RED = [
  'Quale carta mi conviene giocare ora?',
  'Come completo le sfide sul cyber range?',
  'Spiegami la fase attuale della Kill Chain',
  'Perché un attacco viene bloccato da Blue?',
];

const CHAT_QUICK_PROMPTS_BLUE = [
  'Che difesa mi conviene schierare ora?',
  'Come trovo l’IP sorgente con getent / tshark?',
  'Come blocco un IP con iptables e faccio audit HTTP?',
  'Quali aree della clinica sono più esposte?',
];

function buildLocalChatFallback(text: string, vista: GameVista, side: PlayerSide, nextMoveLabel: string): string {
  const low = text.toLowerCase();
  if (side === 'Blue') {
    if (low.includes('ip') || low.includes('hunt') || low.includes('soc') || low.includes('tshark') || low.includes('getent')) {
      return 'Nel terminale Blue esegui `getent hosts kali hexstrike` per risolvere gli IP dei container nella rete isolata oppure `tshark -l -i any -f "tcp port 80" -Y "http.request"` per osservare le richieste HTTP in arrivo.';
    }
    if (low.includes('ban') || low.includes('firewall') || low.includes('iptables')) {
      return 'Esegui `iptables -I INPUT 1 -s <IP> -j DROP` nel terminale Blue contro l’IP trovato con `getent hosts kali`, poi clicca VERIFICA FIREWALL nel pannello Sfide (e `iptables -F INPUT` per ripristinare).';
    }
    if (low.includes('audit') || low.includes('http') || low.includes('cookie')) {
      return 'Esegui `curl -sI http://127.0.0.1/login.php` nel terminale SOC: controlla il banner `Server` e il cookie di sessione `PHPSESSID` (privo di flag HttpOnly/Secure).';
    }
    return `Round ${vista.round} (Budget ${vista.blue.budget}): consiglio prioritario ${nextMoveLabel || 'rafforza le aree scoperte e monitora il SOC'}. Puoi chiedermi consigli su carte, MITRE ATT&CK o comandi del terminale Blue.`;
  }
  if (low.includes('sfid') || low.includes('dvwa') || low.includes('lab') || low.includes('sqli')) {
    return 'Apri il pannello SFIDE nel terminale Kali per vedere i 4 obiettivi didattici (Recon, SQLi, Command Injection, File Inclusion) con i relativi suggerimenti e i bonus permanenti in partita.';
  }
  if (low.includes('blocc') || low.includes('difes')) {
    return 'Quando Blue ha già blindato una categoria (difesa >= forza attacco), cambia vettore verso un’area scoperta o usa X-Force / bonus sfide per superare la soglia difensiva.';
  }
  return `Round ${vista.round} (Risorse ${vista.red.risorse}, catena: ${vista.red.catena.length ? vista.red.catena.join(' → ') : 'inizio'}): prossimo passo consigliato ${nextMoveLabel || 'avanza nella Kill Chain'}. Chiedimi pure dettagli su carte, MITRE ATT&CK o sfide lab!`;
}

export const AiAdvisorPanel: React.FC<AiAdvisorPanelProps> = ({
  vista,
  legal,
  viewerSide,
  playMode = 'vs_ai',
  activeSection,
  chatRequest = null,
  recommendedAction,
  onLlmRecommendation,
  onApplyAction,
  onAiCoachEvent,
  onHexStrikeProbeEvent,
  onHexStrikeToolsChange,
  highlightedAction = null,
}) => {
  const isRed = viewerSide === 'Red';
  const [aiSubTab, setAiSubTab] = useState<'ask' | 'hexstrike'>('ask');
  const [askMode, setAskMode] = useState<'strategy' | 'chat'>('strategy');
  const section = activeSection ?? aiSubTab;
  const [onlineModel, setOnlineModel] = useState<string | null>(null);
  const [hexStatus, setHexStatus] = useState<HexStrikeStatus | null>(null);
  const [hexIntel, setHexIntel] = useState<HexStrikeIntel | null>(null);
  const [hexProbe, setHexProbe] = useState<HexStrikeProbeResult | null>(null);
  const [hexConsulted, setHexConsulted] = useState(false);
  const [hexLoading, setHexLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [question, setQuestion] = useState('');
  const [advice, setAdvice] = useState<AiAdvice | null>(null);
  const [meta, setMeta] = useState<{ source: 'llm' | 'fallback'; model?: string; elapsedSec?: number; note?: string } | null>(null);

  // Stato Chatbot multi-turno Qwen
  const nextChatIdRef = useRef<number>(2);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const handledReqIdRef = useRef<number>(0);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => [
    {
      id: 1,
      role: 'assistant',
      text: isRed
        ? 'Ciao! Sono Qwen, il tuo tutor Red Team in BREACH. Chiedimi qualsiasi cosa su Kill Chain, carte, MITRE ATT&CK o sulle 4 sfide del laboratorio Kali.'
        : 'Ciao! Sono Qwen, il tuo tutor Blue Team / SOC in BREACH. Chiedimi consigli su difese, comandi reali Linux/SOC (iptables, ss, tshark, tcpdump, curl) o sulle 3 sfide difensive.',
    },
  ]);

  const aiUrl = useMemo(() => {
    let base = DEFAULT_LAB_BASE;
    try {
      const saved = localStorage.getItem('breach.lab.term');
      if (saved && saved !== 'http://localhost:7681') base = saved.trim().replace(/\/+$/, '');
    } catch {
      /* ignore */
    }
    return base.includes('localhost:7681') ? base.replace(':7681', ':7685') : `${base}/api/ai`;
  }, []);

  useEffect(() => {
    let active = true;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 3500);
    fetch(aiUrl, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { ok?: boolean; model?: string; hexstrike?: HexStrikeStatus } | null) => {
        if (!active) return;
        setOnlineModel(j?.ok ? j.model ?? 'qwen2.5:3b' : null);
        setHexStatus(j?.hexstrike ?? null);
        // Pre-carica la telemetria HexStrike (in cache sulla VM) così i percorsi Kill Chain sono subito guidati da HexStrike
        if (j?.hexstrike?.ok) {
          fetch(aiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: 'breach', action: 'hexstrike_intel' }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((intel: HexStrikeIntel | null) => {
              if (active && intel?.ok) setHexIntel(intel);
            })
            .catch(() => {});
        }
      })
      .catch(() => {
        if (active) {
          setOnlineModel(null);
          setHexStatus(null);
        }
      })
      .finally(() => {
        window.clearTimeout(timer);
        if (active) setChecking(false);
      });
    return () => {
      active = false;
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [aiUrl]);

  const hexStrikeTools = useMemo(
    () => (hexIntel?.ok && !hexProbe?.blocked ? hexIntel.steps.map((s) => s.tool) : undefined),
    [hexIntel, hexProbe]
  );
  useEffect(() => {
    onHexStrikeToolsChange?.(hexStrikeTools);
  }, [hexStrikeTools, onHexStrikeToolsChange]);
  const percorsi = useMemo(() => pianificaPercorsi(vista, hexStrikeTools), [vista, hexStrikeTools]);
  const hexPhaseSuggestions = useMemo(
    () => (isRed ? suggerimentiHexStrike(vista, legal, hexIntel?.ok ? hexIntel.steps : [], percorsi) : []),
    [isRed, vista, legal, hexIntel, percorsi]
  );

  const activeRedCardId = useMemo(() => {
    const pick = highlightedAction ?? recommendedAction;
    if (pick && (pick.type === 'RED_USA_K1' || pick.type === 'RED_COMPRA')) return pick.cardId;
    return hexPhaseSuggestions[0]?.cardId ?? 'K1-09';
  }, [highlightedAction, recommendedAction, hexPhaseSuggestions]);

  const runHexProbe = async () => {
    setHexLoading(true);
    try {
      const [probeRes, intelRes] = await Promise.all([
        fetch(aiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: 'breach', action: 'hexstrike_probe', cardId: activeRedCardId }),
        }).then((r) => r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }))),
        hexIntel
          ? Promise.resolve(hexIntel)
          : fetch(aiUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ token: 'breach', action: 'hexstrike_intel' }),
            })
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null),
      ]);
      const probeParsed = probeRes as HexStrikeProbeResult;
      setHexProbe(probeParsed);
      if (probeParsed?.ok) {
        setHexConsulted(true);
        onHexStrikeProbeEvent?.({
          cardId: probeParsed.cardId || activeRedCardId,
          tool: probeParsed.tool ?? 'nmap',
          blocked: Boolean(probeParsed.blocked),
          elapsedSec: probeParsed.elapsedSec ?? 0,
          source: 'red_advisor',
        });
      }
      if (intelRes?.ok) setHexIntel(intelRes as HexStrikeIntel);
    } catch (err) {
      setHexProbe({
        ok: false,
        cardId: activeRedCardId,
        error: err instanceof Error ? err.message : 'HexStrike non raggiungibile',
      });
    } finally {
      setHexLoading(false);
    }
  };

  const askLlm = async () => {
    setLoading(true);
    const agentCfg = THREAT_AGENTS_CONFIG[vista.threatAgent];
    const aree = AREAS.map((id) => {
      const a = vista.superficie[id];
      const stato = a.chiusa ? 'CHIUSA/PROTETTA' : a.vulnId ? `SCOPERTA (${a.vulnId})` : 'coperta';
      return `${id}: ${stato}`;
    }).join(' | ');

    // Filtra via gli attacchi Red che il giocatore SA GIÀ che verranno bloccati da difese rivelate/osservate
    const safeLegal = isRed
      ? legal.filter((a) => !(a.type === 'RED_COMPRA' && attaccoGiaBloccato(vista, a.cardId).bloccato))
      : legal;
    const isBlockedRed = (a: GameAction | null) =>
      Boolean(isRed && a && a.type === 'RED_COMPRA' && attaccoGiaBloccato(vista, a.cardId).bloccato);

    // Metti sempre il prossimo passo del Percorso A e del Percorso B come prime opzioni (mai carte già bloccate)
    const orderedLegal: GameAction[] = [];
    const seenCids = new Set<string>();
    const pushIfNew = (a: GameAction | null) => {
      if (!a || isBlockedRed(a)) return;
      if (a.type === 'RED_TERMINA_TURNO' || a.type === 'BLUE_TERMINA_TURNO') return;
      const cid = cardIdOfAction(a, vista) ?? a.type;
      if (seenCids.has(cid)) return;
      seenCids.add(cid);
      orderedLegal.push(a);
    };
    const pathAAction = isRed ? azionePerPasso(percorsi.principale, safeLegal) : null;
    const pathBAction = isRed ? azionePerPasso(percorsi.alternativo, safeLegal) : null;
    const safeRec = !isBlockedRed(recommendedAction) ? recommendedAction : null;
    pushIfNew(pathAAction ?? pathBAction ?? safeRec);
    pushIfNew(pathBAction);
    for (const a of safeLegal) pushIfNew(a);
    if (!orderedLegal.length && safeLegal.length) orderedLegal.push(safeLegal[0]);

    const difeseNoteRed = isRed ? riepilogoDifeseNoteRed(vista) : [];

    const payloadState = {
      round: vista.round,
      fase: vista.fase,
      threatAgent: vista.threatAgent,
      fatturato: vista.fatturato,
      puntiCartelle: vista.puntiCartelle,
      winPts: agentCfg.winPts,
      pazientiAttivi: vista.pazienti.filter((p) => !p.uscito).length,
      risorse: vista.red.risorse,
      attacchiFatti: vista.red.attacchiFattiQuestoRound,
      catena: vista.red.catena.map((id) => `${id} ${RED_CARDS[id]?.name ?? ''}`),
      budget: vista.blue.budget,
      difeseAttive: vista.blue.slot.filter((s) => s.id).map((s) => {
        const b = BLUE_CARDS[s.id!];
        return `${s.id} ${b?.name ?? ''}${b?.categoria ? ` (${b.categoria}${b.score ? ` ${b.score}` : ' +1'})` : ''}`;
      }),
      difeseNoteRed,
      mano: (vista.blue.mano ?? []).map((id) => `${id} ${BLUE_CARDS[id]?.name ?? ''}`),
      aree,
      mosseLegali: orderedLegal.map((a) => formatActionLabel(a, vista)),
      mossaEuristica: (pathAAction ?? pathBAction ?? safeRec) ? formatActionLabel((pathAAction ?? pathBAction ?? safeRec)!, vista) : '',
      percorsoA: percorsoInBreve(percorsi.principale),
      percorsoB: percorsoInBreve(percorsi.alternativo),
    };

    try {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 90000);
      const res = await fetch(aiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: 'breach',
          side: viewerSide,
          state: payloadState,
          question,
        }),
        signal: ctrl.signal,
      });
      window.clearTimeout(timer);
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        model?: string;
        elapsedSec?: number;
        advice?: AiAdvice;
        hexstrike?: HexStrikeIntel | null;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.advice) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setOnlineModel(json.model ?? 'qwen2.5:3b');
      if (json.hexstrike?.ok) setHexIntel(json.hexstrike);
      // Allinea le mosse consigliate dall'LLM ai passi effettivi del Percorso A/B e blocca qualunque attacco già fermato
      const rawMainMatch = matchAdviceToLegal(json.advice.strategia_principale?.mossa, legal, vista);
      const rawAltMatch = matchAdviceToLegal(json.advice.strategia_alternativa?.mossa, legal, vista);
      const safeFallbackMain = pathAAction ?? pathBAction ?? orderedLegal[0] ?? null;
      const safeFallbackAlt =
        pathBAction ?? orderedLegal.find((a) => !sameAction(a, safeFallbackMain)) ?? null;
      const alignedAdvice: AiAdvice = isRed
        ? {
            ...json.advice,
            strategia_principale:
              pathAAction || isBlockedRed(rawMainMatch)
                ? {
                    ...json.advice.strategia_principale,
                    mossa: safeFallbackMain ? formatActionLabel(safeFallbackMain, vista) : 'Termina turno (attendi il prossimo round)',
                  }
                : json.advice.strategia_principale,
            strategia_alternativa:
              pathBAction || isBlockedRed(rawAltMatch)
                ? {
                    ...json.advice.strategia_alternativa,
                    mossa: safeFallbackAlt ? formatActionLabel(safeFallbackAlt, vista) : 'Termina turno e conserva risorse',
                  }
                : json.advice.strategia_alternativa,
          }
        : json.advice;
      setAdvice(alignedAdvice);
      const matched = matchAdviceToLegal(alignedAdvice.strategia_principale?.mossa, legal, vista);
      // Per il Red la mossa consigliata resta sempre allineata al prossimo passo del Percorso A
      // (l'utente può comunque evidenziare manualmente qualsiasi alternativa con EVIDENZIA).
      if (!isRed && matched) {
        onLlmRecommendation?.(matched);
      }
      onAiCoachEvent?.({
        model: json.model ?? 'qwen2.5:3b',
        elapsedSec: json.elapsedSec ?? 0,
        recommendedCardId: matched ? cardIdOfAction(matched, vista) : null,
        source: 'llm',
      });
      setMeta({ source: 'llm', model: json.model ?? 'qwen2.5:3b', elapsedSec: json.elapsedSec });
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'errore di rete';
      const fb = buildLocalFallback(vista, legal, viewerSide, recommendedAction, pathAAction, pathBAction);
      setAdvice(fb);
      // Fallback: niente override, resta evidenziata la carta consigliata dal motore
      onLlmRecommendation?.(null);
      onAiCoachEvent?.({
        model: 'fallback',
        elapsedSec: 0,
        recommendedCardId: null,
        source: 'fallback',
      });
      setMeta({
        source: 'fallback',
        note: `Fallback locale (${reason}) — riprova tra pochi secondi.`,
      });
    } finally {
      setLoading(false);
    }
  };

  // Resetta la chat di benvenuto quando cambia lato visualizzato (evita leak Red <-> Blue in hotseat)
  useEffect(() => {
    setChatMessages([
      {
        id: nextChatIdRef.current++,
        role: 'assistant',
        text: isRed
          ? 'Ciao! Sono Qwen, il tuo tutor Red Team in BREACH. Chiedimi qualsiasi cosa su Kill Chain, carte, MITRE ATT&CK o sulle 4 sfide del laboratorio Kali.'
          : 'Ciao! Sono Qwen, il tuo tutor Blue Team / SOC in BREACH. Chiedimi consigli su difese, comandi reali Linux/SOC (iptables, ss, tshark, tcpdump, curl) o sulle 3 sfide difensive.',
      },
    ]);
  }, [isRed]);

  const sendChatMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || chatBusy) return;
      const userMsg: ChatMessage = { id: nextChatIdRef.current++, role: 'user', text };
      const historyForApi = [...chatMessages.slice(-7), userMsg].map((m) => ({ role: m.role, content: m.text }));
      setChatMessages((prev) => [...prev, userMsg]);
      setChatInput('');
      setChatBusy(true);

      const agentCfg = THREAT_AGENTS_CONFIG[vista.threatAgent];
      const aree = AREAS.map((a) => {
        const s = vista.superficie[a];
        const v = isRed ? s.vistaDalRed : s.vistaDalBlue;
        if (!v) return `${a}: sconosciuta`;
        if (s.chiusa) return `${a}: CHIUSA`;
        return `${a}: ${s.vulnId === 'SAFE' ? 'sicura' : `SCOPERTA (${s.vulnId})`}`;
      }).join(' | ');
      const difeseNoteRed = isRed ? riepilogoDifeseNoteRed(vista) : [];
      const nextStepAct = isRed ? azionePerPasso(percorsi.principale, legal) ?? recommendedAction : recommendedAction;
      const nextMoveLabel = nextStepAct ? formatActionLabel(nextStepAct, vista) : '';

      const chatState = {
        round: vista.round,
        fase: vista.fase,
        fatturato: vista.fatturato,
        puntiCartelle: vista.puntiCartelle,
        winPts: agentCfg.winPts,
        risorse: vista.red.risorse,
        catena: vista.red.catena.map((id) => `${id} ${RED_CARDS[id]?.name ?? ''}`),
        budget: vista.blue.budget,
        difeseAttive: isRed
          ? []
          : vista.blue.slot
              .filter((s) => s.id)
              .map((s) => `${s.id} ${BLUE_CARDS[s.id!]?.name ?? ''}`),
        difeseNoteRed,
        aree,
        percorsoA: percorsoInBreve(percorsi.principale),
        sfideCompletate: vista.labChallengesCompleted ?? [],
      };

      try {
        const ctrl = new AbortController();
        const timer = window.setTimeout(() => ctrl.abort(), 60000);
        const res = await fetch(aiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: 'breach',
            action: 'chat',
            side: viewerSide,
            state: chatState,
            messages: historyForApi,
          }),
          signal: ctrl.signal,
        });
        window.clearTimeout(timer);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { ok?: boolean; reply?: string; model?: string; elapsedSec?: number; error?: string };
        if (!json.ok || !json.reply) throw new Error(json.error || 'Risposta vuota');
        setChatMessages((prev) => [
          ...prev,
          {
            id: nextChatIdRef.current++,
            role: 'assistant',
            text: sanitizeItalian(json.reply),
            model: json.model ?? 'qwen2.5:3b',
            elapsedSec: json.elapsedSec,
          },
        ]);
      } catch {
        setChatMessages((prev) => [
          ...prev,
          {
            id: nextChatIdRef.current++,
            role: 'assistant',
            text: buildLocalChatFallback(text, vista, viewerSide, nextMoveLabel),
            isFallback: true,
          },
        ]);
      } finally {
        setChatBusy(false);
      }
    },
    [chatBusy, chatMessages, vista, isRed, percorsi.principale, legal, recommendedAction, aiUrl, viewerSide]
  );

  // Apre la chat (e opzionalmente invia subito una domanda) quando viene cliccato il pulsante rapido dal terminale/sfide
  useEffect(() => {
    if (!chatRequest || chatRequest.id === handledReqIdRef.current) return;
    handledReqIdRef.current = chatRequest.id;
    setAiSubTab('ask');
    setAskMode('chat');
    if (chatRequest.prompt && chatRequest.prompt.trim()) {
      void sendChatMessage(chatRequest.prompt);
    }
  }, [chatRequest, sendChatMessage]);

  useEffect(() => {
    if (askMode === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [chatMessages, chatBusy, askMode]);

  const mainMatchedAction = advice ? matchAdviceToLegal(advice.strategia_principale?.mossa, legal, vista) : null;
  const altMatchedAction = advice ? matchAdviceToLegal(advice.strategia_alternativa?.mossa, legal, vista) : null;

  const accent = isRed ? '#ff7b72' : '#79c0ff';
  const borderAccent = isRed ? '#b93832' : '#2f6ea5';

  return (
    <div className="pixel-box" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 9 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <strong style={{ fontSize: '0.8rem', color: accent }}>
          {isRed ? 'AI RED TEAM · QWEN + HEXSTRIKE' : 'AI BLUE TEAM · STRATEGA SOC LLM'}
        </strong>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: '0.64rem',
              fontFamily: 'var(--font-mono)',
              padding: '2px 6px',
              borderRadius: 4,
              background: onlineModel ? 'rgba(46, 160, 67, 0.2)' : 'rgba(139, 148, 158, 0.18)',
              color: onlineModel ? '#3fb950' : '#9aa4af',
              border: `1px solid ${onlineModel ? '#2ea043' : '#444c56'}`,
            }}
          >
            {checking ? 'verifica LLM...' : onlineModel ? `● ${onlineModel}` : '○ Fallback'}
          </span>
          {hexStatus?.ok && (
            <span
              title={`HexStrike AI v${hexStatus.version ?? '6.0'} · ${hexStatus.toolsCount ?? 0} tool nel lab isolato`}
              style={{
                fontSize: '0.64rem',
                fontFamily: 'var(--font-mono)',
                padding: '2px 6px',
                borderRadius: 4,
                background: 'rgba(218, 54, 51, 0.18)',
                color: '#ff7b72',
                border: '1px solid #b93832',
              }}
            >
              ● HexStrike v{hexStatus.version ?? '6.0'}
            </span>
          )}
        </div>
      </div>

      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
        {isRed
          ? `Round ${vista.round} (Risorse ${vista.red.risorse}): usa "Chiedi all'IA" per Qwen + Percorsi o "HexStrike" per sonde reali su bersaglio.`
          : `Round ${vista.round} (Budget ${vista.blue.budget}): usa "Chiedi all'IA" per strategie SOC o "HexStrike" per monitorare l'attaccante.`}
      </div>

      {!activeSection && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          <button
            type="button"
            className={`btn-pixel ${section === 'ask' ? (isRed ? 'btn-red' : 'btn-blue') : ''}`}
            style={{ padding: '6px 8px', fontSize: '0.74rem', justifyContent: 'center' }}
            onClick={() => setAiSubTab('ask')}
          >
            CHIEDI ALL&apos;IA
          </button>
          <button
            type="button"
            className={`btn-pixel ${section === 'hexstrike' ? (isRed ? 'btn-red' : 'btn-blue') : ''}`}
            style={{ padding: '6px 8px', fontSize: '0.74rem', justifyContent: 'center' }}
            onClick={() => setAiSubTab('hexstrike')}
          >
            HEXSTRIKE {hexProbe?.ok ? '●' : ''}
          </button>
        </div>
      )}

      {section === 'hexstrike' && !isRed && (
        <div
          style={{
            padding: '9px 10px',
            borderRadius: 5,
            background: 'rgba(218, 54, 51, 0.1)',
            border: '1px solid rgba(218, 54, 51, 0.4)',
            fontSize: '0.74rem',
            lineHeight: 1.45,
            color: '#e6edf3',
          }}
        >
          <strong style={{ color: '#ff7b72' }}>ATTACCANTE REALE: HEXSTRIKE AI</strong>
          <p style={{ margin: '6px 0 0' }}>
            {playMode === 'vs_ai' && hexStatus?.ok
              ? 'Le carte Red dell’IA lanciano sonde reali su bersaglio. Usa getent/ss/tshark nel terminale Blue e regole iptables DROP per bloccarlo davvero.'
              : 'HexStrike AI opera sul laboratorio isolato per simulare traffico offensivo reale contro bersaglio.'}
          </p>
        </div>
      )}

      {section === 'hexstrike' && isRed && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 6,
            background: 'rgba(30, 14, 18, 0.85)',
            border: '1px solid rgba(185, 56, 50, 0.55)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div>
              <strong style={{ fontSize: '0.78rem', color: '#ff7b72', letterSpacing: '0.03em', display: 'block' }}>
                HEXSTRIKE AI · ANALISI LIVE BERSAGLIO
              </strong>
              <span style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                Scansione reale su <code>bersaglio</code> (DVWA) nella rete isolata
              </span>
            </div>
            <button
              type="button"
              className="btn-pixel btn-red"
              disabled={hexLoading}
              onClick={() => void runHexProbe()}
              style={{ padding: '6px 12px', fontSize: '0.72rem' }}
            >
              {hexLoading ? 'SONDA IN CORSO...' : `SONDA REALE (${activeRedCardId})`}
            </button>
          </div>

          {hexIntel ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                <div style={{ padding: '6px 8px', borderRadius: 4, background: 'rgba(15, 23, 42, 0.7)', border: '1px solid #334155' }}>
                  <div style={{ fontSize: '0.6rem', color: '#94a3b8' }}>TARGET</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: '#f8fafc', fontWeight: 700 }}>{hexIntel.ip}</div>
                </div>
                <div style={{ padding: '6px 8px', borderRadius: 4, background: 'rgba(15, 23, 42, 0.7)', border: '1px solid #334155' }}>
                  <div style={{ fontSize: '0.6rem', color: '#94a3b8' }}>SUPERFICIE</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: '#fbbf24', fontWeight: 800 }}>{hexIntel.attackSurfaceScore}/10</div>
                </div>
                <div style={{ padding: '6px 8px', borderRadius: 4, background: 'rgba(15, 23, 42, 0.7)', border: '1px solid #334155' }}>
                  <div style={{ fontSize: '0.6rem', color: '#94a3b8' }}>RISCHIO</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: '#ff7b72', fontWeight: 800 }}>{hexIntel.riskLevel.toUpperCase()}</div>
                </div>
              </div>

              {hexPhaseSuggestions.length > 0 && (
                <div style={{ padding: '8px 10px', borderRadius: 4, background: 'rgba(15, 23, 42, 0.65)', border: '1px solid #334155' }}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#e2e8f0', marginBottom: 5 }}>
                    CARTE CONSIGLIATE DA HEXSTRIKE (FASE K{hexPhaseSuggestions[0].fase})
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {hexPhaseSuggestions.map((s) => {
                      const matchedAct = legal.find(
                        (a) => (a.type === 'RED_USA_K1' || a.type === 'RED_COMPRA') && a.cardId === s.cardId
                      );
                      return (
                        <li key={s.cardId} style={{ fontSize: '0.7rem', lineHeight: 1.4, color: '#cbd5e1' }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 5 }}>
                            <strong style={{ color: '#f8fafc' }}>{s.label}</strong>
                            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.64rem', color: '#fbbf24' }}>
                              ({s.probPct}%)
                            </span>
                            {s.giocabileOra ? (
                              <span style={{ fontSize: '0.58rem', fontWeight: 700, padding: '1px 5px', borderRadius: 3, background: 'rgba(63, 185, 80, 0.18)', color: '#4ade80' }}>
                                GIOCABILE ORA
                              </span>
                            ) : s.bloccataFaseTurno ? (
                              <span style={{ fontSize: '0.58rem', fontWeight: 700, padding: '1px 5px', borderRadius: 3, background: 'rgba(251, 191, 36, 0.16)', color: '#fbbf24' }}>
                                PROSSIMO TURNO (1 fase/turno)
                              </span>
                            ) : null}
                            {matchedAct && onLlmRecommendation && (
                              <button
                                type="button"
                                className="btn-pixel"
                                style={{ padding: '1px 6px', fontSize: '0.58rem', marginLeft: 'auto' }}
                                onClick={() => onLlmRecommendation(matchedAct)}
                              >
                                EVIDENZIA
                              </button>
                            )}
                          </div>
                          <div style={{ fontSize: '0.66rem', color: '#94a3b8' }}>{s.explain}</div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div style={{ padding: '8px 10px', borderRadius: 4, background: 'rgba(15, 23, 42, 0.6)', border: '1px solid #334155', fontSize: '0.72rem', color: '#cbd5e1', lineHeight: 1.45 }}>
              Premi <strong>SONDA REALE</strong> (o usa <em>Chiedi all&apos;IA</em>) per analizzare in diretta <code>bersaglio</code> (DVWA) tramite HexStrike AI e ottenere le carte consigliate sulla superficie reale.
            </div>
          )}

          {hexProbe && (
            <div
              style={{
                padding: '9px 10px',
                borderRadius: 5,
                background: hexProbe.blocked ? 'rgba(46, 160, 67, 0.14)' : 'rgba(9, 13, 18, 0.94)',
                border: `1px solid ${hexProbe.blocked ? '#2ea043' : '#334155'}`,
                fontSize: '0.72rem',
              }}
            >
              {hexProbe.ok ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: hexProbe.blocked ? '#3fb950' : '#ff7b72', fontWeight: 700 }}>
                    <span>
                      {hexProbe.cardId} · {hexProbe.tool} {hexProbe.blocked ? '(BLOCCATO DA BLUE)' : ''}
                    </span>
                    <span style={{ fontFamily: 'var(--font-mono)', color: '#94a3b8' }}>{hexProbe.elapsedSec}s</span>
                  </div>
                  <div style={{ color: '#e2e8f0', marginTop: 4, lineHeight: 1.45 }}>{hexProbe.summary}</div>
                  {hexProbe.output && (
                    <pre
                      style={{
                        margin: '7px 0 0',
                        padding: '8px 10px',
                        maxHeight: 210,
                        overflow: 'auto',
                        background: '#060a10',
                        border: '1px solid #1e293b',
                        borderRadius: 4,
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.72rem',
                        lineHeight: 1.55,
                        color: '#cbd5e1',
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {renderHighlightedLog(hexProbe.output)}
                    </pre>
                  )}
                  <div
                    style={{
                      marginTop: 8,
                      padding: '8px 10px',
                      borderRadius: 4,
                      background: 'rgba(15, 23, 42, 0.9)',
                      borderLeft: `3px solid ${hexProbe.blocked ? '#3fb950' : '#38bdf8'}`,
                      fontSize: '0.71rem',
                      lineHeight: 1.5,
                      color: '#cbd5e1',
                    }}
                  >
                    <strong style={{ color: hexProbe.blocked ? '#4ade80' : '#7dd3fc', display: 'block', marginBottom: 3 }}>
                      COSA TI COMUNICA HEXSTRIKE
                    </strong>
                    {hexProbe.blocked ? (
                      <span>
                        Il traffico verso <code>bersaglio</code> è stato <strong>respinto dal firewall iptables del Blue Team</strong>. In uno scenario reale significa che le regole di filtraggio stanno bloccando l&apos;IP sorgente dell&apos;attaccante: devi cambiare vettore (es. phishing o fornitore esterno) anziché insistere sulla stessa scansione di rete.
                      </span>
                    ) : (
                      <span>
                        {mapHexStrikeStep(hexProbe.tool ?? 'nmap').explain} Le righe in <strong style={{ color: '#4ade80' }}>verde</strong> indicano porte o servizi raggiungibili; quelle in <strong style={{ color: '#fbbf24' }}>ambra</strong>/<strong style={{ color: '#f87171' }}>rosso</strong> segnalano tecnologie o vulnerabilità sfruttabili nella fase successiva della Kill Chain.
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <div style={{ color: '#f85149' }}>HexStrike non raggiungibile: {hexProbe.error}</div>
              )}
            </div>
          )}
        </div>
      )}

      {section === 'ask' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <button
              type="button"
              className={`btn-pixel ${askMode === 'strategy' ? (isRed ? 'btn-red' : 'btn-blue') : ''}`}
              style={{ padding: '6px 8px', fontSize: '0.72rem', justifyContent: 'center' }}
              onClick={() => setAskMode('strategy')}
            >
              STRATEGIA &amp; PERCORSI
            </button>
            <button
              type="button"
              className={`btn-pixel ${askMode === 'chat' ? (isRed ? 'btn-red' : 'btn-blue') : ''}`}
              style={{ padding: '6px 8px', fontSize: '0.72rem', justifyContent: 'center' }}
              onClick={() => setAskMode('chat')}
            >
              CHAT QWEN {chatMessages.length > 1 ? `(${chatMessages.length - 1})` : ''}
            </button>
          </div>

          {askMode === 'chat' ? (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                padding: '9px 10px',
                borderRadius: 6,
                background: 'rgba(13, 18, 28, 0.88)',
                border: `1px solid ${borderAccent}`,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: accent, letterSpacing: '0.03em' }}>
                  CHAT LIBERA CON QWEN · TUTOR {isRed ? 'RED TEAM' : 'BLUE SOC'}
                </div>
                {chatMessages.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setChatMessages([
                        {
                          id: nextChatIdRef.current++,
                          role: 'assistant',
                          text: isRed
                            ? 'Chat azzerata! Chiedimi pure di Kill Chain, carte o sfide CTF su Kali.'
                            : 'Chat azzerata! Chiedimi pure di difese, comandi SOC o sfide Blue.',
                        },
                      ])
                    }
                    style={{
                      background: 'none',
                      border: '1px solid #30363d',
                      borderRadius: 4,
                      color: '#8b949e',
                      fontSize: '0.62rem',
                      padding: '1px 6px',
                      cursor: 'pointer',
                    }}
                  >
                    Nuova chat
                  </button>
                )}
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 7,
                  maxHeight: 330,
                  overflowY: 'auto',
                  padding: '6px 4px',
                }}
              >
                {chatMessages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      style={{
                        alignSelf: isUser ? 'flex-end' : 'flex-start',
                        maxWidth: '92%',
                        padding: '7px 9px',
                        borderRadius: isUser ? '10px 10px 2px 10px' : '10px 10px 10px 2px',
                        background: isUser
                          ? isRed
                            ? 'rgba(185, 56, 50, 0.32)'
                            : 'rgba(47, 110, 165, 0.34)'
                          : 'rgba(22, 30, 44, 0.95)',
                        border: `1px solid ${
                          isUser ? (isRed ? 'rgba(248,81,73,0.55)' : 'rgba(88,166,255,0.55)') : 'rgba(148,163,184,0.22)'
                        }`,
                        fontSize: '0.73rem',
                        lineHeight: 1.45,
                        color: '#e6edf3',
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      <div
                        style={{
                          fontSize: '0.58rem',
                          fontFamily: 'var(--font-mono)',
                          color: isUser ? accent : '#94a3b8',
                          marginBottom: 2,
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <span>{isUser ? 'TU' : msg.isFallback ? 'QWEN (offline fallback)' : `QWEN · ${msg.model ?? onlineModel ?? 'qwen2.5:3b'}`}</span>
                        {msg.elapsedSec !== undefined && <span>{msg.elapsedSec}s</span>}
                      </div>
                      <div>{msg.text}</div>
                    </div>
                  );
                })}
                {chatBusy && (
                  <div
                    style={{
                      alignSelf: 'flex-start',
                      padding: '6px 9px',
                      borderRadius: '10px 10px 10px 2px',
                      background: 'rgba(22, 30, 44, 0.85)',
                      border: '1px solid rgba(148,163,184,0.22)',
                      fontSize: '0.7rem',
                      color: '#94a3b8',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    Qwen sta elaborando la risposta...
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {(isRed ? CHAT_QUICK_PROMPTS_RED : CHAT_QUICK_PROMPTS_BLUE).map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={chatBusy}
                    onClick={() => void sendChatMessage(chip)}
                    style={{
                      background: 'rgba(30, 41, 59, 0.85)',
                      color: '#cbd5e1',
                      border: '1px solid #334155',
                      borderRadius: 12,
                      padding: '3px 8px',
                      fontSize: '0.63rem',
                      cursor: chatBusy ? 'default' : 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    {chip}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(ev) => {
                  ev.preventDefault();
                  void sendChatMessage(chatInput);
                }}
                style={{ display: 'flex', gap: 6 }}
              >
                <input
                  className="pp-input"
                  value={chatInput}
                  onChange={(ev) => setChatInput(ev.target.value)}
                  disabled={chatBusy}
                  placeholder={
                    isRed
                      ? 'Scrivi a Qwen (es. Come completo la sfida LFI su DVWA?)...'
                      : 'Scrivi a Qwen (es. Come leggo il traffico HTTP con tshark?)...'
                  }
                  style={{ flex: 1, fontSize: '0.74rem' }}
                />
                <button
                  type="submit"
                  className={`btn-pixel ${isRed ? 'btn-red' : 'btn-blue'}`}
                  disabled={chatBusy || !chatInput.trim()}
                  style={{ padding: '6px 11px', fontSize: '0.72rem' }}
                >
                  {chatBusy ? '...' : 'INVIA'}
                </button>
              </form>
            </div>
          ) : (
            <>
              <ProfiloClinica vista={vista} />

          <PercorsiCoach
            vista={vista}
            legal={legal}
            sceltaLlm={advice?.percorso?.scelta ?? null}
            hexStrikeTools={hexStrikeTools}
            highlightedAction={highlightedAction}
            onEvidenzia={onLlmRecommendation ? (a) => onLlmRecommendation(a) : undefined}
            onApplica={onApplyAction}
          />

          {isRed && hexIntel?.ok && hexPhaseSuggestions.length > 0 && (
            <div
              style={{
                padding: '7px 10px',
                borderRadius: 5,
                background: 'rgba(35, 16, 20, 0.72)',
                borderLeft: '3px solid #f85149',
                fontSize: '0.7rem',
                lineHeight: 1.4,
              }}
            >
              <div style={{ fontSize: '0.66rem', fontWeight: 800, color: '#ff7b72', letterSpacing: '0.04em', marginBottom: 3 }}>
                ADATTAMENTO DINAMICO QWEN + HEXSTRIKE (CATENA: {vista.red.catena.length ? vista.red.catena.join(' → ') : 'inizio'})
              </div>
              <div style={{ color: '#cbd5e1' }}>
                Superficie live: rischio <strong>{hexIntel.riskLevel ?? 'alto'}</strong> ({hexIntel.attackSurfaceScore ?? '?'}/10) · Prossima carta consigliata:{' '}
                <span style={{ color: '#f8fafc', fontWeight: 600 }}>
                  {hexPhaseSuggestions[0].label} ({hexPhaseSuggestions[0].probPct}%)
                  {hexPhaseSuggestions[0].bloccataFaseTurno ? ' · dal prossimo turno' : ''}
                </span>
              </div>
            </div>
          )}

          <form
        onSubmit={(ev) => {
          ev.preventDefault();
          void askLlm();
        }}
        style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
      >
        <input
          className="pp-input"
          value={question}
          onChange={(ev) => setQuestion(ev.target.value)}
          placeholder={
            isRed
              ? 'Domanda opzionale (es. Meglio forzare Web o aprire un’altra area?)'
              : 'Domanda opzionale (es. Difendo ora o risparmio budget per risposta?)'
          }
          style={{ width: '100%', fontSize: '0.74rem' }}
        />
        <button
          type="submit"
          className={`btn-pixel ${isRed ? 'btn-red' : 'btn-blue'}`}
          disabled={loading}
          style={{ justifyContent: 'center', padding: '7px 10px' }}
        >
          {loading ? 'ANALISI LLM IN CORSO (~5s)...' : 'CHIEDI STRATEGIA PRINCIPALE & ALTERNATIVA'}
        </button>
      </form>

      {advice && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ padding: '8px 10px', borderRadius: 5, background: 'rgba(15, 22, 34, 0.85)', borderLeft: `3px solid ${borderAccent}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 800, color: accent, letterSpacing: '0.04em' }}>
                1. STRATEGIA PRINCIPALE
              </div>
              <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              {mainMatchedAction && sameAction(mainMatchedAction, highlightedAction) && (
                <span style={{ fontSize: '0.58rem', fontFamily: 'var(--font-mono)', color: '#3fb950' }}>IN EVIDENZA</span>
              )}
              {mainMatchedAction && onLlmRecommendation && !sameAction(mainMatchedAction, highlightedAction) && (
                <button
                  type="button"
                  className="btn-pixel"
                  style={{ padding: '2px 7px', fontSize: '0.62rem' }}
                  title="Evidenzia questa carta nella mano"
                  onClick={() => onLlmRecommendation(mainMatchedAction)}
                >
                  EVIDENZIA
                </button>
              )}
              {mainMatchedAction && onApplyAction && (
                <button
                  type="button"
                  className="btn-pixel btn-green"
                  style={{ padding: '2px 7px', fontSize: '0.62rem' }}
                  onClick={() => onApplyAction(mainMatchedAction)}
                >
                  APPLICA
                </button>
              )}
              </div>
            </div>
            {advice.strategia_principale?.titolo && (
              <div style={{ fontWeight: 700, fontSize: '0.78rem', marginTop: 2 }}>{advice.strategia_principale.titolo}</div>
            )}
            {advice.strategia_principale?.mossa && (
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: '#e6edf3', margin: '3px 0' }}>
                → {advice.strategia_principale.mossa}
              </div>
            )}
            <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              {sanitizeItalian(advice.strategia_principale?.spiegazione)}
            </div>
          </div>

          <div style={{ padding: '8px 10px', borderRadius: 5, background: 'rgba(15, 22, 34, 0.65)', borderLeft: '3px solid #d29922' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#e3b341', letterSpacing: '0.04em' }}>
                2. STRATEGIA ALTERNATIVA (PIANO B)
              </div>
              <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              {altMatchedAction && sameAction(altMatchedAction, highlightedAction) && (
                <span style={{ fontSize: '0.58rem', fontFamily: 'var(--font-mono)', color: '#3fb950' }}>IN EVIDENZA</span>
              )}
              {altMatchedAction && onLlmRecommendation && !sameAction(altMatchedAction, highlightedAction) && (
                <button
                  type="button"
                  className="btn-pixel"
                  style={{ padding: '2px 7px', fontSize: '0.62rem' }}
                  title="Evidenzia questa carta nella mano"
                  onClick={() => onLlmRecommendation(altMatchedAction)}
                >
                  EVIDENZIA
                </button>
              )}
              {altMatchedAction && onApplyAction && (
                <button
                  type="button"
                  className="btn-pixel"
                  style={{ padding: '2px 7px', fontSize: '0.62rem' }}
                  onClick={() => onApplyAction(altMatchedAction)}
                >
                  APPLICA
                </button>
              )}
              </div>
            </div>
            {advice.strategia_alternativa?.titolo && (
              <div style={{ fontWeight: 700, fontSize: '0.78rem', marginTop: 2 }}>{advice.strategia_alternativa.titolo}</div>
            )}
            {advice.strategia_alternativa?.mossa && (
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: '#e6edf3', margin: '3px 0' }}>
                → {advice.strategia_alternativa.mossa}
              </div>
            )}
            <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              {sanitizeItalian(advice.strategia_alternativa?.spiegazione)}
            </div>
          </div>

          {isRed && hexConsulted && hexPhaseSuggestions.length > 0 && (() => {
            const hx = hexPhaseSuggestions[0];
            const hxAction =
              legal.find(
                (a) => (a.type === 'RED_USA_K1' || a.type === 'RED_COMPRA') && a.cardId === hx.cardId
              ) ?? null;
            const pathACid = percorsi.principale?.passi.find((p) => !p.fatto)?.cardId;
            const pathBCid = percorsi.alternativo?.passi.find((p) => !p.fatto)?.cardId;
            const isDifferent = hx.cardId !== pathACid && hx.cardId !== pathBCid;
            if (!isDifferent) return null;
            return (
              <div style={{ padding: '8px 10px', borderRadius: 5, background: 'rgba(35, 16, 20, 0.78)', borderLeft: '3px solid #f85149' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#ff7b72', letterSpacing: '0.04em' }}>
                    3. STRATEGIA HEXSTRIKE (SONDA REALE)
                  </div>
                  <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                    {hxAction && sameAction(hxAction, highlightedAction) && (
                      <span style={{ fontSize: '0.58rem', fontFamily: 'var(--font-mono)', color: '#3fb950' }}>IN EVIDENZA</span>
                    )}
                    {hxAction && onLlmRecommendation && !sameAction(hxAction, highlightedAction) && (
                      <button
                        type="button"
                        className="btn-pixel"
                        style={{ padding: '2px 7px', fontSize: '0.62rem' }}
                        onClick={() => onLlmRecommendation(hxAction)}
                      >
                        EVIDENZIA
                      </button>
                    )}
                    {hxAction && onApplyAction && (
                      <button
                        type="button"
                        className="btn-pixel btn-red"
                        style={{ padding: '2px 7px', fontSize: '0.62rem' }}
                        onClick={() => onApplyAction(hxAction)}
                      >
                        APPLICA
                      </button>
                    )}
                  </div>
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: '#f8fafc', margin: '3px 0' }}>
                  → {hx.label} ({hx.probPct}%)
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  {hx.explain}
                </div>
              </div>
            );
          })()}

          {advice.percorso && (
            <div style={{ padding: '7px 10px', borderRadius: 5, background: 'rgba(15, 22, 34, 0.5)', border: '1px solid var(--border-subtle)', fontSize: '0.72rem', lineHeight: 1.4 }}>
              <strong style={{ color: '#c9d1d9' }}>
                {isRed ? `Kill Chain consigliata: percorso ${advice.percorso.scelta}` : `Kill Chain da presidiare: ${advice.percorso.scelta === 'A' ? 'la più probabile' : "l'alternativa"}`}
              </strong>{' '}
              — {sanitizeItalian(advice.percorso.spiegazione)}
            </div>
          )}

          <div style={{ padding: '7px 10px', borderRadius: 5, background: 'rgba(15, 22, 34, 0.5)', border: '1px solid var(--border-subtle)', fontSize: '0.72rem', lineHeight: 1.4 }}>
            <strong style={{ color: '#c9d1d9' }}>Contromossa avversario:</strong> {sanitizeItalian(advice.rischio_avversario)}
            {advice.mitre && (
              <div style={{ marginTop: 4, fontFamily: 'var(--font-mono)', fontSize: '0.66rem', color: '#8b949e' }}>
                MITRE ATT&amp;CK: {advice.mitre}
              </div>
            )}
          </div>

          {meta && (
            <div style={{ fontSize: '0.64rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
              {meta.source === 'llm'
                ? `Generato dal modello locale ${meta.model} su VM Oracle Cloud in ${meta.elapsedSec ?? '?'}s`
                : meta.note}
            </div>
          )}
        </div>
      )}
            </>
          )}
        </>
      )}
    </div>
  );
};
