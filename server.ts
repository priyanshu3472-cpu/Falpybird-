import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  MATCH_COUNTDOWN_MS,
  MAX_ROOM_PLAYERS,
  MultiplayerRoomManager,
  PresenceRegistry,
} from './src/game/multiplayerProtocol.ts';
import {
  extractClientIp,
  isAllowedWebSocketOrigin,
  isSafeRtcPayload,
  MAX_CONNECTIONS_PER_IP,
  MAX_TOTAL_CONNECTIONS,
  SocketRateLimiter,
  WS_MAX_PAYLOAD_BYTES,
} from './src/game/securityUtils.ts';
import type {
  ClientToServerMessage,
  MultiplayerRoomState,
  ServerToClientMessage,
} from './src/game/multiplayerProtocol.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline HTTP security headers (iframe-safe for AI Studio preview, microphone allowed for Voice Chat)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
    next();
  });

  const server = http.createServer(app);
  const manager = new MultiplayerRoomManager();
  const presence = new PresenceRegistry();
  const sockets = new Map<string, WebSocket>();
  const ipConnectionCounts = new Map<string, number>();
  const countdownTimers = new Map<string, ReturnType<typeof setTimeout>>();

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      rooms: manager.getRoomCount(),
      players: sockets.size,
    });
  });

  const sendJson = (ws: WebSocket | undefined, payload: ServerToClientMessage) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(payload));
  };

  const notifyPresenceForTarget = (target: { accountId?: string; friendCode?: string } | null) => {
    if (!target || (!target.accountId && !target.friendCode)) return;
    const info = presence.computePresence(target, manager);
    const watcherIds = presence.getWatcherSocketIdsFor(info);
    if (watcherIds.length === 0) return;
    const serialized = JSON.stringify({
      type: 'presence:update',
      presence: info,
    } satisfies ServerToClientMessage);
    for (const watcherId of watcherIds) {
      const watcherWs = sockets.get(watcherId);
      if (watcherWs && watcherWs.readyState === WebSocket.OPEN) {
        watcherWs.send(serialized);
      }
    }
  };

  const notifyPresenceForSocket = (socketId: string) => {
    const id = presence.getIdentity(socketId);
    if (id) {
      notifyPresenceForTarget({ accountId: id.accountId, friendCode: id.friendCode });
    }
  };

  const notifyPresenceForRoom = (room: MultiplayerRoomState | null) => {
    if (!room) return;
    for (const p of room.players) {
      notifyPresenceForSocket(p.id);
    }
  };

  const broadcastRoom = (room: MultiplayerRoomState | null) => {
    if (!room) return;
    const msg: ServerToClientMessage = { type: 'room:state', room };
    const serialized = JSON.stringify(msg);
    for (const player of room.players) {
      const ws = sockets.get(player.id);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(serialized);
      }
    }
    notifyPresenceForRoom(room);
  };

  const clearRoomTimer = (code: string) => {
    const existing = countdownTimers.get(code);
    if (existing) {
      clearTimeout(existing);
      countdownTimers.delete(code);
    }
  };

  const wss = new WebSocketServer({
    server,
    path: '/ws/multiplayer',
    maxPayload: WS_MAX_PAYLOAD_BYTES,
    verifyClient: (info, done) => {
      const origin = info.origin || info.req.headers.origin;
      const host = info.req.headers.host;
      if (!isAllowedWebSocketOrigin(origin, host, process.env.ALLOWED_ORIGINS)) {
        done(false, 403, 'Origin not allowed');
        return;
      }
      if (sockets.size >= MAX_TOTAL_CONNECTIONS) {
        done(false, 503, 'Server at capacity');
        return;
      }
      const clientIp = extractClientIp(info.req);
      const existingCount = ipConnectionCounts.get(clientIp) ?? 0;
      if (existingCount >= MAX_CONNECTIONS_PER_IP) {
        done(false, 429, 'Too many concurrent connections');
        return;
      }
      done(true);
    },
  });

  // Heartbeat to prune dead sockets cleanly
  const aliveSockets = new WeakSet<WebSocket>();
  const heartbeatInterval = setInterval(() => {
    for (const ws of wss.clients) {
      if (!aliveSockets.has(ws)) {
        ws.terminate();
        continue;
      }
      aliveSockets.delete(ws);
      ws.ping();
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  wss.on('connection', (ws, req) => {
    const playerId = `p_${crypto.randomBytes(6).toString('hex')}`;
    const clientIp = extractClientIp(req);
    const limiter = new SocketRateLimiter();

    ipConnectionCounts.set(clientIp, (ipConnectionCounts.get(clientIp) ?? 0) + 1);
    sockets.set(playerId, ws);
    aliveSockets.add(ws);

    ws.on('pong', () => {
      aliveSockets.add(ws);
    });

    sendJson(ws, { type: 'welcome', playerId });

    ws.on('message', (rawData) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(String(rawData)) as ClientToServerMessage;
      } catch {
        return;
      }

      if (!msg || typeof msg.type !== 'string') return;

      const bucket =
        msg.type === 'player:state'
          ? 'telemetry'
          : msg.type === 'lobby:chat'
            ? 'chat'
            : msg.type === 'rtc:offer' || msg.type === 'rtc:answer' || msg.type === 'rtc:ice'
              ? 'rtc'
              : 'control';

      if (!limiter.allow(bucket)) {
        if (bucket === 'chat') {
          sendJson(ws, { type: 'room:error', message: 'You are sending messages too fast. Slow down a bit!' });
        }
        return;
      }

      switch (msg.type) {
        case 'presence:identify': {
          const rec = presence.identify(playerId, {
            accountId: msg.accountId,
            friendCode: msg.friendCode,
            name: msg.name,
          });
          if (rec) {
            notifyPresenceForTarget({ accountId: rec.accountId, friendCode: rec.friendCode });
          }
          break;
        }

        case 'presence:activity': {
          const rec = presence.setBaseActivity(playerId, msg.activity);
          if (rec) {
            notifyPresenceForTarget({ accountId: rec.accountId, friendCode: rec.friendCode });
          }
          break;
        }

        case 'presence:watch': {
          presence.setWatchList(
            playerId,
            Array.isArray(msg.accountIds) ? msg.accountIds : [],
            Array.isArray(msg.friendCodes) ? msg.friendCodes : []
          );
          const snapshot = presence.getSnapshotForWatcher(playerId, manager);
          sendJson(ws, { type: 'presence:snapshot', presences: snapshot });
          break;
        }

        case 'team:invite': {
          const room = manager.getPlayerRoom(playerId);
          if (!room) {
            sendJson(ws, {
              type: 'room:error',
              message: 'Create or join a Team Room first to send a live team invite.',
            });
            break;
          }
          const sender = room.players.find((p) => p.id === playerId);
          const identity = presence.getIdentity(playerId);
          const targetSockets = presence.getTargetSocketIds({
            accountId: msg.targetAccountId,
            friendCode: msg.targetFriendCode,
          });

          const invitePayload: ServerToClientMessage = {
            type: 'team:invite',
            invite: {
              id: `inv_${crypto.randomBytes(4).toString('hex')}`,
              fromAccountId: identity?.accountId ?? playerId,
              fromName: sender?.name ?? identity?.name ?? 'Dragon',
              fromCode: sender?.friendCode ?? identity?.friendCode ?? '',
              teamCode: room.code,
              playerCount: room.players.length,
              maxPlayers: MAX_ROOM_PLAYERS,
              receivedAt: Date.now(),
            },
          };

          for (const targetSocketId of targetSockets) {
            if (targetSocketId === playerId) continue;
            sendJson(sockets.get(targetSocketId), invitePayload);
          }
          break;
        }

        case 'room:create': {
          const res = manager.createRoom(playerId, msg.profile);
          if (res.error) {
            sendJson(ws, { type: 'room:error', message: res.error });
            break;
          }
          if (res.previousRoom) broadcastRoom(res.previousRoom);
          if (res.room) broadcastRoom(res.room);
          break;
        }

        case 'room:join': {
          const res = manager.joinRoom(msg.code, playerId, msg.profile);
          if (res.error) {
            sendJson(ws, { type: 'room:error', message: res.error });
            break;
          }
          if (res.previousRoom) broadcastRoom(res.previousRoom);
          if (res.room) broadcastRoom(res.room);
          break;
        }

        case 'room:leave': {
          const currentRoom = manager.getPlayerRoom(playerId);
          const remaining = manager.leaveRoom(playerId);
          if (currentRoom && !remaining) {
            clearRoomTimer(currentRoom.code);
          }
          if (remaining) broadcastRoom(remaining);
          sendJson(ws, { type: 'room:left' });
          notifyPresenceForSocket(playerId);
          break;
        }

        case 'player:profile': {
          const updated = manager.updateProfile(playerId, msg.profile);
          if (updated) broadcastRoom(updated);
          break;
        }

        case 'player:mic': {
          const updated = manager.setMicState(playerId, msg.micEnabled, msg.speaking);
          if (updated) broadcastRoom(updated);
          break;
        }

        case 'lobby:chat': {
          const updated = manager.addChatMessage(playerId, msg.text);
          if (updated) broadcastRoom(updated);
          break;
        }

        case 'match:start': {
          const res = manager.startMatch(playerId);
          if (res.error) {
            sendJson(ws, { type: 'room:error', message: res.error });
            break;
          }
          if (res.room) {
            const code = res.room.code;
            broadcastRoom(res.room);
            clearRoomTimer(code);
            const timer = setTimeout(() => {
              countdownTimers.delete(code);
              const started = manager.beginPlaying(code);
              if (started) broadcastRoom(started);
            }, MATCH_COUNTDOWN_MS);
            countdownTimers.set(code, timer);
          }
          break;
        }

        case 'match:lobby': {
          const res = manager.returnToLobby(playerId);
          if (res.error) {
            sendJson(ws, { type: 'room:error', message: res.error });
            break;
          }
          if (res.room) {
            clearRoomTimer(res.room.code);
            broadcastRoom(res.room);
          }
          break;
        }

        case 'player:state': {
          const res = manager.updateTelemetry(playerId, msg.telemetry);
          if (!res) break;
          if (res.statusChanged) {
            broadcastRoom(res.room);
          } else {
            // Lightweight telemetry relay to peers in the same room
            const relay = JSON.stringify({
              type: 'player:telemetry',
              playerId,
              telemetry: msg.telemetry,
            } satisfies ServerToClientMessage);
            for (const peer of res.room.players) {
              if (peer.id === playerId) continue;
              const peerWs = sockets.get(peer.id);
              if (peerWs && peerWs.readyState === WebSocket.OPEN) {
                peerWs.send(relay);
              }
            }
          }
          break;
        }

        case 'rtc:offer': {
          if (!manager.areInSameRoom(playerId, msg.targetId) || !isSafeRtcPayload(msg.sdp)) break;
          sendJson(sockets.get(msg.targetId), {
            type: 'rtc:offer',
            fromId: playerId,
            sdp: msg.sdp,
          });
          break;
        }

        case 'rtc:answer': {
          if (!manager.areInSameRoom(playerId, msg.targetId) || !isSafeRtcPayload(msg.sdp)) break;
          sendJson(sockets.get(msg.targetId), {
            type: 'rtc:answer',
            fromId: playerId,
            sdp: msg.sdp,
          });
          break;
        }

        case 'rtc:ice': {
          if (!manager.areInSameRoom(playerId, msg.targetId) || !isSafeRtcPayload(msg.candidate)) break;
          sendJson(sockets.get(msg.targetId), {
            type: 'rtc:ice',
            fromId: playerId,
            candidate: msg.candidate,
          });
          break;
        }
      }
    });

    ws.on('close', () => {
      sockets.delete(playerId);
      const nextCount = (ipConnectionCounts.get(clientIp) ?? 1) - 1;
      if (nextCount <= 0) ipConnectionCounts.delete(clientIp);
      else ipConnectionCounts.set(clientIp, nextCount);
      const removedIdentity = presence.removeSocket(playerId);
      const currentRoom = manager.getPlayerRoom(playerId);
      const remaining = manager.leaveRoom(playerId);
      if (currentRoom && !remaining) {
        clearRoomTimer(currentRoom.code);
      }
      if (remaining) {
        broadcastRoom(remaining);
      }
      if (removedIdentity) {
        notifyPresenceForTarget({
          accountId: removedIdentity.accountId,
          friendCode: removedIdentity.friendCode,
        });
      }
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    if (fs.existsSync(indexHtml)) {
      app.use(
        '/assets',
        express.static(path.join(distDir, 'assets'), { maxAge: '30d', immutable: true })
      );
      app.use(express.static(distDir, { maxAge: '1h' }));
      app.get('*', (_req, res) => {
        res.sendFile(indexHtml);
      });
    } else {
      // Backend-only WebSocket hosting mode (e.g. Render / Railway paired with Vercel frontend)
      app.get('/', (_req, res) => {
        res.json({
          ok: true,
          service: 'dragon-flap-multiplayer',
          wsPath: '/ws/multiplayer',
          rooms: manager.getRoomCount(),
          players: sockets.size,
        });
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Dragon Flap server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Dragon Flap server:', err);
  process.exit(1);
});
