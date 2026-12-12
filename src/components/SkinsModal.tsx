import React, { useState } from 'react';
import { Award, Check, Crown, Eye, Lock, Sparkles, X } from 'lucide-react';
import {
  buildSkinCatalog,
  DRAGON_SKINS,
  formatSkinPrice,
  getSkinById,
  isMemeSkin,
  MEME_SKINS,
} from '../game/skins';
import type { SkinCatalogItem, SkinCategory } from '../game/skins';
import type { CharacterId } from '../game/types';
import { SkinAvatar } from './SkinAvatar';

type MemeFilter = 'all' | 'free' | 'exclusive';
type DragonFilter = 'all' | 'unlocked' | 'locked';

interface SkinsModalProps {
  characterId: CharacterId;
  equippedSkinId: string;
  unlockedSkinIds: string[];
  highestLevel: number;
  initialPreviewSkinId?: string | null;
  onChangeCharacter: (characterId: CharacterId) => void;
  onEquipSkin: (skinId: string) => void;
  onUnlockFreeSkin: (skinId: string) => void;
  onClose: () => void;
}

export function SkinsModal({
  characterId,
  equippedSkinId,
  unlockedSkinIds,
  highestLevel,
  initialPreviewSkinId = null,
  onChangeCharacter,
  onEquipSkin,
  onUnlockFreeSkin,
  onClose,
}: SkinsModalProps) {
  const [activeCollection, setActiveCollection] = useState<SkinCategory>(() => {
    if (initialPreviewSkinId) {
      return isMemeSkin(getSkinById(initialPreviewSkinId)) ? 'meme' : 'dragon';
    }
    return isMemeSkin(getSkinById(equippedSkinId)) ? 'meme' : 'dragon';
  });
  const [memeFilter, setMemeFilter] = useState<MemeFilter>('all');
  const [dragonFilter, setDragonFilter] = useState<DragonFilter>('all');
  const [previewSkinId, setPreviewSkinId] = useState<string | null>(initialPreviewSkinId);

  const catalog = buildSkinCatalog(unlockedSkinIds, equippedSkinId, characterId, highestLevel);
  const collectionItems = catalog.filter((item) => item.category === activeCollection);

  const freeMemeCount = collectionItems.filter((item) => item.isFree).length;
  const exclusiveMemeCount = collectionItems.filter((item) => item.isExclusive).length;
  const ownedInCollection = collectionItems.filter((item) => item.isOwned).length;
  const lockedInCollection = collectionItems.length - ownedInCollection;

  const visibleItems = collectionItems.filter((item) => {
    if (activeCollection === 'dragon') {
      if (dragonFilter === 'unlocked') return item.isOwned;
      if (dragonFilter === 'locked') return !item.isOwned;
      return true;
    }
    if (memeFilter === 'all') return true;
    return item.tier === memeFilter;
  });

  const previewItem: SkinCatalogItem | null = previewSkinId
    ? catalog.find((item) => item.id === previewSkinId) ?? null
    : null;

  const handlePrimaryAction = (item: SkinCatalogItem) => {
    if (item.isEquipped) return;
    if (item.isOwned) {
      onEquipSkin(item.id);
      return;
    }
    if (item.isFree) {
      onUnlockFreeSkin(item.id);
      return;
    }
    // Level-locked character skin or exclusive locked meme skin: open Preview
    setPreviewSkinId(item.id);
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0B0A14]/82 px-3 sm:px-4 py-4 sm:py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="skins-modal-title"
    >
      <div className="relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-3xl bg-[#161522] border-2 border-[#383558] shadow-[0_14px_0_#0A0912,0_24px_56px_rgba(0,0,0,0.75)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#2B2846]">
          <div>
            <h2
              id="skins-modal-title"
              className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight"
            >
              {activeCollection === 'meme' ? 'Meme Skins Collection' : 'Character Skins'}
            </h2>
            {activeCollection === 'dragon' ? (
              <p className="text-xs sm:text-sm font-semibold text-slate-300 mt-0.5">
                <span className="text-emerald-400">Level-Up Unlocks</span>
                <span className="mx-1.5 text-slate-500" aria-hidden="true">
                  ·
                </span>
                <span>
                  Best <strong className="text-[#FBBF24]">Lv. {highestLevel}</strong>
                </span>
                <span className="mx-1.5 text-slate-500" aria-hidden="true">
                  ·
                </span>
                <span className="tabular-nums">
                  {ownedInCollection}/{collectionItems.length} Unlocked
                </span>
              </p>
            ) : (
              <p className="text-xs sm:text-sm font-semibold text-slate-300 mt-0.5">
                <span>{collectionItems.length} Skins</span>
                <span className="mx-1.5 text-slate-500" aria-hidden="true">
                  ·
                </span>
                <span className="text-emerald-400">{freeMemeCount} Free</span>
                <span className="mx-1.5 text-slate-500" aria-hidden="true">
                  ·
                </span>
                <span className="text-[#FBBF24]">{exclusiveMemeCount} Exclusive</span>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close skins shop"
            className="flex items-center justify-center w-11 h-11 rounded-xl bg-[#222036] hover:bg-[#2F2C4A] text-slate-200 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Separate Top-Level Collection Tabs: Character Skins (Level-Up Unlocks) vs. Meme Skins (Free + Exclusive) */}
        <div
          className="flex items-center gap-2 px-5 pt-3 pb-2.5 bg-[#191828] border-b border-[#2B2846]"
          role="tablist"
          aria-label="Skin collections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCollection === 'dragon'}
            data-testid="collection-tab-dragon"
            onClick={() => {
              setActiveCollection('dragon');
              setDragonFilter('all');
            }}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer border ${
              activeCollection === 'dragon'
                ? 'bg-[#FF6B2C] text-white border-[#FFE0A3]/30 shadow-sm'
                : 'bg-[#12111C] text-slate-300 border-[#2C2947] hover:text-white'
            }`}
          >
            Character Skins ({DRAGON_SKINS.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeCollection === 'meme'}
            data-testid="collection-tab-meme"
            onClick={() => {
              setActiveCollection('meme');
              setMemeFilter('all');
            }}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer border ${
              activeCollection === 'meme'
                ? 'bg-[#FF6B2C] text-white border-[#FFE0A3]/30 shadow-sm'
                : 'bg-[#12111C] text-slate-300 border-[#2C2947] hover:text-white'
            }`}
          >
            Meme Skins ({MEME_SKINS.length})
          </button>
        </div>

        {/* Filter + Preserved Girl/Boy Free Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3 bg-[#1B1A2B] border-b border-[#2B2846]">
          {activeCollection === 'dragon' ? (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#12111C] border border-[#2C2947]">
              {(
                [
                  { id: 'all', label: `All (${collectionItems.length})` },
                  { id: 'unlocked', label: `Unlocked (${ownedInCollection})` },
                  { id: 'locked', label: `Level Locked (${lockedInCollection})` },
                ] as const
              ).map((tab) => {
                const active = dragonFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDragonFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FF6B2C] text-white shadow-sm'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#12111C] border border-[#2C2947]">
              {(
                [
                  { id: 'all', label: `All (${collectionItems.length})` },
                  { id: 'free', label: `Free (${freeMemeCount})` },
                  { id: 'exclusive', label: `Exclusive (${exclusiveMemeCount})` },
                ] as const
              ).map((tab) => {
                const active = memeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMemeFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FF6B2C] text-white shadow-sm'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-2.5">
            {activeCollection === 'dragon' ? (
              <div
                className="flex items-center gap-1 p-1 rounded-xl bg-[#12111C] border border-[#2C2947]"
                role="group"
                aria-label="Free original character switcher"
              >
                <button
                  type="button"
                  onClick={() => onChangeCharacter('girl')}
                  aria-pressed={characterId === 'girl'}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    characterId === 'girl'
                      ? 'bg-[#FBBF24] text-[#161522]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Girl · Free
                </button>
                <button
                  type="button"
                  onClick={() => onChangeCharacter('boy')}
                  aria-pressed={characterId === 'boy'}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    characterId === 'boy'
                      ? 'bg-[#FBBF24] text-[#161522]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Boy · Free
                </button>
              </div>
            ) : (
              <span className="text-xs font-semibold text-slate-300">
                Original Girl &amp; Boy unlock by level in Character Skins
              </span>
            )}
          </div>
        </div>

        {/* Skins Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div
            className={`grid gap-3 ${
              activeCollection === 'meme'
                ? 'grid-cols-2 sm:grid-cols-4'
                : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5'
            }`}
          >
            {visibleItems.map((item) => {
              const { skin, isOwned, isEquipped, isExclusive, isFree, isLevelLocked, unlockLevel } =
                item;

              return (
                <div
                  key={item.id}
                  data-testid={`skin-card-${item.id}`}
                  className={`flex flex-col justify-between rounded-2xl p-3 border-2 transition-colors ${
                    isEquipped
                      ? 'bg-[#26223B] border-[#FF6B2C]'
                      : isExclusive
                        ? 'bg-[#201C33] border-[#FBBF24]/55'
                        : isLevelLocked
                          ? 'bg-[#191829] border-[#2C2947]'
                          : 'bg-[#1D1C2E] border-[#2D2A4A]'
                  }`}
                >
                  <div>
                    {/* Quiet tier/level/price metadata line */}
                    <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                      {activeCollection === 'dragon' ? (
                        <>
                          <span
                            className={`flex items-center gap-1 tabular-nums ${
                              isOwned ? 'text-emerald-400' : 'text-[#FBBF24]'
                            }`}
                          >
                            <Award className="w-3.5 h-3.5" />
                            <span>Lv. {unlockLevel ?? 1}</span>
                          </span>
                          <span
                            className={isOwned ? 'text-emerald-400' : 'text-slate-400'}
                          >
                            {isOwned ? 'Unlocked' : 'Locked'}
                          </span>
                        </>
                      ) : (
                        <>
                          <span
                            className={
                              isExclusive
                                ? 'text-[#FBBF24] flex items-center gap-1'
                                : 'text-emerald-400'
                            }
                          >
                            {isExclusive ? <Crown className="w-3.5 h-3.5 fill-current" /> : null}
                            <span>{isExclusive ? 'Exclusive' : 'Free'}</span>
                          </span>
                          <span
                            className={`tabular-nums ${
                              isExclusive ? 'text-[#FBBF24]' : 'text-slate-300'
                            }`}
                          >
                            {isExclusive ? formatSkinPrice(skin) : isOwned ? 'Owned' : '$0.00'}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Clickable Live Artwork Preview */}
                    <button
                      type="button"
                      onClick={() => setPreviewSkinId(item.id)}
                      aria-label={`Preview ${skin.name}`}
                      className="w-full flex items-center justify-center my-1.5 rounded-xl py-1 hover:bg-white/5 transition-colors cursor-pointer relative group"
                    >
                      <div className={isLevelLocked ? 'opacity-70' : ''}>
                        <SkinAvatar
                          skin={skin}
                          characterId={characterId}
                          sizeClass={
                            activeCollection === 'meme'
                              ? 'w-22 h-22 sm:w-24 sm:h-24'
                              : 'w-20 h-20 sm:w-22 sm:h-22'
                          }
                        />
                      </div>
                      <span className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-lg bg-[#161522]/90 text-slate-200">
                        <Eye className="w-3.5 h-3.5" />
                      </span>
                    </button>

                    {/* Name & Tagline */}
                    <div className="text-center mt-1">
                      <h3 className="font-display text-sm sm:text-base font-bold text-white leading-tight truncate">
                        {skin.name}
                      </h3>
                      <p className="text-[11px] font-medium text-slate-400 leading-snug mt-0.5 line-clamp-2 min-h-[2rem]">
                        {skin.tagline}
                      </p>
                    </div>
                  </div>

                  {/* Primary Action CTA */}
                  <button
                    type="button"
                    onClick={() => handlePrimaryAction(item)}
                    aria-label={
                      isEquipped
                        ? `${skin.name} equipped`
                        : isOwned
                          ? `Equip ${skin.name}`
                          : isLevelLocked
                            ? `${skin.name} unlocks at Level ${unlockLevel}`
                            : isFree
                              ? `Unlock ${skin.name} for free`
                              : `Preview exclusive ${skin.name} (${formatSkinPrice(skin)})`
                    }
                    className={`mt-2.5 w-full flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                      isEquipped
                        ? 'bg-[#FF6B2C] text-white cursor-default'
                        : isOwned
                          ? 'bg-[#2C2947] hover:bg-[#39355C] text-white cursor-pointer'
                          : isLevelLocked
                            ? 'bg-[#222036] hover:bg-[#2C2947] text-[#FBBF24] border border-[#3C3760] cursor-pointer'
                            : isFree
                              ? 'bg-emerald-500 hover:bg-emerald-400 text-[#0B1612] cursor-pointer'
                              : 'bg-[#2B2542] hover:bg-[#383056] text-[#FBBF24] border border-[#FBBF24]/45 cursor-pointer'
                    }`}
                  >
                    {isEquipped ? (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        <span>Equipped</span>
                      </>
                    ) : isOwned ? (
                      <span>Equip</span>
                    ) : isLevelLocked ? (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>Unlock Lv. {unlockLevel}</span>
                      </>
                    ) : isFree ? (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Unlock Free</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>Preview · {formatSkinPrice(skin)}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#2B2846] flex items-center justify-between gap-3 bg-[#161522]">
          <p className="text-xs font-medium text-slate-400">
            {activeCollection === 'meme'
              ? 'Meme Skins feature full standalone meme characters. Exclusive skins stay locked until payments launch.'
              : 'Girl & Boy are always free. Level up in gameplay to automatically unlock Royal Princess, Inferno Phoenix & more!'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#222036] hover:bg-[#2F2C4A] text-white text-sm font-bold border border-[#3B385C] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>

        {/* Skin Preview Drawer */}
        {previewItem && (
          <div
            className="absolute inset-0 z-10 flex items-center justify-center bg-[#0A0912]/88 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="skin-preview-title"
          >
            <div
              className={`w-full max-w-sm rounded-3xl bg-[#1C1A2E] border-2 p-6 shadow-[0_12px_0_#0A0912] text-center ${
                previewItem.isExclusive || previewItem.isLevelLocked
                  ? 'border-[#FBBF24]'
                  : 'border-[#FF6B2C]'
              }`}
            >
              <div
                className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                  previewItem.isExclusive || previewItem.isLevelLocked
                    ? 'text-[#FBBF24]'
                    : 'text-emerald-400'
                }`}
              >
                {previewItem.isExclusive ? (
                  <Crown className="w-4 h-4 fill-current" />
                ) : previewItem.category === 'dragon' ? (
                  <Award className="w-4 h-4" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>
                  {previewItem.category === 'meme'
                    ? `Meme Skin · ${
                        previewItem.isExclusive
                          ? `Exclusive ${formatSkinPrice(previewItem.skin)}`
                          : 'Free'
                      }`
                    : `Character Skin · Level ${previewItem.unlockLevel ?? 1} Unlock`}
                </span>
              </div>

              <div className="flex justify-center my-4">
                <div className="animate-float-bob">
                  <SkinAvatar
                    skin={previewItem.skin}
                    characterId={characterId}
                    sizeClass="w-36 h-36"
                  />
                </div>
              </div>

              <h3
                id="skin-preview-title"
                className="font-display text-2xl font-bold text-white"
              >
                {previewItem.name}
              </h3>
              <p className="text-sm font-medium text-slate-300 mt-1">
                {previewItem.skin.tagline}
              </p>

              {/* Spark Trail Swatch Preview */}
              <div className="flex items-center justify-center gap-2 mt-4">
                <span className="text-xs font-semibold text-slate-400">Spark Trail:</span>
                {previewItem.skin.trailColors.map((hex, idx) => (
                  <span
                    key={idx}
                    className="w-4 h-4 rounded-full border border-white/30"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>

              {previewItem.isLevelLocked && (
                <div
                  data-testid="level-locked-notice"
                  className="mt-4 bg-[#141322] border border-[#2F2B4C] rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-300"
                >
                  Reach <strong className="text-[#FBBF24]">Level {previewItem.unlockLevel}</strong>{' '}
                  in Dragon Flap to unlock automatically!
                  <div className="mt-1.5 text-[11px] font-bold text-slate-400 tabular-nums">
                    Your Best: Lv. {highestLevel} / Lv. {previewItem.unlockLevel}
                  </div>
                </div>
              )}

              {!previewItem.isOwned && previewItem.isExclusive && (
                <p
                  data-testid="exclusive-locked-notice"
                  className="text-xs font-medium text-slate-300 mt-4 leading-relaxed bg-[#141322] border border-[#2F2B4C] rounded-xl px-3.5 py-2.5"
                >
                  Exclusive skin ({formatSkinPrice(previewItem.skin)} USD). Locked until secure
                  payment checkout is integrated—no payment is charged right now.
                </p>
              )}

              <div className="flex flex-col gap-2.5 mt-5">
                {previewItem.isEquipped ? (
                  <button
                    type="button"
                    disabled
                    className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-2xl bg-[#2A2742] text-emerald-400 font-display text-lg font-bold cursor-default"
                  >
                    <Check className="w-5 h-5 stroke-[3]" />
                    <span>Currently Equipped</span>
                  </button>
                ) : previewItem.isOwned ? (
                  <button
                    type="button"
                    onClick={() => {
                      onEquipSkin(previewItem.id);
                      setPreviewSkinId(null);
                    }}
                    className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-2xl bg-[#FF6B2C] hover:bg-[#FF7B42] active:translate-y-0.5 text-white font-display text-lg font-bold shadow-[0_4px_0_#B83B0A] transition-all cursor-pointer"
                  >
                    <span>Equip Skin</span>
                  </button>
                ) : previewItem.isLevelLocked ? (
                  <button
                    type="button"
                    disabled
                    data-testid="level-locked-button"
                    className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-2xl bg-[#27233D] text-[#FBBF24] border border-[#FBBF24]/40 font-display text-base font-bold cursor-not-allowed opacity-90"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Unlocks at Level {previewItem.unlockLevel}</span>
                  </button>
                ) : previewItem.isFree ? (
                  <button
                    type="button"
                    onClick={() => {
                      onUnlockFreeSkin(previewItem.id);
                      setPreviewSkinId(null);
                    }}
                    className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:translate-y-0.5 text-[#0B1612] font-display text-lg font-bold shadow-[0_4px_0_#047857] transition-all cursor-pointer"
                  >
                    <Sparkles className="w-5 h-5" />
                    <span>Unlock Free &amp; Equip</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    data-testid="exclusive-locked-button"
                    className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-2xl bg-[#27233D] text-[#FBBF24] border border-[#FBBF24]/45 font-display text-base font-bold cursor-not-allowed opacity-90"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Locked · {formatSkinPrice(previewItem.skin)} (Coming Soon)</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setPreviewSkinId(null)}
                  className="w-full py-2.5 rounded-xl bg-[#272440] hover:bg-[#343154] text-slate-200 text-sm font-bold transition-colors cursor-pointer"
                >
                  Close Preview
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
