import React, { useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import {
  BLUE_CARDS,
  RED_CARDS,
  RED_CARDS_LIST,
  THREAT_AGENTS_CONFIG,
  VULNS_BY_SIM_ID,
} from '../../engine/data';
import { attaccoGiaBloccato, pianificaPercorsi } from '../../engine/planner';
import { fasiCompletateRed, getUnlockedSet } from '../../engine/rules';
import { AreaId, Categoria, GameAction, GameVista, PlayerSide, TraceId } from '../../engine/types';
import { CardBackView, CardView } from './CardView';
import { CyberTerminal } from './CyberTerminal';
import { AiAdvisorPanel } from './AiAdvisorPanel';
import { ProfiloClinica } from './PercorsiCoach';
import { KillChainGuide } from './KillChainGuide';
import { MitrePanel } from './MitrePanel';
import { EventLog } from './EventLog';
import { PlagueClinicMap } from './TelemetryWidgets';
import { KILL_CHAIN, realeCarta, spiegaCartaSemplice, spiegaMossa } from '../didattica';
import { calcolaGuida, motivoBloccoRed } from '../killChainGuide';
import { CoachPanel } from './Didattica';
import { CreditsModal } from './CreditsModal';
import { TurnRecapDelta, TurnRecapModal } from './TurnRecapModal';
import type { TourStepId } from './FirstGameTour';
import { TerminalEntry } from '../terminalCommands';
import type { AiCoachQueryEvent, HexStrikeProbeEvent } from '../telemetryExport';
import {
  IconBook,
  IconEye,
  IconHeart,
  IconLock,
  IconRadar,
  IconShield,
  IconSkull,
  IconVolume,
} from './PixelIcons';

interface GameBoardProps {
  vista: GameVista;
  legal: GameAction[];
  viewerSide: PlayerSide;
  activeActor: PlayerSide | null;
  playMode: 'vs_ai' | 'hotseat' | 'online';
  simplifiedMode: boolean;
  recommendedAction: GameAction | null;
  breachShake: boolean;
  terminalEntries: TerminalEntry[];
  onDispatch: (action: GameAction) => void;
  onRequestTarget: (
    target: { kind: 'blue_card'; handIndex: number; cardId: string } | { kind: 'k1'; cardId: string }
  ) => void;
  onOpenManual: (side: PlayerSide, traces?: TraceId[]) => void;
  onOpenAudio: () => void;
  onExitToMenu: () => void;
  onOpenTour: () => void;
  tourStepId?: TourStepId | null;
  aiOpponentThinking?: boolean;
  onAiCoachEvent?: (ev: AiCoachQueryEvent) => void;
  onHexStrikeProbeEvent?: (ev: HexStrikeProbeEvent) => void;
}

function bloccoBreve(v: GameVista, cardId: string): string {
  const m = motivoBloccoRed(v, cardId) ?? '';
  if (m.startsWith('Prima serve')) return 'Serve fase prima';
  if (m.startsWith('Serve la falla') || m.startsWith('Serve una falla')) return 'Serve falla';
  if (m.startsWith('Costa')) return 'Poche risorse';
  if (m.startsWith('Hai già giocato la fase')) return '1 fase/turno';
  if (m.startsWith('Hai già fatto')) return 'Max attacchi';
  if (m.startsWith('Fermata')) return 'Fermata';
  if (m.startsWith('È già')) return 'In catena';
  if (m.startsWith('Serve almeno')) return 'Serve paziente';
  return 'Attendi';
}

type RightTab = 'kali' | 'ai' | 'hexstrike' | 'patients' | 'log' | 'card' | 'kc' | 'mitre';
type RedDockTab = 'recon' | 'chain';

export const GameBoard: React.FC<GameBoardProps> = ({
  vista,
  legal,
  viewerSide,
  activeActor,
  playMode,
  simplifiedMode,
  recommendedAction,
  breachShake,
  terminalEntries,
  onDispatch,
  onRequestTarget,
  onOpenManual,
  onOpenAudio,
  onExitToMenu,
  onOpenTour,
  tourStepId = null,
  aiOpponentThinking = false,
  onAiCoachEvent,
  onHexStrikeProbeEvent,
}) => {
  const [rightTab, setRightTab] = useState<RightTab>('kali');
  const [mobilePane, setMobilePane] = useState<'board' | 'tools'>('board');
  const [chatRequest, setChatRequest] = useState<{ id: number; prompt?: string } | null>(null);
  const openQwenChat = (prompt?: string) => {
    setRightTab('ai');
    setMobilePane('tools');
    setChatRequest((prev) => ({ id: (prev?.id ?? 0) + 1, prompt }));
  };
  const [rightColWidth, setRightColWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('breach.right.width'));
      if (Number.isFinite(saved) && saved >= 340 && saved <= 1100) return saved;
    } catch {
      /* ignore */
    }
    return 480;
  });
  const [draggingRight, setDraggingRight] = useState(false);

  useEffect(() => {
    if (!draggingRight) return;
    const onMove = (e: MouseEvent) => {
      const maxW = Math.max(420, window.innerWidth - 360);
      const next = Math.max(340, Math.min(maxW, Math.round(window.innerWidth - e.clientX - 12)));
      setRightColWidth(next);
    };
    const onUp = () => {
      setDraggingRight(false);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [draggingRight]);

  useEffect(() => {
    try {
      localStorage.setItem('breach.right.width', String(rightColWidth));
    } catch {
      /* ignore */
    }
  }, [rightColWidth]);

  const wideTarget = Math.min(820, Math.max(540, Math.round((typeof window !== 'undefined' ? window.innerWidth : 1280) * 0.56)));
  const isWideTerminal = rightColWidth >= wideTarget - 20;

  const toggleWideTerminal = () => {
    setRightColWidth((w) => (w >= wideTarget - 20 ? 440 : wideTarget));
  };

  const [redDockTab, setRedDockTab] = useState<RedDockTab>('recon');
  const [showLockedRed, setShowLockedRed] = useState(false);
  const [showCoach, setShowCoach] = useState(false);
  const [showPauseMenu, setShowPauseMenu] = useState(false);
  const [showCredits, setShowCredits] = useState(false);
  const [autoTurnRecap, setAutoTurnRecap] = useState<boolean>(() => {
    try {
      return localStorage.getItem('breach.turnRecap') !== 'off';
    } catch {
      return true;
    }
  });
  const [showTurnRecap, setShowTurnRecap] = useState(false);
  const [turnRecapDelta, setTurnRecapDelta] = useState<TurnRecapDelta>({
    fatturatoDelta: 0,
    violatiDelta: 0,
    uscitiDelta: 0,
    recentEvents: [],
  });
  const lastRecapTurnKeyRef = useRef<string>('');
  const recapSnapRef = useRef<{ fatturato: number; violati: number; usciti: number; lastLogId: number }>({
    fatturato: 25,
    violati: 0,
    usciti: 0,
    lastLogId: 0,
  });
  const toggleAutoTurnRecap = (next: boolean) => {
    setAutoTurnRecap(next);
    try {
      localStorage.setItem('breach.turnRecap', next ? 'on' : 'off');
    } catch {
      /* ignore */
    }
  };
  const [showRealWorld, setShowRealWorld] = useState(true);
  const [hoveredRec, setHoveredRec] = useState(false);
  const [popoverLeft, setPopoverLeft] = useState(12);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [inspectedCard, setInspectedCard] = useState<{ side: 'Red' | 'Blue'; id: string } | null>(null);
  const [hoveredCard, setHoveredCard] = useState<{ side: 'Red' | 'Blue'; id: string } | null>(null);
  const [llmRecAction, setLlmRecAction] = useState<GameAction | null>(null);
  const [terminalLoggedIn, setTerminalLoggedIn] = useState(false);

  useEffect(() => {
    setTerminalLoggedIn(false);
  }, [viewerSide]);

  useEffect(() => {
    const onFsChange = () =>
      setIsFullscreen(
        Boolean(document.fullscreenElement || (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement)
      );
    onFsChange();
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  const toggleFullscreen = () => {
    const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> | void };
    const root = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
      else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
    } else if (doc.exitFullscreen) {
      doc.exitFullscreen().catch(() => {});
    } else if (doc.webkitExitFullscreen) {
      doc.webkitExitFullscreen();
    }
  };

  const positionPopoverAbove = (el: HTMLElement) => {
    const dock = dockRef.current;
    if (!dock) return;
    const dr = dock.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    const rawLeft = er.left - dr.left + er.width / 2 - 190;
    const maxLeft = Math.max(10, dr.width - 390);
    setPopoverLeft(Math.max(10, Math.min(maxLeft, Math.round(rawLeft))));
  };

  // Quando cambia turno/round/mosse legali, azzera l'override LLM così non resta mai stantio
  useEffect(() => {
    setLlmRecAction(null);
  }, [vista.round, vista.fase, activeActor, legal.length]);

  const [hexStrikeTools, setHexStrikeTools] = useState<string[] | undefined>(undefined);

  const percorsiRed = useMemo(
    () => (viewerSide === 'Red' ? pianificaPercorsi(vista, hexStrikeTools) : { principale: null, alternativo: null }),
    [viewerSide, vista, hexStrikeTools]
  );
  const path1CardIds = useMemo(
    () => new Set(percorsiRed.principale?.passi.filter((p) => !p.fatto).map((p) => p.cardId) ?? []),
    [percorsiRed]
  );
  const path2CardIds = useMemo(
    () => new Set(percorsiRed.alternativo?.passi.filter((p) => !p.fatto).map((p) => p.cardId) ?? []),
    [percorsiRed]
  );
  const pathAlignedRec = useMemo(() => {
    if (viewerSide !== 'Red') return null;
    const isBlocked = (a: GameAction) => a.type === 'RED_COMPRA' && attaccoGiaBloccato(vista, a.cardId).bloccato;
    const findNextForPath = (p: typeof percorsiRed.principale) => {
      if (!p) return null;
      const nextCard = p.passi.find((s) => !s.fatto)?.cardId;
      if (!nextCard) return null;
      const hit = legal.find((a) => (a.type === 'RED_USA_K1' || a.type === 'RED_COMPRA') && a.cardId === nextCard);
      return hit && !isBlocked(hit) ? hit : null;
    };
    const fromA = findNextForPath(percorsiRed.principale);
    if (fromA) return fromA;
    const fromB = findNextForPath(percorsiRed.alternativo);
    if (fromB) return fromB;
    // Se il Red ha già giocato la fase di questo turno e né A né B hanno passi giocabili ora,
    // consiglia di terminare il turno invece di deviare su carte fuori percorso
    const endTurn = legal.find((a) => a.type === 'RED_TERMINA_TURNO') ?? null;
    if (vista.red.faseGiocataQuestoRound !== null && endTurn) return endTurn;
    if (recommendedAction && !isBlocked(recommendedAction)) return recommendedAction;
    return endTurn;
  }, [viewerSide, percorsiRed, legal, vista, recommendedAction]);

  const effectiveRec = llmRecAction ?? (viewerSide === 'Red' ? pathAlignedRec : recommendedAction);
  // Se l'AI Coach ha scelto una carta, la evidenziamo anche fuori dalla modalità guidata
  const recFromAi = llmRecAction !== null;
  const showRec = simplifiedMode || recFromAi;
  // Contatore per rifare l'animazione della mano quando l'LLM cambia carta consigliata
  const [llmRecNonce, setLlmRecNonce] = useState(0);

  useEffect(() => {
    setHoveredRec(false);
  }, [effectiveRec, vista.round, vista.fase, activeActor]);

  const kcGuida = useMemo(() => calcolaGuida(vista, legal, viewerSide), [vista, legal, viewerSide]);
  const recExplanation = useMemo(
    () => (simplifiedMode && activeActor === viewerSide && effectiveRec ? spiegaMossa(vista, effectiveRec) : null),
    [simplifiedMode, activeActor, viewerSide, effectiveRec, vista]
  );

  const isMyTurn = activeActor === viewerSide;

  // Apre automaticamente il Recap di inizio turno quando tocca al giocatore (e calcola delta + eventi dall'ultimo turno)
  useEffect(() => {
    const isTurnStartPhase =
      (viewerSide === 'Blue' && vista.fase === 'TURNO_BLUE') ||
      (viewerSide === 'Red' && vista.fase === 'TURNO_RED');
    if (!isMyTurn || !isTurnStartPhase || vista.fase === 'FINE_PARTITA') return;
    if (tourStepId !== null) return;

    const turnKey = `${vista.round}-${viewerSide}-${vista.threatAgent}-${vista.registro[0]?.id ?? 0}`;
    if (lastRecapTurnKeyRef.current === turnKey) return;
    lastRecapTurnKeyRef.current = turnKey;

    const violatiNow = vista.pazienti.filter((p) => p.violato).length;
    const uscitiNow = vista.pazienti.filter((p) => p.uscito).length;
    const maxLogId = vista.registro.reduce((m, e) => Math.max(m, e.id), 0);
    const prev = recapSnapRef.current;
    const isFreshGame = vista.round === 1 && prev.lastLogId > maxLogId;
    const baseSnap = isFreshGame ? { fatturato: 25, violati: 0, usciti: 0, lastLogId: 0 } : prev;

    const recentEvents = vista.registro.filter((e) => e.id > baseSnap.lastLogId && e.actor !== 'Sistema');
    setTurnRecapDelta({
      fatturatoDelta: vista.fatturato - baseSnap.fatturato,
      violatiDelta: violatiNow - baseSnap.violati,
      uscitiDelta: uscitiNow - baseSnap.usciti,
      recentEvents,
    });
    recapSnapRef.current = {
      fatturato: vista.fatturato,
      violati: violatiNow,
      usciti: uscitiNow,
      lastLogId: maxLogId,
    };

    if (autoTurnRecap) {
      setShowTurnRecap(true);
    }
  }, [isMyTurn, viewerSide, vista, tourStepId, autoTurnRecap]);
  const lastEntry = vista.registro.length ? vista.registro[vista.registro.length - 1] : null;
  const k1Cards = useMemo(() => RED_CARDS_LIST.filter((c) => c.phase === 1), []);
  const agentCfg = THREAT_AGENTS_CONFIG[vista.threatAgent];
  const canEndBlue = legal.some((a) => a.type === 'BLUE_TERMINA_TURNO');
  const canEndRed = legal.some((a) => a.type === 'RED_TERMINA_TURNO');
  const livePatients = vista.pazienti.filter((p) => !p.uscito).length;

  const fattPct = Math.max(0, Math.min(100, Math.round((vista.fatturato / 25) * 100)));
  const atkPct = Math.max(0, Math.min(100, Math.round((vista.puntiCartelle / Math.max(1, agentCfg.winPts)) * 100)));

  // Quando una mossa apre un'app (phishing, browser, SIEM...) si torna subito sulla postazione Kali
  const ultimaSchermataRef = React.useRef<number>(0);
  useEffect(() => {
    const mie = terminalEntries.filter((e) => e.side === viewerSide && (e.visibleTo === 'both' || e.visibleTo === viewerSide) && e.schermo);
    const ultima = mie[mie.length - 1];
    if (ultima && ultima.id !== ultimaSchermataRef.current) {
      setRightTab('kali');
      ultimaSchermataRef.current = ultima.id;
    }
  }, [terminalEntries, viewerSide]);

  // Quando l'AI Coach consiglia una carta: cambia l'evidenziazione, apre la sezione giusta della mano
  // e mostra la carta nell'anteprima del dock.
  const handleLlmRecommendation = (act: GameAction | null) => {
    setLlmRecAction(act);
    if (!act) return;
    setLlmRecNonce((n) => n + 1);
    let cid: string | null = null;
    if (act.type === 'RED_USA_K1') {
      setRedDockTab('recon');
      cid = act.cardId;
    } else if (act.type === 'RED_COMPRA') {
      setRedDockTab('chain');
      cid = act.cardId;
    } else if (act.type === 'BLUE_GIOCA_CARTA' || (act.type === 'BLUE_RISPOSTA' && act.handIndex !== null)) {
      cid = vista.blue.mano?.[act.handIndex as number] ?? null;
    }
    if (cid) setInspectedCard({ side: viewerSide, id: cid });
  };

  const handleInspect = (side: 'Red' | 'Blue', id: string, openRight = false) => {
    setInspectedCard({ side, id });
    setHoveredCard({ side, id });
    if (openRight) setRightTab('card');
  };

  const hoveredTargets = useMemo(() => {
    const areas = new Set<AreaId>();
    let category: Categoria | null = null;
    if (!hoveredCard) return { areas, category };

    const catToArea: Record<Categoria, AreaId> = {
      WEB: 'WEB',
      RETE: 'RETE',
      PERSONE: 'PERSONE',
      ACCESSI: 'RETE',
      DATI: 'WEB',
      PC: 'IOT',
    };

    if (hoveredCard.side === 'Red') {
      const c = RED_CARDS[hoveredCard.id];
      if (c) {
        category = c.categoria;
        if (Array.isArray(c.peek)) {
          for (const p of c.peek) {
            if (p === 'WEB' || p === 'RETE' || p === 'FORNITORI' || p === 'PERSONE' || p === 'IOT' || p === 'FISICO') {
              areas.add(p);
            }
          }
        } else if (c.peek === 'dorks') {
          areas.add('WEB');
          areas.add('RETE');
        }
        if (Array.isArray(c.requires_vuln)) {
          for (const r of c.requires_vuln) {
            const v = VULNS_BY_SIM_ID[r];
            if (v?.area && v.area !== '(una per area)') areas.add(v.area);
          }
        }
        if (areas.size === 0 && !category) {
          for (const u of c.unlocks) {
            const uc = RED_CARDS[u]?.categoria;
            if (uc) {
              category = uc;
              break;
            }
          }
        }
        if (areas.size === 0 && category) areas.add(catToArea[category]);
      }
    } else {
      const b = BLUE_CARDS[hoveredCard.id];
      if (b) {
        category = b.categoria;
        b.closes?.forEach((vid) => {
          const v = VULNS_BY_SIM_ID[vid];
          if (v?.area && v.area !== '(una per area)') areas.add(v.area);
        });
        if (areas.size === 0 && category) areas.add(catToArea[category]);
      }
    }
    return { areas, category };
  }, [hoveredCard]);

  const playableK1Ids = useMemo(
    () =>
      new Set(
        legal
          .filter((a): a is Extract<GameAction, { type: 'RED_USA_K1' }> => a.type === 'RED_USA_K1')
          .map((a) => a.cardId)
      ),
    [legal]
  );

  const visibleK1List = useMemo(() => {
    const recK1 = effectiveRec?.type === 'RED_USA_K1' ? effectiveRec.cardId : null;
    const list = showLockedRed ? [...k1Cards] : k1Cards.filter((c) => playableK1Ids.has(c.id));
    list.sort((a, b) => {
      if (a.id === recK1) return -1;
      if (b.id === recK1) return 1;
      const aPath = path1CardIds.has(a.id) ? 2 : path2CardIds.has(a.id) ? 1 : 0;
      const bPath = path1CardIds.has(b.id) ? 2 : path2CardIds.has(b.id) ? 1 : 0;
      if (aPath !== bPath) return bPath - aPath;
      const aOk = Number(playableK1Ids.has(a.id));
      const bOk = Number(playableK1Ids.has(b.id));
      if (aOk !== bOk) return bOk - aOk;
      return a.cost - b.cost;
    });
    return list;
  }, [k1Cards, playableK1Ids, effectiveRec, showLockedRed, path1CardIds, path2CardIds]);

  const handleBlueCardClick = (handIndex: number, cardId: string) => {
    if (!terminalLoggedIn) {
      setRightTab('kali');
      handleInspect('Blue', cardId, false);
      return;
    }
    const matching = legal.filter(
      (a): a is Extract<GameAction, { type: 'BLUE_GIOCA_CARTA' }> =>
        a.type === 'BLUE_GIOCA_CARTA' && a.handIndex === handIndex
    );
    if (matching.length === 0) {
      handleInspect('Blue', cardId, true);
      return;
    }
    soundEngine.playClick();
    if (matching.length === 1) {
      onDispatch(matching[0]);
      return;
    }
    onRequestTarget({ kind: 'blue_card', handIndex, cardId });
  };

  const handleK1Click = (cardId: string) => {
    if (!terminalLoggedIn) {
      setRightTab('kali');
      handleInspect('Red', cardId, false);
      return;
    }
    const matching = legal.filter(
      (a): a is Extract<GameAction, { type: 'RED_USA_K1' }> =>
        a.type === 'RED_USA_K1' && a.cardId === cardId
    );
    if (matching.length === 0) {
      handleInspect('Red', cardId, true);
      return;
    }
    soundEngine.playClick();
    const peek = RED_CARDS[cardId].peek;
    const scelta = Array.isArray(peek) && (peek.includes('ANY') || peek.includes('RETE|IOT'));
    if (!scelta) {
      onDispatch(matching[0]);
      return;
    }
    if (simplifiedMode && effectiveRec?.type === 'RED_USA_K1' && effectiveRec.cardId === cardId) {
      onDispatch(effectiveRec);
      return;
    }
    onRequestTarget({ kind: 'k1', cardId });
  };

  const handleRedBuy = (cardId: string) => {
    if (!terminalLoggedIn) {
      setRightTab('kali');
      handleInspect('Red', cardId, false);
      return;
    }
    const act = legal.find((a) => a.type === 'RED_COMPRA' && a.cardId === cardId);
    if (!act) {
      handleInspect('Red', cardId, true);
      return;
    }
    soundEngine.playClick();
    onDispatch(act);
  };

  const alberoRed = useMemo(() => {
    const unl = getUnlockedSet(vista.red.catena);
    const ids = [...unl].filter(
      (id) => RED_CARDS[id] && RED_CARDS[id].phase >= 2 && !(vista.red.catena.includes(id) && RED_CARDS[id].phase < 7)
    );
    const perFase: Record<number, string[]> = {};
    for (const id of ids) (perFase[RED_CARDS[id].phase] ??= []).push(id);
    return perFase;
  }, [vista.red.catena]);

  const prevTourStepRef = React.useRef<TourStepId | null>(null);
  useEffect(() => {
    const prev = prevTourStepRef.current;
    prevTourStepRef.current = tourStepId;
    if (tourStepId === 'recon' && viewerSide === 'Red') {
      setRedDockTab('recon');
    } else if (tourStepId === 'hand' && viewerSide === 'Red') {
      setRedDockTab('chain');
    } else if (tourStepId === 'kali') {
      setRightTab('kali');
    } else if (prev !== null && tourStepId === null && viewerSide === 'Red' && Object.keys(alberoRed).length === 0) {
      setRedDockTab('recon');
    }
  }, [tourStepId, viewerSide, alberoRed]);

  const acquistabili = useMemo(
    () => new Set(legal.filter((a) => a.type === 'RED_COMPRA').map((a) => (a as { cardId: string }).cardId)),
    [legal]
  );

  const unlockedChainIds = useMemo(() => {
    const all = Object.entries(alberoRed)
      .sort(([a], [b]) => Number(a) - Number(b))
      .flatMap(([, ids]) => ids);
    const filtered = showLockedRed ? all : all.filter((id) => acquistabili.has(id));
    return filtered.sort((x, y) => Number(acquistabili.has(y)) - Number(acquistabili.has(x)));
  }, [alberoRed, acquistabili, showLockedRed]);

  return (
    <div className={`scratch-layout ${breachShake ? 'fx-breach-shake' : ''}`}>
      {/* SINGLE SLIM HUD BAR */}
      <header className="slim-hud-bar">
        <div className="slim-hud-left">
          <strong className="plague-brand-badge">BREACH</strong>
          <span className={`badge ${viewerSide === 'Blue' ? 'badge-blue' : 'badge-red'}`}>
            {playMode === 'hotseat' ? '2P' : playMode === 'online' ? (viewerSide === 'Blue' ? 'ONLINE · DIFESA' : 'ONLINE · ATTACCO') : viewerSide === 'Blue' ? 'DIFESA' : 'ATTACCO'}
          </span>
          <span className="slim-pill" title={`Round ${vista.round} di 10`}>
            ROUND <strong>{vista.round}/10</strong>
          </span>
          {aiOpponentThinking && (
            <span
              className="slim-pill"
              style={{ borderColor: '#b93832', color: '#ff7b72', fontFamily: 'var(--font-mono)' }}
              title="L'IA avversaria Qwen 2.5 3B sta scegliendo la prossima mossa"
            >
              IA LLM...
            </span>
          )}

          <div className="slim-hud-scores" data-tour="scores">
            {/* Compact Fatturato Meter */}
            <div className="slim-meter" title={`Fatturato Clinica: ${vista.fatturato}/25`}>
              <span className="slim-meter-lbl">FATTURATO</span>
              <div className="slim-meter-track">
                <div className={`slim-meter-fill ${vista.fatturato <= 6 ? 'fill-crit' : 'fill-blue'}`} style={{ width: `${fattPct}%` }} />
              </div>
              <strong className="slim-meter-val">{vista.fatturato}/25</strong>
            </div>

            {/* Compact Attack Meter + Kill Chain 1-7 */}
            {(() => {
              const fasiDone = fasiCompletateRed(vista.red.catena);
              return (
                <div
                  className="slim-meter"
                  title={`Obiettivo ${vista.threatAgent}: completare tutte e 7 le fasi della Kill Chain (1→7) e fare ${agentCfg.winPts} pt attacco (${fasiDone.size}/7 fasi, ${vista.puntiCartelle}/${agentCfg.winPts} pt)`}
                >
                  <span className="slim-meter-lbl" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <IconSkull size={11} />
                    KILL CHAIN
                  </span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                    {[1, 2, 3, 4, 5, 6, 7].map((p) => {
                      const ok = fasiDone.has(p);
                      return (
                        <span
                          key={p}
                          style={{
                            width: 14,
                            height: 14,
                            borderRadius: 3,
                            fontSize: '0.58rem',
                            fontFamily: 'var(--font-mono)',
                            fontWeight: 800,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: ok ? '#dc2626' : 'rgba(148,163,184,0.16)',
                            color: ok ? '#ffffff' : '#64748b',
                            border: `1px solid ${ok ? '#f87171' : '#334155'}`,
                          }}
                        >
                          {p}
                        </span>
                      );
                    })}
                  </div>
                  <strong className="slim-meter-val" title={`Punti attacco: ${vista.puntiCartelle}/${agentCfg.winPts}`}>
                    {fasiDone.size}/7 · {vista.puntiCartelle}/{agentCfg.winPts}pt
                  </strong>
                </div>
              );
            })()}
          </div>

          {/* Active Player Resources (matching Fatturato / Attacchi Riusciti meter style) */}
          {viewerSide === 'Blue' ? (
            <div className="slim-meter slim-meter-blue" title={`Budget disponibile: ${vista.blue.budget}`}>
              <span className="slim-meter-lbl">BUDGET</span>
              <div className="slim-meter-track">
                <div
                  className="slim-meter-fill fill-blue"
                  style={{ width: `${Math.min(100, Math.round((vista.blue.budget / 5) * 100))}%` }}
                />
              </div>
              <strong className="slim-meter-val">{vista.blue.budget}</strong>
            </div>
          ) : (
            <>
              <div className="slim-meter slim-meter-red" title={`Risorse attacco: ${vista.red.risorse}`}>
                <span className="slim-meter-lbl">RISORSE</span>
                <div className="slim-meter-track">
                  <div
                    className="slim-meter-fill fill-red"
                    style={{ width: `${Math.min(100, Math.round((vista.red.risorse / Math.max(1, agentCfg.resources)) * 100))}%` }}
                  />
                </div>
                <strong className="slim-meter-val">{vista.red.risorse}</strong>
              </div>
              {(() => {
                const remMoves = Math.max(0, agentCfg.maxAttacks - vista.red.attacchiFattiQuestoRound);
                return (
                  <div className="slim-meter" title={`Mosse d'attacco rimanenti in questo round: ${remMoves}/${agentCfg.maxAttacks}`}>
                    <span className="slim-meter-lbl" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                        <path d="M9.5 1L3 9h4.5L6.5 15 13 7H8.5L9.5 1z" />
                      </svg>
                      MOSSE RIMANENTI
                    </span>
                    <div className="slim-meter-track">
                      <div
                        className="slim-meter-fill fill-red"
                        style={{ width: `${Math.min(100, Math.round((remMoves / Math.max(1, agentCfg.maxAttacks)) * 100))}%` }}
                      />
                    </div>
                    <strong className="slim-meter-val">{remMoves}/{agentCfg.maxAttacks}</strong>
                  </div>
                );
              })()}
            </>
          )}

          {vista.sanzioniDaAnnullare > 0 && (
            <span className="badge badge-yellow" title="Notifica al Garante annulla la sanzione">
              GARANTE: {vista.sanzioniDaAnnullare}
            </span>
          )}
        </div>

        <div className="slim-hud-right">
          <button
            type="button"
            className={`btn-pixel hud-uniform-btn hud-hide-mobile ${isFullscreen ? 'btn-blue' : ''}`}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            onClick={() => {
              soundEngine.playClick();
              toggleFullscreen();
            }}
            title={isFullscreen ? 'Rimpicciolisci (esci da schermo intero)' : 'Apri a schermo intero'}
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" aria-hidden="true">
              {isFullscreen ? (
                <path d="M6 2v4H2M10 2v4h4M6 14v-4H2M10 14v-4h4" />
              ) : (
                <path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4" />
              )}
            </svg>
            <span>{isFullscreen ? 'RIMPICCIOLISCI' : 'SCHERMO INTERO'}</span>
          </button>

          <button
            type="button"
            className="btn-pixel hud-uniform-btn"
            onClick={() => {
              soundEngine.playClick();
              setShowTurnRecap(true);
            }}
            title="Apri il recap della situazione (pazienti, fatturato, Kill Chain e ultimi eventi)"
          >
            RECAP
          </button>

          <button
            type="button"
            className="btn-pixel btn-menu-trigger hud-uniform-btn"
            data-tour="guide"
            onClick={() => {
              soundEngine.playClick();
              setShowPauseMenu(true);
            }}
            title="Apri menu di pausa"
          >
            MENU
          </button>

          {simplifiedMode && vista.fase !== 'RISPOSTA_BLUE' && (
            <button
              type="button"
              className={`btn-pixel hud-uniform-btn hud-btn-coach ${showCoach && isMyTurn ? 'is-active' : ''}`}
              data-tour="coach"
              disabled={!isMyTurn || !effectiveRec}
              onClick={() => setShowCoach((v) => !v)}
              title={isMyTurn ? 'Mostra o nascondi la mossa consigliata' : 'Disponibile durante il tuo turno'}
            >
              MOSSA CONSIGLIATA
            </button>
          )}

          <div className="slim-hud-turn" data-tour="turn">
            {!isMyTurn && (
              <span
                className={`btn-pixel hud-uniform-btn hud-wait ${activeActor === 'Red' ? 'hud-wait-red' : 'hud-wait-blue'}`}
                role="status"
                aria-live="polite"
              >
                {activeActor ? `TURNO ${activeActor === 'Red' ? 'ATTACCO' : 'DIFESA'}...` : 'PARTITA FINITA'}
              </span>
            )}

            {canEndBlue && (
              <button
                type="button"
                className="btn-pixel btn-blue btn-end-turn hud-uniform-btn hud-btn-endturn"
                onClick={() => {
                  soundEngine.playClick();
                  onDispatch({ type: 'BLUE_TERMINA_TURNO' });
                }}
              >
                <span>FINE TURNO</span>
                <span className="endturn-chev" aria-hidden="true">&gt;&gt;</span>
              </button>
            )}
            {canEndRed && (
              <button
                type="button"
                className="btn-pixel btn-red btn-end-turn hud-uniform-btn hud-btn-endturn"
                onClick={() => {
                  soundEngine.playClick();
                  onDispatch({ type: 'RED_TERMINA_TURNO' });
                }}
              >
                <span>FINE TURNO</span>
                <span className="endturn-chev" aria-hidden="true">&gt;&gt;</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* OPTIONAL 1-LINE COACH TIP (ONLY WHEN ? CLICKED) */}
      {showCoach && simplifiedMode && isMyTurn && effectiveRec && vista.fase !== 'RISPOSTA_BLUE' && (
        <CoachPanel
          vista={vista}
          action={effectiveRec}
          onApply={() => {
            soundEngine.playClick();
            onDispatch(effectiveRec);
            setShowCoach(false);
          }}
        />
      )}

      {/* Mobile-only pane switcher (Plancia/Carte vs Kali/Browser vs AI/Qwen) */}
      <nav className="mobile-pane-switcher" aria-label="Navigazione mobile">
        <button
          type="button"
          className={`mobile-pane-btn ${mobilePane === 'board' ? 'is-active' : ''}`}
          onClick={() => {
            soundEngine.playClick();
            setMobilePane('board');
          }}
        >
          PLANCIA &amp; CARTE
        </button>
        <button
          type="button"
          className={`mobile-pane-btn ${mobilePane === 'tools' && rightTab === 'kali' ? 'is-active' : ''}`}
          onClick={() => {
            soundEngine.playClick();
            setRightTab('kali');
            setMobilePane('tools');
          }}
        >
          KALI &amp; BROWSER
        </button>
        <button
          type="button"
          className={`mobile-pane-btn ${mobilePane === 'tools' && rightTab !== 'kali' ? 'is-active' : ''}`}
          onClick={() => {
            soundEngine.playClick();
            if (rightTab === 'kali') setRightTab('ai');
            setMobilePane('tools');
          }}
        >
          IA · QWEN · LOG
        </button>
      </nav>

      {/* 2-COLUMN WORKSPACE: TACTICAL TABLE (LEFT) + RESIZER + KALI TERMINAL (RIGHT) */}
      {draggingRight && <div style={{ position: 'fixed', inset: 0, zIndex: 9999, cursor: 'col-resize' }} />}
      <main
        className={`scratch-workspace mobile-pane-${mobilePane}`}
        style={{ ['--right-col-w' as string]: `${rightColWidth}px` }}
      >
        {/* LEFT COLUMN: BOARD + BOTTOM ACTION DOCK */}
        <section className="scratch-stage">
          {/* BOARD: STATIC KILL CHAIN TRACKER + 6-ZONE MAP + DEFENSE SLOTS / RED CHAIN */}
          <div className="scratch-board">
            {/* STATIC 7-STEP KILL CHAIN TRACKER (DETAILS LIVE IN RIGHT TAB "FASI KILLCHAIN") */}
            <div className={`kc-tracker-wrap ${viewerSide === 'Red' ? 'kc-wrap-red' : 'kc-wrap-blue'}`} data-tour="killchain">
              <div className="kc-tracker-bar kc-tracker-static">
                <span className="kc-tracker-title">
                  KILL CHAIN · {viewerSide === 'Red' ? 'SEI QUI' : 'ATTACCO QUI'}
                </span>
                <div className="kc-tracker-pips">
                  {kcGuida.fasi.map((f) => (
                    <span
                      key={f.n}
                      className={`kc-tracker-pip kc-pip-${f.stato}`}
                      title={`Fase ${f.n}: ${f.nome}`}
                    >
                      <span className="kc-pip-num">{f.stato === 'fatta' ? '✓' : f.n}</span>
                      <span className="kc-pip-name">{f.nome}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <PlagueClinicMap superficie={vista.superficie} highlightedAreas={hoveredTargets.areas} />

            {/* DEFENSE SLOTS (ALWAYS VISIBLE SO BOTH SIDES SEE THE FIELD) */}
            <div className={`board-half board-half-blue ${vista.blue.slot.filter(Boolean).length === 0 ? 'board-half-empty' : ''}`}>
              <div className="scratch-half-head">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-pixel)', fontSize: '0.72rem', color: '#c2dcf2' }}>
                  <IconShield size={14} />
                  DIFESE SCHIERATE ({vista.blue.slot.filter(Boolean).length}/5)
                </span>
                {viewerSide === 'Blue' ? (
                  <span className="badge badge-blue">MANO {vista.blue.manoCount} · MAZZO {vista.blue.mazzoCount}</span>
                ) : (
                  <span className="badge badge-blue"><IconLock size={10} /> RISORSE NASCOSTE</span>
                )}
              </div>

              <div className={`slots-row ${vista.blue.slot.filter(Boolean).length === 0 ? 'slots-row-empty' : ''}`}>
                {[0, 1, 2, 3, 4].map((slotIdx) => {
                  const sl = vista.blue.slot[slotIdx];
                  if (!sl) {
                    return (
                      <div key={slotIdx} className="slot-empty">
                        <span>DIFESA {slotIdx + 1}</span>
                      </div>
                    );
                  }
                  if (!sl.id) {
                    return <CardBackView key={sl.uid} side="Blue" label="COPERTA" />;
                  }
                  const slotCard = sl.id ? BLUE_CARDS[sl.id] : null;
                  const slotMatch = Boolean(hoveredTargets.category && slotCard?.categoria === hoveredTargets.category);
                  return (
                    <div
                      key={sl.uid}
                      className={slotMatch ? 'slot-cross-highlight' : undefined}
                      style={{ display: 'flex', flexDirection: 'column', gap: 2 }}
                    >
                      <CardView
                        side="Blue"
                        cardId={sl.id}
                        size="compact"
                        playable
                        onInspect={(id) => handleInspect('Blue', id)}
                        onClick={() => handleInspect('Blue', sl.id!, true)}
                      />
                      <div className="scratch-slot-tag">
                        {sl.rivelata ? 'Scoperta' : 'Coperta'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* RED CHAIN STRIP (ONLY WHEN PLAYING RED) */}
            {viewerSide === 'Red' && (
              <div className={`board-half board-half-red ${vista.red.catena.length === 0 ? 'board-half-empty' : ''}`}>
                <div className="scratch-half-head">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-pixel)', fontSize: '0.72rem', color: '#f4c6c2' }}>
                    <IconSkull size={14} />
                    CATENA ATTACCO ({vista.red.catena.length})
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {vista.red.catena.length === 0 ? (
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Vuota — inizia dalla Ricognizione</span>
                    ) : (
                      vista.red.catena.map((cid, idx) => (
                        <span
                          key={`${cid}-${idx}`}
                          className="chain-history-pill"
                          title={`Già eseguita: ${RED_CARDS[cid]?.name ?? cid}`}
                        >
                          <span className="chain-history-check" aria-hidden="true">✓</span>
                          <span>{RED_CARDS[cid]?.name ?? cid}</span>
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* OPTIONAL THREAT INTEL FOR BLUE */}
            {viewerSide === 'Blue' && vista.blue.vedeOpzioniRed && vista.red.disponibili && vista.red.disponibili.length > 0 && (
              <div className="pixel-box-blue" style={{ padding: '6px 10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-pixel)', color: '#c2dcf2', fontSize: '0.72rem', marginBottom: 6 }}>
                  <IconEye size={13} /> THREAT INTELLIGENCE: ATTACCHI PRONTI DEL RED
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {vista.red.disponibili.map((cid) => (
                    <CardView key={cid} side="Red" cardId={cid} size="compact" onInspect={(id) => handleInspect('Red', id)} onClick={() => handleInspect('Red', cid, true)} />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* BOTTOM ACTION DOCK: CLEAN CARDS + 1-LINE INSPECT STRIP */}
          <div
            ref={dockRef}
            className={`scratch-dock ${viewerSide === 'Blue' ? 'dock-blue' : 'dock-red'}`}
            data-tour="hand"
            onMouseLeave={() => setHoveredCard(null)}
          >
            {hoveredRec && recExplanation && (
              <div className="rec-hover-popover" style={{ left: popoverLeft }} role="tooltip">
                <div className="rec-hover-title">
                  <span className="stamp-tag stamp-tag-green">PERCHÉ È CONSIGLIATA</span>
                  <strong>{recExplanation.titolo}</strong>
                </div>
                <ul className="rec-hover-list">
                  {recExplanation.perche.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="scratch-dock-head">
              {viewerSide === 'Blue' ? (
                <strong style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.74rem', color: '#c2dcf2', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  MANO ({vista.blue.mano?.length ?? 0})
                  {showRec && isMyTurn && effectiveRec?.type === 'BLUE_GIOCA_CARTA' && (
                    <span className="rec-tab-dot rec-tab-dot-blue" title="C'è una carta consigliata in mano">!</span>
                  )}
                </strong>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`btn-pixel ${redDockTab === 'recon' ? 'btn-red' : ''}`}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    onClick={() => setRedDockTab('recon')}
                  >
                    <span>1 · Ricognizione</span>
                    {showRec && isMyTurn && effectiveRec?.type === 'RED_USA_K1' && (
                      <span className="rec-tab-dot rec-tab-dot-red" title="La mossa consigliata è in Ricognizione">!</span>
                    )}
                  </button>
                  <button
                    type="button"
                    className={`btn-pixel ${redDockTab === 'chain' ? 'btn-red' : ''}`}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    onClick={() => setRedDockTab('chain')}
                  >
                    <span>2–7 · Kill Chain ({Object.values(alberoRed).reduce((s, a) => s + a.length, 0)})</span>
                    {showRec && isMyTurn && effectiveRec?.type === 'RED_COMPRA' && (
                      <span className="rec-tab-dot rec-tab-dot-red" title="La mossa consigliata è nella Kill Chain">!</span>
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn-pixel"
                    onClick={() => setShowLockedRed((v) => !v)}
                  >
                    {showLockedRed ? 'Solo giocabili' : 'Mostra tutte'}
                  </button>
                </div>
              )}

            </div>

            {!terminalLoggedIn && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                  padding: '6px 10px',
                  borderRadius: 4,
                  background: 'rgba(120, 53, 15, 0.35)',
                  border: '1px solid #f59e0b',
                  color: '#fde68a',
                  fontSize: '0.73rem',
                }}
              >
                <span style={{ minWidth: 0, flex: '1 1 260px' }}>
                  🔒 <strong>Carte bloccate:</strong> inserisci prima la password <code>breach</code> nel terminale a destra ({viewerSide === 'Red' ? 'Kali' : 'SOC'}) per attivare il laboratorio.
                </span>
                <button
                  type="button"
                  className="btn-pixel"
                  style={{ padding: '3px 9px', fontSize: '0.68rem', flexShrink: 0, borderColor: '#fbbf24', color: '#fef3c7' }}
                  onClick={() => {
                    soundEngine.playClick();
                    setTerminalLoggedIn(true);
                  }}
                >
                  CONFERMA LOGIN / SBLOCCA
                </button>
              </div>
            )}

            {/* Barra "Lente Carta" sempre visibile: traduce in parole semplici la carta su cui passi il mouse */}
            {(() => {
              const recCardId =
                effectiveRec?.type === 'RED_USA_K1' || effectiveRec?.type === 'RED_COMPRA'
                  ? effectiveRec.cardId
                  : effectiveRec?.type === 'BLUE_GIOCA_CARTA'
                    ? vista.blue.mano?.[effectiveRec.handIndex] ?? null
                    : null;
              const lensCard =
                inspectedCard && inspectedCard.side === viewerSide
                  ? inspectedCard
                  : recCardId
                    ? { side: viewerSide, id: recCardId }
                    : null;
              const lensName = lensCard
                ? lensCard.side === 'Red'
                  ? RED_CARDS[lensCard.id]?.name ?? lensCard.id
                  : BLUE_CARDS[lensCard.id]?.name ?? lensCard.id
                : null;
              const lensHelp = lensCard ? spiegaCartaSemplice(lensCard.side, lensCard.id) : null;
              return (
                <div className={`card-lens-bar ${viewerSide === 'Red' ? 'card-lens-red' : 'card-lens-blue'}`}>
                  {lensCard && lensHelp && lensName ? (
                    <>
                      <div className="card-lens-main">
                        <div className="card-lens-top">
                          <span className="card-lens-badge">{lensCard.id}</span>
                          <strong className="card-lens-name">{lensName}</strong>
                          <span className="card-lens-short">— {lensHelp.breve}</span>
                        </div>
                        <div className="card-lens-detail">
                          <strong>In partita:</strong> {lensHelp.inPartita}
                          {lensHelp.reale ? (
                            <>
                              {' '}
                              <span className="card-lens-real">· Nel mondo reale: {lensHelp.reale}</span>
                            </>
                          ) : null}
                        </div>
                      </div>
                      <div className="card-lens-actions">
                        <button
                          type="button"
                          className="card-lens-btn"
                          onClick={() => {
                            setInspectedCard(lensCard);
                            setRightTab('card');
                            setMobilePane('tools');
                          }}
                          title="Apri la scheda completa della carta a destra"
                        >
                          DETTAGLI
                        </button>
                        <button
                          type="button"
                          className="card-lens-btn card-lens-qwen"
                          onClick={() =>
                            openQwenChat(
                              `Spiegami in parole semplicissime, come se non fossi un esperto di cybersecurity, cos'è la carta ${lensCard.id} "${lensName}", cosa succede nella vita reale e quando mi conviene usarla in BREACH.`
                            )
                          }
                          title="Fatti spiegare questa carta in parole semplici da Qwen"
                        >
                          SPIEGA CON QWEN
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="card-lens-empty">
                      Passa il mouse su una carta qui sotto per leggere <strong>in parole semplici</strong> cosa significa e cosa fa in partita.
                    </div>
                  )}
                </div>
              );
            })()}

            {viewerSide === 'Blue' ? (() => {
              const blueItems = (vista.blue.mano ?? []).map((cid, idx) => {
                const b = BLUE_CARDS[cid];
                const canPlay = isMyTurn && vista.fase === 'TURNO_BLUE' && legal.some((a) => a.type === 'BLUE_GIOCA_CARTA' && a.handIndex === idx);
                const isRec = Boolean(showRec && effectiveRec?.type === 'BLUE_GIOCA_CARTA' && effectiveRec.handIndex === idx);
                const motivo =
                  b.ruolo === 'risposta'
                    ? 'Solo su attacco'
                    : !isMyTurn
                      ? 'Attendi'
                      : b.cost > vista.blue.budget
                        ? 'Budget'
                        : vista.blue.slot.some((s) => s.id === cid)
                          ? 'In campo'
                          : 'Non serve';
                return {
                  key: `${cid}-${idx}`,
                  isRec,
                  canPlay,
                  node: (
                    <CardView
                      key={`${cid}-${idx}`}
                      side="Blue"
                      cardId={cid}
                      size="compact"
                      playable={canPlay}
                      recommended={isRec}
                      disabledReason={!canPlay ? motivo : undefined}
                      onClick={() => handleBlueCardClick(idx, cid)}
                      onInspect={(id) => handleInspect('Blue', id)}
                    />
                  ),
                };
              });
              const recItems = blueItems.filter((x) => x.isRec);
              const otherItems = blueItems.filter((x) => !x.isRec).sort((a, b) => Number(b.canPlay) - Number(a.canPlay));
              const shuffleKey = `blue-${vista.round}-${(vista.blue.mano ?? []).join(',')}-ai${llmRecNonce}`;
              return (
                <div key={shuffleKey} className="scratch-cards-row">
                  {recItems.length > 0 && (
                    <>
                      <div className="dock-section">
                        <span className={`dock-bookmark dock-bookmark-blue${recFromAi ? ' dock-bookmark-ai' : ''}`}>{recFromAi ? 'CONSIGLIATA DA AI COACH' : 'CONSIGLIATA'}</span>
                        <div
                          className="dock-section-cards"
                          onMouseEnter={(e) => {
                            positionPopoverAbove(e.currentTarget);
                            setHoveredRec(true);
                          }}
                          onMouseLeave={() => setHoveredRec(false)}
                          onClickCapture={() => setHoveredRec(false)}
                        >
                          {recItems.map((x, idx) => (
                            <div key={x.key} className="shuffle-card-slot" style={{ '--card-idx': idx } as React.CSSProperties}>
                              {x.node}
                            </div>
                          ))}
                        </div>
                      </div>
                      {otherItems.length > 0 && <div className="dock-divider" aria-hidden="true" />}
                    </>
                  )}
                  {otherItems.length > 0 && (
                    <div className="dock-section">
                      {recItems.length > 0 && (
                        <span className="dock-bookmark dock-bookmark-other">
                          {otherItems.some((x) => x.canPlay) ? 'ALTRE GIOCABILI' : 'ALTRE CARTE'}
                        </span>
                      )}
                      <div className="dock-section-cards">
                        {otherItems.map((x, idx) => (
                          <div key={x.key} className="shuffle-card-slot" style={{ '--card-idx': recItems.length + idx } as React.CSSProperties}>
                            {x.node}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })() : redDockTab === 'recon' ? (
              isMyTurn && vista.fase === 'TURNO_RED' ? (() => {
                if (visibleK1List.length === 0) {
                  return (
                    <div className="scratch-cards-row" data-tour="recon">
                      <div className="kc-tree-empty" style={{ width: '100%' }}>
                        {vista.red.faseGiocataQuestoRound !== null && vista.red.faseGiocataQuestoRound !== 1
                          ? `Hai già giocato la fase K${vista.red.faseGiocataQuestoRound} in questo turno (massimo 1 fase della Kill Chain per round). Termina il turno o resta sulla fase K${vista.red.faseGiocataQuestoRound}.`
                          : 'Nessuna ricognizione disponibile ora. Passa al tab "2–7 · Kill Chain" o termina il turno.'}
                      </div>
                    </div>
                  );
                }
                const k1Items = visibleK1List.map((c) => {
                  const canUse = playableK1Ids.has(c.id);
                  const isRec = Boolean(showRec && effectiveRec?.type === 'RED_USA_K1' && effectiveRec.cardId === c.id);
                  const pathGroup = isRec || path1CardIds.has(c.id) ? 1 : path2CardIds.has(c.id) ? 2 : 3;
                  return {
                    id: c.id,
                    isRec,
                    pathGroup,
                    canPlay: canUse,
                    node: (
                      <CardView
                        key={c.id}
                        side="Red"
                        cardId={c.id}
                        size="compact"
                        playable={canUse}
                        recommended={isRec}
                        disabledReason={
                          !canUse
                            ? vista.red.faseGiocataQuestoRound !== null && vista.red.faseGiocataQuestoRound !== 1
                              ? '1 fase/turno'
                              : vista.red.strumentiUsatiQuestoRound.includes(c.id)
                                ? 'Già usato'
                                : c.cost > vista.red.risorse
                                  ? 'Risorse'
                                  : 'Serve falla'
                            : undefined
                        }
                        onClick={() => handleK1Click(c.id)}
                        onInspect={(id) => handleInspect('Red', id)}
                      />
                    ),
                  };
                });
                const p1Items = k1Items.filter((x) => x.pathGroup === 1).sort((a, b) => Number(b.isRec) - Number(a.isRec) || Number(b.canPlay) - Number(a.canPlay));
                const p2Items = k1Items.filter((x) => x.pathGroup === 2).sort((a, b) => Number(b.canPlay) - Number(a.canPlay));
                const otherItems = k1Items.filter((x) => x.pathGroup === 3).sort((a, b) => Number(b.canPlay) - Number(a.canPlay));
                const shuffleKey = `k1-${vista.round}-${vista.red.risorse}-${vista.red.strumentiUsatiQuestoRound.join(',')}-${showLockedRed}-ai${llmRecNonce}`;
                return (
                  <div key={shuffleKey} className="scratch-cards-row" data-tour="recon">
                    {p1Items.length > 0 && (
                      <>
                        <div className="dock-section">
                          <span className="dock-bookmark dock-bookmark-red">PERCORSO 1</span>
                          <div className="dock-section-cards">
                            {p1Items.map((x, idx) => (
                              <div
                                key={x.id}
                                className="shuffle-card-slot path-slot-p1"
                                style={{ '--card-idx': idx } as React.CSSProperties}
                                onMouseEnter={x.isRec ? (e) => { positionPopoverAbove(e.currentTarget); setHoveredRec(true); } : undefined}
                                onMouseLeave={x.isRec ? () => setHoveredRec(false) : undefined}
                                onClickCapture={x.isRec ? () => setHoveredRec(false) : undefined}
                              >
                                {x.node}
                              </div>
                            ))}
                          </div>
                        </div>
                        {(p2Items.length > 0 || otherItems.length > 0) && <div className="dock-divider" aria-hidden="true" />}
                      </>
                    )}
                    {p2Items.length > 0 && (
                      <>
                        <div className="dock-section">
                          <span className="dock-bookmark dock-bookmark-orange">PERCORSO 2</span>
                          <div className="dock-section-cards">
                            {p2Items.map((x, idx) => (
                              <div key={x.id} className="shuffle-card-slot path-slot-p2" style={{ '--card-idx': p1Items.length + idx } as React.CSSProperties}>
                                {x.node}
                              </div>
                            ))}
                          </div>
                        </div>
                        {otherItems.length > 0 && <div className="dock-divider" aria-hidden="true" />}
                      </>
                    )}
                    {otherItems.length > 0 && (
                      <div className="dock-section">
                        {(p1Items.length > 0 || p2Items.length > 0) && (
                          <span className="dock-bookmark dock-bookmark-other">ALTRE CARTE</span>
                        )}
                        <div className="dock-section-cards">
                          {otherItems.map((x, idx) => (
                            <div key={x.id} className="shuffle-card-slot" style={{ '--card-idx': p1Items.length + p2Items.length + idx } as React.CSSProperties}>
                              {x.node}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })() : (
                <div className="kc-tree-empty" data-tour="recon">La ricognizione è attiva durante il turno d&apos;attacco.</div>
              )
            ) : unlockedChainIds.length === 0 ? (
              <div className="kc-tree-empty">
                {Object.keys(alberoRed).length === 0
                  ? 'Nessuna carta sbloccata: usa prima la Ricognizione.'
                  : vista.red.faseGiocataQuestoRound !== null
                    ? `Hai già giocato la fase K${vista.red.faseGiocataQuestoRound} in questo turno (massimo 1 fase della Kill Chain per round). Termina il turno per avanzare alla fase successiva (o premi "Mostra tutte").`
                    : 'Nessuna carta acquistabile con le risorse attuali (premi "Mostra tutte" per vederle).'}
              </div>
            ) : (() => {
              const chainItems = unlockedChainIds.map((cid) => {
                const ok = isMyTurn && acquistabili.has(cid);
                const isRec = Boolean(showRec && effectiveRec?.type === 'RED_COMPRA' && effectiveRec.cardId === cid);
                const pathGroup = isRec || path1CardIds.has(cid) ? 1 : path2CardIds.has(cid) ? 2 : 3;
                return {
                  id: cid,
                  isRec,
                  pathGroup,
                  canPlay: ok,
                  node: (
                    <div key={cid} title={!ok ? motivoBloccoRed(vista, cid) ?? undefined : undefined}>
                      <CardView
                        side="Red"
                        cardId={cid}
                        size="compact"
                        playable={ok}
                        recommended={isRec}
                        disabledReason={!ok ? (isMyTurn ? bloccoBreve(vista, cid) : 'Attendi') : undefined}
                        onClick={() => handleRedBuy(cid)}
                        onInspect={(id) => handleInspect('Red', id)}
                      />
                    </div>
                  ),
                };
              });
              const p1Items = chainItems.filter((x) => x.pathGroup === 1).sort((a, b) => Number(b.isRec) - Number(a.isRec) || Number(b.canPlay) - Number(a.canPlay));
              const p2Items = chainItems.filter((x) => x.pathGroup === 2).sort((a, b) => Number(b.canPlay) - Number(a.canPlay));
              const otherItems = chainItems.filter((x) => x.pathGroup === 3).sort((a, b) => Number(b.canPlay) - Number(a.canPlay));
              const shuffleKey = `chain-${vista.round}-${vista.red.risorse}-${vista.red.catena.length}-${unlockedChainIds.join(',')}-${showLockedRed}-ai${llmRecNonce}`;
              return (
                <div key={shuffleKey} className="scratch-cards-row">
                  {p1Items.length > 0 && (
                    <>
                      <div className="dock-section">
                        <span className="dock-bookmark dock-bookmark-red">PERCORSO 1</span>
                        <div className="dock-section-cards">
                          {p1Items.map((x, idx) => (
                            <div
                              key={x.id}
                              className="shuffle-card-slot path-slot-p1"
                              style={{ '--card-idx': idx } as React.CSSProperties}
                              onMouseEnter={x.isRec ? (e) => { positionPopoverAbove(e.currentTarget); setHoveredRec(true); } : undefined}
                              onMouseLeave={x.isRec ? () => setHoveredRec(false) : undefined}
                              onClickCapture={x.isRec ? () => setHoveredRec(false) : undefined}
                            >
                              {x.node}
                            </div>
                          ))}
                        </div>
                      </div>
                      {(p2Items.length > 0 || otherItems.length > 0) && <div className="dock-divider" aria-hidden="true" />}
                    </>
                  )}
                  {p2Items.length > 0 && (
                    <>
                      <div className="dock-section">
                        <span className="dock-bookmark dock-bookmark-orange">PERCORSO 2</span>
                        <div className="dock-section-cards">
                          {p2Items.map((x, idx) => (
                            <div key={x.id} className="shuffle-card-slot path-slot-p2" style={{ '--card-idx': p1Items.length + idx } as React.CSSProperties}>
                              {x.node}
                            </div>
                          ))}
                        </div>
                      </div>
                      {otherItems.length > 0 && <div className="dock-divider" aria-hidden="true" />}
                    </>
                  )}
                  {otherItems.length > 0 && (
                    <div className="dock-section">
                      {(p1Items.length > 0 || p2Items.length > 0) && (
                        <span className="dock-bookmark dock-bookmark-other">ALTRE CARTE</span>
                      )}
                      <div className="dock-section-cards">
                        {otherItems.map((x, idx) => (
                          <div key={x.id} className="shuffle-card-slot" style={{ '--card-idx': p1Items.length + p2Items.length + idx } as React.CSSProperties}>
                            {x.node}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </section>

        {/* DRAGGABLE RESIZE HANDLE FOR RIGHT TERMINAL COLUMN */}
        <div
          className={`scratch-resizer ${draggingRight ? 'active' : ''}`}
          role="separator"
          aria-orientation="vertical"
          title="Trascina per allargare o stringere il terminale"
          onMouseDown={(e) => {
            e.preventDefault();
            setDraggingRight(true);
          }}
        />

        {/* RIGHT COLUMN: REAL KALI/SOC TERMINAL + COMPACT TAB SWITCHER */}
        <aside className="scratch-right-col">
          <div className="booth-tabs-wrap">
            {/* Livello 1 (4 colonne): Strumenti Operativi */}
            <div className="booth-tabs-2row">
              <button
                type="button"
                className={`booth-tab-btn ${rightTab === 'kali' ? 'active' : ''}`}
                onClick={() => setRightTab('kali')}
              >
                KALI
              </button>
              <button
                type="button"
                className={`booth-tab-btn ${rightTab === 'card' ? 'active' : ''}`}
                onClick={() => setRightTab('card')}
              >
                DETTAGLI CARTA
              </button>
              <button
                type="button"
                className={`booth-tab-btn ${rightTab === 'ai' ? 'active' : ''}`}
                onClick={() => setRightTab('ai')}
                title="Stratega AI locale (LLM Ollama), Percorsi Kill Chain e Chat libera con Qwen"
              >
                IA · CHAT QWEN
              </button>
              <button
                type="button"
                className={`booth-tab-btn ${rightTab === 'hexstrike' ? 'active' : ''}`}
                onClick={() => setRightTab('hexstrike')}
                title="HexStrike AI · Sonde reali e superficie offensiva"
              >
                HEXSTRIKE
              </button>
            </div>

            {/* Livello 2 (4 colonne): Analisi & Log */}
            <div className="booth-tabs-2row">
              <button
                type="button"
                className={`booth-tab-btn booth-tab-util ${rightTab === 'log' ? 'active' : ''}`}
                onClick={() => setRightTab('log')}
              >
                CRONOLOGIA MOSSE
              </button>
              <button
                type="button"
                className={`booth-tab-btn booth-tab-util ${rightTab === 'mitre' ? 'active' : ''}`}
                onClick={() => setRightTab('mitre')}
                title="Le tecniche MITRE ATT&CK dietro alle carte"
              >
                MITRE ATT&amp;CK
              </button>
              <button
                type="button"
                className={`booth-tab-btn booth-tab-util ${rightTab === 'patients' ? 'active' : ''}`}
                onClick={() => setRightTab('patients')}
              >
                PAZIENTI ({livePatients}/8)
              </button>
              <button
                type="button"
                className={`booth-tab-btn booth-tab-util ${rightTab === 'kc' ? 'active' : ''}`}
                onClick={() => setRightTab('kc')}
              >
                FASI KILLCHAIN
              </button>
            </div>
          </div>

          <div className="scratch-right-body">
            {/* Il terminale reale resta SEMPRE montato con visibility (mai display:none) così non si riavvia al cambio scheda */}
            <div
              style={
                rightTab === 'kali'
                  ? { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }
                  : { position: 'absolute', inset: 0, visibility: 'hidden', opacity: 0, pointerEvents: 'none', zIndex: -1, overflow: 'hidden' }
              }
            >
              <CyberTerminal
                entries={terminalEntries}
                viewerSide={viewerSide}
                activeActor={activeActor}
                playMode={playMode}
                isWide={isWideTerminal}
                onToggleWide={toggleWideTerminal}
                isTabActive={rightTab === 'kali'}
                terminalLoggedIn={terminalLoggedIn}
                onLoginDetected={() => setTerminalLoggedIn(true)}
                onHexStrikeProbeEvent={onHexStrikeProbeEvent}
                onOpenQwenChat={openQwenChat}
                labChallengesCompleted={vista.labChallengesCompleted}
                onLabChallengeVerified={(challengeId, detail) => {
                  soundEngine.playDeploy();
                  onDispatch({ type: 'LAB_CHALLENGE_VERIFIED', side: viewerSide, challengeId, detail });
                }}
              />
            </div>

            <div style={{ display: rightTab === 'ai' || rightTab === 'hexstrike' ? 'block' : 'none' }}>
              <AiAdvisorPanel
                vista={vista}
                legal={legal}
                viewerSide={viewerSide}
                playMode={playMode}
                activeSection={rightTab === 'hexstrike' ? 'hexstrike' : 'ask'}
                chatRequest={chatRequest}
                recommendedAction={effectiveRec}
                onLlmRecommendation={handleLlmRecommendation}
                highlightedAction={llmRecAction}
                onAiCoachEvent={onAiCoachEvent}
                onHexStrikeProbeEvent={onHexStrikeProbeEvent}
                onHexStrikeToolsChange={setHexStrikeTools}
                onApplyAction={(act) => {
                  soundEngine.playClick();
                  onDispatch(act);
                }}
              />
            </div>

            {rightTab === 'patients' && (
              <div className="pixel-box" style={{ padding: 9, display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 2 }}>
                  PAZIENTI CLINICA ({livePatients}/8 ATTIVI)
                </div>
                {vista.pazienti.map((p) => (
                  <div
                    key={p.id}
                    title={`${p.traits} — ${p.reaction}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '6px 8px',
                      borderRadius: 6,
                      background: p.uscito ? 'var(--accent-red-bg)' : p.violato ? 'var(--accent-amber-bg)' : 'var(--bg-base)',
                      color: 'var(--text-main)',
                      border: `1px solid ${p.uscito ? '#6b2b30' : p.violato ? '#634c22' : 'var(--border-subtle)'}`,
                      fontSize: '0.78rem',
                      opacity: p.uscito ? 0.78 : 1,
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>
                      {p.shortName}{' '}
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--accent-blue-soft)' }}>
                        ({p.value} pt)
                      </span>
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      {p.violato && <span className="stamp-tag stamp-tag-red">VIOLATO</span>}
                      {p.uscito ? (
                        <span className="stamp-tag stamp-tag-red">USCITO</span>
                      ) : (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontFamily: 'var(--font-mono)', fontSize: '0.76rem', fontWeight: 700, color: p.trust <= 1 ? 'var(--accent-red-soft)' : 'var(--accent-emerald-soft)' }}>
                          <IconHeart size={12} /> {p.trust}
                        </span>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {rightTab === 'log' && (
              <div className="pixel-box" style={{ padding: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {lastEntry && (
                  <div className="last-event">
                    <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.72rem', color: 'var(--stamp-red)', marginBottom: 3 }}>
                      ULTIMO AVVENIMENTO · {lastEntry.actor.toUpperCase()}
                    </div>
                    <div style={{ fontWeight: 700, color: 'var(--ink-black)' }}>{lastEntry.title}</div>
                    <div style={{ color: 'var(--ink-sepia)', marginTop: 2 }}>{lastEntry.detail}</div>
                  </div>
                )}
                <EventLog vista={vista} />
              </div>
            )}

            {rightTab === 'mitre' && <MitrePanel vista={vista} />}

            {rightTab === 'kc' && (
              <>
                <ProfiloClinica vista={vista} />
                <KillChainGuide vista={vista} legal={legal} viewerSide={viewerSide} />
              </>
            )}

            {rightTab === 'card' && (
              <div className="booth-window">
                <div className="booth-window-header">
                  <span>DETTAGLI CARTA</span>
                  <span>{inspectedCard ? (inspectedCard.side === 'Red' ? 'ATTACCO' : 'DIFESA') : '—'}</span>
                </div>
                {inspectedCard ? (
                  <>
                    <CardView side={inspectedCard.side} cardId={inspectedCard.id} size="large" playable />
                    {(() => {
                      const help = spiegaCartaSemplice(inspectedCard.side, inspectedCard.id);
                      const cName =
                        inspectedCard.side === 'Red'
                          ? RED_CARDS[inspectedCard.id]?.name ?? inspectedCard.id
                          : BLUE_CARDS[inspectedCard.id]?.name ?? inspectedCard.id;
                      return (
                        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <div className="real-box" style={{ borderLeft: '3px solid #38bdf8' }}>
                            <div style={{ fontWeight: 800, fontSize: '0.7rem', color: '#7dd3fc', marginBottom: 3 }}>
                              IN PAROLE SEMPLICI
                            </div>
                            <div style={{ fontWeight: 700, marginBottom: 4 }}>{help.breve}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                              <strong>Come funziona in partita:</strong> {help.inPartita}
                            </div>
                          </div>

                          <button
                            type="button"
                            className="btn-pixel"
                            style={{
                              justifyContent: 'center',
                              padding: '6px 10px',
                              fontSize: '0.72rem',
                              borderColor: '#7c3aed',
                              color: '#c4b5fd',
                            }}
                            onClick={() =>
                              openQwenChat(
                                `Spiegami in parole semplicissime, come se non fossi un esperto di cybersecurity, cos'è la carta ${inspectedCard.id} "${cName}", un esempio reale concreto e quando conviene usarla.`
                              )
                            }
                          >
                            FATTELA SPIEGARE DA QWEN
                          </button>

                          {realeCarta(inspectedCard.side, inspectedCard.id) && (
                            <div>
                              <button
                                type="button"
                                className="pp-accordion-btn"
                                style={{ padding: '6px 8px', fontSize: '0.72rem' }}
                                onClick={() => setShowRealWorld((v) => !v)}
                              >
                                <span>NEL MONDO REALE</span>
                                <span>{showRealWorld ? '▲' : '▼'}</span>
                              </button>
                              {showRealWorld && (
                                <div className="real-box" style={{ marginTop: 4 }}>
                                  {inspectedCard.side === 'Red' && RED_CARDS[inspectedCard.id] && (
                                    <div style={{ marginBottom: 4 }}>
                                      <span className="coach-label">FASE {RED_CARDS[inspectedCard.id].phase}</span>{' '}
                                      {KILL_CHAIN[RED_CARDS[inspectedCard.id].phase].nome}
                                    </div>
                                  )}
                                  {realeCarta(inspectedCard.side, inspectedCard.id)}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </>
                ) : (
                  <div style={{ padding: 16, textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                    Passa su una carta per vederne i dettagli completi.
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </main>

      {/* PAUSE MENU OVERLAY */}
      {showPauseMenu && (
        <div
          className="pause-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Menu di pausa"
          onClick={() => setShowPauseMenu(false)}
        >
          <div className="pause-card" onClick={(e) => e.stopPropagation()}>
            <div className="pause-head">
              <strong className="plague-brand-badge">PAUSA</strong>
              <span className="badge badge-blue">ROUND {vista.round}/10</span>
              <span className={`badge ${viewerSide === 'Blue' ? 'badge-blue' : 'badge-red'}`}>
                {viewerSide === 'Blue' ? 'DIFESA' : 'ATTACCO'}
              </span>
            </div>

            <div className="pause-info-grid">
              <div className="pause-info-item">
                <div className="pause-info-top">
                  <span>FATTURATO CLINICA</span>
                  <strong>{vista.fatturato}/25</strong>
                </div>
                <div className="slim-meter-track" style={{ width: '100%' }}>
                  <div className={`slim-meter-fill ${vista.fatturato <= 6 ? 'fill-crit' : 'fill-blue'}`} style={{ width: `${fattPct}%` }} />
                </div>
              </div>
              <div className="pause-info-item">
                <div className="pause-info-top">
                  <span>PUNTI ATTACCO</span>
                  <strong>{vista.puntiCartelle}/{agentCfg.winPts}</strong>
                </div>
                <div className="slim-meter-track" style={{ width: '100%' }}>
                  <div className="slim-meter-fill fill-red" style={{ width: `${atkPct}%` }} />
                </div>
              </div>
              <div className="pause-info-item">
                <div className="pause-info-top">
                  <span>PAZIENTI ATTIVI</span>
                  <strong>{livePatients}/8</strong>
                </div>
                <div className="slim-meter-track" style={{ width: '100%' }}>
                  <div className="slim-meter-fill fill-blue" style={{ width: `${Math.round((livePatients / 8) * 100)}%` }} />
                </div>
              </div>
              <div className="pause-info-item">
                <div className="pause-info-top">
                  <span>MINACCIA</span>
                  <strong className="pause-threat-val">{vista.threatAgent.toUpperCase()}</strong>
                </div>
              </div>
            </div>

            <div className="pause-actions">
              <button
                type="button"
                className="btn-pixel btn-pause-resume"
                onClick={() => {
                  soundEngine.playClick();
                  setShowPauseMenu(false);
                }}
              >
                RIPRENDI PARTITA
              </button>

              <div className="pause-guides-row">
                <button
                  type="button"
                  className="btn-pixel btn-pause-red"
                  onClick={() => {
                    soundEngine.playClick();
                    setShowPauseMenu(false);
                    onOpenManual('Red');
                  }}
                >
                  <IconRadar size={14} /> GUIDA ATTACCO
                </button>
                <button
                  type="button"
                  className="btn-pixel btn-pause-blue"
                  onClick={() => {
                    soundEngine.playClick();
                    setShowPauseMenu(false);
                    onOpenManual('Blue', vista.attaccoInCorso?.tracce);
                  }}
                >
                  <IconBook size={14} /> GUIDA DIFESA
                </button>
              </div>

              <div className="pause-guides-row">
                <button
                  type="button"
                  className="btn-pixel"
                  onClick={() => {
                    soundEngine.playClick();
                    setShowPauseMenu(false);
                    onOpenTour();
                  }}
                >
                  TUTORIAL
                </button>
                <button
                  type="button"
                  className="btn-pixel"
                  onClick={() => {
                    soundEngine.playClick();
                    setShowPauseMenu(false);
                    onOpenAudio();
                  }}
                >
                  <IconVolume size={14} /> AUDIO
                </button>
              </div>

              <button
                type="button"
                className="btn-pixel btn-pause-credits"
                onClick={() => {
                  soundEngine.playClick();
                  setShowPauseMenu(false);
                  setShowCredits(true);
                }}
              >
                CREDITI
              </button>

              <button
                type="button"
                className="btn-pixel btn-pause-quit"
                onClick={() => {
                  soundEngine.playClick();
                  setShowPauseMenu(false);
                  onExitToMenu();
                }}
              >
                ABBANDONA PARTITA
              </button>
            </div>
          </div>
        </div>
      )}

      {showTurnRecap && vista.fase !== 'FINE_PARTITA' && vista.fase !== 'RISPOSTA_BLUE' && (
        <TurnRecapModal
          vista={vista}
          viewerSide={viewerSide}
          delta={turnRecapDelta}
          autoShow={autoTurnRecap}
          onToggleAutoShow={toggleAutoTurnRecap}
          onClose={() => {
            soundEngine.playClick();
            setShowTurnRecap(false);
          }}
        />
      )}

      {showCredits && <CreditsModal onClose={() => setShowCredits(false)} />}
    </div>
  );
};
