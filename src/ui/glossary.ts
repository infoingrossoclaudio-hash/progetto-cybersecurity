import type { Categoria, TraceId } from '../engine/types';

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

/** Le 6 categorie della v4: ogni attacco e ogni difesa ne ha una. */
export const CAT_LABEL: Record<Categoria, string> = {
  RETE: 'Rete',
  WEB: 'Web',
  ACCESSI: 'Accessi',
  PERSONE: 'Persone',
  PC: 'PC',
  DATI: 'Dati',
};

export const CAT_INFO: Record<Categoria, string> = {
  RETE: 'Attacchi che passano dalla rete: VPN, fornitori, server, canali nascosti. Difese: firewall, IDS, gestione fornitori.',
  WEB: 'Attacchi al sito e al portale referti: plugin vulnerabili, SQL injection, web shell. Difese: WAF, analisi dei log web.',
  ACCESSI: 'Attacchi con password rubate o deboli, privilegi da amministratore. Difese: MFA, minimo privilegio, callback.',
  PERSONE: 'Inganni al personale e ai pazienti: phishing, telefonate, intrusioni fisiche, fake news. Difese: filtro email, formazione, prebunking.',
  PC: 'Malware sui computer: allegati infetti, chiavette USB, backdoor, ransomware. Difese: EDR, blocco USB, isolamento.',
  DATI: 'Accessi alle cartelle cliniche: lettura, furto, alterazione. Difese: DLP, cartella civetta.',
};

export const catTip = (c: Categoria) => `${CAT_LABEL[c]} — ${CAT_INFO[c]}`;

export const traceTip = (t: TraceId) => `${TRACE_LABEL[t]} — ${TRACE_INFO[t].nome}: ${TRACE_INFO[t].vedi}`;
