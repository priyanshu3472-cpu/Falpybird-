import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Lock,
  Play,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ALL_SKINS,
  formatSkinPrice,
  getSkinById,
  isLevelProgressionSkin,
  isMemeSkin,
} from '../game/skins';
import type { CharacterId } from '../game/types';
import { SkinAvatar } from './SkinAvatar';
import { TitleEmblem } from './TitleEmblem';

interface LobbyOverlayProps {
  characterId: CharacterId;
  equippedSkinId: string;
  unlockedSkinIds: string[];
  bestScore: number;
  highestLevel: number;
  soundMuted: boolean;
  socialAlertCount?: number;
  onChangeCharacter: (characterId: CharacterId) => void;
  onEquipSkin: (skinId: string) => void;
  onUnlockFreeSkin: (skinId: string) => void;
  onPreviewLockedSkin: (skinId: string) => void;
  onStart: () => void;
  onOpenMultiplayer: () => void;
  onOpenSkins: () => void;
  onOpenLeaderboard: () => void;
  onToggleSound: () => void;
}

export function LobbyOverlay({
  characterId,
  equippedSkinId,
  unlockedSkinIds,
  bestScore,
  highestLevel,
  soundMuted,
  socialAlertCount = 0,
  onChangeCharacter,
  onEquipSkin,
  onUnlockFreeSkin,
  onPreviewLockedSkin,
  onStart,
  onOpenMultiplayer,
  onOpenSkins,
  onOpenLeaderboard,
  onToggleSound,
}: LobbyOverlayProps) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [previewIndex, setPreviewIndex] = useState(() => {
    const idx = ALL_SKINS.findIndex((s) => s.id === equippedSkinId);
    return idx >= 0 ? idx : 0;
  });
  const swipeStartX = useRef<number | null>(null);

  // Keep Lobby carousel synced whenever user equips a skin from the Skins modal or toggles Girl/Boy
  useEffect(() => {
    const idx = ALL_SKINS.findIndex((s) => s.id === equippedSkinId);
    if (idx >= 0) {
      setPreviewIndex(idx);
    }
  }, [equippedSkinId]);

  const previewSkin = ALL_SKINS[previewIndex] ?? ALL_SKINS[0];
  const isLevelSkin = isLevelProgressionSkin(previewSkin);
  const isPreviewUnlocked =
    unlockedSkinIds.includes(previewSkin.id) ||
    (isLevelSkin && (previewSkin.unlockLevel ?? 1) <= highestLevel);
  const isPreviewLevelLocked = isLevelSkin && !isPreviewUnlocked;
  const isPreviewEquipped = previewSkin.id === equippedSkinId;
  const isPreviewFree = previewSkin.tier === 'free' && !isLevelSkin;
  const isEquippedMeme = isMemeSkin(getSkinById(equippedSkinId));
  const isPreviewMeme = isMemeSkin(previewSkin);

  const stepPreview = (delta: number) => {
    setPreviewIndex((prev) => (prev + delta + ALL_SKINS.length) % ALL_SKINS.length);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: nx * 14, y: ny * 10 });
  };

  const handleHeroPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    swipeStartX.current = e.clientX;
  };

  const handleHeroPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (swipeStartX.current === null) return;
    const dx = e.clientX - swipeStartX.current;
    swipeStartX.current = null;
    if (Math.abs(dx) >= 36) {
      stepPreview(dx < 0 ? 1 : -1);
    }
  };

  const handleEquipOrUnlock = () => {
    if (isPreviewUnlocked) {
      onEquipSkin(previewSkin.id);
    } else if (isPreviewFree) {
      onUnlockFreeSkin(previewSkin.id);
    } else {
      onPreviewLockedSkin(previewSkin.id);
    }
  };

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col items-center justify-between px-4 py-4 sm:py-6 pointer-events-none"
      onPointerMove={handlePointerMove}
    >
      {/* Top Bar: Preserved Original Free Girl/Boy Toggle (top-left) + Sound Toggle (top-right) */}
      <div className="w-full flex items-center justify-between px-1 sm:px-2 pointer-events-none">
        <div
          className="pointer-events-auto flex items-center gap-1 p-1 rounded-2xl bg-[#161522] border-2 border-[#343152] shadow-[0_4px_0_#0A0912]"
          role="group"
          aria-label="Choose character"
        >
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onChangeCharacter('girl');
            }}
            aria-pressed={!isEquippedMeme && characterId === 'girl'}
            className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
              !isEquippedMeme && characterId === 'girl'
                ? 'bg-[#FF6B2C] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Girl
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onChangeCharacter('boy');
            }}
            aria-pressed={!isEquippedMeme && characterId === 'boy'}
            className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
              !isEquippedMeme && characterId === 'boy'
                ? 'bg-[#FF6B2C] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Boy
          </button>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleSound();
          }}
          aria-label={soundMuted ? 'Unmute sound' : 'Mute sound'}
          className="pointer-events-auto flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#161522] border-2 border-[#343152] text-white shadow-[0_4px_0_#0A0912] hover:border-[#FBBF24] active:translate-y-0.5 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
        >
          {soundMuted ? (
            <VolumeX className="w-5 h-5 text-slate-400" />
          ) : (
            <Volume2 className="w-5 h-5 text-[#FBBF24]" />
          )}
        </button>
      </div>

      {/* Center Stage: Title Emblem + Carousel Sticker Hero + Equip Bar + Stats + Actions */}
      <main className="flex flex-col items-center justify-center w-full max-w-md gap-2 sm:gap-2.5 -mt-1 pointer-events-none">
        <TitleEmblem />

        {/* Interactive Sticker Carousel with Left/Right Arrows + Touch Swipe */}
        <div
          className="flex flex-col items-center pointer-events-auto"
          onPointerDown={handleHeroPointerDown}
          onPointerUp={handleHeroPointerUp}
        >
          <div className="flex items-center justify-center gap-3 sm:gap-5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                stepPreview(-1);
              }}
              aria-label="Previous skin"
              className="flex items-center justify-center w-11 h-11 rounded-2xl bg-[#161522]/95 hover:bg-[#24223B] border-2 border-[#383558] hover:border-[#FBBF24] text-white shadow-[0_4px_0_#0A0912] active:translate-y-0.5 transition-all cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
            >
              <ChevronLeft className="w-6 h-6 text-[#FBBF24]" />
            </button>

            <div
              className="relative flex items-center justify-center transition-transform duration-150 ease-out"
              style={{
                transform: `translate3d(${tilt.x}px, ${tilt.y}px, 0)`,
              }}
            >
              <div className="animate-float-bob">
                <SkinAvatar
                  skin={previewSkin}
                  characterId={characterId}
                  sizeClass="w-28 h-28 sm:w-34 sm:h-34"
                  alt={
                    isPreviewMeme
                      ? `${previewSkin.name} meme character skin`
                      : `Cheerful flying ${characterId} dragon chibi hero wearing ${previewSkin.name}`
                  }
                />
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                stepPreview(1);
              }}
              aria-label="Next skin"
              className="flex items-center justify-center w-11 h-11 rounded-2xl bg-[#161522]/95 hover:bg-[#24223B] border-2 border-[#383558] hover:border-[#FBBF24] text-white shadow-[0_4px_0_#0A0912] active:translate-y-0.5 transition-all cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
            >
              <ChevronRight className="w-6 h-6 text-[#FBBF24]" />
            </button>
          </div>

          {/* Direct Equip / Free Unlock / Exclusive Preview Bar right underneath the Sticker */}
          <div className="mt-1.5 flex items-center justify-center gap-2.5 px-3 py-1.5 rounded-2xl bg-[#161522]/95 border-2 border-[#312E4D] shadow-[0_4px_0_rgba(10,9,18,0.65)]">
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-white whitespace-nowrap pl-1">
              {previewSkin.tier === 'exclusive' && (
                <Crown className="w-3.5 h-3.5 text-[#FBBF24] fill-current shrink-0" />
              )}
              {isPreviewMeme && (
                <span className="text-[11px] font-bold text-[#FBBF24]">Meme ·</span>
              )}
              <span data-testid="lobby-preview-skin-name">{previewSkin.name}</span>
              <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                {previewIndex + 1}/{ALL_SKINS.length}
              </span>
            </div>

            <button
              type="button"
              data-testid="lobby-equip-button"
              onClick={(e) => {
                e.currentTarget.blur();
                handleEquipOrUnlock();
              }}
              disabled={isPreviewEquipped}
              className={`flex items-center justify-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                isPreviewEquipped
                  ? 'bg-[#2A2742] text-emerald-400 cursor-default'
                  : isPreviewUnlocked
                    ? 'bg-[#FF6B2C] hover:bg-[#FF7B42] text-white cursor-pointer'
                    : isPreviewFree
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-[#0B1612] cursor-pointer'
                      : 'bg-[#2B2542] hover:bg-[#383056] text-[#FBBF24] border border-[#FBBF24]/45 cursor-pointer'
              }`}
            >
              {isPreviewEquipped ? (
                <>
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                  <span>Equipped</span>
                </>
              ) : isPreviewUnlocked ? (
                <span>Equip</span>
              ) : isPreviewLevelLocked ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Lv. {previewSkin.unlockLevel}</span>
                </>
              ) : isPreviewFree ? (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Unlock Free</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Preview {formatSkinPrice(previewSkin)}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Personal Record Strip (Dark Slate Card #161522) */}
        <div className="w-full max-w-[336px] rounded-2xl bg-[#161522] border-2 border-[#312E4D] px-5 py-2 sm:py-2.5 shadow-[0_6px_0_rgba(10,9,18,0.65)] pointer-events-auto">
          <div className="grid grid-cols-2 divide-x divide-[#2C2947] text-center">
            <div className="pr-3">
              <div className="text-xs font-semibold text-slate-300 tracking-wide">
                Best Score
              </div>
              <div className="font-display text-2xl sm:text-2xl font-bold text-[#FBBF24] tabular-nums leading-tight mt-0.5">
                {bestScore}
              </div>
            </div>
            <div className="pl-3">
              <div className="text-xs font-semibold text-slate-300 tracking-wide">
                Highest Level
              </div>
              <div className="font-display text-2xl sm:text-2xl font-bold text-white tabular-nums leading-tight mt-0.5">
                Lv. {highestLevel}
              </div>
            </div>
          </div>
        </div>

        {/* Action Cluster: Dominant Play CTA + Multiplayer + Skins & Leaderboard Row */}
        <div className="flex flex-col items-center justify-center gap-2 w-full max-w-[336px] pointer-events-auto">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="w-full flex items-center justify-center gap-2.5 px-7 py-3 sm:py-3.5 rounded-2xl bg-[#FF6B2C] hover:bg-[#FF7B42] active:translate-y-1 text-white font-display text-2xl font-bold tracking-wide border-2 border-[#FFE0A3]/35 shadow-[0_6px_0_#B83B0A,0_12px_24px_rgba(12,10,24,0.45)] active:shadow-[0_2px_0_#B83B0A] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
          >
            <Play className="w-6 h-6 fill-current" />
            <span>Play</span>
          </button>

          <button
            type="button"
            data-testid="lobby-multiplayer-button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMultiplayer();
            }}
            className="w-full flex items-center justify-center gap-2 px-5 py-2.5 sm:py-3 rounded-2xl bg-[#272347] hover:bg-[#322D5B] active:translate-y-0.5 text-white font-display text-lg font-bold tracking-wide border-2 border-[#6366F1]/70 hover:border-[#818CF8] shadow-[0_5px_0_#0A0912] active:shadow-[0_2px_0_#0A0912] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
          >
            <Users className="w-5 h-5 text-[#818CF8]" />
            <span>Multiplayer</span>
            {socialAlertCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-400 text-[#0B1612] text-xs font-extrabold leading-none">
                {socialAlertCount}
              </span>
            )}
          </button>

          <div className="grid grid-cols-2 gap-2.5 w-full">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSkins();
              }}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#161522] hover:bg-[#222036] active:translate-y-0.5 text-white font-ui text-sm sm:text-base font-bold border-2 border-[#343152] hover:border-[#FF6B2C] shadow-[0_5px_0_#0A0912] active:shadow-[0_2px_0_#0A0912] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
            >
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-[#FF6B2C]" />
              <span>Skins</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenLeaderboard();
              }}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#161522] hover:bg-[#222036] active:translate-y-0.5 text-white font-ui text-sm sm:text-base font-bold border-2 border-[#343152] hover:border-[#FBBF24] shadow-[0_5px_0_#0A0912] active:shadow-[0_2px_0_#0A0912] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
            >
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-[#FBBF24]" />
              <span>Leaderboard</span>
            </button>
          </div>
        </div>
      </main>

      {/* Bottom Safe Margin: Flat, borderless control hint */}
      <footer className="text-center pointer-events-none">
        <p className="text-xs sm:text-sm font-semibold text-white/95 drop-shadow-[0_2px_4px_rgba(10,8,22,0.85)]">
          Tap or Click · Space / Up Arrow to Flap · P to Pause
        </p>
      </footer>
    </div>
  );
}
