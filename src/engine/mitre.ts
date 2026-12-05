/**
 * Collegamento tra le carte di BREACH e il framework MITRE ATT&CK (Enterprise).
 * - carte Red: tattica e tecnica ATT&CK corrispondente;
 * - carte Blue: mitigazione ATT&CK (M####) corrispondente, quando esiste.
 * Riferimento: https://attack.mitre.org
 */

export interface Tattica {
  id: string;
  nome: string;
  /** Nome italiano breve, per l'interfaccia. */
  it: string;
  spiega: string;
}

/** Le 14 tattiche della matrice Enterprise, nell'ordine ufficiale. */
export const TATTICHE: Tattica[] = [
  { id: 'TA0043', nome: 'Reconnaissance', it: 'Ricognizione', spiega: 'Raccogliere informazioni sul bersaglio per pianificare l\'attacco.' },
  { id: 'TA0042', nome: 'Resource Development', it: 'Sviluppo risorse', spiega: 'Preparare strumenti, malware, domini e account da usare nell\'attacco.' },
  { id: 'TA0001', nome: 'Initial Access', it: 'Accesso iniziale', spiega: 'Entrare per la prima volta nella rete della vittima.' },
  { id: 'TA0002', nome: 'Execution', it: 'Esecuzione', spiega: 'Far girare codice malevolo su un sistema della vittima.' },
  { id: 'TA0003', nome: 'Persistence', it: 'Persistenza', spiega: 'Restare dentro anche dopo riavvii o cambi di password.' },
  { id: 'TA0004', nome: 'Privilege Escalation', it: 'Escalation dei privilegi', spiega: 'Ottenere permessi più alti, fino ad amministratore.' },
  { id: 'TA0005', nome: 'Defense Evasion', it: 'Elusione delle difese', spiega: 'Non farsi notare da antivirus e analisti.' },
  { id: 'TA0006', nome: 'Credential Access', it: 'Accesso alle credenziali', spiega: 'Rubare o indovinare password e chiavi.' },
  { id: 'TA0007', nome: 'Discovery', it: 'Scoperta interna', spiega: 'Esplorare la rete dall\'interno.' },
  { id: 'TA0008', nome: 'Lateral Movement', it: 'Movimento laterale', spiega: 'Spostarsi da un sistema all\'altro.' },
  { id: 'TA0009', nome: 'Collection', it: 'Raccolta', spiega: 'Raccogliere i dati che interessano.' },
  { id: 'TA0011', nome: 'Command and Control', it: 'Comando e controllo', spiega: 'Comunicare con i sistemi compromessi da remoto.' },
  { id: 'TA0010', nome: 'Exfiltration', it: 'Esfiltrazione', spiega: 'Portare i dati fuori dalla rete.' },
  { id: 'TA0040', nome: 'Impact', it: 'Impatto', spiega: 'Danneggiare: cifrare, alterare, bloccare, estorcere.' },
];

export const TATTICA_BY_ID: Record<string, Tattica> = Object.fromEntries(TATTICHE.map((t) => [t.id, t]));

export interface TecnicaAttack {
  /** ID ATT&CK, es. T1566.001 */
  id: string;
  nome: string;
  tattica: string;
}

export interface MappaRed {
  tecniche: TecnicaAttack[];
  /** Nota quando ATT&CK non copre del tutto la mossa (es. accesso fisico, disinformazione). */
  nota?: string;
}

const T = (id: string, nome: string, tattica: string): TecnicaAttack => ({ id, nome, tattica });

