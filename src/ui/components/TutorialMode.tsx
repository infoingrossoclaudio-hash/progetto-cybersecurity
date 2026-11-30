import React, { useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { IconBook, IconShield, IconSkull } from './PixelIcons';
import { TacticalManual } from './TacticalManual';

interface TutorialModeProps {
  onExit: () => void;
}

export const TutorialMode: React.FC<TutorialModeProps> = ({ onExit }) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [deployedSlot, setDeployedSlot] = useState(false);
  const [openedCodex, setOpenedCodex] = useState(false);
  const [showCodexModal, setShowCodexModal] = useState(false);
  const [selectedDefense, setSelectedDefense] = useState<string | null>(null);
  const [clashResolved, setClashResolved] = useState(false);

  const canProceedStep2 = deployedSlot;
  const canProceedStep3 = selectedDefense === 'FW+SIEM';

  return (
    <div className="tutorial-wireframe">
      <div
        style={{
          maxWidth: 1020,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div
          className="pixel-box"
          style={{
            padding: '12px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div>
            <span className="badge badge-amber">MODULO ADDESTRAMENTO SOC // CLINICA SANTA VENERA</span>
            <h1 className="pixel-title" style={{ margin: '6px 0 0', fontSize: '1.08rem', color: 'var(--paper-cream)' }}>
              TUTORIAL INTERATTIVO — STEP {step} DI 4
            </h1>
          </div>
          <button
            type="button"
            className="btn-pixel btn-red"
            onClick={() => {
              soundEngine.playClick();
              onExit();
            }}
          >
            TORNA AL MENU
          </button>
        </div>

        {/* Progress indicator */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
          {[
            '1. Interfaccia e Risorse',
            '2. Schieramento e Fasi',
            '3. La regola della difesa',
            '4. Risoluzione scontro',
          ].map((label, i) => (
            <div
              key={label}
              className={step === i + 1 ? 'paper-sheet' : 'pixel-box'}
              style={{
                padding: '8px 10px',
                fontFamily: 'var(--font-pixel)',
                fontSize: '0.64rem',
                opacity: step >= i + 1 ? 1 : 0.5,
                fontWeight: 700,
              }}
            >
              {label}
            </div>
          ))}
        </div>

        {/* Step 1 */}
        {step === 1 && (
          <div className="paper-sheet" style={{ padding: 20 }}>
            <h2 className="pixel-title" style={{ marginTop: 0, fontSize: '0.96rem', color: 'var(--stamp-blue)', borderBottom: '3px double var(--ink-black)', paddingBottom: 8 }}>
              STEP 1 — INTERFACCIA, RISORSE E SUPERFICIE
            </h2>
            <p style={{ fontSize: '0.84rem', lineHeight: 1.55, color: 'var(--ink-black)' }}>
              In <strong>BREACH</strong> il Blue Team difende i 25 punti di <strong>Fatturato</strong> e la{' '}
              <strong>Fiducia</strong> degli 8 pazienti della Clinica Santa Venera per 10 round.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, margin: '16px 0' }}>
              <div style={{ padding: 12, background: 'var(--paper-blue-stock)', border: '2px solid var(--ink-black)' }}>
                <div className="stamp-tag stamp-tag-blue">BLUE TEAM</div>
                <p style={{ fontSize: '0.78rem', marginBottom: 0, color: 'var(--ink-black)' }}>
                  Riceve <strong>5 Budget</strong> per round (max 2 conservabili) e pesca 5 carte nuove tra
                  Prevenzione, Rilevamento e Risposta.
                </p>
              </div>
              <div style={{ padding: 12, background: 'var(--paper-red-stock)', border: '2px solid var(--ink-black)' }}>
                <div className="stamp-tag stamp-tag-red">RED TEAM</div>
                <p style={{ fontSize: '0.78rem', marginBottom: 0, color: 'var(--ink-black)' }}>
                  Usa gli <strong>strumenti di ricognizione</strong> e compra le carte dall&apos;<strong>albero della
                  Kill Chain</strong>: ogni attacco riuscito sblocca la fase successiva.
                </p>
              </div>
              <div style={{ padding: 12, background: 'var(--paper-aged)', border: '2px solid var(--ink-black)' }}>
                <div className="stamp-tag stamp-tag-amber">6 AREE COPERTE</div>
                <p style={{ fontSize: '0.78rem', marginBottom: 0, color: 'var(--ink-black)' }}>
                  WEB, RETE, PERSONE, FISICO, FORNITORI e IOT partono coperte. Quando il Red osserva un&apos;area,
                  lascia un <strong>cubetto rosso</strong> visibile al Blue.
                </p>
              </div>
            </div>
            <button
              type="button"
              className="btn-pixel btn-green"
              onClick={() => {
                soundEngine.playClick();
                setStep(2);
              }}
            >
              PROCEDI ALLO STEP 2
            </button>
          </div>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <div className="paper-sheet" style={{ padding: 20 }}>
            <h2 className="pixel-title" style={{ marginTop: 0, fontSize: '0.96rem', color: 'var(--stamp-blue)', borderBottom: '3px double var(--ink-black)', paddingBottom: 8 }}>
              STEP 2 — DIFESE IN CAMPO E CARTE ISTANTANEE
            </h2>
            <p style={{ fontSize: '0.84rem', lineHeight: 1.55, color: 'var(--ink-black)' }}>
              Nel <strong>turno Blue</strong> puoi giocare carte istantanee (come Patch Management o
              Vulnerability Assessment) oppure schierare difese <strong>coperte</strong> nei 5 posti: restano in campo
              per tutta la partita e il Red le scopre solo quando lo fermano.
            </p>

            <div style={{ padding: 14, margin: '14px 0', background: 'var(--paper-aged)', border: '2px solid var(--ink-black)' }}>
              <div style={{ fontSize: '0.8rem', marginBottom: 10, color: 'var(--ink-black)' }}>
                ESERCIZIO: Schiera <strong>BP-03 MFA su VPN, EHR e social</strong> nello Slot 1 (Costo 5 Budget).
              </div>
              <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-pixel btn-blue"
                  disabled={deployedSlot}
                  onClick={() => {
                    soundEngine.playDeploy();
                    setDeployedSlot(true);
                  }}
                >
                  <IconShield size={15} /> {deployedSlot ? 'SCHIERATA IN SLOT 1 [COPERTA]' : 'SCHIERA BP-03 MFA'}
                </button>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: deployedSlot ? 'var(--stamp-green)' : 'var(--stamp-red)' }}>
                  {deployedSlot
                    ? 'Ottimo! Il Red Team non vede che carta è finché non si rivela.'
                    : 'Clicca per schierare la carta nello slot.'}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn-pixel" onClick={() => setStep(1)}>
                INDIETRO
              </button>
              <button
                type="button"
                className="btn-pixel btn-green"
                disabled={!canProceedStep2}
                onClick={() => {
                  soundEngine.playClick();
                  setStep(3);
                }}
              >
                PROCEDI ALLO STEP 3
              </button>
            </div>
          </div>
        )}

        {/* Step 3 */}
        {step === 3 && (
          <div className="paper-sheet" style={{ padding: 20 }}>
            <h2 className="pixel-title" style={{ marginTop: 0, fontSize: '0.96rem', color: 'var(--stamp-blue)', borderBottom: '3px double var(--ink-black)', paddingBottom: 8 }}>
              STEP 3 — LA REGOLA DELLA DIFESA
            </h2>
            <p style={{ fontSize: '0.84rem', lineHeight: 1.55, color: 'var(--ink-black)' }}>
              Ogni attacco e ogni difesa hanno <strong>una categoria</strong> (Rete, Web, Accessi, Persone, PC, Dati) e{' '}
              <strong>una forza</strong>. Un attacco si ferma se hai una difesa della <strong>stessa categoria</strong> con
              forza <strong>uguale o maggiore</strong>. Il SIEM dà +1 a tutte le difese.
            </p>
            <p style={{ fontSize: '0.84rem', lineHeight: 1.55, color: 'var(--ink-black)' }}>
              Il Red lancia <strong>Exploit della VPN</strong>: attacco <strong>Rete</strong> di forza <strong>5</strong>.
              Se vuoi, apri la Guida Difesa per controllare.
            </p>

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '14px 0' }}>
              <button
                type="button"
                className="btn-pixel btn-blue"
                onClick={() => {
                  soundEngine.playPanelOpen();
                  setOpenedCodex(true);
                  setShowCodexModal(true);
                }}
              >
                <IconBook size={15} /> APRI LA GUIDA DIFESA {openedCodex ? '[CONSULTATA]' : ''}
              </button>
            </div>

            {(
              <div style={{ padding: 14, marginBottom: 14, background: 'var(--paper-aged)', border: '2px solid var(--ink-black)' }}>
                <div style={{ fontSize: '0.8rem', marginBottom: 10, color: 'var(--ink-black)', fontWeight: 700 }}>
                  Quale difesa ferma un attacco Rete di forza 5?
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {[
                    { id: 'BP-03', label: 'MFA (Accessi 5)' },
                    { id: 'BD-02', label: 'IDS di rete (Rete 3)' },
                    { id: 'FW+SIEM', label: 'Firewall (Rete 4) + SIEM (+1)' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`btn-pixel ${selectedDefense === opt.id ? 'btn-green' : ''}`}
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedDefense(opt.id);
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {selectedDefense === 'BP-03' && (
                  <div style={{ color: 'var(--stamp-red)', fontSize: '0.78rem', fontWeight: 700, marginTop: 8 }}>
                    Forza giusta, categoria sbagliata: l&apos;MFA protegge gli Accessi, l&apos;exploit della VPN è un attacco Rete.
                  </div>
                )}
                {selectedDefense === 'BD-02' && (
                  <div style={{ color: 'var(--stamp-red)', fontSize: '0.78rem', fontWeight: 700, marginTop: 8 }}>
                    Categoria giusta, ma 3 non basta contro 5.
                  </div>
                )}
                {selectedDefense === 'FW+SIEM' && (
                  <div style={{ color: 'var(--stamp-green)', fontSize: '0.78rem', fontWeight: 700, marginTop: 8 }}>
                    Corretto! Rete 4 + 1 del SIEM = 5, uguale all&apos;attacco: in caso di pareggio vince la difesa.
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn-pixel" onClick={() => setStep(2)}>
                INDIETRO
              </button>
              <button
                type="button"
                className="btn-pixel btn-green"
                disabled={!canProceedStep3}
                onClick={() => {
                  soundEngine.playClick();
                  setStep(4);
                }}
              >
                PROCEDI ALLO STEP 4
              </button>
            </div>
          </div>
        )}

        {/* Step 4 */}
        {step === 4 && (
          <div className="paper-sheet" style={{ padding: 20 }}>
            <h2 className="pixel-title" style={{ marginTop: 0, fontSize: '0.96rem', color: 'var(--stamp-blue)', borderBottom: '3px double var(--ink-black)', paddingBottom: 8 }}>
              STEP 4 — RISOLUZIONE SCONTRO E CONDIZIONI DI VITTORIA
            </h2>
            <p style={{ fontSize: '0.84rem', lineHeight: 1.55, color: 'var(--ink-black)' }}>
              <code>Difesa = forza della tua difesa migliore della stessa categoria + 1 per ogni supporto (SIEM...)</code>.
              Se <strong>Difesa &gt;= Attacco</strong>, l&apos;attacco è fermato e non entra nella catena del Red.
              Se la difesa non basta, il gioco ti chiede se vuoi aggiungere una carta <strong>Risposta</strong>.
            </p>

            <div style={{ padding: 16, margin: '14px 0', textAlign: 'center', background: 'var(--paper-aged)', border: '3px solid var(--ink-black)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
                <div style={{ color: 'var(--stamp-red)' }}>
                  <IconSkull size={26} />
                  <div style={{ fontWeight: 700, marginTop: 4, color: 'var(--ink-black)' }}>Exploit della VPN</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-sepia)' }}>Attacco Rete · forza 5</div>
                </div>
                <div className="pixel-title" style={{ fontSize: '1.1rem', color: 'var(--ink-black)' }}>VS</div>
                <div style={{ color: 'var(--stamp-blue)' }}>
                  <IconShield size={26} />
                  <div style={{ fontWeight: 700, marginTop: 4, color: 'var(--ink-black)' }}>Firewall + SIEM</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-sepia)' }}>Difesa Rete · 4 + 1 = 5 (pareggio = vince la difesa)</div>
                </div>
              </div>

              {!clashResolved ? (
                <button
                  type="button"
                  className="btn-pixel btn-green"
                  style={{ marginTop: 16 }}
                  onClick={() => {
                    soundEngine.playBlocked();
                    soundEngine.playVictory();
                    setClashResolved(true);
                  }}
                >
                  RISOLVI SCONTRO SIMULATO
                </button>
              ) : (
                <div style={{ marginTop: 14 }}>
                  <span className="stamp-tag stamp-tag-green" style={{ fontSize: '0.72rem', padding: '4px 10px' }}>
                    ATTACCO BLOCCATO
                  </span>
                  <div style={{ marginTop: 8, color: 'var(--stamp-green)', fontWeight: 700, fontSize: '0.82rem' }}>
                    L&apos;exploit è fermato e il Red scopre che hai un firewall. Sei pronto per una partita vera.
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn-pixel" onClick={() => setStep(3)}>
                INDIETRO
              </button>
              {clashResolved && (
                <button
                  type="button"
                  className="btn-pixel btn-green"
                  onClick={() => {
                    soundEngine.playClick();
                    onExit();
                  }}
                >
                  COMPLETA ADDESTRAMENTO
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {showCodexModal && (
        <TacticalManual
          side="Blue"
          highlightTraces={['RETE']}
          onClose={() => setShowCodexModal(false)}
        />
      )}
    </div>
  );
};
