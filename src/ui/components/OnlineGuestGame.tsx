import React, { useEffect, useMemo, useRef, useState } from 'react';
import { scegliAzioneBlueNormale, scegliAzioneRedNormale } from '../../ai';
import { soundEngine } from '../../audio/soundEngine';
import { RED_CARDS } from '../../engine/data';
import type { GameAction, GameVista, PlayerSide, TraceId } from '../../engine/types';
import { InfoLobby, MsgHost, OspiteLobby } from '../../net/online';
import { generaReportPdf, DatiPartita } from '../report';
import { TerminalEntry } from '../terminalCommands';
import { ActionModals, PendingTarget } from './ActionModals';
import { ActiveFx, EffectsLayer } from './EffectsLayer';
import { ExitModal } from './ExitModal';
import { FirstGameTour, tourGiaVisto, TourStepId } from './FirstGameTour';
import { GameBoard } from './GameBoard';
import { TacticalManual } from './TacticalManual';
import { VictoryOverlay } from './VictoryOverlay';

/**
 * Partita online vista da chi è entrato con il codice: lo stato vero sta sull'host,
 * qui arrivano solo la propria vista, le mosse possibili e le voci del terminale.
 */

interface Props {
  ospite: OspiteLobby;
  info: InfoLobby;
  lato: PlayerSide;
  onEsci: () => void;
  onAudio: () => void;
}

