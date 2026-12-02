import Peer, { DataConnection } from 'peerjs';
import type { GameAction, GameVista, PlayerSide, ThreatAgentId } from '../engine/types';
import type { TerminalEntry } from '../ui/terminalCommands';
import type { DatiPartita } from '../ui/report';

/**
 * Gioco online peer-to-peer.
 * Chi crea la lobby (host) tiene il motore di gioco e fa da server: riceve le mosse dell'ospite,
 * le applica e gli rimanda solo la SUA vista (informazione nascosta rispettata).
 * La connessione è diretta tra i due browser (WebRTC); il broker pubblico di PeerJS serve solo
 * a farli trovare con il codice.
 */

const PREFISSO = 'breach-v4-lobby-';
// Niente lettere ambigue (0/O, 1/I/L)
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function nuovoCodice(): string {
  let c = '';
  const buf = new Uint32Array(6);
  crypto.getRandomValues(buf);
  for (const n of buf) c += ALFABETO[n % ALFABETO.length];
  return c;
}

export const normalizzaCodice = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '');

/* ------------------------------------------------------------------ */
/*  Messaggi                                                            */
/* ------------------------------------------------------------------ */

export interface InfoLobby {
  hostNome: string;
  hostLato: PlayerSide;
  threatAgent: ThreatAgentId;
  consigli: boolean;
}

export type MsgOspite =
  | { t: 'ciao'; nome: string }
  | { t: 'mossa'; action: GameAction }
  /** L'ospite chiede di ricevere di nuovo lo stato attuale della partita. */
  | { t: 'sync' }
  | { t: 'esci' };

export type MsgHost =
  | { t: 'benvenuto'; lobby: InfoLobby; tuoLato: PlayerSide }
  | { t: 'piena' }
  | { t: 'inizia' }
  | {
      t: 'stato';
      vista: GameVista;
      legal: GameAction[];
      attivo: PlayerSide | null;
      terminale: TerminalEntry[];
      fine: DatiPartita | null;
    }
  | { t: 'esci' };

/* ------------------------------------------------------------------ */
/*  Host                                                                */
/* ------------------------------------------------------------------ */

export interface HostHandlers {
  onPronto: (codice: string) => void;
  onOspite: (nome: string) => void;
  onMossa: (action: GameAction) => void;
  onOspiteUscito: () => void;
  onErrore: (msg: string) => void;
  /** L'ospite ha chiesto lo stato attuale (es. appena entrato in partita). */
  onSync?: () => void;
}

export class HostLobby {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  codice = '';
  nomeOspite: string | null = null;
  info: InfoLobby;

  constructor(info: InfoLobby, private h: HostHandlers) {
    this.info = info;
    this.apri(0);
  }

  /** Cambia chi riceve gli eventi (la lobby passa il collegamento alla partita). */
  impostaHandler(h: Partial<HostHandlers>) {
    this.h = { ...this.h, ...h };
  }

  private apri(tentativo: number) {
    this.codice = nuovoCodice();
    const peer = new Peer(PREFISSO + this.codice);
    this.peer = peer;
    peer.on('open', () => this.h.onPronto(this.codice));
    peer.on('error', (err: { type?: string }) => {
      if (err.type === 'unavailable-id' && tentativo < 3) {
        peer.destroy();
        this.apri(tentativo + 1);
        return;
      }
      this.h.onErrore(spiegaErrore(err.type));
    });
    peer.on('connection', (c) => {
      if (this.conn && this.conn.open) {
        // Lobby già occupata: si avvisa e si chiude
        c.on('open', () => {
          c.send({ t: 'piena' } satisfies MsgHost);
          setTimeout(() => c.close(), 300);
        });
        return;
      }
      this.conn = c;
      c.on('data', (raw) => {
        const m = raw as MsgOspite;
        if (m.t === 'ciao') {
          this.nomeOspite = (m.nome || 'Ospite').slice(0, 24);
          c.send({ t: 'benvenuto', lobby: this.info, tuoLato: this.info.hostLato === 'Red' ? 'Blue' : 'Red' } satisfies MsgHost);
          this.h.onOspite(this.nomeOspite);
        } else if (m.t === 'mossa') {
          this.h.onMossa(m.action);
        } else if (m.t === 'sync') {
          this.h.onSync?.();
        } else if (m.t === 'esci') {
          this.perdiOspite();
        }
      });
      c.on('close', () => this.perdiOspite());
      c.on('error', () => this.perdiOspite());
    });
  }

