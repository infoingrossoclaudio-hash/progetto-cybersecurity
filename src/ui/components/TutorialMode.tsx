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
  const canProceedStep3 = openedCodex && selectedDefense === 'BP-03';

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
            '3. Uso Tool Tattici',
            '4. Risoluzione Scontro',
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
                  Riceve <strong>5 Budget</strong> per round (max 2 conservabili) e pesca fino a 5 carte tra
                  Prevenzione, Rilevamento e Risposta.
                </p>
              </div>
              <div style={{ padding: 12, background: 'var(--paper-red-stock)', border: '2px solid var(--ink-black)' }}>
                <div className="stamp-tag stamp-tag-red">RED TEAM</div>
                <p style={{ fontSize: '0.78rem', marginBottom: 0, color: 'var(--ink-black)' }}>
                  Usa sempre la <strong>Cassetta K1</strong> e fa <strong>Ricerca Mirata x3</strong> nei mazzi di
                  fase (K2–K7): guarda 3 carte, ne tiene 1 e rimette le altre in fondo.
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
              STEP 2 — SCHIERAMENTO NEGLI SLOT VS ISTANTANEE
            </h2>
            <p style={{ fontSize: '0.84rem', lineHeight: 1.55, color: 'var(--ink-black)' }}>
              Nella fase di <strong>Pianificazione Blue</strong> puoi giocare carte istantanee (come Patch Management o
              Vulnerability Assessment) oppure schierare difese <strong>coperte</strong> nei 5 slot (si rivelano solo
              quando vengono usate in difesa).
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
              STEP 3 — USO DEI TOOL TATTICI (AEGIS CODEX)
            </h2>
            <p style={{ fontSize: '0.84rem', lineHeight: 1.55, color: 'var(--ink-black)' }}>
              L&apos;IA del Red Team ha appena lanciato <strong>K4-02 Exploit della VPN</strong> (Punteggio <strong>5</strong>,
              tracce <strong>NET, AUTH</strong>). Apri obbligatoriamente l&apos;<strong>Aegis Codex</strong> per
              verificare quale difesa singola ha la Forza massima sulla traccia <strong>AUTH</strong> e selezionarla.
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
                <IconBook size={15} /> APRI AEGIS CODEX {openedCodex ? '[CONSULTATO]' : '[OBBLIGATORIO]'}
              </button>
            </div>

            {openedCodex && (
              <div style={{ padding: 14, marginBottom: 14, background: 'var(--paper-aged)', border: '2px solid var(--ink-black)' }}>
                <div style={{ fontSize: '0.8rem', marginBottom: 10, color: 'var(--ink-black)', fontWeight: 700 }}>
                  Quale difesa schierata blocca da sola un attacco K4 con Punteggio 5 su traccia AUTH?
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {[
                    { id: 'BP-03', label: 'BP-03 MFA (Forza 5, AUTH, cancella I-CRED)' },
                    { id: 'BD-02', label: 'BD-02 IDS di rete (Forza 3, NET)' },
                    { id: 'BP-06', label: 'BP-06 Filtro email (Forza 3, MAIL)' },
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
                {selectedDefense && selectedDefense !== 'BP-03' && (
                  <div style={{ color: 'var(--stamp-red)', fontSize: '0.78rem', fontWeight: 700, marginTop: 8 }}>
                    Non basta! Controlla la sezione AUTH dell&apos;Aegis Codex: Forza 3 non raggiunge Punteggio 5.
                  </div>
                )}
                {selectedDefense === 'BP-03' && (
                  <div style={{ color: 'var(--stamp-green)', fontSize: '0.78rem', fontWeight: 700, marginTop: 8 }}>
                    Corretto! Con Forza 5 &gt;= Punteggio 5, in caso di pareggio vince la difesa.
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
              Formula completa: <code>Forza = Punteggio primaria + (tracce distinte viste - 1) + supporti (max +2)</code>.
              Quando <strong>Forza &gt;= Punteggio</strong>, la carta Red va negli scarti e non entra nella Catena!
            </p>

            <div style={{ padding: 16, margin: '14px 0', textAlign: 'center', background: 'var(--paper-aged)', border: '3px solid var(--ink-black)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
                <div style={{ color: 'var(--stamp-red)' }}>
                  <IconSkull size={26} />
                  <div style={{ fontWeight: 700, marginTop: 4, color: 'var(--ink-black)' }}>K4-02 Exploit VPN</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-sepia)' }}>Punteggio: 5 · Tracce: NET, AUTH</div>
                </div>
                <div className="pixel-title" style={{ fontSize: '1.1rem', color: 'var(--ink-black)' }}>VS</div>
                <div style={{ color: 'var(--stamp-blue)' }}>
                  <IconShield size={26} />
                  <div style={{ fontWeight: 700, marginTop: 4, color: 'var(--ink-black)' }}>BP-03 MFA (rivelata)</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-sepia)' }}>Forza: 5 (pareggio = Blue vince)</div>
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
                    K4-02 finisce negli scarti e il Red scarta I-CRED. Sei pronto per una partita reale.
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
          highlightTraces={['AUTH', 'NET']}
          onClose={() => setShowCodexModal(false)}
        />
      )}
    </div>
  );
};
