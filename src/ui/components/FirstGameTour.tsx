import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import type { PlayerSide } from '../../engine/types';

/**
 * Tutorial guidato della prima partita: evidenzia una zona del tabellone alla volta
 * e spiega a cosa serve. Parte da solo la prima volta, si può riaprire dal pulsante
 * "Tutorial" in alto.
 */

export const TOUR_STORAGE_KEY = 'breach.tour.v1';

export type TourSide = PlayerSide | 'both';

export type TourStepId =
  | 'welcome'
  | 'scores'
  | 'turn'
  | 'coach'
  | 'killchain'
  | 'map'
  | 'red-chain'
  | 'recon'
  | 'blue-slots'
  | 'hand'
  | 'kali'
  | 'tabs'
  | 'guide'
  | 'done';

function storageKeyFor(side: PlayerSide): string {
  return `${TOUR_STORAGE_KEY}.${side}`;
}

export function tourGiaVisto(side: TourSide = 'both'): boolean {
  try {
    if (side === 'both') {
      return localStorage.getItem(storageKeyFor('Blue')) === 'done' && localStorage.getItem(storageKeyFor('Red')) === 'done';
    }
    return localStorage.getItem(storageKeyFor(side)) === 'done';
  } catch {
    return false;
  }
}

function segnaTourVisto(side: TourSide) {
  try {
    if (side === 'both') {
      localStorage.setItem(storageKeyFor('Blue'), 'done');
      localStorage.setItem(storageKeyFor('Red'), 'done');
    } else {
      localStorage.setItem(storageKeyFor(side), 'done');
    }
  } catch {
    /* ignore */
  }
}

interface Step {
  id: TourStepId;
  /** Selettore CSS della zona da evidenziare. Se manca o non è in pagina, il riquadro va al centro. */
  target?: string;
  titolo: string;
  testo: string[];
  /** Se presente, il passo compare solo per questa fazione. */
  solo?: PlayerSide;
  /** Righe aggiuntive diverse per Red e Blue. */
  extra?: Partial<Record<PlayerSide, string>>;
}