/** Carte Red → tecniche ATT&CK. */
export const MITRE_RED: Record<string, MappaRed> = {
  // Fase 1 — Ricognizione
  'K1-01': { tecniche: [T('T1593.002', 'Search Open Websites/Domains: Search Engines', 'TA0043')] },
  'K1-02': { tecniche: [T('T1589.002', 'Gather Victim Identity Information: Email Addresses', 'TA0043')] },
  'K1-03': { tecniche: [T('T1593.001', 'Search Open Websites/Domains: Social Media', 'TA0043')] },
  'K1-04': { tecniche: [T('T1596.005', 'Search Open Technical Databases: Scan Databases', 'TA0043')] },
  'K1-05': { tecniche: [T('T1589.001', 'Gather Victim Identity Information: Credentials', 'TA0043')] },
  'K1-06': { tecniche: [T('T1596.005', 'Search Open Technical Databases: Scan Databases', 'TA0043')] },
  'K1-07': { tecniche: [T('T1588.006', 'Obtain Capabilities: Vulnerabilities', 'TA0042')] },
  'K1-08': {
    tecniche: [T('T1596.001', 'Search Open Technical Databases: DNS/Passive DNS', 'TA0043'), T('T1596.002', 'Search Open Technical Databases: WHOIS', 'TA0043')],
  },
  'K1-09': { tecniche: [T('T1595.001', 'Active Scanning: Scanning IP Blocks', 'TA0043')] },
  'K1-10': { tecniche: [T('T1595.003', 'Active Scanning: Wordlist Scanning', 'TA0043')] },
  'K1-11': { tecniche: [T('T1595.002', 'Active Scanning: Vulnerability Scanning', 'TA0043')] },
  'K1-12': { tecniche: [T('T1595.002', 'Active Scanning: Vulnerability Scanning', 'TA0043')] },
  'K1-13': { tecniche: [T('T1595.002', 'Active Scanning: Vulnerability Scanning', 'TA0043')] },
  'K1-14': {
    tecniche: [T('T1591.001', 'Gather Victim Org Information: Determine Physical Locations', 'TA0043')],
    nota: 'Il sopralluogo fisico in sé non è una tecnica ATT&CK: ATT&CK descrive le informazioni raccolte.',
  },
  'K1-15': { tecniche: [T('T1598.004', 'Phishing for Information: Spearphishing Voice', 'TA0043')] },

  // Fase 2 — Preparazione
  'K2-01': { tecniche: [T('T1587.001', 'Develop Capabilities: Malware', 'TA0042')] },
  'K2-02': {
    tecniche: [T('T1583.001', 'Acquire Infrastructure: Domains', 'TA0042'), T('T1608.005', 'Stage Capabilities: Link Target', 'TA0042')],
  },
  'K2-03': { tecniche: [T('T1587.001', 'Develop Capabilities: Malware', 'TA0042')] },
  'K2-04': { tecniche: [T('T1588.005', 'Obtain Capabilities: Exploits', 'TA0042')] },
  'K2-05': { tecniche: [T('T1597.002', 'Search Closed Sources: Purchase Technical Data', 'TA0043')] },
  'K2-06': { tecniche: [T('T1588.007', 'Obtain Capabilities: Artificial Intelligence', 'TA0042')] },

  // Fase 3 — Consegna
  'K3-01': { tecniche: [T('T1566.002', 'Phishing: Spearphishing Link', 'TA0001')] },
  'K3-02': { tecniche: [T('T1566.001', 'Phishing: Spearphishing Attachment', 'TA0001')] },
  'K3-03': { tecniche: [T('T1204.002', 'User Execution: Malicious File', 'TA0002')] },
  'K3-04': { tecniche: [T('T1091', 'Replication Through Removable Media', 'TA0001')] },
  'K3-05': { tecniche: [T('T1566.004', 'Phishing: Spearphishing Voice', 'TA0001')] },
  'K3-06': {
    tecniche: [],
    nota: 'Il tailgating (entrare dietro a qualcuno con il badge) è un attacco fisico: ATT&CK non lo copre, perché descrive solo tecniche informatiche.',
  },
  'K3-07': { tecniche: [T('T1566.004', 'Phishing: Spearphishing Voice', 'TA0001')] },

  // Fase 4 — Accesso
  'K4-01': { tecniche: [T('T1204.002', 'User Execution: Malicious File', 'TA0002')] },
  'K4-02': { tecniche: [T('T1190', 'Exploit Public-Facing Application', 'TA0001')] },
  'K4-03': { tecniche: [T('T1190', 'Exploit Public-Facing Application', 'TA0001')] },
  'K4-04': { tecniche: [T('T1190', 'Exploit Public-Facing Application', 'TA0001')] },
  'K4-05': { tecniche: [T('T1110.004', 'Brute Force: Credential Stuffing', 'TA0006')] },
  'K4-06': { tecniche: [T('T1078.001', 'Valid Accounts: Default Accounts', 'TA0001')] },
  'K4-07': {
    tecniche: [T('T1110.001', 'Brute Force: Password Guessing', 'TA0006'), T('T1133', 'External Remote Services', 'TA0001')],
  },
  'K4-08': { tecniche: [T('T1199', 'Trusted Relationship', 'TA0001')] },
  'K4-09': {
    tecniche: [T('T1078', 'Valid Accounts', 'TA0001')],
    nota: 'L\'accesso al PC incustodito è fisico; ATT&CK descrive l\'uso della sessione valida rimasta aperta.',
  },
  'K4-10': { tecniche: [T('T1091', 'Replication Through Removable Media', 'TA0001')] },

  // Fase 5 — Controllo
  'K5-01': { tecniche: [T('T1505.003', 'Server Software Component: Web Shell', 'TA0003')] },
  'K5-02': { tecniche: [T('T1053.005', 'Scheduled Task/Job: Scheduled Task', 'TA0003')] },
  'K5-03': { tecniche: [T('T1548.003', 'Abuse Elevation Control Mechanism: Sudo and Sudo Caching', 'TA0004')] },
  'K5-04': { tecniche: [T('T1550.002', 'Use Alternate Authentication Material: Pass the Hash', 'TA0008')] },
  'K5-05': { tecniche: [T('T1047', 'Windows Management Instrumentation', 'TA0002'), T('T1059.001', 'Command and Scripting Interpreter: PowerShell', 'TA0002')] },
  'K5-06': { tecniche: [T('T1550.004', 'Use Alternate Authentication Material: Web Session Cookie', 'TA0008')] },
  'K5-07': { tecniche: [T('T1074.001', 'Data Staged: Local Data Staging', 'TA0009')] },
  'K5-08': { tecniche: [T('T1621', 'Multi-Factor Authentication Request Generation', 'TA0006')] },

  // Fase 6 — Comando
  'K6-01': { tecniche: [T('T1071.001', 'Application Layer Protocol: Web Protocols', 'TA0011')] },
  'K6-02': { tecniche: [T('T1071.004', 'Application Layer Protocol: DNS', 'TA0011'), T('T1572', 'Protocol Tunneling', 'TA0011')] },
  'K6-03': { tecniche: [T('T1584.005', 'Compromise Infrastructure: Botnet', 'TA0042')] },
  'K6-04': { tecniche: [T('T1102.002', 'Web Service: Bidirectional Communication', 'TA0011')] },
  'K6-05': { tecniche: [T('T1102', 'Web Service', 'TA0011'), T('T1041', 'Exfiltration Over C2 Channel', 'TA0010')] },

  // Fase 7 — Obiettivo
  'K7-01': { tecniche: [T('T1213', 'Data from Information Repositories', 'TA0009')] },
  'K7-02': { tecniche: [T('T1048', 'Exfiltration Over Alternative Protocol', 'TA0010')] },
  'K7-03': { tecniche: [T('T1213', 'Data from Information Repositories', 'TA0009')] },
  'K7-04': { tecniche: [T('T1565.001', 'Data Manipulation: Stored Data Manipulation', 'TA0040')] },
  'K7-05': { tecniche: [T('T1486', 'Data Encrypted for Impact', 'TA0040'), T('T1490', 'Inhibit System Recovery', 'TA0040')] },
  'K7-06': { tecniche: [T('T1499.001', 'Endpoint Denial of Service: OS Exhaustion Flood', 'TA0040')] },
  'K7-07': { tecniche: [T('T1657', 'Financial Theft', 'TA0040')] },
  'K7-08': {
    tecniche: [T('T1583.001', 'Acquire Infrastructure: Domains', 'TA0042')],
    nota: 'La disinformazione non è in ATT&CK: la descrive il framework DISARM. ATT&CK copre solo il dominio sosia usato per pubblicarla.',
  },
  'K7-09': {
    tecniche: [T('T1586.001', 'Compromise Accounts: Social Media Accounts', 'TA0042')],
    nota: 'L\'effetto sulla reputazione (falso scandalo) è disinformazione: la descrive il framework DISARM, non ATT&CK.',
  },
};

