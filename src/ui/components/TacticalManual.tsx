import React, { useEffect, useState } from 'react';
import manualeBlueRaw from '../../../manuale_blue.md?raw';
import manualeRedRaw from '../../../manuale_red.md?raw';
import { GameVista, PlayerSide } from '../../engine/types';
import { IconBook, IconRadar } from './PixelIcons';

interface TacticalManualProps {
  side: PlayerSide;
  vista?: GameVista | null;
  highlightTraces?: string[];
  onClose: () => void;
}

interface ParsedSection {
  id: string;
  title: string;
  body: string;
}

function splitMarkdownSections(md: string): ParsedSection[] {
  const lines = md.split(/\r?\n/);
  const sections: ParsedSection[] = [];
  let currentTitle = 'Panoramica';
  let currentId = 'overview';
  let buffer: string[] = [];

  for (const line of lines) {
    if (line.startsWith('## ') || line.startsWith('### ')) {
      if (buffer.some((l) => l.trim().length > 0)) {
        sections.push({
          id: currentId,
          title: currentTitle,
          body: buffer.join('\n').trim(),
        });
      }
      currentTitle = line.replace(/^#{2,3}\s+/, '').trim();
      currentId = currentTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      buffer = [];
    } else {
      buffer.push(line);
    }
  }
  if (buffer.some((l) => l.trim().length > 0)) {
    sections.push({
      id: currentId,
      title: currentTitle,
      body: buffer.join('\n').trim(),
    });
  }
  return sections;
}

const CARD_ID_REGEX = /\b(BP-\d{2}|BD-\d{2}|BR-\d{2}|K[1-7]-\d{2})\b/g;

function renderInlineTokens(
  text: string,
  ownedInHand: Set<string>,
  ownedInSlot: Set<string>,
  ownedInChain: Set<string>,
  inToolkit: boolean
): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  const regex = new RegExp(CARD_ID_REGEX.source, 'g');

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const id = match[1];
    const badges: string[] = [];
    if (ownedInHand.has(id)) badges.push('IN MANO');
    if (ownedInSlot.has(id)) badges.push('IN SLOT');
    if (ownedInChain.has(id)) badges.push('IN CATENA');
    if (inToolkit && id.startsWith('K1-')) badges.push('CASSETTA');

    parts.push(
      <span key={`${id}-${match.index}`} style={{ fontWeight: 700, color: 'var(--ink-black)' }}>
        {id}
        {badges.length > 0 && (
          <span
            className="stamp-tag stamp-tag-green"
            style={{ marginLeft: 4, fontSize: '0.62rem', verticalAlign: 'middle' }}
          >
            {badges[0]}
          </span>
        )}
      </span>
    );
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function renderAnnotatedText(
  text: string,
  ownedInHand: Set<string>,
  ownedInSlot: Set<string>,
  ownedInChain: Set<string>,
  inToolkit: boolean
): React.ReactNode[] {
  // Parse **bold** and `code` cleanly so no raw markdown symbols leak into the UI
  const cleaned = text.replace(/^>\s*/, '').replace(/^[-*]\s+/, '• ');
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  const out: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;

  while ((m = tokenRegex.exec(cleaned)) !== null) {
    if (m.index > last) {
      out.push(...renderInlineTokens(cleaned.slice(last, m.index), ownedInHand, ownedInSlot, ownedInChain, inToolkit));
    }
    const tok = m[0];
    if (tok.startsWith('**') && tok.endsWith('**')) {
      const inner = tok.slice(2, -2);
      out.push(
        <strong key={`b-${m.index}`}>
          {renderInlineTokens(inner, ownedInHand, ownedInSlot, ownedInChain, inToolkit)}
        </strong>
      );
    } else if (tok.startsWith('`') && tok.endsWith('`')) {
      const inner = tok.slice(1, -1);
      out.push(
        <code key={`c-${m.index}`} style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', background: 'rgba(0,0,0,0.08)', padding: '0 4px', borderRadius: 2 }}>
          {inner}
        </code>
      );
    }
    last = tokenRegex.lastIndex;
  }
  if (last < cleaned.length) {
    out.push(...renderInlineTokens(cleaned.slice(last), ownedInHand, ownedInSlot, ownedInChain, inToolkit));
  }
  return out;
}

const MarkdownBlock: React.FC<{
  markdown: string;
  ownedInHand: Set<string>;
  ownedInSlot: Set<string>;
  ownedInChain: Set<string>;
  inToolkit: boolean;
}> = ({ markdown, ownedInHand, ownedInSlot, ownedInChain, inToolkit }) => {
  const lines = markdown.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.trim().startsWith('|') && i + 1 < lines.length && lines[i + 1].includes('---')) {
      const headers = line
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim());
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(
          lines[i]
            .split('|')
            .slice(1, -1)
            .map((c) => c.trim())
        );
        i++;
      }
      blocks.push(
        <table key={`tbl-${i}`} className="manual-table">
          <thead>
            <tr>
              {headers.map((h, idx) => (
                <th key={idx}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rIdx) => (
              <tr key={rIdx}>
                {row.map((cell, cIdx) => (
                  <td key={cIdx}>
                    {renderAnnotatedText(cell, ownedInHand, ownedInSlot, ownedInChain, inToolkit)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
      continue;
    }

    if (line.trim() === '---') {
      i++;
      continue;
    }

    if (line.trim().length > 0) {
      blocks.push(
        <p key={`p-${i}`} style={{ margin: '6px 0', fontSize: '0.78rem', lineHeight: 1.48, color: 'var(--ink-black)' }}>
          {renderAnnotatedText(line, ownedInHand, ownedInSlot, ownedInChain, inToolkit)}
        </p>
      );
    }
    i++;
  }

  return <div>{blocks}</div>;
};

export const TacticalManual: React.FC<TacticalManualProps> = ({
  side,
  vista,
  highlightTraces,
  onClose,
}) => {
  const isBlue = side === 'Blue';
  const raw = isBlue ? manualeBlueRaw : manualeRedRaw;
  const sections = React.useMemo(() => splitMarkdownSections(raw), [raw]);

  const findInitialIndex = () => {
    if (highlightTraces && highlightTraces.length > 0) {
      const idx = sections.findIndex((s) =>
        highlightTraces.some((tr) => s.title.toUpperCase().startsWith(`${tr} `))
      );
      if (idx !== -1) return idx;
    }
    return Math.min(1, sections.length - 1);
  };

  const [activeIdx, setActiveIdx] = useState<number>(findInitialIndex);

  useEffect(() => {
    if (highlightTraces && highlightTraces.length > 0) {
      const idx = sections.findIndex((s) =>
        highlightTraces.some((tr) => s.title.toUpperCase().startsWith(`${tr} `))
      );
      if (idx !== -1) setActiveIdx(idx);
    }
  }, [highlightTraces, sections]);

  const ownedInHand = new Set<string>(
    isBlue ? (vista?.blue.mano ?? []) : (vista?.red.disponibili ?? [])
  );
  const ownedInSlot = new Set<string>(
    isBlue ? (vista?.blue.slot.map((s) => s.id).filter((x): x is string => x !== null) ?? []) : []
  );
  const ownedInChain = new Set<string>(!isBlue ? (vista?.red.catena ?? []) : []);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={isBlue ? 'Aegis Codex' : 'Recon Terminal'}>
      <div className={`rulebook-cover ${isBlue ? 'rulebook-cover-blue' : 'rulebook-cover-red'}`}>
        {/* Hardcover Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {isBlue ? <IconBook size={20} color="#7eb7e0" /> : <IconRadar size={20} color="#e57c7c" />}
            <div>
              <h2 className="pixel-title" style={{ margin: 0, fontSize: '0.94rem', color: 'var(--paper-cream)' }}>
                {isBlue ? 'AEGIS CODEX // MANUALE DELLE DIFESE' : 'RECON TERMINAL // MANUALE RICOGNIZIONE'}
              </h2>
              <div style={{ fontSize: '0.7rem', color: 'var(--paper-aged)' }}>
                Manuale tattico cybersecurity (ordine fisso, timbri sulle carte in tuo possesso)
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {!isBlue && (
              <svg width="32" height="32" viewBox="0 0 36 36" shapeRendering="crispEdges" aria-hidden="true">
                <circle cx="18" cy="18" r="14" fill="#0d1319" stroke="#2ca67a" strokeWidth="1.6" />
                <circle cx="18" cy="18" r="8" fill="none" stroke="#8c7e6a" strokeWidth="1" />
                <line x1="18" y1="18" x2="30" y2="10" stroke="#cf4e42" strokeWidth="2">
                  <animateTransform
                    attributeName="transform"
                    type="rotate"
                    from="0 18 18"
                    to="360 18 18"
                    dur="2.8s"
                    repeatCount="indefinite"
                  />
                </line>
              </svg>
            )}
            <button type="button" className={`btn-pixel ${isBlue ? 'btn-blue' : 'btn-red'}`} onClick={onClose}>
              CHIUDI MANUALE
            </button>
          </div>
        </div>

        {highlightTraces && highlightTraces.length > 0 && (
          <div style={{ marginBottom: 8 }}>
            <span className="badge badge-yellow">
              TRACCE ATTACCO IN CORSO: {highlightTraces.join(' · ')}
            </span>
          </div>
        )}

        {/* Open Double-Page Spread (Papers, Please Rulebook) */}
        <div className="rulebook-spread">
          <div className="rulebook-tabs">
            <div
              style={{
                fontFamily: 'var(--font-pixel)',
                fontSize: '0.6rem',
                color: 'var(--ink-sepia)',
                padding: '2px 4px 6px',
                borderBottom: '2px solid var(--ink-black)',
                marginBottom: 4,
              }}
            >
              INDICE SEZIONI
            </div>
            {sections.map((sec, idx) => {
              const isHighlighted =
                highlightTraces?.some((tr) => sec.title.toUpperCase().startsWith(`${tr} `)) ?? false;
              const isActive = activeIdx === idx;
              return (
                <button
                  key={`${sec.id}-${idx}`}
                  type="button"
                  className={`rulebook-tab-btn ${
                    isActive ? (isBlue ? 'active-blue' : 'active-red') : isHighlighted ? 'tab-alert' : ''
                  }`}
                  onClick={() => setActiveIdx(idx)}
                >
                  <span>{isActive ? '▶' : '▪'}</span>
                  <span>{sec.title}</span>
                </button>
              );
            })}
          </div>

          <div className="rulebook-page">
            <h3
              className="pixel-title"
              style={{
                margin: '0 0 10px',
                paddingBottom: 6,
                borderBottom: '3px double var(--ink-black)',
                color: isBlue ? 'var(--stamp-blue)' : 'var(--stamp-red)',
                fontSize: '0.9rem',
              }}
            >
              {sections[activeIdx]?.title}
            </h3>
            <MarkdownBlock
              markdown={sections[activeIdx]?.body ?? ''}
              ownedInHand={ownedInHand}
              ownedInSlot={ownedInSlot}
              ownedInChain={ownedInChain}
              inToolkit={!isBlue}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
