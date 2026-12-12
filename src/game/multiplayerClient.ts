import { resolveMultiplayerWsUrl } from './multiplayerProtocol';
import type {
  ClientToServerMessage,
  FriendPresenceInfo,
  IncomingTeamInvite,
  MultiplayerRoomState,
  PlayerProfileInput,
  PlayerTelemetryUpdate,
  ServerToClientMessage,
} from './multiplayerProtocol';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'unavailable';

export interface MultiplayerClientState {
  status: ConnectionStatus;
  playerId: string | null;
  room: MultiplayerRoomState | null;
  error: string | null;
  micEnabled: boolean;
  micSpeaking: boolean;
  micLevel: number;
  micError: string | null;
  presenceMap: Record<string, FriendPresenceInfo>;
  incomingInvites: IncomingTeamInvite[];
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

type StateListener = (state: MultiplayerClientState) => void;
type TelemetryListener = (playerId: string, telemetry: PlayerTelemetryUpdate) => void;

function resolveWebSocketUrl(): string {
  return resolveMultiplayerWsUrl({
    envWsUrl: import.meta.env?.VITE_WS_URL,
    protocol: window.location.protocol,
    host: window.location.host,
    hostname: window.location.hostname,
  });
}

function isRemoteWsUrl(wsUrl: string): boolean {
  try {
    const parsed = new URL(wsUrl);
    return parsed.host !== window.location.host;
  } catch {
    return false;
  }
}

function wakeRemoteServerIfNeeded(wsUrl: string): void {
  if (!isRemoteWsUrl(wsUrl) || typeof fetch !== 'function') return;
  try {
    const parsed = new URL(wsUrl);
    const httpProto = parsed.protocol === 'wss:' ? 'https:' : 'http:';
    void fetch(`${httpProto}//${parsed.host}/api/health`, { mode: 'no-cors' }).catch(() => {});
  } catch {
    // Ignore wake-up errors; WebSocket retry handles connection
  }
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private shouldStayConnected = false;
  private reconnectAttempts = 0;

  private readonly stateListeners = new Set<StateListener>();
  private readonly telemetryListeners = new Set<TelemetryListener>();
  private readonly peers = new Map<string, RTCPeerConnection>();
  private readonly remoteAudioEls = new Map<string, HTMLAudioElement>();
  private readonly pendingIce = new Map<string, RTCIceCandidateInit[]>();

  private localStream: MediaStream | null = null;
  private voiceAudioCtx: AudioContext | null = null;
  private voiceAnalyser: AnalyserNode | null = null;
  private voiceMonitorTimer: number | null = null;
  private lastSentSpeaking = false;

  private pendingQueue: ClientToServerMessage[] = [];
  private presenceIdentity: { accountId: string; friendCode: string; name: string } | null = null;
  private soloActivity: 'online' | 'playing_solo' = 'online';
  private watchedFriends: { accountIds: string[]; friendCodes: string[] } = {
    accountIds: [],
    friendCodes: [],
  };

  private state: MultiplayerClientState = {
    status: 'disconnected',
    playerId: null,
    room: null,
    error: null,
    micEnabled: false,
    micSpeaking: false,
    micLevel: 0,
    micError: null,
    presenceMap: {},
    incomingInvites: [],
  };

  getState(): MultiplayerClientState {
    return this.state;
  }

  subscribe(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.state);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  onTelemetry(listener: TelemetryListener): () => void {
    this.telemetryListeners.add(listener);
    return () => {
      this.telemetryListeners.delete(listener);
    };
  }

  private emit(patch: Partial<MultiplayerClientState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.stateListeners) {
      listener(this.state);
    }
  }

  clearError(): void {
    if (this.state.error) {
      this.emit({ error: null });
    }
  }

