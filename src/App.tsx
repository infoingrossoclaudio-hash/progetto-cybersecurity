import React, { useEffect, useMemo, useRef, useState } from 'react';
import { scegliAzioneBlueNormale, scegliAzioneDifficile, scegliAzioneRedNormale } from './ai';
import { AudioVolumes, soundEngine } from './audio/soundEngine';
import {
  activePlayerForPhase,
  applica,
  azioniLegali,
  BLUE_CARDS,
  creaStato,
  RED_CARDS,
  vista,
} from './engine';
import { AREAS, GameAction, GameState, PlayerSide, TraceId } from './engine/types';
import { percorsoInBreve, pianificaPercorsi } from './engine/planner';
import { ActionModals } from './ui/components/ActionModals';
import { AudioModal } from './ui/components/AudioModal';
import { CtfArena, CtfId } from './ui/components/CtfArena';
import { EffectsLayer, ActiveFx } from './ui/components/EffectsLayer';
import { ExitModal } from './ui/components/ExitModal';
import { FirstGameTour, tourGiaVisto, TourSide, TourStepId } from './ui/components/FirstGameTour';
import { InstitutionalFooter } from './ui/components/InstitutionalFooter';
import { GameBoard } from './ui/components/GameBoard';
import { MainMenu, MatchStartConfig } from './ui/components/MainMenu';
import { PassDeviceOverlay } from './ui/components/PassDeviceOverlay';
import { TacticalManual } from './ui/components/TacticalManual';
import { TutorialMode } from './ui/components/TutorialMode';
import { VictoryOverlay } from './ui/components/VictoryOverlay';
import { HostLobby, InfoLobby, OspiteLobby } from './net/online';
import { OnlineGuestGame } from './ui/components/OnlineGuestGame';
import { OnlineLobby } from './ui/components/OnlineLobby';
import { generaReportPdf } from './ui/report';
import { buildTerminalEntries, TerminalEntry } from './ui/terminalCommands';
import {
  actionCardId,
  AiCoachQueryEvent,
  buildMatchTelemetry,
  createTelemetryAccumulator,
  downloadMatchTelemetryJson,
  HexStrikeProbeEvent,
} from './ui/telemetryExport';

const DEFAULT_LAB_BASE = 'https://breach-lab.taila808af.ts.net';

function getAiEndpoint(): string {
  let base = DEFAULT_LAB_BASE;
  try {
    const saved = localStorage.getItem('breach.lab.term');
    if (saved && saved !== 'http://localhost:7681') base = saved.trim().replace(/\/+$/, '');
  } catch {
    /* ignore */
  }
  return base.includes('localhost:7681') ? base.replace(':7681', ':7685') : `${base}/api/ai`;
}

type Screen = 'menu' | 'tutorial' | 'ctf' | 'game' | 'online' | 'online-ospite';