export const OnlineGuestGame: React.FC<Props> = ({ ospite, info, lato, onEsci, onAudio }) => {
  const [vista, setVista] = useState<GameVista | null>(null);
  const [legal, setLegal] = useState<GameAction[]>([]);
  const [attivo, setAttivo] = useState<PlayerSide | null>(null);
  const [terminale, setTerminale] = useState<TerminalEntry[]>([]);
  const [fine, setFine] = useState<DatiPartita | null>(null);
  const [disconnesso, setDisconnesso] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<PendingTarget | null>(null);
  const [manual, setManual] = useState<{ side: PlayerSide; traces?: TraceId[] } | null>(null);
  const [tour, setTour] = useState(() => !tourGiaVisto(lato));
  const [tourStepId, setTourStepId] = useState<TourStepId | null>(null);
  const [esci, setEsci] = useState(false);
  const [fx, setFx] = useState<ActiveFx | null>(null);
  const [shake, setShake] = useState(false);
  const fxId = useRef(1);
  const prevVista = useRef<GameVista | null>(null);

  const triggerFx = (kind: ActiveFx['kind'], label: string) => {
    const id = fxId.current++;
    setFx({ id, kind, label });
    if (kind === 'breach') {
      setShake(true);
      window.setTimeout(() => setShake(false), 550);
    }
    window.setTimeout(() => setFx((c) => (c?.id === id ? null : c)), 1700);
  };

  useEffect(() => {
    const applicaStato = (m: Extract<MsgHost, { t: 'stato' }>) => {
      setVista(m.vista);
      setLegal(m.legal);
      setAttivo(m.attivo);
      setTerminale(m.terminale);
      if (m.fine) setFine(m.fine);
      setPendingTarget(null);
    };
    ospite.impostaHandler({
      onMessaggio: (m: MsgHost) => {
        if (m.t === 'stato') applicaStato(m);
        else if (m.t === 'esci') setDisconnesso(true);
      },
      onChiuso: () => setDisconnesso(true),
      onErrore: () => setDisconnesso(true),
    });
    // Lo stato può essere arrivato mentre si cambiava schermata: lo uso subito...
    if (ospite.ultimoStato) applicaStato(ospite.ultimoStato);
    // ...e chiedo comunque all'host di rimandarlo, finché non arriva
    ospite.chiediStato();
    const t = window.setInterval(() => {
      if (!ospite.ultimoStato) ospite.chiediStato();
    }, 1500);
    return () => window.clearInterval(t);
  }, [ospite]);

  // Suoni ed effetti dai cambiamenti della vista
  useEffect(() => {
    const p = prevVista.current;
    prevVista.current = vista;
    if (!vista || !p) return;
    if (vista.attaccoInCorso && !p.attaccoInCorso) {
      soundEngine.playEvent();
      triggerFx('attack', `ATTACCO IN ARRIVO: ${RED_CARDS[vista.attaccoInCorso.cardId]?.name ?? ''}`);
    } else if (vista.ultimoEsito && JSON.stringify(vista.ultimoEsito) !== JSON.stringify(p.ultimoEsito)) {
      if (vista.ultimoEsito.riuscito) {
        soundEngine.playBreach();
        triggerFx('breach', `VIOLAZIONE: ${RED_CARDS[vista.ultimoEsito.cardId]?.name ?? ''}`);
      } else {
        soundEngine.playBlocked();
        triggerFx('blocked', 'ATTACCO FERMATO DALLA DIFESA');
      }
    } else if (vista.blue.slot.length > p.blue.slot.length) {
      soundEngine.playDeploy();
    }
    if (vista.vincitore && !p.vincitore) {
      if (vista.vincitore === lato) soundEngine.playVictory();
      else soundEngine.playDefeat();
    }
  }, [vista, lato]);

  const recommended = useMemo(() => {
    if (!info.consigli || !vista || !legal.length || attivo !== lato) return null;
    try {
      return lato === 'Red' ? scegliAzioneRedNormale(vista, legal) : scegliAzioneBlueNormale(vista, legal);
    } catch {
      return null;
    }
  }, [info.consigli, vista, legal, attivo, lato]);

  const dispatch = (a: GameAction) => {
    setPendingTarget(null);
    setLegal([]); // niente doppi clic finché l'host non risponde
    ospite.inviaMossa(a);
  };

  if (!vista) {
    return (
      <div className="modal-backdrop">
        <div className="pause-card modal-card" style={{ maxWidth: 460, textAlign: 'center' }}>
          <strong className="plague-brand-badge">PARTITA ONLINE</strong>
          <p style={{ marginTop: 14 }}>{disconnesso ? 'Connessione con l\'host persa.' : `Collegamento con ${info.hostNome}...`}</p>
          {disconnesso && (
            <button type="button" className="btn-pixel btn-blue" onClick={onEsci}>
              TORNA AL MENU
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <EffectsLayer fx={fx} />
      <GameBoard
        vista={vista}
        legal={attivo === lato ? legal : []}
        viewerSide={lato}
        activeActor={attivo}
        playMode="online"
        simplifiedMode={info.consigli}
        recommendedAction={recommended}
        breachShake={shake}
        terminalEntries={terminale}
        onDispatch={dispatch}
        onRequestTarget={setPendingTarget}
        onOpenManual={(side, traces) => setManual({ side, traces })}
        onOpenAudio={onAudio}
        onExitToMenu={() => setEsci(true)}
        onOpenTour={() => setTour(true)}
        tourStepId={tour ? tourStepId : null}
      />

      {tour && (
        <FirstGameTour
          side={lato}
          onStepChange={setTourStepId}
          onClose={() => {
            setTour(false);
            setTourStepId(null);
          }}
        />
      )}

      {attivo === lato && (
        <ActionModals
          vista={vista}
          legal={legal}
          simplifiedMode={info.consigli}
          recommendedAction={recommended}
          pendingTargetAction={pendingTarget}
          onCancelPendingTarget={() => setPendingTarget(null)}
          onDispatch={dispatch}
        />
      )}

      {manual && <TacticalManual side={manual.side} vista={vista} highlightTraces={manual.traces} onClose={() => setManual(null)} />}

      {esci && (
        <ExitModal
          onConfirm={() => {
            setEsci(false);
            onEsci();
          }}
          onCancel={() => setEsci(false)}
        />
      )}

      {disconnesso && !vista.vincitore && (
        <div className="modal-backdrop">
          <div className="pause-card modal-card" style={{ maxWidth: 460, textAlign: 'center' }}>
            <strong className="plague-brand-badge">CONNESSIONE PERSA</strong>
            <p style={{ marginTop: 14 }}>{info.hostNome} ha lasciato la partita o la connessione si è interrotta.</p>
            <button type="button" className="btn-pixel btn-blue" onClick={onEsci}>
              TORNA AL MENU
            </button>
          </div>
        </div>
      )}

      {vista.fase === 'FINE_PARTITA' && (
        <VictoryOverlay
          vista={vista}
          onExportPdf={() => fine && generaReportPdf(fine)}
          onMainMenu={onEsci}
        />
      )}
    </>
  );
};
