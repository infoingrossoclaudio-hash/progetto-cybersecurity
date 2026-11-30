import React, { useMemo, useState } from 'react';
import { BLUE_CARDS, RED_CARDS, RED_CARDS_LIST, VULNS_BY_SIM_ID } from '../../engine/data';
import { AREAS, AreaId, GameAction, GameVista, TraceId } from '../../engine/types';
import { CardView } from './CardView';
import { IconAlert, IconBook, IconShield, IconSkull } from './PixelIcons';
import { PHASE_LABEL, TRACE_INFO, TRACE_LABEL, traceTip } from '../glossary';
import { KILL_CHAIN, realeCarta } from '../didattica';
import { CoachPanel } from './Didattica';

interface ActionModalsProps {
  vista: GameVista;
  legal: GameAction[];
  simplifiedMode?: boolean;
  recommendedAction?: GameAction | null;
  pendingTargetAction: { kind: 'blue_card'; handIndex: number; cardId: string } | { kind: 'k1'; cardId: string } | null;
  onCancelPendingTarget: () => void;
  onDispatch: (action: GameAction) => void;
  onOpenCodex: (traces?: TraceId[]) => void;
}

export const ActionModals: React.FC<ActionModalsProps> = ({
  vista,
  legal,
  simplifiedMode = false,
  recommendedAction = null,
  pendingTargetAction,
  onCancelPendingTarget,
  onDispatch,
  onOpenCodex,
}) => {
  // State for multi-select modals
  const [selectedAreas, setSelectedAreas] = useState<AreaId[]>([]);
  const [selectedPatients, setSelectedPatients] = useState<string[]>([]);
  const [selectedPrimaries, setSelectedPrimaries] = useState<string[]>([]);
  const [useIrCombo, setUseIrCombo] = useState(false);
  const [reorderIndices, setReorderIndices] = useState<number[]>([0, 1, 2]);
  const [showAttackDetails, setShowAttackDetails] = useState(false);

  const matchingActions = useMemo(() => {
    if (!pendingTargetAction) return [];
    if (pendingTargetAction.kind === 'blue_card') {
      return legal.filter(
        (a): a is Extract<GameAction, { type: 'BLUE_GIOCA_CARTA' }> =>
          a.type === 'BLUE_GIOCA_CARTA' && a.handIndex === pendingTargetAction.handIndex
      );
    }
    return legal.filter(
      (a): a is Extract<GameAction, { type: 'RED_USA_K1' }> =>
        a.type === 'RED_USA_K1' && a.cardId === pendingTargetAction.cardId
    );
  }, [pendingTargetAction, legal]);

  // 1. EVENTO_SCELTA_RED (Nuova CVE critica)
  if (vista.fase === 'EVENTO_SCELTA_RED') {
    const areaActions = legal.filter(
      (a): a is Extract<GameAction, { type: 'EVENTO_SCEGLI_AREA' }> => a.type === 'EVENTO_SCEGLI_AREA'
    );
    return (
      <div className="modal-backdrop">
        <div className="pixel-box-red modal-card" style={{ maxWidth: 540 }}>
          <h2 style={{ margin: '0 0 8px', color: 'var(--red-neon)', fontSize: '1.05rem' }}>
            EVENTO: NUOVA CVE CRITICA PUBBLICATA
          </h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Scegli gratuitamente 1 area coperta da osservare sulla superficie della Clinica Santa Venera:
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 12 }}>
            {areaActions.map((act) => (
              <button
                key={act.area}
                type="button"
                className="btn-pixel btn-red"
                onClick={() => onDispatch(act)}
              >
                {act.area}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 2. RICERCA_MIRATA_SCEGLI_MAZZO
  if (vista.fase === 'RICERCA_MIRATA_SCEGLI_MAZZO') {
    const unlockedSet = new Set<string>();
    for (const cid of vista.red.catena) {
      for (const u of RED_CARDS[cid]?.unlocks ?? []) unlockedSet.add(u);
    }
    const pileActions = legal.filter(
      (a): a is Extract<GameAction, { type: 'RED_SCEGLI_MAZZO' }> => a.type === 'RED_SCEGLI_MAZZO'
    );

    return (
      <div className="modal-backdrop">
        <div className="pixel-box-red modal-card" style={{ maxWidth: 680 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <h2 style={{ margin: 0, color: 'var(--red-neon)', fontSize: '1.05rem' }}>
              RICERCA MIRATA ({4 - vista.red.ricercheRimanenti} / 3)
            </h2>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              {recommendedAction && recommendedAction.type === 'RED_SCEGLI_MAZZO' && (
                <button
                  type="button"
                  className="btn-pixel btn-green"
                  onClick={() => onDispatch(recommendedAction)}
                >
                  SCEGLI CONSIGLIATO (FASE {recommendedAction.pile})
                </button>
              )}
              <span className="badge badge-yellow">Mano: {vista.red.manoCount}/7</span>
            </div>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 6 }}>
            Scegli una fase di attacco: guarderai 3 carte, ne terrai 1 e rimetterai le altre in fondo.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 12 }}>
            {([2, 3, 4, 5, 6, 7] as const).map((ph) => {
              const act = pileActions.find((a) => a.pile === ph);
              const count = vista.red.mazziCount[ph];
              const unlockedInPhase = RED_CARDS_LIST.filter(
                (c) => c.phase === ph && unlockedSet.has(c.id)
              ).map((c) => c.name);

              return (
                <button
                  key={ph}
                  type="button"
                  disabled={!act}
                  className="btn-pixel btn-red"
                  style={{ flexDirection: 'column', padding: 12, alignItems: 'flex-start' }}
                  onClick={() => act && onDispatch(act)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', gap: 6 }}>
                    <span>FASE {ph} · {PHASE_LABEL[ph].toUpperCase()}</span>
                    <span className="badge badge-yellow">{count}</span>
                  </div>
                  <div style={{ fontSize: '0.64rem', color: 'var(--paper-cream)', marginTop: 4, textAlign: 'left', fontFamily: 'var(--font-ui)', textTransform: 'none', fontWeight: 400 }}>
                    {unlockedInPhase.length > 0
                      ? `Già sbloccate: ${unlockedInPhase.slice(0, 2).join(', ')}${unlockedInPhase.length > 2 ? ` (+${unlockedInPhase.length - 2})` : ''}`
                      : 'Nessuna ancora sbloccata'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // 3. RICERCA_MIRATA_SCEGLI_CARTA
  if (vista.fase === 'RICERCA_MIRATA_SCEGLI_CARTA' && vista.red.ricercaCorrente) {
    const { pile, revealed } = vista.red.ricercaCorrente;
    return (
      <div className="modal-backdrop">
        <div className="pixel-box-red modal-card" style={{ maxWidth: 680 }}>
          <h2 style={{ margin: '0 0 8px', color: 'var(--red-neon)', fontSize: '1.05rem' }}>
            FASE {pile} ({PHASE_LABEL[pile].toUpperCase()}) — SCEGLI 1 CARTA DA TENERE
          </h2>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Le altre carte torneranno in fondo al mazzo di questa fase.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center', marginTop: 14 }}>
            {revealed.map((cid, idx) => (
              <CardView
                key={`${cid}-${idx}`}
                side="Red"
                cardId={cid}
                playable
                onClick={() => onDispatch({ type: 'RED_SCEGLI_CARTA_RICERCA', cardIndex: idx })}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 4. RED_SCARTA
  if (vista.fase === 'RED_SCARTA' && vista.red.mano) {
    return (
      <div className="modal-backdrop">
        <div className="pixel-box-red modal-card modal-wide">
          <h2 style={{ margin: '0 0 8px', color: 'var(--sys-yellow)', fontSize: '1.05rem' }}>
            LIMITE MANO SUPERATO ({vista.red.mano.length}/7) — SCARTA 1 CARTA
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
            {vista.red.mano.map((cid, idx) => (
              <CardView
                key={`${cid}-${idx}`}
                side="Red"
                cardId={cid}
                playable
                onClick={() => onDispatch({ type: 'RED_SCARTA_CARTA', cardIndex: idx })}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 5. BLUE_ORDINA_MAZZO (BD-09 Threat Intelligence)
  if (vista.fase === 'BLUE_ORDINA_MAZZO' && vista.blue.ordinaMazzoCorrente) {
    const { pile, topCards } = vista.blue.ordinaMazzoCorrente;
    const currentOrder = reorderIndices.slice(0, topCards.length);
    while (currentOrder.length < topCards.length) {
      currentOrder.push(currentOrder.length);
    }

    const swap = (i: number, j: number) => {
      const next = [...currentOrder];
      const tmp = next[i];
      next[i] = next[j];
      next[j] = tmp;
      setReorderIndices(next);
    };

    return (
      <div className="modal-backdrop">
        <div className="pixel-box-blue modal-card" style={{ maxWidth: 640 }}>
          <h2 style={{ margin: '0 0 8px', color: 'var(--blue-neon)', fontSize: '1.05rem' }}>
            THREAT INTELLIGENCE — RIORDINA FASE {pile} ({PHASE_LABEL[pile].toUpperCase()})
          </h2>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Scegli l'ordine delle prossime {topCards.length} carte dal basso (pescata più tardi) alla cima (prossima pescata).
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, margin: '12px 0' }}>
            {currentOrder.map((origIdx, pos) => {
              const cid = topCards[origIdx];
              const rc = RED_CARDS[cid];
              return (
                <div
                  key={`${cid}-${origIdx}`}
                  className="pixel-box"
                  style={{ padding: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div>
                    <span className="badge badge-blue" style={{ marginRight: 8 }}>
                      {pos === currentOrder.length - 1 ? 'PROSSIMA' : pos === 0 ? 'TERZA' : 'SECONDA'}
                    </span>
                    <strong>{rc.name}</strong> {rc.score !== null ? `(Forza ${rc.score})` : ''}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn-pixel"
                      disabled={pos === 0}
                      onClick={() => swap(pos, pos - 1)}
                    >
                      GIÙ
                    </button>
                    <button
                      type="button"
                      className="btn-pixel"
                      disabled={pos === currentOrder.length - 1}
                      onClick={() => swap(pos, pos + 1)}
                    >
                      SU
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <button
            type="button"
            className="btn-pixel btn-blue"
            onClick={() => {
              onDispatch({ type: 'BLUE_ORDINA_MAZZO_CONFERMA', order: currentOrder });
              setReorderIndices([0, 1, 2]);
            }}
          >
            CONFERMA ORDINE
          </button>
        </div>
      </div>
    );
  }

  // 6. RISPOSTA_BLUE
  if (vista.fase === 'RISPOSTA_BLUE' && vista.attaccoInCorso) {
    const atk = vista.attaccoInCorso;
    const atkCard = RED_CARDS[atk.cardId];
    const tSet = new Set(atk.tracce);

    // Support bonus
    let supportBonus = 0;
    const activeSupports: string[] = [];
    for (const s of vista.blue.slot) {
      if (!s.id) continue;
      const b = BLUE_CARDS[s.id];
      if (b.support && b.checklist.some((t) => tSet.has(t))) {
        supportBonus += 1;
        activeSupports.push(b.id);
      }
    }
    supportBonus = Math.min(2, supportBonus);

    const calcForce = (cid: string) => {
      const b = BLUE_CARDS[cid];
      if (b.score === null) return 0;
      const matched = new Set(atk.tracce.filter((t) => b.checklist.includes(t)));
      let f = b.score + Math.max(0, matched.size - 1) + supportBonus;
      if (vista.regoleEstese && vista.umanoMalusQuestoRound > 0 && b.checklist.includes('UMANO')) {
        f -= vista.umanoMalusQuestoRound;
      }
      return Math.max(0, f);
    };

    const hand = vista.blue.mano ?? [];
    const slotChoices = vista.blue.slot
      .filter((s) => {
        if (!s.id) return false;
        const b = BLUE_CARDS[s.id];
        return (
          b.score !== null &&
          b.checklist.some((t) => tSet.has(t)) &&
          (b.min_phase === null || atkCard.phase >= b.min_phase)
        );
      })
      .map((s) => ({
        key: `slot:${s.uid}`,
        source: 'slot' as const,
        slotUid: s.uid,
        cardId: s.id!,
        cost: 0,
        force: calcForce(s.id!),
      }));

    const handChoices = hand
      .map((cid, idx) => ({ cid, idx, b: BLUE_CARDS[cid] }))
      .filter(
        ({ b }) =>
          b.play === 'response' &&
          b.score !== null &&
          b.checklist.some((t) => tSet.has(t)) &&
          (b.min_phase === null || atkCard.phase >= b.min_phase)
      )
      .map(({ cid, idx, b }) => ({
        key: `hand:${idx}`,
        source: 'hand' as const,
        handIndex: idx,
        cardId: cid,
        cost: b.cost,
        force: calcForce(cid),
      }));

    const allChoices = [...slotChoices, ...handChoices];
    const hasBr01InHand = !vista.blue.irPlanAttivoQuestoRound && hand.includes('BR-01');
    const maxPick = vista.blue.irPlanAttivoQuestoRound || (useIrCombo && hasBr01InHand) ? 2 : 1;

    const chosenItems = allChoices.filter((c) => selectedPrimaries.includes(c.key));
    const totalForce = chosenItems.reduce((sum, c) => sum + c.force, 0);
    const irCost = useIrCombo && hasBr01InHand ? 2 : 0;
    const totalCost = chosenItems.reduce((sum, c) => sum + c.cost, 0) + irCost;
    const canAfford = totalCost <= vista.blue.budget;
    const willBlock = totalForce >= atk.punteggio;

    const toggleChoice = (key: string) => {
      setSelectedPrimaries((prev) => {
        if (prev.includes(key)) return prev.filter((k) => k !== key);
        if (prev.length >= maxPick) {
          return maxPick === 1 ? [key] : [prev[1], key];
        }
        return [...prev, key];
      });
    };

    return (
      <div className="modal-backdrop">
        <div className="pixel-box-blue modal-card" style={{ maxWidth: 680 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2 className="pixel-title" style={{ margin: 0, color: 'var(--red-neon)', fontSize: '0.96rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <IconAlert size={17} /> ATTACCO IN ARRIVO — RISPONDI
            </h2>
            <button
              type="button"
              className="btn-pixel btn-blue"
              style={{ padding: '5px 10px', fontSize: '0.66rem' }}
              onClick={() => onOpenCodex(atk.tracce)}
            >
              <IconBook size={13} /> GUIDA DIFESA
            </button>
          </div>

          {/* Compact Attack Header Strip */}
          <div
            className="pixel-box-red"
            style={{ padding: '10px 12px', margin: '10px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}
          >
            <div>
              <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.62rem', color: 'var(--paper-pink)' }}>
                FASE {atkCard.phase} · {PHASE_LABEL[atkCard.phase].toUpperCase()}
              </div>
              <div style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--paper-cream)' }}>{atkCard.name}</div>
              <div style={{ display: 'flex', gap: 5, marginTop: 5, flexWrap: 'wrap' }}>
                {[...new Set(atk.tracce)].map((t) => (
                  <span key={t} className="badge badge-red" title={traceTip(t)} style={{ cursor: 'help' }}>
                    {TRACE_LABEL[t]}
                  </span>
                ))}
                {atk.xforceUsato && <span className="badge badge-yellow">BONUS +1</span>}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '0.58rem', color: 'var(--paper-pink)' }}>FORZA</div>
              <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '1.55rem', fontWeight: 700, color: 'var(--sys-yellow)' }}>{atk.punteggio}</div>
            </div>
          </div>

          {/* Compact 1-line Coach Bar (Collapsed by default, with direct APPLICA) */}
          {simplifiedMode && recommendedAction && (recommendedAction.type === 'BLUE_RISPONDI' || recommendedAction.type === 'BLUE_PASSA_RISPOSTA') && (
            <div style={{ margin: '0 -14px 10px' }}>
              <CoachPanel
                vista={vista}
                action={recommendedAction}
                onApply={() => {
                  setSelectedPrimaries([]);
                  setUseIrCombo(false);
                  onDispatch(recommendedAction);
                }}
              />
            </div>
          )}

          {/* Collapsible Full Specs: Kill Chain, Real World, Traces, Effect */}
          <div style={{ marginBottom: 10 }}>
            <button
              type="button"
              className="pp-accordion-btn"
              onClick={() => setShowAttackDetails((v) => !v)}
            >
              <span>DETTAGLI ATTACCO, TRACCE E KILL CHAIN</span>
              <span>{showAttackDetails ? '▲' : '▼'}</span>
            </button>

            {showAttackDetails && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
                <div className="real-box">
                  <span className="coach-label">KILL CHAIN</span> Fase {atkCard.phase} — {KILL_CHAIN[atkCard.phase].nome}: {KILL_CHAIN[atkCard.phase].spiega}
                  <div style={{ marginTop: 4 }}>
                    <span className="coach-label">COSA FA IL RED</span> {realeCarta('Red', atkCard.id)}
                  </div>
                  {atkCard.effect && (
                    <div style={{ marginTop: 4 }}>
                      <span className="coach-label">SE PASSA</span> {atkCard.effect}
                    </div>
                  )}
                </div>

                <div className="pixel-box" style={{ padding: 9 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {[...new Set(atk.tracce)].map((t) => (
                      <div key={t} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }} title={traceTip(t)}>
                        <span className="badge badge-red" style={{ minWidth: 66, justifyContent: 'center' }}>{TRACE_LABEL[t]}</span>
                        <div style={{ fontSize: '0.73rem', lineHeight: 1.38, color: 'var(--paper-cream)' }}>
                          <strong>{TRACE_INFO[t].nome}.</strong> {TRACE_INFO[t].vedi}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, fontSize: '0.74rem', color: 'var(--text-muted)', marginBottom: 8 }}>
            <span>
              Budget: <strong style={{ color: 'var(--sys-green)' }}>{vista.blue.budget}</strong>
              {activeSupports.length > 0 ? ` · Bonus supporto: +${supportBonus}` : ''}
              {vista.umanoMalusQuestoRound > 0 ? ' · Staff ridotto: −1' : ''}
            </span>
          </div>

          {(vista.blue.irPlanAttivoQuestoRound || hasBr01InHand) && (
            <div style={{ marginBottom: 10 }}>
              {vista.blue.irPlanAttivoQuestoRound ? (
                <span className="badge badge-green">Piano di risposta attivo: puoi usare 2 difese</span>
              ) : (
                <button
                  type="button"
                  className={`btn-pixel ${useIrCombo ? 'btn-green' : ''}`}
                  style={{ fontSize: '0.66rem' }}
                  onClick={() => {
                    setUseIrCombo((v) => !v);
                    setSelectedPrimaries([]);
                  }}
                >
                  {useIrCombo ? 'PIANO DI RISPOSTA ATTIVO (−2 BUDGET)' : 'USA PIANO DI RISPOSTA (−2 BUDGET) PER SOMMARE 2 DIFESE'}
                </button>
              )}
            </div>
          )}

          {allChoices.length === 0 ? (
            <div className="pixel-box" style={{ padding: 12, color: 'var(--paper-pink)', fontSize: '0.8rem' }}>
              Nessuna difesa compatibile con {[...new Set(atk.tracce)].map((t) => TRACE_LABEL[t]).join(', ')}. Premi LASCIA PASSARE.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', gap: 8 }}>
              {allChoices.map((ch) => {
                const active = selectedPrimaries.includes(ch.key);
                const b = BLUE_CARDS[ch.cardId];
                const matched = [...new Set(atk.tracce.filter((t) => b.checklist.includes(t)))];
                const extra = Math.max(0, matched.length - 1);
                const malus =
                  vista.regoleEstese && vista.umanoMalusQuestoRound > 0 && b.checklist.includes('UMANO')
                    ? vista.umanoMalusQuestoRound
                    : 0;
                const formulaTip = `Copre: ${matched.map((t) => TRACE_LABEL[t]).join(', ')} | Base ${b.score ?? 0}${extra > 0 ? ` +${extra} bonus` : ''}${supportBonus > 0 ? ` +${supportBonus} supporto` : ''}${malus > 0 ? ` −${malus} ferie` : ''} = ${ch.force}`;

                return (
                  <button
                    key={ch.key}
                    type="button"
                    className={`btn-pixel ${active ? 'btn-green' : 'btn-blue'}`}
                    style={{ flexDirection: 'column', alignItems: 'flex-start', padding: '9px 10px', gap: 4 }}
                    title={formulaTip}
                    onClick={() => toggleChoice(ch.key)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: '0.66rem' }}>
                      <span>{ch.source === 'slot' ? 'IN CAMPO' : `COSTO ${ch.cost}`}</span>
                      <span style={{ color: 'var(--sys-yellow)' }}>FORZA {ch.force}</span>
                    </div>
                    <div style={{ fontSize: '0.76rem', fontWeight: 700, fontFamily: 'var(--font-ui)', textTransform: 'none', textAlign: 'left' }}>
                      {b.name}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: '0.62rem', marginTop: 2 }}>
                      <span style={{ opacity: 0.85 }}>{matched.map((t) => TRACE_LABEL[t]).join(' + ')}</span>
                      <span style={{ color: ch.force >= atk.punteggio ? '#cde8d2' : 'var(--stamp-amber-bright)' }}>
                        {ch.force >= atk.punteggio ? '✓ BLOCCA' : `Manca ${atk.punteggio - ch.force}`}
                      </span>
                    </div>
                    {showAttackDetails && (
                      <div style={{ fontSize: '0.66rem', marginTop: 4, lineHeight: 1.35, textAlign: 'left', whiteSpace: 'normal', color: 'var(--paper-cream)', fontFamily: 'var(--font-ui)', textTransform: 'none', fontWeight: 400 }}>
                        {formulaTip}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: '2px solid var(--booth-edge)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div style={{ fontSize: '0.8rem' }}>
              Forza:{' '}
              <strong style={{ color: willBlock ? 'var(--sys-green)' : 'var(--red-amber)' }}>
                {totalForce}/{atk.punteggio}
              </strong>{' '}
              · Costo: <strong>{totalCost}</strong>
              {chosenItems.length > 0 && (willBlock ? ' [BLOCCA]' : ' [INSUFF.]')}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-pixel btn-green"
                disabled={chosenItems.length === 0 || !canAfford}
                onClick={() => {
                  const primaries = chosenItems.map((ch) =>
                    ch.source === 'slot'
                      ? { source: 'slot' as const, slotUid: ch.slotUid! }
                      : { source: 'hand' as const, handIndex: ch.handIndex! }
                  );
                  onDispatch({
                    type: 'BLUE_RISPONDI',
                    primaries,
                    useIrPlanFromHand: useIrCombo && hasBr01InHand && primaries.length > 1,
                  });
                  setSelectedPrimaries([]);
                  setUseIrCombo(false);
                }}
              >
                <IconShield size={14} /> DIFENDI
              </button>
              <button
                type="button"
                className="btn-pixel btn-red"
                onClick={() => {
                  setSelectedPrimaries([]);
                  setUseIrCombo(false);
                  onDispatch({ type: 'BLUE_PASSA_RISPOSTA' });
                }}
              >
                LASCIA PASSARE
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 7. RED_SCEGLI_BERSAGLIO
  if (vista.fase === 'RED_SCEGLI_BERSAGLIO' && vista.bersaglioPendente) {
    const pend = vista.bersaglioPendente;
    const live = vista.pazienti.filter((p) => !p.uscito);
    const maxCount = Math.min(pend.count, live.length);

    const togglePat = (id: string) => {
      setSelectedPatients((prev) => {
        if (prev.includes(id)) return prev.filter((x) => x !== id);
        if (prev.length >= maxCount) return maxCount === 1 ? [id] : [prev[1], id];
        return [...prev, id];
      });
    };

    return (
      <div className="modal-backdrop">
        <div className="pixel-box-red modal-card" style={{ maxWidth: 680 }}>
          <h2 style={{ margin: '0 0 8px', color: 'var(--red-neon)', fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <IconSkull size={18} /> SCEGLI {maxCount} {maxCount === 1 ? 'PAZIENTE' : 'PAZIENTI'} DA VIOLARE
          </h2>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Azione: {RED_CARDS[pend.cardId].name} (danno base Fiducia: -{pend.damage})
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, marginTop: 10 }}>
            {live.map((p) => {
              const active = selectedPatients.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`btn-pixel ${active ? 'btn-red' : ''}`}
                  style={{ flexDirection: 'column', alignItems: 'flex-start', padding: 10 }}
                  onClick={() => togglePat(p.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                    <span>{p.name}</span>
                    <span className="badge badge-yellow">Valore {p.value} · Fiducia {p.trust}</span>
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: 3 }}>
                    {p.violato ? '[Già violato] ' : '[Non violato] '}
                    {p.traits}
                  </div>
                </button>
              );
            })}
          </div>
          <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn-pixel btn-red"
              disabled={selectedPatients.length !== maxCount}
              onClick={() => {
                onDispatch({ type: 'RED_SCEGLI_PAZIENTI', patientIds: selectedPatients });
                setSelectedPatients([]);
              }}
            >
              CONFERMA BERSAGLIO
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 8. Pending target picker for Blue planning or Red K1
  if (pendingTargetAction) {
    if (pendingTargetAction.kind === 'k1') {
      const card = RED_CARDS[pendingTargetAction.cardId];
      const unseen = AREAS.filter((a) => !vista.superficie[a].vistaDalRed);
      const isAny = Array.isArray(card.peek) && card.peek.includes('ANY');
      const maxNeed = Math.min(2, unseen.length);

      return (
        <div className="modal-backdrop">
          <div className="pixel-box-red modal-card" style={{ maxWidth: 520 }}>
            <h2 style={{ margin: '0 0 8px', color: 'var(--red-neon)', fontSize: '1rem' }}>
              {card.name} — SCEGLI BERSAGLIO
            </h2>
            {isAny ? (
              <>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Seleziona fino a {maxNeed} aree da ispezionare:
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {unseen.map((area) => {
                    const active = selectedAreas.includes(area);
                    return (
                      <button
                        key={area}
                        type="button"
                        className={`btn-pixel ${active ? 'btn-red' : ''}`}
                        onClick={() =>
                          setSelectedAreas((prev) =>
                            prev.includes(area)
                              ? prev.filter((x) => x !== area)
                              : prev.length >= maxNeed
                                ? [prev[1], area].filter(Boolean) as AreaId[]
                                : [...prev, area]
                          )
                        }
                      >
                        {area}
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" className="btn-pixel" onClick={() => { setSelectedAreas([]); onCancelPendingTarget(); }}>
                    ANNULLA
                  </button>
                  <button
                    type="button"
                    className="btn-pixel btn-red"
                    disabled={selectedAreas.length !== maxNeed}
                    onClick={() => {
                      onDispatch({ type: 'RED_USA_K1', cardId: card.id, targetAreas: selectedAreas });
                      setSelectedAreas([]);
                      onCancelPendingTarget();
                    }}
                  >
                    ESEGUI SCANSIONE
                  </button>
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                {matchingActions.map((act, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="btn-pixel btn-red"
                    style={{ flex: 1 }}
                    onClick={() => {
                      onDispatch(act);
                      onCancelPendingTarget();
                    }}
                  >
                    {act.targetAreas?.join(', ') || 'ESEGUI'}
                  </button>
                ))}
                <button type="button" className="btn-pixel" onClick={onCancelPendingTarget}>
                  ANNULLA
                </button>
              </div>
            )}
          </div>
        </div>
      );
    }

    // Blue card target picker
    const cid = pendingTargetAction.cardId;
    const b = BLUE_CARDS[cid];

    return (
      <div className="modal-backdrop">
        <div className="pixel-box-blue modal-card" style={{ maxWidth: 620 }}>
          <h2 style={{ margin: '0 0 8px', color: 'var(--blue-neon)', fontSize: '1rem' }}>
            {b.name} — SCEGLI BERSAGLIO
          </h2>

          {b.closes.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {(matchingActions as Extract<GameAction, { type: 'BLUE_GIOCA_CARTA' }>[]).map((act, idx) => {
                const vid = vista.superficie[act.targetArea!].vulnId;
                const vName = vid && vid !== 'SAFE' ? VULNS_BY_SIM_ID[vid]?.name ?? vid : '';
                return (
                  <button
                    key={idx}
                    type="button"
                    className="btn-pixel btn-blue"
                    onClick={() => {
                      onDispatch(act);
                      onCancelPendingTarget();
                    }}
                  >
                    Ripara {act.targetArea}{vName ? ` (${vName})` : ''}
                  </button>
                );
              })}
            </div>
          )}

          {b.va > 0 && (() => {
            const unknown = AREAS.filter((a) => !vista.superficie[a].vistaDalBlue);
            const need = Math.min(b.va, unknown.length);
            return (
              <>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Seleziona {need} aree da analizzare ([Vista] indica le aree già controllate dall'attaccante):
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {unknown.map((area) => {
                    const active = selectedAreas.includes(area);
                    return (
                      <button
                        key={area}
                        type="button"
                        className={`btn-pixel ${active ? 'btn-green' : 'btn-blue'}`}
                        onClick={() =>
                          setSelectedAreas((prev) =>
                            prev.includes(area)
                              ? prev.filter((x) => x !== area)
                              : prev.length >= need
                                ? [...prev.slice(1), area]
                                : [...prev, area]
                          )
                        }
                      >
                        {area} {vista.superficie[area].cubettoRosso ? '[VISTA]' : ''}
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
                  <button type="button" className="btn-pixel" onClick={() => { setSelectedAreas([]); onCancelPendingTarget(); }}>
                    ANNULLA
                  </button>
                  <button
                    type="button"
                    className="btn-pixel btn-blue"
                    disabled={selectedAreas.length !== need}
                    onClick={() => {
                      onDispatch({
                        type: 'BLUE_GIOCA_CARTA',
                        handIndex: pendingTargetAction.handIndex,
                        targetAreas: selectedAreas,
                      });
                      setSelectedAreas([]);
                      onCancelPendingTarget();
                    }}
                  >
                    ANALIZZA
                  </button>
                </div>
              </>
            );
          })()}

          {b.ti && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {(matchingActions as Extract<GameAction, { type: 'BLUE_GIOCA_CARTA' }>[]).map((act, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="btn-pixel btn-blue"
                  onClick={() => {
                    onDispatch(act);
                    onCancelPendingTarget();
                  }}
                >
                  Guarda Fase {act.targetPile} · {PHASE_LABEL[act.targetPile!]} ({vista.red.mazziCount[act.targetPile!]} carte)
                </button>
              ))}
            </div>
          )}

          {b.hunt && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(matchingActions as Extract<GameAction, { type: 'BLUE_GIOCA_CARTA' }>[]).map((act, idx) => {
                const chainIdx = act.targetChainIndex!;
                return (
                  <button
                    key={idx}
                    type="button"
                    className="btn-pixel btn-blue"
                    onClick={() => {
                      onDispatch(act);
                      onCancelPendingTarget();
                    }}
                  >
                    Elimina la carta coperta n. {chainIdx + 1} della sequenza nemica
                  </button>
                );
              })}
            </div>
          )}

          {b.comms && (() => {
            const live = vista.pazienti.filter((p) => !p.uscito);
            const need = Math.min(2, live.length);
            return (
              <>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Seleziona fino a {need} pazienti a cui dare +1 Fiducia:
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                  {live.map((p) => {
                    const active = selectedPatients.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className={`btn-pixel ${active ? 'btn-green' : 'btn-blue'}`}
                        onClick={() =>
                          setSelectedPatients((prev) =>
                            prev.includes(p.id)
                              ? prev.filter((x) => x !== p.id)
                              : prev.length >= need
                                ? [...prev.slice(1), p.id]
                                : [...prev, p.id]
                          )
                        }
                      >
                        {p.shortName} (Fiducia {p.trust}, Valore {p.value})
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
                  <button type="button" className="btn-pixel" onClick={() => { setSelectedPatients([]); onCancelPendingTarget(); }}>
                    ANNULLA
                  </button>
                  <button
                    type="button"
                    className="btn-pixel btn-blue"
                    disabled={selectedPatients.length === 0}
                    onClick={() => {
                      onDispatch({
                        type: 'BLUE_GIOCA_CARTA',
                        handIndex: pendingTargetAction.handIndex,
                        targetPatientIds: selectedPatients,
                      });
                      setSelectedPatients([]);
                      onCancelPendingTarget();
                    }}
                  >
                    INVIA COMUNICAZIONE
                  </button>
                </div>
              </>
            );
          })()}

          {!b.va && !b.comms && (
            <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" className="btn-pixel" onClick={onCancelPendingTarget}>
                ANNULLA
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
};
