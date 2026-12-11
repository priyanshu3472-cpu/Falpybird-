import React from 'react';
import { Home, Play, RotateCcw } from 'lucide-react';

interface PauseModalProps {
  score: number;
  level: number;
  realmName: string;
  onResume: () => void;
  onRestart: () => void;
  onLobby: () => void;
}

export function PauseModal({
  score,
  level,
  realmName,
  onResume,
  onRestart,
  onLobby,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0B0A14]/72 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="w-full max-w-sm rounded-3xl bg-[#161522] border-2 border-[#383558] p-6 shadow-[0_12px_0_#0A0912,0_24px_48px_rgba(0,0,0,0.65)] text-center">
        <h2
          id="pause-title"
          className="font-display text-3xl font-bold text-white tracking-wide"
        >
          Paused
        </h2>
        <p className="text-sm font-semibold text-slate-300 mt-1">
          Score <span className="text-[#FBBF24] tabular-nums">{score}</span>
          <span className="mx-2 text-slate-500" aria-hidden="true">
            ·
          </span>
          Lv. <span className="tabular-nums">{level}</span> {realmName}
        </p>

        <div className="flex flex-col gap-3 mt-6">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#FF6B2C] hover:bg-[#FF7B42] active:translate-y-0.5 text-white font-display text-xl font-bold shadow-[0_5px_0_#B83B0A] active:shadow-[0_2px_0_#B83B0A] transition-all whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Resume</span>
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#222036] hover:bg-[#2C2947] text-white font-ui text-sm font-bold border border-[#3B385C] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
            >
              <RotateCcw className="w-4 h-4 text-[#FBBF24]" />
              <span>Restart</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onLobby();
              }}
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#222036] hover:bg-[#2C2947] text-white font-ui text-sm font-bold border border-[#3B385C] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
            >
              <Home className="w-4 h-4 text-slate-300" />
              <span>Lobby</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
