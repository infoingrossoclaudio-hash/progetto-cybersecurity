import React, { useMemo, useState } from 'react';
import type { GameAction, GameVista, PlayerSide } from '../../engine/types';
import { calcolaGuida, TipoPasso } from '../killChainGuide';

/** Pannello laterale: a che fase della Kill Chain è l'attacco e quali sono i prossimi passi. */

const ETICHETTA: Record<TipoPasso, string> = {
  gioca: 'PUOI GIOCARE',
  pesca: 'DA PESCARE',
  bloccato: 'BLOCCATA',
  difendi: 'PREPARA',
  chiudi: 'CHIUDI',
  info: 'CONSIGLIO',
  allarme: 'ATTACCO',
};

interface Props {
  vista: GameVista;
  legal: GameAction[];
  viewerSide: PlayerSide;
}

export const KillChainGuide: React.FC<Props> = ({ vista, legal, viewerSide }) => {
  const guida = useMemo(() => calcolaGuida(vista, legal, viewerSide), [vista, legal, viewerSide]);
  const [aperta, setAperta] = useState<boolean>(() => {
    try {
      return localStorage.getItem('breach.kc.guida') !== 'chiusa';
    } catch {
      return true;
    }
  });
  const toggle = () =>
    setAperta((v) => {
      try {
        localStorage.setItem('breach.kc.guida', v ? 'chiusa' : 'aperta');
      } catch {
        /* ignore */
      }
      return !v;
    });

  const side = viewerSide === 'Red' ? 'red' : 'blue';

  return (
    <section className={`kc-guide kc-${side}`} data-tour="killchain" aria-label="Guida alla Kill Chain">
      <button type="button" className="kc-head" onClick={toggle} aria-expanded={aperta}>
        <span>KILL CHAIN</span>
        <span className="kc-toggle">{aperta ? '−' : '+'}</span>
      </button>

      <ol className="kc-steps">
        {guida.fasi.map((f) => (
          <li key={f.n} className={`kc-step kc-${f.stato}`} title={f.carte.length ? f.carte.join(', ') : f.stato === 'saltata' ? 'Fase saltata: il tuo Threat Agent parte più avanti' : undefined}>
            <span className="kc-dot">{f.stato === 'fatta' ? '✓' : f.stato === 'saltata' ? '–' : f.n}</span>
            <span className="kc-name">{f.nome}</span>
            {f.stato === 'attuale' && <span className="kc-tag">{viewerSide === 'Red' ? 'SEI QUI' : 'RED QUI'}</span>}
            {f.stato === 'prossima' && <span className="kc-tag kc-tag-next">DOPO</span>}
            {f.stato === 'saltata' && <span className="kc-tag kc-tag-skip">SALTATA</span>}
          </li>
        ))}
      </ol>

      {aperta && (
        <div className="kc-body">
          <div className="kc-title">{guida.titolo}</div>
          <div className="kc-sub">{guida.sottotitolo}</div>
          <div className="kc-next-label">{viewerSide === 'Red' ? 'PROSSIMI PASSI' : 'COSA FARE'}</div>
          <ul className="kc-passi">
            {guida.passi.map((p, i) => (
              <li key={i} className={`kc-passo kc-passo-${p.tipo}`}>
                <span className="kc-passo-tag">{ETICHETTA[p.tipo]}</span>
                <span className="kc-passo-text">{p.testo}</span>
                {p.dettaglio && <span className="kc-passo-det">{p.dettaglio}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
