import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
  color?: string;
}

const baseProps = (size: number, className?: string, color = 'currentColor') => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: color,
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  'aria-hidden': true as const,
});

export const IconShield: React.FC<IconProps> = ({ size = 16, className, color }) => (
  <svg {...baseProps(size, className, color)}>
    <path d="M12 3l7 3v5c0 4.6-3 8.5-7 10-4-1.5-7-5.4-7-10V6l7-3z" />
    <path d="M9.2 12.2l1.9 1.9 3.8-4" />
  </svg>
);

export const IconSkull: React.FC<IconProps> = ({ size = 16, className, color }) => (
  <svg {...baseProps(size, className, color)}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="4" />
    <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
  </svg>
);

export const IconBook: React.FC<IconProps> = ({ size = 16, className, color }) => (
  <svg {...baseProps(size, className, color)}>
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 22V5.5z" />
    <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5A2.5 2.5 0 0 1 20 22V5.5z" />
  </svg>
);

export const IconRadar: React.FC<IconProps> = ({ size = 16, className, color }) => (
  <svg {...baseProps(size, className, color)}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5" opacity="0.55" />
    <path d="M12 12l5.5-5.5" />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
  </svg>
);

export const IconLock: React.FC<IconProps> = ({ size = 14, className, color }) => (
  <svg {...baseProps(size, className, color)}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

export const IconEye: React.FC<IconProps> = ({ size = 14, className, color }) => (
  <svg {...baseProps(size, className, color)}>
    <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

export const IconVolume: React.FC<IconProps> = ({ size = 16, className, color }) => (
  <svg {...baseProps(size, className, color)}>
    <path d="M11 5L6 9H3v6h3l5 4V5z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
    <path d="M18.5 6a8.5 8.5 0 0 1 0 12" />
  </svg>
);

export const IconHeart: React.FC<IconProps> = ({ size = 14, className, color }) => (
  <svg {...baseProps(size, className, color)}>
    <path d="M12 20s-7-4.4-9-8.8C1.7 8.4 3.5 5 6.8 5c2 0 3.6 1.1 5.2 3 1.6-1.9 3.2-3 5.2-3 3.3 0 5.1 3.4 3.8 6.2-2 4.4-9 8.8-9 8.8z" />
  </svg>
);

export const IconAlert: React.FC<IconProps> = ({ size = 15, className, color }) => (
  <svg {...baseProps(size, className, color)}>
    <path d="M12 3L2.5 19.5h19L12 3z" />
    <path d="M12 9.5v4.5" />
    <circle cx="12" cy="16.8" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

export const IconTerminal: React.FC<IconProps> = ({ size = 16, className, color }) => (
  <svg {...baseProps(size, className, color)}>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <path d="M7.5 9.5l3 2.5-3 2.5" />
    <path d="M13 14.5h3.5" />
  </svg>
);

// Aliases for MainMenu compatibility
export const PixelShieldIcon = IconShield;
export const PixelSkullIcon = IconSkull;
export const PixelBookIcon = IconBook;
export const PixelRadarIcon = IconRadar;
export const PixelLockIcon = IconLock;
export const PixelEyeIcon = IconEye;
export const PixelSpeakerIcon = IconVolume;
export const PixelHeartIcon = IconHeart;
export const PixelAlertIcon = IconAlert;
export const PixelTerminalIcon = IconTerminal;
