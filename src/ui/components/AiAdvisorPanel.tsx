import React, { useEffect, useMemo, useState } from 'react';
import { BLUE_CARDS, RED_CARDS, THREAT_AGENTS_CONFIG } from '../../engine/data';
import { MITRE_BLUE, MITRE_RED } from '../../engine/mitre';
import { AREAS, GameAction, GameVista, PlayerSide } from '../../engine/types';
import { spiegaMossa } from '../didattica';
import { percorsoInBreve, pianificaPercorsi } from '../../engine/planner';
import { PercorsiCoach, ProfiloClinica } from './PercorsiCoach';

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

interface AiAdvisorPanelProps {
  vista: GameVista;
  legal: GameAction[];
  viewerSide: PlayerSide;
  recommendedAction: GameAction | null;
  onLlmRecommendation?: (action: GameAction | null) => void;
  onApplyAction?: (action: GameAction) => void;
  /** Mossa che l'AI Coach sta evidenziando ora nella mano (null = consiglio del motore). */
  highlightedAction?: GameAction | null;
}

function sameAction(a: GameAction | null | undefined, b: GameAction | null | undefined): boolean {
  return Boolean(a && b && JSON.stringify(a) === JSON.stringify(b));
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
  }
}

function buildLocalFallback(
  vista: GameVista,
  legal: GameAction[],
  viewerSide: PlayerSide,
  recommendedAction: GameAction | null
): AiAdvice {
  const nonEnd = legal.filter((a) => a.type !== 'RED_TERMINA_TURNO' && a.type !== 'BLUE_TERMINA_TURNO');
  const mainAct = recommendedAction ?? nonEnd[0] ?? legal[0];
  const altAct = nonEnd.find((a) => a !== mainAct) ?? legal[legal.length - 1];
  const mainSp = mainAct ? spiegaMossa(vista, mainAct) : null;
  const altSp = altAct ? spiegaMossa(vista, altAct) : null;

  return {
    strategia_principale: {
      titolo: mainSp?.titolo ?? 'Consiglio principale',
      mossa: mainAct ? formatActionLabel(mainAct, vista) : 'Passa il turno',
      spiegazione: mainSp?.perche[0] ?? 'Ottimizza risorse e avanzamento nella fase attuale.',
    },
    strategia_alternativa: {
      titolo: altSp?.titolo ?? 'Piano B alternativo',
      mossa: altAct ? formatActionLabel(altAct, vista) : 'Conserva risorse per il prossimo round',
      spiegazione:
        altSp?.perche[0] ??
        (viewerSide === 'Red'
          ? 'In alternativa conserva risorse per concatenare più fasi della Kill Chain al turno successivo.'
          : 'In alternativa risparmia budget per una risposta rapida o una patch mirata sull’area più esposta.'),
    },
    rischio_avversario:
      viewerSide === 'Red'
        ? 'Blue può schierare difese preventive o attivare una carta di rilevamento/contenimento sulle aree scoperte.'
        : 'Red cercherà di avanzare nella Cyber Kill Chain sfruttando le aree con falle non ancora chiuse.',
    mitre: viewerSide === 'Red' ? 'TA0043 / TA0001 (Kill Chain K1–K7)' : 'M1030 / M1051 (Difesa in profondità)',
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

export const AiAdvisorPanel: React.FC<AiAdvisorPanelProps> = ({
  vista,
  legal,
  viewerSide,
  recommendedAction,
  onLlmRecommendation,
  onApplyAction,
  highlightedAction = null,
}) => {
  const isRed = viewerSide === 'Red';
  const [onlineModel, setOnlineModel] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [question, setQuestion] = useState('');
  const [advice, setAdvice] = useState<AiAdvice | null>(null);
  const [meta, setMeta] = useState<{ source: 'llm' | 'fallback'; model?: string; elapsedSec?: number; note?: string } | null>(null);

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
    const timer = window.setTimeout(() => ctrl.abort(), 3000);
    fetch(aiUrl, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { ok?: boolean; model?: string } | null) => {
        if (!active) return;
        setOnlineModel(j?.ok ? j.model ?? 'qwen2.5:0.5b' : null);
      })
      .catch(() => {
        if (active) setOnlineModel(null);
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

  const percorsi = useMemo(() => pianificaPercorsi(vista), [vista]);

  const askLlm = async () => {
    setLoading(true);
    const agentCfg = THREAT_AGENTS_CONFIG[vista.threatAgent];
    const aree = AREAS.map((id) => {
      const a = vista.superficie[id];
      const stato = a.chiusa ? 'CHIUSA/PROTETTA' : a.vulnId ? `SCOPERTA (${a.vulnId})` : 'coperta';
      return `${id}: ${stato}`;
    }).join(' | ');

    // Metti sempre la mossa consigliata del motore come prima opzione seguita da carte distinte
    const orderedLegal: GameAction[] = [];
    const seenCids = new Set<string>();
    const pushIfNew = (a: GameAction | null) => {
      if (!a) return;
      if (a.type === 'RED_TERMINA_TURNO' || a.type === 'BLUE_TERMINA_TURNO') return;
      const cid = cardIdOfAction(a, vista) ?? a.type;
      if (seenCids.has(cid)) return;
      seenCids.add(cid);
      orderedLegal.push(a);
    };
    pushIfNew(recommendedAction);
    for (const a of legal) pushIfNew(a);
    if (!orderedLegal.length && legal.length) orderedLegal.push(legal[0]);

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
      difeseAttive: vista.blue.slot.filter((s) => s.id).map((s) => `${s.id} ${BLUE_CARDS[s.id!]?.name ?? ''}`),
      mano: (vista.blue.mano ?? []).map((id) => `${id} ${BLUE_CARDS[id]?.name ?? ''}`),
      aree,
      mosseLegali: orderedLegal.map((a) => formatActionLabel(a, vista)),
      mossaEuristica: recommendedAction ? formatActionLabel(recommendedAction, vista) : '',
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
        error?: string;
      };
      if (!res.ok || !json.ok || !json.advice) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setOnlineModel(json.model ?? 'qwen2.5:0.5b');
      setAdvice(json.advice);
      const matched = matchAdviceToLegal(json.advice.strategia_principale?.mossa, legal, vista);
      onLlmRecommendation?.(matched ?? recommendedAction);
      setMeta({ source: 'llm', model: json.model ?? 'qwen2.5:0.5b', elapsedSec: json.elapsedSec });
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'errore di rete';
      const fb = buildLocalFallback(vista, legal, viewerSide, recommendedAction);
      setAdvice(fb);
      // Fallback: niente override, resta evidenziata la carta consigliata dal motore
      onLlmRecommendation?.(null);
      setMeta({
        source: 'fallback',
        note: `Fallback locale (${reason}) — riprova tra pochi secondi.`,
      });
    } finally {
      setLoading(false);
    }
  };

  const mainMatchedAction = advice ? matchAdviceToLegal(advice.strategia_principale?.mossa, legal, vista) : null;
  const altMatchedAction = advice ? matchAdviceToLegal(advice.strategia_alternativa?.mossa, legal, vista) : null;

  const accent = isRed ? '#ff7b72' : '#79c0ff';
  const borderAccent = isRed ? '#b93832' : '#2f6ea5';

  return (
    <div className="pixel-box" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 9 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <strong style={{ fontSize: '0.8rem', color: accent }}>
          {isRed ? 'AI RED TEAM · STRATEGA LLM' : 'AI BLUE TEAM · STRATEGA SOC LLM'}
        </strong>
        <span
          style={{
            fontSize: '0.66rem',
            fontFamily: 'var(--font-mono)',
            padding: '2px 6px',
            borderRadius: 4,
            background: onlineModel ? 'rgba(46, 160, 67, 0.2)' : 'rgba(139, 148, 158, 0.18)',
            color: onlineModel ? '#3fb950' : '#9aa4af',
            border: `1px solid ${onlineModel ? '#2ea043' : '#444c56'}`,
          }}
        >
          {checking ? 'verifica LLM...' : onlineModel ? `● Ollama ${onlineModel}` : '○ Fallback locale'}
        </span>
      </div>

      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
        Analizza lo stato attuale del Round {vista.round} ({isRed ? `Risorse ${vista.red.risorse}` : `Budget ${vista.blue.budget}`}) con un <strong>LLM locale sulla VM</strong> e propone strategia principale + piano B alternativo.
      </div>

      <ProfiloClinica vista={vista} />

      <PercorsiCoach
        vista={vista}
        legal={legal}
        sceltaLlm={advice?.percorso?.scelta ?? null}
        onEvidenzia={onLlmRecommendation ? (a) => onLlmRecommendation(a) : undefined}
      />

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
              {advice.strategia_principale?.spiegazione}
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
              {advice.strategia_alternativa?.spiegazione}
            </div>
          </div>

          {advice.percorso && (
            <div style={{ padding: '7px 10px', borderRadius: 5, background: 'rgba(15, 22, 34, 0.5)', border: '1px solid var(--border-subtle)', fontSize: '0.72rem', lineHeight: 1.4 }}>
              <strong style={{ color: '#c9d1d9' }}>
                {isRed ? `Kill Chain consigliata: percorso ${advice.percorso.scelta}` : `Kill Chain da presidiare: ${advice.percorso.scelta === 'A' ? 'la più probabile' : "l'alternativa"}`}
              </strong>{' '}
              — {advice.percorso.spiegazione}
            </div>
          )}

          <div style={{ padding: '7px 10px', borderRadius: 5, background: 'rgba(15, 22, 34, 0.5)', border: '1px solid var(--border-subtle)', fontSize: '0.72rem', lineHeight: 1.4 }}>
            <strong style={{ color: '#c9d1d9' }}>Contromossa avversario:</strong> {advice.rischio_avversario}
            {advice.mitre && (
              <div style={{ marginTop: 4, fontFamily: 'var(--font-mono)', fontSize: '0.66rem', color: '#8b949e' }}>
                MITRE ATT&amp;CK: {advice.mitre}
              </div>
            )}
          </div>

          {meta && (
            <div style={{ fontSize: '0.64rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
              {meta.source === 'llm'
                ? `Generato dal modello locale ${meta.model} su VM Google Cloud in ${meta.elapsedSec ?? '?'}s`
                : meta.note}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
