import React, { useEffect, useState } from 'react';
import { getSkinPreviewArtwork, isMemeSkin } from '../game/skins';
import type { DragonSkin } from '../game/skins';
import type { CharacterId } from '../game/types';

interface SkinAvatarProps {
  skin: DragonSkin;
  characterId?: CharacterId;
  sizeClass?: string;
  alt?: string;
}

function SkinAccessorySvg({ skin }: { skin: DragonSkin }) {
  if (skin.accessory === 'none' || isMemeSkin(skin)) return null;

  return (
    <svg
      viewBox="-50 -58 100 100"
      className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
      aria-hidden="true"
    >
      {skin.accessory === 'cloud' && (
        <g fill="#FFFFFF" stroke="#38BDF8" strokeWidth="2.4">
          <circle cx="-9" cy="-35" r="7.5" />
          <circle cx="0" cy="-39" r="9.5" />
          <circle cx="10" cy="-35" r="7.5" />
        </g>
      )}

      {skin.accessory === 'flower' && (
        <g transform="translate(17, -25)">
          {[0, 72, 144, 216, 288].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <circle
                key={deg}
                cx={Math.cos(rad) * 5.8}
                cy={Math.sin(rad) * 5.8}
                r="4.8"
                fill="#F472B6"
                stroke="#161522"
                strokeWidth="1.8"
              />
            );
          })}
          <circle cx="0" cy="0" r="3.8" fill="#FDE047" />
        </g>
      )}

      {skin.accessory === 'jade-horns' && (
        <g fill="#34D399" stroke="#064E3B" strokeWidth="2.4" strokeLinejoin="round">
          <path d="M-15 -29 Q-25 -46 -12 -47 Q-9 -38 -7 -30 Z" />
          <path d="M15 -29 Q25 -46 12 -47 Q9 -38 7 -30 Z" />
        </g>
      )}

      {skin.accessory === 'shades' && (
        <g>
          <rect
            x="-18"
            y="-10"
            width="15"
            height="9.5"
            rx="2.6"
            fill="#12111C"
            stroke="#FBBF24"
            strokeWidth="2"
          />
          <rect
            x="3"
            y="-10"
            width="15"
            height="9.5"
            rx="2.6"
            fill="#12111C"
            stroke="#FBBF24"
            strokeWidth="2"
          />
          <line x1="-3" y1="-6.5" x2="3" y2="-6.5" stroke="#FBBF24" strokeWidth="2.2" />
          <line x1="-14.5" y1="-8" x2="-11" y2="-3" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="1.8" />
          <line x1="6.5" y1="-8" x2="10" y2="-3" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="1.8" />
        </g>
      )}

      {skin.accessory === 'crescent' && (
        <g transform="translate(0, -40)">
          <path
            d="M4 -8 A9 9 0 1 0 7 7 A6.5 6.5 0 1 1 4 -8 Z"
            fill="#FDE68A"
            stroke="#4C1D95"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="11" cy="-5" r="2" fill="#FFFFFF" />
        </g>
      )}

      {skin.accessory === 'royal-crown' && (
        <g>
          <path
            d="M-17 -28 L-19 -44 L-8 -36 L0 -49 L8 -36 L19 -44 L17 -28 Z"
            fill="#FBBF24"
            stroke="#161522"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="0" cy="-34" r="3.4" fill="#EF4444" />
          <circle cx="-10" cy="-33" r="2.2" fill="#38BDF8" />
          <circle cx="10" cy="-33" r="2.2" fill="#38BDF8" />
        </g>
      )}

      {skin.accessory === 'phoenix-horns' && (
        <g>
          <path
            d="M-17 -27 Q-31 -46 -13 -50 Q-11 -38 -7 -30 Z"
            fill="#FF6B2C"
            stroke="#161522"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M17 -27 Q31 -46 13 -50 Q11 -38 7 -30 Z"
            fill="#FF6B2C"
            stroke="#161522"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M0 -44 Q7 -35 0 -29 Q-7 -35 0 -44 Z" fill="#FDE047" />
        </g>
      )}

      {skin.accessory === 'ice-tiara' && (
        <g>
          <path
            d="M-18 -28 L-13 -42 L-6 -35 L0 -50 L6 -35 L13 -42 L18 -28 Z"
            fill="#67E8F9"
            stroke="#0E7490"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <polygon points="0,-42 4,-35 0,-30 -4,-35" fill="#FFFFFF" />
        </g>
      )}

      {skin.accessory === 'cosmic-halo' && (
        <g transform="translate(0, -41)">
          <ellipse
            cx="0"
            cy="0"
            rx="20"
            ry="6"
            fill="none"
            stroke="#FDE047"
            strokeWidth="3.2"
          />
          <ellipse
            cx="0"
            cy="0"
            rx="24"
            ry="8"
            fill="none"
            stroke="#C084FC"
            strokeWidth="1.6"
            strokeDasharray="4 4"
          />
          <circle cx="18" cy="-4" r="3" fill="#FFFFFF" />
          <circle cx="-17" cy="4" r="2.2" fill="#38BDF8" />
        </g>
      )}
    </svg>
  );
}

export function SkinAvatar({
  skin,
  characterId = 'girl',
  sizeClass = 'w-24 h-24',
  alt,
}: SkinAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const stickerSrc = getSkinPreviewArtwork(skin, characterId);
  const meme = isMemeSkin(skin);

  useEffect(() => {
    setImgFailed(false);
  }, [stickerSrc]);

  return (
    <div className={`relative flex items-center justify-center select-none ${sizeClass}`}>
      {/* Soft radial aura matched to skin */}
      <div
        className="absolute inset-1 rounded-full pointer-events-none"
        style={{
          background: `radial-gradient(circle, ${skin.auraColor}55 0%, ${skin.auraSecondary}22 58%, transparent 74%)`,
        }}
      />

      {/* Subtle dashed celestial halo ring for exclusive skins */}
      {skin.tier === 'exclusive' && (
        <div
          className="absolute inset-0.5 rounded-full border-2 border-dashed pointer-events-none opacity-65"
          style={{ borderColor: skin.auraSecondary }}
        />
      )}

      {!imgFailed ? (
        <img
          src={stickerSrc}
          alt={
            alt ??
            (meme
              ? `${skin.name} meme character skin`
              : `${skin.name} ${characterId} dragon chibi skin`)
          }
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`relative object-contain ${
            meme ? 'w-[92%] h-[92%]' : 'w-[88%] h-[88%]'
          }`}
          draggable={false}
        />
      ) : (
        <div
          className="relative w-3/4 h-3/4 rounded-full border-4 border-white flex items-center justify-center font-display text-lg font-bold text-white"
          style={{ backgroundColor: skin.auraColor }}
        >
          {skin.name.slice(0, 2).toUpperCase()}
        </div>
      )}

      <SkinAccessorySvg skin={skin} />
    </div>
  );
}
