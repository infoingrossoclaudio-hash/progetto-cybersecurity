import { BLUE_CARDS, EVENTS_BY_ID, RED_CARDS, VULNS_BY_SIM_ID } from '../engine/data';
import { eventConcept } from '../engine/log';
import type { EventId, GameAction, GameVista, TraceId } from '../engine/types';
import { CLUE_INFO, TRACE_INFO } from './glossary';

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
  'K6-01': 'Il malware "chiama casa" via HTTPS, mescolandosi al traffico web normale.',
  'K6-02': 'DNS tunneling: i comandi viaggiano nascosti dentro richieste DNS che quasi nessuno controlla.',
  'K6-03': 'Come la botnet Mirai (2016): telecamere con password di default arruolate per attacchi DDoS.',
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
/*  EVENTI — racconto realistico                                        */
/* ------------------------------------------------------------------ */
const EVENT_STORY: Record<EventId, string> = {
  wrongmail: "Un'impiegata dell'accettazione invia per errore il referto di un paziente all'indirizzo email sbagliato. Nessun hacker: solo un errore umano, ma è comunque una violazione di dati.",
  patchtue: 'È il secondo martedì del mese: Microsoft e gli altri vendor rilasciano gli aggiornamenti di sicurezza. Il reparto IT può installarli subito.',
  newcve: 'Viene pubblicata una nuova vulnerabilità critica (CVE) in un software molto diffuso. Gli attaccanti iniziano subito a cercare chi non ha ancora aggiornato.',
  news: "Il telegiornale parla di un ospedale bloccato da un ransomware. La direzione si spaventa e stanzia fondi, ma i pazienti più fragili diventano ansiosi e influenzabili.",
  xmas: "Ferie di Natale: metà dello staff IT e amministrativo è assente. Meno persone controllano, verificano e rispondono agli allarmi.",
  garante: "Il Garante per la Privacy annuncia un'ispezione. Ogni violazione che non è stata notificata verrà sanzionata.",
  newforn: 'La clinica integra un nuovo fornitore esterno con accesso remoto ai sistemi. Il perimetro si allarga: nuova possibile porta d\'ingresso.',
  fakenews: 'Una fake news sulla sanità privata diventa virale sui social. Il pubblico è più incline a credere a notizie allarmistiche.',
};

export function spiegaEvento(id: EventId) {
  return {
    nome: EVENTS_BY_ID[id]?.name ?? id,
    racconto: EVENT_STORY[id],
    effetto: EVENTS_BY_ID[id]?.effect ?? '',
    lezione: eventConcept(id),
  };
}

/* ------------------------------------------------------------------ */
/*  COACH — perché la mossa consigliata è consigliata                   */
/* ------------------------------------------------------------------ */
export interface SpiegazioneMossa {
  titolo: string;
  perche: string[];
  mondoReale?: string;
}

const tName = (t: TraceId) => `${t} (${TRACE_INFO[t].nome.toLowerCase()})`;
const seen = (v: GameVista, t: TraceId) => (v.tracceViste as Partial<Record<TraceId, number>>)[t] ?? 0;

function supportBonusFor(v: GameVista, traces: TraceId[]): number {
  const tSet = new Set(traces);
  let n = 0;
  for (const s of v.blue.slot) {
    if (!s.id) continue;
    const b = BLUE_CARDS[s.id];
    if (b.support && b.checklist.some((t) => tSet.has(t))) n++;
  }
  return Math.min(2, n);
}

function forceOf(v: GameVista, cid: string, traces: TraceId[]): number {
  const b = BLUE_CARDS[cid];
  if (b.score === null) return 0;
  const matched = new Set(traces.filter((t) => b.checklist.includes(t)));
  let f = b.score + Math.max(0, matched.size - 1) + supportBonusFor(v, traces);
  if (v.regoleEstese && v.umanoMalusQuestoRound > 0 && b.checklist.includes('UMANO')) f -= v.umanoMalusQuestoRound;
  return Math.max(0, f);
}

function vulnLabel(simId: string | null): string | null {
  if (!simId || simId === 'SAFE') return null;
  const vd = VULNS_BY_SIM_ID[simId];
  return vd ? `${vd.id} (${vd.name})` : simId;
}

