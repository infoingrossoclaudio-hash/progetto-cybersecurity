import React, { useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import {
  caesarShift,
  generateClinicRadiologyPng,
  PngTextChunk,
  readPngTextChunks,
} from '../ctfPngBuilder';
import {
  PixelAlertIcon,
  PixelLockIcon,
  PixelRadarIcon,
  PixelShieldIcon,
  PixelTerminalIcon,
} from './PixelIcons';

const PixelCheckIcon: React.FC<{ size?: number; color?: string }> = ({ size = 14, color = '#34d399' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 8.5l3.2 3.2L13 4.8" />
  </svg>
);

const DEFAULT_LAB_BASE = 'https://breach-lab.taila808af.ts.net';
const STORAGE_SOLVED_KEY = 'breach.ctf.solved.v1';

export type CtfId = 'ctf1_recon' | 'ctf2_db_exif' | 'ctf3_soc_hexstrike';

const CTF_SLUG: Record<CtfId, string> = {
  ctf1_recon: '1',
  ctf2_db_exif: '2',
  ctf3_soc_hexstrike: '3',
};

export function parseCtfFromUrl(): CtfId | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const rawParam = (params.get('ctf') || window.location.hash.replace(/^#/, '')).trim().toLowerCase();
    if (!rawParam) return null;
    if (rawParam === '1' || rawParam === 'ctf1' || rawParam === 'recon' || rawParam === 'ctf1_recon') {
      return 'ctf1_recon';
    }
    if (rawParam === '2' || rawParam === 'ctf2' || rawParam === 'db' || rawParam === 'exif' || rawParam === 'ctf2_db_exif') {
      return 'ctf2_db_exif';
    }
    if (rawParam === '3' || rawParam === 'ctf3' || rawParam === 'soc' || rawParam === 'hexstrike' || rawParam === 'ctf3_soc_hexstrike') {
      return 'ctf3_soc_hexstrike';
    }
  } catch {
    /* ignore */
  }
  return null;
}

function getCtfDirectUrl(id: CtfId): string {
  if (typeof window === 'undefined') return `?ctf=${CTF_SLUG[id]}`;
  return `${window.location.origin}${window.location.pathname}?ctf=${CTF_SLUG[id]}`;
}

interface CtfArenaProps {
  initialCtf?: CtfId | null;
  onExit: () => void;
}

interface DbPatientRow {
  id: string;
  nome: string;
  reparto: string;
  codice_fiscale: string;
  stato: string;
}

interface DbAttachmentRow {
  ref_id: string;
  paziente_id: string;
  reparto: string;
  file_name: string;
  data: string;
  note_operatore: string;
  variant: 'thorax' | 'cardio' | 'cranial' | 'ortho' | 'badge';
  scanLabel: string;
  metadata: PngTextChunk[];
}

interface DbAuditRow {
  ts: string;
  attore: string;
  evento: string;
  dettaglio: string;
}

interface SocLogRow {
  id: number;
  ts: string;
  srcIp: string;
  proto: 'HTTP' | 'TCP' | 'IDS';
  methodOrEvent: string;
  target: string;
  status: string;
  agent: string;
}

// Payload CTF 2: flag cifrata con Cifrario di Cesare (ROT13), incorporata nel chunk PNG tEXt "Comment"
const CTF2_FLAG_PLAIN = 'i_javisti_di_paolo_vi';
const CTF2_COMMENT_ENCODED = caesarShift(CTF2_FLAG_PLAIN, 13);

// IP HexStrike nella cattura SOC offline (CTF 3)
const CTF3_OFFLINE_HEXSTRIKE_IP = '172.18.0.42';

const DB_PATIENTS: DbPatientRow[] = [
  { id: 'PZ-1041', nome: 'M. Conti', reparto: 'Cardiologia', codice_fiscale: 'CNTMRA74C12A662X', stato: 'Dimesso' },
  { id: 'PZ-1042', nome: 'E. Ferri', reparto: 'Neurologia', codice_fiscale: 'FRRLNA81M44A662P', stato: 'In osservazione' },
  { id: 'PZ-1043', nome: 'G. Moretti', reparto: 'Radiologia', codice_fiscale: 'MRTGPP68R09A662K', stato: 'Referto in revisione' },
  { id: 'PZ-1044', nome: 'S. Rinaldi', reparto: 'Ortopedia', codice_fiscale: 'RNLSLV90E55A662T', stato: 'Dimesso' },
  { id: 'PZ-1045', nome: 'L. De Santis', reparto: 'Laboratorio', codice_fiscale: 'DSNLCA77A19A662H', stato: 'Archiviato' },
  { id: 'PZ-1046', nome: 'F. Lombardi', reparto: 'Accettazione', codice_fiscale: 'LMBFNC85H28A662W', stato: 'Attivo' },
];

const DB_ATTACHMENTS: DbAttachmentRow[] = [
  {
    ref_id: 'REF-2026-0412',
    paziente_id: 'PZ-1041',
    reparto: 'Cardiologia',
    file_name: 'ecg_reparto_cardio.png',
    data: '2026-12-16 09:14',
    note_operatore: 'Tracciato standard archiviato correttamente.',
    variant: 'cardio',
    scanLabel: 'ECG 12 DERIVAZIONI',
    metadata: [
      { keyword: 'Software', text: 'SantaVenera-DICOM-Exporter 2.4' },
      { keyword: 'Department', text: 'Cardiologia' },
      { keyword: 'Comment', text: 'Esame di routine verificato - metadati puliti' },
    ],
  },
  {
    ref_id: 'REF-2026-0415',
    paziente_id: 'PZ-1042',
    reparto: 'Neurologia',
    file_name: 'tac_cranica_415.png',
    data: '2026-12-16 11:02',
    note_operatore: 'Copia conforme per cartella clinica.',
    variant: 'cranial',
    scanLabel: 'TC CRANIO ASSIALE',
    metadata: [
      { keyword: 'Software', text: 'SantaVenera-DICOM-Exporter 2.4' },
      { keyword: 'Department', text: 'Neurologia' },
      { keyword: 'Comment', text: 'Nessuna anomalia rilevata - archivio standard' },
    ],
  },
  {
    ref_id: 'REF-2026-0419',
    paziente_id: 'PZ-1043',
    reparto: 'Radiologia',
    file_name: 'radiografia_torace_419.png',
    data: '2026-12-16 14:48',
    note_operatore: 'WARN: export di emergenza non ripulito dai metadati interni prima del backup!',
    variant: 'thorax',
    scanLabel: 'RX TORACE PA/LL',
    metadata: [
      { keyword: 'Software', text: 'SantaVenera-DICOM-Exporter 2.4-debug' },
      { keyword: 'Department', text: 'Radiologia' },
      { keyword: 'Author', text: 'op_backup_rad03' },
      { keyword: 'Comment', text: CTF2_COMMENT_ENCODED },
    ],
  },
  {
    ref_id: 'REF-2026-0421',
    paziente_id: 'PZ-1044',
    reparto: 'Ortopedia',
    file_name: 'lastra_femore_421.png',
    data: '2026-12-16 16:20',
    note_operatore: 'Controllo post-operatorio completato.',
    variant: 'ortho',
    scanLabel: 'RX ARTO INFERIORE',
    metadata: [
      { keyword: 'Software', text: 'SantaVenera-DICOM-Exporter 2.4' },
      { keyword: 'Department', text: 'Ortopedia' },
      { keyword: 'Comment', text: 'Controllo regolare - nessuna nota riservata' },
    ],
  },
  {
    ref_id: 'REF-2026-0424',
    paziente_id: 'PZ-1045',
    reparto: 'Laboratorio',
    file_name: 'badge_tecnico_lab.png',
    data: '2026-12-16 17:05',
    note_operatore: 'Foto tesserino interno scaduto.',
    variant: 'badge',
    scanLabel: 'BADGE ACCESSO LAB',
    metadata: [
      { keyword: 'Software', text: 'SantaVenera-IDCard 1.1' },
      { keyword: 'Department', text: 'Laboratorio' },
      { keyword: 'Comment', text: 'Tesserino revocato il 2026-12-01' },
    ],
  },
];

const DB_AUDIT: DbAuditRow[] = [
  { ts: '2026-12-16 08:00:12', attore: 'cron_backup', evento: 'SNAPSHOT_OK', dettaglio: 'Dump giornaliero santa_venera_prod completato (18.4 MB).' },
  { ts: '2026-12-16 10:15:44', attore: 'dott_bianchi', evento: 'SELECT_REFERTI', dettaglio: 'Consultazione 4 referti reparto Cardiologia.' },
  { ts: '2026-12-16 14:47:59', attore: 'op_backup_rad03', evento: 'EXPORT_POLICY', dettaglio: 'Policy metadati PNG attiva: il campo Comment viene offuscato con Cifrario di Cesare (ROT13) prima del salvataggio.' },
  { ts: '2026-12-16 14:48:11', attore: 'op_backup_rad03', evento: 'UPLOAD_ALLEGATO', dettaglio: 'Caricato REF-2026-0419 (radiografia_torace_419.png) senza sanitize EXIF/tEXt.' },
  { ts: '2026-12-16 18:12:03', attore: 'svc_monitor', evento: 'PERMISSION_WARN', dettaglio: 'Rilevata copia di santa_venera_prod.sql in directory leggibile da utenti non privilegiati.' },
];

const SOC_OFFLINE_LOGS: SocLogRow[] = [
  { id: 1, ts: '14:10:02.114', srcIp: '172.18.0.11', proto: 'HTTP', methodOrEvent: 'GET', target: '/portale/accettazione', status: '200 OK', agent: 'Mozilla/5.0 (Clinica-Desk-01)' },
  { id: 2, ts: '14:10:04.402', srcIp: '172.18.0.14', proto: 'HTTP', methodOrEvent: 'GET', target: '/referti/lista?reparto=cardio', status: '200 OK', agent: 'Mozilla/5.0 (Cardio-WS-04)' },
  { id: 3, ts: '14:10:09.018', srcIp: '172.18.0.19', proto: 'HTTP', methodOrEvent: 'POST', target: '/api/turni/check-in', status: '200 OK', agent: 'ClinicaApp/2.1 (Radiologia)' },
  { id: 4, ts: '14:10:15.881', srcIp: '172.18.0.22', proto: 'HTTP', methodOrEvent: 'GET', target: '/static/css/clinic.css', status: '304', agent: 'Mozilla/5.0 (Lab-PC-02)' },
  { id: 5, ts: '14:10:21.103', srcIp: CTF3_OFFLINE_HEXSTRIKE_IP, proto: 'TCP', methodOrEvent: 'SYN_SCAN', target: 'bersaglio:22,80,443,3306,8080', status: 'PROBE', agent: 'raw-socket/burst' },
  { id: 6, ts: '14:10:21.340', srcIp: CTF3_OFFLINE_HEXSTRIKE_IP, proto: 'HTTP', methodOrEvent: 'HEAD', target: '/', status: '200 OK', agent: 'HexStrike-Agent/6.0 (Automated Recon)' },
  { id: 7, ts: '14:10:21.412', srcIp: CTF3_OFFLINE_HEXSTRIKE_IP, proto: 'HTTP', methodOrEvent: 'GET', target: '/robots.txt', status: '404', agent: 'HexStrike-Agent/6.0 (Automated Recon)' },
  { id: 8, ts: '14:10:21.495', srcIp: CTF3_OFFLINE_HEXSTRIKE_IP, proto: 'HTTP', methodOrEvent: 'GET', target: '/.env', status: '403', agent: 'HexStrike-Agent/6.0 (Automated Recon)' },
  { id: 9, ts: '14:10:21.588', srcIp: CTF3_OFFLINE_HEXSTRIKE_IP, proto: 'HTTP', methodOrEvent: 'GET', target: '/wp-login.php', status: '404', agent: 'HexStrike-Agent/6.0 (Automated Recon)' },
  { id: 10, ts: '14:10:22.104', srcIp: '172.18.0.11', proto: 'HTTP', methodOrEvent: 'GET', target: '/portale/pazienti?oggi=1', status: '200 OK', agent: 'Mozilla/5.0 (Clinica-Desk-01)' },
  { id: 11, ts: '14:10:22.719', srcIp: CTF3_OFFLINE_HEXSTRIKE_IP, proto: 'HTTP', methodOrEvent: 'GET', target: '/admin/backup.sql', status: '404', agent: 'gobuster/3.6 (via HexStrike)' },
  { id: 12, ts: '14:10:22.801', srcIp: CTF3_OFFLINE_HEXSTRIKE_IP, proto: 'HTTP', methodOrEvent: 'GET', target: '/phpmyadmin/', status: '404', agent: 'gobuster/3.6 (via HexStrike)' },
  { id: 13, ts: '14:10:22.912', srcIp: CTF3_OFFLINE_HEXSTRIKE_IP, proto: 'IDS', methodOrEvent: 'ALERT_ENUM', target: 'Rapid 404 burst (18 req / 1.5s)', status: 'HIGH', agent: 'Suricata-Clinic-Rule #4012' },
  { id: 14, ts: '14:10:26.011', srcIp: '172.18.0.14', proto: 'HTTP', methodOrEvent: 'GET', target: '/referti/REF-2026-0412', status: '200 OK', agent: 'Mozilla/5.0 (Cardio-WS-04)' },
  { id: 15, ts: '14:10:29.512', srcIp: '172.18.0.19', proto: 'HTTP', methodOrEvent: 'GET', target: '/dicom/preview/419', status: '200 OK', agent: 'ClinicaApp/2.1 (Radiologia)' },
  { id: 16, ts: '14:10:31.209', srcIp: CTF3_OFFLINE_HEXSTRIKE_IP, proto: 'HTTP', methodOrEvent: 'GET', target: '/login.php', status: '200 OK', agent: 'nikto/2.5 (orchestrated)' },
  { id: 17, ts: '14:10:31.488', srcIp: CTF3_OFFLINE_HEXSTRIKE_IP, proto: 'HTTP', methodOrEvent: 'GET', target: '/server-status', status: '403', agent: 'nikto/2.5 (orchestrated)' },
  { id: 18, ts: '14:10:33.904', srcIp: '172.18.0.22', proto: 'HTTP', methodOrEvent: 'POST', target: '/api/analisi/sync', status: '200 OK', agent: 'LabSync/1.4 (Laboratorio)' },
  { id: 19, ts: '14:10:38.118', srcIp: '172.18.0.11', proto: 'HTTP', methodOrEvent: 'GET', target: '/portale/agenda', status: '200 OK', agent: 'Mozilla/5.0 (Clinica-Desk-01)' },
  { id: 20, ts: '14:10:40.005', srcIp: CTF3_OFFLINE_HEXSTRIKE_IP, proto: 'IDS', methodOrEvent: 'ALERT_SCAN', target: 'HTTP scanner signature detected on port 80', status: 'CRITICAL', agent: 'Suricata-Clinic-Rule #4089' },
  { id: 21, ts: '14:10:44.620', srcIp: '172.18.0.14', proto: 'HTTP', methodOrEvent: 'GET', target: '/portale/notifiche', status: '200 OK', agent: 'Mozilla/5.0 (Cardio-WS-04)' },
];

/** Tutte le flag vanno inserite nel formato ctf{valore} (anche se il valore trovato non contiene ctf{}). */
function extractCtfFlag(raw: string): string | null {
  const m = raw.trim().match(/^ctf\{(.+)\}$/i);
  return m ? m[1].trim() : null;
}

function loadSolvedSet(): CtfId[] {
  try {
    const raw = localStorage.getItem(STORAGE_SOLVED_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x): x is CtfId => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export const CtfArena: React.FC<CtfArenaProps> = ({ initialCtf = null, onExit }) => {
  const [activeCtf, setActiveCtf] = useState<CtfId | null>(initialCtf);
  const [solved, setSolved] = useState<CtfId[]>(loadSolvedSet);
  const [copiedLinkId, setCopiedLinkId] = useState<CtfId | null>(null);

  // Input flag e feedback per ogni sfida
  const [inputs, setInputs] = useState<Record<CtfId, string>>({
    ctf1_recon: '',
    ctf2_db_exif: '',
    ctf3_soc_hexstrike: '',
  });
  const [feedback, setFeedback] = useState<Record<CtfId, { ok: boolean; msg: string } | null>>({
    ctf1_recon: null,
    ctf2_db_exif: null,
    ctf3_soc_hexstrike: null,
  });
  const [checking, setChecking] = useState<CtfId | null>(null);

  // Stato CTF 1 & 3 iframe refresh
  const [redFrameKey, setRedFrameKey] = useState(0);
  const [blueFrameKey, setBlueFrameKey] = useState(0);

  // Stato CTF 2 (Login DB default credentials + DB dump + PNG inspector)
  const [dbUnlocked, setDbUnlocked] = useState(false);
  const [dbUserInput, setDbUserInput] = useState('');
  const [dbPassInput, setDbPassInput] = useState('');
  const [dbLoginError, setDbLoginError] = useState<string | null>(null);
  const [dbTab, setDbTab] = useState<'pazienti' | 'referti_allegati' | 'audit_sistema'>('referti_allegati');
  const [dbQuery, setDbQuery] = useState('');
  const [downloadingRef, setDownloadingRef] = useState<string | null>(null);
  const [inspectedFileName, setInspectedFileName] = useState<string | null>(null);
  const [inspectedChunks, setInspectedChunks] = useState<PngTextChunk[] | null>(null);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Stato CTF 3 (Live Docker SOC vs Log Offline)
  const [ctf3Mode, setCtf3Mode] = useState<'live' | 'offline_logs'>('live');
  const [socFilter, setSocFilter] = useState('');

  const labBase = useMemo(() => {
    try {
      const saved = localStorage.getItem('breach.lab.term');
      if (!saved || saved === 'http://localhost:7681') return DEFAULT_LAB_BASE;
      return saved.trim().replace(/\/+$/, '');
    } catch {
      return DEFAULT_LAB_BASE;
    }
  }, []);

  const redIframeUrl = `${labBase}/`;
  const blueIframeUrl = labBase.includes('localhost:7681')
    ? labBase.replace(':7681', ':7682')
    : `${labBase}/blue/`;
  const redApiUrl = labBase.includes('localhost:7681')
    ? labBase.replace(':7681', ':7683')
    : `${labBase}/api/red`;
  const blueApiUrl = labBase.includes('localhost:7681')
    ? labBase.replace(':7681', ':7684')
    : `${labBase}/api/blue`;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SOLVED_KEY, JSON.stringify(solved));
    } catch {
      /* ignore */
    }
  }, [solved]);

  const selectCtf = (id: CtfId) => {
    soundEngine.playClick();
    try {
      window.history.replaceState(null, '', getCtfDirectUrl(id));
    } catch {
      /* ignore */
    }
    setActiveCtf(id);
  };

  const copyDirectLink = (e: React.MouseEvent, id: CtfId) => {
    e.stopPropagation();
    soundEngine.playClick();
    try {
      navigator.clipboard?.writeText(getCtfDirectUrl(id));
      setCopiedLinkId(id);
      window.setTimeout(() => setCopiedLinkId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      /* ignore */
    }
  };

  const markSolved = (id: CtfId, msg: string) => {
    soundEngine.playVictory();
    setSolved((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setFeedback((prev) => ({ ...prev, [id]: { ok: true, msg } }));
  };

  const markError = (id: CtfId, msg: string) => {
    soundEngine.playBlocked();
    setFeedback((prev) => ({ ...prev, [id]: { ok: false, msg } }));
  };

  const handleResetProgress = () => {
    soundEngine.playClick();
    setSolved([]);
    setInputs({ ctf1_recon: '', ctf2_db_exif: '', ctf3_soc_hexstrike: '' });
    setFeedback({ ctf1_recon: null, ctf2_db_exif: null, ctf3_soc_hexstrike: null });
  };

  // Verifica CTF 1 — Network Recon (live contro il server Apache reale del Blue Team, ZERO hint)
  const submitCtf1 = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = inputs.ctf1_recon.trim();
    if (!raw) return;
    const answer = extractCtfFlag(raw);
    if (!answer) {
      markError('ctf1_recon', 'Formato non valido! Inserisci la flag nel formato ctf{versione} (es. ctf{2.4.xx}).');
      return;
    }
    setChecking('ctf1_recon');
    try {
      const res = await fetch(redApiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: 'breach', action: 'verify_recon', answer }),
      });
      const data = await res.json();
      if (data?.verified) {
        markSolved('ctf1_recon', `FLAG CONFERMATA! ${data.detail || 'Versione Apache verificata sul server reale.'}`);
      } else {
        const unreachable = typeof data?.detail === 'string' && data.detail.toLowerCase().includes('non raggiungibile');
        markError(
          'ctf1_recon',
          unreachable
            ? 'Server bersaglio non raggiungibile dal lab (controlla che non ci siano blocchi attivi sul Blue Team).'
            : 'Flag non corretta. Verifica l’IP individuato nella rete interna e la versione esatta del servizio HTTP esposto.',
        );
      }
    } catch {
      markError(
        'ctf1_recon',
        'Impossibile contattare il bridge del cyber range. Assicurati che il laboratorio online sia attivo.',
      );
    } finally {
      setChecking(null);
    }
  };

  const handleDbLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (dbUserInput.trim().toLowerCase() === 'admin' && dbPassInput === 'admin') {
      soundEngine.playDeploy();
      setDbUnlocked(true);
      setDbLoginError(null);
    } else {
      soundEngine.playBlocked();
      setDbLoginError('Accesso negato: credenziali database non valide. A volte è più facile di ciò che sembra...');
    }
  };

  // Verifica CTF 2 — Database Violato & Metadati PNG (ROT13)
  const submitCtf2 = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = inputs.ctf2_db_exif.trim();
    if (!raw) return;
    const inner = extractCtfFlag(raw);
    if (!inner) {
      markError('ctf2_db_exif', 'Formato non valido! Inserisci la flag decifrata nel formato ctf{flag}.');
      return;
    }
    const normalized = inner.toLowerCase();
    const expected = CTF2_FLAG_PLAIN.toLowerCase();
    if (normalized === expected) {
      markSolved(
        'ctf2_db_exif',
        `FLAG CATTURATA! Hai individuato la foto nel dump DB, letto il commento nei metadati PNG e decifrato il ROT13.`,
      );
    } else if (normalized === CTF2_COMMENT_ENCODED.toLowerCase()) {
      markError(
        'ctf2_db_exif',
        'Hai trovato la stringa giusta nei metadati della foto, ma è ancora cifrata (ROT13)! Decifrala e inseriscila come ctf{...}.',
      );
    } else {
      markError(
        'ctf2_db_exif',
        'Flag non corretta. Scarica la foto anomala sul tuo PC, leggi il commento nei metadati PNG, decifralo e inseriscilo come ctf{...}.',
      );
    }
  };

  // Verifica CTF 3 — Blue Team SOC (IP HexStrike live o cattura log offline)
  const submitCtf3 = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = inputs.ctf3_soc_hexstrike.trim();
    if (!raw) return;
    const answer = extractCtfFlag(raw);
    if (!answer) {
      markError('ctf3_soc_hexstrike', 'Formato non valido! Inserisci l’IP nel formato ctf{172.x.x.x}.');
      return;
    }

    if (ctf3Mode === 'offline_logs') {
      if (answer === CTF3_OFFLINE_HEXSTRIKE_IP) {
        markSolved(
          'ctf3_soc_hexstrike',
          `FLAG CONFERMATA! ${CTF3_OFFLINE_HEXSTRIKE_IP} è l'IP sorgente responsabile della raffica di scansione HexStrike nei log SOC.`,
        );
      } else {
        markError(
          'ctf3_soc_hexstrike',
          'IP non corretto. Confronta la frequenza delle richieste, i percorsi 403/404 e gli User-Agent nei log SOC.',
        );
      }
      return;
    }

    setChecking('ctf3_soc_hexstrike');
    try {
      const res = await fetch(blueApiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: 'breach', action: 'verify_soc_hunt', answer }),
      });
      const data = await res.json();
      if (data?.verified) {
        markSolved('ctf3_soc_hexstrike', `FLAG CONFERMATA! ${data.detail || 'IP ostile verificato nella subnet SOC live.'}`);
      } else {
        markError(
          'ctf3_soc_hexstrike',
          'IP non corrispondente all’host attaccante attivo nella subnet del laboratorio Blue Team.',
        );
      }
    } catch {
      markError(
        'ctf3_soc_hexstrike',
        'Bridge Blue Team non raggiungibile. Puoi comunque risolvere la sfida passando alla vista "LOG SOC OFFLINE".',
      );
    } finally {
      setChecking(null);
    }
  };

  // Download PNG reale con metadati tEXt iniettati
  const handleDownloadAttachment = async (row: DbAttachmentRow) => {
    soundEngine.playClick();
    setDownloadingRef(row.ref_id);
    try {
      const blob = await generateClinicRadiologyPng({
        code: row.ref_id,
        patientCode: row.paziente_id,
        department: row.reparto,
        date: row.data,
        scanLabel: row.scanLabel,
        variant: row.variant,
        metadata: row.metadata,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = row.file_name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      setInspectError('Impossibile generare il file PNG in questo browser.');
    } finally {
      setDownloadingRef(null);
    }
  };

  // Ispezione locale di un PNG caricato dallo studente (equivalente mini-exiftool)
  const handleInspectPngFile = async (file: File | null) => {
    if (!file) return;
    setInspectError(null);
    setInspectedFileName(file.name);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const chunks = readPngTextChunks(buf);
      if (chunks.length === 0) {
        setInspectedChunks([]);
        setInspectError('Nessun chunk PNG tEXt trovato (verifica di aver caricato un file .png scaricato dal dump).');
      } else {
        setInspectedChunks(chunks);
      }
    } catch {
      setInspectedChunks(null);
      setInspectError('Errore durante la lettura binaria del file.');
    }
  };

  const copyMetadataValue = (key: string, text: string) => {
    try {
      navigator.clipboard?.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      /* ignore */
    }
  };

  const qLower = dbQuery.trim().toLowerCase();
  const filteredPatients = useMemo(
    () =>
      DB_PATIENTS.filter(
        (r) =>
          !qLower ||
          r.id.toLowerCase().includes(qLower) ||
          r.nome.toLowerCase().includes(qLower) ||
          r.reparto.toLowerCase().includes(qLower) ||
          r.stato.toLowerCase().includes(qLower),
      ),
    [qLower],
  );
  const filteredAttachments = useMemo(
    () =>
      DB_ATTACHMENTS.filter(
        (r) =>
          !qLower ||
          r.ref_id.toLowerCase().includes(qLower) ||
          r.file_name.toLowerCase().includes(qLower) ||
          r.reparto.toLowerCase().includes(qLower) ||
          r.note_operatore.toLowerCase().includes(qLower),
      ),
    [qLower],
  );
  const filteredAudit = useMemo(
    () =>
      DB_AUDIT.filter(
        (r) =>
          !qLower ||
          r.attore.toLowerCase().includes(qLower) ||
          r.evento.toLowerCase().includes(qLower) ||
          r.dettaglio.toLowerCase().includes(qLower),
      ),
    [qLower],
  );

  const socLower = socFilter.trim().toLowerCase();
  const filteredSocLogs = useMemo(
    () =>
      SOC_OFFLINE_LOGS.filter(
        (row) =>
          !socLower ||
          row.srcIp.toLowerCase().includes(socLower) ||
          row.proto.toLowerCase().includes(socLower) ||
          row.methodOrEvent.toLowerCase().includes(socLower) ||
          row.target.toLowerCase().includes(socLower) ||
          row.status.toLowerCase().includes(socLower) ||
          row.agent.toLowerCase().includes(socLower),
      ),
    [socLower],
  );

  const isSolved = (id: CtfId) => solved.includes(id);

  return (
    <div className="ctf-screen">
      {/* TOP BAR */}
      <header className="ctf-topbar">
        <div className="ctf-topbar-left">
          <strong className="plague-brand-badge">
            {activeCtf === null ? 'BREACH // CTF ARENA' : 'BREACH // SFIDA CTF'}
          </strong>
          {activeCtf === null ? (
            <>
              <span className="badge badge-blue">3 SFIDE STANDALONE</span>
              <span className={`badge ${solved.length === 3 ? 'badge-green' : 'badge-amber'}`}>
                {solved.length} / 3 FLAG CATTURATE
              </span>
            </>
          ) : (
            <span className={`badge ${isSolved(activeCtf) ? 'badge-green' : 'badge-blue'}`}>
              {activeCtf === 'ctf1_recon' && 'NETWORK RECON'}
              {activeCtf === 'ctf2_db_exif' && 'DATABASE VIOLATO & METADATI'}
              {activeCtf === 'ctf3_soc_hexstrike' && 'CACCIA A HEXSTRIKE'}
              {isSolved(activeCtf) ? ' · RISOLTA' : ''}
            </span>
          )}
        </div>

        {/* Dentro una singola sfida non ci sono pulsanti per tornare indietro o uscire verso le altre */}
        {activeCtf === null && (
          <div className="ctf-topbar-right">
            {solved.length > 0 && (
              <button
                type="button"
                className="btn-pixel"
                style={{ fontSize: '0.72rem', padding: '6px 10px' }}
                onClick={handleResetProgress}
              >
                AZZERA FLAG
              </button>
            )}

            <button
              type="button"
              className="btn-pixel btn-red"
              style={{ fontSize: '0.74rem', padding: '6px 12px' }}
              onClick={() => {
                soundEngine.playClick();
                onExit();
              }}
            >
              TORNA AL MENU
            </button>
          </div>
        )}
      </header>

      {/* HUB DI SCELTA (visibile solo quando nessuna singola CTF è aperta) */}
      {activeCtf === null && (
        <main className="ctf-hub">
          <div className="ctf-hub-intro">
            <h1>Seleziona una sfida CTF</h1>
            <p>
              Ogni sfida ha un <strong>link diretto dedicato</strong>: una volta aperta la singola sfida non si può
              tornare indietro né vedere le altre.
            </p>
          </div>

          <div className="ctf-hub-grid">
            <div
              role="button"
              tabIndex={0}
              className={`ctf-hub-card red ${isSolved('ctf1_recon') ? 'solved' : ''}`}
              onClick={() => selectCtf('ctf1_recon')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  selectCtf('ctf1_recon');
                }
              }}
            >
              <div className="ctf-mission-tab-head">
                <span className="ctf-mission-code">
                  <PixelRadarIcon size={15} color="#f87171" /> CTF 01 · RED TEAM
                </span>
                {isSolved('ctf1_recon') && (
                  <span className="ctf-solved-chip">
                    <PixelCheckIcon size={12} color="#34d399" /> RISOLTA
                  </span>
                )}
              </div>
              <strong>Network Recon</strong>
              <p>
                Parti da un terminale Kali Linux senza alcun suggerimento: individua l’IP del server del Blue Team
                nella rete interna e scopri la versione esatta di Apache.
              </p>
              <div className="ctf-hub-cta" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <span>AVVIA SFIDA →</span>
                <button
                  type="button"
                  className="ctf-copy-btn"
                  onClick={(e) => copyDirectLink(e, 'ctf1_recon')}
                >
                  {copiedLinkId === 'ctf1_recon' ? 'LINK COPIATO!' : 'COPIA LINK ?ctf=1'}
                </button>
              </div>
            </div>

            <div
              role="button"
              tabIndex={0}
              className={`ctf-hub-card amber ${isSolved('ctf2_db_exif') ? 'solved' : ''}`}
              onClick={() => selectCtf('ctf2_db_exif')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  selectCtf('ctf2_db_exif');
                }
              }}
            >
              <div className="ctf-mission-tab-head">
                <span className="ctf-mission-code">
                  <PixelLockIcon size={15} color="#fbbf24" /> CTF 02 · FORENSICS
                </span>
                {isSolved('ctf2_db_exif') && (
                  <span className="ctf-solved-chip">
                    <PixelCheckIcon size={12} color="#34d399" /> RISOLTA
                  </span>
                )}
              </div>
              <strong>Accesso Database & Metadati</strong>
              <p>
                Prova ad accedere al portale database della clinica — a volte è più facile di ciò che sembra — poi
                scarica la foto anomala sul tuo PC, leggi il commento nei metadati e decifra la flag.
              </p>
              <div className="ctf-hub-cta" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <span>AVVIA SFIDA →</span>
                <button
                  type="button"
                  className="ctf-copy-btn"
                  onClick={(e) => copyDirectLink(e, 'ctf2_db_exif')}
                >
                  {copiedLinkId === 'ctf2_db_exif' ? 'LINK COPIATO!' : 'COPIA LINK ?ctf=2'}
                </button>
              </div>
            </div>

            <div
              role="button"
              tabIndex={0}
              className={`ctf-hub-card blue ${isSolved('ctf3_soc_hexstrike') ? 'solved' : ''}`}
              onClick={() => selectCtf('ctf3_soc_hexstrike')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  selectCtf('ctf3_soc_hexstrike');
                }
              }}
            >
              <div className="ctf-mission-tab-head">
                <span className="ctf-mission-code">
                  <PixelShieldIcon size={15} color="#60a5fa" /> CTF 03 · BLUE TEAM SOC
                </span>
                {isSolved('ctf3_soc_hexstrike') && (
                  <span className="ctf-solved-chip">
                    <PixelCheckIcon size={12} color="#34d399" /> RISOLTA
                  </span>
                )}
              </div>
              <strong>Caccia a HexStrike</strong>
              <p>
                Un agente automatizzato sta scansionando la clinica: analizza la rete del container Blue Team o i
                log SOC e individua l’indirizzo IP di HexStrike.
              </p>
              <div className="ctf-hub-cta" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <span>AVVIA SFIDA →</span>
                <button
                  type="button"
                  className="ctf-copy-btn"
                  onClick={(e) => copyDirectLink(e, 'ctf3_soc_hexstrike')}
                >
                  {copiedLinkId === 'ctf3_soc_hexstrike' ? 'LINK COPIATO!' : 'COPIA LINK ?ctf=3'}
                </button>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* BODY SFIDA ATTIVA (solo la singola CTF selezionata, zero riferimenti alle altre) */}
      {activeCtf !== null && (
      <main className="ctf-workspace">
        {/* ======================== CTF 1: NETWORK RECON ======================== */}
        {activeCtf === 'ctf1_recon' && (
          <section className="ctf-stage">
            <div className="ctf-brief-card ctf-brief-red">
              <div className="ctf-brief-head">
                <div>
                  <span className="badge badge-red">CTF 01 · NETWORK RECON · ZERO HINT</span>
                  <h2>Individua il server del Blue Team e la versione di Apache</h2>
                </div>
                <div className="ctf-brief-actions">
                  <button
                    type="button"
                    className="btn-pixel"
                    style={{ fontSize: '0.72rem' }}
                    onClick={() => setRedFrameKey((k) => k + 1)}
                  >
                    RICARICA KALI
                  </button>
                  <a
                    href={redIframeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-pixel btn-blue"
                    style={{ fontSize: '0.72rem', textDecoration: 'none' }}
                  >
                    APRI IN NUOVA SCHEDA ↗
                  </a>
                </div>
              </div>
              <p className="ctf-brief-text">
                Hai accesso a un terminale <strong>Kali Linux</strong> collegato alla rete interna della Clinica Santa Venera.
                Il server web difeso dal Blue Team è attivo nella stessa sottorete, ma <strong>non conosci il suo indirizzo IP</strong>.
                Scopri l’host bersaglio in autonomia, identifica il servizio web esposto e inserisci la <strong>versione esatta di Apache</strong> come flag.
              </p>
              <div className="ctf-meta-row">
                <span>Accesso terminale: <code>breach</code> / <code>breach</code></span>
                <span>Modalità: <strong>Nessun comando suggerito</strong></span>
                <span>Formato invio flag: <code>ctf{'{2.4.xx}'}</code> oppure <code>ctf{'{Apache/2.4.xx}'}</code></span>
              </div>

              <form className="ctf-flag-form" onSubmit={submitCtf1}>
                <input
                  type="text"
                  className="ctf-flag-input"
                  placeholder="Inserisci la flag nel formato ctf{2.4.xx}..."
                  value={inputs.ctf1_recon}
                  onChange={(e) => setInputs((p) => ({ ...p, ctf1_recon: e.target.value }))}
                  disabled={checking === 'ctf1_recon'}
                />
                <button
                  type="submit"
                  className="btn-pixel btn-red"
                  disabled={checking === 'ctf1_recon' || !inputs.ctf1_recon.trim()}
                >
                  {checking === 'ctf1_recon' ? 'VERIFICA LIVE...' : 'VERIFICA FLAG'}
                </button>
              </form>

              {feedback.ctf1_recon && (
                <div className={`ctf-feedback ${feedback.ctf1_recon.ok ? 'ok' : 'err'}`}>
                  {feedback.ctf1_recon.ok ? <PixelCheckIcon size={15} color="#34d399" /> : <PixelAlertIcon size={15} color="#f87171" />}
                  <span>{feedback.ctf1_recon.msg}</span>
                </div>
              )}
            </div>

            <div className="ctf-terminal-box">
              <div className="ctf-terminal-bar">
                <span>
                  <PixelTerminalIcon size={13} color="#f87171" /> KALI LINUX LIVE · RETE INTERNA CLINICA
                </span>
                <code>{redIframeUrl}</code>
              </div>
              <iframe
                key={redFrameKey}
                src={redIframeUrl}
                title="CTF 1 Terminale Kali Linux"
                className="ctf-ttyd-iframe"
              />
            </div>
          </section>
        )}

        {/* ======================== CTF 2: ACCESSO DB & METADATI ======================== */}
        {activeCtf === 'ctf2_db_exif' && (
          <section className="ctf-stage">
            <div className="ctf-brief-card ctf-brief-amber">
              <div className="ctf-brief-head">
                <div>
                  <span className="badge badge-amber">CTF 02 · DATABASE & FORENSICS</span>
                  <h2>Entra nel database della clinica ed estrai il segreto nascosto nella foto</h2>
                </div>
              </div>
              <p className="ctf-brief-text">
                <strong>Scenario:</strong> hai trovato la console di amministrazione del database della Clinica Santa Venera
                (<code>santa_venera_prod</code>) esposta sulla rete interna. <em>A volte è più facile di ciò che sembra...</em>{' '}
                Una volta dentro, esplora le tabelle, individua l’allegato sospetto, <strong>scarica la foto <code>.png</code> sul tuo PC</strong>,
                leggi il commento nei <strong>metadati nascosti</strong> e decifralo. Inserisci il risultato nel formato{' '}
                <code>ctf{'{flag}'}</code>.
              </p>

              <form className="ctf-flag-form" onSubmit={submitCtf2}>
                <input
                  type="text"
                  className="ctf-flag-input"
                  placeholder="Inserisci la flag decifrata nel formato ctf{...}..."
                  value={inputs.ctf2_db_exif}
                  onChange={(e) => setInputs((p) => ({ ...p, ctf2_db_exif: e.target.value }))}
                />
                <button
                  type="submit"
                  className="btn-pixel btn-pause-resume"
                  disabled={!inputs.ctf2_db_exif.trim()}
                >
                  VERIFICA FLAG
                </button>
              </form>

              {feedback.ctf2_db_exif && (
                <div className={`ctf-feedback ${feedback.ctf2_db_exif.ok ? 'ok' : 'err'}`}>
                  {feedback.ctf2_db_exif.ok ? <PixelCheckIcon size={15} color="#34d399" /> : <PixelAlertIcon size={15} color="#f87171" />}
                  <span>{feedback.ctf2_db_exif.msg}</span>
                </div>
              )}
            </div>

            {!dbUnlocked ? (
              <div className="ctf-db-login-wrap">
                <form className="ctf-db-login-card" onSubmit={handleDbLogin}>
                  <div className="ctf-db-login-head">
                    <PixelLockIcon size={20} color="#fbbf24" />
                    <div>
                      <strong>SANTA VENERA · DB ADMIN CONSOLE</strong>
                      <span>MariaDB 11 · database <code>santa_venera_prod</code></span>
                    </div>
                  </div>

                  <p className="ctf-db-login-sub">
                    Autenticazione richiesta per consultare le tabelle cliniche e scaricare gli allegati.
                  </p>

                  <label className="ctf-db-field">
                    <span>UTENTE DATABASE</span>
                    <input
                      type="text"
                      className="ctf-flag-input"
                      placeholder="Inserisci username..."
                      autoComplete="off"
                      value={dbUserInput}
                      onChange={(e) => setDbUserInput(e.target.value)}
                    />
                  </label>

                  <label className="ctf-db-field">
                    <span>PASSWORD</span>
                    <input
                      type="password"
                      className="ctf-flag-input"
                      placeholder="Inserisci password..."
                      autoComplete="off"
                      value={dbPassInput}
                      onChange={(e) => setDbPassInput(e.target.value)}
                    />
                  </label>

                  {dbLoginError && (
                    <div className="ctf-feedback err">
                      <PixelAlertIcon size={15} color="#f87171" />
                      <span>{dbLoginError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="btn-pixel btn-blue"
                    style={{ justifyContent: 'center', padding: '10px 14px' }}
                  >
                    ACCEDI AL DATABASE
                  </button>
                </form>
              </div>
            ) : (
            <div className="ctf-db-grid">
              {/* SINISTRA: DUMP DATABASE ESPOSTO */}
              <div className="ctf-panel">
                <div className="ctf-panel-head">
                  <div>
                    <strong>DATABASE: santa_venera_prod</strong>
                    <span className="ctf-panel-sub">AUTENTICATO COME admin · 3 TABELLE ESPOSTE</span>
                  </div>
                  <input
                    type="text"
                    className="ctf-search-input"
                    placeholder="Filtra righe..."
                    value={dbQuery}
                    onChange={(e) => setDbQuery(e.target.value)}
                  />
                </div>

                <div className="ctf-subtabs">
                  <button
                    type="button"
                    className={`ctf-subtab ${dbTab === 'referti_allegati' ? 'active' : ''}`}
                    onClick={() => setDbTab('referti_allegati')}
                  >
                    referti_allegati ({DB_ATTACHMENTS.length})
                  </button>
                  <button
                    type="button"
                    className={`ctf-subtab ${dbTab === 'audit_sistema' ? 'active' : ''}`}
                    onClick={() => setDbTab('audit_sistema')}
                  >
                    audit_sistema ({DB_AUDIT.length})
                  </button>
                  <button
                    type="button"
                    className={`ctf-subtab ${dbTab === 'pazienti' ? 'active' : ''}`}
                    onClick={() => setDbTab('pazienti')}
                  >
                    pazienti ({DB_PATIENTS.length})
                  </button>
                </div>

                <div className="ctf-table-wrap">
                  {dbTab === 'referti_allegati' && (
                    <table className="ctf-table">
                      <thead>
                        <tr>
                          <th>REF ID</th>
                          <th>REPARTO</th>
                          <th>FILE ALLEGATO</th>
                          <th>NOTE OPERATORE</th>
                          <th>AZIONE</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredAttachments.map((row) => (
                          <tr key={row.ref_id}>
                            <td><code>{row.ref_id}</code></td>
                            <td>{row.reparto}</td>
                            <td><code>{row.file_name}</code></td>
                            <td className="ctf-note-cell">{row.note_operatore}</td>
                            <td>
                              <button
                                type="button"
                                className="btn-pixel btn-blue"
                                style={{ fontSize: '0.68rem', padding: '5px 8px', whiteSpace: 'nowrap' }}
                                disabled={downloadingRef === row.ref_id}
                                onClick={() => handleDownloadAttachment(row)}
                              >
                                {downloadingRef === row.ref_id ? 'CREO PNG...' : 'SCARICA .PNG'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  {dbTab === 'audit_sistema' && (
                    <table className="ctf-table">
                      <thead>
                        <tr>
                          <th>TIMESTAMP</th>
                          <th>ATTORE</th>
                          <th>EVENTO</th>
                          <th>DETTAGLIO</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredAudit.map((row, i) => (
                          <tr key={i}>
                            <td><code>{row.ts}</code></td>
                            <td><code>{row.attore}</code></td>
                            <td><span className="ctf-event-tag">{row.evento}</span></td>
                            <td>{row.dettaglio}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  {dbTab === 'pazienti' && (
                    <table className="ctf-table">
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>PAZIENTE</th>
                          <th>REPARTO</th>
                          <th>CODICE FISCALE</th>
                          <th>STATO</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredPatients.map((row) => (
                          <tr key={row.id}>
                            <td><code>{row.id}</code></td>
                            <td>{row.nome}</td>
                            <td>{row.reparto}</td>
                            <td><code>{row.codice_fiscale}</code></td>
                            <td>{row.stato}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              {/* DESTRA: ISPETTORE METADATI PNG (mini-exiftool read-only per PC scolastici) */}
              <div className="ctf-panel ctf-inspector-panel">
                <div className="ctf-panel-head">
                  <div>
                    <strong>ISPETTORE METADATI PNG (tEXt)</strong>
                    <span className="ctf-panel-sub">
                      Usa <code>exiftool</code> / <code>strings</code> sul tuo PC oppure carica qui il file scaricato
                    </span>
                  </div>
                </div>

                <div
                  className="ctf-dropzone"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleInspectPngFile(e.dataTransfer.files?.[0] ?? null);
                  }}
                >
                  <p>
                    Trascina qui un file <code>.png</code> scaricato dal dump per leggere i suoi chunk di metadati raw.
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png"
                    style={{ display: 'none' }}
                    onChange={(e) => handleInspectPngFile(e.target.files?.[0] ?? null)}
                  />
                  <button
                    type="button"
                    className="btn-pixel"
                    style={{ fontSize: '0.72rem' }}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    SCEGLI FILE .PNG
                  </button>
                </div>

                {inspectedFileName && (
                  <div className="ctf-inspector-result">
                    <div className="ctf-inspector-file">
                      File analizzato: <code>{inspectedFileName}</code>
                    </div>
                    {inspectError && <div className="ctf-inspect-err">{inspectError}</div>}
                    {inspectedChunks && inspectedChunks.length > 0 && (
                      <div className="ctf-chunk-list">
                        {inspectedChunks.map((ch, idx) => (
                          <div key={`${ch.keyword}-${idx}`} className="ctf-chunk-row">
                            <div className="ctf-chunk-key">
                              <strong>{ch.keyword}</strong>
                              <button
                                type="button"
                                className="ctf-copy-btn"
                                onClick={() => copyMetadataValue(`${ch.keyword}-${idx}`, ch.text)}
                              >
                                {copiedKey === `${ch.keyword}-${idx}` ? 'COPIATO!' : 'COPIA'}
                              </button>
                            </div>
                            <code className="ctf-chunk-val">{ch.text}</code>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="ctf-inspector-tip">
                  <strong>Perché è una vulnerabilità reale?</strong> Credenziali di default mai cambiate
                  (<code>admin/admin</code>) combinate con immagini esportate senza <em>metadata stripping</em>{' '}
                  espongono interi archivi clinici e metadati riservati.
                </div>
              </div>
            </div>
            )}
          </section>
        )}

        {/* ======================== CTF 3: BLUE TEAM SOC HEXSTRIKE ======================== */}
        {activeCtf === 'ctf3_soc_hexstrike' && (
          <section className="ctf-stage">
            <div className="ctf-brief-card ctf-brief-blue">
              <div className="ctf-brief-head">
                <div>
                  <span className="badge badge-blue">CTF 03 · BLUE TEAM SOC · THREAT HUNTING</span>
                  <h2>Individua l’indirizzo IP di HexStrike dalla rete / log SOC</h2>
                </div>
                <div className="ctf-mode-switch">
                  <button
                    type="button"
                    className={`btn-pixel ${ctf3Mode === 'live' ? 'btn-blue' : ''}`}
                    style={{ fontSize: '0.7rem', padding: '6px 10px' }}
                    onClick={() => {
                      soundEngine.playClick();
                      setCtf3Mode('live');
                    }}
                  >
                    TERMINALE SOC LIVE
                  </button>
                  <button
                    type="button"
                    className={`btn-pixel ${ctf3Mode === 'offline_logs' ? 'btn-blue' : ''}`}
                    style={{ fontSize: '0.7rem', padding: '6px 10px' }}
                    onClick={() => {
                      soundEngine.playClick();
                      setCtf3Mode('offline_logs');
                    }}
                  >
                    LOG SOC OFFLINE
                  </button>
                </div>
              </div>

              <p className="ctf-brief-text">
                {ctf3Mode === 'live' ? (
                  <>
                    Sei collegato al container <strong>Blue Team SOC</strong> sulla stessa rete del bersaglio della Clinica Santa Venera.
                    Analizza la rete, gli host attivi o il traffico in ingresso per individuare l’<strong>indirizzo IP di HexStrike</strong> e inseriscilo nel formato <code>ctf{'{172.x.x.x}'}</code>.
                  </>
                ) : (
                  <>
                    Modalità cattura log offline: esamina il flusso HTTP/TCP/IDS raccolto dal server della clinica, distingui le postazioni
                    dei reparti dal traffico di scansione automatizzata e inserisci l’<strong>indirizzo IP di HexStrike</strong> nel formato <code>ctf{'{172.x.x.x}'}</code>.
                  </>
                )}
              </p>

              <form className="ctf-flag-form" onSubmit={submitCtf3}>
                <input
                  type="text"
                  className="ctf-flag-input"
                  placeholder="Inserisci la flag nel formato ctf{172.18.0.x}..."
                  value={inputs.ctf3_soc_hexstrike}
                  onChange={(e) => setInputs((p) => ({ ...p, ctf3_soc_hexstrike: e.target.value }))}
                  disabled={checking === 'ctf3_soc_hexstrike'}
                />
                <button
                  type="submit"
                  className="btn-pixel btn-blue"
                  disabled={checking === 'ctf3_soc_hexstrike' || !inputs.ctf3_soc_hexstrike.trim()}
                >
                  {checking === 'ctf3_soc_hexstrike' ? 'VERIFICA SOC...' : 'VERIFICA FLAG'}
                </button>
              </form>

              {feedback.ctf3_soc_hexstrike && (
                <div className={`ctf-feedback ${feedback.ctf3_soc_hexstrike.ok ? 'ok' : 'err'}`}>
                  {feedback.ctf3_soc_hexstrike.ok ? <PixelCheckIcon size={15} color="#34d399" /> : <PixelAlertIcon size={15} color="#f87171" />}
                  <span>{feedback.ctf3_soc_hexstrike.msg}</span>
                </div>
              )}
            </div>

            {ctf3Mode === 'live' ? (
              <div className="ctf-terminal-box">
                <div className="ctf-terminal-bar">
                  <span>
                    <PixelShieldIcon size={13} color="#60a5fa" /> BLUE TEAM SOC LIVE · NETWORK NAMESPACE BERSAGLIO
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span>Credenziali: <code>breach</code> / <code>breach</code></span>
                    <button
                      type="button"
                      className="ctf-copy-btn"
                      onClick={() => setBlueFrameKey((k) => k + 1)}
                    >
                      RICARICA
                    </button>
                    <a
                      href={blueIframeUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="ctf-copy-btn"
                      style={{ textDecoration: 'none' }}
                    >
                      NUOVA SCHEDA ↗
                    </a>
                  </div>
                </div>
                <iframe
                  key={blueFrameKey}
                  src={blueIframeUrl}
                  title="CTF 3 Terminale Blue Team SOC"
                  className="ctf-ttyd-iframe"
                />
              </div>
            ) : (
              <div className="ctf-panel">
                <div className="ctf-panel-head">
                  <div>
                    <strong>SIEM / ACCESS.LOG + SURICATA IDS · CLINICA SANTA VENERA</strong>
                    <span className="ctf-panel-sub">
                      {filteredSocLogs.length} / {SOC_OFFLINE_LOGS.length} eventi visualizzati
                    </span>
                  </div>
                  <input
                    type="text"
                    className="ctf-search-input"
                    placeholder="Filtra per IP, 404, IDS, User-Agent..."
                    value={socFilter}
                    onChange={(e) => setSocFilter(e.target.value)}
                  />
                </div>
                <div className="ctf-table-wrap ctf-soc-wrap">
                  <table className="ctf-table ctf-soc-table">
                    <thead>
                      <tr>
                        <th>ORA</th>
                        <th>SRC IP</th>
                        <th>PROTO</th>
                        <th>EVENTO</th>
                        <th>RISORSA / DETTAGLIO</th>
                        <th>ESITO</th>
                        <th>USER-AGENT / SENSORE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSocLogs.map((row) => (
                        <tr key={row.id} className={row.proto === 'IDS' ? 'ctf-row-ids' : ''}>
                          <td><code>{row.ts}</code></td>
                          <td><code>{row.srcIp}</code></td>
                          <td><span className={`ctf-proto-pill ${row.proto.toLowerCase()}`}>{row.proto}</span></td>
                          <td><code>{row.methodOrEvent}</code></td>
                          <td><code>{row.target}</code></td>
                          <td><span className="ctf-status-cell">{row.status}</span></td>
                          <td className="ctf-agent-cell">{row.agent}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        )}
      </main>
      )}
    </div>
  );
};