export const App: React.FC = () => {
  const [screen, setScreen] = useState<Screen>('menu');
  const [initialCtf, setInitialCtf] = useState<CtfId>('ctf1_recon');
  const [audio, setAudio] = useState<AudioVolumes>(() => soundEngine.getSettings());
  const [matchConfig, setMatchConfig] = useState<MatchStartConfig | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [actionsHistory, setActionsHistory] = useState<GameAction[]>([]);

  // Online: chi ospita la lobby tiene il motore e fa da server
  const hostRef = useRef<HostLobby | null>(null);
  const [ospiteOnline, setOspiteOnline] = useState<{ ospite: OspiteLobby; info: InfoLobby; lato: PlayerSide } | null>(null);
  const [avversarioUscito, setAvversarioUscito] = useState(false);

  // Hot-seat privacy curtain
  const [passCurtainSide, setPassCurtainSide] = useState<PlayerSide | null>(null);

  // Tutorial guidato: parte da solo alla prima partita per fazione, poi si riapre dal pulsante in alto
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStepId, setTourStepId] = useState<TourStepId | null>(null);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const prevHotseatActorRef = useRef<PlayerSide | null>(null);
  const prevWinnerRef = useRef<PlayerSide | null>(null);

  useEffect(() => {
    const winner = gameState?.vincitore ?? null;
    if (winner && prevWinnerRef.current !== winner && matchConfig) {
      if (matchConfig.playMode === 'vs_ai' || matchConfig.playMode === 'online') {
        if (winner === matchConfig.humanSide) soundEngine.playVictory();
        else soundEngine.playDefeat();
      } else {
        soundEngine.playVictory();
      }
    }
    prevWinnerRef.current = winner;
  }, [gameState?.vincitore, matchConfig]);

  // Modals & FX
  const [pendingTarget, setPendingTarget] = useState<
    { kind: 'blue_card'; handIndex: number; cardId: string } | { kind: 'k1'; cardId: string } | null
  >(null);
  const [manualOpen, setManualOpen] = useState<{ side: PlayerSide; traces?: TraceId[] } | null>(null);
  const [showInGameAudio, setShowInGameAudio] = useState(false);
  const [activeFx, setActiveFx] = useState<ActiveFx | null>(null);
  const [breachShake, setBreachShake] = useState(false);
  const [terminalEntries, setTerminalEntries] = useState<TerminalEntry[]>([]);
  const [aiOpponentThinking, setAiOpponentThinking] = useState(false);
  const telemetryRef = useRef(createTelemetryAccumulator());
  const fxIdRef = useRef(1);
  const termIdRef = useRef(1);
  const autoOpenedAttackRef = useRef<string | null>(null);

  const handleUpdateAudio = (partial: Partial<AudioVolumes>) => {
    setAudio(soundEngine.updateSettings(partial));
  };

  const triggerFx = (kind: ActiveFx['kind'], label: string) => {
    const id = fxIdRef.current++;
    setActiveFx({ id, kind, label });
    if (kind === 'breach') {
      setBreachShake(true);
      window.setTimeout(() => setBreachShake(false), 550);
    }
    window.setTimeout(() => {
      setActiveFx((cur) => (cur?.id === id ? null : cur));
    }, 1700);
  };

  const startMatch = (cfg: MatchStartConfig) => {
    setMatchConfig(cfg);
    setPendingTarget(null);
    setManualOpen(null);
    setTerminalEntries([]);
    setAiOpponentThinking(false);
    telemetryRef.current = createTelemetryAccumulator();
    autoOpenedAttackRef.current = null;
    const tourSide: TourSide = cfg.playMode === 'hotseat' ? 'both' : cfg.humanSide;
    setTourStepId(null);
    setTourOpen(!tourGiaVisto(tourSide));

    const initial = creaStato({
      seed: cfg.seed ?? Date.now(),
      threatAgent: cfg.threatAgent,
    });
    setGameState(initial);
    setActionsHistory([]);

    const firstActor = activePlayerForPhase(initial);
    prevHotseatActorRef.current = firstActor;
    if (cfg.playMode === 'hotseat' && firstActor) {
      setPassCurtainSide(firstActor);
    } else {
      setPassCurtainSide(null);
    }
    setScreen('game');
  };

  const dispatchAction = (action: GameAction) => {
    if (!gameState || !matchConfig) return;
    const prev = gameState;
    const next = applica(prev, action);

    // Telemetria sperimentale (tempi mossa + aderenza al consiglio dell'AI Coach)
    const acc = telemetryRef.current;
    acc.moveTimestampsMs.push(Date.now());
    const actingSide = activePlayerForPhase(prev);
    const playedCardId = actionCardId(action, prev);
    if (actingSide === matchConfig.humanSide && acc.pendingLlmCardId) {
      acc.aiCoachEvaluated += 1;
      if (playedCardId && playedCardId.toUpperCase() === acc.pendingLlmCardId.toUpperCase()) {
        acc.aiCoachFollowed += 1;
      }
      acc.pendingLlmCardId = null;
    }

    // Live Kali Terminal command + real output generation
    const newTermEntries = buildTerminalEntries(prev, action, next, () => termIdRef.current++);
    if (newTermEntries.length > 0) {
      setTerminalEntries((cur) => [...cur.slice(-80), ...newTermEntries]);
    }

    // Sound & visual FX feedback
    if (action.type === 'LAB_CHALLENGE_VERIFIED') {
      soundEngine.playVictory();
      triggerFx('deploy', 'SFIDA LAB REALE VERIFICATA · BONUS ATTIVO');
    } else if (action.type === 'BLUE_GIOCA_CARTA') {
      soundEngine.playDeploy();
      triggerFx('deploy', 'CONTROLLO DIFENSIVO ATTIVATO');
    } else if (next.fase === 'RISPOSTA_BLUE' && next.attaccoInCorso) {
      soundEngine.playEvent();
      triggerFx('attack', `ATTACCO IN ARRIVO: ${RED_CARDS[next.attaccoInCorso.cardId]?.name ?? ''}`);
    } else if (next.ultimoEsito && next.ultimoEsito !== prev.ultimoEsito) {
      if (next.ultimoEsito.riuscito) {
        soundEngine.playBreach();
        triggerFx('breach', `VIOLAZIONE: ${RED_CARDS[next.ultimoEsito.cardId]?.name ?? ''}`);
      } else {
        soundEngine.playBlocked();
        triggerFx('blocked', 'ATTACCO FERMATO DALLA DIFESA');
      }
    } else if (action.type === 'RED_COMPRA') {
      soundEngine.playDraw();
    }

    if (next.fase === 'FINE_PARTITA') {
      const humanWon =
        matchConfig.playMode === 'vs_ai' || matchConfig.playMode === 'online' ? next.vincitore === matchConfig.humanSide : true;
      if (humanWon) soundEngine.playVictory();
      else soundEngine.playDefeat();
    }

    setPendingTarget(null);
    setActionsHistory((h) => [...h, action]);
    setGameState(next);

    // Hot-seat device-passing curtain whenever acting player changes
    const nextActor = activePlayerForPhase(next);
    if (
      matchConfig.playMode === 'hotseat' &&
      nextActor &&
      nextActor !== prevHotseatActorRef.current
    ) {
      prevHotseatActorRef.current = nextActor;
      setPassCurtainSide(nextActor);
    } else if (nextActor) {
      prevHotseatActorRef.current = nextActor;
    }
  };

  // Online (host): le mosse dell'ospite passano dal motore solo se sono legali
  const dispatchRef = useRef(dispatchAction);
  dispatchRef.current = dispatchAction;
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const chiudiOnline = () => {
    hostRef.current?.chiudi();
    hostRef.current = null;
    ospiteOnline?.ospite.chiudi();
    setOspiteOnline(null);
    setAvversarioUscito(false);
  };

  const avviaComeHost = (host: HostLobby, nomeOspite: string) => {
    hostRef.current = host;
    setAvversarioUscito(false);
    host.impostaHandler({
      onMossa: (action) => {
        const st = gameStateRef.current;
        if (!st) return;
        const legali = azioniLegali(st, host.latoOspite);
        if (legali.some((a) => JSON.stringify(a) === JSON.stringify(action))) dispatchRef.current(action);
      },
      onOspiteUscito: () => setAvversarioUscito(true),
      // L'ospite appena entrato (o dopo un intoppo) chiede lo stato: glielo rimando
      onSync: () => inviaStatoOspite(),
    });
    startMatch({
      playMode: 'online',
      humanSide: host.info.hostLato,
      aiDifficulty: 'normal',
      simplifiedMode: host.info.consigli,
      threatAgent: host.info.threatAgent,
      nomi: { [host.info.hostLato]: host.info.hostNome, [host.latoOspite]: nomeOspite },
    });
  };

  // Online (host): dopo ogni mossa l'ospite riceve la SUA vista, le sue mosse possibili e il suo terminale
  const terminalRef = useRef(terminalEntries);
  terminalRef.current = terminalEntries;
  const actionsRef = useRef(actionsHistory);
  actionsRef.current = actionsHistory;
  const matchConfigRef = useRef(matchConfig);
  matchConfigRef.current = matchConfig;

  const inviaStatoOspite = () => {
    const host = hostRef.current;
    const gameState = gameStateRef.current;
    const matchConfig = matchConfigRef.current;
    const terminalEntries = terminalRef.current;
    const actionsHistory = actionsRef.current;
    if (!host || !gameState || matchConfig?.playMode !== 'online') return;
    const lato = host.latoOspite;
    const attivo = activePlayerForPhase(gameState);
    host.invia({
      t: 'stato',
      vista: vista(gameState, lato),
      legal: attivo === lato ? azioniLegali(gameState, lato) : [],
      attivo,
      terminale: terminalEntries.filter((e) => e.side === lato && (e.visibleTo === 'both' || e.visibleTo === lato)),
      fine:
        gameState.fase === 'FINE_PARTITA'
          ? { seed: gameState.seed, threatAgent: gameState.threatAgent, actions: actionsHistory, giocatori: matchConfig.nomi }
          : null,
    });
  };

  useEffect(() => {
    inviaStatoOspite();
  }, [gameState, terminalEntries, matchConfig, actionsHistory]); // eslint-disable-line react-hooks/exhaustive-deps

  // Urgency BGM speed-up when Fatturato <= 6 (<25%)
  useEffect(() => {
    if (screen === 'game' && gameState) {
      soundEngine.setUrgency(gameState.fatturato <= 6);
    } else {
      soundEngine.setUrgency(false);
    }
  }, [screen, gameState]);

  // AI turn automation in vs_ai mode (euristica istantanea oppure Qwen LLM + HexStrike)
  const activeActor = gameState ? activePlayerForPhase(gameState) : null;
  useEffect(() => {
    if (screen !== 'game' || !gameState || !matchConfig || matchConfig.playMode !== 'vs_ai') return;
    if (!activeActor || activeActor === matchConfig.humanSide || gameState.fase === 'FINE_PARTITA') return;
    // L'IA aspetta finché il giocatore legge il tutorial
    if (tourOpen) return;

    const aiVista = vista(gameState, activeActor);
    const aiLegal = azioniLegali(gameState, activeActor);
    if (aiLegal.length === 0) return;

    const heuristicPick = (): GameAction =>
      matchConfig.aiDifficulty === 'hard'
        ? scegliAzioneDifficile(aiVista, aiLegal, gameState.rngState)
        : activeActor === 'Red'
          ? scegliAzioneRedNormale(aiVista, aiLegal, gameState.rngState)
          : scegliAzioneBlueNormale(aiVista, aiLegal);

    const useLlmOpponent =
      matchConfig.aiOpponentMode === 'llm_hexstrike' &&
      aiLegal.filter((a) => a.type !== 'RED_TERMINA_TURNO' && a.type !== 'BLUE_TERMINA_TURNO').length > 1;

    if (!useLlmOpponent) {
      const timer = window.setTimeout(() => {
        dispatchAction(heuristicPick());
      }, 360);
      return () => window.clearTimeout(timer);
    }

    let cancelled = false;
    const ctrl = new AbortController();
    const timeoutId = window.setTimeout(() => ctrl.abort(), 20000);
    setAiOpponentThinking(true);

    const nonEnd = aiLegal.filter((a) => a.type !== 'RED_TERMINA_TURNO' && a.type !== 'BLUE_TERMINA_TURNO');
    const seen = new Set<string>();
    const cand: { action: GameAction; code: string; label: string }[] = [];
    for (const a of [heuristicPick(), ...nonEnd]) {
      const code = actionCardId(a, gameState);
      if (!code || seen.has(code)) continue;
      seen.add(code);
      const nome = activeActor === 'Red' ? RED_CARDS[code]?.name ?? code : BLUE_CARDS[code]?.name ?? code;
      cand.push({ action: a, code, label: `${code} (${nome})` });
      if (cand.length >= 4) break;
    }

    const percorsi = pianificaPercorsi(aiVista);
    const aree = AREAS.map((id) => {
      const a = aiVista.superficie[id];
      return `${id}: ${a.chiusa ? 'CHIUSA' : a.vulnId ? `SCOPERTA (${a.vulnId})` : 'coperta'}`;
    }).join(' | ');

    const t0 = Date.now();
    fetch(getAiEndpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        token: 'breach',
        action: 'choose_move',
        side: activeActor,
        state: {
          round: aiVista.round,
          fase: aiVista.fase,
          risorse: aiVista.red.risorse,
          budget: aiVista.blue.budget,
          fatturato: aiVista.fatturato,
          puntiCartelle: aiVista.puntiCartelle,
          catena: aiVista.red.catena.map((id) => `${id} ${RED_CARDS[id]?.name ?? ''}`),
          difeseAttive: aiVista.blue.slot.filter((s) => s.id).map((s) => `${s.id} ${BLUE_CARDS[s.id!]?.name ?? ''}`),
          aree,
          mosseLegali: cand.map((c) => c.label),
          percorsoA: percorsoInBreve(percorsi.principale),
        },
      }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j: { ok?: boolean; move?: string; elapsedSec?: number }) => {
        if (cancelled) return;
        const up = String(j?.move ?? '').toUpperCase();
        const hit = cand.find((c) => up.includes(c.code.toUpperCase()));
        const chosen = hit ? hit.action : heuristicPick();
        telemetryRef.current.llmOpponentTurns.push({
          side: activeActor,
          chosenCardId: actionCardId(chosen, gameState),
          elapsedSec: j?.elapsedSec ?? Math.round((Date.now() - t0) / 100) / 10,
          fallback: !hit,
        });
        dispatchRef.current(chosen);
      })
      .catch(() => {
        if (cancelled) return;
        const fb = heuristicPick();
        telemetryRef.current.llmOpponentTurns.push({
          side: activeActor,
          chosenCardId: actionCardId(fb, gameState),
          elapsedSec: Math.round((Date.now() - t0) / 100) / 10,
          fallback: true,
        });
        dispatchRef.current(fb);
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
        if (!cancelled) setAiOpponentThinking(false);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      ctrl.abort();
      setAiOpponentThinking(false);
    };
  }, [screen, gameState, matchConfig, activeActor, tourOpen]);

  const viewerSide: PlayerSide = useMemo(() => {
    if (!matchConfig) return 'Blue';
    if (matchConfig.playMode === 'vs_ai' || matchConfig.playMode === 'online') return matchConfig.humanSide;
    return activeActor ?? 'Blue';
  }, [matchConfig, activeActor]);

  const simplifiedMode = matchConfig?.simplifiedMode ?? true;

  const currentVista = useMemo(() => {
    if (!gameState) return null;
    return vista(gameState, viewerSide);
  }, [gameState, viewerSide]);

  const currentLegal = useMemo(() => {
    if (!gameState || !activeActor || activeActor !== viewerSide) return [];
    return azioniLegali(gameState, viewerSide);
  }, [gameState, activeActor, viewerSide]);

  const recommendedAction = useMemo(() => {
    if (!simplifiedMode || !currentVista || currentLegal.length === 0 || activeActor !== viewerSide) {
      return null;
    }
    try {
      return viewerSide === 'Red'
        ? scegliAzioneRedNormale(currentVista, currentLegal, gameState?.rngState ?? 1)
        : scegliAzioneBlueNormale(currentVista, currentLegal);
    } catch {
      return null;
    }
  }, [simplifiedMode, currentVista, currentLegal, activeActor, viewerSide, gameState]);

  const esportaPdf = () => {
    if (!gameState) return;
    generaReportPdf({ seed: gameState.seed, threatAgent: gameState.threatAgent, actions: actionsHistory, giocatori: matchConfig?.nomi });
  };

  const esportaJson = () => {
    if (!gameState || !matchConfig) return;
    const payload = buildMatchTelemetry({
      finalState: gameState,
      actions: actionsHistory,
      config: {
        playMode: matchConfig.playMode,
        humanSide: matchConfig.humanSide,
        aiDifficulty: matchConfig.aiDifficulty,
        aiOpponentMode: matchConfig.aiOpponentMode,
        simplifiedMode: matchConfig.simplifiedMode,
      },
      acc: telemetryRef.current,
    });
    downloadMatchTelemetryJson(payload);
  };

  const handleAiCoachEvent = (ev: AiCoachQueryEvent) => {
    telemetryRef.current.aiCoachQueries.push(ev);
    telemetryRef.current.pendingLlmCardId = ev.recommendedCardId;
  };

  const handleHexStrikeProbeEvent = (ev: HexStrikeProbeEvent) => {
    telemetryRef.current.hexStrikeProbes.push(ev);
  };

  return (
    <div className={`app-shell ${audio.scanlines ? 'crt-enabled' : ''}`}>
      {screen === 'menu' && (
        <MainMenu
          audio={audio}
          onUpdateAudio={handleUpdateAudio}
          onStartMatch={startMatch}
          onStartTutorial={() => setScreen('tutorial')}
          onOpenOnline={() => setScreen('online')}
          onOpenCtf={(ctfId) => {
            setInitialCtf(ctfId ?? 'ctf1_recon');
            setScreen('ctf');
          }}
        />
      )}

      {screen === 'ctf' && (
        <CtfArena initialCtf={initialCtf} onExit={() => setScreen('menu')} />
      )}

      {screen === 'online' && (
        <OnlineLobby
          onAvviaHost={avviaComeHost}
          onAvviaOspite={(ospite, info, lato) => {
            setOspiteOnline({ ospite, info, lato });
            setScreen('online-ospite');
          }}
          onIndietro={() => setScreen('menu')}
        />
      )}

      {screen === 'online-ospite' && ospiteOnline && (
        <OnlineGuestGame
          ospite={ospiteOnline.ospite}
          info={ospiteOnline.info}
          lato={ospiteOnline.lato}
          onAudio={() => setShowInGameAudio(true)}
          onEsci={() => {
            chiudiOnline();
            setScreen('menu');
          }}
        />
      )}

      {screen === 'tutorial' && (
        <TutorialMode onExit={() => setScreen('menu')} />
      )}

      {screen === 'game' && currentVista && gameState && matchConfig && (
        <>
          <EffectsLayer fx={activeFx} />

          {passCurtainSide ? (
            <PassDeviceOverlay
              targetSide={passCurtainSide}
              reason={
                gameState.fase === 'RISPOSTA_BLUE'
                  ? 'Attacco Red in arrivo: prepara la difesa.'
                  : `Turno di ${passCurtainSide} Team (Round ${gameState.round}).`
              }
              onConfirm={() => {
                soundEngine.playClick();
                setPassCurtainSide(null);
              }}
            />
          ) : (
            <>
              <GameBoard
                vista={currentVista}
                legal={currentLegal}
                viewerSide={viewerSide}
                activeActor={activeActor}
                playMode={matchConfig.playMode}
                simplifiedMode={simplifiedMode}
                recommendedAction={recommendedAction}
                breachShake={breachShake}
                terminalEntries={terminalEntries}
                onDispatch={dispatchAction}
                onRequestTarget={setPendingTarget}
                onOpenManual={(side, traces) => {
                  soundEngine.playPanelOpen();
                  setManualOpen({ side, traces });
                }}
                onOpenAudio={() => {
                  soundEngine.playClick();
                  setShowInGameAudio(true);
                }}
                onExitToMenu={() => {
                  soundEngine.playClick();
                  setShowExitConfirm(true);
                }}
                onOpenTour={() => {
                  soundEngine.playPanelOpen();
                  setTourOpen(true);
                }}
                tourStepId={tourOpen ? tourStepId : null}
                aiOpponentThinking={aiOpponentThinking}
                onAiCoachEvent={handleAiCoachEvent}
                onHexStrikeProbeEvent={handleHexStrikeProbeEvent}
              />

              {tourOpen && (
                <FirstGameTour
                  side={matchConfig.playMode === 'hotseat' ? 'both' : matchConfig.humanSide}
                  onStepChange={setTourStepId}
                  onClose={() => {
                    setTourOpen(false);
                    setTourStepId(null);
                  }}
                />
              )}

              {activeActor === viewerSide && (
                  <ActionModals
                    vista={currentVista}
                    legal={currentLegal}
                    simplifiedMode={simplifiedMode}
                    recommendedAction={recommendedAction}
                    pendingTargetAction={pendingTarget}
                    onCancelPendingTarget={() => setPendingTarget(null)}
                    onDispatch={dispatchAction}
                  />
                )}
            </>
          )}

          {matchConfig.playMode === 'online' && avversarioUscito && gameState.fase !== 'FINE_PARTITA' && (
            <div className="modal-backdrop">
              <div className="pause-card modal-card" style={{ maxWidth: 460, textAlign: 'center' }}>
                <strong className="plague-brand-badge">AVVERSARIO DISCONNESSO</strong>
                <p style={{ marginTop: 14 }}>L'avversario ha lasciato la partita o la connessione si è interrotta.</p>
                <button
                  type="button"
                  className="btn-pixel btn-blue"
                  onClick={() => {
                    chiudiOnline();
                    setScreen('menu');
                  }}
                >
                  TORNA AL MENU
                </button>
              </div>
            </div>
          )}

          {showExitConfirm && (
            <ExitModal
              onConfirm={() => {
                setShowExitConfirm(false);
                chiudiOnline();
                setScreen('menu');
              }}
              onCancel={() => setShowExitConfirm(false)}
            />
          )}

          {manualOpen && (
            <TacticalManual
              side={manualOpen.side}
              vista={currentVista}
              highlightTraces={manualOpen.traces}
              onClose={() => {
                soundEngine.playClick();
                setManualOpen(null);
              }}
            />
          )}

          {showInGameAudio && (
            <AudioModal
              settings={audio}
              onUpdate={setAudio}
              onClose={() => setShowInGameAudio(false)}
            />
          )}

          {currentVista.fase === 'FINE_PARTITA' && (
            <VictoryOverlay
              vista={currentVista}
              onExportPdf={esportaPdf}
              onExportJson={esportaJson}
              onRematch={matchConfig.playMode === 'online' ? undefined : () => startMatch(matchConfig)}
              onMainMenu={() => {
                chiudiOnline();
                setScreen('menu');
              }}
            />
          )}
        </>
      )}

      <InstitutionalFooter />
    </div>
  );
};

export default App;
