import type { ClueId, TraceId } from '../engine/types';

/** Etichette brevi e leggibili per ogni tipo di traccia (usate su carte, badge e modali). */
export const TRACE_LABEL: Record<TraceId, string> = {
  NET: 'Rete',
  WEB: 'Sito',
  AUTH: 'Accessi',
  MAIL: 'Email',
  END: 'PC',
  FIS: 'Fisico',
  DATI: 'Cartelle',
  UMANO: 'Staff',
  SOCIAL: 'Social',
};

/** Etichette brevi e leggibili per ogni indizio raccolto dal Red. */
export const CLUE_LABEL: Record<ClueId, string> = {
  'I-PERS': 'Staff',
  'I-FIS': 'Spazi',
  'I-FORN': 'Fornitori',
  'I-CRED': 'Password',
};

/** Nomi chiari delle 7 fasi d'attacco (al posto di K1..K7). */
export const PHASE_LABEL: Record<number, string> = {
  1: 'Ricognizione',
  2: 'Preparazione',
  3: 'Consegna',
  4: 'Accesso',
  5: 'Controllo',
  6: 'Comando',
  7: 'Obiettivo',
};

/** Spiegazioni in linguaggio semplice di cosa significa ogni traccia (cosa vede il Blue nei log). */
export const TRACE_INFO: Record<TraceId, { nome: string; vedi: string }> = {
  NET: {
    nome: 'Traffico di rete anomalo',
    vedi: "L'IDS/firewall segnala connessioni strane: scansioni di porte, traffico verso server sconosciuti o file cifrati che si diffondono in rete.",
  },
  WEB: {
    nome: 'Log del sito web',
    vedi: 'Il server web registra richieste sospette: centinaia di errori 404, tentativi di SQL injection o scanner automatici sul portale.',
  },
  AUTH: {
    nome: 'Accessi anomali',
    vedi: "Login falliti a raffica, accessi da orari o paesi insoliti, oppure un account valido usato in modo strano (credenziali rubate).",
  },
  MAIL: {
    nome: 'Email sospette',
    vedi: 'Il gateway di posta vede email con link o allegati malevoli (phishing, documenti con macro) dirette al personale.',
  },
  END: {
    nome: 'Attività sui PC',
    vedi: "L'antivirus/EDR nota processi strani sui computer: malware in esecuzione, script, file cifrati o chiavette USB infette.",
  },
  FIS: {
    nome: 'Evento fisico',
    vedi: 'Qualcuno è entrato dove non doveva: badge clonato, estraneo in reparto, postazione manomessa o dispositivo collegato.',
  },
  DATI: {
    nome: 'Accesso alle cartelle cliniche',
    vedi: 'Il sistema EHR registra letture o modifiche massive o anomale alle cartelle dei pazienti.',
  },
  UMANO: {
    nome: 'Segnalazione del personale',
    vedi: "Un dipendente riferisce qualcosa di strano: una telefonata sospetta all'help desk o una richiesta insolita.",
  },
  SOCIAL: {
    nome: 'Social e dominio falso',
    vedi: 'Appare un sito o un profilo che imita la clinica (dominio sosia) o circolano falsi comunicati pubblici.',
  },
};

/** Spiegazioni degli indizi raccolti dal Red. */
export const CLUE_INFO: Record<ClueId, { nome: string; vedi: string }> = {
  'I-PERS': {
    nome: 'Conosce il personale',
    vedi: "Il Red ha nomi, ruoli ed email dei dipendenti: può preparare phishing e telefonate mirate.",
  },
  'I-FIS': {
    nome: 'Conosce gli spazi fisici',
    vedi: 'Il Red conosce planimetria, turni e badge: può tentare intrusioni fisiche in reparto.',
  },
  'I-FORN': {
    nome: 'Conosce i fornitori',
    vedi: 'Il Red sa chi sono i fornitori e i sottodomini esterni: può attaccare la catena di fornitura.',
  },
  'I-CRED': {
    nome: 'Ha credenziali valide',
    vedi: 'Il Red possiede una password funzionante: può entrare come un utente legittimo. Si annulla con MFA o rotazione credenziali.',
  },
};

export const traceTip = (t: TraceId) => `${TRACE_LABEL[t]} — ${TRACE_INFO[t].nome}: ${TRACE_INFO[t].vedi}`;
export const clueTip = (c: ClueId) => `${CLUE_LABEL[c]} — ${CLUE_INFO[c].nome}: ${CLUE_INFO[c].vedi}`;