export interface MitigazioneAttack {
  id: string;
  nome: string;
}

export interface MappaBlue {
  mitigazioni: MitigazioneAttack[];
  nota?: string;
}

const M = (id: string, nome: string): MitigazioneAttack => ({ id, nome });

/** Carte Blue → mitigazioni ATT&CK. */
export const MITRE_BLUE: Record<string, MappaBlue> = {
  'BP-01': { mitigazioni: [M('M1051', 'Update Software')] },
  'BP-02': { mitigazioni: [M('M1042', 'Disable or Remove Feature or Program'), M('M1027', 'Password Policies')] },
  'BP-03': { mitigazioni: [M('M1032', 'Multi-factor Authentication')] },
  'BP-04': { mitigazioni: [M('M1050', 'Exploit Protection')], nota: 'Un WAF è l\'esempio tipico di Exploit Protection per le applicazioni web.' },
  'BP-05': { mitigazioni: [M('M1030', 'Network Segmentation'), M('M1037', 'Filter Network Traffic')] },
  'BP-06': { mitigazioni: [M('M1049', 'Antivirus/Antimalware'), M('M1054', 'Software Configuration')] },
  'BP-07': { mitigazioni: [M('M1017', 'User Training')] },
  'BP-08': { mitigazioni: [M('M1017', 'User Training'), M('M1018', 'User Account Management')] },
  'BP-09': { mitigazioni: [M('M1034', 'Limit Hardware Installation'), M('M1042', 'Disable or Remove Feature or Program')] },
  'BP-10': { mitigazioni: [M('M1032', 'Multi-factor Authentication'), M('M1030', 'Network Segmentation')] },
  'BP-11': { mitigazioni: [M('M1026', 'Privileged Account Management')] },
  'BP-12': { mitigazioni: [M('M1041', 'Encrypt Sensitive Information')] },
  'BP-13': { mitigazioni: [M('M1053', 'Data Backup')] },
  'BP-14': { mitigazioni: [], nota: 'Il prebunking contro la disinformazione non è in ATT&CK: è una contromisura del framework DISARM.' },
  'BD-01': { mitigazioni: [], nota: 'Il SIEM è rilevamento, non mitigazione: in ATT&CK corrisponde alle "Detection" e alle fonti dati di ogni tecnica.' },
  'BD-02': { mitigazioni: [M('M1031', 'Network Intrusion Prevention')] },
  'BD-03': { mitigazioni: [], nota: 'Rilevamento: in ATT&CK è la fonte dati "Application Log" delle tecniche web.' },
  'BD-04': { mitigazioni: [M('M1040', 'Behavior Prevention on Endpoint')] },
  'BD-05': { mitigazioni: [M('M1057', 'Data Loss Prevention')] },
  'BD-06': { mitigazioni: [M('M1056', 'Pre-compromise')] },
  'BD-07': { mitigazioni: [], nota: 'Sicurezza fisica: ATT&CK non la copre.' },
  'BD-08': { mitigazioni: [M('M1017', 'User Training')] },
  'BD-09': { mitigazioni: [M('M1019', 'Threat Intelligence Program')] },
  'BD-10': { mitigazioni: [M('M1027', 'Password Policies')] },
  'BD-11': { mitigazioni: [M('M1016', 'Vulnerability Scanning')] },
  'BD-12': { mitigazioni: [M('M1016', 'Vulnerability Scanning')] },
  'BD-13': { mitigazioni: [], nota: 'Le esche (honeypot, record civetta) sono descritte da MITRE Engage e D3FEND, non dalle mitigazioni ATT&CK.' },
  'BR-01': { mitigazioni: [], nota: 'Il piano di risposta agli incidenti fa parte della gestione degli incidenti (NIST SP 800-61), non di ATT&CK.' },
  'BR-02': { mitigazioni: [M('M1037', 'Filter Network Traffic')], nota: 'L\'isolamento dell\'host è una risposta: in D3FEND è "Network Isolation".' },
  'BR-03': { mitigazioni: [], nota: 'Threat hunting e ricostruzione: in ATT&CK si usano le "Detection" delle tecniche per cercarle.' },
  'BR-04': { mitigazioni: [M('M1027', 'Password Policies'), M('M1026', 'Privileged Account Management')] },
  'BR-05': { mitigazioni: [M('M1053', 'Data Backup')] },
  'BR-06': { mitigazioni: [], nota: 'Obbligo di legge (GDPR art. 33): fuori dal perimetro di ATT&CK.' },
  'BR-07': { mitigazioni: [], nota: 'Comunicazione di crisi: fuori dal perimetro di ATT&CK.' },
  'BR-08': { mitigazioni: [M('M1056', 'Pre-compromise')] },
  'BR-09': { mitigazioni: [], nota: 'Risposta alla disinformazione: framework DISARM.' },
};

/** Tutte le tecniche usate dal gioco, raggruppate per tattica (per disegnare la matrice). */
export function tecnichePerTattica(): Record<string, { tecnica: TecnicaAttack; carte: string[] }[]> {
  const out: Record<string, { tecnica: TecnicaAttack; carte: string[] }[]> = {};
  for (const [carta, m] of Object.entries(MITRE_RED)) {
    for (const t of m.tecniche) {
      const lista = (out[t.tattica] ??= []);
      const esistente = lista.find((x) => x.tecnica.id === t.id);
      if (esistente) esistente.carte.push(carta);
      else lista.push({ tecnica: t, carte: [carta] });
    }
  }
  for (const l of Object.values(out)) l.sort((a, b) => a.tecnica.id.localeCompare(b.tecnica.id));
  return out;
}

export const urlTecnica = (id: string) => `https://attack.mitre.org/techniques/${id.replace('.', '/')}/`;
export const urlMitigazione = (id: string) => `https://attack.mitre.org/mitigations/${id}/`;
