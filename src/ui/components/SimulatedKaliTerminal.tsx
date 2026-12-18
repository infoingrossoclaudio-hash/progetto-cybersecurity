import React, { useEffect, useRef, useState } from 'react';
import { unpackPayload } from '../ctfCrypto';

interface TermLine {
  id: number;
  kind: 'prompt' | 'out' | 'err' | 'banner';
  text: string;
}

export const CTF1_TARGET_IP = '172.18.0.15';
const HTTP_SVC_VER = unpackPayload([104, 79, 92, 65, 64, 79], 0x5a);

const KALI_IP = '172.18.0.3';
const SUBNET_PREFIX = '172.18.0.';

interface HostDef {
  ip: string;
  hostname: string;
  mac: string;
  vendor: string;
  latency: string;
  ports: Array<{ port: number; service: string; version: string; title?: string }>;
}

const LAB_HOSTS: HostDef[] = [
  {
    ip: '172.18.0.1',
    hostname: 'gw-clinica.internal',
    mac: '02:42:AC:12:00:01',
    vendor: 'Docker Bridge Gateway',
    latency: '0.00018s',
    ports: [],
  },
  {
    ip: KALI_IP,
    hostname: 'kali',
    mac: '02:42:AC:12:00:03',
    vendor: 'Kali Linux',
    latency: '0.00004s',
    ports: [],
  },
  {
    ip: '172.18.0.10',
    hostname: 'db-clinica.internal',
    mac: '02:42:AC:12:00:0A',
    vendor: 'MariaDB Node',
    latency: '0.00024s',
    ports: [{ port: 3306, service: 'mysql', version: 'MariaDB 11.4.3' }],
  },
  {
    ip: CTF1_TARGET_IP,
    hostname: 'blue-web.internal',
    mac: '02:42:AC:12:00:0F',
    vendor: 'Clinic Web Server',
    latency: '0.00021s',
    ports: [
      {
        port: 80,
        service: 'http',
        version: `Apache httpd ${HTTP_SVC_VER} ((Debian))`,
        title: 'Clinica Santa Venera — Portale Interno',
      },
    ],
  },
  {
    ip: '172.18.0.21',
    hostname: 'desk-accettazione.internal',
    mac: '02:42:AC:12:00:15',
    vendor: 'Workstation Reparto',
    latency: '0.00031s',
    ports: [],
  },
];

function findHost(target: string): HostDef | undefined {
  const clean = target
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .trim()
    .toLowerCase();
  return LAB_HOSTS.find(
    (h) =>
      h.ip === clean ||
      h.hostname === clean ||
      h.hostname.split('.')[0] === clean,
  );
}

function isSubnetTarget(target: string): boolean {
  const t = target.trim();
  return (
    t === '172.18.0.0/24' ||
    t === '172.18.0.0/16' ||
    t === '172.18.0.1/24' ||
    t === '172.18.0.3/24' ||
    t === '172.18.0.*' ||
    /^172\.18\.0\.\d+-\d+$/.test(t) ||
    /^172\.18\.\d+\.\d+\/(16|24)$/.test(t)
  );
}

function nowStamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())} CET`;
}

function applyPipe(output: string, pipeSegment: string): string {
  const parts = pipeSegment.trim().split(/\s+/);
  const cmd = parts[0];
  if (cmd === 'grep') {
    const ignoreCase = parts.some((p) => p.startsWith('-') && p.includes('i'));
    const invert = parts.some((p) => p.startsWith('-') && p.includes('v'));
    const pattern = parts.slice(1).find((p) => !p.startsWith('-'))?.replace(/^['"]|['"]$/g, '') ?? '';
    if (!pattern) return output;
    const re = new RegExp(pattern, ignoreCase ? 'i' : '');
    return output
      .split('\n')
      .filter((ln) => (invert ? !re.test(ln) : re.test(ln)))
      .join('\n');
  }
  if (cmd === 'head') {
    const nIdx = parts.indexOf('-n');
    const count = nIdx !== -1 ? parseInt(parts[nIdx + 1] ?? '10', 10) || 10 : 10;
    return output.split('\n').slice(0, count).join('\n');
  }
  if (cmd === 'tail') {
    const nIdx = parts.indexOf('-n');
    const count = nIdx !== -1 ? parseInt(parts[nIdx + 1] ?? '10', 10) || 10 : 10;
    return output.split('\n').slice(-count).join('\n');
  }
  if (cmd === 'wc') {
    const lines = output ? output.split('\n').length : 0;
    return String(lines);
  }
  return output;
}

function runNmap(args: string[]): { out: string; delayMs: number } {
  const tokens = args.slice(1);
  if (tokens.length === 0 || tokens.includes('-h') || tokens.includes('--help')) {
    return {
      delayMs: 60,
      out: [
        'Nmap 7.95 ( https://nmap.org )',
        'Usage: nmap [Scan Type(s)] [Options] {target specification}',
        'TARGET SPECIFICATION:',
        '  Can pass hostnames, IP addresses, networks, etc.',
        '  Ex: scanme.nmap.org, 192.168.0.1; 10.0.0.0/24',
        'HOST DISCOVERY:',
        '  -sn: Ping Scan - disable port scan',
        '  -Pn: Treat all hosts as online -- skip host discovery',
        'PORT SPECIFICATION AND SCAN ORDER:',
        '  -p <port ranges>: Only scan specified ports (Ex: -p 80; -p 1-1000)',
        '  --open: Only show open (or possibly open) ports',
        'SERVICE/VERSION DETECTION:',
        '  -sV: Probe open ports to determine service/version info',
        '  -A: Enable OS detection, version detection, script scanning, and traceroute',
      ].join('\n'),
    };
  }

  const pingOnly = tokens.includes('-sn') || tokens.includes('-sP');
  const versionScan = tokens.includes('-sV') || tokens.includes('-A') || tokens.some((t) => /^-[a-zA-Z]*[VA][a-zA-Z]*$/.test(t));
  const aggressive = tokens.includes('-A') || tokens.includes('-sC');
  const openOnly = tokens.includes('--open');

  // Rileva eventuali porte specificate con -p
  let requestedPorts: number[] | null = null;
  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i] === '-p' && tokens[i + 1]) {
      const spec = tokens[i + 1];
      if (spec !== '-' && !spec.includes('-')) {
        requestedPorts = spec
          .split(',')
          .map((x) => parseInt(x, 10))
          .filter((n) => !Number.isNaN(n));
      }
      i += 1;
    } else if (tokens[i].startsWith('-p') && tokens[i].length > 2 && tokens[i] !== '-p-') {
      const spec = tokens[i].slice(2);
      if (!spec.includes('-')) {
        requestedPorts = spec
          .split(',')
          .map((x) => parseInt(x, 10))
          .filter((n) => !Number.isNaN(n));
      }
    }
  }

  // Trova il target (ultimo argomento non-flag che non è il valore di -p / -T / -oN)
  const valueFlags = new Set(['-p', '-T', '-oN', '-oX', '-oG', '-iL', '--script', '--max-retries']);
  const targets: string[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    if (valueFlags.has(tokens[i])) {
      i += 1;
      continue;
    }
    if (!tokens[i].startsWith('-')) {
      targets.push(tokens[i]);
    }
  }

  if (targets.length === 0) {
    return { delayMs: 80, out: 'WARNING: No targets were specified, so 0 hosts scanned.\nNmap done: 0 IP addresses (0 hosts up) scanned in 0.02 seconds' };
  }

  const target = targets[0];
  const header = `Starting Nmap 7.95 ( https://nmap.org ) at ${nowStamp()}`;

  if (isSubnetTarget(target)) {
    const lines = [header];
    if (pingOnly) {
      for (const h of LAB_HOSTS) {
        lines.push(`Nmap scan report for ${h.hostname} (${h.ip})`);
        lines.push(`Host is up (${h.latency} latency).`);
        if (h.ip !== KALI_IP) {
          lines.push(`MAC Address: ${h.mac} (${h.vendor})`);
        }
      }
      lines.push(`Nmap done: 256 IP addresses (${LAB_HOSTS.length} hosts up) scanned in 1.84 seconds`);
      return { delayMs: 650, out: lines.join('\n') };
    }

    for (const h of LAB_HOSTS) {
      const matching = h.ports.filter((p) => !requestedPorts || requestedPorts.includes(p.port));
      if (openOnly && matching.length === 0) continue;
      lines.push(`Nmap scan report for ${h.hostname} (${h.ip})`);
      lines.push(`Host is up (${h.latency} latency).`);
      if (matching.length === 0) {
        lines.push(requestedPorts ? `All ${requestedPorts.length} scanned ports on ${h.ip} are closed` : `All 1000 scanned ports on ${h.ip} are closed`);
      } else {
        if (!requestedPorts) lines.push(`Not shown: ${1000 - matching.length} closed tcp ports (reset)`);
        lines.push(versionScan ? 'PORT     STATE SERVICE VERSION' : 'PORT     STATE SERVICE');
        for (const p of matching) {
          const portCol = `${p.port}/tcp`.padEnd(8, ' ');
          const svcCol = p.service.padEnd(7, ' ');
          lines.push(versionScan ? `${portCol} open  ${svcCol} ${p.version}` : `${portCol} open  ${p.service}`);
          if (aggressive && p.title) {
            lines.push(`|_http-title: ${p.title}`);
            lines.push(`|_http-server-header: Apache/${HTTP_SVC_VER} (Debian)`);
          }
        }
      }
      lines.push('');
    }
    lines.push(`Nmap done: 256 IP addresses (${LAB_HOSTS.length} hosts up) scanned in 2.41 seconds`);
    return { delayMs: 750, out: lines.join('\n') };
  }

  const host = findHost(target);
  if (!host) {
    if (target.startsWith(SUBNET_PREFIX) || /^\d+\.\d+\.\d+\.\d+$/.test(target)) {
      return {
        delayMs: 380,
        out: `${header}\nNote: Host seems down. If it is really up, but blocking our ping probes, try -Pn\nNmap done: 1 IP address (0 hosts up) scanned in 0.42 seconds`,
      };
    }
    return {
      delayMs: 180,
      out: `${header}\nFailed to resolve "${target}".\nWARNING: No targets were specified, so 0 hosts scanned.\nNmap done: 0 IP addresses (0 hosts up) scanned in 0.09 seconds`,
    };
  }

  const lines = [
    header,
    `Nmap scan report for ${host.hostname} (${host.ip})`,
    `Host is up (${host.latency} latency).`,
  ];

  if (pingOnly) {
    if (host.ip !== KALI_IP) lines.push(`MAC Address: ${host.mac} (${host.vendor})`);
    lines.push('Nmap done: 1 IP address (1 host up) scanned in 0.08 seconds');
    return { delayMs: 260, out: lines.join('\n') };
  }

  const matching = host.ports.filter((p) => !requestedPorts || requestedPorts.includes(p.port));
  if (matching.length === 0) {
    lines.push(requestedPorts ? `All ${requestedPorts.length} scanned ports on ${host.ip} are closed` : `All 1000 scanned ports on ${host.ip} are closed`);
  } else {
    if (!requestedPorts) lines.push(`Not shown: ${1000 - matching.length} closed tcp ports (reset)`);
    lines.push(versionScan ? 'PORT     STATE SERVICE VERSION' : 'PORT     STATE SERVICE');
    for (const p of matching) {
      const portCol = `${p.port}/tcp`.padEnd(8, ' ');
      const svcCol = p.service.padEnd(7, ' ');
      lines.push(versionScan ? `${portCol} open  ${svcCol} ${p.version}` : `${portCol} open  ${p.service}`);
      if (aggressive && p.title) {
        lines.push(`|_http-title: ${p.title}`);
        lines.push(`|_http-server-header: Apache/${HTTP_SVC_VER} (Debian)`);
      }
    }
    if (host.ip !== KALI_IP) lines.push(`MAC Address: ${host.mac} (${host.vendor})`);
    if (versionScan) {
      lines.push('Service Info: OS: Linux; CPE: cpe:/o:linux:linux_kernel');
    }
  }
  lines.push(`Nmap done: 1 IP address (1 host up) scanned in ${versionScan ? '1.37' : '0.24'} seconds`);
  return { delayMs: versionScan ? 620 : 340, out: lines.join('\n') };
}

