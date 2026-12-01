import React from 'react';
import { campaign } from '@/campaign';

interface LogoProps {
  /** Height in pixels. */
  size?: number;
  className?: string;
}

/** Party logo on a white card so it reads on both the blue hero and the white scrolled navbar. */
export const Logo: React.FC<LogoProps> = ({ size = 44, className }) => (
  <span className={`inline-flex items-center rounded-lg bg-white p-1 shadow ${className ?? ''}`}>
    <img
      src={campaign.party.logo}
      alt={`${campaign.party.name} logo`}
      style={{ height: size - 8, width: 'auto' }}
    />
  </span>
);

export default Logo;
