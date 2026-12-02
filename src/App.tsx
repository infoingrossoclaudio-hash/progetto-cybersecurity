import React, { useEffect, useMemo, useRef, useState } from 'react';
import { scegliAzioneBlueNormale, scegliAzioneDifficile, scegliAzioneRedNormale } from './ai';
import { AudioVolumes, soundEngine } from './audio/soundEngine';
import {
  activePlayerForPhase,
  applica,
  azioniLegali,
  creaStato,
  RED_CARDS,
  vista,
} from './engine';
import { GameAction, GameState, PlayerSide, TraceId } from './engine/types';
import { ActionModals } from './ui/components/ActionModals';
import { AudioModal } from './ui/components/AudioModal';
import { EffectsLayer, ActiveFx } from './ui/components/EffectsLayer';
import { ExitModal } from './ui/components/ExitModal';
import { FirstGameTour, tourGiaVisto, TourSide, TourStepId } from './ui/components/FirstGameTour';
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

type Screen = 'menu' | 'tutorial' | 'game' | 'online' | 'online-ospite';

export const App: React.FC = () => {
  const [screen, setScreen] = useState<Screen>('menu');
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

    // Live Kali Terminal command + real output generation
    const newTermEntries = buildTerminalEntries(prev, action, next, () => termIdRef.current++);
    if (newTermEntries.length > 0) {
      setTerminalEntries((cur) => [...cur.slice(-80), ...newTermEntries]);
    }

    // Sound & visual FX feedback
    if (action.type === 'BLUE_GIOCA_CARTA') {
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

  // AI turn automation in vs_ai mode
  const activeActor = gameState ? activePlayerForPhase(gameState) : null;
  useEffect(() => {
    if (screen !== 'game' || !gameState || !matchConfig || matchConfig.playMode !== 'vs_ai') return;
    if (!activeActor || activeActor === matchConfig.humanSide || gameState.fase === 'FINE_PARTITA') return;
    // L'IA aspetta finché il giocatore legge il tutorial
    if (tourOpen) return;

    const timer = window.setTimeout(() => {
      const aiVista = vista(gameState, activeActor);
      const aiLegal = azioniLegali(gameState, activeActor);
      if (aiLegal.length === 0) return;

      const chosen =
        matchConfig.aiDifficulty === 'hard'
          ? scegliAzioneDifficile(aiVista, aiLegal, gameState.rngState)
          : activeActor === 'Red'
            ? scegliAzioneRedNormale(aiVista, aiLegal, gameState.rngState)
            : scegliAzioneBlueNormale(aiVista, aiLegal);

      dispatchAction(chosen);
    }, 360);

    return () => window.clearTimeout(timer);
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

  return (
    <div className={`app-shell ${audio.scanlines ? 'crt-enabled' : ''}`}>
      {screen === 'menu' && (
        <MainMenu
          audio={audio}
          onUpdateAudio={handleUpdateAudio}
          onStartMatch={startMatch}
          onStartTutorial={() => setScreen('tutorial')}
          onOpenOnline={() => setScreen('online')}
        />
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
              onRematch={matchConfig.playMode === 'online' ? undefined : () => startMatch(matchConfig)}
              onMainMenu={() => {
                chiudiOnline();
                setScreen('menu');
              }}
            />
          )}
        </>
      )}
    </div>
  );
};

export default App;
