import React from 'react';
import { Crown, LogOut, Mic, MicOff, RotateCcw, Trophy, Users } from 'lucide-react';
import { rankRoomPlayers } from '../game/multiplayerProtocol';
import type { MultiplayerRoomState } from '../game/multiplayerProtocol';
import { getSkinById } from '../game/skins';
import { SkinAvatar } from './SkinAvatar';

interface MultiplayerResultsModalProps {
  room: MultiplayerRoomState;
  playerId: string | null;
  micEnabled: boolean;
  onToggleMic: () => void;
  onRematch: () => void;
  onBackToTeamLobby: () => void;
  onLeaveRoom: () => void;
}

export function MultiplayerResultsModal({
  room,
  playerId,
  micEnabled,
  onToggleMic,
  onRematch,
  onBackToTeamLobby,
  onLeaveRoom,
}: MultiplayerResultsModalProps) {
  const ranked = rankRoomPlayers(room.players);
  const winner = ranked[0];
  const me = room.players.find((p) => p.id === playerId) ?? null;
  const isHost = Boolean(me?.isHost);
  const iWon = Boolean(winner && winner.id === playerId);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0B0A14]/82 px-4 py-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mp-results-heading"
    >
      <div className="w-full max-w-lg rounded-3xl bg-[#161522] border-2 border-[#3E3A63] p-6 shadow-[0_14px_0_#0A0912,0_24px_56px_rgba(0,0,0,0.75)] text-center">
        <div className="inline-flex items-center gap-1.5 text-[#FBBF24] font-display text-sm font-bold tracking-wide">
          <Trophy className="w-4 h-4 fill-current" />
          <span>Team {room.code} · Race Complete</span>
        </div>

        <h2
          id="mp-results-heading"
          className="font-display text-3xl sm:text-4xl font-bold text-white mt-1"
        >
          {iWon
            ? 'Victory! You Won!'
            : winner
              ? winner.name.toLowerCase() === 'you'
                ? 'Rival Wins!'
                : `${winner.name} Wins!`
              : 'Race Finished!'}
        </h2>

        {/* Ranked Standings */}
        <div className="mt-5 space-y-2.5 text-left">
          {ranked.map((p, idx) => {
            const skin = getSkinById(p.skinId);
            const isMe = p.id === playerId;
            const displayName = isMe
              ? p.name.toLowerCase() === 'you'
                ? 'You'
                : `${p.name} (You)`
              : p.name;
            return (
              <div
                key={p.id}
                data-testid={`mp-result-row-${idx}`}
                className={`flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 border-2 ${
                  idx === 0
                    ? 'bg-[#26213B] border-[#FBBF24]'
                    : isMe
                      ? 'bg-[#221F38] border-[#FF6B2C]'
                      : 'bg-[#1D1C2E] border-[#2E2B4A]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center font-display text-base font-bold shrink-0 ${
                      idx === 0
                        ? 'bg-[#FBBF24] text-[#161522]'
                        : idx === 1
                          ? 'bg-slate-300 text-[#161522]'
                          : idx === 2
                            ? 'bg-amber-700 text-white'
                            : 'bg-[#2B2846] text-slate-300'
                    }`}
                  >
                    #{idx + 1}
                  </div>
                  <SkinAvatar skin={skin} characterId={p.characterId} sizeClass="w-11 h-11 shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-display text-base font-bold text-white truncate">
                      {idx === 0 && <Crown className="w-4 h-4 text-[#FBBF24] fill-current shrink-0" />}
                      <span className="truncate">{displayName}</span>
                    </div>
                    <div className="text-xs font-semibold text-slate-400">
                      Lv. {p.level} · {skin.name}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-display text-2xl font-bold text-[#FBBF24] tabular-nums leading-none">
                    {p.score}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-400">pts</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Keep talking on Mic right from Results */}
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={onToggleMic}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              micEnabled
                ? 'bg-emerald-500 text-[#0B1612]'
                : 'bg-[#24213B] text-slate-200 border border-[#383558]'
            }`}
          >
            {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4 text-rose-300" />}
            <span>{micEnabled ? 'Voice Chat Live' : 'Unmute Mic'}</span>
          </button>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-col sm:flex-row items-center gap-2.5">
          {isHost ? (
            <>
              <button
                type="button"
                data-testid="mp-rematch-button"
                onClick={onRematch}
                className="w-full sm:flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#FF6B2C] hover:bg-[#FF7B42] text-white font-display text-lg font-bold shadow-[0_4px_0_#B83B0A] cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
                <span>Rematch</span>
              </button>
              <button
                type="button"
                onClick={onBackToTeamLobby}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#272440] hover:bg-[#343154] text-white text-sm font-bold border border-[#3E3A63] cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>Team Lobby</span>
              </button>
            </>
          ) : (
            <div className="w-full py-2.5 rounded-xl bg-[#1F1D32] text-sm font-bold text-[#FBBF24]">
              Waiting for Host to start Rematch...
            </div>
          )}

          <button
            type="button"
            onClick={onLeaveRoom}
            className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl bg-[#222036] hover:bg-rose-500/20 text-slate-300 hover:text-rose-200 text-sm font-bold border border-[#343152] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Leave</span>
          </button>
        </div>
      </div>
    </div>
  );
}
