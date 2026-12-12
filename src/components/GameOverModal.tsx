import React, { useState } from 'react';
import { Home, RotateCcw, Trophy } from 'lucide-react';
import { isMemeSkin } from '../game/skins';
import type { DragonSkin } from '../game/skins';
import { ASSETS } from '../game/types';
import type { CharacterId, RunSnapshot } from '../game/types';

interface GameOverModalProps {
  snapshot: RunSnapshot;
  characterId: CharacterId;
  activeSkin: DragonSkin;
  onPlayAgain: () => void;
  onLobby: () => void;
}

export function GameOverModal({
  snapshot,
  characterId,
  activeSkin,
  onPlayAgain,
  onLobby,
}: GameOverModalProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const isMeme = isMemeSkin(activeSkin) && Boolean(activeSkin.artworkSrc);
  const hasDedicatedCryArt = Boolean(isMeme && activeSkin.cryArtworkSrc);
  const crySrc = isMeme
    ? activeSkin.cryArtworkSrc || activeSkin.artworkSrc!
    : characterId === 'boy'
      ? ASSETS.boyCrySticker
      : ASSETS.crySticker;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0B0A14]/76 px-4 pt-12 pb-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-heading"
    >
      <div className="relative w-full max-w-md rounded-3xl bg-[#161522] border-2 border-[#3A365C] px-6 pt-20 sm:pt-24 pb-6 shadow-[0_14px_0_#090812,0_28px_60px_rgba(0,0,0,0.72)] text-center mt-8">
        {/* Oversized Funny Crying Chibi or Meme Sticker bursting playfully over the top */}
        <div className="absolute -top-24 sm:-top-28 left-1/2 -translate-x-1/2 w-40 h-40 sm:w-48 sm:h-48 pointer-events-none select-none">
          <div className="relative w-full h-full animate-cry-wobble">
            {!imgFailed ? (
              <img
                src={crySrc}
                data-testid="gameover-cry-img"
                alt={
                  isMeme
                    ? `Crying ${activeSkin.name} meme character after crashing`
                    : `Dramatic crying ${characterId} dragon chibi with waterfall tears`
                }
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.55)]"
                draggable={false}
              />
            ) : (
              <div className="w-32 h-32 mx-auto mt-4 rounded-full bg-[#38BDF8] border-4 border-white flex items-center justify-center font-display text-3xl font-bold text-[#161522]">
                T_T
              </div>
            )}

            {isMeme && !hasDedicatedCryArt && (
              <svg
                viewBox="0 0 120 120"
                data-testid="meme-cry-svg-overlay"
                className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
                aria-hidden="true"
              >
                {/* Anime blue forehead gloom lines */}
                <g stroke="#38BDF8" strokeWidth="2.8" strokeLinecap="round" opacity="0.88">
                  <line x1="42" y1="22" x2="42" y2="34" />
                  <line x1="51" y1="20" x2="51" y2="33" />
                  <line x1="60" y1="19" x2="60" y2="32" />
                  <line x1="69" y1="20" x2="69" y2="33" />
                  <line x1="78" y1="22" x2="78" y2="34" />
                </g>

                {/* Thick twin cyan-blue waterfall tear streams + glossy shine streaks */}
                <path
                  d="M42 54 Q18 76 22 114 Q34 118 40 108 Q38 82 47 58 Z"
                  fill="#38BDF8"
                  stroke="#0369A1"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <path
                  d="M39 62 Q28 82 30 105"
                  fill="none"
                  stroke="#E0F2FE"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                <path
                  d="M78 54 Q102 76 98 114 Q86 118 80 108 Q82 82 73 58 Z"
                  fill="#38BDF8"
                  stroke="#0369A1"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <path
                  d="M81 62 Q92 82 90 105"
                  fill="none"
                  stroke="#E0F2FE"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />

                {/* Sparkling watery crying eye pools + sad eyebrows */}
                <ellipse
                  cx="43"
                  cy="51"
                  rx="11"
                  ry="8"
                  fill="#E0F2FE"
                  stroke="#0284C7"
                  strokeWidth="2.6"
                />
                <ellipse cx="43" cy="53" rx="8" ry="4.5" fill="#0EA5E9" />
                <circle cx="40" cy="49" r="3" fill="#FFFFFF" />
                <line x1="33" y1="44" x2="51" y2="40" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" />

                <ellipse
                  cx="77"
                  cy="51"
                  rx="11"
                  ry="8"
                  fill="#E0F2FE"
                  stroke="#0284C7"
                  strokeWidth="2.6"
                />
                <ellipse cx="77" cy="53" rx="8" ry="4.5" fill="#0EA5E9" />
                <circle cx="74" cy="49" r="3" fill="#FFFFFF" />
                <line x1="87" y1="44" x2="69" y2="40" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" />

                {/* Quivering sad mouth */}
                <path
                  d="M50 72 Q55 66 60 71 Q65 66 70 72"
                  fill="none"
                  stroke="#0F172A"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Splashing teardrops */}
                <circle cx="14" cy="108" r="4.5" fill="#7DD3FC" stroke="#0284C7" strokeWidth="2" />
                <circle cx="106" cy="108" r="4.5" fill="#7DD3FC" stroke="#0284C7" strokeWidth="2" />
                <circle cx="17" cy="94" r="3" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.6" />
                <circle cx="103" cy="94" r="3" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.6" />

                {/* Orbiting comic dizzy stars */}
                <polygon
                  points="36,6 38.5,12 45,12.5 40,16.5 41.5,23 36,19.5 30.5,23 32,16.5 27,12.5 33.5,12"
                  fill="#FDE047"
                  stroke="#161522"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <polygon
                  points="84,4 86.5,10 93,10.5 88,14.5 89.5,21 84,17.5 78.5,21 80,14.5 75,10.5 81.5,10"
                  fill="#FDE047"
                  stroke="#161522"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <circle cx="60" cy="4" r="4.2" fill="#FF6B2C" stroke="#161522" strokeWidth="1.8" />
              </svg>
            )}
          </div>
        </div>

        {/* New Best Trophy Callout */}
        {snapshot.isNewBest && (
          <div className="inline-flex items-center justify-center gap-1.5 text-[#FBBF24] font-display text-base font-bold tracking-wide mb-1">
            <Trophy className="w-4 h-4 fill-current" />
            <span>New Personal Best!</span>
          </div>
        )}

        <h2
          id="gameover-heading"
          className="font-display text-3xl sm:text-4xl font-bold text-white tracking-wide leading-tight"
        >
          Game Over
        </h2>

        {/* Rotating Funny Hinglish Caption */}
        <p
          data-testid="gameover-caption"
          className="font-ui text-base sm:text-lg font-bold text-[#FF9966] mt-2 leading-snug text-balance"
        >
          “{snapshot.caption}”
        </p>

        {snapshot.newlyUnlockedSkinNames && snapshot.newlyUnlockedSkinNames.length > 0 && (
          <div className="mt-3 rounded-xl bg-emerald-500/15 border border-emerald-400/50 px-3.5 py-2 text-xs sm:text-sm font-bold text-emerald-300">
            New Skin Unlocked: {snapshot.newlyUnlockedSkinNames.join(', ')}!
          </div>
        )}

        {/* Clean 3-Stat Breakdown with Tabular Numerals */}
        <div className="grid grid-cols-3 divide-x divide-[#2C2947] rounded-2xl bg-[#1F1E30] border border-[#312E4D] py-3.5 px-2 mt-5">
          <div className="px-1">
            <div className="text-xs font-semibold text-slate-300">Score</div>
            <div
              data-testid="gameover-score"
              className="font-display text-2xl sm:text-3xl font-bold text-white tabular-nums mt-0.5"
            >
              {snapshot.score}
            </div>
          </div>

          <div className="px-1">
            <div className="text-xs font-semibold text-slate-300">Level</div>
            <div className="font-display text-2xl sm:text-3xl font-bold text-[#FF6B2C] tabular-nums mt-0.5">
              {snapshot.level}
            </div>
            <div className="text-[11px] font-medium text-slate-400 truncate">
              {snapshot.realmName}
            </div>
          </div>

          <div className="px-1">
            <div className="text-xs font-semibold text-slate-300">Best</div>
            <div className="font-display text-2xl sm:text-3xl font-bold text-[#FBBF24] tabular-nums mt-0.5 flex items-center justify-center gap-1">
              <span>{snapshot.bestScore}</span>
            </div>
          </div>
        </div>

        {/* Instant Play Again & Lobby Actions */}
        <div className="flex flex-col sm:flex-row items-center gap-3 mt-6">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onPlayAgain();
            }}
            className="w-full sm:flex-1 flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#FF6B2C] hover:bg-[#FF7B42] active:translate-y-0.5 text-white font-display text-xl font-bold border-2 border-[#FFE0A3]/35 shadow-[0_5px_0_#B83B0A] active:shadow-[0_2px_0_#B83B0A] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
          >
            <RotateCcw className="w-5 h-5" />
            <span>Play Again</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onLobby();
            }}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-[#222036] hover:bg-[#2C2947] active:translate-y-0.5 text-white font-ui text-base font-bold border-2 border-[#343152] hover:border-[#FBBF24] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
          >
            <Home className="w-5 h-5 text-slate-300" />
            <span>Lobby</span>
          </button>
        </div>
      </div>
    </div>
  );
}
