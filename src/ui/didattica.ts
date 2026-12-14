import { BLUE_CARDS, DANNI_K7, RED_CARDS, VULNS_BY_SIM_ID } from '../engine/data';
import { getUnlockedSet } from '../engine/rules';
import type { GameAction, GameVista } from '../engine/types';
import { CAT_LABEL } from './glossary';

/* ------------------------------------------------------------------ */
/*  CYBER KILL CHAIN (Lockheed Martin)                                  */
/* ------------------------------------------------------------------ */
export const KILL_CHAIN: Record<number, { nome: string; spiega: string }> = {
  1: { nome: 'Ricognizione', spiega: "L'attaccante studia la clinica: raccoglie nomi, email, servizi esposti e vulnerabilità prima di colpire." },
  2: { nome: 'Armamento (Weaponization)', spiega: "Prepara l'arma sul proprio computer (documento infetto, sito clone, exploit). Avviene fuori dalla rete della clinica: nessuna traccia." },
  3: { nome: 'Consegna (Delivery)', spiega: "Fa arrivare l'arma alla vittima: email, chiavetta USB, telefonata o upload sul portale." },
  4: { nome: 'Sfruttamento (Exploitation)', spiega: "L'arma scatta: si sfrutta una vulnerabilità o un errore umano per ottenere il primo accesso." },
  5: { nome: 'Installazione', spiega: "L'attaccante si rende persistente: backdoor, web shell, privilegi di amministratore, movimento laterale." },
  6: { nome: 'Comando e Controllo (C2)', spiega: "Il malware apre un canale nascosto verso il server dell'attaccante per ricevere ordini." },
  7: { nome: 'Azioni sugli obiettivi', spiega: "Il danno vero: furto o alterazione delle cartelle cliniche, ransomware, DDoS, disinformazione." },
};

