import React, { useMemo, useState } from 'react';
import { BLUE_CARDS, RED_CARDS } from '../../engine/data';
import { MITRE_BLUE, TATTICHE, tecnichePerTattica, urlMitigazione, urlTecnica } from '../../engine/mitre';
import type { GameVista } from '../../engine/types';
import { statoTecniche, StatoTecnica } from '../mitreStato';

/**
 * Scheda MITRE ATT&CK: le tecniche reali dietro alle carte, colorate in base a cosa è successo in partita.
 */

const ETICHETTA: Record<StatoTecnica, string> = { riuscita: 'RIUSCITA', fermata: 'FERMATA', nessuna: '' };

export const MitrePanel: React.FC<{ vista: GameVista }> = ({ vista }) => {
  const [matrice, setMatrice] = useState(false);
  const perTattica = useMemo(() => tecnichePerTattica(), []);
  const stato = statoTecniche(vista);
  const usate = Object.keys(stato).length;
  const mitigazioni = vista.blue.slot
    .filter((s) => s.id)
    .flatMap((s) => (MITRE_BLUE[s.id!]?.mitigazioni ?? []).map((m) => ({ m, carta: s.id! })));

  return (
    <div className="mitre-panel">
      <div className="mitre-head">
        <strong>MITRE ATT&amp;CK</strong>
        <button type="button" className="btn-pixel" onClick={() => setMatrice(true)}>
          MATRICE COMPLETA
        </button>
      </div>
      <p className="mitre-intro">
        ATT&amp;CK è il catalogo mondiale delle tecniche usate dagli attaccanti veri, organizzate in <b>tattiche</b> (lo scopo) e{' '}
        <b>tecniche</b> (il modo). Ogni carta Red corrisponde a una tecnica.{' '}
        {vista.viewer === 'Blue' ? 'Vedi solo le tecniche degli attacchi che hanno toccato la clinica.' : ''}
      </p>
      <div className="mitre-legend">
        <span className="mt-chip mt-riuscita">riuscita</span>
        <span className="mt-chip mt-fermata">fermata dal Blue</span>
        <span className="mitre-count">{usate} tecniche viste in partita</span>
      </div>

      {TATTICHE.map((ta) => {
        const lista = perTattica[ta.id] ?? [];
        if (!lista.length) return null;
        return (
          <div key={ta.id} className="mitre-tactic">
            <div className="mitre-tactic-name" title={ta.spiega}>
              <span>{ta.it}</span>
              <span className="mitre-id">{ta.id}</span>
            </div>
            {lista.map(({ tecnica, carte }) => {
              const st = stato[tecnica.id]?.stato ?? 'nessuna';
              return (
                <a key={tecnica.id} className={`mitre-tech mt-${st}`} href={urlTecnica(tecnica.id)} target="_blank" rel="noreferrer" title={`Carte: ${carte.map((c) => RED_CARDS[c]?.name).join(', ')}`}>
                  <span className="mitre-id">{tecnica.id}</span>
                  <span className="mitre-tech-name">{tecnica.nome}</span>
                  {st !== 'nessuna' && <span className={`mt-chip mt-${st}`}>{ETICHETTA[st]}</span>}
                </a>
              );
            })}
          </div>
        );
      })}

      <div className="mitre-tactic">
        <div className="mitre-tactic-name">
          <span>Mitigazioni del Blue in campo</span>
        </div>
        {mitigazioni.length === 0 ? (
          <div className="mitre-empty">{vista.viewer === 'Blue' ? 'Nessuna difesa in campo.' : 'Nessuna difesa del Blue ancora scoperta.'}</div>
        ) : (
          mitigazioni.map(({ m, carta }, i) => (
            <a key={i} className="mitre-tech mt-mitig" href={urlMitigazione(m.id)} target="_blank" rel="noreferrer" title={BLUE_CARDS[carta]?.name}>
              <span className="mitre-id">{m.id}</span>
              <span className="mitre-tech-name">
                {m.nome} <span className="mitre-card">({BLUE_CARDS[carta]?.name})</span>
              </span>
            </a>
          ))
        )}
      </div>

      {matrice && <MitreMatrixModal vista={vista} onClose={() => setMatrice(false)} />}
    </div>
  );
};

/** La matrice a colonne, come sul sito di MITRE. */
export const MitreMatrixModal: React.FC<{ vista: GameVista; onClose: () => void }> = ({ vista, onClose }) => {
  const perTattica = useMemo(() => tecnichePerTattica(), []);
  const stato = statoTecniche(vista);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="mitre-matrix-card" onClick={(e) => e.stopPropagation()}>
        <div className="mitre-head">
          <strong>MATRICE MITRE ATT&amp;CK — LE TECNICHE DI BREACH</strong>
          <button type="button" className="btn-pixel btn-red" onClick={onClose}>
            CHIUDI
          </button>
        </div>
        <p className="mitre-intro">
          Ogni colonna è una tattica (lo scopo dell'attaccante), ogni riquadro una tecnica (il modo). Le colonne vuote sono tattiche che il gioco
          non simula. Clicca una tecnica per aprirne la scheda ufficiale su attack.mitre.org.
        </p>
        <div className="mitre-matrix">
          {TATTICHE.map((ta) => (
            <div key={ta.id} className="mitre-col">
              <div className="mitre-col-head" title={ta.spiega}>
                <b>{ta.nome}</b>
                <span>{ta.it}</span>
                <span className="mitre-id">{ta.id}</span>
              </div>
              {(perTattica[ta.id] ?? []).map(({ tecnica, carte }) => {
                const st = stato[tecnica.id]?.stato ?? 'nessuna';
                return (
                  <a key={tecnica.id} className={`mitre-cell mt-${st}`} href={urlTecnica(tecnica.id)} target="_blank" rel="noreferrer">
                    <span className="mitre-id">{tecnica.id}</span>
                    <span>{tecnica.nome.replace(/^.*?: /, '')}</span>
                    <span className="mitre-card">{carte.map((c) => RED_CARDS[c]?.name).join(' · ')}</span>
                  </a>
                );
              })}
              {!(perTattica[ta.id] ?? []).length && <div className="mitre-cell mitre-cell-vuota">non simulata</div>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
