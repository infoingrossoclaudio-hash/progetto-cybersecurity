import { BLUE_CARDS, EVENTS_BY_ID, RED_CARDS, VULNS_BY_SIM_ID } from './data';
import { AreaId, EventId, LogEntry, PlayerSide, TraceId } from './types';

export function traceExplanation(traces: TraceId[]): string {
  const map: Record<TraceId, string> = {
    NET: 'traffico di rete anomalo nei log IDS/Firewall (traccia NET)',
    WEB: 'richieste sospette o errori 404/SQLi nei log web (traccia WEB)',
    AUTH: 'tentativi di autenticazione o accessi anomali (traccia AUTH)',
    MAIL: 'email sospette intercettabili dal gateway di posta (traccia MAIL)',
    END: 'attività sospette di processo/file sugli endpoint (traccia END)',
    FIS: 'presenza fisica anomala o badge non autorizzato in reparto (traccia FIS)',
    DATI: 'accessi anomali o massivi alle cartelle cliniche EHR (traccia DATI)',
    UMANO: 'segnalazione potenziale da parte del personale (traccia UMANO)',
    SOCIAL: 'attività pubblica o dominio sosia nel dominio cognitivo (traccia SOCIAL)',
  };
  return traces.map((t) => map[t]).join('; ');
}

export function createLogEntry(
  id: number,
  round: number,
  actor: PlayerSide | 'Sistema' | 'Evento',
  title: string,
  detail: string,
  concept: string,
  visibility: 'public' | 'Red' | 'Blue' = 'public',
  redDetail?: string,
  blueDetail?: string
): LogEntry {
  return {
    id,
    round,
    actor,
    title,
    detail,
    concept,
    visibility,
    redDetail,
    blueDetail,
  };
}

export function eventConcept(eventId: EventId): string {
  switch (eventId) {
    case 'wrongmail':
      return 'Gli errori accidentali (invio di referti al destinatario sbagliato) costituiscono violazione di dati personali e richiedono notifica al Garante entro 72 ore (GDPR art. 33).';
    case 'patchtue':
      return 'Il Patch Tuesday rappresenta il ciclo regolare di rilascio aggiornamenti di sicurezza per chiudere vulnerabilità note prima che vengano sfruttate.';
    case 'newcve':
      return 'La pubblicazione di una nuova CVE critica espone immediatamente la superficie d\'attacco se gli asset non sono inventariati e patchati.';
    case 'news':
      return 'La copertura mediatica di incidenti in sanità aumenta la pressione sulla dirigenza (più budget) e rende i pazienti più sensibili alla disinformazione.';
    case 'xmas':
      return 'Durante i periodi festivi il personale ridotto rallenta la capacità di verifica umana e di risposta agli incidenti.';
    case 'garante':
      return 'L\'Autorità Garante sanziona la mancata notifica dei data breach entro i termini di legge (GDPR).';
    case 'newforn':
      return 'L\'integrazione di nuovi fornitori terzi amplia il perimetro e introduce rischi di supply chain se gli accessi remoti non vengono controllati.';
    case 'fakenews':
      return 'Le campagne di disinformazione nel dominio cognitivo amplificano l\'impatto delle operazioni informative contro la fiducia dei pazienti.';
  }
}

