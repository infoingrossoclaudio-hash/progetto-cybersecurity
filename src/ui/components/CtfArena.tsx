import React, { useMemo, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import {
  caesarShift,
  generateClinicRadiologyPng,
  PngTextChunk,
} from '../ctfPngBuilder';
import {
  PixelAlertIcon,
  PixelLockIcon,
  PixelShieldIcon,
  PixelTerminalIcon,
} from './PixelIcons';
import {
  CTF1_APACHE_VERSION,
  SimulatedKaliTerminal,
} from './SimulatedKaliTerminal';

const PixelCheckIcon: React.FC<{ size?: number; color?: string }> = ({ size = 14, color = '#34d399' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 8.5l3.2 3.2L13 4.8" />
  </svg>
);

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

const CTF3_COMPROMISED_USER = 'dott.ferrara';
const CTF3_FLAG_PLAIN = '1_settembre_2026';

interface SocEventRow {
  id: number;
  ts: string;
  user: string;
  reparto: string;
  evento: 'LOGIN_OK' | 'LOGIN_FAIL' | 'VIEW_REFERTO' | 'EXPORT_BULK' | 'LOGOUT';
  ip: string;
  location: string;
  risorsa: string;
}

// Payload CTF 2: flag cifrata con Cifrario di Cesare (ROT13), incorporata nel chunk PNG tEXt "Comment"
const CTF2_FLAG_PLAIN = 'i_javisti_di_paolo_vi';
const CTF2_COMMENT_ENCODED = caesarShift(CTF2_FLAG_PLAIN, 13);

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

const SOC_INCIDENT_EVENTS: SocEventRow[] = [
  { id: 1, ts: '08:04:12', user: 'dott.rossi', reparto: 'Cardiologia', evento: 'LOGIN_OK', ip: '10.20.2.14', location: 'Bari, IT (Rete Clinica)', risorsa: 'Portale Clinico SSO' },
  { id: 2, ts: '08:11:39', user: 'inf.greco', reparto: 'Accettazione', evento: 'LOGIN_FAIL', ip: '10.20.1.08', location: 'Bari, IT (Rete Clinica)', risorsa: 'Password errata (1° tentativo)' },
  { id: 3, ts: '08:11:54', user: 'inf.greco', reparto: 'Accettazione', evento: 'LOGIN_OK', ip: '10.20.1.08', location: 'Bari, IT (Rete Clinica)', risorsa: 'Portale Clinico SSO' },
  { id: 4, ts: '08:19:03', user: 'dott.rossi', reparto: 'Cardiologia', evento: 'VIEW_REFERTO', ip: '10.20.2.14', location: 'Bari, IT (Rete Clinica)', risorsa: 'REF-2026-0412 (ecg_reparto_cardio.png)' },
  { id: 5, ts: '08:25:47', user: 'tec.valenti', reparto: 'Laboratorio', evento: 'LOGIN_OK', ip: '10.20.5.22', location: 'Bari, IT (Rete Clinica)', risorsa: 'Portale Analisi Lab' },
  { id: 6, ts: '08:42:11', user: 'dott.ferrara', reparto: 'Radiologia', evento: 'LOGIN_OK', ip: '10.20.4.18', location: 'Bari, IT (Rete Clinica)', risorsa: 'Portale Clinico SSO' },
  { id: 7, ts: '08:51:20', user: 'dott.bianchi', reparto: 'Neurologia', evento: 'LOGIN_OK', ip: '10.20.3.11', location: 'Bari, IT (Rete Clinica)', risorsa: 'Portale Clinico SSO' },
  { id: 8, ts: '09:08:33', user: 'inf.greco', reparto: 'Accettazione', evento: 'VIEW_REFERTO', ip: '10.20.1.08', location: 'Bari, IT (Rete Clinica)', risorsa: 'Agenda ricoveri giornalieri' },
  { id: 9, ts: '09:15:04', user: 'dott.ferrara', reparto: 'Radiologia', evento: 'VIEW_REFERTO', ip: '10.20.4.18', location: 'Bari, IT (Rete Clinica)', risorsa: 'REF-2026-0419 (radiografia_torace_419.png)' },
  { id: 10, ts: '09:27:45', user: 'op.marchetti', reparto: 'Amministrazione', evento: 'LOGIN_FAIL', ip: '151.38.44.91', location: 'Bari, IT (VPN Dipendenti)', risorsa: 'Password errata (1° tentativo)' },
  { id: 11, ts: '09:28:10', user: 'op.marchetti', reparto: 'Amministrazione', evento: 'LOGIN_OK', ip: '151.38.44.91', location: 'Bari, IT (VPN Dipendenti)', risorsa: 'Portale Fatturazione' },
  { id: 12, ts: '09:44:18', user: 'dott.bianchi', reparto: 'Neurologia', evento: 'VIEW_REFERTO', ip: '10.20.3.11', location: 'Bari, IT (Rete Clinica)', risorsa: 'REF-2026-0415 (tac_cranica_415.png)' },
  { id: 13, ts: '10:12:09', user: 'tec.valenti', reparto: 'Laboratorio', evento: 'VIEW_REFERTO', ip: '10.20.5.22', location: 'Bari, IT (Rete Clinica)', risorsa: 'Esiti ematici lotto #204' },
  { id: 14, ts: '10:36:52', user: 'dott.rossi', reparto: 'Cardiologia', evento: 'VIEW_REFERTO', ip: '10.20.2.14', location: 'Bari, IT (Rete Clinica)', risorsa: 'Cartella PZ-1041' },
  { id: 15, ts: '10:59:14', user: 'dott.ferrara', reparto: 'Radiologia', evento: 'VIEW_REFERTO', ip: '10.20.4.18', location: 'Bari, IT (Rete Clinica)', risorsa: 'Lista esami RX del 16/12' },
  { id: 16, ts: '11:03:19', user: 'dott.ferrara', reparto: 'Radiologia', evento: 'LOGIN_FAIL', ip: '185.220.101.44', location: 'Francoforte, DE (Proxy Esterno)', risorsa: 'Credenziali non valide (tentativo automatico)' },
  { id: 17, ts: '11:03:24', user: 'dott.ferrara', reparto: 'Radiologia', evento: 'LOGIN_FAIL', ip: '185.220.101.44', location: 'Francoforte, DE (Proxy Esterno)', risorsa: 'Credenziali non valide (tentativo automatico)' },
  { id: 18, ts: '11:04:02', user: 'dott.ferrara', reparto: 'Radiologia', evento: 'LOGIN_OK', ip: '185.220.101.44', location: 'Francoforte, DE (Proxy Esterno)', risorsa: 'Portale Clinico SSO (sessione remota)' },
  { id: 19, ts: '11:05:18', user: 'dott.ferrara', reparto: 'Radiologia', evento: 'EXPORT_BULK', ip: '185.220.101.44', location: 'Francoforte, DE (Proxy Esterno)', risorsa: 'archivio_pazienti_2026.zip (148 MB · 420 cartelle)' },
  { id: 20, ts: '11:06:09', user: 'dott.ferrara', reparto: 'Radiologia', evento: 'LOGOUT', ip: '185.220.101.44', location: 'Francoforte, DE (Proxy Esterno)', risorsa: 'Chiusura sessione remota' },
  { id: 21, ts: '11:22:40', user: 'op.marchetti', reparto: 'Amministrazione', evento: 'VIEW_REFERTO', ip: '151.38.44.91', location: 'Bari, IT (VPN Dipendenti)', risorsa: 'Riepilogo ticket mensili' },
  { id: 22, ts: '11:48:11', user: 'dott.bianchi', reparto: 'Neurologia', evento: 'LOGOUT', ip: '10.20.3.11', location: 'Bari, IT (Rete Clinica)', risorsa: 'Fine turno mattutino' },
  { id: 23, ts: '12:05:30', user: 'tec.valenti', reparto: 'Laboratorio', evento: 'LOGOUT', ip: '10.20.5.22', location: 'Bari, IT (Rete Clinica)', risorsa: 'Pausa mensa' },
  { id: 24, ts: '12:14:07', user: 'dott.rossi', reparto: 'Cardiologia', evento: 'LOGOUT', ip: '10.20.2.14', location: 'Bari, IT (Rete Clinica)', risorsa: 'Fine turno mattutino' },
];

const SOC_USERS = Array.from(new Set(SOC_INCIDENT_EVENTS.map((e) => e.user))).sort();

/** Tutte le flag vanno inserite nel formato ctf{valore} (anche se il valore trovato non contiene ctf{}). */
function extractCtfFlag(raw: string): string | null {
  const m = raw.trim().match(/^ctf\{(.+)\}$/i);
  return m ? m[1].trim() : null;
}

export const CtfArena: React.FC<CtfArenaProps> = ({ initialCtf = null, onExit }) => {
  const [activeCtf, setActiveCtf] = useState<CtfId | null>(initialCtf);
  const [selectedHubIdx, setSelectedHubIdx] = useState(0);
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

  // Stato CTF 1 reset terminale simulato
  const [redFrameKey, setRedFrameKey] = useState(0);

  // Stato CTF 2 (Login DB credenziali di default + tabelle DB)
  const [dbUnlocked, setDbUnlocked] = useState(false);
  const [dbUserInput, setDbUserInput] = useState('');
  const [dbPassInput, setDbPassInput] = useState('');
  const [dbLoginError, setDbLoginError] = useState<string | null>(null);
  const [dbTab, setDbTab] = useState<'pazienti' | 'referti_allegati' | 'audit_sistema'>('referti_allegati');
  const [dbQuery, setDbQuery] = useState('');
  const [downloadingRef, setDownloadingRef] = useState<string | null>(null);

  // Stato CTF 3 (SOC Incident Response — correlazione accessi)
  const [socFilter, setSocFilter] = useState('');
  const [socUserFilter, setSocUserFilter] = useState<string>('ALL');
  const [socEventFilter, setSocEventFilter] = useState<string>('ALL');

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
    setFeedback((prev) => ({ ...prev, [id]: { ok: true, msg } }));
  };

  const markError = (id: CtfId, msg: string) => {
    soundEngine.playBlocked();
    setFeedback((prev) => ({ ...prev, [id]: { ok: false, msg } }));
  };

  // Verifica CTF 1 — Network Recon (SOLO ctf{2.4.62}, ZERO hint)
  const submitCtf1 = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = inputs.ctf1_recon.trim();
    if (!raw) return;
    const answer = extractCtfFlag(raw);
    if (!answer) {
      markError('ctf1_recon', 'Formato non valido! Inserisci la flag nel formato ctf{x.y.z}.');
      return;
    }
    if (answer === CTF1_APACHE_VERSION) {
      markSolved(
        'ctf1_recon',
        `FLAG CONFERMATA! Server web del Blue Team individuato: Apache/${CTF1_APACHE_VERSION}.`,
      );
    } else {
      markError(
        'ctf1_recon',
        'Flag non corretta. Inserisci solo il numero di versione esatto di Apache nel formato ctf{x.y.z}.',
      );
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

  // Verifica CTF 3 — SOC Incident Response + OSINT (ctf{1_settembre_2026})
  const submitCtf3 = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = inputs.ctf3_soc_hexstrike.trim();
    if (!raw) return;
    const answer = extractCtfFlag(raw);
    if (!answer) {
      markError('ctf3_soc_hexstrike', 'Formato non valido! Inserisci la data nel formato ctf{g_mese_aaaa}.');
      return;
    }
    const norm = answer.toLowerCase();
    if (norm === CTF3_FLAG_PLAIN) {
      markSolved(
        'ctf3_soc_hexstrike',
        `FLAG CONFERMATA! Hai correlato l’incidente SOC su ${CTF3_COMPROMISED_USER} e risolto l’indagine OSINT sui social.`,
      );
    } else if (norm === CTF3_COMPROMISED_USER) {
      markError(
        'ctf3_soc_hexstrike',
        `Ottimo! Hai individuato l’account compromesso (${CTF3_COMPROMISED_USER}). Ora cercalo sui social (OSINT) per scoprire la data che non dimenticherà mai e inseriscila come ctf{g_mese_aaaa}!`,
      );
    } else if (norm === '01_settembre_2026' || norm === '1 settembre 2026' || norm === '01 settembre 2026') {
      markError(
        'ctf3_soc_hexstrike',
        'Ci sei quasi! Scrivi la data senza zero iniziale e separata da underscore: ctf{g_mese_aaaa}.',
      );
    } else {
      markError(
        'ctf3_soc_hexstrike',
        'Flag non corretta. Individua prima l’account violato nei log SIEM, poi cerca il suo profilo sui social per risalire alla data.',
      );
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
      /* ignore */
    } finally {
      setDownloadingRef(null);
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
          r.data.toLowerCase().includes(qLower),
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
  const filteredSocEvents = useMemo(
    () =>
      SOC_INCIDENT_EVENTS.filter((row) => {
        if (socUserFilter !== 'ALL' && row.user !== socUserFilter) return false;
        if (socEventFilter !== 'ALL' && row.evento !== socEventFilter) return false;
        if (!socLower) return true;
        return (
          row.ts.toLowerCase().includes(socLower) ||
          row.user.toLowerCase().includes(socLower) ||
          row.reparto.toLowerCase().includes(socLower) ||
          row.evento.toLowerCase().includes(socLower) ||
          row.ip.toLowerCase().includes(socLower) ||
          row.location.toLowerCase().includes(socLower) ||
          row.risorsa.toLowerCase().includes(socLower)
        );
      }),
    [socLower, socUserFilter, socEventFilter],
  );

  const hubItems: Array<{ id: CtfId; label: string; sub: string; slug: string }> = [
    { id: 'ctf1_recon', label: 'CTF 01 · NETWORK RECON', sub: 'Terminale Kali · Trova IP e Apache', slug: '?ctf=1' },
    { id: 'ctf2_db_exif', label: 'CTF 02 · ACCESSO DB & METADATI', sub: 'Database · Foto PNG & ROT13', slug: '?ctf=2' },
    { id: 'ctf3_soc_hexstrike', label: 'CTF 03 · SOC & OSINT', sub: 'Blue Team · Log SIEM + indagine social', slug: '?ctf=3' },
  ];

  // HUB DI SCELTA — stesso stile visivo del menu principale (senza badge "risolta")
  if (activeCtf === null) {
    return (
      <div className="pp-menu-screen">
        <div className="pp-menu-frame">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <strong className="plague-brand-badge">BREACH</strong>
              <span className="badge badge-blue">CTF ARENA · CLINICA SANTA VENERA</span>
            </div>
            <button
              type="button"
              className="btn-pixel btn-red"
              style={{ height: 30, padding: '0 10px', fontSize: '0.7rem' }}
              onClick={() => {
                soundEngine.playClick();
                onExit();
              }}
            >
              TORNA AL MENU
            </button>
          </div>

          <div className="pp-emblem-wrap" style={{ marginBottom: 14 }}>
            <div className="pp-stripe-bar" />
            <h1 className="menu-logo" style={{ fontSize: '2.2rem' }}>CTF ARENA</h1>
            <div className="pp-menu-subtitle">3 SFIDE STANDALONE · LINK DIRETTI SEPARATI</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {hubItems.map((item, idx) => (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                className={`menu-item ${selectedHubIdx === idx ? 'active' : ''}`}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, cursor: 'pointer' }}
                onMouseEnter={() => setSelectedHubIdx(idx)}
                onClick={() => selectCtf(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    selectCtf(item.id);
                  }
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ color: selectedHubIdx === idx ? 'var(--stamp-red)' : 'var(--stamp-amber-bright)' }}>
                    {selectedHubIdx === idx ? '▶' : ' '}
                  </span>
                  <span>{item.label}</span>
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="menu-item-sub" style={{ fontStyle: 'normal', color: '#a8b3c2' }}>{item.sub}</span>
                  <button
                    type="button"
                    className="ctf-copy-btn"
                    onClick={(e) => copyDirectLink(e, item.id)}
                  >
                    {copiedLinkId === item.id ? 'COPIATO!' : `LINK ${item.slug}`}
                  </button>
                </span>
              </div>
            ))}
          </div>

          <div
            style={{
              marginTop: 18,
              paddingTop: 10,
              borderTop: '1px solid #3c444d',
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
              fontFamily: 'var(--font-mono)',
              fontSize: '0.72rem',
              color: 'var(--text-muted)',
            }}
          >
            <span>FORMATO FLAG: ctf{'{...}'}</span>
            <span>SESSIONI ISOLATE · ZERO NAVIGAZIONE INDIETRO</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ctf-screen">
      {/* TOP BAR SINGOLA SFIDA (nessun pulsante indietro, nessun riferimento alle altre) */}
      <header className="ctf-topbar">
        <div className="ctf-topbar-left">
          <strong className="plague-brand-badge">BREACH // SFIDA CTF</strong>
          <span className="badge badge-blue">
            {activeCtf === 'ctf1_recon' && 'NETWORK RECON'}
            {activeCtf === 'ctf2_db_exif' && 'ACCESSO DB & METADATI'}
            {activeCtf === 'ctf3_soc_hexstrike' && 'SOC INCIDENT RESPONSE'}
          </span>
        </div>
      </header>

      {/* BODY SFIDA ATTIVA */}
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
                    RESET TERMINALE
                  </button>
                </div>
              </div>
              <p className="ctf-brief-text">
                Hai accesso a un terminale <strong>Kali Linux</strong> collegato alla rete interna della Clinica Santa Venera.
                Il server web difeso dal Blue Team è attivo nella stessa sottorete, ma <strong>non conosci il suo indirizzo IP</strong>.
                Scopri l’host bersaglio in autonomia, identifica il servizio web esposto e inserisci la <strong>versione esatta di Apache</strong> come flag.
              </p>
              <div className="ctf-meta-row">
                <span>Sessione: <strong>Kali Linux dedicata</strong></span>
                <span>Modalità: <strong>Nessun comando suggerito</strong></span>
                <span>Formato invio flag: <code>ctf{'{x.y.z}'}</code></span>
              </div>

              <form className="ctf-flag-form" onSubmit={submitCtf1}>
                <input
                  type="text"
                  className="ctf-flag-input"
                  placeholder="Inserisci la flag nel formato ctf{x.y.z}..."
                  value={inputs.ctf1_recon}
                  onChange={(e) => setInputs((p) => ({ ...p, ctf1_recon: e.target.value }))}
                />
                <button
                  type="submit"
                  className="btn-pixel btn-red"
                  disabled={!inputs.ctf1_recon.trim()}
                >
                  VERIFICA FLAG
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
                  <PixelTerminalIcon size={13} color="#3b82f6" /> kali@breach: ~ (zsh)
                </span>
                <code>Kali GNU/Linux Rolling · eth0</code>
              </div>
              <SimulatedKaliTerminal key={redFrameKey} />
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
                          <th>DATA</th>
                          <th>FILE ALLEGATO</th>
                          <th>AZIONE</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredAttachments.map((row) => (
                          <tr key={row.ref_id}>
                            <td><code>{row.ref_id}</code></td>
                            <td>{row.reparto}</td>
                            <td><code>{row.data}</code></td>
                            <td><code>{row.file_name}</code></td>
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
            )}
          </section>
        )}

        {/* ======================== CTF 3: SOC INCIDENT RESPONSE + OSINT ======================== */}
        {activeCtf === 'ctf3_soc_hexstrike' && (
          <section className="ctf-stage">
            <div className="ctf-brief-card ctf-brief-blue">
              <div className="ctf-brief-head">
                <div>
                  <span className="badge badge-blue">CTF 03 · BLUE TEAM SOC + OSINT</span>
                  <h2>Individua l’account compromesso e scopri la data che non dimenticherà mai</h2>
                </div>
              </div>

              <p className="ctf-brief-text">
                Sei l’analista <strong>Blue Team</strong> al SOC della Clinica Santa Venera. Uno degli account del personale è stato
                violato da un attaccante esterno: analizza la bacheca SIEM (orari, IP, località geografica ed esportazioni) per
                scoprire chi è il medico compromesso, poi fai <strong>OSINT sui social</strong> cercando il suo profilo pubblico
                per risalire alla <strong>data che non dimenticherà mai</strong>. Inseriscila nel formato{' '}
                <code>ctf{'{g_mese_aaaa}'}</code> (es. <code>ctf{'{5_maggio_2024}'}</code>).
              </p>

              <form className="ctf-flag-form" onSubmit={submitCtf3}>
                <input
                  type="text"
                  className="ctf-flag-input"
                  placeholder="Inserisci la flag nel formato ctf{g_mese_aaaa}..."
                  value={inputs.ctf3_soc_hexstrike}
                  onChange={(e) => setInputs((p) => ({ ...p, ctf3_soc_hexstrike: e.target.value }))}
                />
                <button
                  type="submit"
                  className="btn-pixel btn-blue"
                  disabled={!inputs.ctf3_soc_hexstrike.trim()}
                >
                  VERIFICA FLAG
                </button>
              </form>

              {feedback.ctf3_soc_hexstrike && (
                <div className={`ctf-feedback ${feedback.ctf3_soc_hexstrike.ok ? 'ok' : 'err'}`}>
                  {feedback.ctf3_soc_hexstrike.ok ? <PixelCheckIcon size={15} color="#34d399" /> : <PixelAlertIcon size={15} color="#f87171" />}
                  <span>{feedback.ctf3_soc_hexstrike.msg}</span>
                </div>
              )}
            </div>

            <div className="ctf-panel">
              <div className="ctf-panel-head">
                <div>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <PixelShieldIcon size={14} color="#60a5fa" /> BACHECA SIEM · AUDIT ACCESSI CLINICA SANTA VENERA
                  </strong>
                  <span className="ctf-panel-sub">
                    {filteredSocEvents.length} / {SOC_INCIDENT_EVENTS.length} eventi visualizzati · {SOC_USERS.length} account monitorati · Finestra 08:00 – 12:30
                  </span>
                </div>
                <div className="ctf-soc-controls">
                  <select
                    className="ctf-search-input"
                    style={{ minWidth: 155 }}
                    value={socUserFilter}
                    onChange={(e) => setSocUserFilter(e.target.value)}
                    aria-label="Filtra per account"
                  >
                    <option value="ALL">Tutti gli account ({SOC_USERS.length})</option>
                    {SOC_USERS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                  <select
                    className="ctf-search-input"
                    style={{ minWidth: 145 }}
                    value={socEventFilter}
                    onChange={(e) => setSocEventFilter(e.target.value)}
                    aria-label="Filtra per tipo evento"
                  >
                    <option value="ALL">Tutti gli eventi</option>
                    <option value="LOGIN_OK">LOGIN_OK</option>
                    <option value="LOGIN_FAIL">LOGIN_FAIL</option>
                    <option value="VIEW_REFERTO">VIEW_REFERTO</option>
                    <option value="EXPORT_BULK">EXPORT_BULK</option>
                    <option value="LOGOUT">LOGOUT</option>
                  </select>
                  <input
                    type="text"
                    className="ctf-search-input"
                    placeholder="Cerca IP, città, file..."
                    value={socFilter}
                    onChange={(e) => setSocFilter(e.target.value)}
                  />
                </div>
              </div>

              <div className="ctf-table-wrap ctf-soc-wrap">
                <table className="ctf-table ctf-soc-table">
                  <thead>
                    <tr>
                      <th>ORA</th>
                      <th>ACCOUNT</th>
                      <th>REPARTO</th>
                      <th>EVENTO</th>
                      <th>IP SORGENTE</th>
                      <th>LOCALITÀ / RETE</th>
                      <th>RISORSA / DETTAGLIO</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSocEvents.map((row) => (
                      <tr key={row.id}>
                        <td><code>{row.ts}</code></td>
                        <td><code>{row.user}</code></td>
                        <td>{row.reparto}</td>
                        <td>
                          <span className={`ctf-proto-pill ${row.evento === 'LOGIN_FAIL' ? 'tcp' : row.evento === 'EXPORT_BULK' ? 'ids' : 'http'}`}>
                            {row.evento}
                          </span>
                        </td>
                        <td><code>{row.ip}</code></td>
                        <td>{row.location}</td>
                        <td className="ctf-agent-cell">{row.risorsa}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
