import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { THREAT_AGENTS_CONFIG } from '../../engine/data';
import { PlayerSide, THREAT_AGENTS, ThreatAgentId } from '../../engine/types';
import { HostLobby, InfoLobby, MsgHost, normalizzaCodice, OspiteLobby } from '../../net/online';

/**
 * Lobby online: chi la crea riceve un codice e fa da server; l'altro entra con il codice.
 */

interface Props {
  onAvviaHost: (host: HostLobby, nomeOspite: string) => void;
  onAvviaOspite: (ospite: OspiteLobby, info: InfoLobby, tuoLato: PlayerSide, nome: string) => void;
  onIndietro: () => void;
}

const nomeSalvato = () => {
  try {
    return localStorage.getItem('breach.online.nome') ?? '';
  } catch {
    return '';
  }
};

export const OnlineLobby: React.FC<Props> = ({ onAvviaHost, onAvviaOspite, onIndietro }) => {
  const [modo, setModo] = useState<'scelta' | 'host' | 'ospite'>('scelta');
  const [nome, setNome] = useState(nomeSalvato);

  // Host
  const [lato, setLato] = useState<PlayerSide>('Blue');
  const [agente, setAgente] = useState<ThreatAgentId>('Criminalità organizzata');
  const [consigli, setConsigli] = useState(true);
  const [codice, setCodice] = useState<string | null>(null);
  const [ospite, setOspite] = useState<string | null>(null);
  const [copiato, setCopiato] = useState(false);
  const hostRef = useRef<HostLobby | null>(null);

  // Ospite
  const [codiceInput, setCodiceInput] = useState('');
  const [statoOspite, setStatoOspite] = useState<'idle' | 'connetto' | 'dentro'>('idle');
  const [infoLobby, setInfoLobby] = useState<{ info: InfoLobby; tuoLato: PlayerSide } | null>(null);
  const ospiteRef = useRef<OspiteLobby | null>(null);
  const infoRef = useRef<{ info: InfoLobby; tuoLato: PlayerSide } | null>(null);
  const passatoRef = useRef(false);

  const [errore, setErrore] = useState<string | null>(null);

  const salvaNome = (n: string) => {
    setNome(n);
    try {
      localStorage.setItem('breach.online.nome', n);
    } catch {
      /* ignore */
    }
  };

  const nomeOk = nome.trim() || (modo === 'host' ? 'Host' : 'Ospite');

  // Chiude la connessione se si esce dalla lobby senza iniziare
  useEffect(
    () => () => {
      if (!passatoRef.current) {
        hostRef.current?.chiudi();
        ospiteRef.current?.chiudi();
      }
    },
    []
  );

  const info = (): InfoLobby => ({ hostNome: nomeOk, hostLato: lato, threatAgent: agente, consigli });

  // Le impostazioni dell'host arrivano subito all'ospite
  useEffect(() => {
    hostRef.current?.aggiornaInfo(info());
  }, [lato, agente, consigli, nome]); // eslint-disable-line react-hooks/exhaustive-deps

  const creaLobby = () => {
    soundEngine.playClick();
    setErrore(null);
    setModo('host');
    hostRef.current = new HostLobby(info(), {
      onPronto: (c) => setCodice(c),
      onOspite: (n) => {
        soundEngine.playDeploy();
        setOspite(n);
      },
      onMossa: () => {},
      onOspiteUscito: () => setOspite(null),
      onErrore: (m) => setErrore(m),
    });
  };

  const entra = () => {
    const c = normalizzaCodice(codiceInput);
    if (c.length < 4) {
      setErrore('Inserisci il codice della lobby.');
      return;
    }
    soundEngine.playClick();
    setErrore(null);
    setStatoOspite('connetto');
    ospiteRef.current?.chiudi();
    ospiteRef.current = new OspiteLobby(c, nomeOk, {
      onConnesso: () => setStatoOspite('dentro'),
      onMessaggio: (m: MsgHost) => {
        if (m.t === 'benvenuto') {
          infoRef.current = { info: m.lobby, tuoLato: m.tuoLato };
          setInfoLobby(infoRef.current);
        }
        else if (m.t === 'piena') {
          setErrore('La lobby è piena: c\'è già un avversario.');
          setStatoOspite('idle');
        } else if (m.t === 'inizia') {
          const cur = infoRef.current;
          if (cur && ospiteRef.current && !passatoRef.current) {
            passatoRef.current = true;
            onAvviaOspite(ospiteRef.current, cur.info, cur.tuoLato, nomeOk);
          }
        } else if (m.t === 'esci') {
          setErrore('L\'host ha chiuso la lobby.');
          setStatoOspite('idle');
          setInfoLobby(null);
        }
      },
      onChiuso: () => {
        setStatoOspite('idle');
        setInfoLobby(null);
        setErrore((e) => e ?? 'Connessione chiusa.');
      },
      onErrore: (m) => {
        setErrore(m);
        setStatoOspite('idle');
      },
    });
  };

  const avvia = () => {
    if (!hostRef.current || !ospite) return;
    soundEngine.playDeploy();
    passatoRef.current = true;
    hostRef.current.invia({ t: 'inizia' });
    onAvviaHost(hostRef.current, ospite);
  };

  const copia = () => {
    if (!codice) return;
    navigator.clipboard
      ?.writeText(codice)
      .then(() => {
        setCopiato(true);
        setTimeout(() => setCopiato(false), 1500);
      })
      .catch(() => {});
  };

  const indietro = () => {
    soundEngine.playClick();
    hostRef.current?.chiudi();
    ospiteRef.current?.chiudi();
    hostRef.current = null;
    ospiteRef.current = null;
    if (modo === 'scelta') onIndietro();
    else {
      setModo('scelta');
      setCodice(null);
      setOspite(null);
      setInfoLobby(null);
      setStatoOspite('idle');
      setErrore(null);
    }
  };

  const latoLabel = (l: PlayerSide) => (l === 'Red' ? 'RED TEAM (ATTACCO)' : 'BLUE TEAM (DIFESA)');

  return (
    <div className="modal-backdrop">
      <div className="pause-card modal-card online-lobby" style={{ maxWidth: 620 }}>
        <div className="pause-head" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <strong className="plague-brand-badge">GIOCA ONLINE</strong>
            <span className="badge badge-blue">1 CONTRO 1</span>
          </div>
          <button type="button" className="btn-pixel btn-red" onClick={indietro}>
            {modo === 'scelta' ? 'CHIUDI' : 'INDIETRO'}
          </button>
        </div>

        <div className="menu-section-label">IL TUO NOME</div>
        <input className="pp-input" value={nome} maxLength={24} onChange={(e) => salvaNome(e.target.value)} placeholder="Come ti vedrà l'avversario" />

        {modo === 'scelta' && (
          <div className="ol-scelta">
            <button type="button" className="ol-big" onClick={creaLobby}>
              <strong>CREA LOBBY</strong>
              <span>Ricevi un codice da dare all'avversario. Il tuo computer fa da server della partita.</span>
            </button>
            <button
              type="button"
              className="ol-big"
              onClick={() => {
                soundEngine.playClick();
                setModo('ospite');
              }}
            >
              <strong>ENTRA CON UN CODICE</strong>
              <span>Hai ricevuto un codice da chi ha creato la lobby: inseriscilo e gioca.</span>
            </button>
          </div>
        )}

        {modo === 'host' && (
          <>
            <div className="ol-codice">
              <span className="menu-section-label">CODICE DELLA LOBBY</span>
              {codice ? (
                <div className="ol-codice-row">
                  <span className="ol-codice-val">{codice}</span>
                  <button type="button" className="btn-pixel" onClick={copia}>
                    {copiato ? 'COPIATO' : 'COPIA'}
                  </button>
                </div>
              ) : (
                <div className="ol-attesa">{errore ? 'Lobby non disponibile' : 'Creo la lobby...'}</div>
              )}
              <div className={`ol-stato ${ospite ? 'ok' : ''}`}>
                {ospite ? `${ospite} è entrato: giocherà come ${latoLabel(lato === 'Red' ? 'Blue' : 'Red')}` : codice ? 'In attesa che l\'avversario inserisca il codice...' : ''}
              </div>
            </div>

            <div className="menu-section-label">TU GIOCHI COME</div>
            <div style={{ display: 'flex', gap: 8 }}>
              {(['Blue', 'Red'] as PlayerSide[]).map((l) => (
                <button key={l} type="button" className={`btn-pixel ${lato === l ? (l === 'Red' ? 'btn-red' : 'btn-blue') : ''}`} style={{ flex: 1 }} onClick={() => setLato(l)}>
                  {latoLabel(l)}
                </button>
              ))}
            </div>

            <div className="menu-section-label">ATTACCANTE (DIFFICOLTÀ)</div>
            <div style={{ display: 'flex', gap: 8 }}>
              {THREAT_AGENTS.map((ag) => (
                <button key={ag} type="button" className={`btn-pixel ${agente === ag ? 'btn-pause-resume' : ''}`} style={{ flex: 1, flexDirection: 'column', gap: 2 }} onClick={() => setAgente(ag)}>
                  <span>{THREAT_AGENTS_CONFIG[ag].livello.toUpperCase()}</span>
                  <span style={{ fontSize: '0.6rem', opacity: 0.8 }}>{ag}</span>
                </button>
              ))}
            </div>

            <div className="menu-section-label">CONSIGLI</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className={`btn-pixel ${consigli ? 'btn-pause-resume' : ''}`} style={{ flex: 1 }} onClick={() => setConsigli(true)}>
                CON CONSIGLI
              </button>
              <button type="button" className={`btn-pixel ${!consigli ? 'btn-pause-resume' : ''}`} style={{ flex: 1 }} onClick={() => setConsigli(false)}>
                SENZA CONSIGLI
              </button>
            </div>

            <button type="button" className="btn-pixel btn-green" style={{ marginTop: 12, width: '100%', justifyContent: 'center' }} disabled={!ospite} onClick={avvia}>
              {ospite ? `AVVIA LA PARTITA CON ${ospite.toUpperCase()}` : 'AVVIA (SERVE UN AVVERSARIO)'}
            </button>
          </>
        )}

        {modo === 'ospite' && (
          <>
            <div className="menu-section-label">CODICE DELLA LOBBY</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="pp-input ol-input-codice"
                value={codiceInput}
                maxLength={8}
                onChange={(e) => setCodiceInput(normalizzaCodice(e.target.value))}
                onKeyDown={(e) => e.key === 'Enter' && entra()}
                placeholder="ES. K7R2QX"
                disabled={statoOspite !== 'idle'}
              />
              <button type="button" className="btn-pixel btn-green" onClick={entra} disabled={statoOspite !== 'idle'}>
                {statoOspite === 'connetto' ? 'COLLEGO...' : 'ENTRA'}
              </button>
            </div>
            {infoLobby && (
              <div className="ol-codice" style={{ marginTop: 12 }}>
                <div className="ol-stato ok">Sei nella lobby di {infoLobby.info.hostNome}</div>
                <div style={{ fontSize: '0.8rem', marginTop: 6 }}>
                  Giochi come <strong>{latoLabel(infoLobby.tuoLato)}</strong> · Attaccante {THREAT_AGENTS_CONFIG[infoLobby.info.threatAgent].livello} ({infoLobby.info.threatAgent}) ·{' '}
                  {infoLobby.info.consigli ? 'con consigli' : 'senza consigli'}
                </div>
                <div className="ol-attesa" style={{ marginTop: 6 }}>
                  In attesa che {infoLobby.info.hostNome} avvii la partita...
                </div>
              </div>
            )}
          </>
        )}

        {errore && <div className="ol-errore">{errore}</div>}

        <div className="ol-nota">
          Il collegamento è diretto tra i due browser. Serve Internet su entrambi i computer; su alcune reti aziendali o
          scolastiche molto chiuse il collegamento diretto potrebbe essere bloccato.
        </div>
      </div>
    </div>
  );
};