/* ------------------------------------------------------------------ */
/*  NEL MONDO REALE — Red                                               */
/* ------------------------------------------------------------------ */
const RED_REAL: Record<string, string> = {
  'K1-01': 'Ricerche Google avanzate (site:, filetype:, intitle:) trovano documenti, organigrammi e backup indicizzati per errore.',
  'K1-02': 'theHarvester interroga motori di ricerca e banche dati pubbliche per raccogliere le email aziendali del personale.',
  'K1-03': "LinkedIn e Facebook rivelano ruoli, turni e perfino foto dei badge: oro per phishing e intrusioni fisiche.",
  'K1-04': 'Shodan è un motore di ricerca per dispositivi connessi: mostra telecamere, router e apparati medicali esposti su Internet.',
  'K1-05': 'Have I Been Pwned dice se le email del personale compaiono in data breach di altri siti: spesso le password sono riutilizzate.',
  'K1-06': 'urlscan.io analizza il sito senza toccarlo direttamente: tecnologie usate, plugin, versioni.',
  'K1-07': 'I feed di threat intelligence descrivono exploit funzionanti e IoC: anche gli attaccanti li consultano.',
  'K1-08': 'whois e DNS (e i certificati su crt.sh) rivelano sottodomini, hosting e fornitori collegati alla clinica.',
  'K1-09': 'Nmap scansiona porte e servizi attivi: è rumoroso e un IDS lo riconosce facilmente.',
  'K1-10': 'Dirb prova migliaia di percorsi sul sito cercando cartelle nascoste: riempie i log di errori 404.',
  'K1-11': 'WPScan enumera plugin vulnerabili e nomi utente di un sito WordPress.',
  'K1-12': 'Nikto cerca configurazioni web insicure: firma molto riconoscibile nei log.',
  'K1-13': 'OpenVAS/Nessus fanno una scansione di vulnerabilità completa: efficace ma estremamente rumorosa.',
  'K1-14': 'Fingersi paziente permette di osservare badge, porte lasciate aperte e PC incustoditi.',
  'K1-15': "Una telefonata innocua all'help desk testa quanto il personale verifica l'identità di chi chiama.",
  'K2-01': 'Un documento Office con macro: se la vittima clicca "Abilita contenuto" scarica il malware. Tecnica tipica di Emotet.',
  'K2-02': 'Un sito clone su un dominio quasi identico (typosquatting) raccoglie le credenziali di chi si fida.',
  'K2-03': 'Chiavette USB con esecuzione automatica: la stessa idea usata da Stuxnet contro gli impianti iraniani.',
  'K2-04': 'Exploit pubblici già pronti (Exploit-DB, searchsploit): basta che la patch non sia stata installata.',
  'K2-05': 'Le combolist sono elenchi di email e password rubate, vendute sul dark web e usate per il credential stuffing.',
  'K2-06': "Con pochi secondi di audio un'IA può clonare la voce di un dirigente: frodi reali da milioni di euro.",
  'K3-01': 'Email generica a tutto il personale: basta che una persona su cento clicchi.',
  'K3-02': 'Spear phishing: email su misura per una persona importante, scritta come se venisse da un collega.',
  'K3-03': 'Il modulo di upload del portale accetta un file infetto che verrà aperto da un operatore.',
  'K3-04': 'Studi reali mostrano che quasi metà delle chiavette abbandonate viene raccolta e inserita.',
  'K3-05': "Vishing: chi chiama finge urgenza e autorità per farsi resettare la password. Così fu violata MGM Resorts nel 2023.",
  'K3-06': "Tailgating: entrare dietro a qualcuno con il badge, sfruttando la cortesia di tenere la porta.",
  'K3-07': "Il deepfake del direttore chiede all'IT un account urgente: l'autorità fa saltare le verifiche.",
  'K4-01': "La vittima apre l'allegato e abilita le macro: il malware parte sul suo PC.",
  'K4-02': 'Le VPN non aggiornate sono tra le porte d\'ingresso più sfruttate dai gruppi ransomware.',
  'K4-03': 'Un plugin WordPress vulnerabile permette di eseguire codice sul server web.',
  'K4-04': 'SQL injection: input malevolo nel portale che fa eseguire comandi al database dei referti.',
  'K4-05': 'Credential stuffing: si provano in automatico le password trapelate altrove.',
  'K4-06': 'Credenziali di fabbrica (admin/admin) mai cambiate su dispositivi e pannelli.',
  'K4-07': 'Desktop remoto esposto con password debole: uno dei vettori ransomware più comuni.',
  'K4-08': "L'accesso remoto del fornitore diventa la porta d'ingresso (come nell'attacco a Target del 2013).",
  'K4-09': 'Un PC di reparto lasciato sbloccato dà accesso immediato al sistema clinico.',
  'K4-10': 'La chiavetta esegue il codice da sola appena inserita.',
  'K5-01': 'Una web shell è una pagina nascosta sul server che permette all\'attaccante di dare comandi da remoto.',
  'K5-02': 'Un task pianificato riattiva la backdoor ogni notte, anche dopo un riavvio.',
  'K5-03': "Password di amministratore lasciate in chiaro negli script: l'attaccante diventa padrone del sistema.",
  'K5-04': "Movimento laterale: dalla rete meno protetta (IoT, fornitori) si passa a quella amministrativa. La segmentazione lo impedisce.",
  'K5-05': 'Living off the land: si usano PowerShell e strumenti di sistema, così l\'antivirus non trova malware.',
  'K5-06': 'Session hijacking / abuso OAuth: con un cookie o token valido si resta dentro l\'app aggirando il login e la MFA.',
  'K5-07': 'Staging locale: prima di esfiltrare i referti, l\'attaccante li copia, li comprime e li cifra in una cartella temporanea.',
  'K5-08': 'MFA Fatigue: inviare decine di notifiche push finché l\'operatore stanco non preme "Approva" per farle smettere.',
  'K6-01': 'Il malware "chiama casa" via HTTPS, mescolandosi al traffico web normale.',
  'K6-02': 'DNS tunneling: i comandi viaggiano nascosti dentro richieste DNS che quasi nessuno controlla.',
  'K6-03': 'Come la botnet Mirai (2016): telecamere con password di default arruolate per attacchi DDoS.',
  'K6-04': 'C2 su servizi cloud/webhook legittimi: il traffico sembra una normale integrazione SaaS ed elude le blacklist di domini.',
  'K6-05': 'Bot di messaggistica come canale C2: l\'impianto interroga API cifrate in uscita senza aprire porte sospette in ingresso.',
  'K7-01': 'Lettura non autorizzata delle cartelle cliniche: violazione della riservatezza (GDPR, dati sanitari).',
  'K7-02': 'Esfiltrazione: i dati escono dalla clinica e possono essere pubblicati o venduti.',
  'K7-03': 'Un backup del database lasciato scaricabile sul sito: il furto di dati più facile possibile.',
  'K7-04': "Alterare un'allergia o un dosaggio è un attacco all'integrità che può mettere in pericolo la vita del paziente.",
  'K7-05': "Il ransomware cifra l'EHR e blocca la clinica: in Italia è successo a ospedali e ASL reali (es. Lazio 2021).",
  'K7-06': 'Un DDoS rende irraggiungibile il portale prenotazioni: danno economico e d\'immagine.',
  'K7-07': 'Doppia estorsione: oltre a cifrare, i criminali minacciano di pubblicare i dati rubati.',
  'K7-08': 'Falso comunicato su un dominio sosia per truffare i pazienti più fragili.',
  'K7-09': "Un account social ufficiale compromesso diffonde un falso data breach: danno di fiducia anche senza furto reale.",
};

