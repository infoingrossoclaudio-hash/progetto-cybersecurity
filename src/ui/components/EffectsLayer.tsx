import React from 'react';
import { IconAlert, IconShield, IconSkull } from './PixelIcons';

export interface ActiveFx {
  id: number;
  kind: 'deploy' | 'attack' | 'blocked' | 'breach';
  label: string;
}

interface EffectsLayerProps {
  fx: ActiveFx | null;
}

export const EffectsLayer: React.FC<EffectsLayerProps> = ({ fx }) => {
  if (!fx) return null;

  const isBreach = fx.kind === 'breach';
  const isAttack = fx.kind === 'attack';
  const isBlocked = fx.kind === 'blocked';

  const stampColor = isBlocked
    ? 'var(--stamp-green)'
    : fx.kind === 'deploy'
      ? 'var(--stamp-blue)'
      : 'var(--stamp-red)';

  const stampTitle = isBlocked
    ? 'BLOCCATO'
    : fx.kind === 'deploy'
      ? 'ATTIVATO'
      : isBreach
        ? 'VIOLAZIONE'
        : 'ALLERTA ATTACCO';

  return (
    <>
      <div
        key={`stamp-${fx.id}`}
        className="fx-stamp-overlay"
        style={{ color: stampColor, borderColor: stampColor }}
      >
        {isBlocked && <IconShield size={20} color="#2c6b3f" />}
        {isBreach && <IconAlert size={20} color="#9b2923" />}
        {isAttack && <IconSkull size={20} color="#9b2923" />}
        {fx.kind === 'deploy' && <IconShield size={20} color="#294c6e" />}
        <span>{stampTitle}</span>
      </div>
      <div key={`slip-${fx.id}`} className="fx-citation-slip">
        {isBreach ? 'SEGNALAZIONE INCIDENTE: ' : 'REGISTRO SOC: '}
        {fx.label}
      </div>
    </>
  );
};
