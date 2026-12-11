import React, { useState } from 'react';
import { Check, Trophy, X } from 'lucide-react';
import { ASSETS } from '../game/types';
import type { LeaderboardEntry } from '../game/types';
import { RealmIcon } from './TitleEmblem';

interface LeaderboardModalProps {
  entries: LeaderboardEntry[];
  playerName: string;
  bestScore: number;
  highestLevel: number;
  onUpdatePlayerName: (name: string) => void;
  onClose: () => void;
}

export function LeaderboardModal({
  entries,
  playerName,
  bestScore,
  highestLevel,
  onUpdatePlayerName,
  onClose,
}: LeaderboardModalProps) {
  const [nameInput, setNameInput] = useState(playerName);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    onUpdatePlayerName(trimmed);
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1400);
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0B0A14]/78 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-title"
    >
      <div className="w-full max-w-md max-h-[88vh] flex flex-col rounded-3xl bg-[#161522] border-2 border-[#383558] shadow-[0_14px_0_#0A0912,0_24px_56px_rgba(0,0,0,0.72)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2B2846]">
          <div className="flex items-center gap-3">
            <img
              src={ASSETS.dragonIcon}
              alt="Dragon Flap emblem"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-xl object-cover border border-[#3D3961]"
            />
            <div>
              <h2
                id="leaderboard-title"
                className="font-display text-2xl font-bold text-white leading-tight"
              >
                Leaderboard
              </h2>
              <p className="text-xs font-semibold text-slate-300">
                Your Best: <span className="text-[#FBBF24] tabular-nums">{bestScore}</span> · Lv.{' '}
                <span className="tabular-nums">{highestLevel}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close leaderboard"
            className="flex items-center justify-center w-10 h-10 rounded-xl bg-[#222036] hover:bg-[#2F2C4A] text-slate-200 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Editable Pilot Name */}
        <form
          onSubmit={handleSaveName}
          className="flex items-center gap-2 px-5 py-3 bg-[#1C1A2C] border-b border-[#2B2846]"
        >
          <label htmlFor="pilot-name-input" className="sr-only">
            Your Flyer Name
          </label>
          <input
            id="pilot-name-input"
            type="text"
            value={nameInput}
            maxLength={18}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Your flyer name"
            className="flex-1 min-w-0 rounded-xl bg-[#12111C] border border-[#343152] px-3 py-2 text-sm font-semibold text-white placeholder:text-slate-500 focus:outline-none focus:border-[#FBBF24]"
          />
          <button
            type="submit"
            className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FF6B2C] hover:bg-[#FF7B42] text-white text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            {savedFeedback ? <Check className="w-4 h-4" /> : null}
            <span>{savedFeedback ? 'Saved' : 'Save Name'}</span>
          </button>
        </form>

        {/* Ranked Scores Table */}
        <div className="flex-1 overflow-y-auto px-4 py-3">
          <div className="grid grid-cols-[2.25rem_1fr_auto_auto] items-center gap-2 px-3 pb-2 text-xs font-semibold text-slate-400">
            <span>#</span>
            <span>Flyer</span>
            <span className="text-right">Level</span>
            <span className="text-right w-14">Score</span>
          </div>

          <ol className="space-y-1.5">
            {entries.slice(0, 8).map((entry, idx) => {
              const rank = idx + 1;
              const rankColor =
                rank === 1
                  ? 'text-[#FBBF24]'
                  : rank === 2
                    ? 'text-slate-200'
                    : rank === 3
                      ? 'text-[#FB923C]'
                      : 'text-slate-400';

              return (
                <li
                  key={entry.id}
                  className={`grid grid-cols-[2.25rem_1fr_auto_auto] items-center gap-2 px-3 py-2.5 rounded-xl border ${
                    entry.isPlayer
                      ? 'bg-[#2A2238] border-[#FF6B2C]/70'
                      : 'bg-[#1D1C2E] border-[#292642]'
                  }`}
                >
                  <span className={`font-display text-lg font-bold tabular-nums ${rankColor}`}>
                    {rank === 1 ? <Trophy className="w-4 h-4 inline -mt-0.5 text-[#FBBF24]" /> : rank}
                  </span>

                  <div className="flex items-center gap-2 min-w-0">
                    <RealmIcon realmId={entry.realmId} className="w-4 h-4 shrink-0" />
                    <span
                      className={`text-sm font-bold truncate ${
                        entry.isPlayer ? 'text-[#FBBF24]' : 'text-white'
                      }`}
                    >
                      {entry.name}
                    </span>
                  </div>

                  <span className="text-xs font-semibold text-slate-300 tabular-nums text-right whitespace-nowrap">
                    Lv. {entry.level}
                  </span>

                  <span className="font-display text-lg font-bold text-white tabular-nums text-right w-14">
                    {entry.score}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Footer Close */}
        <div className="px-5 py-3.5 border-t border-[#2B2846] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-[#222036] hover:bg-[#2F2C4A] text-white font-ui text-sm font-bold border border-[#3B385C] transition-colors cursor-pointer"
          >
            Back to Lobby
          </button>
        </div>
      </div>
    </div>
  );
}