  private perdiOspite() {
    if (!this.conn) return;
    this.conn = null;
    this.nomeOspite = null;
    this.h.onOspiteUscito();
  }

  aggiornaInfo(info: InfoLobby) {
    this.info = info;
    if (this.conn?.open) {
      this.conn.send({ t: 'benvenuto', lobby: info, tuoLato: info.hostLato === 'Red' ? 'Blue' : 'Red' } satisfies MsgHost);
    }
  }

  get latoOspite(): PlayerSide {
    return this.info.hostLato === 'Red' ? 'Blue' : 'Red';
  }

  get connesso() {
    return Boolean(this.conn?.open);
  }

  invia(m: MsgHost) {
    if (this.conn?.open) this.conn.send(m);
  }

  chiudi() {
    try {
      this.invia({ t: 'esci' });
    } catch {
      /* ignore */
    }
    setTimeout(() => this.peer?.destroy(), 200);
  }
}

/* ------------------------------------------------------------------ */
/*  Ospite                                                              */
/* ------------------------------------------------------------------ */

export interface OspiteHandlers {
  onConnesso: () => void;
  onMessaggio: (m: MsgHost) => void;
  onChiuso: () => void;
  onErrore: (msg: string) => void;
}

export class OspiteLobby {
  private peer: Peer;
  private conn: DataConnection | null = null;
  private chiusoVolontario = false;
  /** Ultimo stato ricevuto: non va perso se arriva mentre l'interfaccia cambia schermata. */
  ultimoStato: Extract<MsgHost, { t: 'stato' }> | null = null;

  /** Cambia chi riceve gli eventi (la lobby passa il collegamento alla partita). */
  impostaHandler(h: Partial<OspiteHandlers>) {
    this.h = { ...this.h, ...h };
  }

  constructor(codice: string, nome: string, private h: OspiteHandlers) {
    this.peer = new Peer();
    const timeout = setTimeout(() => {
      if (!this.conn?.open) this.h.onErrore('Nessuna lobby risponde con questo codice. Controlla il codice e che l\'host sia ancora in attesa.');
    }, 12000);
    this.peer.on('open', () => {
      const c = this.peer.connect(PREFISSO + normalizzaCodice(codice), { reliable: true });
      this.conn = c;
      c.on('open', () => {
        clearTimeout(timeout);
        c.send({ t: 'ciao', nome } satisfies MsgOspite);
        this.h.onConnesso();
      });
      c.on('data', (raw) => {
        const m = raw as MsgHost;
        if (m.t === 'stato') this.ultimoStato = m;
        this.h.onMessaggio(m);
      });
      c.on('close', () => {
        if (!this.chiusoVolontario) this.h.onChiuso();
      });
    });
    this.peer.on('error', (err: { type?: string }) => {
      clearTimeout(timeout);
      this.h.onErrore(err.type === 'peer-unavailable' ? 'Lobby non trovata: il codice è sbagliato oppure l\'host l\'ha chiusa.' : spiegaErrore(err.type));
    });
  }

  /** Chiede all'host di rimandare lo stato attuale. */
  chiediStato() {
    if (this.conn?.open) this.conn.send({ t: 'sync' } satisfies MsgOspite);
  }

  inviaMossa(action: GameAction) {
    if (this.conn?.open) this.conn.send({ t: 'mossa', action } satisfies MsgOspite);
  }

  chiudi() {
    this.chiusoVolontario = true;
    try {
      if (this.conn?.open) this.conn.send({ t: 'esci' } satisfies MsgOspite);
    } catch {
      /* ignore */
    }
    setTimeout(() => this.peer.destroy(), 200);
  }
}

function spiegaErrore(tipo?: string): string {
  switch (tipo) {
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return 'Impossibile raggiungere il server di collegamento. Controlla la connessione a Internet.';
    case 'browser-incompatible':
      return 'Questo browser non supporta il gioco online (WebRTC).';
    case 'peer-unavailable':
      return 'Lobby non trovata.';
    default:
      return `Errore di connessione${tipo ? ` (${tipo})` : ''}.`;
  }
}
