import React, { useMemo, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import {
  BLUE_CARDS,
  RED_CARDS,
  RED_CARDS_LIST,
  THREAT_AGENTS_CONFIG,
} from '../../engine/data';
import { getUnlockedSet } from '../../engine/rules';
import { GameAction, GameVista, PlayerSide, TraceId } from '../../engine/types';
import { CardBackView, CardView } from './CardView';
import { CyberTerminal } from './CyberTerminal';
import { KillChainGuide } from './KillChainGuide';
import { EventLog } from './EventLog';
import { PlagueClinicMap, PlagueDualBars } from './TelemetryWidgets';
import { PHASE_LABEL } from '../glossary';
import { KILL_CHAIN, realeCarta } from '../didattica';
import { motivoBloccoRed } from '../killChainGuide';
import { CoachPanel } from './Didattica';
import { TerminalEntry } from '../terminalCommands';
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
  playMode: 'vs_ai' | 'hotseat';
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
}

/** Etichetta breve del motivo per cui una carta Red non si può comprare. */
function bloccoBreve(v: GameVista, cardId: string): string {
  const m = motivoBloccoRed(v, cardId) ?? '';
  if (m.startsWith('Prima serve')) return 'Serve fase prima';
  if (m.startsWith('Serve la falla') || m.startsWith('Serve una falla')) return 'Serve falla';
  if (m.startsWith('Costa')) return 'Poche risorse';
  if (m.startsWith('Hai già fatto')) return 'Max attacchi';
  if (m.startsWith('Fermata')) return 'Fermata';
  if (m.startsWith('È già')) return 'In catena';
  if (m.startsWith('Serve almeno')) return 'Serve paziente';
  return 'Attendi';
}