/* ------------------------------------------------------------------ */
/*  NEL MONDO REALE — Blue                                              */
/* ------------------------------------------------------------------ */
const BLUE_REAL: Record<string, string> = {
  'BP-01': 'Installare gli aggiornamenti di sicurezza chiude le vulnerabilità note: la maggior parte degli attacchi sfrutta falle già corrette.',
  'BP-02': 'Hardening: cambiare password di default, disattivare servizi inutili, chiudere cartelle esposte.',
  'BP-03': "L'autenticazione a più fattori rende inutile una password rubata: secondo Microsoft blocca oltre il 99% degli attacchi agli account.",
  'BP-04': 'Il Web Application Firewall filtra richieste malevole (SQLi, scanner) prima che arrivino al sito.',
  'BP-05': 'Separare rete medicale, IoT e amministrativa impedisce all\'attaccante di muoversi liberamente.',
  'BP-06': 'Il gateway di posta apre allegati e link in una sandbox isolata prima di consegnarli.',
  'BP-07': 'Formazione e finte campagne di phishing insegnano al personale a riconoscere e segnalare le email sospette.',
  'BP-08': "Prima di resettare una password, l'help desk richiama il numero ufficiale del dipendente: il vishing fallisce.",
  'BP-09': 'Badge, tornelli e blocco delle porte USB fermano intrusioni fisiche e chiavette infette.',
  'BP-10': 'Contratti, accessi a tempo e monitoraggio dei fornitori riducono il rischio di supply chain.',
  'BP-11': "Ogni utente ha solo i privilegi necessari; gli account admin sono custoditi in un sistema PAM.",
  'BP-12': 'Se il database è cifrato, i dati rubati sono illeggibili: il danno si riduce.',
  'BP-13': 'Backup offline e immutabili non possono essere cifrati dal ransomware: sono l\'ultima linea di difesa.',
  'BP-14': 'Avvisare i pazienti in anticipo ("non vi chiederemo mai dati via SMS") li vaccina contro truffe e fake news.',
  'BD-01': 'Il SIEM raccoglie e correla i log di tutta la clinica; il SOC li analizza 24/7.',
  'BD-02': 'Snort/Suricata riconoscono scansioni e traffico malevolo confrontandolo con firme note.',
  'BD-03': 'Analizzare i log del server web rivela scanner, tentativi di SQLi e accessi strani.',
  'BD-04': "L'EDR osserva il comportamento dei processi sui PC e blocca quelli sospetti.",
  'BD-05': 'Il DLP allarma quando qualcuno legge o esporta troppe cartelle cliniche in poco tempo.',
  'BD-06': 'Strumenti come dnstwist trovano i domini sosia registrati per imitare la clinica.',
  'BD-07': 'Guardie e telecamere scoraggiano e documentano le intrusioni fisiche.',
  'BD-08': 'Un canale semplice per segnalare email o telefonate strane trasforma il personale in sensori.',
  'BD-09': 'La threat intelligence condivide indicatori e tattiche degli attaccanti per anticiparne le mosse.',
  'BD-10': 'Monitorare i data breach pubblici permette di forzare il cambio delle password trapelate.',
  'BD-11': 'Un Vulnerability Assessment interno trova le falle prima che le trovi l\'attaccante.',
  'BD-12': 'Un penetration test simula un attaccante reale e rivela cosa può davvero fare.',
  'BD-13': 'Una cartella civetta (honeypot) non viene mai aperta da utenti legittimi: chi la tocca è un intruso.',
  'BR-01': 'Un piano di risposta agli incidenti definisce in anticipo chi fa cosa: la risposta è più rapida e coordinata.',
  'BR-02': "Isolare il PC compromesso dalla rete ferma la diffusione del malware (prima regola dell'incident response).",
  'BR-03': 'Il threat hunting ricostruisce le mosse dell\'attaccante e rimuove i suoi punti d\'appoggio.',
  'BR-04': 'Cambiare tutte le credenziali esposte toglie all\'attaccante gli accessi rubati.',
  'BR-05': 'Ripristinare da backup puliti permette di uscire dal ransomware senza pagare il riscatto.',
  'BR-06': 'Il GDPR (art. 33) impone di notificare il data breach al Garante entro 72 ore: altrimenti scattano sanzioni.',
  'BR-07': 'Comunicare in modo trasparente e verificato preserva la fiducia dei pazienti durante una crisi.',
  'BR-08': 'Far chiudere il dominio sosia dal registrar blocca phishing e falsi comunicati.',
  'BR-09': 'Smentire subito dal canale ufficiale limita la diffusione di una notizia falsa.',
};

