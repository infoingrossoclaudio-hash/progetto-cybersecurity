import React, { useMemo, useState } from 'react';
import { BLUE_CARDS, RED_CARDS, VULNS_BY_SIM_ID } from '../../engine/data';
import { AREAS, AreaId, GameAction, GameVista } from '../../engine/types';
import { CardView } from './CardView';
import { IconAlert, IconShield } from './PixelIcons';
import { CAT_LABEL } from '../glossary';
import { KILL_CHAIN, realeCarta } from '../didattica';

/**
 * Finestre di scelta della v4:
 * 1. il Blue decide se usare una carta Risposta durante un attacco;
 * 2. il Blue sceglie quale falla chiudere o quale difesa sostituire;
 * 3. il Red sceglie su quale area puntare uno strumento di ricognizione.
 */

export type PendingTarget = { kind: 'blue_card'; handIndex: number; cardId: string } | { kind: 'k1'; cardId: string };

interface ActionModalsProps {
  vista: GameVista;
  legal: GameAction[];
  simplifiedMode?: boolean;
  recommendedAction?: GameAction | null;
  pendingTargetAction: PendingTarget | null;
  onCancelPendingTarget: () => void;
  onDispatch: (action: GameAction) => void;
}

export const ActionModals: React.FC<ActionModalsProps> = ({
  vista,
  legal,
  simplifiedMode = false,
  recommendedAction = null,
  pendingTargetAction,
  onCancelPendingTarget,
  onDispatch,
}) => {
  const [aree, setAree] = useState<AreaId[]>([]);
  const [dettagli, setDettagli] = useState(false);

  const blueOptions = useMemo(
    () =>
      pendingTargetAction?.kind === 'blue_card'
        ? legal.filter(
            (a): a is Extract<GameAction, { type: 'BLUE_GIOCA_CARTA' }> =>
              a.type === 'BLUE_GIOCA_CARTA' && a.handIndex === pendingTargetAction.handIndex
          )
        : [],
    [pendingTargetAction, legal]
  );

  /* ---------------- 1. Risposta del Blue a un attacco ---------------- */
  if (vista.fase === 'RISPOSTA_BLUE' && vista.attaccoInCorso && vista.viewer === 'Blue') {
    const atk = vista.attaccoInCorso;
    const c = RED_CARDS[atk.cardId];
    const opzioni = legal.filter((a): a is Extract<GameAction, { type: 'BLUE_RISPOSTA' }> => a.type === 'BLUE_RISPOSTA');
    const consigliata = simplifiedMode && recommendedAction?.type === 'BLUE_RISPOSTA' ? recommendedAction.handIndex : undefined;
    return (
      <div className="modal-backdrop">
        <div className="pixel-box-blue modal-card" style={{ maxWidth: 620 }}>
          <h2 className="pixel-title" style={{ margin: 0, color: 'var(--red-neon)', fontSize: '0.96rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <IconAlert size={16} /> ATTACCO IN ARRIVO
          </h2>
          <div style={{ display: 'flex', gap: 14, marginTop: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <CardView side="Red" cardId={c.id} size="normal" />
            <div style={{ flex: 1, minWidth: 220, fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="pixel-box" style={{ padding: 10 }}>
                <div>
                  <strong>{c.name}</strong>: attacco <strong>{CAT_LABEL[atk.categoria]}</strong> di forza <strong>{atk.punteggio}</strong>
                  {atk.xforceUsato && ' (con bonus +1)'}.
                </div>
                <div style={{ marginTop: 6 }}>
                  La tua difesa {CAT_LABEL[atk.categoria]} schierata arriva a <strong>{atk.difesa}</strong>:{' '}
                  <span style={{ color: 'var(--red-neon)' }}>da sola non basta.</span>
                </div>
                <div style={{ marginTop: 6 }}>Puoi aggiungere una carta Risposta della stessa categoria: la sua forza si somma.</div>
              </div>
              <button type="button" className="pp-accordion-btn" onClick={() => setDettagli((v) => !v)}>
                <span>COSA STA FACENDO IL RED</span>
                <span>{dettagli ? '▲' : '▼'}</span>
              </button>
              {dettagli && (
                <div className="real-box">
                  <span className="coach-label">FASE {c.phase}</span> {KILL_CHAIN[c.phase].nome}: {KILL_CHAIN[c.phase].spiega}
                  <div style={{ marginTop: 4 }}>{realeCarta('Red', c.id)}</div>
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
            {opzioni
              .filter((o) => o.handIndex !== null)
              .map((o) => {
                const id = vista.blue.mano![o.handIndex!];
                const b = BLUE_CARDS[id];
                const totale = atk.difesa > 0 ? atk.difesa + (b.score ?? 0) : (b.score ?? 0);
                return (
                  <button
                    key={o.handIndex}
                    type="button"
                    className={`btn-pixel btn-green ${consigliata === o.handIndex ? 'recommended-glow' : ''}`}
                    style={{ justifyContent: 'space-between', display: 'flex' }}
                    onClick={() => onDispatch(o)}
                  >
                    <span>
                      <IconShield size={12} /> Usa {b.name} (+{b.score})
                    </span>
                    <span>
                      difesa {totale} contro {atk.punteggio} · costa {b.cost}
                    </span>
                  </button>
                );
              })}
            <button type="button" className="btn-pixel btn-red" onClick={() => onDispatch({ type: 'BLUE_RISPOSTA', handIndex: null })}>
              Non usare carte: lascia passare l'attacco
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ---------------- 2. Bersaglio di una carta Blue ---------------- */
  if (pendingTargetAction?.kind === 'blue_card' && blueOptions.length > 0) {
    const b = BLUE_CARDS[pendingTargetAction.cardId];
    const sostituzione = blueOptions.some((o) => o.sostituisciSlotUid);
    return (
      <div className="modal-backdrop" onClick={onCancelPendingTarget}>
        <div className="pixel-box-blue modal-card" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
          <h2 className="pixel-title" style={{ margin: 0, fontSize: '0.96rem' }}>
            {sostituzione ? 'POSTI PIENI: QUALE DIFESA SOSTITUIRE?' : `${b.name.toUpperCase()}: QUALE FALLA CHIUDERE?`}
          </h2>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 6 }}>
            {sostituzione
              ? 'Puoi avere al massimo 5 carte in campo. La carta sostituita torna negli scarti.'
              : 'Puoi chiudere solo le falle che hai già scoperto.'}
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
            {blueOptions.map((o, i) => {
              let label = '';
              if (o.sostituisciSlotUid) {
                const id = vista.blue.slot.find((s) => s.uid === o.sostituisciSlotUid)?.id;
                const sb = id ? BLUE_CARDS[id] : null;
                label = sb ? `${sb.name}${sb.categoria ? ` (${CAT_LABEL[sb.categoria]}${sb.score ? ` ${sb.score}` : ''})` : ''}` : o.sostituisciSlotUid;
              } else if (o.targetArea) {
                const v = vista.superficie[o.targetArea].vulnId;
                label = `${o.targetArea}: ${v ? VULNS_BY_SIM_ID[v]?.name ?? v : '—'}`;
              }
              const isRecOption =
                simplifiedMode &&
                recommendedAction?.type === 'BLUE_GIOCA_CARTA' &&
                recommendedAction.handIndex === o.handIndex &&
                ((o.sostituisciSlotUid && recommendedAction.sostituisciSlotUid === o.sostituisciSlotUid) ||
                  (o.targetArea && recommendedAction.targetArea === o.targetArea));
              return (
                <button
                  key={i}
                  type="button"
                  className={`btn-pixel btn-blue ${isRecOption ? 'recommended-glow' : ''}`}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}
                  onClick={() => onDispatch(o)}
                >
                  <span>{label}</span>
                  {isRecOption && <span className="stamp-tag stamp-tag-green">CONSIGLIATA DA RIMUOVERE</span>}
                </button>
              );
            })}
          </div>
          <div style={{ textAlign: 'right', marginTop: 12 }}>
            <button type="button" className="btn-pixel" onClick={onCancelPendingTarget}>
              Annulla
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ---------------- 3. Area di uno strumento di ricognizione ---------------- */
  if (pendingTargetAction?.kind === 'k1') {
    const c = RED_CARDS[pendingTargetAction.cardId];
    const spec = Array.isArray(c.peek) ? c.peek : [];
    const scelte: AreaId[] = spec.includes('RETE|IOT') ? ['RETE', 'IOT'] : AREAS.filter((a) => !vista.superficie[a].vistaDalRed);
    const quante = spec.filter((x) => x === 'ANY').length || 1;
    const invia = (lista: AreaId[]) => onDispatch({ type: 'RED_USA_K1', cardId: c.id, targetAreas: lista });
    return (
      <div className="modal-backdrop" onClick={onCancelPendingTarget}>
        <div className="pixel-box-red modal-card" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
          <h2 className="pixel-title" style={{ margin: 0, fontSize: '0.96rem' }}>
            {c.name.toUpperCase()}: {quante > 1 ? `SCEGLI ${quante} AREE` : 'SCEGLI L\'AREA'}
          </h2>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 6 }}>
            Conviene puntare sulle aree che non conosci ancora.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 10 }}>
            {scelte.map((a) => {
              const on = aree.includes(a);
              const nota = vista.superficie[a].vistaDalRed;
              return (
                <button
                  key={a}
                  type="button"
                  className={`btn-pixel ${on ? 'btn-green' : 'btn-red'}`}
                  onClick={() => {
                    if (quante === 1) return invia([a]);
                    setAree((cur) => (cur.includes(a) ? cur.filter((x) => x !== a) : cur.length < quante ? [...cur, a] : cur));
                  }}
                >
                  {a}
                  {nota ? ' (già vista)' : ''}
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
            <button type="button" className="btn-pixel" onClick={onCancelPendingTarget}>
              Annulla
            </button>
            {quante > 1 && (
              <button type="button" className="btn-pixel btn-green" disabled={aree.length === 0} onClick={() => invia(aree)}>
                Avvia scansione
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
};