export function spiegaMossa(v: GameVista, a: GameAction): SpiegazioneMossa {
  switch (a.type) {
    case 'RED_USA_K1': {
      const c = RED_CARDS[a.cardId];
      const p: string[] = [];
      if (c.gains.length) p.push(`Ottieni ${c.gains.map((g) => `${g} (${CLUE_INFO[g].nome.toLowerCase()})`).join(' e ')}: serve per sbloccare gli attacchi successivi.`);
      if (c.peek) p.push('Scopri cosa c\'è in una o più aree della clinica: senza conoscere le vulnerabilità non puoi sfruttarle.');
      if (c.traces.length === 0) p.push('È ricognizione PASSIVA: usi solo fonti pubbliche, il Blue non può accorgersene.');
      else p.push(`È ricognizione ATTIVA: lascia tracce ${c.traces.map(tName).join(', ')}. Il Blue ti nota solo se ha difese su queste tracce.`);
      if (c.unlocks.length) p.push(`Sblocca: ${c.unlocks.map((u) => RED_CARDS[u]?.name ?? u).join(', ')}.`);
      p.push(`Costa solo ${c.cost} risorsa: conoscere il bersaglio prima di attaccare è il primo passo della Kill Chain.`);
      return { titolo: `Usa ${c.name} (${KILL_CHAIN[1].nome})`, perche: p, mondoReale: realeCarta('Red', a.cardId) };
    }
    case 'RED_GIOCA_CARTA': {
      const cid = v.red.mano?.[a.handIndex];
      if (!cid) return { titolo: 'Gioca una carta', perche: [] };
      const c = RED_CARDS[cid];
      const kc = KILL_CHAIN[c.phase];
      if (c.phase === 2) {
        return {
          titolo: `Prepara ${c.name} (${kc.nome})`,
          perche: [
            "Le carte di Armamento non possono essere bloccate: le prepari sul tuo computer, fuori dalla rete della clinica.",
            c.gains.length ? `Ottieni ${c.gains.join(', ')}.` : '',
            c.unlocks.length ? `Sblocca gli attacchi: ${c.unlocks.map((u) => RED_CARDS[u]?.name ?? u).join(', ')}.` : '',
            'Ogni attacco successivo deve "agganciarsi" a una carta già nella tua Catena.',
          ].filter(Boolean),
          mondoReale: realeCarta('Red', cid),
        };
      }
      const known = v.blue.slot.filter((s) => s.id && s.rivelata && BLUE_CARDS[s.id].checklist.some((t) => c.traces.includes(t)));
      const p = [
        `Fase ${c.phase} della Kill Chain: ${kc.spiega}`,
        `Punteggio d'attacco ${c.score ?? 0}: il Blue deve raggiungerlo con una difesa che riconosca ${c.traces.map(tName).join(', ')}.`,
        known.length
          ? `Attenzione: il Blue ha già scoperto ${known.map((s) => BLUE_CARDS[s.id!].name).join(', ')} che copre queste tracce.`
          : 'Nessuna difesa scoperta del Blue copre queste tracce: buone probabilità di passare.',
      ];
      if (c.effect) p.push(`Se passa: ${c.effect}.`);
      else if (c.unlocks.length) p.push(`Se passa avanzi nella Catena e sblocchi: ${c.unlocks.map((u) => RED_CARDS[u]?.name ?? u).join(', ')}.`);
      return { titolo: `Attacca con ${c.name} (${kc.nome})`, perche: p, mondoReale: realeCarta('Red', cid) };
    }
    case 'RED_TERMINA_OPERAZIONI':
      return {
        titolo: 'Termina il round',
        perche: [
          'Non hai mosse convenienti: le risorse rimaste non bastano o gli attacchi possibili verrebbero quasi certamente bloccati.',
          'Un attaccante reale è paziente: meglio aspettare e preparare la prossima mossa che farsi scoprire.',
        ],
      };
    case 'RED_SCEGLI_PAZIENTI': {
      const names = a.patientIds.map((id) => v.pazienti.find((p) => p.id === id)).filter(Boolean);
      return {
        titolo: 'Scegli le cartelle da colpire',
        perche: [
          ...names.map((p) => `${p!.name}: fiducia ${p!.trust}, valore ${p!.value}. ${p!.trust <= 1 ? 'Un altro colpo e lascia la clinica.' : 'Paziente di valore per la clinica.'}`),
          'Colpire i pazienti con fiducia più bassa o valore più alto massimizza il danno alla reputazione e al fatturato.',
        ],
        mondoReale: 'Gli attaccanti selezionano i dati più "monetizzabili": cartelle di persone note o con patologie sensibili.',
      };
    }
    case 'RED_SCEGLI_MAZZO':
      return { titolo: `Cerca nel mazzo K${a.pile}`, perche: [`Ti servono carte della fase ${KILL_CHAIN[a.pile].nome} per proseguire la tua Catena.`] };
    case 'RED_SCEGLI_CARTA_RICERCA':
    case 'RED_SCARTA_CARTA':
      return { titolo: 'Gestisci la mano', perche: ['Tieni le carte che puoi giocare presto con le risorse e gli indizi che hai.'] };
    case 'EVENTO_SCEGLI_AREA':
      return { titolo: `Guarda l'area ${a.area}`, perche: ['Scegli un\'area che non conosci ancora: ogni vulnerabilità scoperta apre nuovi attacchi.'] };

    case 'BLUE_GIOCA_CARTA': {
      const cid = v.blue.mano?.[a.handIndex];
      if (!cid) return { titolo: 'Gioca una carta', perche: [] };
      const b = BLUE_CARDS[cid];
      const p: string[] = [];
      if (b.closes.length) {
        const area = a.targetArea ?? a.targetAreas?.[0];
        const vl = area ? vulnLabel(v.superficie[area].vulnId) : null;
        p.push(vl ? `Chiude la vulnerabilità ${vl} nell'area ${area}: il Red non potrà più sfruttarla.` : 'Chiude una vulnerabilità che conosci: meno porte aperte per il Red.');
      }
      const clues = b.removes_clues.filter((c) => v.red.indizi.includes(c));
      if (clues.length) p.push(`Il Red possiede ${clues.map((c) => `${c} (${CLUE_INFO[c].nome.toLowerCase()})`).join(', ')}: questa carta glielo toglie e blocca gli attacchi che lo richiedono.`);
      if (b.play === 'slot' && b.checklist.length) {
        const seenT = b.checklist.filter((t) => seen(v, t) > 0);
        if (b.support) p.push(`Supporto: aggiunge +1 alle tue difese contro ${b.checklist.map(tName).join(', ')}.`);
        else p.push(`Difesa con forza ${b.score} contro ${b.checklist.map(tName).join(', ')}.`);
        if (seenT.length) p.push(`Il Red ha già lasciato tracce ${seenT.map((t) => `${t} (${seen(v, t)} volte)`).join(', ')}: probabilmente le userà ancora.`);
        else p.push('Copre un vettore d\'attacco molto comune: prevenire costa meno che rispondere.');
        p.push('Resta coperta: il Red non sa che c\'è finché non la incontra.');
      }
      if (b.notify) p.push(`Hai ${v.notifichePendentiCount} violazioni da notificare: notificare ora evita la sanzione del Garante.`);
      if (b.restore) p.push('Il ransomware ti costa Fatturato ogni round: ripristinare dai backup lo ferma.');
      if (b.hunt || b.rotate) p.push('Rimuove una carta dalla Catena del Red: lo costringe a ricominciare quella parte dell\'attacco.');
      if (b.comms) p.push('Ridà fiducia ai pazienti più a rischio di lasciare la clinica.');
      if (b.irplan) p.push('Questo round potrai sommare due difese sullo stesso attacco: utile contro attacchi forti.');
      if (b.ti || b.va || b.hibp) p.push('Ti dà informazioni: sapere cosa sta preparando il Red o dove sei vulnerabile ti fa spendere meglio il budget.');
      p.push(`Costo ${b.cost} su ${v.blue.budget} di budget disponibile.`);
      return { titolo: `Gioca ${b.name} (${b.family})`, perche: p, mondoReale: realeCarta('Blue', cid) };
    }
    case 'BLUE_TERMINA_PIANIFICAZIONE':
      return {
        titolo: 'Termina il turno Blue',
        perche: [
          'Le carte rimaste non sono utili adesso o costano troppo.',
          'Tenere budget da parte ti permette di pagare le carte di Risposta quando arriva un attacco.',
        ],
      };
    case 'BLUE_RISPONDI': {
      const atk = v.attaccoInCorso;
      if (!atk) return { titolo: 'Difendi', perche: [] };
      const ids = a.primaries.map((pr) =>
        pr.source === 'slot' ? v.blue.slot.find((s) => s.uid === pr.slotUid)?.id ?? null : v.blue.mano?.[pr.handIndex] ?? null
      );
      const p: string[] = [];
      let tot = 0;
      let cost = 0;
      a.primaries.forEach((pr, i) => {
        const id = ids[i];
        if (!id) return;
        const b = BLUE_CARDS[id];
        const f = forceOf(v, id, atk.tracce);
        tot += f;
        if (pr.source === 'hand') cost += b.cost;
        const m = [...new Set(atk.tracce.filter((t) => b.checklist.includes(t)))];
        p.push(`${b.name} riconosce ${m.map(tName).join(' e ')} → forza ${f}${pr.source === 'slot' ? ' (già schierata: gratis)' : ` (costo ${b.cost})`}.`);
      });
      if (a.useIrPlanFromHand) cost += 2;
      p.push(tot >= atk.punteggio ? `Totale ${tot} contro ${atk.punteggio}: l'attacco viene BLOCCATO.` : `Totale ${tot} contro ${atk.punteggio}: non basta, ma limita i danni.`);
      p.push(cost === 0 ? 'Non spendi budget.' : `Spendi ${cost}: è la combinazione più economica che basta.`);
      return { titolo: 'Difendi', perche: p, mondoReale: ids[0] ? realeCarta('Blue', ids[0]) : undefined };
    }
    case 'BLUE_PASSA_RISPOSTA': {
      const atk = v.attaccoInCorso;
      const c = atk ? RED_CARDS[atk.cardId] : null;
      return {
        titolo: 'Non difendere',
        perche: [
          atk ? `Nessuna tua difesa raggiunge ${atk.punteggio} contro ${atk.tracce.map(tName).join(', ')}, oppure costerebbe troppo.` : 'Nessuna difesa utile.',
          c?.effect ? `Conseguenza: ${c.effect}.` : 'L\'attaccante avanza di un passo nella Kill Chain.',
          'Spendere budget su una difesa che fallisce è uno spreco: meglio conservarlo per un attacco più pericoloso.',
        ],
      };
    }
    case 'BLUE_ORDINA_MAZZO_CONFERMA':
      return { titolo: 'Riordina il mazzo Red', perche: ['Metti in fondo le carte più pericolose: il Red le pescherà più tardi.'] };
  }
  return { titolo: 'Mossa consigliata', perche: [] };
}