export function realeCarta(side: 'Red' | 'Blue', id: string): string {
  if (side === 'Blue') return BLUE_REAL[id] ?? BLUE_CARDS[id]?.effect ?? '';
  const c = RED_CARDS[id];
  return RED_REAL[id] ?? c?.description ?? c?.effect ?? '';
}

/* ------------------------------------------------------------------ */
/*  IN PAROLE SEMPLICI — spiegazione immediata per non esperti          */
/* ------------------------------------------------------------------ */
const RED_SIMPLE: Record<string, string> = {
  'K1-01': 'Cerchi file e backup lasciati pubblici su Google',
  'K1-02': 'Raccogli gli indirizzi email dello staff da siti pubblici',
  'K1-03': 'Spia ruoli, turni e badge sui profili social dello staff',
  'K1-04': 'Cerchi telecamere e apparati esposti su Internet',
  'K1-05': 'Controlli se le email staff sono finite in vecchi furti dati',
  'K1-06': 'Analizzi il sito della clinica senza farti notare',
  'K1-07': 'Cerchi falle già note online (+1 forza al prossimo attacco)',
  'K1-08': 'Scopri sottodomini, provider e fornitori della clinica',
  'K1-09': 'Scansioni porte e servizi aperti della rete (rumoroso)',
  'K1-10': 'Cerchi pagine e cartelle nascoste sul sito (es. /backup)',
  'K1-11': 'Cerchi plugin vecchi e bucabili sul sito WordPress',
  'K1-12': 'Testi errori di configurazione del server web',
  'K1-13': 'Scansione completa di tutte le falle (molto rumorosa)',
  'K1-14': 'Entri come finto paziente per osservare porte e PC liberi',
  'K1-15': 'Chiami l’help desk per capire se verifica chi chiama',
  'K2-01': 'Prepari un documento Office con codice nascosto',
  'K2-02': 'Prepari una copia falsa della pagina login della clinica',
  'K2-03': 'Prepari chiavette USB trappola pronte all’uso',
  'K2-04': 'Prepari un programma già pronto per sfruttare una falla',
  'K2-05': 'Prepari una lista di password rubate altrove da riprovare',
  'K2-06': 'Cloni con l’IA la voce di un dirigente della clinica',
  'K3-01': 'Spedisci email trappola a tutto il personale',
  'K3-02': 'Spedisci un’email falsa su misura a un dirigente',
  'K3-03': 'Carichi un file infetto tramite il modulo del portale',
  'K3-04': 'Lasci chiavette USB infette nel parcheggio o nei corridoi',
  'K3-05': 'Fingi un’urgenza al telefono per farti cambiare password',
  'K3-06': 'Entri in area riservata accodandoti a chi ha il badge',
  'K3-07': 'Chiami l’IT con voce clonata chiedendo un account urgente',
  'K4-01': 'Un dipendente apre l’allegato e attiva il virus sul PC',
  'K4-02': 'Forzi la connessione VPN esterna non aggiornata',
  'K4-03': 'Sfrutti un plugin WordPress vulnerabile per entrare nel sito',
  'K4-04': 'Inganni il portale per fargli sputare i dati del database',
  'K4-05': 'Provi in automatico password rubate da altri siti',
  'K4-06': 'Entri usando password di fabbrica mai cambiate (admin/admin)',
  'K4-07': 'Forzi il desktop remoto lasciato esposto con password debole',
  'K4-08': 'Entri passando dall’accesso remoto di un fornitore esterno',
  'K4-09': 'Usi un PC di reparto lasciato acceso e sbloccato',
  'K4-10': 'La chiavetta USB infetta esegue il codice appena inserita',
  'K5-01': 'Piazzi una pagina segreta sul server per controllarlo',
  'K5-02': 'Installi un accesso nascosto che resta attivo anche al riavvio',
  'K5-03': 'Ottieni i poteri massimi di amministratore del sistema',
  'K5-04': 'Ti sposti da un PC debole fino ai server dei referti',
  'K5-05': 'Usi comandi di sistema leciti per non farti notare',
  'K5-06': 'Rubi il pass di sessione per entrare senza password né MFA',
  'K5-07': 'Raccogli e comprimi i referti in segreto prima di rubarli',
  'K5-08': 'Inondi di notifiche MFA finché qualcuno approva per errore',
  'K6-01': 'Colleghi il malware al tuo server camuffato da traffico web',
  'K6-02': 'Nascondi comandi segreti dentro richieste di indirizzi web',
  'K6-03': 'Arruoli telecamere e sensori IoT per attaccare la clinica',
  'K6-04': 'Nascondi i comandi dentro chiamate a servizi cloud normali',
  'K6-05': 'Comandi il malware tramite un bot di messaggistica cifrata',
  'K7-01': 'Leggi di nascosto le cartelle cliniche riservate',
  'K7-02': 'Porti fuori dalla clinica i dati sensibili dei pazienti',
  'K7-03': 'Scarichi l’intero archivio database lasciato esposto',
  'K7-04': 'Modifichi referti e terapie mettendo a rischio i pazienti',
  'K7-05': 'Blocchi tutti i sistemi clinici chiedendo un riscatto',
  'K7-06': 'Sovraccarichi il sito finché non si apre più',
  'K7-07': 'Minacci di pubblicare online i dati rubati se non pagano',
  'K7-08': 'Pubblichi un sito falso per truffare i pazienti',
  'K7-09': 'Diffondi un falso allarme dall’account social violato',
};

