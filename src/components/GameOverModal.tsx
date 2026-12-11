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
  const crySrc = isMeme
    ? activeSkin.artworkSrc!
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

            {isMeme && (
              <svg
                viewBox="0 0 120 120"
                className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
                aria-hidden="true"
              >
                <path
                  d="M36 58 Q20 78 24 102 Q34 96 42 64 Z"
                  fill="#38BDF8"
                  stroke="#0284C7"
                  strokeWidth="2.5"
                />
                <path
                  d="M84 58 Q100 78 96 102 Q86 96 78 64 Z"
                  fill="#38BDF8"
                  stroke="#0284C7"
                  strokeWidth="2.5"
                />
                <circle cx="42" cy="14" r="4.5" fill="#FDE047" stroke="#161522" strokeWidth="1.8" />
                <circle cx="78" cy="12" r="5" fill="#FDE047" stroke="#161522" strokeWidth="1.8" />
                <circle cx="60" cy="6" r="4" fill="#FF6B2C" stroke="#161522" strokeWidth="1.8" />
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
