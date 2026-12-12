import React from 'react';
import { LogOut, Mic, MicOff, Pause, Volume2, VolumeX } from 'lucide-react';
import { rankRoomPlayers } from '../game/multiplayerProtocol';
import type { MultiplayerRoomState } from '../game/multiplayerProtocol';
import { POINTS_PER_LEVEL } from '../game/rules';
import type { HudSnapshot } from '../game/types';
import { RealmIcon } from './TitleEmblem';

interface HudOverlayProps {
  hud: HudSnapshot;
  levelUpBanner: { id: number; text: string } | null;
  soundMuted: boolean;
  onPause: () => void;
  onToggleSound: () => void;
  multiplayerRoom?: MultiplayerRoomState | null;
  localPlayerId?: string | null;
  countdownSeconds?: number | null;
  isSpectating?: boolean;
  micEnabled?: boolean;
  onToggleMic?: () => void;
  onLeaveMultiplayer?: () => void;
}

export function HudOverlay({
  hud,
  levelUpBanner,
  soundMuted,
  onPause,
  onToggleSound,
  multiplayerRoom = null,
  localPlayerId = null,
  countdownSeconds = null,
  isSpectating = false,
  micEnabled = false,
  onToggleMic,
  onLeaveMultiplayer,
}: HudOverlayProps) {
  const isMultiplayer = Boolean(multiplayerRoom);
  const rankedPlayers = multiplayerRoom ? rankRoomPlayers(multiplayerRoom.players) : [];
  const aliveCount = multiplayerRoom
    ? multiplayerRoom.players.filter((p) => p.alive).length
    : 0;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter HUD Bar (3 compact clusters, central playfield unobstructed) */}
      <div className="w-full grid grid-cols-[1fr_auto_1fr] items-start gap-2">
        {/* Top-Left: Level & Dragon Realm Crest + Pipe Progress Pips (+ compact MP Team Strip) */}
        <div className="flex flex-col items-start justify-start gap-2">
          <div className="flex items-center gap-2.5 rounded-2xl bg-[#161522]/95 border-2 border-[#343152] px-3 sm:px-3.5 py-2 shadow-[0_4px_0_rgba(10,9,18,0.75)]">
            <RealmIcon realmId={hud.realmId} className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
            <div className="flex flex-col leading-none">
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-white whitespace-nowrap">
                <span className="font-display text-[#FBBF24]">Lv. {hud.level}</span>
                <span className="text-slate-400" aria-hidden="true">
                  ·
                </span>
                <span className="text-slate-100">{hud.realmName}</span>
              </div>
              {/* 5 discrete progress pips toward next Level Up */}
              <div
                className="flex items-center gap-1 mt-1.5"
                aria-label={`${hud.levelProgress} of ${POINTS_PER_LEVEL} pipes to next level`}
              >
                {Array.from({ length: POINTS_PER_LEVEL }, (_, idx) => {
                  const filled = idx < hud.levelProgress;
                  return (
                    <span
                      key={idx}
                      className={`h-1.5 w-3.5 sm:w-4 rounded-full transition-colors ${
                        filled
                          ? 'bg-[#FF6B2C] shadow-[0_0_6px_rgba(255,107,44,0.8)]'
                          : 'bg-[#2A2742]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {isMultiplayer && rankedPlayers.length > 0 && (
            <div
              data-testid="mp-hud-standings"
              className="rounded-2xl bg-[#161522]/90 border border-[#343152] px-2.5 py-1.5 space-y-1 min-w-[146px]"
            >
              {rankedPlayers.map((p, idx) => {
                const isMe = p.id === localPlayerId;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-2 text-[11px] font-bold ${
                      p.alive ? 'text-white' : 'text-slate-400 line-through'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          p.speaking
                            ? 'bg-emerald-400'
                            : p.alive
                              ? isMe
                                ? 'bg-[#FF6B2C]'
                                : 'bg-indigo-400'
                              : 'bg-slate-600'
                        }`}
                      />
                      <span className="truncate max-w-[82px]">
                        {idx + 1}. {p.name}
                      </span>
                    </div>
                    <span className="text-[#FBBF24] tabular-nums">{p.score}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top-Center: Hero Tabular Score Readout */}
        <div className="flex flex-col items-center">
          <div
            data-testid="hud-score"
            aria-label={`Score ${hud.score}`}
            className="font-display text-5xl sm:text-6xl font-bold text-white tabular-nums leading-none score-stroke select-none"
          >
            {hud.score}
          </div>
        </div>

        {/* Top-Right: Compact Square Utility Controls (Mic in MP + Sound + Pause/Leave) */}
        <div className="flex items-center justify-end gap-2">
          {isMultiplayer && onToggleMic && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-mic-toggle"
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                onToggleMic();
              }}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label={micEnabled ? 'Mute microphone' : 'Turn on microphone'}
              className={`pointer-events-auto flex items-center justify-center w-11 h-11 rounded-xl border-2 shadow-[0_4px_0_rgba(10,9,18,0.75)] active:translate-y-0.5 transition-all cursor-pointer ${
                micEnabled
                  ? 'bg-emerald-500 border-emerald-300 text-[#0B1612]'
                  : 'bg-[#161522]/95 border-[#343152] hover:border-emerald-400 text-rose-300'
              }`}
            >
              {micEnabled ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              onToggleSound();
            }}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label={soundMuted ? 'Unmute sound' : 'Mute sound'}
            className="pointer-events-auto flex items-center justify-center w-11 h-11 rounded-xl bg-[#161522]/95 border-2 border-[#343152] hover:border-[#FBBF24] text-white shadow-[0_4px_0_rgba(10,9,18,0.75)] active:translate-y-0.5 transition-all cursor-pointer"
          >
            {soundMuted ? (
              <VolumeX className="w-5 h-5 text-slate-400" />
            ) : (
              <Volume2 className="w-5 h-5 text-[#FBBF24]" />
            )}
          </button>

          {isMultiplayer && onLeaveMultiplayer ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                onLeaveMultiplayer();
              }}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label="Leave multiplayer race"
              className="pointer-events-auto flex items-center justify-center w-11 h-11 rounded-xl bg-[#161522]/95 border-2 border-[#343152] hover:border-rose-400 text-slate-200 hover:text-rose-200 shadow-[0_4px_0_rgba(10,9,18,0.75)] active:translate-y-0.5 transition-all cursor-pointer"
            >
              <LogOut className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                onPause();
              }}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label="Pause game"
              className="pointer-events-auto flex items-center justify-center w-11 h-11 rounded-xl bg-[#161522]/95 border-2 border-[#343152] hover:border-[#FF6B2C] text-white shadow-[0_4px_0_rgba(10,9,18,0.75)] active:translate-y-0.5 transition-all cursor-pointer"
            >
              <Pause className="w-5 h-5 fill-current" />
            </button>
          )}
        </div>
      </div>

      {/* Funny Hinglish Level Up Banner (pops cleanly below score) */}
      {levelUpBanner && (
        <div
          key={levelUpBanner.id}
          role="status"
          aria-live="polite"
          className="fixed left-1/2 top-22 sm:top-24 -translate-x-1/2 z-30 pointer-events-none"
        >
          <div className="animate-level-banner px-5 py-2 rounded-2xl bg-[#161522] border-2 border-[#FBBF24] shadow-[0_6px_0_#0A0912,0_10px_24px_rgba(255,107,44,0.35)]">
            <span className="font-display text-xl sm:text-2xl font-bold text-[#FBBF24] whitespace-nowrap tracking-wide">
              {levelUpBanner.text}
            </span>
          </div>
        </div>
      )}

      {/* Synchronized Multiplayer 3-2-1 Countdown */}
      {isMultiplayer && countdownSeconds !== null && (
        <div
          data-testid="mp-countdown"
          className="fixed inset-0 flex flex-col items-center justify-center pointer-events-none"
        >
          <div className="rounded-3xl bg-[#161522]/95 border-2 border-[#FBBF24] px-8 py-5 shadow-[0_10px_0_#0A0912] text-center">
            <div className="text-xs font-bold text-indigo-300 uppercase tracking-widest">
              Team {multiplayerRoom?.code} · Get Ready!
            </div>
            <div className="font-display text-6xl font-bold text-[#FBBF24] leading-none mt-1">
              {countdownSeconds > 0 ? countdownSeconds : 'GO!'}
            </div>
          </div>
        </div>
      )}

      {/* Gentle Hovering Ready Prompt (Single-Player only before first flap) */}
      {!isMultiplayer && hud.playPhase === 'ready' && (
        <div className="fixed inset-x-0 bottom-[22%] sm:bottom-[20%] flex flex-col items-center justify-center pointer-events-none px-4">
          <div className="animate-ready-pulse rounded-2xl bg-[#161522]/95 border-2 border-[#FF6B2C] px-6 py-3 shadow-[0_6px_0_rgba(10,9,18,0.75)] text-center">
            <p className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide">
              Tap or Press Space to Fly
            </p>
            <p className="text-xs sm:text-sm font-medium text-[#FBBF24] mt-0.5">
              Clear 5 pipes to Level Up &amp; unlock new Character Skins!
            </p>
          </div>
        </div>
      )}

      {/* Non-blocking Spectating Banner when local player crashes while teammates are still flying */}
      {isMultiplayer && isSpectating && (
        <div
          data-testid="mp-spectating-banner"
          className="fixed inset-x-0 bottom-6 flex justify-center pointer-events-none px-4"
        >
          <div className="rounded-2xl bg-[#161522]/95 border-2 border-[#6366F1] px-5 py-2.5 shadow-[0_6px_0_#0A0912] text-center">
            <div className="font-display text-lg font-bold text-white">
              You Crashed! Watching Live Race...
            </div>
            <div className="text-xs font-semibold text-indigo-300">
              {aliveCount} {aliveCount === 1 ? 'teammate' : 'teammates'} still flying · Mic stays live!
            </div>
          </div>
        </div>
      )}

      <div />
    </div>
  );
}
