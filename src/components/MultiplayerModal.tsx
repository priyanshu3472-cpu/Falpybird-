import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Link2,
  LogIn,
  LogOut,
  MessageCircle,
  Mic,
  MicOff,
  Play,
  Plus,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { MultiplayerClientState } from '../game/multiplayerClient';
import {
  MAX_ROOM_PLAYERS,
  MIN_MATCH_PLAYERS,
  normalizeTeamCode,
} from '../game/multiplayerProtocol';
import { getSkinById } from '../game/skins';
import { formatPresenceBadge } from '../game/socialPure';
import type { FriendPresenceInfo } from '../game/socialPure';
import type {
  CloudFriendRequest,
  CloudUserProfile,
  DmThreadSummary,
  PermanentFriend,
} from '../game/socialService';
import type { CharacterId } from '../game/types';
import { PersonalDmDrawer } from './PersonalDmDrawer';
import { SkinAvatar } from './SkinAvatar';

interface MultiplayerModalProps {
  mpState: MultiplayerClientState;
  playerName: string;
  friendCode: string;
  characterId: CharacterId;
  equippedSkinId: string;
  initialJoinCode?: string;
  // Permanent Cloud Social & DM props
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  cloudProfile: CloudUserProfile | null;
  permanentFriends: PermanentFriend[];
  incomingRequests: CloudFriendRequest[];
  outgoingRequests: CloudFriendRequest[];
  dmThreads: Record<string, DmThreadSummary>;
  lastReadDmAt: Record<string, number>;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onSendFriendRequest: (
    targetCode: string
  ) => Promise<{ status: 'sent' | 'auto_accepted'; targetName: string } | { error: string }>;
  onAcceptFriendRequest: (req: CloudFriendRequest) => Promise<void>;
  onDeclineFriendRequest: (reqId: string) => Promise<void>;
  onCancelFriendRequest: (reqId: string) => Promise<void>;
  onRemovePermanentFriend: (pairId: string) => Promise<void>;
  onMarkDmRead: (pairId: string) => void;
  onSendLiveInviteToFriend: (target: {
    accountId?: string;
    friendCode?: string;
    friendUid?: string;
    friendName: string;
  }) => void;
  onInviteFriendToTeam: (target: {
    accountId?: string;
    friendCode?: string;
    friendUid?: string;
    friendName: string;
  }) => void;
  // Core room callbacks
  onUpdatePlayerName: (name: string) => void;
  onCreateRoom: (displayName?: string) => void;
  onJoinRoom: (code: string, displayName?: string) => void;
  onLeaveRoom: () => void;
  onToggleMic: () => void;
  onSendChat: (text: string) => void;
  onStartMatch: () => void;
  onOpenSkins: () => void;
  onClose: () => void;
}

function getPresenceToneStyles(tone: 'emerald' | 'indigo' | 'amber' | 'slate') {
  if (tone === 'emerald') {
    return {
      dot: 'bg-emerald-400',
      badge: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/40',
    };
  }
  if (tone === 'indigo') {
    return {
      dot: 'bg-indigo-400',
      badge: 'text-indigo-200 bg-indigo-500/20 border-indigo-400/50',
    };
  }
  if (tone === 'amber') {
    return {
      dot: 'bg-amber-400',
      badge: 'text-amber-200 bg-amber-500/15 border-amber-400/40',
    };
  }
  return {
    dot: 'bg-slate-500',
    badge: 'text-slate-400 bg-slate-500/15 border-slate-600/40',
  };
}

