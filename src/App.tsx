import React, { useEffect, useMemo, useRef, useState } from 'react';
import { scegliAzioneBlueNormale, scegliAzioneDifficile, scegliAzioneRedNormale } from './ai';
import { AudioVolumes, soundEngine } from './audio/soundEngine';
import {
  activePlayerForPhase,
  applica,
  azioniLegali,
  creaStato,
  esportaReplay,
  ricostruisciDaReplay,
  vista,
} from './engine';
import { GameAction, GameState, PlayerSide, TraceId } from './engine/types';
import { ActionModals } from './ui/components/ActionModals';
import { AudioModal } from './ui/components/AudioModal';
import { ActiveFx, EffectsLayer } from './ui/components/EffectsLayer';
import { FirstGameTour, tourGiaVisto } from './ui/components/FirstGameTour';
import { GameBoard } from './ui/components/GameBoard';
import { MainMenu, MatchStartConfig } from './ui/components/MainMenu';
import { PassDeviceOverlay } from './ui/components/PassDeviceOverlay';
import { TacticalManual } from './ui/components/TacticalManual';
import { TutorialMode } from './ui/components/TutorialMode';
import { VictoryOverlay } from './ui/components/VictoryOverlay';
import { buildTerminalEntries, TerminalEntry } from './ui/terminalCommands';

type Screen = 'menu' | 'tutorial' | 'game';

