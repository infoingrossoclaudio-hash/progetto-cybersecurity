import React from 'react';
import unibaLogo from '../../assets/logos/uniba.jpg';
import serlabLogo from '../../assets/logos/serlab.png';
import deliverTeamLogo from '../../assets/logos/deliverteam.svg';

/** Fascia istituzionale fissa in fondo a ogni pagina (UniBa, SERLAB, DeliverTeam + membri). */
export const InstitutionalFooter: React.FC = () => (
  <footer className="inst-footer" aria-label="Crediti istituzionali e team di sviluppo">
    <div className="inst-footer-logos">
      <img
        src={unibaLogo}
        alt="Università degli Studi di Bari Aldo Moro"
        className="inst-logo inst-logo-uniba"
      />
      <span className="inst-logo-sep" aria-hidden="true" />
      <img
        src={serlabLogo}
        alt="SERLAB — Software Engineering Research, Università degli Studi di Bari"
        className="inst-logo inst-logo-serlab"
      />
      <span className="inst-logo-sep" aria-hidden="true" />
      <img
        src={deliverTeamLogo}
        alt="DeliverTeam"
        className="inst-logo inst-logo-deliver"
      />
    </div>
    <div className="inst-footer-credits">
      <strong className="inst-team-name">DeliverTeam</strong>
      <span className="inst-dot" aria-hidden="true">·</span>
      <span>Claudio INGROSSO</span>
      <span className="inst-dot" aria-hidden="true">·</span>
      <span>Salvatore Paolo ALFIERI</span>
      <span className="inst-dot" aria-hidden="true">·</span>
      <span>Leonardo BRANCACCIO</span>
      <span className="inst-dot" aria-hidden="true">·</span>
      <span>Antonio Domenico Pio BUCCOLIERO</span>
    </div>
  </footer>
);