type LeftTab = 'card' | 'patients' | 'log';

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
}) => {
  const [inspectedCard, setInspectedCard] = useState<{ side: 'Red' | 'Blue'; id: string } | null>(null);
  const [leftTab, setLeftTab] = useState<LeftTab>('card');
  const [showRealWorld, setShowRealWorld] = useState(false);
  const [showAllK1, setShowAllK1] = useState(false);

  const isMyTurn = activeActor === viewerSide;
  const lastEntry = vista.registro.length ? vista.registro[vista.registro.length - 1] : null;
  const k1Cards = useMemo(() => RED_CARDS_LIST.filter((c) => c.phase === 1), []);
  const agentCfg = THREAT_AGENTS_CONFIG[vista.threatAgent];
  const canEndBlue = legal.some((a) => a.type === 'BLUE_TERMINA_TURNO');
  const canEndRed = legal.some((a) => a.type === 'RED_TERMINA_TURNO');

  const handleInspect = (side: 'Red' | 'Blue', id: string) => {
    setInspectedCard({ side, id });
    setLeftTab('card');
  };

  const playableK1Ids = useMemo(
    () =>
      new Set(
        legal
          .filter((a): a is Extract<GameAction, { type: 'RED_USA_K1' }> => a.type === 'RED_USA_K1')
          .map((a) => a.cardId)
      ),
    [legal]
  );

  const quickK1List = useMemo(() => {
    const recK1 = recommendedAction?.type === 'RED_USA_K1' ? recommendedAction.cardId : null;
    const playable = k1Cards.filter((c) => playableK1Ids.has(c.id));
    playable.sort((a, b) => {
      if (a.id === recK1) return -1;
      if (b.id === recK1) return 1;
      return a.cost - b.cost;
    });
    return playable.slice(0, 4);
  }, [k1Cards, playableK1Ids, recommendedAction, vista]);

  const handleBlueCardClick = (handIndex: number, cardId: string) => {
    const matching = legal.filter(
      (a): a is Extract<GameAction, { type: 'BLUE_GIOCA_CARTA' }> =>
        a.type === 'BLUE_GIOCA_CARTA' && a.handIndex === handIndex
    );
    if (matching.length === 0) return;
    soundEngine.playClick();
    if (matching.length === 1) {
      onDispatch(matching[0]);
      return;
    }
    onRequestTarget({ kind: 'blue_card', handIndex, cardId });
  };

  const handleK1Click = (cardId: string) => {
    const matching = legal.filter(
      (a): a is Extract<GameAction, { type: 'RED_USA_K1' }> =>
        a.type === 'RED_USA_K1' && a.cardId === cardId
    );
    if (matching.length === 0) return;
    soundEngine.playClick();
    const peek = RED_CARDS[cardId].peek;
    const scelta = Array.isArray(peek) && (peek.includes('ANY') || peek.includes('RETE|IOT'));
    if (!scelta) {
      onDispatch(matching[0]);
      return;
    }
    if (simplifiedMode && recommendedAction?.type === 'RED_USA_K1' && recommendedAction.cardId === cardId) {
      onDispatch(recommendedAction);
      return;
    }
    onRequestTarget({ kind: 'k1', cardId });
  };

  const handleRedBuy = (cardId: string) => {
    const act = legal.find((a) => a.type === 'RED_COMPRA' && a.cardId === cardId);
    if (!act) return;
    soundEngine.playClick();
    onDispatch(act);
  };

  // Albero della Kill Chain: carte sbloccate dalla catena (fasi 2-7), divise per fase
  const alberoRed = useMemo(() => {
    const unl = getUnlockedSet(vista.red.catena);
    const ids = [...unl].filter((id) => RED_CARDS[id] && RED_CARDS[id].phase >= 2 && !(vista.red.catena.includes(id) && RED_CARDS[id].phase < 7));
    const perFase: Record<number, string[]> = {};
    for (const id of ids) (perFase[RED_CARDS[id].phase] ??= []).push(id);
    return perFase;
  }, [vista.red.catena]);
  const acquistabili = useMemo(
    () => new Set(legal.filter((a) => a.type === 'RED_COMPRA').map((a) => (a as { cardId: string }).cardId)),
    [legal]
  );

  // Ultra-concise 1-line prompt
  const shortPrompt = (() => {
    if (!isMyTurn) return `Turno ${activeActor === 'Red' ? 'Attacco' : 'Difesa'}...`;
    if (vista.fase === 'TURNO_BLUE') return `Budget: ${vista.blue.budget} · Schiera difese o gioca carte, poi termina il turno`;
    if (vista.fase === 'TURNO_RED') return `Risorse: ${vista.red.risorse} · Ricognizione o compra carte dalla Kill Chain, poi termina il turno`;
    if (vista.fase === 'RISPOSTA_BLUE') return 'Attacco in arrivo: decidi se usare una carta Risposta';
    return `Round ${vista.round} — Scegli un'opzione`;
  })();

  const renderBlueHalf = (isBottom: boolean) => (
    <div className="board-half board-half-blue">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-pixel)', fontWeight: 700, color: '#c2dcf2', fontSize: '0.72rem' }}>
          <IconShield size={14} />
          DIFESA {isBottom ? '(TU)' : '(AVVERSARIO)'}
        </span>
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          {isBottom ? (
            <>
              <span className="badge badge-blue">BUDGET {vista.blue.budget}</span>
              <span className="badge badge-blue">MANO {vista.blue.manoCount}</span>
              <span className="badge badge-blue">MAZZO {vista.blue.mazzoCount}</span>
              {vista.blue.irPlanAttivo && <span className="badge badge-green">+2 PIANO</span>}
            </>
          ) : (
            <span className="badge badge-blue">
              <IconLock size={10} /> RISORSE NASCOSTE
            </span>
          )}
        </div>
      </div>

      {/* 5 Blue Defense Slots */}
      <div className="slots-row">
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
          return (
            <div key={sl.uid} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <CardView
                side="Blue"
                cardId={sl.id}
                size="compact"
                playable
                onInspect={(id) => handleInspect('Blue', id)}
                onClick={() => handleInspect('Blue', sl.id!)}
              />
              <div
                style={{
                  textAlign: 'center',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.58rem',
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  background: 'var(--bg-base)',
                  padding: '3px 6px',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 5,
                }}
              >
                {sl.rivelata ? 'Scoperta dal Red' : 'Coperta'}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderRedHalf = (isBottom: boolean) => (
    <div className="board-half board-half-red">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: isBottom ? 8 : 2, flexWrap: 'wrap', gap: 6 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-pixel)', fontWeight: 700, color: '#f4c6c2', fontSize: '0.72rem' }}>
          <IconSkull size={14} />
          {isBottom ? `ATTACCO · ${vista.threatAgent} (TU)` : 'ATTACCO (AVVERSARIO)'}
        </span>
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          {isBottom ? (
            <>
              <span className="badge badge-red">RISORSE {vista.red.risorse}</span>
              <span className="badge badge-amber">
                ATTACCHI {vista.red.attacchiFattiQuestoRound}/{agentCfg.maxAttacks}
              </span>
              <span className="badge badge-red">PUNTI {vista.puntiCartelle}/{agentCfg.winPts}</span>
              {vista.red.xforceAttivo && <span className="badge badge-green">BONUS +1</span>}
            </>
          ) : (
            <span className="badge badge-red">
              <IconLock size={10} /> RISORSE NASCOSTE
            </span>
          )}
        </div>
      </div>

      {/* Catena del Red (visibile solo al Red) */}
      {isBottom && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', marginBottom: 4 }}>
          <span style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.58rem', color: 'var(--text-muted)' }}>
            CATENA ({vista.red.catena.length}):
          </span>
          {vista.red.catena.length === 0 ? (
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Vuota</span>
          ) : (
            vista.red.catena.map((cid, idx) => (
              <button
                key={`${cid}-${idx}`}
                type="button"
                className="badge badge-red"
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => handleInspect('Red', cid)}
                onClick={() => handleInspect('Red', cid)}
              >
                {RED_CARDS[cid]?.name ?? cid}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );

  const blueIsBottom = viewerSide === 'Blue';
  const livePatients = vista.pazienti.filter((p) => !p.uscito).length;

  return (
    <div className={`duel-layout ${breachShake ? 'fx-breach-shake' : ''}`}>
      {/* PLAGUE INC. TOP BAR: BRAND + BREAKING NEWS TICKER + ROUND CLOCK & CONTROLS */}
      <header className="top-hud-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <strong className="plague-brand-badge">BREACH</strong>
          <span className={`badge ${viewerSide === 'Blue' ? 'badge-blue' : 'badge-red'}`}>
            {playMode === 'hotseat' ? '2 GIOCATORI' : viewerSide === 'Blue' ? 'DIFESA' : 'ATTACCO'}
          </span>
          <div className="plague-round-box" title={`Round ${vista.round} di 10`}>
            <span>ROUND {vista.round}/10</span>
            <span className="plague-round-pips" aria-hidden="true">
              {Array.from({ length: 10 }, (_, i) => (
                <span key={i} className={`plague-round-pip ${i < vista.round ? 'filled' : ''}`} />
              ))}
            </span>
          </div>
        </div>

        {/* Iconic Plague Inc. Breaking News Ticker */}
        <div className="plague-news-ticker" title={lastEntry ? `${lastEntry.title}: ${lastEntry.detail}` : shortPrompt}>
          <span className={`plague-news-tag ${activeActor === 'Blue' ? 'tag-blue' : ''}`}>
            {activeActor === 'Red' ? 'ATTACCO' : 'DIFESA'}
          </span>
          <span className="plague-news-text">
            {lastEntry ? `${lastEntry.title} — ${lastEntry.detail}` : shortPrompt}
          </span>
        </div>

        {/* Operations Controls */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} data-tour="guide">
          <button type="button" className="btn-pixel" onClick={onOpenTour} title="Riapri il tutorial guidato">
            Tutorial
          </button>
          <button type="button" className="btn-pixel btn-blue" onClick={() => onOpenManual('Blue', vista.attaccoInCorso?.tracce)}>
            <IconBook size={14} /> Guida Difesa
          </button>
          <button type="button" className="btn-pixel btn-red" onClick={() => onOpenManual('Red')}>
            <IconRadar size={14} /> Guida Attacco
          </button>
          <button type="button" className="btn-pixel" onClick={onOpenAudio} title="Opzioni Audio">
            <IconVolume size={14} />
          </button>
          <button type="button" className="btn-pixel" onClick={onExitToMenu}>
            Menu
          </button>
        </div>
      </header>

      {/* PLAGUE INC. TWIN OPPOSING PROGRESS BARS (BLUE CURE vs. RED BREACH) */}
      <PlagueDualBars
        fatturato={vista.fatturato}
        attackCurrent={vista.puntiCartelle}
        attackTarget={agentCfg.winPts}
        attackLabel="PUNTI ATTACCO"
        threatAgent={vista.threatAgent}
        pazienti={vista.pazienti}
        onOpenPatients={() => setLeftTab('patients')}
      />

      {/* CONCISE 1-LINE ACTION STRIP */}
      <div className="guided-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className={`badge ${activeActor === 'Red' ? 'badge-red' : 'badge-blue'}`}>
            {activeActor ? (activeActor === 'Red' ? 'TURNO ATTACCO' : 'TURNO DIFESA') : 'FINE'}
          </span>
          <span style={{ fontSize: '0.8rem' }}>{shortPrompt}</span>
          {vista.sanzioniDaAnnullare > 0 && (
            <span className="badge badge-yellow" title="Furti di dati non ancora notificati: la carta Notifica al Garante annulla la sanzione">
              DA NOTIFICARE AL GARANTE: {vista.sanzioniDaAnnullare}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {canEndBlue && (
            <button
              type="button"
              className="btn-pixel btn-blue"
              onClick={() => {
                soundEngine.playClick();
                onDispatch({ type: 'BLUE_TERMINA_TURNO' });
              }}
            >
              FINE TURNO DIFESA
            </button>
          )}
          {canEndRed && (
            <button
              type="button"
              className="btn-pixel btn-red"
              onClick={() => {
                soundEngine.playClick();
                onDispatch({ type: 'RED_TERMINA_TURNO' });
              }}
            >
              FINE TURNO ATTACCO
            </button>
          )}
        </div>
      </div>

      {/* COMPACT 1-LINE COLLAPSIBLE COACH BAR (with direct APPLICA button) */}
      {simplifiedMode && isMyTurn && recommendedAction && vista.fase !== 'RISPOSTA_BLUE' && (
        <CoachPanel
          vista={vista}
          action={recommendedAction}
          onApply={() => {
            soundEngine.playClick();
            onDispatch(recommendedAction);
          }}
        />
      )}

      {/* 2-COLUMN WORKSPACE: MAIN STAGE (LEFT+CENTER) + KALI TERMINAL (RIGHT) */}
      <main className="arena-two-col">
        <div className="arena-main-stage">
          {/* UPPER ROW: Compact Booth Inspector (left) + SOC Desk Board (right) */}
          <div className="arena-upper-row">
            <aside className="booth-sidebar">
              <KillChainGuide vista={vista} legal={legal} viewerSide={viewerSide} />
              <div className="booth-tabs">
                <button
                  type="button"
                  className={`booth-tab-btn ${leftTab === 'card' ? 'active' : ''}`}
                  onClick={() => setLeftTab('card')}
                >
                  CARTA
                </button>
                <button
                  type="button"
                  className={`booth-tab-btn ${leftTab === 'patients' ? 'active' : ''}`}
                  onClick={() => setLeftTab('patients')}
                >
                  PAZIENTI
                </button>
                <button
                  type="button"
                  className={`booth-tab-btn ${leftTab === 'log' ? 'active' : ''}`}
                  onClick={() => setLeftTab('log')}
                >
                  STORIA
                </button>
              </div>

              {/* TAB 1: COMPACT CARD INSPECTOR */}
              {leftTab === 'card' && (
                <div className="booth-window">
                  <div className="booth-window-header">
                    <span>DETTAGLI CARTA</span>
                    <span>{inspectedCard ? (inspectedCard.side === 'Red' ? 'ATTACCO' : 'DIFESA') : '—'}</span>
                  </div>

                  {inspectedCard ? (
                    <>
                      <CardView
                        side={inspectedCard.side}
                        cardId={inspectedCard.id}
                        size="large"
                        playable
                      />
                      {realeCarta(inspectedCard.side, inspectedCard.id) && (
                        <div style={{ marginTop: 6 }}>
                          <button
                            type="button"
                            className="pp-accordion-btn"
                            style={{ padding: '5px 7px', fontSize: '0.56rem' }}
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
                    </>
                  ) : (
                    <div
                      style={{
                        padding: 16,
                        textAlign: 'center',
                        minHeight: 118,
                        background: 'var(--bg-base)',
                        border: '1px dashed var(--border-default)',
                        borderRadius: 8,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        gap: 5,
                      }}
                    >
                      <strong style={{ color: 'var(--text-secondary)', fontSize: '0.74rem' }}>
                        Passa su una carta
                      </strong>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>
                        Qui vedi dettagli, comandi e regole complete.
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: PATIENTS */}
              {leftTab === 'patients' && (
                <div className="pixel-box" style={{ padding: 9, display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 2, letterSpacing: '0.03em' }}>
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
                        fontSize: '0.72rem',
                        opacity: p.uscito ? 0.78 : 1,
                        cursor: 'help',
                      }}
                    >
                      <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                        {p.shortName}{' '}
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.64rem', color: 'var(--accent-blue-soft)' }}>
                          ({p.value} pt)
                        </span>
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {p.violato && <span className="stamp-tag stamp-tag-red">VIOLATO</span>}
                        {p.uscito ? (
                          <span className="stamp-tag stamp-tag-red">USCITO</span>
                        ) : (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 3,
                              fontFamily: 'var(--font-mono)',
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              color: p.trust <= 1 ? 'var(--accent-red-soft)' : 'var(--accent-emerald-soft)',
                            }}
                          >
                            <IconHeart size={12} /> {p.trust}
                          </span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* TAB 4: FULL EVENT LOG */}
              {leftTab === 'log' && (
                <div className="pixel-box" style={{ padding: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {lastEntry && (
                    <div className="last-event">
                      <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.56rem', color: 'var(--stamp-red)', marginBottom: 3 }}>
                        ULTIMO AVVENIMENTO · {lastEntry.actor.toUpperCase()}
                      </div>
                      <div style={{ fontWeight: 700, color: 'var(--ink-black)' }}>{lastEntry.title}</div>
                      <div style={{ color: 'var(--ink-sepia)', marginTop: 2 }}>{lastEntry.detail}</div>
                      <div style={{ color: 'var(--stamp-green)', marginTop: 4, fontWeight: 600 }}>
                        <span className="coach-label">PERCHÉ CONTA</span> {lastEntry.concept}
                      </div>
                    </div>
                  )}
                  <EventLog vista={vista} />
                </div>
              )}
            </aside>

            {/* SOC DESK BOARD */}
            <div className="arena-board-25d">
              {blueIsBottom ? renderRedHalf(false) : renderBlueHalf(false)}

              {/* PLAGUE INC. INTERACTIVE CLINICAL NETWORK MAP (6 ZONES) */}
              <PlagueClinicMap superficie={vista.superficie} />

              {blueIsBottom ? renderBlueHalf(true) : renderRedHalf(true)}
            </div>
          </div>

          {/* LOWER FULL-LEFT TRAYS: PENETRATION TEST, RICOGNIZIONE, AND PLAYER HAND */}
          <section className="arena-lower-trays">

          {/* Threat Intelligence / Pentest: il Blue vede cosa può comprare il Red */}
          {viewerSide === 'Blue' && vista.blue.vedeOpzioniRed && vista.red.disponibili && (
            <div className="pixel-box-blue" style={{ padding: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-pixel)', color: '#c2dcf2', fontSize: '0.7rem', marginBottom: 8 }}>
                <IconEye size={14} /> THREAT INTELLIGENCE: ATTACCHI CHE IL RED PUÒ PREPARARE
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {vista.red.disponibili.length === 0 && <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Nessun attacco pronto.</span>}
                {vista.red.disponibili.map((cid) => (
                  <CardView key={cid} side="Red" cardId={cid} size="compact" onInspect={(id) => handleInspect('Red', id)} />
                ))}
              </div>
            </div>
          )}

          {/* Quick Recon Bar for Red */}
          {viewerSide === 'Red' && isMyTurn && vista.fase === 'TURNO_RED' && (
            <div className="pixel-box-red" style={{ padding: 10 }} data-tour="recon">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                <strong style={{ fontFamily: 'var(--font-pixel)', color: 'var(--paper-cream)', fontSize: '0.7rem' }}>
                  STRUMENTI DI RICOGNIZIONE
                </strong>
                <button
                  type="button"
                  className="btn-pixel btn-red"
                  style={{ padding: '4px 9px', fontSize: '0.62rem' }}
                  onClick={() => setShowAllK1((p) => !p)}
                >
                  {showAllK1 ? 'SOLO RAPIDI' : 'MOSTRA TUTTI (15)'}
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {(showAllK1 ? k1Cards : quickK1List).map((c) => {
                  const canUse = playableK1Ids.has(c.id);
                  const isRec =
                    simplifiedMode &&
                    recommendedAction?.type === 'RED_USA_K1' &&
                    recommendedAction.cardId === c.id;
                  return (
                    <CardView
                      key={c.id}
                      side="Red"
                      cardId={c.id}
                      size="compact"
                      playable={canUse}
                      recommended={isRec}
                      disabledReason={!canUse ? (vista.red.strumentiUsatiQuestoRound.includes(c.id) ? 'Già usato' : c.cost > vista.red.risorse ? 'Poche risorse' : 'Serve falla') : undefined}
                      onClick={() => handleK1Click(c.id)}
                      onInspect={(id) => handleInspect('Red', id)}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* BLUE: MANO · RED: ALBERO DELLA KILL CHAIN */}
          {viewerSide === 'Blue' ? (
            <div className="hand-fan hand-fan-blue" data-tour="hand">
              <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2, flexWrap: 'wrap', gap: 6 }}>
                <strong style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.72rem', color: '#c2dcf2' }}>
                  MANO ({vista.blue.mano?.length ?? 0})
                </strong>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  Passa su una carta per i dettagli · Clicca per giocarla · A ogni round peschi 5 carte nuove
                </span>
              </div>
              {(vista.blue.mano ?? []).map((cid, idx) => {
                const b = BLUE_CARDS[cid];
                const canPlay = isMyTurn && vista.fase === 'TURNO_BLUE' && legal.some((a) => a.type === 'BLUE_GIOCA_CARTA' && a.handIndex === idx);
                const isRec = simplifiedMode && recommendedAction?.type === 'BLUE_GIOCA_CARTA' && recommendedAction.handIndex === idx;
                const motivo =
                  b.ruolo === 'risposta'
                    ? 'Solo durante un attacco'
                    : !isMyTurn
                      ? 'Attendi'
                      : b.cost > vista.blue.budget
                        ? 'Budget'
                        : vista.blue.slot.some((s) => s.id === cid)
                          ? 'Già in campo'
                          : 'Non serve ora';
                return (
                  <CardView
                    key={`${cid}-${idx}`}
                    side="Blue"
                    cardId={cid}
                    playable={canPlay}
                    recommended={isRec}
                    disabledReason={!canPlay ? motivo : undefined}
                    onClick={() => handleBlueCardClick(idx, cid)}
                    onInspect={(id) => handleInspect('Blue', id)}
                  />
                );
              })}
            </div>
          ) : (
            <div className="kc-tree" data-tour="hand">
              <div className="kc-tree-head">
                <strong>ALBERO DELLA KILL CHAIN</strong>
                <span>Le carte che hai sbloccato. Compra quelle evidenziate: ogni attacco riuscito ne sblocca altre.</span>
              </div>
              {Object.keys(alberoRed).length === 0 ? (
                <div className="kc-tree-empty">
                  Ancora niente di sbloccato: usa uno strumento di ricognizione qui sopra per scoprire la clinica e sbloccare le prime armi.
                </div>
              ) : (
                <div className="kc-tree-cols">
                  {[2, 3, 4, 5, 6, 7]
                    .filter((ph) => alberoRed[ph]?.length)
                    .map((ph) => (
                      <div key={ph} className="kc-tree-col">
                        <div className="kc-tree-phase">
                          FASE {ph} · {PHASE_LABEL[ph].toUpperCase()}
                        </div>
                        {alberoRed[ph]
                          .sort((x, y) => Number(acquistabili.has(y)) - Number(acquistabili.has(x)))
                          .map((cid) => {
                            const ok = isMyTurn && acquistabili.has(cid);
                            const isRec = simplifiedMode && recommendedAction?.type === 'RED_COMPRA' && recommendedAction.cardId === cid;
                            return (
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
                            );
                          })}
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
          </section>
        </div>

        {/* RIGHT COLUMN: LIVE KALI LINUX TERMINAL (ALWAYS ON THE RIGHT) */}
        <CyberTerminal
          entries={terminalEntries}
          viewerSide={viewerSide}
          activeActor={activeActor}
        />
      </main>
    </div>
  );
};