const PASSI: Step[] = [
  {
    id: 'welcome',
    titolo: 'Benvenuto in BREACH',
    testo: [
      'Clinica Santa Venera, 10 round. Il Red Team attacca, il Blue Team difende.',
      'Ogni carta è una tecnica vera di attacco o di difesa, e il terminale a destra ti mostra cosa succederebbe davvero su Kali Linux.',
      'Ti mostro le zone dello schermo una alla volta: ci vuole un minuto.',
    ],
  },
  {
    id: 'scores',
    target: '[data-tour="scores"]',
    titolo: 'Chi sta vincendo',
    testo: [
      'A sinistra il Fatturato della clinica: parte da 25 e scende a ogni attacco riuscito (o quando i pazienti perdono fiducia e lasciano la clinica). Se arriva a 0, vince il Red.',
      'A destra i punti Attacco: il Red li fa con le azioni finali sui dati. Se raggiunge l\'obiettivo del suo livello, vince.',
    ],
  },
  {
    id: 'turn',
    target: '[data-tour="turn"], .slim-hud-right',
    titolo: 'Di chi è il turno',
    testo: [
      'Qui leggi se è il turno dell\'avversario oppure, quando tocca a te, trovi il pulsante FINE TURNO.',
      'Quando hai finito le tue mosse nel round, premi FINE TURNO per passare la mano.',
    ],
  },
  {
    id: 'coach',
    target: '.coach-panel, [data-tour="coach"], .slim-hud-right',
    titolo: 'Il consiglio',
    testo: [
      'Nella modalità Guidata, quando tocca a te, il pulsante MOSSA CONSIGLIATA apre un suggerimento sotto la barra: APPLICA esegue la mossa, PERCHÉ? spiega il ragionamento.',
      'All\'inizio usala pure: è il modo più rapido per imparare.',
    ],
  },
  {
    id: 'killchain',
    target: '[data-tour="killchain"]',
    titolo: 'La tua bussola: la Kill Chain',
    testo: [
      'Ogni attacco vero segue 7 fasi, dalla ricognizione al danno finale. Questo pannello ti dice sempre a che fase è l\'attacco e cosa viene dopo.',
      'Nella scheda FASI KILLCHAIN a destra trovi i prossimi passi concreti: quali carte puoi usare adesso e, per quelle bloccate, cosa ti manca.',
    ],
    extra: {
      Red: 'Se non sai cosa fare, guarda lì: ti dice la mossa successiva e perché.',
      Blue: 'Tu vedi le fasi che il Red ha già percorso: così sai quali attacchi aspettarti e quali difese preparare.',
    },
  },
  {
    id: 'map',
    target: '.plague-map-panel',
    titolo: 'La rete della clinica',
    testo: [
      'Sei aree: Web, Rete, Persone, Fisico, Fornitori, IoT. Ognuna nasconde una falla oppure una configurazione sicura.',
      'Il Red le scopre con la ricognizione, il Blue con audit e pentest. Una falla chiusa non si può più sfruttare.',
    ],
  },
  {
    id: 'red-chain',
    target: '.board-half-red',
    titolo: 'Il tuo arsenale',
    solo: 'Red',
    testo: [
      'Risorse: quanto puoi spendere in questo round (ne conservi al massimo 2 per il round dopo).',
      'La Catena è la tua Kill Chain: ogni carta riuscita resta lì e sblocca le fasi successive.',
    ],
  },
  {
    id: 'recon',
    target: '[data-tour="recon"]',
    titolo: 'Ricognizione (fase 1)',
    solo: 'Red',
    testo: [
      'Ogni attacco vero comincia studiando il bersaglio. Questi tool (Shodan, Nmap, theHarvester...) scoprono le aree e sbloccano le prime armi.',
      'Attenzione: i tool "passivi" non si vedono, quelli "attivi" come Nmap lasciano tracce nei log del Blue.',
    ],
  },
  {
    id: 'blue-slots',
    target: '.board-half-blue',
    titolo: 'Le tue difese',
    solo: 'Blue',
    testo: [
      'Hai 5 posti per le difese (firewall, EDR, MFA...). Restano coperte: il Red non sa cosa hai schierato.',
      'La regola è una sola: un attacco si ferma se hai una difesa della STESSA categoria (Rete, Web, Accessi, Persone, PC, Dati) con forza uguale o maggiore.',
    ],
  },
  {
    id: 'hand',
    target: '[data-tour="hand"]',
    titolo: 'Le tue carte',
    testo: [
      'Passa il mouse su una carta per leggerla, clicca per giocarla. Sulle carte grigie è scritto perché adesso non si possono usare.',
    ],
    extra: {
      Red: 'Questo è l\'albero della Kill Chain: vedi tutte le carte che hai sbloccato, divise per fase. Compra quelle evidenziate con le Risorse: ogni attacco riuscito ne sblocca di nuove.',
      Blue: 'A ogni round peschi 5 carte nuove. Prevenzione e Rilevamento vanno in campo; le Risposte si usano quando arriva un attacco e la difesa da sola non basta: il gioco te lo chiede.',
    },
  },
  {
    id: 'kali',
    target: '.kali-terminal',
    titolo: 'Il terminale Kali',
    testo: [
      'Ogni mossa diventa un comando vero con il suo output realistico: Nmap che trova le porte, sqlmap che entra nel database, i log del SOC che lo scoprono.',
      'Il Red vede i suoi tool, il Blue vede le tracce che quegli attacchi lasciano nei log della clinica.',
      'NOTE accende o spegne le spiegazioni riga per riga. SKIP mostra subito tutto l\'output.',
    ],
  },
  {
    id: 'tabs',
    target: '.booth-tabs',
    titolo: 'Dettagli, pazienti e storia',
    testo: [
      'Da queste schede apri Pazienti, Cronologia Mosse, Fasi Killchain e Dettagli Carta (con la sezione "Nel mondo reale" che racconta casi veri).',
      'I pazienti partono con la propria Fiducia: se perdono fiducia per i dati rubati e scendono a 0, cambiano ospedale e fanno scendere il Fatturato.',
    ],
  },
  {
    id: 'guide',
    target: '[data-tour="guide"]',
    titolo: 'Guide e tutorial',
    testo: [
      'Dal pulsante MENU apri Guida Difesa e Guida Attacco (i manuali con le mosse migliori e le spiegazioni dei concetti).',
      'Sempre da lì, il pulsante Tutorial riapre questa spiegazione quando vuoi.',
    ],
  },
  {
    id: 'done',
    titolo: 'Tocca a te',
    testo: [
      'Consiglio per la prima partita: segui il riquadro del consiglio e leggi il terminale dopo ogni mossa.',
      'Buona partita.',
    ],
  },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function trovaTarget(selector?: string): HTMLElement | null {
  if (!selector) return null;
  for (const sel of selector.split(',')) {
    const el = document.querySelector<HTMLElement>(sel.trim());
    if (el && el.offsetParent !== null) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return el;
    }
  }
  return null;
}

interface FirstGameTourProps {
  side: TourSide;
  onStepChange?: (stepId: TourStepId) => void;
  onClose: () => void;
}