const BLUE_SIMPLE: Record<string, string> = {
  'BP-01': 'Aggiorni i software per chiudere le falle già note',
  'BP-02': 'Rimuovi password di default e cartelle lasciate aperte',
  'BP-03': 'Chiedi un secondo codice (MFA) oltre alla password',
  'BP-04': 'Scudo che blocca gli attacchi diretti al sito web',
  'BP-05': 'Dividi le reti interne così l’intruso non si sposta',
  'BP-06': 'Filtra e testa gli allegati email prima di consegnarli',
  'BP-07': 'Alleni il personale a riconoscere email e truffe',
  'BP-08': 'L’help desk richiama sempre prima di resettare password',
  'BP-09': 'Badge, porte controllate e blocco delle chiavette USB',
  'BP-10': 'Controlli e limiti gli accessi dei fornitori esterni',
  'BP-11': 'Dai a ciascuno solo i permessi minimi indispensabili',
  'BP-12': 'Cifri il database così i dati rubati sono illeggibili',
  'BP-13': 'Salvi copie offline per ripartire anche dopo un ransomware',
  'BP-14': 'Avvisi i pazienti sulle truffe per proteggere la fiducia',
  'BD-01': 'Centrale d’allarme che incrocia tutti i log della clinica',
  'BD-02': 'Sensore di rete che segnala scansioni e traffico strano',
  'BD-03': 'Controlli i log del sito per scoprire attacchi web',
  'BD-04': 'Antivirus avanzato che blocca programmi sospetti sui PC',
  'BD-05': 'Allarme anti-furto se qualcuno scarica troppi referti',
  'BD-06': 'Cerca siti sosia creati per imitare la clinica',
  'BD-07': 'Telecamere e vigilanza contro intrusioni fisiche',
  'BD-08': 'Tasto rapido per far segnalare email o chiamate sospette',
  'BD-09': 'Ti informa sulle tecniche usate dagli attaccanti',
  'BD-10': 'Controlla se password dello staff sono finite online',
  'BD-11': 'Scansione interna per trovare falle prima dell’attaccante',
  'BD-12': 'Simuli un attacco amico per scovare punti deboli',
  'BD-13': 'Finta cartella esca: se qualcuno la apre scatta l’allarme',
  'BR-01': 'Piano di emergenza coordinato (+2 a tutte le difese)',
  'BR-02': 'Scolleghi subito un PC infetto per fermare l’attacco',
  'BR-03': 'Dai la caccia all’intruso per ripulire i sistemi',
  'BR-04': 'Cambi subito tutte le password compromesse',
  'BR-05': 'Ripristini i sistemi dai backup puliti dopo un blocco',
  'BR-06': 'Notifichi il Garante GDPR entro 72h per ridurre i danni',
  'BR-07': 'Comunichi con trasparenza per salvare la fiducia pazienti',
  'BR-08': 'Fai chiudere il dominio falso usato per il phishing',
  'BR-09': 'Smentisci subito una notizia falsa dal canale ufficiale',
};