function executeSingleCommand(rawCmd: string): { out: string; isErr?: boolean; delayMs: number } {
  const trimmed = rawCmd.trim();
  if (!trimmed) return { out: '', delayMs: 0 };

  const args: string[] = Array.from(trimmed.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) ?? []);
  const cmd = args[0];

  if (cmd === 'whoami') return { out: 'kali', delayMs: 20 };
  if (cmd === 'id') return { out: 'uid=1000(kali) gid=1000(kali) groups=1000(kali),27(sudo)', delayMs: 20 };
  if (cmd === 'pwd') return { out: '/home/kali', delayMs: 20 };
  if (cmd === 'uname') {
    return {
      out: args.includes('-a')
        ? 'Linux kali-breach 6.8.11-kali-arm64 #1 SMP PREEMPT_DYNAMIC aarch64 GNU/Linux'
        : 'Linux',
      delayMs: 20,
    };
  }
  if (cmd === 'date') return { out: new Date().toUTCString(), delayMs: 20 };
  if (cmd === 'echo') {
    return {
      out: args
        .slice(1)
        .join(' ')
        .replace(/^['"]|['"]$/g, ''),
      delayMs: 20,
    };
  }
  if (cmd === 'ls') {
    if (args.some((a) => a.includes('l'))) {
      return {
        out: [
          'total 16',
          'drwxr-xr-x 1 kali kali 4096 Dec 17 14:00 .',
          'drwxr-xr-x 1 root root 4096 Dec 17 13:55 ..',
          '-rw-r--r-- 1 kali kali  220 Dec 17 13:55 .bash_logout',
          '-rw-r--r-- 1 kali kali 3526 Dec 17 13:55 .bashrc',
          '-rw-r--r-- 1 kali kali  675 Dec 17 13:55 .profile',
          '-rw-r--r-- 1 kali kali  118 Dec 17 14:00 notes.txt',
        ].join('\n'),
        delayMs: 30,
      };
    }
    return { out: 'notes.txt', delayMs: 20 };
  }
  if (cmd === 'cat') {
    const file = args[1] ?? '';
    if (!file) return { out: 'cat: missing file operand', isErr: true, delayMs: 20 };
    if (file === 'notes.txt' || file === './notes.txt') {
      return {
        out: 'Promemoria: server web della Clinica Santa Venera attivo sulla nostra sottorete interna.\nObiettivo: trovare la versione esatta di Apache esposta.',
        delayMs: 20,
      };
    }
    if (file === '/etc/hosts') {
      return {
        out: ['127.0.0.1\tlocalhost', '::1\t\tlocalhost ip6-localhost ip6-loopback', `${KALI_IP}\tkali-breach`].join('\n'),
        delayMs: 20,
      };
    }
    if (file === '/etc/resolv.conf') {
      return { out: 'nameserver 127.0.0.11\noptions ndots:0', delayMs: 20 };
    }
    return { out: `cat: ${file}: No such file or directory`, isErr: true, delayMs: 20 };
  }
  if (cmd === 'hostname') {
    if (args.includes('-I') || args.includes('-i')) return { out: KALI_IP, delayMs: 20 };
    return { out: 'kali-breach', delayMs: 20 };
  }
  if (cmd === 'ifconfig') {
    return {
      delayMs: 40,
      out: [
        'eth0: flags=4163<UP,BROADCAST,RUNNING,MULTICAST>  mtu 1500',
        `        inet ${KALI_IP}  netmask 255.255.255.0  broadcast 172.18.0.255`,
        '        ether 02:42:ac:12:00:03  txqueuelen 0  (Ethernet)',
        '        RX packets 148  bytes 19420 (18.9 KiB)',
        '        TX packets 112  bytes 11340 (11.0 KiB)',
        '',
        'lo: flags=73<UP,LOOPBACK,RUNNING>  mtu 65536',
        '        inet 127.0.0.1  netmask 255.0.0.0',
        '        loop  txqueuelen 1000  (Local Loopback)',
      ].join('\n'),
    };
  }
  if (cmd === 'ip') {
    const sub = (args[1] ?? '').toLowerCase();
    if (sub === 'a' || sub === 'addr' || sub === 'address' || sub === '') {
      return {
        delayMs: 40,
        out: [
          '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default',
          '    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00',
          '    inet 127.0.0.1/8 scope host lo',
          '2: eth0@if19: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP group default',
          '    link/ether 02:42:ac:12:00:03 brd ff:ff:ff:ff:ff:ff link-netnsid 0',
          `    inet ${KALI_IP}/24 brd 172.18.0.255 scope global eth0`,
          '       valid_lft forever preferred_lft forever',
        ].join('\n'),
      };
    }
    if (sub === 'r' || sub === 'route') {
      return {
        delayMs: 30,
        out: [
          'default via 172.18.0.1 dev eth0',
          `172.18.0.0/24 dev eth0 proto kernel scope link src ${KALI_IP}`,
        ].join('\n'),
      };
    }
    if (sub === 'n' || sub === 'neigh' || sub === 'neighbor') {
      return {
        delayMs: 30,
        out: [
          '172.18.0.1 dev eth0 lladdr 02:42:ac:12:00:01 REACHABLE',
          `${CTF1_TARGET_IP} dev eth0 lladdr 02:42:ac:12:00:0f STALE`,
        ].join('\n'),
      };
    }
    return { out: `Object "${sub}" is unknown, try "ip help".`, isErr: true, delayMs: 20 };
  }
  if (cmd === 'route') {
    return {
      delayMs: 30,
      out: [
        'Kernel IP routing table',
        'Destination     Gateway         Genmask         Flags Metric Ref    Use Iface',
        '0.0.0.0         172.18.0.1      0.0.0.0         UG    0      0        0 eth0',
        '172.18.0.0      0.0.0.0         255.255.255.0   U     0      0        0 eth0',
      ].join('\n'),
    };
  }
  if (cmd === 'arp') {
    return {
      delayMs: 35,
      out: [
        'gw-clinica.internal (172.18.0.1) at 02:42:ac:12:00:01 [ether] on eth0',
        `blue-web.internal (${CTF1_TARGET_IP}) at 02:42:ac:12:00:0f [ether] on eth0`,
      ].join('\n'),
    };
  }
  if (cmd === 'nmap') {
    return runNmap(args);
  }
  if (cmd === 'ping') {
    const target = args.slice(1).find((a) => !a.startsWith('-') && !/^\d+$/.test(a)) ?? args[args.length - 1];
    if (!target || target === 'ping') return { out: 'ping: usage error: Destination address required', isErr: true, delayMs: 20 };
    const host = findHost(target);
    if (!host) {
      return {
        delayMs: 350,
        out: `PING ${target} (${target}) 56(84) bytes of data.\n--- ${target} ping statistics ---\n3 packets transmitted, 0 received, 100% packet loss, time 2042ms`,
      };
    }
    return {
      delayMs: 420,
      out: [
        `PING ${target} (${host.ip}) 56(84) bytes of data.`,
        `64 bytes from ${host.ip}: icmp_seq=1 ttl=64 time=0.19 ms`,
        `64 bytes from ${host.ip}: icmp_seq=2 ttl=64 time=0.22 ms`,
        `64 bytes from ${host.ip}: icmp_seq=3 ttl=64 time=0.18 ms`,
        `--- ${target} ping statistics ---`,
        '3 packets transmitted, 3 received, 0% packet loss, time 2011ms',
      ].join('\n'),
    };
  }
  if (cmd === 'curl') {
    const urlArg = args.slice(1).find((a) => !a.startsWith('-'));
    if (!urlArg) return { out: 'curl: try \'curl --help\' for more information', isErr: true, delayMs: 20 };
    const host = findHost(urlArg);
    if (!host || host.ip !== CTF1_TARGET_IP) {
      return { delayMs: 220, out: `curl: (7) Failed to connect to ${urlArg} port 80: Connection refused`, isErr: true };
    }
    const headersOnly = args.some((a) => a.startsWith('-') && (a.includes('I') || a.includes('head')));
    const includeHeaders = headersOnly || args.some((a) => a.startsWith('-') && a.includes('i'));
    const hdr = [
      'HTTP/1.1 200 OK',
      `Date: ${new Date().toUTCString()}`,
      `Server: Apache/${HTTP_SVC_VER} (Debian)`,
      'X-Powered-By: PHP/8.2.24',
      'Content-Type: text/html; charset=UTF-8',
    ].join('\n');
    const body = [
      '<!DOCTYPE html>',
      '<html><head><title>Clinica Santa Venera — Portale Interno</title></head>',
      '<body><h1>Clinica Santa Venera</h1><p>Servizio interno attivo.</p></body></html>',
    ].join('\n');
    if (headersOnly) return { delayMs: 200, out: hdr };
    return { delayMs: 220, out: includeHeaders ? `${hdr}\n\n${body}` : body };
  }
  if (cmd === 'whatweb') {
    const target = args.slice(1).find((a) => !a.startsWith('-'));
    if (!target) return { out: 'Usage: whatweb [options] <URLs>', isErr: true, delayMs: 20 };
    const host = findHost(target);
    if (!host || host.ip !== CTF1_TARGET_IP) {
      return { delayMs: 280, out: `ERROR Opening: http://${target} - Connection refused`, isErr: true };
    }
    return {
      delayMs: 360,
      out: `http://${host.ip} [200 OK] Apache[${HTTP_SVC_VER}], Country[RESERVED][ZZ], HTTPServer[Debian Linux][Apache/${HTTP_SVC_VER} (Debian)], IP[${host.ip}], PHP[8.2.24], Title[Clinica Santa Venera — Portale Interno]`,
    };
  }
  if (cmd === 'nikto') {
    const hIdx = args.indexOf('-h');
    const target = hIdx !== -1 ? args[hIdx + 1] : args[1];
    const host = target ? findHost(target) : undefined;
    if (!host || host.ip !== CTF1_TARGET_IP) {
      return { delayMs: 250, out: '- Nikto v2.5.0\n+ ERROR: Cannot connect to target on port 80', isErr: true };
    }
    return {
      delayMs: 520,
      out: [
        '- Nikto v2.5.0',
        '---------------------------------------------------------------------------',
        `+ Target IP:          ${host.ip}`,
        `+ Target Hostname:    ${host.hostname}`,
        '+ Target Port:        80',
        '---------------------------------------------------------------------------',
        `+ Server: Apache/${HTTP_SVC_VER} (Debian)`,
        '+ /: The anti-clickjacking X-Frame-Options header is not present.',
        '+ /: The X-Content-Type-Options header is not set.',
        '+ 1 host(s) tested',
      ].join('\n'),
    };
  }
  if (cmd === 'getent' && args[1] === 'hosts') {
    const names = args.slice(2);
    const matches = LAB_HOSTS.filter((h) => names.length === 0 || names.some((n) => h.hostname.startsWith(n) || h.ip === n));
    return { delayMs: 30, out: matches.map((h) => `${h.ip.padEnd(16, ' ')}${h.hostname}`).join('\n') };
  }
  if (cmd === 'dig' || cmd === 'host' || cmd === 'nslookup') {
    const q = args.slice(1).find((a) => !a.startsWith('-')) ?? '';
    const host = findHost(q);
    if (!host) return { delayMs: 120, out: `;; connection timed out / NXDOMAIN for "${q}"`, isErr: true };
    return { delayMs: 100, out: `${host.hostname} has address ${host.ip}` };
  }
  if (cmd === 'help') {
    return {
      delayMs: 20,
      out: 'GNU bash / Kali ZSH — shell Linux standard. Usa i comandi di rete e diagnostica di Kali Linux.',
    };
  }

  return { out: `zsh: command not found: ${cmd}`, isErr: true, delayMs: 20 };
}

export const SimulatedKaliTerminal: React.FC = () => {
  const [lines, setLines] = useState<TermLine[]>([
    {
      id: 1,
      kind: 'banner',
      text: 'Kali GNU/Linux Rolling (kali-breach) — tty1 · Sessione dedicata isolata',
    },
  ]);
  const [input, setInput] = useState('');
  const [running, setRunning] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState<number>(-1);
  const nextIdRef = useRef(2);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [lines, running]);

  const appendLine = (kind: TermLine['kind'], text: string) => {
    const id = nextIdRef.current++;
    setLines((prev) => [...prev.slice(-250), { id, kind, text }]);
  };

  const handleRun = (rawCommand: string) => {
    const cmd = rawCommand.trim();
    appendLine('prompt', rawCommand);
    if (!cmd) return;

    setHistory((prev) => (prev[prev.length - 1] === cmd ? prev : [...prev.slice(-60), cmd]));
    setHistIdx(-1);

    if (cmd === 'clear' || cmd === 'cls') {
      setLines([]);
      return;
    }
    if (cmd === 'history') {
      const out = history.map((h, i) => `${String(i + 1).padStart(4, ' ')}  ${h}`).join('\n');
      if (out) appendLine('out', out);
      return;
    }

    // Supporta pipe semplice (es. curl -sI ... | grep -i server)
    const pipeParts = cmd.split('|');
    const primary = executeSingleCommand(pipeParts[0]);
    let finalOut = primary.out;
    if (!primary.isErr && pipeParts.length > 1) {
      for (let i = 1; i < pipeParts.length; i += 1) {
        finalOut = applyPipe(finalOut, pipeParts[i]);
      }
    }

    if (primary.delayMs >= 150) {
      setRunning(true);
      window.setTimeout(() => {
        if (finalOut) appendLine(primary.isErr ? 'err' : 'out', finalOut);
        setRunning(false);
        window.setTimeout(() => inputRef.current?.focus(), 10);
      }, primary.delayMs);
    } else if (finalOut) {
      appendLine(primary.isErr ? 'err' : 'out', finalOut);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (running) return;
      const toRun = input;
      setInput('');
      handleRun(toRun);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length === 0) return;
      const next = histIdx === -1 ? history.length - 1 : Math.max(0, histIdx - 1);
      setHistIdx(next);
      setInput(history[next]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIdx === -1) return;
      if (histIdx >= history.length - 1) {
        setHistIdx(-1);
        setInput('');
      } else {
        const next = histIdx + 1;
        setHistIdx(next);
        setInput(history[next]);
      }
    } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      setLines([]);
    } else if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      appendLine('prompt', `${input}^C`);
      setInput('');
    }
  };

  return (
    <div
      className="sim-kali-shell"
      onClick={() => inputRef.current?.focus()}
      role="region"
      aria-label="Terminale Kali Linux"
    >
      <div className="sim-kali-body" ref={bodyRef}>
        {lines.map((ln) => {
          if (ln.kind === 'prompt') {
            return (
              <div key={ln.id} className="sim-kali-prompt-block">
                <div className="sim-kali-p1">
                  <span className="sk-blue">┌──(</span>
                  <span className="sk-green">kali㉿breach</span>
                  <span className="sk-blue">)-[</span>
                  <span className="sk-white">~</span>
                  <span className="sk-blue">]</span>
                </div>
                <div className="sim-kali-p2">
                  <span className="sk-blue">└─</span>
                  <span className="sk-green">$</span>{' '}
                  <span className="sk-cmd">{ln.text}</span>
                </div>
              </div>
            );
          }
          return (
            <pre key={ln.id} className={`sim-kali-pre ${ln.kind}`}>
              {ln.text}
            </pre>
          );
        })}

        {running ? (
          <div className="sim-kali-running">...</div>
        ) : (
          <div className="sim-kali-prompt-block">
            <div className="sim-kali-p1">
              <span className="sk-blue">┌──(</span>
              <span className="sk-green">kali㉿breach</span>
              <span className="sk-blue">)-[</span>
              <span className="sk-white">~</span>
              <span className="sk-blue">]</span>
            </div>
            <div className="sim-kali-p2 sim-kali-active-line">
              <span className="sk-blue">└─</span>
              <span className="sk-green">$</span>
              <input
                ref={inputRef}
                type="text"
                className="sim-kali-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                autoFocus
                aria-label="Comando Kali Linux"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