export const App: React.FC = () => {
  const [screen, setScreen] = useState<Screen>('menu');
  const [audio, setAudio] = useState<AudioVolumes>(() => soundEngine.getSettings());
  const [matchConfig, setMatchConfig] = useState<MatchStartConfig | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [actionsHistory, setActionsHistory] = useState<GameAction[]>([]);

  // Hot-seat privacy curtain
  const [passCurtainSide, setPassCurtainSide] = useState<PlayerSide | null>(null);

  // Tutorial guidato: parte da solo alla prima partita, poi si riapre dal pulsante in alto
  const [tourOpen, setTourOpen] = useState(false);
  const prevHotseatActorRef = useRef<PlayerSide | null>(null);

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
    setTourOpen(!cfg.replay && !tourGiaVisto());

    if (cfg.replay) {
      const rebuilt = ricostruisciDaReplay(cfg.replay);
      setGameState(rebuilt);
      setActionsHistory(cfg.replay.actions);
      setPassCurtainSide(null);
      setScreen('game');
      return;
    }

    const initial = creaStato({
      seed: cfg.seed ?? Date.now(),
      threatAgent: cfg.threatAgent,
      modalita: cfg.modalita,
      regoleEstese: true,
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
    } else if (action.type === 'RED_GIOCA_CARTA' && next.fase === 'RISPOSTA_BLUE') {
      soundEngine.playEvent();
      triggerFx('attack', `ATTACCO RILEVATO: ${next.attaccoInCorso?.cardId ?? ''}`);
    } else if (action.type === 'BLUE_RISPONDI' && next.red.scarti.length > prev.red.scarti.length) {
      soundEngine.playBlocked();
      triggerFx('blocked', 'ATTACCO BLOCCATO DALLA DIFESA');
    } else if (
      action.type === 'BLUE_PASSA_RISPOSTA' ||
      (action.type === 'BLUE_RISPONDI' && next.red.scarti.length === prev.red.scarti.length)
    ) {
      soundEngine.playBreach();
      triggerFx('breach', 'VIOLAZIONE RILEVATA // IMPATTO SUL SISTEMA');
    } else if (action.type === 'RED_SCEGLI_CARTA_RICERCA') {
      soundEngine.playDraw();
    }

    if (next.fase === 'FINE_PARTITA') {
      const humanWon =
        matchConfig.playMode === 'vs_ai' ? next.vincitore === matchConfig.humanSide : true;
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

  // Auto-open Aegis Codex for human Blue when Red reveals an attack (Full v3 mode only)
  const viewerSide: PlayerSide = useMemo(() => {
    if (!matchConfig) return 'Blue';
    if (matchConfig.playMode === 'vs_ai') return matchConfig.humanSide;
    return activeActor ?? 'Blue';
  }, [matchConfig, activeActor]);

  const simplifiedMode = matchConfig?.simplifiedMode ?? true;

  // In Simplified Mode, auto-resolve tedious Red setup/draw phases (Ricerca Mirata x3, Scarto >7, Evento CVE)
  useEffect(() => {
    if (screen !== 'game' || !gameState || !matchConfig || !simplifiedMode || passCurtainSide || tourOpen) return;
    if (activeActor !== 'Red') return;
    if (matchConfig.playMode === 'vs_ai' && matchConfig.humanSide !== 'Red') return;

    const autoPhases = [
      'RICERCA_MIRATA_SCEGLI_MAZZO',
      'RICERCA_MIRATA_SCEGLI_CARTA',
      'RED_SCARTA',
      'EVENTO_SCELTA_RED',
    ];
    if (!autoPhases.includes(gameState.fase)) return;

    const timer = window.setTimeout(() => {
      const redVista = vista(gameState, 'Red');
      const redLegal = azioniLegali(gameState, 'Red');
      if (redLegal.length === 0) return;
      const chosen = scegliAzioneRedNormale(redVista, redLegal, gameState.rngState);
      dispatchAction(chosen);
    }, 140);

    return () => window.clearTimeout(timer);
  }, [screen, gameState, matchConfig, simplifiedMode, activeActor, passCurtainSide, tourOpen]);

  useEffect(() => {
    if (screen !== 'game' || !gameState || passCurtainSide || simplifiedMode) return;
    if (
      gameState.fase === 'RISPOSTA_BLUE' &&
      gameState.attaccoInCorso &&
      viewerSide === 'Blue'
    ) {
      const key = `${gameState.round}-${gameState.red.attacchiFattiQuestoRound}-${gameState.attaccoInCorso.cardId}`;
      if (autoOpenedAttackRef.current !== key) {
        autoOpenedAttackRef.current = key;
        soundEngine.playPanelOpen();
        setManualOpen({ side: 'Blue', traces: gameState.attaccoInCorso.tracce });
      }
    }
  }, [screen, gameState, viewerSide, passCurtainSide, simplifiedMode]);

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

  const replayData = useMemo(() => {
    if (!gameState) return null;
    return esportaReplay(gameState, actionsHistory);
  }, [gameState, actionsHistory]);

  return (
    <div className={`app-shell ${audio.scanlines ? 'crt-enabled' : ''}`}>
      {screen === 'menu' && (
        <MainMenu
          audio={audio}
          onUpdateAudio={handleUpdateAudio}
          onStartMatch={startMatch}
          onStartTutorial={() => setScreen('tutorial')}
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
                  setScreen('menu');
                }}
                onOpenTour={() => {
                  soundEngine.playPanelOpen();
                  setTourOpen(true);
                }}
              />

              {tourOpen && (
                <FirstGameTour
                  side={matchConfig.playMode === 'hotseat' ? 'both' : matchConfig.humanSide}
                  onClose={() => setTourOpen(false)}
                />
              )}

              {activeActor === viewerSide &&
                !(
                  simplifiedMode &&
                  activeActor === 'Red' &&
                  (currentVista.fase === 'RICERCA_MIRATA_SCEGLI_MAZZO' ||
                    currentVista.fase === 'RICERCA_MIRATA_SCEGLI_CARTA' ||
                    currentVista.fase === 'RED_SCARTA' ||
                    currentVista.fase === 'EVENTO_SCELTA_RED')
                ) && (
                  <ActionModals
                    vista={currentVista}
                    legal={currentLegal}
                    simplifiedMode={simplifiedMode}
                    recommendedAction={recommendedAction}
                    pendingTargetAction={pendingTarget}
                    onCancelPendingTarget={() => setPendingTarget(null)}
                    onDispatch={dispatchAction}
                    onOpenCodex={(traces) => {
                      soundEngine.playPanelOpen();
                      setManualOpen({ side: 'Blue', traces });
                    }}
                  />
                )}
            </>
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

          {currentVista.fase === 'FINE_PARTITA' && replayData && (
            <VictoryOverlay
              vista={currentVista}
              replay={replayData}
              onRematch={() => startMatch(matchConfig)}
              onMainMenu={() => setScreen('menu')}
            />
          )}
        </>
      )}
    </div>
  );
};

export default App;
