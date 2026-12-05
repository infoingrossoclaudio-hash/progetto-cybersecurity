import React, { useMemo } from 'react';
import { BLUE_CARDS, RED_CARDS } from '../../engine/data';
import { CONDIZIONI } from '../../engine/condizioni';
import { Percorso, pianificaPercorsi, pianoDifesaMultiplo } from '../../engine/planner';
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
  highlightedAction?: GameAction | null;
  onEvidenzia?: (a: GameAction) => void;
  onApplica?: (a: GameAction) => void;
}> = ({ titolo, colore, percorso, perBlue, sceltoDaLlm, azioneProssima, highlightedAction, onEvidenzia, onApplica }) => {
  const finale = RED_CARDS[percorso.obiettivo];
  const prossimo = percorso.passi.find((x) => !x.fatto);
  const isHighlighted = Boolean(
    azioneProssima &&
      highlightedAction &&
      azioneProssima.type === highlightedAction.type &&
      ('cardId' in azioneProssima && 'cardId' in highlightedAction ? azioneProssima.cardId === highlightedAction.cardId : false)
  );
  return (
    <div style={{ padding: '8px 10px', borderRadius: 5, background: 'rgba(15, 22, 34, 0.8)', borderLeft: `3px solid ${colore}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <div style={{ fontSize: '0.68rem', fontWeight: 800, color: colore, letterSpacing: '0.04em' }}>
          {titolo}
          {sceltoDaLlm && <span style={{ marginLeft: 6, color: '#3fb950', fontFamily: 'var(--font-mono)', fontSize: '0.58rem' }}>SCELTO DALL&apos;LLM</span>}
          {percorso.guidatoDaHexStrike && percorso.guidatoDaHexStrike.length > 0 && (
            <span
              title="Percorso prioritizzato in base all'analisi reale di HexStrike AI su bersaglio"
              style={{
                marginLeft: 6,
                padding: '1px 5px',
                borderRadius: 3,
                background: 'rgba(218, 54, 51, 0.2)',
                border: '1px solid rgba(248, 81, 73, 0.5)',
                color: '#ff9b93',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.56rem',
              }}
            >
              HEXSTRIKE: {percorso.guidatoDaHexStrike.join(', ')}
            </span>
          )}
        </div>
        {!perBlue && azioneProssima && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {isHighlighted && (
              <span style={{ fontSize: '0.58rem', fontFamily: 'var(--font-mono)', color: '#3fb950' }}>IN EVIDENZA</span>
            )}
            {onEvidenzia && !isHighlighted && (
              <button
                type="button"
                className="btn-pixel"
                style={{ padding: '2px 7px', fontSize: '0.6rem' }}
                title="Evidenzia nella mano il prossimo passo di questo percorso"
                onClick={() => onEvidenzia(azioneProssima)}
              >
                EVIDENZIA
              </button>
            )}
            {onApplica && (
              <button
                type="button"
                className="btn-pixel btn-green"
                style={{ padding: '2px 7px', fontSize: '0.6rem' }}
                title="Gioca subito il prossimo passo di questo percorso"
                onClick={() => onApplica(azioneProssima)}
              >
                APPLICA
              </button>
            )}
          </div>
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
  /** Tool reali suggeriti da HexStrike AI su bersaglio per orientare il ranking dei percorsi. */
  hexStrikeTools?: readonly string[];
  highlightedAction?: GameAction | null;
  onEvidenzia?: (a: GameAction) => void;
  onApplica?: (a: GameAction) => void;
}> = ({ vista, legal, sceltaLlm = null, hexStrikeTools, highlightedAction = null, onEvidenzia, onApplica }) => {
  const perBlue = vista.viewer === 'Blue';
  const { principale, alternativo } = useMemo(() => pianificaPercorsi(vista, hexStrikeTools), [vista, hexStrikeTools]);
  const difeseConsigliate = useMemo(
    () => (perBlue ? pianoDifesaMultiplo(vista, principale, alternativo) : []),
    [perBlue, vista, principale, alternativo]
  );

  if (!principale) {
    return (
      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
        Nessun percorso completo verso un&apos;azione finale con le informazioni attuali: serve altra ricognizione.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
      <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
        {perBlue
          ? 'Le Kill Chain più probabili del Red da qui in avanti e il path di difesa prioritario.'
          : 'Due Kill Chain complete da qui a un\'azione finale. La mossa consigliata segue sempre il prossimo passo del Percorso A.'}
      </div>
      <PercorsoBox
        titolo={perBlue ? 'KILL CHAIN PIÙ PROBABILE DEL RED' : 'PERCORSO A'}
        colore="#ff7b72"
        percorso={principale}
        perBlue={perBlue}
        sceltoDaLlm={sceltaLlm === 'A'}
        azioneProssima={azionePerPasso(principale, legal)}
        highlightedAction={highlightedAction}
        onEvidenzia={onEvidenzia}
        onApplica={onApplica}
      />
      {alternativo && (
        <PercorsoBox
          titolo={perBlue ? 'KILL CHAIN ALTERNATIVA DEL RED' : 'PERCORSO B (ALTERNATIVA)'}
          colore="#d29922"
          percorso={alternativo}
          perBlue={perBlue}
          sceltoDaLlm={sceltaLlm === 'B'}
          azioneProssima={azionePerPasso(alternativo, legal)}
          highlightedAction={highlightedAction}
          onEvidenzia={onEvidenzia}
          onApplica={onApplica}
        />
      )}
      {perBlue && (
        <div
          style={{
            padding: '9px 10px',
            borderRadius: 6,
            background: 'rgba(20, 42, 72, 0.72)',
            border: '1px solid #388bfd',
            borderLeft: '4px solid #58a6ff',
            fontSize: '0.71rem',
            lineHeight: 1.4,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <strong style={{ color: '#79c0ff', fontSize: '0.72rem', letterSpacing: '0.04em' }}>
              PATH DI DIFESA CONSIGLIATO ({difeseConsigliate.length})
            </strong>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.58rem', color: '#a5d6ff' }}>
              PRIORITÀ SOC
            </span>
          </div>
          {difeseConsigliate.length === 0 ? (
            <span style={{ color: '#c9d1d9' }}>
              I percorsi previsti sono già coperti dalle tue difese in ogni passo d&apos;attacco.
            </span>
          ) : (
            <ol style={{ margin: 0, paddingLeft: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 5 }}>
              {difeseConsigliate.map((d, idx) => {
                const handIdx = d.cartaInMano ? (vista.blue.mano ?? []).indexOf(d.cartaInMano) : -1;
                const azione =
                  handIdx >= 0
                    ? legal.find((a) => a.type === 'BLUE_GIOCA_CARTA' && a.handIndex === handIdx) ?? null
                    : null;
                const cardInfo = d.cartaInMano ? BLUE_CARDS[d.cartaInMano] : null;
                const isHl = Boolean(
                  azione &&
                    highlightedAction?.type === 'BLUE_GIOCA_CARTA' &&
                    highlightedAction.handIndex === handIdx
                );
                return (
                  <li
                    key={`${d.passo.cardId}-${idx}`}
                    style={{
                      padding: '5px 7px',
                      borderRadius: 4,
                      background: 'rgba(13, 17, 23, 0.65)',
                      border: '1px solid rgba(88, 166, 255, 0.25)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span>
                        <strong style={{ color: '#79c0ff', fontFamily: 'var(--font-mono)', fontSize: '0.64rem', marginRight: 5 }}>
                          #{idx + 1} · {d.passo.categoria} ≥{d.passo.forza}
                        </strong>
                        <span style={{ color: '#e6edf3' }}>ferma {d.passo.nome}</span>
                        <span style={{ color: '#8b949e', fontSize: '0.62rem', marginLeft: 5 }}>(Path {d.percorso})</span>
                      </span>
                      {azione && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          {isHl && (
                            <span style={{ fontSize: '0.58rem', fontFamily: 'var(--font-mono)', color: '#3fb950' }}>
                              IN EVIDENZA
                            </span>
                          )}
                          {onEvidenzia && !isHl && (
                            <button
                              type="button"
                              className="btn-pixel"
                              style={{ padding: '2px 7px', fontSize: '0.6rem' }}
                              onClick={() => onEvidenzia(azione)}
                            >
                              EVIDENZIA
                            </button>
                          )}
                          {onApplica && (
                            <button
                              type="button"
                              className="btn-pixel btn-blue"
                              style={{ padding: '2px 7px', fontSize: '0.6rem' }}
                              onClick={() => onApplica(azione)}
                            >
                              APPLICA
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    <div style={{ fontSize: '0.65rem', color: cardInfo ? '#a5d6ff' : 'var(--text-muted)', marginTop: 2 }}>
                      {cardInfo
                        ? `In mano: ${cardInfo.id} ${cardInfo.name} (${cardInfo.categoria} ${cardInfo.score} · costo ${cardInfo.cost})`
                        : `Manca in mano una difesa ${d.passo.categoria} ≥${d.passo.forza}: valuta supporti o carte risposta.`}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </div>
  );
};
