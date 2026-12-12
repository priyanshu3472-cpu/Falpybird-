import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Play, Send, Users } from 'lucide-react';
import { getSkinById } from '../game/skins';
import { formatPresenceBadge } from '../game/socialPure';
import type { FriendPresenceInfo } from '../game/socialPure';
import {
  sendPersonalDm,
  subscribeDmMessages,
} from '../game/socialService';
import type {
  CloudUserProfile,
  DmMessageItem,
  PermanentFriend,
} from '../game/socialService';
import { SkinAvatar } from './SkinAvatar';

interface PersonalDmDrawerProps {
  me: CloudUserProfile;
  friend: PermanentFriend;
  presence?: FriendPresenceInfo | null;
  currentRoomCode: string | null;
  currentRoomCount: number;
  onBack: () => void;
  onJoinTeamCode: (code: string) => void;
  onSendLiveTeamInvite: (friend: PermanentFriend) => void;
  onMarkRead: (pairId: string) => void;
}

function formatMessageTime(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function PersonalDmDrawer({
  me,
  friend,
  presence,
  currentRoomCode,
  currentRoomCount,
  onBack,
  onJoinTeamCode,
  onSendLiveTeamInvite,
  onMarkRead,
}: PersonalDmDrawerProps) {
  const [messages, setMessages] = useState<DmMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const badge = formatPresenceBadge(presence);
  const friendSkin = getSkinById(friend.skinId);

  useEffect(() => {
    setLoading(true);
    const unsub = subscribeDmMessages(friend.pairId, (items) => {
      setMessages(items);
      setLoading(false);
      onMarkRead(friend.pairId);
    });
    return unsub;
  }, [friend.pairId, onMarkRead]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned || sending) return;
    setSending(true);
    setSendError(null);
    try {
      await sendPersonalDm(me, friend.friendUid, cleaned, { kind: 'text' });
      setText('');
    } catch {
      setSendError('Could not send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleSendTeamInviteInDm = async () => {
    if (!currentRoomCode || sending) return;
    setSending(true);
    setSendError(null);
    try {
      await sendPersonalDm(
        me,
        friend.friendUid,
        `Join my Dragon Flap team! Code: ${currentRoomCode} (${currentRoomCount}/4 players)`,
        { kind: 'team_invite', teamCode: currentRoomCode }
      );
      onSendLiveTeamInvite(friend);
    } catch {
      setSendError('Could not send team invite.');
    } finally {
      setSending(false);
    }
  };

  const dotColor =
    badge.tone === 'emerald'
      ? 'bg-emerald-400'
      : badge.tone === 'indigo'
        ? 'bg-indigo-400'
        : badge.tone === 'amber'
          ? 'bg-amber-400'
          : 'bg-slate-500';

  const pillClass =
    badge.tone === 'emerald'
      ? 'text-emerald-300 bg-emerald-500/15 border-emerald-400/40'
      : badge.tone === 'indigo'
        ? 'text-indigo-200 bg-indigo-500/20 border-indigo-400/50'
        : badge.tone === 'amber'
          ? 'text-amber-200 bg-amber-500/15 border-amber-400/40'
          : 'text-slate-400 bg-slate-500/15 border-slate-600/40';

  return (
    <div data-testid="personal-dm-panel" className="flex flex-col h-[460px] sm:h-[500px]">
      {/* DM Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#2B2846]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to friends list"
            className="flex items-center justify-center w-9 h-9 rounded-xl bg-[#222036] hover:bg-[#302D4C] text-slate-200 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="relative shrink-0">
            <SkinAvatar
              skin={friendSkin}
              characterId={friend.characterId}
              sizeClass="w-11 h-11"
            />
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#161522] ${dotColor}`}
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-display text-lg font-bold text-white truncate">
                {friend.name}
              </h3>
              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${pillClass}`}>
                {badge.label}
              </span>
            </div>
            <div className="text-[11px] font-semibold text-slate-400">
              {friend.friendCode}
              {badge.sublabel ? ` · ${badge.sublabel}` : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {badge.canJoinTeam && presence?.teamCode && (
            <button
              type="button"
              onClick={() => onJoinTeamCode(presence.teamCode!)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0B1612] text-xs font-bold cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Join Team</span>
            </button>
          )}
          {currentRoomCode && (
            <button
              type="button"
              disabled={sending}
              onClick={() => void handleSendTeamInviteInDm()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FF6B2C] hover:bg-[#FF7B42] text-white text-xs font-bold cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Send Team Invite</span>
            </button>
          )}
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto py-3 space-y-2.5 pr-1">
        {loading ? (
          <div className="h-full flex items-center justify-center text-xs font-semibold text-slate-400">
            Loading chat history...
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="text-sm font-bold text-slate-200">
              Personal DM with {friend.name}
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-xs">
              Messages are saved permanently between you and {friend.name}. Say hi or invite them to your next Dragon Flap team!
            </p>
          </div>
        ) : (
          messages.map((m) => {
            const isMine = m.senderUid === me.uid;
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs sm:text-sm leading-snug ${
                    m.kind === 'team_invite'
                      ? 'bg-[#252145] border-2 border-[#6366F1]/70 text-white'
                      : isMine
                        ? 'bg-[#FF6B2C] text-white rounded-br-md'
                        : 'bg-[#232138] text-slate-100 border border-[#353254] rounded-bl-md'
                  }`}
                >
                  <p className="break-words">{m.text}</p>
                  {m.kind === 'team_invite' && m.teamCode && (
                    <button
                      type="button"
                      onClick={() => onJoinTeamCode(m.teamCode)}
                      className="mt-2 w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0B1612] text-xs font-bold cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Join Team {m.teamCode}</span>
                    </button>
                  )}
                </div>
                <span className="text-[10px] font-medium text-slate-500 mt-0.5 px-1">
                  {formatMessageTime(m.createdAtMs)}
                </span>
              </div>
            );
          })
        )}
        <div ref={scrollEndRef} />
      </div>

      {sendError && (
        <div className="mb-2 text-xs font-semibold text-rose-300">{sendError}</div>
      )}

      {/* Message Composer */}
      <form onSubmit={(e) => void handleSendText(e)} className="pt-2 border-t border-[#2B2846] flex items-center gap-2">
        <input
          type="text"
          data-testid="dm-message-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={300}
          placeholder={`Message ${friend.name}...`}
          className="flex-1 rounded-xl bg-[#11101C] border border-[#343152] focus:border-[#FF6B2C] px-3.5 py-2.5 text-sm text-white outline-none"
        />
        <button
          type="submit"
          data-testid="dm-send-button"
          disabled={sending || !text.trim()}
          aria-label="Send personal DM"
          className="flex items-center justify-center w-11 h-11 rounded-xl bg-[#FF6B2C] hover:bg-[#FF7B42] disabled:opacity-45 text-white cursor-pointer shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