  connect(): void {
    this.shouldStayConnected = true;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.emit({ status: 'connecting', error: null });

    const wsUrl = resolveWebSocketUrl();
    const remoteBackend = isRemoteWsUrl(wsUrl);
    if (this.reconnectAttempts === 0) {
      wakeRemoteServerIfNeeded(wsUrl);
    }

    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
    } catch {
      this.emit({
        status: 'unavailable',
        error: 'Multiplayer server is unavailable in this environment.',
      });
      return;
    }

    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.emit({ status: 'connected', error: null });
      // Sync live presence identity, activity, and friend watchlist immediately on open/reconnect
      if (this.presenceIdentity) {
        this.send({ type: 'presence:identify', ...this.presenceIdentity });
        this.send({ type: 'presence:activity', activity: this.soloActivity });
      }
      if (
        this.watchedFriends.accountIds.length > 0 ||
        this.watchedFriends.friendCodes.length > 0
      ) {
        this.send({
          type: 'presence:watch',
          accountIds: this.watchedFriends.accountIds,
          friendCodes: this.watchedFriends.friendCodes,
        });
      }
      const queued = [...this.pendingQueue];
      this.pendingQueue = [];
      for (const msg of queued) {
        this.send(msg);
      }
    };

    ws.onmessage = (event) => {
      let msg: ServerToClientMessage;
      try {
        msg = JSON.parse(String(event.data)) as ServerToClientMessage;
      } catch {
        return;
      }
      this.handleMessage(msg);
    };

    ws.onerror = () => {
      // onclose handles retry/fallback cleanly
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null;
      }
      if (!this.shouldStayConnected) {
        this.emit({ status: 'disconnected', playerId: null, room: null });
        return;
      }

      this.reconnectAttempts += 1;
      const maxAttempts = remoteBackend ? 12 : 4;
      if (this.reconnectAttempts > maxAttempts) {
        this.emit({
          status: 'unavailable',
          room: null,
          error: remoteBackend
            ? 'Multiplayer server is waking up or unreachable. Tap Retry in a few seconds!'
            : 'Could not reach the real-time multiplayer server. Make sure the Node server is running (or configure VITE_WS_URL).',
        });
        return;
      }

      this.emit({ status: 'connecting' });
      const delay = Math.min(3500, 600 * this.reconnectAttempts);
      this.reconnectTimer = window.setTimeout(() => {
        this.reconnectTimer = null;
        if (this.shouldStayConnected) {
          this.connect();
        }
      }, delay);
    };
  }

  disconnect(): void {
    this.shouldStayConnected = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopMicrophone(false);
    this.teardownAllPeers();
    this.pendingQueue = [];
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
    this.emit({
      status: 'disconnected',
      playerId: null,
      room: null,
      error: null,
      micEnabled: false,
      micSpeaking: false,
      micLevel: 0,
    });
  }

  private send(msg: ClientToServerMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else if (msg.type === 'room:create' || msg.type === 'room:join') {
      this.pendingQueue.push(msg);
      this.connect();
    }
  }

  createRoom(profile: PlayerProfileInput): void {
    this.emit({ error: null });
    this.connect();
    this.send({ type: 'room:create', profile });
  }

  joinRoom(code: string, profile: PlayerProfileInput): void {
    this.emit({ error: null });
    this.connect();
    this.send({ type: 'room:join', code, profile });
  }

  leaveRoom(): void {
    this.stopMicrophone(false);
    this.teardownAllPeers();
    this.send({ type: 'room:leave' });
    this.emit({ room: null, error: null });
  }

  updateProfile(profile: Partial<PlayerProfileInput>): void {
    if (!this.state.room) return;
    this.send({ type: 'player:profile', profile });
  }

  sendChat(text: string): void {
    if (!this.state.room || !text.trim()) return;
    this.send({ type: 'lobby:chat', text });
  }

  startMatch(): void {
    if (!this.state.room) return;
    this.send({ type: 'match:start' });
  }

  returnToLobby(): void {
    if (!this.state.room) return;
    this.send({ type: 'match:lobby' });
  }

  sendTelemetry(telemetry: PlayerTelemetryUpdate): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.state.room) return;
    this.ws.send(JSON.stringify({ type: 'player:state', telemetry } satisfies ClientToServerMessage));
  }

  identifyPresence(accountId: string, friendCode: string, name: string): void {
    const cleanAcct = accountId.trim();
    const cleanCode = friendCode.trim().toUpperCase();
    const cleanName = name.trim() || 'Dragon';
    if (!cleanAcct && !cleanCode) return;

    const prev = this.presenceIdentity;
    if (
      prev &&
      prev.accountId === cleanAcct &&
      prev.friendCode === cleanCode &&
      prev.name === cleanName &&
      this.ws?.readyState === WebSocket.OPEN
    ) {
      return;
    }

    this.presenceIdentity = { accountId: cleanAcct, friendCode: cleanCode, name: cleanName };
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send({ type: 'presence:identify', accountId: cleanAcct, friendCode: cleanCode, name: cleanName });
    } else {
      this.connect();
    }
  }

  setSoloActivity(isPlayingSolo: boolean): void {
    const next: 'online' | 'playing_solo' = isPlayingSolo ? 'playing_solo' : 'online';
    if (this.soloActivity === next) return;
    this.soloActivity = next;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send({ type: 'presence:activity', activity: next });
    }
  }

  watchFriends(accountIds: string[], friendCodes: string[]): void {
    const dedupAccts = Array.from(new Set(accountIds.filter(Boolean)));
    const dedupCodes = Array.from(new Set(friendCodes.map((c) => c.trim().toUpperCase()).filter(Boolean)));
    this.watchedFriends = { accountIds: dedupAccts, friendCodes: dedupCodes };
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send({ type: 'presence:watch', accountIds: dedupAccts, friendCodes: dedupCodes });
    } else if (dedupAccts.length > 0 || dedupCodes.length > 0) {
      this.connect();
    }
  }

  sendTeamInvite(target: { targetAccountId?: string; targetFriendCode?: string }): void {
    if (!this.state.room) return;
    this.send({
      type: 'team:invite',
      targetAccountId: target.targetAccountId,
      targetFriendCode: target.targetFriendCode,
    });
  }

  dismissInvite(inviteId: string): void {
    const next = this.state.incomingInvites.filter((i) => i.id !== inviteId);
    if (next.length !== this.state.incomingInvites.length) {
      this.emit({ incomingInvites: next });
    }
  }

  // ===== Real WebRTC Mesh Voice Chat =====

  async toggleMic(): Promise<void> {
    if (this.state.micEnabled) {
      this.stopMicrophone(true);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.emit({
        micError: 'Microphone is not supported in this browser.',
        micEnabled: false,
      });
      return;
    }

    this.emit({ micError: null });

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      this.localStream = stream;
      this.startVoiceActivityMonitor(stream);
      this.emit({ micEnabled: true, micError: null });
      this.send({ type: 'player:mic', micEnabled: true, speaking: false });

      // Attach local audio track to all existing peer connections and renegotiate
      await this.syncPeersWithRoom(this.state.room, true);
    } catch (err) {
      const message =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Microphone permission denied. Allow mic access in your browser bar to talk!'
          : err instanceof DOMException && err.name === 'NotFoundError'
            ? 'No microphone detected on this device.'
            : 'Could not turn on microphone.';
      this.emit({ micEnabled: false, micSpeaking: false, micLevel: 0, micError: message });
    }
  }

  private stopMicrophone(notifyServer: boolean): void {
    if (this.voiceMonitorTimer !== null) {
      window.clearInterval(this.voiceMonitorTimer);
      this.voiceMonitorTimer = null;
    }
    if (this.voiceAudioCtx) {
      void this.voiceAudioCtx.close().catch(() => {});
      this.voiceAudioCtx = null;
      this.voiceAnalyser = null;
    }
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        track.stop();
      }
      this.localStream = null;
    }
    // Remove outgoing audio tracks from active peers
    for (const pc of this.peers.values()) {
      for (const sender of pc.getSenders()) {
        if (sender.track && sender.track.kind === 'audio') {
          try {
            pc.removeTrack(sender);
          } catch {
            // Ignore
          }
        }
      }
    }
    this.lastSentSpeaking = false;
    this.emit({ micEnabled: false, micSpeaking: false, micLevel: 0 });
    if (notifyServer && this.state.room) {
      this.send({ type: 'player:mic', micEnabled: false, speaking: false });
    }
  }

  private startVoiceActivityMonitor(stream: MediaStream): void {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      this.voiceAudioCtx = ctx;
      this.voiceAnalyser = analyser;

      const data = new Uint8Array(analyser.frequencyBinCount);
      this.voiceMonitorTimer = window.setInterval(() => {
        if (!this.voiceAnalyser || !this.state.micEnabled) return;
        this.voiceAnalyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        const normalized = Math.min(1, avg / 55);
        const speaking = normalized > 0.16;

        if (speaking !== this.lastSentSpeaking) {
          this.lastSentSpeaking = speaking;
          if (this.state.room) {
            this.send({ type: 'player:mic', micEnabled: true, speaking });
          }
        }
        this.emit({ micSpeaking: speaking, micLevel: normalized });
      }, 140);
    } catch {
      // Voice activity visualization is optional; WebRTC audio still works
    }
  }

  private handleMessage(msg: ServerToClientMessage): void {
    switch (msg.type) {
      case 'welcome': {
        this.emit({ playerId: msg.playerId });
        break;
      }

      case 'room:state': {
        this.emit({ room: msg.room, error: null });
        void this.syncPeersWithRoom(msg.room, false);
        break;
      }

      case 'room:left': {
        this.teardownAllPeers();
        this.emit({ room: null });
        break;
      }

      case 'room:error': {
        this.emit({ error: msg.message });
        break;
      }

      case 'player:telemetry': {
        for (const listener of this.telemetryListeners) {
          listener(msg.playerId, msg.telemetry);
        }
        break;
      }

      case 'presence:snapshot': {
        const nextMap: Record<string, FriendPresenceInfo> = { ...this.state.presenceMap };
        for (const p of msg.presences) {
          if (p.accountId) nextMap[p.accountId] = p;
          if (p.friendCode) nextMap[p.friendCode.toUpperCase()] = p;
        }
        this.emit({ presenceMap: nextMap });
        break;
      }

      case 'presence:update': {
        const nextMap: Record<string, FriendPresenceInfo> = { ...this.state.presenceMap };
        if (msg.presence.accountId) nextMap[msg.presence.accountId] = msg.presence;
        if (msg.presence.friendCode) nextMap[msg.presence.friendCode.toUpperCase()] = msg.presence;
        this.emit({ presenceMap: nextMap });
        break;
      }

      case 'team:invite': {
        // Deduplicate by teamCode + sender so repeat clicks refresh cleanly
        const filtered = this.state.incomingInvites.filter(
          (item) => !(item.teamCode === msg.invite.teamCode && item.fromAccountId === msg.invite.fromAccountId)
        );
        this.emit({
          incomingInvites: [msg.invite, ...filtered].slice(0, 4),
        });
        break;
      }

      case 'rtc:offer': {
        void this.handleRemoteOffer(msg.fromId, msg.sdp as RTCSessionDescriptionInit);
        break;
      }

      case 'rtc:answer': {
        void this.handleRemoteAnswer(msg.fromId, msg.sdp as RTCSessionDescriptionInit);
        break;
      }

      case 'rtc:ice': {
        void this.handleRemoteIce(msg.fromId, msg.candidate as RTCIceCandidateInit);
        break;
      }
    }
  }

  private createPeerConnection(peerId: string): RTCPeerConnection | null {
    if (typeof RTCPeerConnection === 'undefined') return null;

    const existing = this.peers.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.peers.set(peerId, pc);

    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.send({ type: 'rtc:ice', targetId: peerId, candidate: e.candidate.toJSON() });
      }
    };

    pc.ontrack = (e) => {
      const [remoteStream] = e.streams;
      if (!remoteStream) return;
      let audioEl = this.remoteAudioEls.get(peerId);
      if (!audioEl) {
        audioEl = document.createElement('audio');
        audioEl.autoplay = true;
        audioEl.setAttribute('playsinline', 'true');
        audioEl.style.display = 'none';
        document.body.appendChild(audioEl);
        this.remoteAudioEls.set(peerId, audioEl);
      }
      audioEl.srcObject = remoteStream;
      void audioEl.play().catch(() => {});
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.removePeer(peerId);
      }
    };

    return pc;
  }

  private async syncPeersWithRoom(
    room: MultiplayerRoomState | null,
    forceRenegotiate: boolean
  ): Promise<void> {
    const myId = this.state.playerId;
    if (!room || !myId) {
      this.teardownAllPeers();
      return;
    }

    const activePeerIds = new Set(room.players.filter((p) => p.id !== myId).map((p) => p.id));

    // Prune departed peers
    for (const peerId of Array.from(this.peers.keys())) {
      if (!activePeerIds.has(peerId)) {
        this.removePeer(peerId);
      }
    }

    // Establish connections with current peers when either side has mic enabled or already connected
    const anyMicActive =
      this.state.micEnabled || room.players.some((p) => p.micEnabled);
    if (!anyMicActive) return;

    for (const peerId of activePeerIds) {
      const hadPeer = this.peers.has(peerId);
      const pc = this.createPeerConnection(peerId);
      if (!pc) continue;

      if (this.localStream) {
        const existingTrackIds = new Set(
          pc
            .getSenders()
            .map((s) => s.track?.id)
            .filter(Boolean)
        );
        for (const track of this.localStream.getAudioTracks()) {
          if (!existingTrackIds.has(track.id)) {
            pc.addTrack(track, this.localStream);
          }
        }
      }

      // Deterministic offerer rule prevents offer glare (or renegotiate when local mic turned on)
      const shouldOffer = forceRenegotiate || (!hadPeer && myId < peerId);
      if (shouldOffer && pc.signalingState === 'stable') {
        try {
          const offer = await pc.createOffer({ offerToReceiveAudio: true });
          await pc.setLocalDescription(offer);
          this.send({ type: 'rtc:offer', targetId: peerId, sdp: offer });
        } catch {
          // Ignore transient signaling race
        }
      }
    }
  }

  private async handleRemoteOffer(fromId: string, sdp: RTCSessionDescriptionInit): Promise<void> {
    const pc = this.createPeerConnection(fromId);
    if (!pc) return;
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      await this.flushPendingIce(fromId, pc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.send({ type: 'rtc:answer', targetId: fromId, sdp: answer });
    } catch {
      // Ignore signaling conflict
    }
  }

  private async handleRemoteAnswer(fromId: string, sdp: RTCSessionDescriptionInit): Promise<void> {
    const pc = this.peers.get(fromId);
    if (!pc) return;
    try {
      if (pc.signalingState === 'have-local-offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await this.flushPendingIce(fromId, pc);
      }
    } catch {
      // Ignore stale answer
    }
  }

  private async handleRemoteIce(fromId: string, candidate: RTCIceCandidateInit): Promise<void> {
    const pc = this.peers.get(fromId);
    if (!pc || !pc.remoteDescription) {
      const list = this.pendingIce.get(fromId) ?? [];
      list.push(candidate);
      this.pendingIce.set(fromId, list);
      return;
    }
    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {
      // Ignore late ICE candidate
    }
  }

  private async flushPendingIce(peerId: string, pc: RTCPeerConnection): Promise<void> {
    const queued = this.pendingIce.get(peerId);
    if (!queued || queued.length === 0) return;
    this.pendingIce.delete(peerId);
    for (const c of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(c));
      } catch {
        // Ignore
      }
    }
  }

  private removePeer(peerId: string): void {
    const pc = this.peers.get(peerId);
    if (pc) {
      try {
        pc.close();
      } catch {
        // Ignore
      }
      this.peers.delete(peerId);
    }
    this.pendingIce.delete(peerId);
    const audioEl = this.remoteAudioEls.get(peerId);
    if (audioEl) {
      audioEl.srcObject = null;
      audioEl.remove();
      this.remoteAudioEls.delete(peerId);
    }
  }

  private teardownAllPeers(): void {
    for (const peerId of Array.from(this.peers.keys())) {
      this.removePeer(peerId);
    }
  }
}

export const multiplayerClient = new MultiplayerClient();
