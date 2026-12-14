import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LabChallengeId, PlayerSide } from '../../engine/types';
import { MITRE_BLUE, MITRE_RED } from '../../engine/mitre';
import { TerminalEntry } from '../terminalCommands';
import type { HexStrikeProbeEvent } from '../telemetryExport';
import { Corpo, Finestra, finestraDi } from './AppScreens';
import { DIcon, NOME_FINESTRA } from './DesktopIcons';
import {
  BrowserCookie,
  BrowserNetEvent,
  BrowserPageMeta,
  FakeClinicBrowser,
  getPageMeta,
  parseRoute,
} from './FakeClinicBrowser';

type Win = Finestra | 'terminale';

/** Carte Red che rappresentano effettivamente comandi da eseguire su terminale Kali Linux. */
const KALI_CLI_RED_CARDS = new Set([
  'K1-02', // theHarvester
  'K1-08', // whois + dig
  'K1-09', // Nmap
  'K1-10', // Dirb
  'K1-11', // WPScan
  'K1-12', // Nikto
  'K1-13', // OpenVAS / Nessus
  'K2-04', // Exploit pubblico
  'K4-02', // Exploit VPN
  'K4-03', // Exploit WordPress
  'K4-04', // SQL injection (sqlmap)
  'K4-05', // Credential stuffing (hydra)
  'K4-06', // Credenziali default
  'K4-07', // RDP brute/check
  'K4-08', // Accesso remoto fornitore
  'K5-01', // Web shell
  'K5-02', // Backdoor persistente
  'K5-03', // Escalation privilegi
  'K5-04', // Movimento laterale
  'K5-05', // Living off the land
  'K5-06', // Abuso di token OAuth / Session Hijacking (curl)
  'K5-07', // Staging e Shadow Copy locale (tar/openssl)
  'K6-01', // Beacon HTTPS
  'K6-02', // DNS tunneling
  'K6-03', // Botnet IoT
  'K6-04', // Canale C2 su Cloud / Webhook API (curl)
  'K6-05', // C2 via Bot di Messaggistica (curl/API)
  'K7-01', // Consultazione cartelle (SSH/DB)
  'K7-02', // Esfiltrazione
  'K7-03', // Download dump
  'K7-04', // Alterazione cartelle
  'K7-05', // Ransomware
  'K7-06', // DDoS
]);

/** Cornice di una finestra del desktop didattico. */
const WinFrame: React.FC<{
  w: Win;
  title: string;
  toolbar?: React.ReactNode;
  maximized: boolean;
  onMin: () => void;
  onMax: () => void;
  onClose: (w: Win) => void;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ w, title, toolbar, maximized, onMin, onMax, onClose, children, style }) => (
  <div className={`dk-win dk-win-${w}`} style={style}>
    <div className="dk-win-title">
      <span className="dk-win-icon">
        <DIcon name={w} size={12} />
      </span>
      <span className="dk-win-name">{title}</span>
      <span className="dk-win-ctrl">
        <button type="button" onClick={onMin} title="Riduci a icona" aria-label="Riduci a icona">
          <DIcon name="min" size={10} />
        </button>
        <button type="button" onClick={onMax} title={maximized ? 'Ripristina' : 'Ingrandisci'} aria-label="Ingrandisci">
          <DIcon name="max" size={10} />
        </button>
        {w !== 'terminale' && (
          <button type="button" className="dk-close" onClick={() => onClose(w)} title="Chiudi" aria-label="Chiudi">
            <DIcon name="chiudi" size={10} />
          </button>
        )}
      </span>
    </div>
    {toolbar}
    <div className="dk-win-body">{children}</div>
  </div>
);

interface CyberTerminalProps {
  entries: TerminalEntry[];
  viewerSide: PlayerSide;
  activeActor: PlayerSide | null;
  playMode?: 'vs_ai' | 'hotseat' | 'online';
  isWide?: boolean;
  onToggleWide?: () => void;
  /** False quando un altro tab destro (AI Coach, Pazienti, Log...) è attivo: nasconde gli iframe senza smontarli. */
  isTabActive?: boolean;
  onHexStrikeProbeEvent?: (ev: HexStrikeProbeEvent) => void;
  onOpenQwenChat?: (prompt?: string) => void;
  labChallengesCompleted?: LabChallengeId[];
  onLabChallengeVerified?: (challengeId: LabChallengeId, detail?: string) => void;
  terminalLoggedIn?: boolean;
  onLoginDetected?: () => void;
}

const DEFAULT_LAB_BASE = 'https://breach-lab.taila808af.ts.net';

const BLUE_BAN_IDS = new Set(['BP-04', 'BP-05', 'BR-01', 'BR-02']);
const BLUE_UNBAN_IDS = new Set(['BR-05', 'BR-06']);

function guidaOutputReale(cardId: string, side: PlayerSide): { cmd: string; comeLeggere: string } {
  const cid = cardId.toUpperCase();
  if (side === 'Blue') {
    if (BLUE_BAN_IDS.has(cid)) {
      return {
        cmd: 'iptables -I INPUT 1 -s <IP_KALI> -j DROP',
        comeLeggere:
          'Contenimento reale: la regola DROP su iptables scarta subito ogni pacchetto dall’IP di Kali/HexStrike. Se Red prova nmap o ping ora andrà in timeout (100% packet loss).',
      };
    }
    if (BLUE_UNBAN_IDS.has(cid)) {
      return {
        cmd: 'iptables -F INPUT',
        comeLeggere:
          'Ripristino del firewall: svuota la chain INPUT di iptables così il traffico di laboratorio verso il bersaglio torna consentito.',
      };
    }
    return {
      cmd: "getent hosts kali hexstrike && iptables -L INPUT -n -v && ss -tn '( sport = :80 )'",
      comeLeggere:
        'Comandi reali SOC sul bersaglio: getent risolve gli IP attaccanti, iptables -L mostra le regole firewall attive (Chain INPUT) e ss -tn elenca le connessioni TCP sulla porta 80. Usa tshark o tcpdump per catturare il traffico HTTP/di rete in diretta.',
    };
  }

  if (cid === 'K1-09') {
    return {
      cmd: 'nmap -A -p 80,443,22,445 bersaglio',
      comeLeggere:
        'Scansione servizi e versioni (-A). Guarda la tabella PORT / STATE / SERVICE / VERSION: 80/tcp open http Apache httpd conferma il server web esposto e la sua versione esatta.',
    };
  }
  if (cid === 'K1-10') {
    return {
      cmd: 'dirb http://bersaglio ... -S -r',
      comeLeggere:
        'Scansione dizionario delle directory web: ogni riga con CODE:200 o CODE:302 indica una pagina o cartella reale trovata sul server DVWA.',
    };
  }
  if (cid === 'K1-11') {
    return {
      cmd: 'whatweb -v http://bersaglio',
      comeLeggere:
        'Fingerprinting web: individua server HTTP, versione Apache/PHP, cookie di sessione e tecnologie usate dal bersaglio.',
    };
  }
  if (cid === 'K1-12') {
    return {
      cmd: 'nikto -h http://bersaglio -Tuning 1 -maxtime 12s',
      comeLeggere:
        'Vulnerability scanner web: le righe che iniziano con "+" elencano header di sicurezza mancanti, configurazioni deboli e file potenzialmente sensibili.',
    };
  }
  if (cid.startsWith('K1-')) {
    return {
      cmd: 'nmap -sn <subnet>/24',
      comeLeggere:
        'Scansione di rete (Host Discovery, come Slide 19): ogni riga "Nmap scan report" + "Host is up" mostra una macchina attiva nella rete isolata, incluso bersaglio (DVWA).',
    };
  }
  if (cid.startsWith('K2-')) {
    return {
      cmd: "msfconsole -q -x 'search name:http_version; exit'",
      comeLeggere:
        'Ricerca moduli in Metasploit Framework: elenca i moduli disponibili con nome, data e affidabilità (Rank) per preparare l’attacco.',
    };
  }
  if (cid.startsWith('K3-')) {
    return {
      cmd: 'curl -sI http://bersaglio/login.php',
      comeLeggere:
        'Intestazioni HTTP di risposta: HTTP/1.1 200 OK conferma il punto d’ingresso web attivo; Server e Set-Cookie rivelano dettagli su Apache e sessioni PHP.',
    };
  }
  if (cid.startsWith('K4-')) {
    return {
      cmd: "msfconsole -q -x 'use auxiliary/scanner/http/http_version; set RHOSTS bersaglio; run; exit'",
      comeLeggere:
        'Esecuzione reale di un modulo Metasploit contro RHOSTS=bersaglio (come Slide 24–25): le righe "[+]" riportano il banner HTTP rilevato sul target.',
    };
  }
  if (cid === 'K5-06') {
    return {
      cmd: 'curl -sI http://bersaglio/login.php | grep -i set-cookie',
      comeLeggere:
        'Session Hijacking / OAuth: mostra i cookie di sessione (PHPSESSID) e i relativi flag di sicurezza (HttpOnly/Secure) esposti dal server applicativo.',
    };
  }
  if (cid === 'K5-07') {
    return {
      cmd: 'curl -s http://bersaglio/ | head -c 256 | sha256sum',
      comeLeggere:
        'Staging locale: verifica la raccolta e l’integrità (hash SHA-256) dei contenuti scaricati dal bersaglio prima dell’esfiltrazione.',
    };
  }
  if (cid.startsWith('K5-')) {
    return {
      cmd: 'nmap --script http-headers,http-title -p 80 bersaglio',
      comeLeggere:
        'Script NSE di Nmap: legge intestazioni HTTP e titolo della pagina per verificare lo stato e la configurazione del bersaglio.',
    };
  }
  if (cid === 'K6-04' || cid === 'K6-05') {
    return {
      cmd: 'curl -s -o /dev/null -w "C2 HTTP %{http_code} (%{time_total}s)\\n" http://bersaglio/',
      comeLeggere:
        'Verifica canale C2 su HTTPS/API: HTTP 200/302 indica che il canale verso il bersaglio è aperto; errore o timeout significa che il firewall del Blue Team (iptables DROP) ha bloccato il traffico.',
    };
  }
  if (cid.startsWith('K6-')) {
    return {
      cmd: 'ping -c 3 bersaglio',
      comeLeggere:
        'Controllo raggiungibilità del canale: 0% packet loss = bersaglio raggiungibile; 100% packet loss = Blue Team ha bloccato il tuo IP con iptables DROP!',
    };
  }
  return {
    cmd: 'curl -s -o /dev/null -w "HTTP %{http_code}..." http://bersaglio/',
    comeLeggere:
      'Verifica finale del servizio web: HTTP 200/302 indica servizio raggiungibile; un errore/timeout indica che il contenimento Blue Team sta bloccando il traffico.',
  };
}

const bmBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 0,
  padding: '1px 5px',
  color: 'inherit',
  fontSize: 'inherit',
  fontFamily: 'inherit',
  cursor: 'pointer',
  borderRadius: 3,
};

export const CyberTerminal: React.FC<CyberTerminalProps> = ({
  entries,
  viewerSide,
  playMode,
  isWide = false,
  onToggleWide,
  isTabActive = true,
  onHexStrikeProbeEvent,
  onOpenQwenChat,
  labChallengesCompleted = [],
  onLabChallengeVerified,
  terminalLoggedIn = false,
  onLoginDetected,
}) => {
  const isRed = viewerSide === 'Red';
  const [liveSide, setLiveSide] = useState<PlayerSide>(viewerSide);
  const [liveStatus, setLiveStatus] = useState<string>('Connesso (pwd: breach)');
  const [lastTriggered, setLastTriggered] = useState<{
    cardId: string;
    side: PlayerSide;
    spiega?: string;
  } | null>(null);
  const [hexAttack, setHexAttack] = useState<{
    cardId: string;
    status: 'running' | 'ok' | 'blocked' | 'fallback';
    tool?: string;
    label?: string;
    summary?: string;
    output?: string;
    elapsedSec?: number;
  } | null>(null);
  const [showChallenges, setShowChallenges] = useState(false);
  const [reconAnswer, setReconAnswer] = useState('');
  const [sqliAnswer, setSqliAnswer] = useState('');
  const [cmdiAnswer, setCmdiAnswer] = useState('');
  const [lfiAnswer, setLfiAnswer] = useState('');
  const [socHuntAnswer, setSocHuntAnswer] = useState('');
  const [httpAuditAnswer, setHttpAuditAnswer] = useState('');
  const [showSqliHint, setShowSqliHint] = useState(false);
  const [challengeBusy, setChallengeBusy] = useState<string | null>(null);
  const [challengeFeedback, setChallengeFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [maximized, setMaximized] = useState(false);

  // Spiegazioni didattiche nelle app (mail, browser, SIEM...)
  const [noteOn, setNoteOn] = useState<boolean>(() => {
    try {
      return localStorage.getItem('breach.kali.note') !== 'off';
    } catch {
      return true;
    }
  });
  const toggleNote = () => {
    setNoteOn((v) => {
      try {
        localStorage.setItem('breach.kali.note', v ? 'off' : 'on');
      } catch {
        /* ignore */
      }
      return !v;
    });
  };

  // Porta automaticamente in primo piano mail/browser/SIEM quando una carta li apre
  const [autoScr, setAutoScr] = useState<boolean>(() => {
    try {
      return localStorage.getItem('breach.kali.auto') !== 'off';
    } catch {
      return true;
    }
  });
  const toggleAuto = () => {
    setAutoScr((v) => {
      try {
        localStorage.setItem('breach.kali.auto', v ? 'off' : 'on');
      } catch {
        /* ignore */
      }
      return !v;
    });
  };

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
  const aiApiUrl = labBase.includes('localhost:7681')
    ? labBase.replace(':7681', ':7685')
    : `${labBase}/api/ai`;

  const hasFwDone = labChallengesCompleted.includes('BLUE_FIREWALL_ACTIVE');
  const hasSocHuntDone = labChallengesCompleted.includes('BLUE_SOC_THREAT_HUNT');
  const hasHttpAuditDone = labChallengesCompleted.includes('BLUE_HTTP_AUDIT');
  const hasReconDone = labChallengesCompleted.includes('RED_RECON_VERIFIED');
  const hasSqliDone = labChallengesCompleted.includes('RED_DVWA_SQLI');
  const hasCmdiDone = labChallengesCompleted.includes('RED_DVWA_CMDI');
  const hasLfiDone = labChallengesCompleted.includes('RED_DVWA_LFI');
  const sideChallengesDone = isRed
    ? Number(hasReconDone) + Number(hasSqliDone) + Number(hasCmdiDone) + Number(hasLfiDone)
    : Number(hasSocHuntDone) + Number(hasFwDone) + Number(hasHttpAuditDone);
  const sideChallengesTotal = isRed ? 4 : 3;

  const verifyLabChallenge = async (challengeId: LabChallengeId) => {
    setChallengeBusy(challengeId);
    setChallengeFeedback(null);
    try {
      const isBlueChallenge =
        challengeId === 'BLUE_FIREWALL_ACTIVE' ||
        challengeId === 'BLUE_SOC_THREAT_HUNT' ||
        challengeId === 'BLUE_HTTP_AUDIT';
      const url = isBlueChallenge ? blueApiUrl : redApiUrl;
      const bodyMap: Record<LabChallengeId, Record<string, string>> = {
        BLUE_FIREWALL_ACTIVE: { action: 'verify_firewall', token: 'breach' },
        BLUE_SOC_THREAT_HUNT: { action: 'verify_soc_hunt', answer: socHuntAnswer, token: 'breach' },
        BLUE_HTTP_AUDIT: { action: 'verify_http_audit', answer: httpAuditAnswer, token: 'breach' },
        RED_RECON_VERIFIED: { action: 'verify_recon', answer: reconAnswer, token: 'breach' },
        RED_DVWA_SQLI: { action: 'verify_sqli', answer: sqliAnswer, token: 'breach' },
        RED_DVWA_CMDI: { action: 'verify_cmdi', answer: cmdiAnswer, token: 'breach' },
        RED_DVWA_LFI: { action: 'verify_lfi', answer: lfiAnswer, token: 'breach' },
      };
      const body = bodyMap[challengeId];
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; verified?: boolean; detail?: string; error?: string };
      if (!r.ok || !j.ok) {
        setChallengeFeedback({ ok: false, msg: j.error || `Errore lab HTTP ${r.status}` });
        return;
      }
      if (j.verified) {
        setChallengeFeedback({ ok: true, msg: j.detail || 'Sfida verificata! Bonus applicato in partita.' });
        onLabChallengeVerified?.(challengeId, j.detail);
      } else {
        setChallengeFeedback({ ok: false, msg: j.detail || 'Verifica non ancora soddisfatta sul lab reale.' });
      }
    } catch {
      setChallengeFeedback({ ok: false, msg: 'Lab non raggiungibile: verifica la connessione al cyber range.' });
    } finally {
      setChallengeBusy(null);
    }
  };

  useEffect(() => {
    setLiveSide(viewerSide);
  }, [viewerSide]);

  // Pulisce i terminali reali (clear all + reset firewall su Blue)
  const triggerClear = useCallback(
    (target: 'all' | 'Red' | 'Blue' = 'all') => {
      const endpoints: string[] = [];
      if (playMode === 'online') {
        endpoints.push(viewerSide === 'Red' ? redApiUrl : blueApiUrl);
      } else if (target === 'Red') {
        endpoints.push(redApiUrl);
      } else if (target === 'Blue') {
        endpoints.push(blueApiUrl);
      } else {
        endpoints.push(redApiUrl, blueApiUrl);
      }

      setLiveStatus('Clear...');
      Promise.all(
        endpoints.map((ep) =>
          fetch(ep, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'clear', token: 'breach' }),
          })
        )
      )
        .then((res) => {
          setLiveStatus(res.every((r) => r.ok) ? 'Pronto · clear ✓' : 'Lab non raggiungibile');
        })
        .catch(() => {
          setLiveStatus('Lab offline');
        });
    },
    [playMode, viewerSide, redApiUrl, blueApiUrl]
  );

  // Automatico all'inizio di ogni partita: esegue clear all sui terminali reali
  const clearedOnStartRef = useRef(false);
  useEffect(() => {
    if (clearedOnStartRef.current) return;
    clearedOnStartRef.current = true;
    triggerClear('all');
  }, [triggerClear]);

  // Azzeriamo l'ultima spiegazione terminale quando cambia lato visualizzato (evita leak Red -> Blue)
  useEffect(() => {
    setLastTriggered(null);
  }, [viewerSide]);

  // Rilevamento automatico login tmux sul terminale (pwd: breach) per sbloccare le carte (Red e Blue)
  useEffect(() => {
    if (terminalLoggedIn || !onLoginDetected) return;
    const url = viewerSide === 'Blue' ? blueApiUrl : redApiUrl;
    let cancelled = false;
    const probe = async () => {
      try {
        const r = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'check_login', token: 'breach' }),
        });
        if (r.ok) {
          const j = (await r.json()) as { loggedIn?: boolean };
          if (!cancelled && j?.loggedIn) {
            onLoginDetected();
          }
        }
      } catch {
        /* lab offline */
      }
    };
    void probe();
    const id = window.setInterval(() => void probe(), 2500);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [terminalLoggedIn, onLoginDetected, viewerSide, redApiUrl, blueApiUrl]);

  // Ogni nuova carta giocata invia il comando reale al bridge tmux sulla VM
  const lastBridgedIdRef = useRef<number>(entries.reduce((m, e) => Math.max(m, e.id), 0));
  useEffect(() => {
    if (entries.length === 0 && lastBridgedIdRef.current > 0) {
      lastBridgedIdRef.current = 0;
      setLastTriggered(null);
      setHexAttack(null);
      triggerClear('all');
      return;
    }
    const fresh = entries.filter((e) => e.id > lastBridgedIdRef.current);
    if (!fresh.length) return;
    lastBridgedIdRef.current = fresh.reduce((m, e) => Math.max(m, e.id), lastBridgedIdRef.current);

    for (const e of fresh) {
      if (!e.cardId) continue;
      if (playMode === 'online' && e.side !== viewerSide) continue;

      const isRedCard = e.side === 'Red' && e.cardId.startsWith('K');
      const isBlueCard = e.side === 'Blue' && /^(BP|BD|BR)-/.test(e.cardId);
      if (!isRedCard && !isBlueCard) continue;

      // Non mostrare MAI al giocatore Red i dettagli delle carte difensive segrete del Blue (BP/BD/BR)
      if (e.side === viewerSide) {
        setLastTriggered({ cardId: e.cardId, side: e.side, spiega: e.spiega });
      }

      // Sul terminale Kali reale vanno solo le carte Red che usano davvero la CLI
      if (isRedCard && !KALI_CLI_RED_CARDS.has(e.cardId)) {
        continue;
      }

      // Quando il giocatore è Blue contro l'AI, le carte Red dell'AI vengono eseguite davvero da HexStrike AI
      if (isRedCard && playMode === 'vs_ai' && viewerSide === 'Blue') {
        const cid = e.cardId;
        setLiveStatus('Sensore IDS · Attività offensiva rilevata...');
        setHexAttack({ cardId: cid, status: 'running' });
        fetch(aiApiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'hexstrike_probe', cardId: cid, token: 'breach' }),
        })
          .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
          .then(
            (j: {
              ok?: boolean;
              blocked?: boolean;
              tool?: string;
              label?: string;
              summary?: string;
              output?: string;
              elapsedSec?: number;
            }) => {
              if (!j?.ok) throw new Error('HexStrike offline');
              setHexAttack({
                cardId: cid,
                status: j.blocked ? 'blocked' : 'ok',
                tool: j.tool,
                label: j.label,
                summary: j.summary,
                output: j.output,
                elapsedSec: j.elapsedSec,
              });
              onHexStrikeProbeEvent?.({
                cardId: cid,
                tool: j.tool ?? 'nmap',
                blocked: Boolean(j.blocked),
                elapsedSec: j.elapsedSec ?? 0,
                source: 'ai_attacker',
              });
              setLiveStatus(j.blocked ? 'Firewall Blue · Sonda bloccata' : 'Alert IDS/SOC · Traffico sospetto');
            }
          )
          .catch(() => {
            // Fallback sul bridge Kali se HexStrike non è attivo
            setHexAttack({ cardId: cid, status: 'fallback', summary: 'Traffico offensivo simulato sul bersaglio' });
            fetch(redApiUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ cardId: cid, token: 'breach' }),
            }).catch(() => {});
          });
        continue;
      }

      const endpoint = isRedCard ? redApiUrl : blueApiUrl;
      if (e.side === viewerSide) setLiveStatus(`Invio ${e.cardId}...`);
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId: e.cardId, token: 'breach' }),
      })
        .then((r) => {
          if (e.side !== viewerSide) return;
          if (r.ok) {
            setLiveStatus(`${isRedCard ? 'RED' : 'BLUE'} ✓ ${e.cardId}`);
          } else {
            setLiveStatus(`Lab HTTP ${r.status}`);
          }
        })
        .catch(() => {
          if (e.side === viewerSide) setLiveStatus('Lab offline');
        });
    }
  }, [entries, playMode, viewerSide, redApiUrl, blueApiUrl, aiApiUrl, triggerClear]);

  /* ================================================================ */
  /*  App didattiche del desktop (Posta/Phishing, Browser, SIEM...)   */
  /* ================================================================ */
  const ownEntries = useMemo(
    () =>
      entries.filter(
        (e) =>
          e.side === viewerSide &&
          (e.visibleTo === 'both' || e.visibleTo === viewerSide)
      ),
    [entries, viewerSide]
  );

  const screens = useMemo(() => ownEntries.filter((e) => e.schermo), [ownEntries]);

  const [activeWin, setActiveWin] = useState<Win>('terminale');
  const [chiusaFino, setChiusaFino] = useState<Partial<Record<Win, number>>>({});
  const [tabChiuse, setTabChiuse] = useState<Set<number>>(new Set());
  // Multi-scheda reale per il browser Firefox ESR: ogni scheda utente mantiene cronologia e stato indipendenti
  interface UserBrowserTab {
    id: number;
    history: string[];
    histIdx: number;
    reloadKey: number;
  }
  type ActiveBrowserTarget = { kind: 'user'; tabId: number } | { kind: 'card'; entryId: number };
  const nextTabIdRef = useRef<number>(2);
  const [userTabs, setUserTabs] = useState<UserBrowserTab[]>([
    { id: 1, history: ['https://www.santavenera.lab/'], histIdx: 0, reloadKey: 0 },
  ]);
  const [activeBrowserTarget, setActiveBrowserTarget] = useState<ActiveBrowserTarget>({ kind: 'user', tabId: 1 });
  const [lastUserTabId, setLastUserTabId] = useState<number>(1);
  const [browserReloadKey, setBrowserReloadKey] = useState<number>(0);
  const [urlDraft, setUrlDraft] = useState<string>('https://www.santavenera.lab/');
  const [storico, setStorico] = useState<Partial<Record<Finestra, number>>>({});
  const [browserLoading, setBrowserLoading] = useState<boolean>(false);
  const [showCertInfo, setShowCertInfo] = useState<boolean>(false);
  const [devToolsOpen, setDevToolsOpen] = useState<boolean>(false);
  const [devToolsTab, setDevToolsTab] = useState<'elements' | 'network' | 'storage' | 'console'>('elements');
  const [selectedNetId, setSelectedNetId] = useState<number | null>(null);
  const [browserCookiesOverride, setBrowserCookiesOverride] = useState<BrowserCookie[] | null>(null);
  const netIdRef = useRef<number>(2);
  const [browserNetLog, setBrowserNetLog] = useState<BrowserNetEvent[]>(() => [
    {
      id: 1,
      time: new Date().toLocaleTimeString('it-IT', { hour12: false }),
      method: 'GET',
      host: 'www.santavenera.lab',
      path: '/',
      status: 200,
      type: 'document',
      size: '18.9 KB',
      durationMs: 42,
      resHeaders: {
        Server: 'Apache/2.4.69 (Debian)',
        'X-Powered-By': 'PHP/8.2.18',
        'Content-Type': 'text/html; charset=UTF-8',
        'Set-Cookie': 'PHPSESSID=sv9f4a21c8e0b37d1a9c2e; path=/',
      },
    },
  ]);

  const appendNetEvent = useCallback((ev: Omit<BrowserNetEvent, 'id' | 'time'>) => {
    const id = netIdRef.current++;
    const time = new Date().toLocaleTimeString('it-IT', { hour12: false });
    setBrowserNetLog((prev) => [...prev.slice(-24), { ...ev, id, time }]);
  }, []);

  const flashBrowserLoading = useCallback(() => {
    setBrowserLoading(true);
    window.setTimeout(() => setBrowserLoading(false), 240);
  }, []);

  const activeUserTab =
    activeBrowserTarget.kind === 'user'
      ? userTabs.find((t) => t.id === activeBrowserTarget.tabId) ?? userTabs[0]
      : userTabs.find((t) => t.id === lastUserTabId) ?? userTabs[0];
  const browserTab = activeBrowserTarget.kind === 'card' ? activeBrowserTarget.entryId : null;
  const currentFakeUrl = activeUserTab.history[activeUserTab.histIdx] ?? 'https://www.santavenera.lab/';

  const normalizeBrowserUrl = useCallback((nextUrl: string) => {
    const clean = nextUrl.trim() || 'https://www.santavenera.lab/';
    const looksLikeSearch =
      /\s/.test(clean) || (!clean.includes('.') && !/^about:/i.test(clean) && !/^https?:\/\//i.test(clean));
    return looksLikeSearch
      ? `https://search.kali.local/search?q=${encodeURIComponent(clean)}`
      : /^https?:\/\/|^about:/i.test(clean)
        ? clean
        : `https://${clean}`;
  }, []);

  const logBrowserNavigation = useCallback(
    (full: string) => {
      flashBrowserLoading();
      const parsed = parseRoute(full);
      const meta = getPageMeta(full);
      if (parsed.key !== 'newtab') {
        appendNetEvent({
          method: 'GET',
          host: parsed.host,
          path: parsed.path,
          status: meta.status,
          type: meta.contentType.includes('json') ? 'json' : meta.contentType.includes('pdf') ? 'pdf' : 'document',
          size: meta.size,
          durationMs: 28 + ((full.length * 7) % 65),
          resHeaders: {
            Server: parsed.key === 'phish' ? 'nginx/1.24' : 'Apache/2.4.69 (Debian)',
            ...(parsed.key !== 'phish' && parsed.key !== 'mitre' ? { 'X-Powered-By': 'PHP/8.2.18' } : {}),
            'Content-Type': meta.contentType,
            ...(meta.cookies[0] ? { 'Set-Cookie': `${meta.cookies[0].name}=${meta.cookies[0].value}; path=/` } : {}),
          },
        });
      }
    },
    [flashBrowserLoading, appendNetEvent]
  );

  const openNewBrowserTab = useCallback(
    (initialUrl = 'about:newtab') => {
      const full = normalizeBrowserUrl(initialUrl);
      const newId = nextTabIdRef.current++;
      setUserTabs((prev) => [...prev.slice(-11), { id: newId, history: [full], histIdx: 0, reloadKey: 0 }]);
      setActiveBrowserTarget({ kind: 'user', tabId: newId });
      setLastUserTabId(newId);
      setUrlDraft(full);
      setShowCertInfo(false);
      setBrowserCookiesOverride(null);
      if (parseRoute(full).key !== 'newtab') {
        logBrowserNavigation(full);
      }
    },
    [normalizeBrowserUrl, logBrowserNavigation]
  );

  const selectUserTab = useCallback(
    (tabId: number) => {
      const tab = userTabs.find((t) => t.id === tabId);
      if (!tab) return;
      const u = tab.history[tab.histIdx] ?? 'https://www.santavenera.lab/';
      setActiveBrowserTarget({ kind: 'user', tabId });
      setLastUserTabId(tabId);
      setUrlDraft(u);
      setShowCertInfo(false);
      setBrowserCookiesOverride(null);
    },
    [userTabs]
  );

  const closeUserTab = useCallback(
    (tabId: number) => {
      if (userTabs.length <= 1) {
        setUserTabs((prev) =>
          prev.map((t) =>
            t.id === tabId ? { ...t, history: ['about:newtab'], histIdx: 0, reloadKey: t.reloadKey + 1 } : t
          )
        );
        setActiveBrowserTarget({ kind: 'user', tabId });
        setLastUserTabId(tabId);
        setUrlDraft('about:newtab');
        setShowCertInfo(false);
        setBrowserCookiesOverride(null);
        return;
      }
      const idx = userTabs.findIndex((t) => t.id === tabId);
      const nextTabs = userTabs.filter((t) => t.id !== tabId);
      const fallback = nextTabs[Math.max(0, idx - 1)] ?? nextTabs[0];
      setUserTabs(nextTabs);
      if (activeBrowserTarget.kind === 'user' && activeBrowserTarget.tabId === tabId) {
        setActiveBrowserTarget({ kind: 'user', tabId: fallback.id });
        setLastUserTabId(fallback.id);
        setUrlDraft(fallback.history[fallback.histIdx] ?? 'https://www.santavenera.lab/');
        setShowCertInfo(false);
        setBrowserCookiesOverride(null);
      } else if (lastUserTabId === tabId) {
        setLastUserTabId(fallback.id);
      }
    },
    [userTabs, activeBrowserTarget, lastUserTabId]
  );

  const navigateFakeBrowser = useCallback(
    (nextUrl: string, opts?: { newTab?: boolean }) => {
      if (opts?.newTab) {
        openNewBrowserTab(nextUrl);
        return;
      }
      const full = normalizeBrowserUrl(nextUrl);
      const targetId = activeUserTab.id;
      setUserTabs((prev) =>
        prev.map((t) => {
          if (t.id !== targetId) return t;
          const cur = t.history[t.histIdx];
          if (cur === full) return t;
          const nextHist = [...t.history.slice(0, t.histIdx + 1), full];
          return { ...t, history: nextHist, histIdx: nextHist.length - 1 };
        })
      );
      setActiveBrowserTarget({ kind: 'user', tabId: targetId });
      setLastUserTabId(targetId);
      setUrlDraft(full);
      setShowCertInfo(false);
      setBrowserCookiesOverride(null);
      logBrowserNavigation(full);
    },
    [openNewBrowserTab, normalizeBrowserUrl, activeUserTab.id, logBrowserNavigation]
  );

  const openCardBrowserTab = useCallback((entryId: number, entryUrl?: string) => {
    setActiveBrowserTarget({ kind: 'card', entryId });
    setShowCertInfo(false);
    setBrowserCookiesOverride(null);
    if (entryUrl) setUrlDraft(entryUrl);
  }, []);

  const browserBack = () => {
    if (activeBrowserTarget.kind === 'card') {
      selectUserTab(activeUserTab.id);
      return;
    }
    if (activeUserTab.histIdx <= 0) return;
    const ni = activeUserTab.histIdx - 1;
    const targetUrl = activeUserTab.history[ni];
    setUserTabs((prev) => prev.map((t) => (t.id === activeUserTab.id ? { ...t, histIdx: ni } : t)));
    setUrlDraft(targetUrl);
    setShowCertInfo(false);
    setBrowserCookiesOverride(null);
  };

  const browserForward = () => {
    if (activeBrowserTarget.kind === 'card') return;
    if (activeUserTab.histIdx >= activeUserTab.history.length - 1) return;
    const ni = activeUserTab.histIdx + 1;
    const targetUrl = activeUserTab.history[ni];
    setUserTabs((prev) => prev.map((t) => (t.id === activeUserTab.id ? { ...t, histIdx: ni } : t)));
    setUrlDraft(targetUrl);
    setShowCertInfo(false);
    setBrowserCookiesOverride(null);
  };

  const perFinestra = useMemo(() => {
    const m = new Map<Finestra, TerminalEntry[]>();
    for (const e of screens) {
      const f = finestraDi(e.schermo!);
      if (e.id <= (chiusaFino[f] ?? 0)) continue;
      if (f === 'browser' && tabChiuse.has(e.id)) continue;
      if (!m.has(f)) m.set(f, []);
      m.get(f)!.push(e);
    }
    return m;
  }, [screens, chiusaFino, tabChiuse]);

  // Terminale reale e Browser interattivo sono sempre disponibili nella barra in basso
  const finestreAperte = useMemo(() => {
    const list = [...perFinestra.entries()]
      .filter(([f]) => f !== 'browser')
      .sort((a, b) => a[1][0].id - b[1][0].id)
      .map(([f]) => f);
    return ['terminale' as Win, 'browser' as Win, ...list];
  }, [perFinestra]);

  const lastScreenIdRef = useRef<number>(screens.length ? screens[screens.length - 1].id : 0);
  useEffect(() => {
    if (!screens.length) return;
    const latest = screens[screens.length - 1];
    if (latest.id !== lastScreenIdRef.current) {
      lastScreenIdRef.current = latest.id;
      const f = finestraDi(latest.schermo!);
      if (f === 'browser') openCardBrowserTab(latest.id, latest.schermo?.url);
      setStorico((h) => ({ ...h, [f]: undefined }));
      if (autoScr || f === 'riscatto') setActiveWin(f);
    }
  }, [screens, autoScr, openCardBrowserTab]);

  useEffect(() => {
    if (!finestreAperte.includes(activeWin)) setActiveWin('terminale');
  }, [finestreAperte, activeWin]);

  const chiudiFinestra = (w: Win) => {
    if (w === 'terminale') return;
    const lista = perFinestra.get(w) ?? [];
    const maxId = lista.reduce((m, e) => Math.max(m, e.id), 0);
    setChiusaFino((c) => ({ ...c, [w]: maxId }));
    setActiveWin('terminale');
  };

  // Esc chiude lo schermo intero
  useEffect(() => {
    if (!maximized) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMaximized(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [maximized]);

  const notaSchermo = (e: TerminalEntry | undefined) =>
    noteOn && e?.schermo?.nota ? <div className="scr-nota">{e.schermo.nota}</div> : null;

  const round = entries.length ? entries[entries.length - 1].round : 1;

  // Finestra didattica attiva sopra al terminale reale (Browser interattivo, Mail, SIEM, Rete, Riscatto...)
  let appOverlay: React.ReactNode = null;
  if (activeWin === 'browser') {
    const tabs = (perFinestra.get('browser') ?? []).slice(-5);
    const attiva = browserTab !== null ? tabs.find((t) => t.id === browserTab) ?? null : null;
    const shownUrl = urlDraft;
    const pageMeta: BrowserPageMeta = getPageMeta(attiva ? (attiva.schermo?.url ?? currentFakeUrl) : currentFakeUrl);
    const activeCookies = browserCookiesOverride ?? pageMeta.cookies;
    const insicuro = shownUrl.startsWith('http://') || Boolean(pageMeta.cert.suspicious);
    const canBack = attiva !== null || activeUserTab.histIdx > 0;
    const canForward = attiva === null && activeUserTab.histIdx < activeUserTab.history.length - 1;
    const favBadge = (kind: BrowserPageMeta['favicon']) => {
      const cfg: Record<BrowserPageMeta['favicon'], { bg: string; txt: string }> = {
        clinic: { bg: '#0284c7', txt: '✚' },
        search: { bg: '#2563eb', txt: 'G' },
        wp: { bg: '#2271b1', txt: 'W' },
        api: { bg: '#7c3aed', txt: '{}' },
        mitre: { bg: '#c63628', txt: 'M' },
        pdf: { bg: '#dc2626', txt: 'P' },
        warn: { bg: '#d97706', txt: '!' },
        phish: { bg: '#0284c7', txt: '✚' },
      };
      const c = cfg[kind];
      return (
        <span
          className="br-fav-glyph"
          style={{ background: c.bg, color: '#fff' }}
          aria-hidden="true"
        >
          {c.txt}
        </span>
      );
    };
    const selectedNet = browserNetLog.find((n) => n.id === selectedNetId) ?? browserNetLog[browserNetLog.length - 1] ?? null;
    const openBookmark = (bmUrl: string, ev: React.MouseEvent) => {
      const inNewTab = ev.metaKey || ev.ctrlKey || ev.button === 1;
      navigateFakeBrowser(bmUrl, { newTab: inNewTab });
    };

    appOverlay = (
      <WinFrame
        maximized={maximized}
        onMin={() => setActiveWin('terminale')}
        onMax={() => setMaximized((m) => !m)}
        onClose={() => setActiveWin('terminale')}
        w="browser"
        title={attiva ? `${attiva.schermo!.titolo.replace(/^Browser — /, '')} — Firefox ESR` : `${pageMeta.title} — Firefox ESR`}
        style={{ position: 'absolute', inset: 0, zIndex: 3 }}
        toolbar={
          <>
            <div className="br-tabs" role="tablist" aria-label="Schede browser">
              {userTabs.map((ut) => {
                const utUrl = ut.history[ut.histIdx] ?? 'about:newtab';
                const utMeta = getPageMeta(utUrl);
                const isOn = attiva === null && activeUserTab.id === ut.id;
                const canClose = userTabs.length > 1 || parseRoute(utUrl).key !== 'newtab';
                return (
                  <div
                    key={ut.id}
                    role="tab"
                    aria-selected={isOn}
                    className={`br-tab ${isOn ? 'br-tab-on' : ''}`}
                    title={utMeta.title}
                    onClick={() => selectUserTab(ut.id)}
                    onAuxClick={(ev) => {
                      if (ev.button === 1) {
                        ev.preventDefault();
                        closeUserTab(ut.id);
                      }
                    }}
                  >
                    {favBadge(utMeta.favicon)}
                    <span className="br-tab-title">{utMeta.title}</span>
                    {canClose && (
                      <button
                        type="button"
                        className="br-tab-x"
                        title="Chiudi scheda"
                        aria-label={`Chiudi scheda ${utMeta.title}`}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          closeUserTab(ut.id);
                        }}
                      >
                        <DIcon name="chiudi" size={8} />
                      </button>
                    )}
                  </div>
                );
              })}
              {tabs.map((t) => (
                <div
                  key={`card-${t.id}`}
                  role="tab"
                  aria-selected={t.id === attiva?.id}
                  className={`br-tab ${t.id === attiva?.id ? 'br-tab-on' : ''}`}
                  title={t.schermo!.titolo.replace(/^Browser — /, '')}
                  onClick={() => openCardBrowserTab(t.id, t.schermo?.url)}
                >
                  {favBadge(t.schermo?.app === 'shodan' ? 'warn' : t.schermo?.app === 'breach' ? 'mitre' : 'search')}
                  <span className="br-tab-title">{t.schermo!.titolo.replace(/^Browser — /, '')}</span>
                  <button
                    type="button"
                    className="br-tab-x"
                    title="Chiudi scheda"
                    aria-label="Chiudi scheda"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      setTabChiuse((s2) => new Set(s2).add(t.id));
                      if (browserTab === t.id) selectUserTab(activeUserTab.id);
                    }}
                  >
                    <DIcon name="chiudi" size={8} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="br-newtab"
                title="Nuova scheda (Ricerca OSINT & Google Dorks)"
                aria-label="Apri nuova scheda"
                onClick={() => openNewBrowserTab('about:newtab')}
              >
                +
              </button>
            </div>
            <div className="br-nav" style={{ position: 'relative' }}>
              <button
                type="button"
                className="br-btn"
                onClick={browserBack}
                disabled={!canBack}
                title="Indietro (torna alla pagina o ricerca precedente)"
                aria-label="Indietro"
                style={{
                  background: canBack ? 'rgba(0,0,0,0.06)' : 'none',
                  border: '1px solid rgba(0,0,0,0.12)',
                  borderRadius: 4,
                  cursor: canBack ? 'pointer' : 'default',
                  opacity: canBack ? 1 : 0.35,
                  color: 'inherit',
                  fontWeight: 700,
                  padding: '0 6px',
                }}
              >
                ←
              </button>
              <button
                type="button"
                className="br-btn"
                onClick={browserForward}
                disabled={!canForward}
                title="Avanti"
                aria-label="Avanti"
                style={{
                  background: canForward ? 'rgba(0,0,0,0.06)' : 'none',
                  border: '1px solid rgba(0,0,0,0.12)',
                  borderRadius: 4,
                  cursor: canForward ? 'pointer' : 'default',
                  opacity: canForward ? 1 : 0.35,
                  color: 'inherit',
                  fontWeight: 700,
                  padding: '0 6px',
                }}
              >
                →
              </button>
              <button
                type="button"
                className="br-btn"
                onClick={() => {
                  flashBrowserLoading();
                  if (attiva) {
                    setBrowserReloadKey((k) => k + 1);
                  } else {
                    setUserTabs((prev) =>
                      prev.map((t) => (t.id === activeUserTab.id ? { ...t, reloadKey: t.reloadKey + 1 } : t))
                    );
                  }
                }}
                title="Ricarica pagina"
                aria-label="Ricarica"
                style={{
                  background: 'rgba(0,0,0,0.06)',
                  border: '1px solid rgba(0,0,0,0.12)',
                  borderRadius: 4,
                  cursor: 'pointer',
                  color: 'inherit',
                  fontWeight: 700,
                  padding: '0 6px',
                }}
              >
                ↻
              </button>
              <form
                className={`br-url ${insicuro ? 'br-url-warn' : ''}`}
                onSubmit={(ev) => {
                  ev.preventDefault();
                  navigateFakeBrowser(urlDraft);
                }}
                style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 4 }}
              >
                <button
                  type="button"
                  className={`br-cert-btn ${!pageMeta.cert.secure ? 'is-http' : pageMeta.cert.suspicious ? 'is-warn' : 'is-ok'}`}
                  onClick={() => setShowCertInfo((v) => !v)}
                  title="Ispeziona certificato TLS / sicurezza sito"
                >
                  {!pageMeta.cert.secure ? '⚠ Non sicuro' : pageMeta.cert.suspicious ? '🔒 !' : '🔒'}
                </button>
                <input
                  value={shownUrl}
                  onChange={(ev) => setUrlDraft(ev.target.value)}
                  aria-label="Barra indirizzi browser"
                  placeholder="Inserisci URL o Google Dork..."
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: 0,
                    outline: 'none',
                    color: shownUrl.includes('santavenera-') ? '#b91c1c' : 'inherit',
                    fontFamily: 'inherit',
                    fontSize: 'inherit',
                    minWidth: 0,
                  }}
                />
              </form>
              <button
                type="button"
                className={`br-devtools-btn ${devToolsOpen ? 'is-on' : ''}`}
                onClick={() => setDevToolsOpen((v) => !v)}
                title="Apri/Chiudi DevTools (F12 — Elements, Network, Cookies, Console)"
              >
                &lt;/&gt;
              </button>

              {showCertInfo && (
                <div className="br-cert-popover">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <strong style={{ color: !pageMeta.cert.secure || pageMeta.cert.suspicious ? '#f87171' : '#4ade80', fontSize: '0.72rem' }}>
                      {!pageMeta.cert.secure
                        ? '⚠ Connessione non cifrata (HTTP)'
                        : pageMeta.cert.suspicious
                          ? '⚠ Dominio sospetto (certificato DV esterno)'
                          : '🔒 Connessione sicura verificata'}
                    </strong>
                    <button type="button" onClick={() => setShowCertInfo(false)} style={{ background: 'none', border: 0, color: '#94a3b8', cursor: 'pointer', fontSize: '0.75rem' }}>
                      ✕
                    </button>
                  </div>
                  <div className="br-cert-grid">
                    <span>Soggetto (CN):</span><code>{pageMeta.cert.cn}</code>
                    <span>Emittente:</span><span>{pageMeta.cert.issuer}</span>
                    <span>Validità:</span><span>{pageMeta.cert.validFrom} → {pageMeta.cert.validTo}</span>
                    <span>Protocollo:</span><code>{pageMeta.cert.protocol}</code>
                  </div>
                  <div style={{ marginTop: 7, padding: '5px 7px', borderRadius: 4, background: 'rgba(15,23,42,0.7)', fontSize: '0.64rem', color: '#cbd5e1', lineHeight: 1.4 }}>
                    {pageMeta.cert.note}
                  </div>
                </div>
              )}
            </div>
            <div className="br-bookmarks">
              <button
                type="button"
                title="Apri Clinica (Ctrl+Click per nuova scheda)"
                onClick={(ev) => openBookmark('https://www.santavenera.lab/', ev)}
                onAuxClick={(ev) => { if (ev.button === 1) openNewBrowserTab('https://www.santavenera.lab/'); }}
                style={bmBtnStyle}
              >
                ✚ Clinica
              </button>
              <button
                type="button"
                title="Apri Area Referti (Ctrl+Click per nuova scheda)"
                onClick={(ev) => openBookmark('https://www.santavenera.lab/referti', ev)}
                onAuxClick={(ev) => { if (ev.button === 1) openNewBrowserTab('https://www.santavenera.lab/referti'); }}
                style={bmBtnStyle}
              >
                Referti
              </button>
              <button
                type="button"
                title="Apri WordPress CMS (Ctrl+Click per nuova scheda)"
                onClick={(ev) => openBookmark('https://www.santavenera.lab/wp-login.php', ev)}
                onAuxClick={(ev) => { if (ev.button === 1) openNewBrowserTab('https://www.santavenera.lab/wp-login.php'); }}
                style={bmBtnStyle}
              >
                WordPress
              </button>
              <button
                type="button"
                title="Apri SSO Area Staff (Ctrl+Click per nuova scheda)"
                onClick={(ev) => openBookmark('https://www.santavenera.lab/admin', ev)}
                onAuxClick={(ev) => { if (ev.button === 1) openNewBrowserTab('https://www.santavenera.lab/admin'); }}
                style={bmBtnStyle}
              >
                Area Staff
              </button>
              <button
                type="button"
                title="Apri API JSON (Ctrl+Click per nuova scheda)"
                onClick={(ev) => openBookmark('https://www.santavenera.lab/api/v1/status', ev)}
                onAuxClick={(ev) => { if (ev.button === 1) openNewBrowserTab('https://www.santavenera.lab/api/v1/status'); }}
                style={bmBtnStyle}
              >
                API JSON
              </button>
              <button
                type="button"
                title="Apri Nuova scheda OSINT / Dorks"
                onClick={(ev) => openBookmark('about:newtab', ev)}
                onAuxClick={(ev) => { if (ev.button === 1) openNewBrowserTab('about:newtab'); }}
                style={bmBtnStyle}
              >
                🔍 Dorks
              </button>
              <button
                type="button"
                title="Apri MITRE ATT&CK (Ctrl+Click per nuova scheda)"
                onClick={(ev) => openBookmark('https://attack.mitre.org/', ev)}
                onAuxClick={(ev) => { if (ev.button === 1) openNewBrowserTab('https://attack.mitre.org/'); }}
                style={bmBtnStyle}
              >
                MITRE
              </button>
            </div>
            {browserLoading && <div className="br-progress-bar" aria-hidden="true" />}
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
          <div style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
            {attiva?.schermo && (
              <React.Fragment key={`card-${attiva.id}-${browserReloadKey}`}>
                <div className="scr-window scr-window-flat">
                  <Corpo s={attiva.schermo} note={noteOn} onNavigate={navigateFakeBrowser} />
                </div>
                {notaSchermo(attiva)}
              </React.Fragment>
            )}
            {userTabs.map((ut) => {
              const utUrl = ut.history[ut.histIdx] ?? 'https://www.santavenera.lab/';
              const isVisible = !attiva?.schermo && activeUserTab.id === ut.id;
              return (
                <div key={`tab-wrap-${ut.id}`} style={{ display: isVisible ? 'block' : 'none', height: '100%' }}>
                  <FakeClinicBrowser
                    key={`tab-${ut.id}-${ut.reloadKey}`}
                    url={utUrl}
                    onNavigate={navigateFakeBrowser}
                    noteOn={noteOn}
                    onNetEvent={appendNetEvent}
                    onCookiesChange={isVisible ? setBrowserCookiesOverride : undefined}
                  />
                </div>
              );
            })}
          </div>

          {devToolsOpen && (
            <div className="br-devtools">
              <div className="br-devtools-bar">
                <div style={{ display: 'flex', gap: 2 }}>
                  {([
                    ['elements', 'Elements'],
                    ['network', `Network (${browserNetLog.length})`],
                    ['storage', `Cookies (${activeCookies.length})`],
                    ['console', `Console (${pageMeta.consoleLogs.length})`],
                  ] as const).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      className={`br-dt-tab ${devToolsTab === k ? 'is-on' : ''}`}
                      onClick={() => setDevToolsTab(k)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setDevToolsOpen(false)}
                  style={{ background: 'none', border: 0, color: '#94a3b8', cursor: 'pointer', fontSize: '0.68rem', padding: '0 4px' }}
                  title="Chiudi DevTools"
                >
                  ✕
                </button>
              </div>

              <div className="br-devtools-body">
                {devToolsTab === 'elements' && (
                  <pre className="br-dt-code">{pageMeta.htmlSource}</pre>
                )}

                {devToolsTab === 'network' && (
                  <div className="br-dt-net">
                    <div className="br-dt-net-list">
                      {browserNetLog.slice().reverse().map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          className={`br-dt-net-row ${selectedNet?.id === ev.id ? 'is-on' : ''}`}
                          onClick={() => setSelectedNetId(ev.id)}
                        >
                          <span className={`br-dt-status ${ev.status >= 400 || ev.status === 0 ? 'is-err' : ev.status >= 300 ? 'is-warn' : 'is-ok'}`}>
                            {ev.status || 'ERR'}
                          </span>
                          <span style={{ color: '#94a3b8', width: 32 }}>{ev.method}</span>
                          <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#e2e8f0' }}>
                            {ev.path}
                          </span>
                          <span style={{ color: '#64748b' }}>{ev.size}</span>
                          <span style={{ color: '#64748b', width: 34, textAlign: 'right' }}>{ev.durationMs}ms</span>
                        </button>
                      ))}
                    </div>
                    {selectedNet && (
                      <div className="br-dt-headers">
                        <div style={{ fontWeight: 700, color: '#7dd3fc', marginBottom: 4 }}>
                          Response Headers · {selectedNet.method} {selectedNet.host}{selectedNet.path}
                        </div>
                        {Object.entries(selectedNet.resHeaders).map(([k, v]) => (
                          <div key={k} style={{ lineHeight: 1.4 }}>
                            <span style={{ color: '#94a3b8' }}>{k}:</span> <span style={{ color: '#e2e8f0' }}>{v}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {devToolsTab === 'storage' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {activeCookies.length === 0 ? (
                      <div style={{ color: '#64748b' }}>Nessun cookie impostato su questa origine.</div>
                    ) : (
                      activeCookies.map((c) => (
                        <div key={c.name} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '4px 6px', background: 'rgba(15,23,42,0.65)', borderRadius: 3 }}>
                          <strong style={{ color: '#7dd3fc' }}>{c.name}</strong>
                          <code style={{ color: '#e2e8f0', wordBreak: 'break-all' }}>{c.value}</code>
                          <span style={{ color: c.httpOnly ? '#4ade80' : '#f87171', marginLeft: 'auto' }}>
                            HttpOnly: {String(c.httpOnly)} · Secure: {String(c.secure)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {devToolsTab === 'console' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {pageMeta.consoleLogs.map((l, i) => (
                      <div
                        key={i}
                        style={{
                          padding: '3px 6px',
                          borderRadius: 3,
                          background: l.level === 'error' ? 'rgba(239,68,68,0.16)' : l.level === 'warn' ? 'rgba(245,158,11,0.14)' : 'transparent',
                          color: l.level === 'error' ? '#fca5a5' : l.level === 'warn' ? '#fcd34d' : '#cbd5e1',
                        }}
                      >
                        {l.level === 'error' ? '✖ ' : l.level === 'warn' ? '▲ ' : '› '}
                        {l.text}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </WinFrame>
    );
  } else if (activeWin !== 'terminale') {
    const lista = perFinestra.get(activeWin) ?? [];
    const idx = Math.min(storico[activeWin] ?? lista.length - 1, lista.length - 1);
    const e = lista[Math.max(0, idx)];
    if (activeWin === 'riscatto' && e?.schermo) {
      appOverlay = (
        <div className="dk-takeover" style={{ zIndex: 4 }}>
          <Corpo s={e.schermo} note={noteOn} />
          {notaSchermo(e)}
          <button type="button" className="dk-takeover-x" onClick={() => chiudiFinestra('riscatto')}>
            Chiudi avviso
          </button>
        </div>
      );
    } else if (e?.schermo) {
      appOverlay = (
        <WinFrame
          maximized={maximized}
          onMin={() => setActiveWin('terminale')}
          onMax={() => setMaximized((m) => !m)}
          onClose={chiudiFinestra}
          w={activeWin}
          title={e.schermo.titolo}
          style={{ position: 'absolute', inset: 0, zIndex: 3 }}
          toolbar={
            lista.length > 1 ? (
              <div className="dk-menubar">
                <button type="button" disabled={idx <= 0} onClick={() => setStorico((h) => ({ ...h, [activeWin]: Math.max(0, idx - 1) }))}>
                  ‹ Precedente
                </button>
                <span className="dk-menubar-mid">
                  {idx + 1} di {lista.length}
                </span>
                <button
                  type="button"
                  disabled={idx >= lista.length - 1}
                  onClick={() => setStorico((h) => ({ ...h, [activeWin]: Math.min(lista.length - 1, idx + 1) }))}
                >
                  Successiva ›
                </button>
              </div>
            ) : undefined
          }
        >
          <div className="scr-window scr-window-flat">
            <Corpo
              s={e.schermo}
              note={noteOn}
              onNavigate={(u) => {
                setActiveWin('browser');
                navigateFakeBrowser(u);
              }}
            />
          </div>
          {notaSchermo(e)}
        </WinFrame>
      );
    }
  }

  return (
    <>
      {maximized && <div className="dk-backdrop" onClick={() => setMaximized(false)} />}
      <aside
        className={`kali-terminal dk ${isRed ? 'kali-border-red dk-red' : 'kali-border-blue dk-blue'} ${maximized ? 'dk-max' : ''}`}
        aria-label={isRed ? 'Terminale Kali Red Team Reale' : 'Terminale SOC Blue Team Reale'}
      >
        {/* Barra superiore del desktop */}
        <div className="dk-panel">
          <span className="dk-menu" title="BREACH Cyber Range Reale">
            <DIcon name="menu" size={13} />
          </span>
          <span className={`dk-role ${liveSide === 'Red' ? 'dk-role-red' : 'dk-role-blue'}`}>
            {liveSide === 'Red' ? 'RED KALI' : 'BLUE SOC'}
          </span>
          <span className="dk-spacer" />
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.6rem',
              color: '#8b949e',
              marginRight: 3,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              maxWidth: 120,
            }}
            title={liveStatus}
          >
            {liveStatus}
          </span>
          {onToggleWide && !maximized && (
            <button
              type="button"
              className={`dk-pill ${isWide ? 'on' : ''}`}
              onClick={onToggleWide}
              title={isWide ? 'Ripristina larghezza normale' : 'Allarga il terminale per leggere meglio le righe'}
            >
              {isWide ? '↔ NORM' : '↔ LARGO'}
            </button>
          )}
          <button
            type="button"
            className={`dk-pill ${showChallenges ? 'on' : ''}`}
            onClick={() => setShowChallenges((v) => !v)}
            title="Sfide reali closed-loop sul cyber range (danno bonus veri nella partita!)"
            style={{
              borderColor: sideChallengesDone > 0 ? '#2ea043' : showChallenges ? '#e3b341' : undefined,
              color: sideChallengesDone > 0 ? '#3fb950' : '#e3b341',
            }}
          >
            SFIDE {sideChallengesDone}/{sideChallengesTotal}
          </button>
          {onOpenQwenChat && (
            <button
              type="button"
              className="dk-pill"
              onClick={() => onOpenQwenChat()}
              title="Apri la chat libera con Qwen (tutor AI locale)"
              style={{ borderColor: '#7c3aed', color: '#c4b5fd' }}
            >
              CHAT QWEN
            </button>
          )}
          <button
            type="button"
            className={`dk-pill ${noteOn ? 'on' : ''}`}
            onClick={toggleNote}
            title={noteOn ? 'Nascondi le spiegazioni nelle app' : 'Mostra le spiegazioni nelle app'}
            aria-pressed={noteOn}
          >
            NOTE
          </button>
          <button
            type="button"
            className={`dk-pill ${autoScr ? 'on' : ''}`}
            onClick={toggleAuto}
            title="Porta in primo piano mail/browser/SIEM quando una carta li apre"
            aria-pressed={autoScr}
          >
            AUTO
          </button>
          <span className="dk-clock" title={`Round ${round}`}>
            R{round}
          </span>
          <button
            type="button"
            className="dk-maxbtn"
            onClick={() => setMaximized((m) => !m)}
            title={maximized ? 'Riduci (Esc)' : 'Schermo intero'}
          >
            <DIcon name="max" size={12} />
          </button>
        </div>

        {/* Area di lavoro: il terminale reale resta SEMPRE montato sotto con visibility, le app didattiche si aprono sopra */}
        <div className="dk-area" style={{ position: 'relative' }}>
          <WinFrame
            maximized={maximized}
            onMin={() => setActiveWin('terminale')}
            onMax={() => setMaximized((m) => !m)}
            onClose={chiudiFinestra}
            w="terminale"
            title={
              liveSide === 'Red'
                ? 'RED LIVE — root@kali (reale · scrivi qui o gioca una carta)'
                : 'BLUE LIVE — soc@bersaglio (reale · scrivi qui o gioca una carta)'
            }
            style={{
              position: 'absolute',
              inset: 0,
              visibility: isTabActive && activeWin === 'terminale' ? 'visible' : 'hidden',
              pointerEvents: isTabActive && activeWin === 'terminale' ? 'auto' : 'none',
              zIndex: isTabActive && activeWin === 'terminale' ? 2 : 1,
            }}
            toolbar={
              <div className="dk-menubar">
                {playMode !== 'online' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setLiveSide('Red')}
                      style={{
                        borderColor: liveSide === 'Red' ? '#f85149' : undefined,
                        color: liveSide === 'Red' ? '#ff7b72' : undefined,
                        fontWeight: liveSide === 'Red' ? 700 : 400,
                      }}
                    >
                      RED (Kali)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLiveSide('Blue')}
                      style={{
                        borderColor: liveSide === 'Blue' ? '#58a6ff' : undefined,
                        color: liveSide === 'Blue' ? '#79c0ff' : undefined,
                        fontWeight: liveSide === 'Blue' ? 700 : 400,
                      }}
                    >
                      BLUE (SOC)
                    </button>
                  </>
                ) : (
                  <span style={{ color: isRed ? '#ff7b72' : '#79c0ff', fontWeight: 700 }}>
                    {isRed ? 'RED (Kali)' : 'BLUE (SOC)'}
                  </span>
                )}
                <span className="dk-menubar-right">
                  <button
                    type="button"
                    onClick={() => triggerClear(playMode === 'online' ? viewerSide : liveSide)}
                    title="Pulisci lo schermo del terminale reale"
                  >
                    clear
                  </button>
                  <button
                    type="button"
                    onClick={() => window.open(liveSide === 'Red' ? redIframeUrl : blueIframeUrl, '_blank', 'noopener')}
                    title="Apri in una nuova scheda a tutto schermo"
                  >
                    Nuova scheda
                  </button>
                </span>
              </div>
            }
          >
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, background: '#0b0e13', overflow: 'hidden' }}>
              <div style={{ flex: 1, position: 'relative', minHeight: 0, background: '#0b0e13', overflow: 'hidden' }}>
                {(playMode !== 'online' || isRed) && (
                  <iframe
                    title="BREACH Red Team Kali Live"
                    src={redIframeUrl}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      border: 0,
                      background: '#0b0e13',
                      visibility: isTabActive && activeWin === 'terminale' && liveSide === 'Red' ? 'visible' : 'hidden',
                      pointerEvents: isTabActive && activeWin === 'terminale' && liveSide === 'Red' ? 'auto' : 'none',
                      zIndex: liveSide === 'Red' ? 2 : 1,
                    }}
                  />
                )}
                {(playMode !== 'online' || !isRed) && (
                  <iframe
                    title="BREACH Blue Team SOC Live"
                    src={blueIframeUrl}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      border: 0,
                      background: '#07101c',
                      visibility: isTabActive && activeWin === 'terminale' && liveSide === 'Blue' ? 'visible' : 'hidden',
                      pointerEvents: isTabActive && activeWin === 'terminale' && liveSide === 'Blue' ? 'auto' : 'none',
                      zIndex: liveSide === 'Blue' ? 2 : 1,
                    }}
                  />
                )}
              </div>

              {/* Pannello Sfide Closed-Loop (lab reale -> bonus in partita) */}
              {showChallenges && (
                <div
                  style={{
                    flexShrink: 0,
                    maxHeight: 280,
                    overflowY: 'auto',
                    padding: '8px 10px',
                    background: '#11161f',
                    borderTop: '2px solid #d29922',
                    color: '#e6edf3',
                    fontSize: '0.68rem',
                    lineHeight: 1.4,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <strong style={{ color: '#e3b341', letterSpacing: '0.03em' }}>
                      SFIDE LAB REALE ({sideChallengesDone}/{sideChallengesTotal} · CLOSED-LOOP)
                    </strong>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {onOpenQwenChat && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenQwenChat(
                              isRed
                                ? 'Spiegami come affrontare le 4 sfide Red del laboratorio BREACH passo dopo passo.'
                                : 'Spiegami come completare le 3 sfide Blue SOC (Threat Hunting con getent/tshark, blocco iptables DROP e Audit HTTP).'
                            )
                          }
                          style={{
                            background: 'rgba(124,58,237,0.18)',
                            border: '1px solid #7c3aed',
                            borderRadius: 3,
                            color: '#c4b5fd',
                            fontSize: '0.58rem',
                            padding: '1px 6px',
                            cursor: 'pointer',
                          }}
                        >
                          Chiedi a Qwen
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowChallenges(false)}
                        style={{
                          background: 'none',
                          border: '1px solid #444c56',
                          borderRadius: 3,
                          color: '#9aa4af',
                          fontSize: '0.6rem',
                          padding: '1px 6px',
                          cursor: 'pointer',
                        }}
                      >
                        Chiudi
                      </button>
                    </div>
                  </div>

                  {!isRed ? (
                    <>
                      <div style={{ padding: '6px 8px', background: '#0c1320', border: '1px solid #2f6ea5', borderRadius: 4 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <strong style={{ color: '#79c0ff' }}>1. Threat Hunting SOC — Trova IP sorgente</strong>
                          {hasSocHuntDone && <span style={{ color: '#3fb950', fontWeight: 700 }}>COMPLETATA ✓</span>}
                        </div>
                        <div style={{ color: '#9aa4af', marginTop: 2 }}>
                          Usa <code>getent hosts kali hexstrike</code> oppure <code>tshark -i any -f &quot;tcp port 80&quot;</code> nel terminale Blue per individuare l&apos;indirizzo IP reale di <code>kali</code> o <code>hexstrike</code>. Premio: <strong>+1 Budget</strong> e area <strong>WEB</strong> ispezionata.
                        </div>
                        {!hasSocHuntDone && (
                          <form
                            onSubmit={(ev) => {
                              ev.preventDefault();
                              void verifyLabChallenge('BLUE_SOC_THREAT_HUNT');
                            }}
                            style={{ display: 'flex', gap: 5, marginTop: 5 }}
                          >
                            <input
                              className="pp-input"
                              value={socHuntAnswer}
                              onChange={(ev) => setSocHuntAnswer(ev.target.value)}
                              placeholder="Es. 172.x.0.x"
                              style={{ flex: 1, fontSize: '0.68rem', padding: '3px 6px' }}
                            />
                            <button
                              type="submit"
                              className="btn-pixel btn-blue"
                              disabled={challengeBusy !== null || !socHuntAnswer.trim()}
                              style={{ padding: '2px 8px', fontSize: '0.62rem' }}
                            >
                              {challengeBusy === 'BLUE_SOC_THREAT_HUNT' ? '...' : 'VERIFICA IP'}
                            </button>
                          </form>
                        )}
                      </div>

                      <div style={{ padding: '6px 8px', background: '#0c1320', border: '1px solid #2f6ea5', borderRadius: 4 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <strong style={{ color: '#79c0ff' }}>2. Contenimento Firewall reale (`iptables`)</strong>
                          {hasFwDone ? (
                            <span style={{ color: '#3fb950', fontWeight: 700 }}>COMPLETATA ✓</span>
                          ) : (
                            <button
                              type="button"
                              className="btn-pixel btn-blue"
                              disabled={challengeBusy !== null}
                              onClick={() => void verifyLabChallenge('BLUE_FIREWALL_ACTIVE')}
                              style={{ padding: '2px 8px', fontSize: '0.62rem' }}
                            >
                              {challengeBusy === 'BLUE_FIREWALL_ACTIVE' ? 'VERIFICO...' : 'VERIFICA FIREWALL'}
                            </button>
                          )}
                        </div>
                        <div style={{ color: '#9aa4af', marginTop: 3 }}>
                          Esegui <code>iptables -I INPUT 1 -s &lt;IP&gt; -j DROP</code> (usando l&apos;IP trovato con <code>getent hosts kali</code>) nel terminale Blue per bloccare davvero Kali/HexStrike. Premio: <strong>+1 Budget</strong>, rivela <strong>RETE</strong> e <strong>+1 Difesa permanente</strong> su RETE e WEB.
                        </div>
                      </div>

                      <div style={{ padding: '6px 8px', background: '#0c1320', border: '1px solid #2f6ea5', borderRadius: 4 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <strong style={{ color: '#79c0ff' }}>3. Audit &amp; Hardening HTTP (Porta 80)</strong>
                          {hasHttpAuditDone && <span style={{ color: '#3fb950', fontWeight: 700 }}>COMPLETATA ✓</span>}
                        </div>
                        <div style={{ color: '#9aa4af', marginTop: 2 }}>
                          Ispeziona <code>curl -sI http://127.0.0.1/login.php</code> e identifica il cookie di sessione non protetto (es. <code>PHPSESSID</code>) o il banner <code>Server</code> esposto (oppure configura una regola <code>iptables</code> su <code>--dport 80</code>). Premio: <strong>+1 Budget</strong>, rivela <strong>IOT</strong> e <strong>+1 Difesa</strong> su WEB e ACCESSI.
                        </div>
                        {!hasHttpAuditDone && (
                          <form
                            onSubmit={(ev) => {
                              ev.preventDefault();
                              void verifyLabChallenge('BLUE_HTTP_AUDIT');
                            }}
                            style={{ display: 'flex', gap: 5, marginTop: 5 }}
                          >
                            <input
                              className="pp-input"
                              value={httpAuditAnswer}
                              onChange={(ev) => setHttpAuditAnswer(ev.target.value)}
                              placeholder="Cookie o header esposto (es. PHPSESSID)"
                              style={{ flex: 1, fontSize: '0.68rem', padding: '3px 6px' }}
                            />
                            <button
                              type="submit"
                              className="btn-pixel btn-blue"
                              disabled={challengeBusy !== null}
                              style={{ padding: '2px 8px', fontSize: '0.62rem' }}
                            >
                              {challengeBusy === 'BLUE_HTTP_AUDIT' ? '...' : 'VERIFICA AUDIT'}
                            </button>
                          </form>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <div style={{ padding: '6px 8px', background: '#1a1114', border: '1px solid #b93832', borderRadius: 4 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong style={{ color: '#ff7b72' }}>1. Ricognizione reale su `bersaglio`</strong>
                          {hasReconDone && <span style={{ color: '#3fb950', fontWeight: 700 }}>COMPLETATA ✓</span>}
                        </div>
                        <div style={{ color: '#9aa4af', marginTop: 2 }}>
                          Trova la versione esatta di Apache con <code>nmap -sV -p 80 bersaglio</code> o <code>curl -sI http://bersaglio</code>. Premio: <strong>+1 Risorsa</strong> e falla <strong>WEB</strong> rivelata.
                        </div>
                        {!hasReconDone && (
                          <form
                            onSubmit={(ev) => {
                              ev.preventDefault();
                              void verifyLabChallenge('RED_RECON_VERIFIED');
                            }}
                            style={{ display: 'flex', gap: 5, marginTop: 5 }}
                          >
                            <input
                              className="pp-input"
                              value={reconAnswer}
                              onChange={(ev) => setReconAnswer(ev.target.value)}
                              placeholder="Es. Apache 2.4.xx"
                              style={{ flex: 1, fontSize: '0.68rem', padding: '3px 6px' }}
                            />
                            <button
                              type="submit"
                              className="btn-pixel btn-red"
                              disabled={challengeBusy !== null || !reconAnswer.trim()}
                              style={{ padding: '2px 8px', fontSize: '0.62rem' }}
                            >
                              {challengeBusy === 'RED_RECON_VERIFIED' ? '...' : 'VERIFICA'}
                            </button>
                          </form>
                        )}
                      </div>

                      <div style={{ padding: '6px 8px', background: '#1a1114', border: '1px solid #b93832', borderRadius: 4 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <strong style={{ color: '#ff7b72' }}>2. SQL Injection reale su DVWA (`bersaglio`)</strong>
                          {hasSqliDone ? (
                            <span style={{ color: '#3fb950', fontWeight: 700 }}>COMPLETATA ✓</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setShowSqliHint((v) => !v)}
                              style={{
                                background: 'none',
                                border: '1px solid #444c56',
                                borderRadius: 3,
                                color: '#e3b341',
                                fontSize: '0.58rem',
                                padding: '1px 5px',
                                cursor: 'pointer',
                              }}
                            >
                              {showSqliHint ? 'Nascondi guida' : 'Guida SQLi'}
                            </button>
                          )}
                        </div>
                        <div style={{ color: '#9aa4af', marginTop: 2 }}>
                          Estrai un utente (diverso da <code>admin</code>) dalla tabella <code>users</code> di DVWA (<code>/vulnerabilities/sqli/</code>, <code>security=low</code>). Premio: <strong>+2 Risorse</strong> e <strong>+1 Forza permanente</strong> sugli attacchi WEB.
                        </div>
                        {showSqliHint && !hasSqliDone && (
                          <pre
                            style={{
                              margin: '4px 0 0',
                              padding: '4px 6px',
                              background: '#090d12',
                              border: '1px solid #30363d',
                              borderRadius: 3,
                              fontFamily: 'var(--font-mono)',
                              fontSize: '0.58rem',
                              color: '#b1bac4',
                              whiteSpace: 'pre-wrap',
                            }}
                          >
                            {`# 1) Login DVWA (admin/password) nel terminale Kali:\nTOK=$(curl -s -c /tmp/c http://bersaglio/login.php | grep -oE "user_token' value='[^']+" | cut -d"'" -f3)\ncurl -s -b /tmp/c -c /tmp/c -d "username=admin&password=password&Login=Login&user_token=$TOK" http://bersaglio/login.php >/dev/null\n# 2) SQLi didattica (security=low):\ncurl -s -b /tmp/c -b "security=low" "http://bersaglio/vulnerabilities/sqli/?id=1%27+OR+%271%27%3D%271&Submit=Submit" | grep -oE "First name:[^<]+<br />Surname:[^<]+"`}
                          </pre>
                        )}
                        {!hasSqliDone && (
                          <form
                            onSubmit={(ev) => {
                              ev.preventDefault();
                              void verifyLabChallenge('RED_DVWA_SQLI');
                            }}
                            style={{ display: 'flex', gap: 5, marginTop: 5 }}
                          >
                            <input
                              className="pp-input"
                              value={sqliAnswer}
                              onChange={(ev) => setSqliAnswer(ev.target.value)}
                              placeholder="Nome/cognome estratto da DVWA (es. Gordon Brown)"
                              style={{ flex: 1, fontSize: '0.68rem', padding: '3px 6px' }}
                            />
                            <button
                              type="submit"
                              className="btn-pixel btn-red"
                              disabled={challengeBusy !== null || !sqliAnswer.trim()}
                              style={{ padding: '2px 8px', fontSize: '0.62rem' }}
                            >
                              {challengeBusy === 'RED_DVWA_SQLI' ? '...' : 'VERIFICA SQLi'}
                            </button>
                          </form>
                        )}
                      </div>

                      <div style={{ padding: '6px 8px', background: '#1a1114', border: '1px solid #b93832', borderRadius: 4 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <strong style={{ color: '#ff7b72' }}>3. Command Injection su DVWA (CWE-78)</strong>
                          {hasCmdiDone ? (
                            <span style={{ color: '#3fb950', fontWeight: 700 }}>COMPLETATA ✓</span>
                          ) : (
                            onOpenQwenChat && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenQwenChat('Come funziona il modulo Command Injection di DVWA e come verifico l’utente di sistema del container bersaglio?')
                                }
                                style={{
                                  background: 'none',
                                  border: '1px solid #7c3aed',
                                  borderRadius: 3,
                                  color: '#c4b5fd',
                                  fontSize: '0.58rem',
                                  padding: '1px 5px',
                                  cursor: 'pointer',
                                }}
                              >
                                Aiuto Qwen
                              </button>
                            )
                          )}
                        </div>
                        <div style={{ color: '#9aa4af', marginTop: 2 }}>
                          Nel modulo DVWA <code>/vulnerabilities/exec/</code> (<code>security=low</code>), scopri l&apos;utente del processo web o l&apos;hostname del container <code>bersaglio</code>. Premio: <strong>+2 Risorse</strong>, rivela <strong>IOT</strong> e <strong>+1 Forza</strong> sugli attacchi PC.
                        </div>
                        {!hasCmdiDone && (
                          <form
                            onSubmit={(ev) => {
                              ev.preventDefault();
                              void verifyLabChallenge('RED_DVWA_CMDI');
                            }}
                            style={{ display: 'flex', gap: 5, marginTop: 5 }}
                          >
                            <input
                              className="pp-input"
                              value={cmdiAnswer}
                              onChange={(ev) => setCmdiAnswer(ev.target.value)}
                              placeholder="Utente web o hostname del target"
                              style={{ flex: 1, fontSize: '0.68rem', padding: '3px 6px' }}
                            />
                            <button
                              type="submit"
                              className="btn-pixel btn-red"
                              disabled={challengeBusy !== null || !cmdiAnswer.trim()}
                              style={{ padding: '2px 8px', fontSize: '0.62rem' }}
                            >
                              {challengeBusy === 'RED_DVWA_CMDI' ? '...' : 'VERIFICA'}
                            </button>
                          </form>
                        )}
                      </div>

                      <div style={{ padding: '6px 8px', background: '#1a1114', border: '1px solid #b93832', borderRadius: 4 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <strong style={{ color: '#ff7b72' }}>4. File Inclusion / LFI su DVWA (CWE-22)</strong>
                          {hasLfiDone ? (
                            <span style={{ color: '#3fb950', fontWeight: 700 }}>COMPLETATA ✓</span>
                          ) : (
                            onOpenQwenChat && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenQwenChat('Spiegami il modulo File Inclusion (LFI) di DVWA e quali account di servizio si trovano sul sistema Linux.')
                                }
                                style={{
                                  background: 'none',
                                  border: '1px solid #7c3aed',
                                  borderRadius: 3,
                                  color: '#c4b5fd',
                                  fontSize: '0.58rem',
                                  padding: '1px 5px',
                                  cursor: 'pointer',
                                }}
                              >
                                Aiuto Qwen
                              </button>
                            )
                          )}
                        </div>
                        <div style={{ color: '#9aa4af', marginTop: 2 }}>
                          Nel modulo DVWA <code>/vulnerabilities/fi/</code> (<code>security=low</code>), individua un account di servizio Debian (diverso da <code>root</code>) presente nel file utenti di sistema. Premio: <strong>+1 Risorsa</strong>, rivela <strong>RETE</strong> e <strong>+1 Forza</strong> sugli attacchi DATI.
                        </div>
                        {!hasLfiDone && (
                          <form
                            onSubmit={(ev) => {
                              ev.preventDefault();
                              void verifyLabChallenge('RED_DVWA_LFI');
                            }}
                            style={{ display: 'flex', gap: 5, marginTop: 5 }}
                          >
                            <input
                              className="pp-input"
                              value={lfiAnswer}
                              onChange={(ev) => setLfiAnswer(ev.target.value)}
                              placeholder="Account di servizio (diverso da root)"
                              style={{ flex: 1, fontSize: '0.68rem', padding: '3px 6px' }}
                            />
                            <button
                              type="submit"
                              className="btn-pixel btn-red"
                              disabled={challengeBusy !== null || !lfiAnswer.trim()}
                              style={{ padding: '2px 8px', fontSize: '0.62rem' }}
                            >
                              {challengeBusy === 'RED_DVWA_LFI' ? '...' : 'VERIFICA LFI'}
                            </button>
                          </form>
                        )}
                      </div>
                    </>
                  )}

                  {challengeFeedback && (
                    <div
                      style={{
                        padding: '5px 7px',
                        borderRadius: 4,
                        background: challengeFeedback.ok ? 'rgba(46, 160, 67, 0.16)' : 'rgba(218, 54, 51, 0.16)',
                        border: `1px solid ${challengeFeedback.ok ? '#2ea043' : '#da3633'}`,
                        color: challengeFeedback.ok ? '#3fb950' : '#ff7b72',
                      }}
                    >
                      {challengeFeedback.msg}
                    </div>
                  )}
                </div>
              )}

              {/* Banner attacco reale HexStrike AI quando giochi Blue vs AI */}
              {hexAttack && playMode === 'vs_ai' && viewerSide === 'Blue' && (
                <div
                  style={{
                    flexShrink: 0,
                    padding: '6px 10px',
                    background: hexAttack.status === 'blocked' ? '#0e1f15' : '#1d1014',
                    borderTop: `2px solid ${hexAttack.status === 'blocked' ? '#2ea043' : '#da3633'}`,
                    color: '#e6edf3',
                    fontSize: '0.68rem',
                    lineHeight: 1.35,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <strong style={{ color: hexAttack.status === 'blocked' ? '#3fb950' : '#ff7b72' }}>
                      {hexAttack.status === 'running'
                        ? 'SENSORE IDS · Rilevata attività offensiva sul bersaglio...'
                        : hexAttack.status === 'blocked'
                          ? 'FIREWALL BLU · Traffico ostile bloccato da iptables'
                          : 'ALERT IDS/SOC · Rilevato traffico sospetto sul bersaglio'}
                    </strong>
                    {hexAttack.elapsedSec !== undefined && (
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.62rem', color: '#8b949e' }}>
                        {hexAttack.elapsedSec}s
                      </span>
                    )}
                  </div>
                  <div style={{ color: '#c9d1d9', marginTop: 2 }}>
                    {hexAttack.status === 'blocked'
                      ? 'Le regole iptables del Blue Team hanno respinto la sonda dell\'attaccante.'
                      : 'Verifica le connessioni e il traffico dal terminale SOC con ss -tn, tshark -i any -f "tcp port 80", tcpdump oppure iptables -I INPUT 1 -s <IP> -j DROP.'}
                  </div>
                </div>
              )}

              {/* Box didattico che spiega l'output reale del terminale (solo per il lato del giocatore attivo) */}
              {noteOn && (() => {
                const visibleTriggered = lastTriggered && lastTriggered.side === viewerSide ? lastTriggered : null;
                const info = visibleTriggered ? guidaOutputReale(visibleTriggered.cardId, visibleTriggered.side) : null;
                const mitreLabel = visibleTriggered
                  ? (MITRE_RED[visibleTriggered.cardId]?.tecniche ?? []).map((t) => `${t.id} ${t.nome}`).join(' · ') ||
                    (MITRE_BLUE[visibleTriggered.cardId]?.mitigazioni ?? []).map((m) => `${m.id} ${m.nome}`).join(' · ')
                  : '';
                const isRedBox = (visibleTriggered?.side ?? viewerSide) === 'Red';
                return (
                  <div
                    className="dk-guide-box"
                    style={isRedBox ? undefined : { borderLeftColor: '#2f6ea5' }}
                  >
                    {info && visibleTriggered ? (
                      <>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                          <strong style={{ color: isRedBox ? '#ff7b72' : '#79c0ff', fontSize: '0.68rem', letterSpacing: '0.03em' }}>
                            {isRedBox ? `COME LEGGERE L'OUTPUT · ${visibleTriggered.cardId}` : `COSA FA QUESTA DIFESA · ${visibleTriggered.cardId}`}
                          </strong>
                          <code style={{ fontFamily: 'var(--font-mono)', fontSize: '0.64rem', color: '#9aa4af' }}>
                            $ {info.cmd}
                          </code>
                        </div>
                        <div>{info.comeLeggere}</div>
                        {mitreLabel && (
                          <div style={{ marginTop: 3, fontSize: '0.64rem', color: '#8b949e', fontFamily: 'var(--font-mono)' }}>
                            MITRE ATT&amp;CK: {mitreLabel}
                          </div>
                        )}
                      </>
                    ) : (
                      <div>
                        <strong style={{ color: isRedBox ? '#ff7b72' : '#79c0ff', fontSize: '0.68rem' }}>
                          GUIDA OUTPUT TERMINALE REALE:
                        </strong>{' '}
                        Inserisci la password <code>breach</code> qui sopra, poi gioca una carta (o scrivi un comando a mano). Qui comparirà la spiegazione passo-passo dell&apos;output reale e la tecnica MITRE ATT&amp;CK.
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </WinFrame>

          {appOverlay}
        </div>

        {/* Barra delle applicazioni in basso (Terminale reale + Posta, Browser, SIEM, Rete, Riscatto...) */}
        <div className="dk-taskbar" role="tablist">
          {finestreAperte.map((w) => {
            const n = w === 'terminale' ? 0 : perFinestra.get(w as Finestra)?.length ?? 0;
            return (
              <button
                key={w}
                type="button"
                role="tab"
                aria-selected={activeWin === w}
                className={`dk-task ${activeWin === w ? 'on' : ''}`}
                onClick={() => setActiveWin(w)}
                title={NOME_FINESTRA[w]}
              >
                <DIcon name={w} size={13} />
                <span className="dk-task-name">{NOME_FINESTRA[w]}</span>
                {n > 1 && <span className="dk-task-n">{n}</span>}
              </button>
            );
          })}
        </div>
      </aside>
    </>
  );
};