export function MultiplayerModal({
  mpState,
  playerName,
  friendCode,
  characterId,
  equippedSkinId,
  initialJoinCode = '',
  authReady,
  authBusy,
  authError,
  cloudProfile,
  permanentFriends,
  incomingRequests,
  outgoingRequests,
  dmThreads,
  lastReadDmAt,
  onSignInGoogle,
  onSignOutGoogle,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onDeclineFriendRequest,
  onCancelFriendRequest,
  onRemovePermanentFriend,
  onMarkDmRead,
  onSendLiveInviteToFriend,
  onInviteFriendToTeam,
  onUpdatePlayerName,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onToggleMic,
  onSendChat,
  onStartMatch,
  onOpenSkins,
  onClose,
}: MultiplayerModalProps) {
  const [activeTab, setActiveTab] = useState<'room' | 'friends'>('room');
  const [activeDmFriendUid, setActiveDmFriendUid] = useState<string | null>(null);
  const [addFriendFormOpen, setAddFriendFormOpen] = useState(false);
  const [nameInput, setNameInput] = useState(playerName);
  const [joinCode, setJoinCode] = useState(() => normalizeTeamCode(initialJoinCode));
  const [requestCodeInput, setRequestCodeInput] = useState('');
  const [requestFeedback, setRequestFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [requestBusy, setRequestBusy] = useState(false);

  const [copiedTarget, setCopiedTarget] = useState<string | null>(null);
  const [invitedTag, setInvitedTag] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');

  useEffect(() => {
    setNameInput(playerName);
  }, [playerName]);

  useEffect(() => {
    if (initialJoinCode) {
      setJoinCode(normalizeTeamCode(initialJoinCode));
    }
  }, [initialJoinCode]);

  const { room, playerId, status, error, micEnabled, micLevel, micError, presenceMap } = mpState;
  const prevRoomCodeRef = React.useRef<string | null>(room?.code ?? null);

  useEffect(() => {
    const nextCode = room?.code ?? null;
    if (nextCode && nextCode !== prevRoomCodeRef.current) {
      setActiveTab('room');
      setActiveDmFriendUid(null);
    }
    prevRoomCodeRef.current = nextCode;
  }, [room?.code]);
  const me = room?.players.find((p) => p.id === playerId) ?? null;
  const isHost = Boolean(me?.isHost);
  const canStart = Boolean(room && isHost && room.players.length >= MIN_MATCH_PLAYERS);

  const lookupPresence = (accountId?: string, code?: string): FriendPresenceInfo | null => {
    if (accountId && presenceMap[accountId]) return presenceMap[accountId];
    if (code && presenceMap[code.toUpperCase()]) return presenceMap[code.toUpperCase()];
    return null;
  };

  // Count unread DMs + pending friend requests for Friends tab badge
  const unreadDmCount = useMemo(() => {
    if (!cloudProfile) return 0;
    let count = 0;
    for (const f of permanentFriends) {
      const thread = dmThreads[f.pairId];
      if (!thread) continue;
      const lastRead = lastReadDmAt[f.pairId] ?? 0;
      if (thread.lastSenderUid !== cloudProfile.uid && thread.lastMessageAtMs > lastRead) {
        count += 1;
      }
    }
    return count;
  }, [cloudProfile, permanentFriends, dmThreads, lastReadDmAt]);

  const totalFriendsBadge = incomingRequests.length + unreadDmCount;

  // Sort permanent friends: active (In Team / Online / Playing / In Match) first, then Offline
  const sortedPermanentFriends = useMemo(() => {
    const score = (f: PermanentFriend) => {
      const p = lookupPresence(f.friendUid, f.friendCode);
      if (!p || p.activity === 'offline') return 0;
      if (p.activity === 'in_team') return 4;
      if (p.activity === 'online') return 3;
      if (p.activity === 'playing_solo') return 2;
      return 1;
    };
    return [...permanentFriends].sort((a, b) => {
      const diff = score(b) - score(a);
      if (diff !== 0) return diff;
      return a.name.localeCompare(b.name);
    });
  }, [permanentFriends, presenceMap]);

  const activeDmFriend = useMemo(
    () => permanentFriends.find((f) => f.friendUid === activeDmFriendUid) ?? null,
    [permanentFriends, activeDmFriendUid]
  );

  const copyText = (value: string, tag: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedTarget(tag);
    window.setTimeout(() => {
      setCopiedTarget((prev) => (prev === tag ? null : prev));
    }, 1800);
  };

  const triggerLiveInvite = (target: {
    accountId?: string;
    friendCode?: string;
    friendUid?: string;
    friendName: string;
    tag: string;
  }) => {
    onSendLiveInviteToFriend({
      accountId: target.accountId,
      friendCode: target.friendCode,
      friendUid: target.friendUid,
      friendName: target.friendName,
    });
    setInvitedTag(target.tag);
    window.setTimeout(() => {
      setInvitedTag((prev) => (prev === target.tag ? null : prev));
    }, 2000);
  };

  const buildInviteUrl = (code: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', code);
    url.searchParams.delete('autostart');
    return url.toString();
  };

  const handleSaveName = () => {
    const cleaned = nameInput.trim();
    if (cleaned && cleaned !== playerName) {
      onUpdatePlayerName(cleaned);
    }
  };

  const handleSubmitJoin = (e: React.FormEvent) => {
    e.preventDefault();
    handleSaveName();
    onJoinRoom(joinCode, nameInput);
  };

  const handleJoinFromFriend = (code: string) => {
    handleSaveName();
    setActiveDmFriendUid(null);
    setActiveTab('room');
    onJoinRoom(code, nameInput);
  };

  const handleSubmitFriendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (requestBusy) return;
    setRequestBusy(true);
    setRequestFeedback(null);
    try {
      const res = await onSendFriendRequest(requestCodeInput);
      if ('error' in res) {
        setRequestFeedback({ type: 'error', text: res.error });
      } else if (res.status === 'auto_accepted') {
        setRequestCodeInput('');
        setRequestFeedback({
          type: 'success',
          text: `${res.targetName} had already requested you — you are now permanent friends!`,
        });
      } else {
        setRequestCodeInput('');
        setRequestFeedback({
          type: 'success',
          text: `Friend request sent to ${res.targetName}! Once they accept, you'll be permanent friends.`,
        });
      }
    } catch {
      setRequestFeedback({
        type: 'error',
        text: 'Could not send friend request right now. Please try again in a moment!',
      });
    } finally {
      setRequestBusy(false);
    }
  };

  const handleSubmitChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput('');
  };

  const handlePlusFriendToTeam = (f: PermanentFriend) => {
    const p = lookupPresence(f.friendUid, f.friendCode);
    const badge = formatPresenceBadge(p);
    if (badge.canJoinTeam && p?.teamCode) {
      handleJoinFromFriend(p.teamCode);
      return;
    }
    handleSaveName();
    onInviteFriendToTeam({
      accountId: f.friendUid,
      friendCode: f.friendCode,
      friendUid: f.friendUid,
      friendName: f.name,
    });
    setInvitedTag(`team-plus-${f.pairId}`);
    setActiveTab('room');
    window.setTimeout(() => {
      setInvitedTag((prev) => (prev === `team-plus-${f.pairId}` ? null : prev));
    }, 2000);
  };

  const currentSkin = getSkinById(equippedSkinId);
  const displayFriendCode = cloudProfile?.friendCode ?? friendCode;
  const friendsCountLabel = permanentFriends.length;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0B0A14]/84 px-3 sm:px-4 py-4 sm:py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="multiplayer-modal-title"
    >
      <div className="relative w-full max-w-2xl max-h-[92vh] flex flex-col rounded-3xl bg-[#161522] border-2 border-[#3E3A63] shadow-[0_14px_0_#0A0912,0_24px_56px_rgba(0,0,0,0.75)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#2B2846]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#272347] border border-[#6366F1]/60 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-[#818CF8]" />
            </div>
            <div className="min-w-0">
              <h2
                id="multiplayer-modal-title"
                className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight truncate"
              >
                {room ? `Team Lobby · ${room.code}` : 'Multiplayer & Friends'}
              </h2>
              <p className="text-xs sm:text-sm font-semibold text-slate-300">
                Real-Time 2–4P · Voice Chat · Permanent Friends &amp; DM
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close multiplayer modal"
            className="flex items-center justify-center w-11 h-11 rounded-xl bg-[#222036] hover:bg-[#2F2C4A] text-slate-200 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Always-accessible top tabs so you can DM/Invite friends even while in a Team Lobby! */}
        <div className="px-5 pt-3.5">
          <div
            className="flex items-center gap-2 p-1 rounded-2xl bg-[#11101C] border border-[#2C2947]"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'room'}
              onClick={() => {
                setActiveTab('room');
                setActiveDmFriendUid(null);
              }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                activeTab === 'room'
                  ? 'bg-[#FF6B2C] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>
                {room
                  ? `Team Lobby (${room.players.length}/${MAX_ROOM_PLAYERS})`
                  : 'Team Code (2–4P)'}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'friends'}
              data-testid="mp-friends-tab"
              onClick={() => setActiveTab('friends')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                activeTab === 'friends'
                  ? 'bg-[#FF6B2C] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <MessageCircle className="w-4 h-4" />
              <span>Friends &amp; DM ({friendsCountLabel})</span>
              {totalFriendsBadge > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-emerald-400 text-[#0B1612] text-[10px] font-extrabold leading-none">
                  {totalFriendsBadge}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Error banner */}
        {(error || micError || authError) && (
          <div
            data-testid="mp-error-banner"
            className="mx-5 mt-3 rounded-xl bg-rose-500/15 border border-rose-400/50 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-rose-200"
          >
            {error || micError || authError}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === 'friends' ? (
            cloudProfile && activeDmFriend ? (
              /* ===== PERSONAL 1-ON-1 DM CHAT DRAWER ===== */
              <PersonalDmDrawer
                me={cloudProfile}
                friend={activeDmFriend}
                presence={lookupPresence(activeDmFriend.friendUid, activeDmFriend.friendCode)}
                currentRoomCode={room?.code ?? null}
                currentRoomCount={room?.players.length ?? 0}
                onBack={() => setActiveDmFriendUid(null)}
                onJoinTeamCode={handleJoinFromFriend}
                onSendLiveTeamInvite={(friend) =>
                  triggerLiveInvite({
                    accountId: friend.friendUid,
                    friendCode: friend.friendCode,
                    friendUid: friend.friendUid,
                    friendName: friend.name,
                    tag: `dm-inv-${friend.friendUid}`,
                  })
                }
                onMarkRead={onMarkDmRead}
              />
            ) : (
              /* ===== FRIENDS & DM TAB (Google Sign-In + Friend List with Plus & Chat Icons) ===== */
              <div className="space-y-4">
                {/* Google Sign-In / Signed-In Account Header */}
                {cloudProfile ? (
                  <div className="rounded-2xl bg-[#1D1C2E] border border-emerald-500/40 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-400" />
                        <span className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                          Signed in · {cloudProfile.displayName}
                        </span>
                      </div>
                      <div className="font-display text-2xl font-bold text-[#FBBF24] tracking-wider mt-0.5">
                        {cloudProfile.friendCode}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyText(cloudProfile.friendCode, 'friend-self')}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#272440] hover:bg-[#343154] text-white text-xs font-bold border border-[#3E3A63] cursor-pointer"
                      >
                        {copiedTarget === 'friend-self' ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-400" />
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" />
                            <span>Copy Code</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={onSignOutGoogle}
                        className="px-3 py-2 rounded-xl bg-[#242038] hover:bg-rose-500/20 text-slate-300 hover:text-rose-200 text-xs font-bold border border-[#383558] cursor-pointer"
                      >
                        Sign Out
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    data-testid="google-signin-card"
                    className="rounded-2xl bg-[#1F1D38] border-2 border-[#6366F1]/60 p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5 max-w-md">
                      <h3 className="font-display text-xl font-bold text-white">
                        Sign in with Google
                      </h3>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Sign in to add permanent friends, chat 1-on-1, and invite friends straight into your 4-player Team Lobby.
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid="google-signin-button"
                      disabled={!authReady || authBusy}
                      onClick={onSignInGoogle}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-60 text-[#161522] text-sm font-extrabold shadow-md cursor-pointer shrink-0"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
                    </button>
                  </div>
                )}

                {/* Incoming Friend Requests (when signed in) */}
                {cloudProfile && incomingRequests.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                      Incoming Friend Requests ({incomingRequests.length})
                    </div>
                    {incomingRequests.map((req) => {
                      const reqSkin = getSkinById(req.fromSkinId);
                      return (
                        <div
                          key={req.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#1E2438] border border-emerald-500/40 px-3.5 py-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <SkinAvatar
                              skin={reqSkin}
                              characterId={req.fromCharacterId}
                              sizeClass="w-10 h-10 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-white truncate">
                                {req.fromName}
                              </div>
                              <div className="text-xs font-semibold text-[#FBBF24]">
                                {req.fromCode} wants to be friends
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void onAcceptFriendRequest(req)}
                              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0B1612] text-xs font-bold cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Accept</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeclineFriendRequest(req.id)}
                              className="px-3 py-1.5 rounded-lg bg-[#272440] hover:bg-rose-500/25 text-slate-300 hover:text-rose-200 text-xs font-bold cursor-pointer"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Outgoing Pending Requests */}
                {cloudProfile && outgoingRequests.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Sent Requests ({outgoingRequests.length})
                    </div>
                    {outgoingRequests.map((req) => (
                      <div
                        key={req.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#1A192A] border border-[#2C2947] px-3.5 py-2 text-xs"
                      >
                        <div className="text-slate-300">
                          Pending: <span className="font-bold text-white">{req.toName}</span>{' '}
                          <span className="text-[#FBBF24]">({req.toCode})</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onCancelFriendRequest(req.id)}
                          className="text-slate-400 hover:text-rose-300 font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Friend List Card with Plus (+) & Chat Icons */}
                <div
                  data-testid="friends-list-section"
                  className="rounded-2xl bg-[#1A192A] border border-[#2D2A4A] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-[#818CF8]" />
                      <h3 className="text-sm font-bold text-white">
                        Friend List ({sortedPermanentFriends.length})
                      </h3>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-testid="friends-header-plus-btn"
                        aria-label="Add friend"
                        title={cloudProfile ? 'Add Friend by Code' : 'Sign in with Google to add friends'}
                        onClick={() => {
                          if (!cloudProfile) {
                            onSignInGoogle();
                          } else {
                            setAddFriendFormOpen((prev) => !prev);
                          }
                        }}
                        className={`flex items-center justify-center w-9 h-9 rounded-xl border transition-colors cursor-pointer ${
                          addFriendFormOpen
                            ? 'bg-[#FF6B2C] border-[#FFE0A3]/40 text-white'
                            : 'bg-[#262342] hover:bg-[#34305A] border-[#3F3B66] text-white'
                        }`}
                      >
                        <Plus className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        data-testid="friends-header-chat-btn"
                        aria-label="Open friend chat"
                        title={
                          cloudProfile
                            ? sortedPermanentFriends.length > 0
                              ? 'Open Personal DM Chat'
                              : 'Add a friend first to chat'
                            : 'Sign in with Google to chat'
                        }
                        onClick={() => {
                          if (!cloudProfile) {
                            onSignInGoogle();
                          } else if (sortedPermanentFriends.length > 0) {
                            const target = sortedPermanentFriends[0];
                            setActiveDmFriendUid(target.friendUid);
                            onMarkDmRead(target.pairId);
                          }
                        }}
                        className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-[#262342] hover:bg-[#34305A] border border-[#3F3B66] text-[#A5B4FC] hover:text-white transition-colors cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4" />
                        {unreadDmCount > 0 && (
                          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-[#1A192A]" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Inline Add Friend by Code (opened via Plus icon) */}
                  {cloudProfile && addFriendFormOpen && (
                    <form
                      onSubmit={(e) => void handleSubmitFriendRequest(e)}
                      className="rounded-xl bg-[#131220] border border-[#312E4D] p-3 space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          data-testid="cloud-friend-code-input"
                          value={requestCodeInput}
                          onChange={(e) => setRequestCodeInput(e.target.value.toUpperCase())}
                          placeholder="Friend Code (e.g. DF-4K9P)"
                          maxLength={7}
                          className="flex-1 rounded-xl bg-[#1A192B] border border-[#343152] focus:border-[#FF6B2C] px-3 py-2 text-sm font-bold uppercase tracking-wider text-white outline-none"
                        />
                        <button
                          type="submit"
                          data-testid="cloud-send-request-btn"
                          disabled={requestBusy || requestCodeInput.trim().length < 4}
                          className="px-4 py-2 rounded-xl bg-[#FF6B2C] hover:bg-[#FF7B42] disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer shrink-0"
                        >
                          {requestBusy ? 'Sending...' : 'Add Friend'}
                        </button>
                      </div>
                      {requestFeedback && (
                        <p
                          className={`text-xs font-semibold ${
                            requestFeedback.type === 'success' ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {requestFeedback.text}
                        </p>
                      )}
                    </form>
                  )}

                  {/* Friends Rows */}
                  {!cloudProfile ? (
                    <div className="rounded-xl bg-[#141322] border border-[#292642] p-4 text-center text-xs font-medium text-slate-400">
                      Sign in with Google above to see your Friend List. Tap{' '}
                      <span className="text-white font-bold">+</span> next to a friend to invite them into your Team Lobby, or{' '}
                      <span className="text-[#A5B4FC] font-bold">Chat</span> for personal DMs!
                    </div>
                  ) : sortedPermanentFriends.length === 0 ? (
                    <div className="rounded-xl bg-[#141322] border border-[#292642] p-4 text-center text-xs font-medium text-slate-400">
                      No friends yet. Tap the <span className="text-white font-bold">+</span> button
                      above to add a friend by their <span className="text-[#FBBF24] font-bold">DF-XXXX</span> code!
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {sortedPermanentFriends.map((f) => {
                        const p = lookupPresence(f.friendUid, f.friendCode);
                        const badge = formatPresenceBadge(p);
                        const toneStyles = getPresenceToneStyles(badge.tone);
                        const fSkin = getSkinById(f.skinId);
                        const thread = dmThreads[f.pairId];
                        const isUnread = Boolean(
                          thread &&
                            thread.lastSenderUid !== cloudProfile.uid &&
                            thread.lastMessageAtMs > (lastReadDmAt[f.pairId] ?? 0)
                        );

                        return (
                          <div
                            key={f.pairId}
                            data-testid={`permanent-friend-${f.friendCode}`}
                            className="flex items-center justify-between gap-2.5 rounded-2xl bg-[#1D1C2E] border border-[#2D2A4A] px-3 py-2.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <div className="relative shrink-0">
                                <SkinAvatar
                                  skin={fSkin}
                                  characterId={f.characterId}
                                  sizeClass="w-11 h-11"
                                />
                                <span
                                  className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#1D1C2E] ${toneStyles.dot}`}
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-sm font-bold text-white truncate">
                                    {f.name}
                                  </span>
                                  <span
                                    data-testid={`presence-badge-${f.friendCode}`}
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${toneStyles.badge}`}
                                  >
                                    {badge.label}
                                  </span>
                                </div>
                                <div className="text-[11px] font-semibold text-slate-400 truncate mt-0.5">
                                  {thread ? (
                                    <span className={isUnread ? 'text-white font-bold' : ''}>
                                      {thread.lastSenderUid === cloudProfile.uid ? 'You: ' : ''}
                                      {thread.lastMessageText}
                                    </span>
                                  ) : (
                                    <span>
                                      {f.friendCode}
                                      {badge.sublabel ? ` · ${badge.sublabel}` : ''}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Side Action Icons: Plus (+) to add/join Team Lobby + Chat icon for DM */}
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                data-testid={`friend-plus-team-${f.friendCode}`}
                                aria-label={
                                  badge.canJoinTeam
                                    ? `Join ${f.name}'s Team Lobby`
                                    : `Add ${f.name} to Team Lobby`
                                }
                                title={
                                  badge.canJoinTeam
                                    ? `Join ${f.name}'s Team Lobby (${p?.teamPlayerCount}/${p?.teamMaxPlayers})`
                                    : `Add ${f.name} to Team Lobby`
                                }
                                onClick={() => handlePlusFriendToTeam(f)}
                                className={`flex items-center justify-center w-9 h-9 rounded-xl transition-colors cursor-pointer ${
                                  badge.canJoinTeam
                                    ? 'bg-emerald-500 hover:bg-emerald-400 text-[#0B1612]'
                                    : invitedTag === `team-plus-${f.pairId}`
                                      ? 'bg-emerald-500 text-[#0B1612]'
                                      : 'bg-[#FF6B2C] hover:bg-[#FF7B42] text-white'
                                }`}
                              >
                                {invitedTag === `team-plus-${f.pairId}` ? (
                                  <Check className="w-4 h-4 stroke-[3]" />
                                ) : (
                                  <Plus className="w-4 h-4 stroke-[2.8]" />
                                )}
                              </button>

                              <button
                                type="button"
                                data-testid={`open-dm-${f.friendCode}`}
                                aria-label={`Chat with ${f.name}`}
                                title={`Personal Chat with ${f.name}`}
                                onClick={() => {
                                  setActiveDmFriendUid(f.friendUid);
                                  onMarkDmRead(f.pairId);
                                }}
                                className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-[#2A264A] hover:bg-[#373261] text-[#A5B4FC] hover:text-white border border-[#46407A] transition-colors cursor-pointer"
                              >
                                <MessageCircle className="w-4 h-4" />
                                {isUnread && (
                                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-[#1D1C2E]" />
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => void onRemovePermanentFriend(f.pairId)}
                                aria-label={`Unfriend ${f.name}`}
                                title={`Unfriend ${f.name}`}
                                className="flex items-center justify-center w-8 h-8 rounded-xl bg-[#25223B] hover:bg-rose-500/25 text-slate-400 hover:text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )
          ) : !room ? (
            /* ===== CREATE / JOIN TEAM ROOM VIEW ===== */
            <>
              {/* Your Player Profile Strip */}
              <div className="rounded-2xl bg-[#1D1C2E] border border-[#312E4D] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <SkinAvatar
                    skin={currentSkin}
                    characterId={characterId}
                    sizeClass="w-14 h-14 shrink-0"
                  />
                  <div className="min-w-0">
                    <label
                      htmlFor="mp-player-name"
                      className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider"
                    >
                      Your Name
                    </label>
                    <input
                      id="mp-player-name"
                      data-testid="mp-name-input"
                      type="text"
                      maxLength={18}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      onBlur={handleSaveName}
                      placeholder="Enter your name"
                      className="mt-0.5 w-40 sm:w-44 rounded-xl bg-[#12111C] border border-[#343152] focus:border-[#FF6B2C] px-2.5 py-1.5 text-sm font-bold text-white outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="text-right">
                    <div className="text-[11px] font-bold text-slate-400">Your Friend Code</div>
                    <button
                      type="button"
                      onClick={() => copyText(displayFriendCode, 'my-code')}
                      className="inline-flex items-center gap-1.5 text-sm font-display font-bold text-[#FBBF24] hover:text-amber-300 cursor-pointer"
                    >
                      <span>{displayFriendCode}</span>
                      {copiedTarget === 'my-code' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onOpenSkins}
                    className="px-3 py-2 rounded-xl bg-[#272440] hover:bg-[#343154] text-xs font-bold text-white border border-[#3E3A63] cursor-pointer flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#FF6B2C]" />
                    <span>Skin</span>
                  </button>
                </div>
              </div>

              {/* Create Team Room & Join Team Code Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="rounded-2xl bg-[#1D1C2E] border-2 border-[#343152] p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#FBBF24] uppercase tracking-wider">
                      Host Match
                    </div>
                    <h3 className="font-display text-xl font-bold text-white mt-0.5">
                      Create Team Room
                    </h3>
                    <p className="text-xs font-medium text-slate-300 mt-1 leading-relaxed">
                      Generate a 6-character Team Code, talk on Mic in Lobby, and race 2–4 friends together!
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="mp-create-room"
                    disabled={status === 'unavailable'}
                    onClick={() => {
                      handleSaveName();
                      onCreateRoom(nameInput);
                    }}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#FF6B2C] hover:bg-[#FF7B42] disabled:opacity-50 text-white font-display text-lg font-bold shadow-[0_4px_0_#B83B0A] active:translate-y-0.5 transition-all cursor-pointer"
                  >
                    <Users className="w-5 h-5" />
                    <span>Create Team</span>
                  </button>
                </div>

                <form
                  onSubmit={handleSubmitJoin}
                  className="rounded-2xl bg-[#1D1C2E] border-2 border-[#343152] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                      Join Friends
                    </div>
                    <h3 className="font-display text-xl font-bold text-white mt-0.5">
                      Enter Team Code
                    </h3>
                    <input
                      type="text"
                      data-testid="mp-join-code-input"
                      value={joinCode}
                      onChange={(e) => setJoinCode(normalizeTeamCode(e.target.value))}
                      placeholder="e.g. DRG482"
                      maxLength={6}
                      className="mt-2.5 w-full rounded-xl bg-[#12111C] border-2 border-[#343152] focus:border-emerald-400 px-3.5 py-2.5 text-center font-display text-xl font-bold tracking-[0.2em] text-white uppercase outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    data-testid="mp-join-room"
                    disabled={joinCode.length < 4 || status === 'unavailable'}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-[#0B1612] font-display text-lg font-bold shadow-[0_4px_0_#047857] active:translate-y-0.5 transition-all cursor-pointer"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    <span>Join Team</span>
                  </button>
                </form>
              </div>
            </>
          ) : (
            /* ===== ACTIVE TEAM LOBBY VIEW (2-4 PLAYERS + VOICE CHAT) ===== */
            <div className="space-y-4">
              {/* Team Code & Invite Banner */}
              <div className="rounded-2xl bg-[#1F1D36] border-2 border-[#6366F1]/50 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold text-indigo-300 uppercase tracking-wider">
                    Share Team Code ({room.players.length}/{MAX_ROOM_PLAYERS} Players)
                  </div>
                  <div
                    data-testid="mp-room-code"
                    className="font-display text-3xl font-bold text-[#FBBF24] tracking-[0.18em] leading-tight mt-0.5"
                  >
                    {room.code}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(room.code, 'room-code')}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2B2748] hover:bg-[#38335E] text-white text-xs font-bold border border-[#494378] cursor-pointer"
                  >
                    {copiedTarget === 'room-code' ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    <span>{copiedTarget === 'room-code' ? 'Copied!' : 'Copy Code'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => copyText(buildInviteUrl(room.code), 'invite-link')}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FF6B2C] hover:bg-[#FF7B42] text-white text-xs font-bold cursor-pointer"
                  >
                    {copiedTarget === 'invite-link' ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <Link2 className="w-4 h-4" />
                    )}
                    <span>{copiedTarget === 'invite-link' ? 'Link Copied!' : 'Invite Link'}</span>
                  </button>
                </div>
              </div>

              {/* 4-Slot Player Roster Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Array.from({ length: MAX_ROOM_PLAYERS }, (_, idx) => {
                  const p = room.players[idx];
                  if (!p) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="rounded-2xl border-2 border-dashed border-[#2F2C4C] bg-[#141322]/70 p-3 flex flex-col items-center justify-center text-center min-h-[156px]"
                      >
                        <Users className="w-6 h-6 text-slate-600 mb-1.5" />
                        <div className="text-xs font-bold text-slate-500">Open Slot {idx + 1}</div>
                        <div className="text-[11px] text-slate-600 mt-0.5">Share Team Code</div>
                      </div>
                    );
                  }

                  const pSkin = getSkinById(p.skinId);
                  const isMe = p.id === playerId;

                  return (
                    <div
                      key={p.id}
                      data-testid={`mp-player-card-${idx}`}
                      className={`relative rounded-2xl border-2 p-3 flex flex-col items-center text-center transition-colors ${
                        p.speaking
                          ? 'bg-[#1F2C2A] border-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.35)]'
                          : isMe
                            ? 'bg-[#25223B] border-[#FF6B2C]'
                            : 'bg-[#1D1C2E] border-[#343152]'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between mb-1">
                        <span className="text-[10px] font-bold text-[#FBBF24] flex items-center gap-0.5">
                          {p.isHost ? (
                            <>
                              <Crown className="w-3.5 h-3.5 fill-current" />
                              <span>Host</span>
                            </>
                          ) : (
                            <span className="text-slate-400">P{idx + 1}</span>
                          )}
                        </span>
                        <span
                          className={`p-1 rounded-lg ${
                            p.micEnabled
                              ? p.speaking
                                ? 'bg-emerald-500 text-[#0B1612]'
                                : 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-[#2A2742] text-slate-400'
                          }`}
                          title={p.micEnabled ? 'Mic On' : 'Mic Muted'}
                        >
                          {p.micEnabled ? (
                            <Mic className="w-3.5 h-3.5" />
                          ) : (
                            <MicOff className="w-3.5 h-3.5" />
                          )}
                        </span>
                      </div>

                      <SkinAvatar
                        skin={pSkin}
                        characterId={p.characterId}
                        sizeClass="w-18 h-18"
                      />

                      <div className="mt-1.5 w-full">
                        <div className="font-display text-sm font-bold text-white truncate">
                          {isMe
                            ? p.name.toLowerCase() === 'you'
                              ? 'You'
                              : `${p.name} (You)`
                            : p.name}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-400 truncate">
                          {pSkin.name}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Live Voice Chat Bar + Change Skin */}
              <div className="rounded-2xl bg-[#1D1C2E] border border-[#312E4D] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    data-testid="mp-mic-toggle"
                    onClick={onToggleMic}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm transition-colors cursor-pointer ${
                      micEnabled
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-[#0B1612]'
                        : 'bg-[#292642] hover:bg-[#353154] text-white border border-[#3F3B63]'
                    }`}
                  >
                    {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4 text-rose-300" />}
                    <span>{micEnabled ? 'Mic Live · Talking' : 'Turn On Mic'}</span>
                  </button>

                  {micEnabled && (
                    <div className="flex items-center gap-1" aria-label="Microphone audio level">
                      {[0.15, 0.35, 0.55, 0.78].map((threshold, idx) => (
                        <span
                          key={idx}
                          className={`w-1.5 rounded-full transition-all ${
                            micLevel >= threshold ? 'bg-emerald-400 h-5' : 'bg-[#343152] h-2'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onOpenSkins}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#272440] hover:bg-[#343154] text-xs font-bold text-white border border-[#3E3A63] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FF6B2C]" />
                  <span>Switch Character / Skin</span>
                </button>
              </div>

              {/* Quick Lobby Chat */}
              <div className="rounded-2xl bg-[#141322] border border-[#2C2947] p-3">
                <div className="max-h-24 overflow-y-auto space-y-1 mb-2 pr-1">
                  {room.chat.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Talk on Mic above or drop a quick message in team chat...
                    </p>
                  ) : (
                    room.chat.map((m) => (
                      <div key={m.id} className="text-xs leading-snug">
                        <span className="font-bold text-[#FBBF24]">{m.playerName}: </span>
                        <span className="text-slate-200">{m.text}</span>
                      </div>
                    ))
                  )}
                </div>
                <form onSubmit={handleSubmitChat} className="flex items-center gap-2">
                  <input
                    type="text"
                    data-testid="mp-chat-input"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    maxLength={120}
                    placeholder="Say hi to your team..."
                    className="flex-1 rounded-xl bg-[#1D1C2E] border border-[#312E4D] focus:border-[#FF6B2C] px-3 py-1.5 text-xs sm:text-sm text-white outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Send message"
                    className="flex items-center justify-center w-9 h-9 rounded-xl bg-[#2B2748] hover:bg-[#3A3560] text-white cursor-pointer shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>

              {/* Quick Live Invite Friends Bar */}
              {cloudProfile && sortedPermanentFriends.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-400">Live Invite:</span>
                  {sortedPermanentFriends.slice(0, 4).map((f) => {
                    const p = lookupPresence(f.friendUid, f.friendCode);
                    const badge = formatPresenceBadge(p);
                    return (
                      <button
                        key={f.pairId}
                        type="button"
                        onClick={() =>
                          triggerLiveInvite({
                            accountId: f.friendUid,
                            friendCode: f.friendCode,
                            friendUid: f.friendUid,
                            friendName: f.name,
                            tag: `lobby-inv-${f.pairId}`,
                          })
                        }
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#222036] hover:bg-[#2F2C4A] text-xs font-semibold text-slate-200 border border-[#343152] cursor-pointer"
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            getPresenceToneStyles(badge.tone).dot
                          }`}
                        />
                        <span>
                          {invitedTag === `lobby-inv-${f.pairId}`
                            ? `Invited ${f.name}!`
                            : `Invite ${f.name}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Controls when inside Team Lobby on Room tab */}
        {room && activeTab === 'room' && (
          <div className="px-5 py-4 border-t border-[#2B2846] bg-[#161522] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              data-testid="mp-leave-room"
              onClick={onLeaveRoom}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#242038] hover:bg-rose-500/20 text-slate-200 hover:text-rose-200 text-sm font-bold border border-[#383558] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Leave Team</span>
            </button>

            {isHost ? (
              <button
                type="button"
                data-testid="mp-start-match"
                disabled={!canStart}
                onClick={onStartMatch}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-7 py-3 rounded-2xl bg-[#FF6B2C] hover:bg-[#FF7B42] disabled:bg-[#2A2742] disabled:text-slate-400 text-white font-display text-xl font-bold shadow-[0_5px_0_#B83B0A] disabled:shadow-none active:translate-y-0.5 transition-all cursor-pointer disabled:cursor-not-allowed"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>
                  {canStart
                    ? `Start Race (${room.players.length} Players)`
                    : 'Waiting for 1+ Friend...'}
                </span>
              </button>
            ) : (
              <div className="text-sm font-bold text-[#FBBF24]">
                Waiting for Host to start the race...
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