export const FirstGameTour: React.FC<FirstGameTourProps> = ({ side, onStepChange, onClose }) => {
  const passi = useMemo(() => PASSI.filter((p) => !p.solo || side === 'both' || p.solo === side), [side]);
  const [idx, setIdx] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [vw, setVw] = useState(() => window.innerWidth);
  const [vh, setVh] = useState(() => window.innerHeight);

  const passo = passi[idx];
  const ultimo = idx === passi.length - 1;
  const accent = side === 'Red' ? 'red' : 'blue';

  useEffect(() => {
    onStepChange?.(passo.id);
  }, [passo.id, onStepChange]);

  const misura = useCallback(() => {
    setVw(window.innerWidth);
    setVh(window.innerHeight);
    const el = trovaTarget(passo.target);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = 6;
    setRect({ top: r.top - pad, left: r.left - pad, width: r.width + pad * 2, height: r.height + pad * 2 });
  }, [passo]);

  // Porta la zona nel campo visivo, poi la misura (anche dopo eventuali cambi tab del tabellone)
  useLayoutEffect(() => {
    const el = trovaTarget(passo.target);
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    misura();
    const raf = window.requestAnimationFrame(misura);
    const t1 = window.setTimeout(misura, 60);
    const t2 = window.setTimeout(misura, 420);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [passo, misura]);

  useEffect(() => {
    window.addEventListener('resize', misura);
    window.addEventListener('scroll', misura, true);
    return () => {
      window.removeEventListener('resize', misura);
      window.removeEventListener('scroll', misura, true);
    };
  }, [misura]);

  const chiudi = useCallback(() => {
    segnaTourVisto(side);
    soundEngine.playClick();
    onClose();
  }, [side, onClose]);

  const avanti = useCallback(() => {
    if (ultimo) return chiudi();
    soundEngine.playClick();
    setIdx((i) => Math.min(passi.length - 1, i + 1));
  }, [ultimo, chiudi, passi.length]);

  const indietro = useCallback(() => {
    soundEngine.playClick();
    setIdx((i) => Math.max(0, i - 1));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') chiudi();
      else if (e.key === 'ArrowRight' || e.key === 'Enter') avanti();
      else if (e.key === 'ArrowLeft') indietro();
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [chiudi, avanti, indietro]);

  // Posizione del riquadro: sotto la zona se c'è spazio, altrimenti sopra, altrimenti di lato
  const W = Math.min(380, vw - 24);
  let boxStyle: React.CSSProperties;
  if (!rect) {
    boxStyle = { top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: Math.min(460, vw - 24) };
  } else {
    const H = 250;
    const left = Math.max(12, Math.min(vw - W - 12, rect.left + rect.width / 2 - W / 2));
    if (rect.top + rect.height + H + 16 < vh) {
      boxStyle = { top: rect.top + rect.height + 12, left, width: W };
    } else if (rect.top - H - 16 > 0) {
      boxStyle = { top: Math.max(12, rect.top - 12), left, width: W, transform: 'translateY(-100%)' };
    } else if (rect.left > W + 24) {
      boxStyle = { top: Math.max(12, Math.min(vh - H - 12, rect.top)), left: rect.left - W - 12, width: W };
    } else {
      boxStyle = { top: Math.max(12, Math.min(vh - H - 12, rect.top)), left: Math.min(vw - W - 12, rect.left + rect.width + 12), width: W };
    }
  }

  return (
    <div className="tour-root" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {rect ? (
        <div
          className={`tour-spot tour-spot-${accent}`}
          style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }}
        />
      ) : (
        <div className="tour-dim" />
      )}

      <div className={`tour-box tour-box-${accent}`} style={boxStyle}>
        <div className="tour-head">
          <span className="tour-step">
            TUTORIAL · {idx + 1}/{passi.length}
          </span>
          <button type="button" className="btn-pixel" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={chiudi}>
            Salta tutorial
          </button>
        </div>
        <h2 id="tour-title" className="tour-title">
          {passo.titolo}
        </h2>
        {[
          ...passo.testo,
          ...(['Red', 'Blue'] as const)
            .filter((s) => passo.extra?.[s] && (side === 'both' || side === s))
            .map((s) => (side === 'both' ? `${s}: ${passo.extra![s]}` : passo.extra![s]!)),
        ].map((t, i) => (
          <p key={i} className="tour-text">
            {t}
          </p>
        ))}
        <div className="tour-progress" aria-hidden="true">
          {passi.map((_, i) => (
            <span key={i} className={`tour-dot ${i <= idx ? 'on' : ''}`} />
          ))}
        </div>
        <div className="tour-actions">
          <button type="button" className="btn-pixel" onClick={indietro} disabled={idx === 0}>
            Indietro
          </button>
          <button type="button" className={`btn-pixel btn-${accent}`} onClick={avanti} autoFocus>
            {ultimo ? 'Inizia a giocare' : 'Avanti'}
          </button>
        </div>
      </div>
    </div>
  );
};
