import React, { useId } from 'react';

interface LogoProps {
  /** Width and height in pixels. */
  size?: number;
  className?: string;
}

/**
 * M.A. Connect emblem: the letters "M" and "A" on a blue-to-green badge. The "A" is drawn as a
 * person (a gold head above it) and a gold arc beneath the letters joins them, for "Connect".
 * Kept in sync with public/logo.svg and public/favicon.svg.
 */
export const Logo: React.FC<LogoProps> = ({ size = 44, className }) => {
  // useId() contains colons, which are not safe inside url(#...) references.
  const gradientId = `ma-logo-${useId().replace(/:/g, '')}`;

  return (
    <svg
      viewBox="0 0 72 72"
      width={size}
      height={size}
      role="img"
      aria-label="M.A. Connect logo"
      className={className}
    >
      <defs>
        <linearGradient id={gradientId} x1="8" y1="6" x2="64" y2="68" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1d4ed8" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
      </defs>
      <circle cx="36" cy="36" r="35" fill={`url(#${gradientId})`} />
      <circle cx="36" cy="36" r="33.5" fill="none" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1.5" />
      <path
        d="M15 46 V27 L25 40 L35 27 V46"
        fill="none"
        stroke="#ffffff"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M39 46 L48.5 27 L58 46 M43.5 40 H53.5"
        fill="none"
        stroke="#ffffff"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="48.5" cy="19.5" r="3.8" fill="#fbbf24" />
      <path d="M16 54.5 Q36 63 56 54.5" fill="none" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
};

export default Logo;