export interface CardSimpleHelp {
  breve: string;
  reale: string;
  inPartita: string;
}

export function spiegaCartaSemplice(side: 'Red' | 'Blue', id: string): CardSimpleHelp {
  if (side === 'Red') {
    const c = RED_CARDS[id];
    if (!c) return { breve: '', reale: '', inPartita: '' };
    const breve = RED_SIMPLE[id] ?? c.effect ?? c.description ?? '';
    const reale = realeCarta('Red', id);
    const parti: string[] = [];
    if (c.phase === 1) {
      parti.push(
        c.active
          ? 'Fase 1 (Ricognizione attiva): scopri falle nascoste, ma il Blue può notarlo se sorveglia la rete.'
          : 'Fase 1 (Ricognizione passiva): scopri falle senza lasciare alcuna traccia al Blue.'
      );
    } else if (c.phase === 2) {
      parti.push('Fase 2 (Preparazione): non può essere bloccata dal Blue e ti prepara la fase successiva.');
    } else if (c.score !== null && c.categoria) {
      parti.push(
        `Attacco di forza ${c.score} su ${CAT_LABEL[c.categoria]} (costo ${c.cost}): passa se supera la difesa del Blue su quella categoria.`
      );
    }
    if (c.unlocks.length > 0) {
      const nomi = c.unlocks
        .slice(0, 2)
        .map((u) => RED_CARDS[u]?.name ?? u)
        .join(', ');
      parti.push(`Sblocca: ${nomi}${c.unlocks.length > 2 ? ` (+${c.unlocks.length - 2})` : ''}.`);
    }
    if (c.phase === 7) {
      parti.push('Carta finale (Fase 7): se riesce ti fa guadagnare punti vittoria o danneggia il fatturato della clinica!');
    }
    return { breve, reale, inPartita: parti.join(' ') };
  }

  const b = BLUE_CARDS[id];
  if (!b) return { breve: '', reale: '', inPartita: '' };
  const breve = BLUE_SIMPLE[id] ?? b.effettoV4;
  const reale = realeCarta('Blue', id);
  const parti: string[] = [];
  if (b.ruolo === 'difesa' && b.categoria) {
    parti.push(
      `Difesa permanente di forza ${b.score ?? 0} su ${CAT_LABEL[b.categoria]} (costo ${b.cost}): resta in campo e blocca automaticamente gli attacchi fino a quella forza.`
    );
  } else if (b.ruolo === 'supporto') {
    parti.push(
      b.categoria
        ? `Supporto permanente (costo ${b.cost}): aggiunge +1 forza a tutte le tue difese su ${CAT_LABEL[b.categoria]}.`
        : `Supporto permanente (costo ${b.cost}): aggiunge +1 forza a TUTTE le tue difese in campo.`
    );
  } else if (b.ruolo === 'risposta') {
    parti.push(
      `Carta Trappola / Risposta (costo ${b.cost}): tienila in mano, potrai giocarla all’ultimo momento quando il Red lancia un attacco per fermarlo (+${b.score ?? 0}).`
    );
  } else {
    parti.push(`${b.effettoV4} (costo ${b.cost}).`);
  }
  if (b.closes.length > 0) {
    const chiude = b.closes
      .slice(0, 2)
      .map((v) => VULNS_BY_SIM_ID[v]?.name ?? v)
      .join(', ');
    parti.push(`Chiude la falla: ${chiude}.`);
  }
  return { breve, reale, inPartita: parti.join(' ') };
}

