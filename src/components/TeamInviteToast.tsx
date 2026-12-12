import React from 'react';
import { Play, Users, X } from 'lucide-react';
import type { IncomingTeamInvite } from '../game/multiplayerProtocol';

interface TeamInviteToastProps {
  invites: IncomingTeamInvite[];
  onAcceptInvite: (invite: IncomingTeamInvite) => void;
  onDismissInvite: (inviteId: string) => void;
}

export function TeamInviteToast({
  invites,
  onAcceptInvite,
  onDismissInvite,
}: TeamInviteToastProps) {
  if (invites.length === 0) return null;

  const invite = invites[0];

  return (
    <div
      data-testid="live-team-invite-toast"
      className="fixed top-4 right-4 z-40 w-[320px] max-w-[calc(100vw-2rem)] rounded-2xl bg-[#1A1830] border-2 border-[#6366F1] shadow-[0_12px_34px_rgba(0,0,0,0.65)] p-3.5 text-white"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#2B2752] border border-[#6366F1]/70 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4 text-[#A5B4FC]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-[#A5B4FC] uppercase tracking-wider">
              Live Team Invite
            </div>
            <div className="font-display text-base font-bold text-white truncate">
              {invite.fromName} invited you!
            </div>
            <div className="text-xs font-semibold text-slate-300">
              Team <span className="text-[#FBBF24]">{invite.teamCode}</span> ·{' '}
              {invite.playerCount}/{invite.maxPlayers} Players
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onDismissInvite(invite.id)}
          aria-label="Dismiss team invite"
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-[#2A2748] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          data-testid="accept-live-invite-btn"
          onClick={() => onAcceptInvite(invite)}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0B1612] text-xs font-bold cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>Join Team ({invite.playerCount}/{invite.maxPlayers})</span>
        </button>
        <button
          type="button"
          onClick={() => onDismissInvite(invite.id)}
          className="px-3 py-2 rounded-xl bg-[#272442] hover:bg-[#343058] text-xs font-bold text-slate-300 cursor-pointer"
        >
          Later
        </button>
      </div>
    </div>
  );
}
