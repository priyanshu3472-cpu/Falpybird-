import React from 'react';
import type { RealmId } from '../game/types';

export function TitleEmblem() {
  return (
    <div className="relative flex flex-col items-center select-none pointer-events-none">
      <svg
        viewBox="0 0 460 124"
        className="w-[min(86vw,410px)] h-auto overflow-visible drop-shadow-[0_8px_16px_rgba(12,10,24,0.45)]"
        role="img"
        aria-label="Dragon Flap"
      >
        <defs>
          <linearGradient id="dfFlameFill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFF6B7" />
            <stop offset="48%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#FF6B2C" />
          </linearGradient>
          <linearGradient id="dfWingFill" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#FF6B2C" />
          </linearGradient>
        </defs>

        {/* Left scalloped golden dragon wing */}
        <path
          d="M52 68 C30 58, 12 42, 8 24 C24 30, 44 36, 62 46 C54 50, 50 56, 46 61 C40 58, 34 62, 32 68 C26 62, 18 65, 16 70 C24 72, 38 72, 52 68 Z"
          fill="url(#dfWingFill)"
          stroke="#161522"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        {/* Right scalloped golden dragon wing */}
        <path
          d="M408 68 C430 58, 448 42, 452 24 C436 30, 416 36, 398 46 C406 50, 410 56, 414 61 C420 58, 426 62, 428 68 C434 62, 442 65, 444 70 C436 72, 422 72, 408 68 Z"
          fill="url(#dfWingFill)"
          stroke="#161522"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />

        {/* Stylized top flame crest */}
        <path
          d="M230 4 C237 16, 245 19, 241 30 C235 26, 232 28, 230 33 C228 28, 225 26, 219 30 C215 19, 223 16, 230 4 Z"
          fill="#FF6B2C"
          stroke="#161522"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />

        {/* Hard comic offset shadow */}
        <text
          x="230"
          y="88"
          textAnchor="middle"
          fontFamily="Fredoka, sans-serif"
          fontWeight="700"
          fontSize="66"
          letterSpacing="1"
          fill="#161522"
          stroke="#161522"
          strokeWidth="16"
          strokeLinejoin="round"
          paintOrder="stroke fill"
          transform="translate(0, 6)"
        >
          Dragon Flap
        </text>

        {/* Main crisp arcade display lettering */}
        <text
          x="230"
          y="88"
          textAnchor="middle"
          fontFamily="Fredoka, sans-serif"
          fontWeight="700"
          fontSize="66"
          letterSpacing="1"
          fill="url(#dfFlameFill)"
          stroke="#161522"
          strokeWidth="13"
          strokeLinejoin="round"
          paintOrder="stroke fill"
        >
          Dragon Flap
        </text>
      </svg>
    </div>
  );
}

export function RealmIcon({ realmId, className = 'w-5 h-5' }: { realmId: RealmId; className?: string }) {
  if (realmId === 'day') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="5.5" fill="#FBBF24" stroke="#161522" strokeWidth="2" />
        <g stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round">
          <line x1="12" y1="2.2" x2="12" y2="4.4" />
          <line x1="12" y1="19.6" x2="12" y2="21.8" />
          <line x1="2.2" y1="12" x2="4.4" y2="12" />
          <line x1="19.6" y1="12" x2="21.8" y2="12" />
          <line x1="5.1" y1="5.1" x2="6.7" y2="6.7" />
          <line x1="17.3" y1="17.3" x2="18.9" y2="18.9" />
          <line x1="18.9" y1="5.1" x2="17.3" y2="6.7" />
          <line x1="6.7" y1="17.3" x2="5.1" y2="18.9" />
        </g>
      </svg>
    );
  }
  if (realmId === 'sunset') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          d="M12 2.5C15.8 7 18.5 9.8 18.5 14a6.5 6.5 0 1 1-13 0c0-3.2 2-6 4-8.2-.2 1.8.8 3 1.7 3.2-.6-2.4-.1-4.8.8-6.5Z"
          fill="#FF6B2C"
          stroke="#161522"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M12 10.5c1.8 1.8 2.8 3.2 2.8 5a2.8 2.8 0 1 1-5.6 0c0-1.8 1-3.2 2.8-5Z"
          fill="#FDE047"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z"
        fill="#C4B5FD"
        stroke="#161522"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="17.5" cy="6.5" r="1.4" fill="#FDE047" />
      <circle cx="20.5" cy="9.5" r="1" fill="#FFFFFF" />
    </svg>
  );
}