/* ------------------------------------------------------------------ */
/*  EVENTI — racconto realistico                                        */
/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/*  COACH — perché la mossa consigliata è consigliata                   */
/* ------------------------------------------------------------------ */
export interface SpiegazioneMossa {
  titolo: string;
  perche: string[];
  mondoReale?: string;
}

function vulnLabel(simId: string | null): string | null {
  if (!simId || simId === 'SAFE') return null;
  return VULNS_BY_SIM_ID[simId]?.name ?? simId;
}

export function spiegaMossa(v: GameVista, a: GameAction): SpiegazioneMossa {
  switch (a.type) {
    case 'RED_USA_K1': {
      const c = RED_CARDS[a.cardId];
      const p: string[] = [];
      if (c.peek) p.push('Scopri cosa c\'è in una o più aree della clinica: senza conoscere le falle non puoi sfruttarle.');
      if (!c.active) p.push('È ricognizione PASSIVA: usi solo fonti pubbliche, il Blue non può accorgersene.');
      else p.push('È ricognizione ATTIVA: funziona, ma se il Blue sorveglia quel tipo di traffico vede anche lui cosa hai scoperto.');
      const unl = getUnlockedSet(v.red.catena);
      const nuovi = c.unlocks.filter((u) => !unl.has(u));
      if (nuovi.length) p.push(`Sblocca: ${nuovi.map((u) => RED_CARDS[u]?.name ?? u).join(', ')}.`);
      p.push(`Costa ${c.cost} risorsa: conoscere il bersaglio è il primo passo della Kill Chain.`);
      return { titolo: `Usa ${c.name} (${KILL_CHAIN[1].nome})`, perche: p, mondoReale: realeCarta('Red', a.cardId) };
    }
    case 'RED_COMPRA': {
      const c = RED_CARDS[a.cardId];
      const kc = KILL_CHAIN[c.phase];
      if (c.phase === 2) {
        return {
          titolo: `Prepara ${c.name} (${kc.nome})`,
          perche: [
            'L\'armamento non si può bloccare: lo prepari sul tuo computer, fuori dalla rete della clinica.',
            `Sblocca gli attacchi: ${c.unlocks.map((u) => RED_CARDS[u]?.name ?? u).join(', ')}.`,
          ],
          mondoReale: realeCarta('Red', a.cardId),
        };
      }
      const cat = c.categoria!;
      const nota = v.blue.slot.filter((s) => s.id && BLUE_CARDS[s.id].ruolo === 'difesa' && BLUE_CARDS[s.id].categoria === cat);
      const p = [
        `Fase ${c.phase}: ${kc.spiega}`,
        `Attacco ${CAT_LABEL[cat]} di forza ${c.score}: passa se il Blue non ha una difesa ${CAT_LABEL[cat]} di forza ${c.score} o più.`,
        nota.length
          ? `Attenzione: hai già visto ${nota.map((s) => BLUE_CARDS[s.id!].name).join(', ')} in questa categoria.`
          : `Non hai visto difese ${CAT_LABEL[cat]} del Blue: buone probabilità di passare.`,
      ];
      if (c.phase === 7 && c.effect_code) p.push(`Se passa: ${DANNI_K7[c.effect_code].descrizione}, +${DANNI_K7[c.effect_code].punti} punti.`);
      else if (c.unlocks.length) p.push(`Se passa sblocchi: ${c.unlocks.map((u) => RED_CARDS[u]?.name ?? u).join(', ')}.`);
      return { titolo: `Attacca con ${c.name} (${kc.nome})`, perche: p, mondoReale: realeCarta('Red', a.cardId) };
    }
    case 'RED_TERMINA_TURNO':
      return {
        titolo: 'Termina il turno',
        perche: [
          'Non hai mosse convenienti: le risorse non bastano o gli attacchi possibili verrebbero fermati.',
          'Le risorse avanzate (fino a 2) restano per il prossimo round.',
        ],
      };
    case 'BLUE_GIOCA_CARTA': {
      const cid = v.blue.mano?.[a.handIndex];
      if (!cid) return { titolo: 'Gioca una carta', perche: [] };
      const b = BLUE_CARDS[cid];
      const p: string[] = [];
      if (cid === 'BP-01' || cid === 'BP-02') {
        const vl = a.targetArea ? vulnLabel(v.superficie[a.targetArea].vulnId) : null;
        p.push(vl ? `Chiude la falla "${vl}" nell'area ${a.targetArea}: il Red non potrà più sfruttarla.` : 'Chiude una falla che conosci: una porta in meno per il Red.');
      }
      if (b.ruolo === 'difesa' && b.categoria) {
        p.push(`Difesa ${CAT_LABEL[b.categoria]} di forza ${b.score}: ferma gli attacchi ${CAT_LABEL[b.categoria]} fino a forza ${b.score}.`);
        const unl = getUnlockedSet(v.red.catena);
        const minacce = [...unl].filter((id) => RED_CARDS[id]?.categoria === b.categoria && RED_CARDS[id].phase >= 3).map((id) => RED_CARDS[id].name);
        if (minacce.length) p.push(`Il Red ha già sbloccato attacchi in questa categoria: ${minacce.slice(0, 3).join(', ')}.`);
        p.push('Resta coperta: il Red non sa che c\'è finché non la incontra.');
      }
      if (b.ruolo === 'supporto') p.push(b.categoria ? `+1 a tutte le tue difese ${CAT_LABEL[b.categoria]}.` : '+1 a tutte le tue difese.');
      if (b.closes.length && b.ruolo === 'difesa') p.push('Chiude anche le falle collegate.');
      if (b.ruolo === 'effetto' || b.ruolo === 'istantanea') p.push(b.effettoV4);
      if (a.sostituisciSlotUid) {
        const slotDaTogliere = v.blue.slot.find((s) => s.uid === a.sostituisciSlotUid);
        const cardDaTogliere = slotDaTogliere?.id ? BLUE_CARDS[slotDaTogliere.id] : null;
        p.push(
          cardDaTogliere
            ? `I tuoi 5 posti sono pieni: ti consiglio di rimuovere "${cardDaTogliere.name}"${cardDaTogliere.score ? ` (Difesa ${cardDaTogliere.score})` : ''}.`
            : 'I tuoi 5 posti sono pieni: sostituisce la difesa meno utile.'
        );
      }
      p.push(`Costo ${b.cost} su ${v.blue.budget} di budget disponibile.`);
      return { titolo: `Gioca ${b.name} (${b.family})`, perche: p, mondoReale: realeCarta('Blue', cid) };
    }
    case 'BLUE_TERMINA_TURNO':
      return {
        titolo: 'Termina il turno Blue',
        perche: [
          'Le carte rimaste non sono utili adesso o costano troppo.',
          'Il budget avanzato (fino a 2) resta per il prossimo round e ti permette di pagare una carta Risposta durante gli attacchi.',
        ],
      };
    case 'BLUE_RISPOSTA': {
      const atk = v.attaccoInCorso;
      if (!atk) return { titolo: 'Difendi', perche: [] };
      if (a.handIndex === null) {
        return {
          titolo: 'Non usare carte Risposta',
          perche: ['Nessuna carta Risposta basterebbe a fermare l\'attacco, oppure conviene tenerla.'],
        };
      }
      const id = v.blue.mano?.[a.handIndex];
      const b = id ? BLUE_CARDS[id] : null;
      return {
        titolo: `Rispondi con ${b?.name ?? 'una carta Risposta'}`,
        perche: [
          `L'attacco ${CAT_LABEL[atk.categoria]} ha forza ${atk.punteggio}, la tua difesa schierata arriva a ${atk.difesa}.`,
          `Con ${b?.name} (+${b?.score}) la difesa supera l'attacco: lo fermi.`,
        ],
        mondoReale: id ? realeCarta('Blue', id) : undefined,
      };
    }
    case 'LAB_CHALLENGE_VERIFIED':
      return {
        titolo: 'Sfida reale del laboratorio verificata',
        perche: ['Evidenza pratica confermata sul cyber range Docker isolato (closed-loop).'],
      };
  }
}
