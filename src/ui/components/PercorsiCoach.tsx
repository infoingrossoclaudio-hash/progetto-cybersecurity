import React, { useMemo } from 'react';
import { BLUE_CARDS, RED_CARDS } from '../../engine/data';
import { CONDIZIONI } from '../../engine/condizioni';
import { Percorso, pianificaPercorsi, pianoBlue } from '../../engine/planner';
import { GameAction, GameVista } from '../../engine/types';

/** Profilo della clinica: punti forti e deboli noti a chi guarda. */
export const ProfiloClinica: React.FC<{ vista: GameVista }> = ({ vista }) => {
  const isRed = vista.viewer === 'Red';
  const note = vista.condizioni ?? [];
  return (
    <div style={{ padding: '7px 10px', borderRadius: 5, background: 'rgba(15, 22, 34, 0.6)', border: '1px solid var(--border-subtle)' }}>
      <div style={{ fontSize: '0.66rem', fontWeight: 800, letterSpacing: '0.05em', color: '#c9d1d9', marginBottom: 4 }}>
        PROFILO DELLA CLINICA {isRed ? '(QUELLO CHE HAI SCOPERTO)' : '(LA TUA CLINICA)'}
      </div>
      {note.length === 0 && (
        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
          Ancora nulla. La ricognizione (OSINT, scansioni, telefonate) rivela punti forti e deboli della clinica.
        </div>
      )}
      {note.map((id) => {
        const d = CONDIZIONI[id];
        const forte = d.tipo === 'forte';
        return (
          <div key={id} style={{ fontSize: '0.7rem', lineHeight: 1.35, marginTop: 3 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6rem', fontWeight: 800, color: forte ? '#79c0ff' : '#ff7b72', marginRight: 6 }}>
              {forte ? 'FORTE' : 'DEBOLE'}
            </span>
            <strong>{d.nome}</strong>
            <span style={{ color: 'var(--text-secondary)' }}> — {d.effetto}</span>
          </div>
        );
      })}
      {isRed && vista.condizioniNascoste > 0 && (
        <div style={{ fontSize: '0.64rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginTop: 4 }}>
          {vista.condizioniNascoste} {vista.condizioniNascoste === 1 ? 'caratteristica ancora da scoprire' : 'caratteristiche ancora da scoprire'}
        </div>
      )}
    </div>
  );
};

/** Azione legale che corrisponde al prossimo passo da fare nel percorso (se si può fare adesso). */
export function azionePerPasso(p: Percorso | null, legal: GameAction[]): GameAction | null {
  const passo = p?.passi.find((x) => !x.fatto);
  if (!passo) return null;
  return (
    legal.find((a) => (a.type === 'RED_USA_K1' || a.type === 'RED_COMPRA') && a.cardId === passo.cardId) ?? null
  );
}

const PercorsoBox: React.FC<{
  titolo: string;
  colore: string;
  percorso: Percorso;
  perBlue: boolean;
  sceltoDaLlm: boolean;
  azioneProssima: GameAction | null;
  onEvidenzia?: (a: GameAction) => void;
}> = ({ titolo, colore, percorso, perBlue, sceltoDaLlm, azioneProssima, onEvidenzia }) => {
  const finale = RED_CARDS[percorso.obiettivo];
  const prossimo = percorso.passi.find((x) => !x.fatto);
  return (
    <div style={{ padding: '8px 10px', borderRadius: 5, background: 'rgba(15, 22, 34, 0.8)', borderLeft: `3px solid ${colore}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        <div style={{ fontSize: '0.68rem', fontWeight: 800, color: colore, letterSpacing: '0.04em' }}>
          {titolo}
          {sceltoDaLlm && <span style={{ marginLeft: 6, color: '#3fb950', fontFamily: 'var(--font-mono)', fontSize: '0.58rem' }}>SCELTO DALL'LLM</span>}
        </div>
        {!perBlue && azioneProssima && onEvidenzia && (
          <button
            type="button"
            className="btn-pixel"
            style={{ padding: '2px 7px', fontSize: '0.6rem' }}
            title="Evidenzia nella mano il prossimo passo di questo percorso"
            onClick={() => onEvidenzia(azioneProssima)}
          >
            EVIDENZIA PASSO
          </button>
        )}
      </div>
      <div style={{ fontSize: '0.66rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', margin: '2px 0 5px' }}>
        Obiettivo {finale.id} {finale.name} · {percorso.puntiObiettivo} pt · ~{percorso.roundStimati} round · {percorso.costoRestante} risorse · rischio {percorso.rischio}
      </div>
      <ol style={{ margin: 0, paddingLeft: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 3 }}>
        {percorso.passi.map((p) => {
          const isNext = p === prossimo;
          return (
            <li
              key={p.cardId}
              style={{
                fontSize: '0.7rem',
                lineHeight: 1.3,
                opacity: p.fatto ? 0.5 : 1,
                paddingLeft: 6,
                borderLeft: isNext ? `2px solid ${colore}` : '2px solid transparent',
              }}
            >
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.62rem', color: '#8b949e', marginRight: 5 }}>K{p.fase}</span>
              <strong>{p.nome}</strong>
              {p.forza !== null && p.categoria && (
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.62rem', color: '#c9d1d9' }}> {p.categoria} {p.forza}</span>
              )}
              {p.fatto && <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.58rem', marginLeft: 5 }}>FATTO</span>}
              {isNext && !perBlue && <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.58rem', marginLeft: 5, color: colore }}>PROSSIMO</span>}
              {perBlue && !p.fatto && p.fase >= 3 && (
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.58rem', marginLeft: 5, color: p.copertoDa ? '#3fb950' : '#ff7b72' }}>
                  {p.copertoDa ? `COPERTO: ${p.copertoDa}` : 'SCOPERTO'}
                </span>
              )}
              {p.note.length > 0 && !p.fatto && (
                <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>{p.note.join(' · ')}</div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
};

/** Percorsi della Kill Chain calcolati sul momento (anche senza LLM). */
export const PercorsiCoach: React.FC<{
  vista: GameVista;
  legal: GameAction[];
  /** Lettera del percorso scelto dall'LLM ('A' | 'B'), se c'è. */
  sceltaLlm?: 'A' | 'B' | null;
  onEvidenzia?: (a: GameAction) => void;
}> = ({ vista, legal, sceltaLlm = null, onEvidenzia }) => {
  const perBlue = vista.viewer === 'Blue';
  const { principale, alternativo } = useMemo(() => pianificaPercorsi(vista), [vista]);
  const piano = useMemo(() => (perBlue ? pianoBlue(vista, principale) : null), [perBlue, vista, principale]);

  if (!principale) {
    return (
      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
        Nessun percorso completo verso un'azione finale con le informazioni attuali: serve altra ricognizione.
      </div>
    );
  }

  const azioneBlue: GameAction | null = (() => {
    if (!piano?.cartaConsigliata) return null;
    const idx = (vista.blue.mano ?? []).indexOf(piano.cartaConsigliata);
    return legal.find((a) => a.type === 'BLUE_GIOCA_CARTA' && a.handIndex === idx) ?? null;
  })();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
      <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
        {perBlue
          ? 'Le Kill Chain più probabili del Red da qui in avanti, con le tue difese già schierate.'
          : 'Due Kill Chain complete da qui a un\'azione finale. L\'alternativa entra da un\'altra parte: se la prima viene fermata, hai già il piano B.'}
      </div>
      <PercorsoBox
        titolo={perBlue ? 'KILL CHAIN PIÙ PROBABILE DEL RED' : 'PERCORSO A'}
        colore={perBlue ? '#ff7b72' : '#ff7b72'}
        percorso={principale}
        perBlue={perBlue}
        sceltoDaLlm={sceltaLlm === 'A'}
        azioneProssima={azionePerPasso(principale, legal)}
        onEvidenzia={onEvidenzia}
      />
      {alternativo && (
        <PercorsoBox
          titolo={perBlue ? 'KILL CHAIN ALTERNATIVA DEL RED' : 'PERCORSO B (ALTERNATIVA)'}
          colore="#d29922"
          percorso={alternativo}
          perBlue={perBlue}
          sceltoDaLlm={sceltaLlm === 'B'}
          azioneProssima={azionePerPasso(alternativo, legal)}
          onEvidenzia={onEvidenzia}
        />
      )}
      {perBlue && piano && (
        <div style={{ padding: '7px 10px', borderRadius: 5, background: 'rgba(15, 22, 34, 0.6)', borderLeft: '3px solid #2f6ea5', fontSize: '0.71rem', lineHeight: 1.4 }}>
          {piano.passoDaFermare ? (
            <>
              <strong style={{ color: '#79c0ff' }}>Dove fermarlo: </strong>
              {piano.passoDaFermare.nome} ({piano.passoDaFermare.categoria} {piano.passoDaFermare.forza}).{' '}
              {piano.cartaConsigliata
                ? `In mano hai ${BLUE_CARDS[piano.cartaConsigliata].name} (${BLUE_CARDS[piano.cartaConsigliata].categoria} ${BLUE_CARDS[piano.cartaConsigliata].score}).`
                : `Non hai in mano una difesa ${piano.passoDaFermare.categoria} abbastanza forte: considera un supporto o una carta di risposta.`}
              {azioneBlue && onEvidenzia && (
                <button
                  type="button"
                  className="btn-pixel"
                  style={{ padding: '2px 7px', fontSize: '0.6rem', marginLeft: 6 }}
                  onClick={() => onEvidenzia(azioneBlue)}
                >
                  EVIDENZIA CARTA
                </button>
              )}
            </>
          ) : (
            <span>Il percorso previsto è già coperto dalle tue difese in ogni passo d'attacco.</span>
          )}
        </div>
      )}
    </div>
  );
};