export function formatK1Log(
  cardId: string,
  peeked: AreaId[],
  detected: boolean,
  wafBlocked: boolean
): { title: string; detail: string; concept: string; redDetail?: string } {
  const card = RED_CARDS[cardId];
  const tracesStr = card.traces.length ? ` (tracce: ${card.traces.join(', ')})` : ' (ricognizione passiva)';
  let detail = `Red esegue ${card.name}${tracesStr}.`;
  if (wafBlocked) {
    detail += ' Il WAF blocca la scansione web (rate limiting e filtro user-agent): nessuna informazione ottenuta.';
  } else if (peeked.length > 0) {
    detail += ` Aree ispezionate: ${peeked.join(', ')} (posizionato cubetto rosso).`;
    if (detected) {
      detail += ' Rilevamento attivo: il Blue correla i log e vede le stesse aree.';
    }
  } else if (card.peek === 'dorks') {
    detail += ' Nessun backup esposto rilevato su WEB.';
  }

  let concept = 'La ricognizione passiva (OSINT) raccoglie informazioni pubbliche senza generare traffico rilevabile sul bersaglio.';
  if (cardId === 'K1-10') {
    concept = 'Dirb genera centinaia di richieste HTTP 404 nei log del server web (traccia WEB), rilevabili dall\'analisi dei log o bloccate dal WAF.';
  } else if (cardId === 'K1-09') {
    concept = 'Nmap invia pacchetti di scansione porte e servizi (SYN/version scan) generando traffico anomalo (traccia NET) visibile a IDS e Firewall.';
  } else if (cardId === 'K1-11' || cardId === 'K1-12') {
    concept = 'Scanner web come WPScan e Nikto lasciano firme evidenti nei log HTTP (user-agent e pattern di richieste anomale).';
  } else if (cardId === 'K1-13') {
    concept = 'Una scansione vulnerabilità completa (OpenVAS/Nessus) sonda rete e servizi web generando forte rumore nei log.';
  } else if (cardId === 'K1-14') {
    concept = 'La ricognizione fisica (sopralluogo) verifica accessi, badge e postazioni incustodite nei reparti.';
  } else if (cardId === 'K1-15') {
    concept = 'Il pretexting telefonico verso l\'help desk sonda la solidità delle procedure di verifica identità.';
  } else if (cardId === 'K1-07') {
    concept = 'La Threat Intelligence offensiva (IBM X-Force Exchange) analizza reputazione ed exploit noti per aumentare l\'efficacia dell\'attacco.';
  }

  const redDetail =
    peeked.length > 0
      ? `${detail}`
      : detail;

  return {
    title: `Ricognizione: ${card.name} (${cardId})`,
    detail,
    concept,
    redDetail,
  };
}

export function formatBlueCardConcept(cardId: string): string {
  const c = BLUE_CARDS[cardId];
  if (!c) return 'Controllo di sicurezza difensivo.';
  if (cardId === 'BP-01') return 'Il Patch Management chiude vulnerabilità note di software e servizi esposti prima che vengano sfruttate.';
  if (cardId === 'BP-02') return 'L\'Hardening rimuove configurazioni insicure, password di default e directory esposte.';
  if (cardId === 'BP-03') return 'L\'autenticazione multi-fattore (MFA) blocca l\'abuso di credenziali rubate e rende inutili le password trapelate.';
  if (cardId === 'BP-04') return 'Il Web Application Firewall (WAF) filtra richieste HTTP malevole e blocca scansioni web automatizzate.';
  if (cardId === 'BP-05') return 'Firewall e segmentazione di rete separano la rete medicale/IoT dall\'amministrazione limitando il movimento laterale.';
  if (cardId === 'BD-01') return 'SIEM e SOC correlano eventi da più domini (rete, web, endpoint, identità, dati) potenziando la capacità di risposta.';
  if (cardId === 'BD-09') return 'La Threat Intelligence (feed di IoC) permette di anticipare le tattiche e le mosse imminenti dell\'attaccante.';
  if (cardId === 'BD-10') return 'Il monitoraggio Have I Been Pwned aziendale individua credenziali del personale trapelate e impone il reset forzato.';
  if (cardId === 'BD-11' || cardId === 'BD-12') return 'Vulnerability Assessment e Penetration Test rivelano proattivamente le debolezze della superficie prima del Red Team.';
  if (cardId === 'BR-06') return 'La notifica tempestiva al Garante (GDPR art. 33) evita le sanzioni amministrative per mancata segnalazione di data breach.';
  if (cardId === 'BR-05') return 'Il ripristino da backup offline immutabili è l\'unica misura affidabile per neutralizzare un ransomware senza pagare riscatti.';
  return `${c.family}: ${c.effect}`;
}

export function formatVulnLabel(vulnId: string): string {
  if (vulnId === 'SAFE') return 'Configurazione sicura';
  const v = VULNS_BY_SIM_ID[vulnId];
  return v ? `${v.id} (${v.name})` : vulnId;
}

export function formatEventTitle(eventId: EventId): string {
  return EVENTS_BY_ID[eventId]?.name ?? eventId;
}
