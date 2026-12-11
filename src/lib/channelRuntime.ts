import crypto from 'crypto';
import type { IncomingMessage } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { adminAuth } from './firebase-admin.ts';
import {
  getChannelById,
  getOrCreateUser,
  recordCrowdUtcPayout,
  syncChannelListenerCount,
  updateChannelPlayback,
  upsertChannelListenerPresence,
} from '../db/channels.ts';

export interface ConnectedListener {
  userId: number;
  uid: string;
  displayName: string;
  connectionMode: 'wifi_network' | 'bluetooth';
  sockets: Set<WebSocket>;
}

export interface ChannelRoomState {
  channelId: number;
  hostUserId: number;
  isPlaying: boolean;
  isLive: boolean;
  currentTrackTitle: string;
  playbackPositionSec: number;
  listeners: Map<number, ConnectedListener>; // keyed by userId (excluding host)
}

interface AuthedSocketState {
  ws: WebSocket;
  userId: number;
  uid: string;
  displayName: string;
  email: string;
  networkSignature: string;
  joinedChannelId: number | null;
}

const NETWORK_SALT = process.env['APP_URL'] || 'covenant-wifi-proximity-v1';

export function extractClientIp(req: IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  let ip = '';
  if (typeof forwarded === 'string' && forwarded.trim()) {
    ip = forwarded.split(',')[0].trim();
  } else if (Array.isArray(forwarded) && forwarded.length > 0) {
    ip = forwarded[0].trim();
  } else {
    ip = req.socket?.remoteAddress || '127.0.0.1';
  }
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  }
  return ip || '127.0.0.1';
}

export function deriveNetworkSignature(req: IncomingMessage, customRoomKey?: string | null): {
  networkSignature: string;
  networkLabel: string;
  isCustomRoom: boolean;
} {
  const cleanRoom = typeof customRoomKey === 'string' ? customRoomKey.trim() : '';
  if (cleanRoom) {
    const normalized = cleanRoom.toLowerCase();
    const digest = crypto
      .createHash('sha256')
      .update(`${NETWORK_SALT}:room:${normalized}`)
      .digest('hex')
      .slice(0, 12);
    return {
      networkSignature: `net-${digest}`,
      networkLabel: cleanRoom.slice(0, 48),
      isCustomRoom: true,
    };
  }

  const rawIp = extractClientIp(req);
  // Group IPv4 addresses by /24 local Wi-Fi subnet or exact public NAT IP
  const ipv4Parts = rawIp.split('.');
  const groupKey =
    ipv4Parts.length === 4 ? `${ipv4Parts[0]}.${ipv4Parts[1]}.${ipv4Parts[2]}.0/24` : rawIp;

  const digest = crypto
    .createHash('sha256')
    .update(`${NETWORK_SALT}:ip:${groupKey}`)
    .digest('hex')
    .slice(0, 12);

  return {
    networkSignature: `wifi-${digest}`,
    networkLabel: rawIp === '127.0.0.1' || rawIp === '::1' ? 'Local Dev Wi-Fi' : `Wi-Fi Subnet ${digest.slice(0, 4).toUpperCase()}`,
    isCustomRoom: false,
  };
}

export function computeCrowdMultiplier(listenerCount: number): number {
  if (listenerCount <= 0) return 1.0;
  return Number((1 + (listenerCount - 1) * 0.25).toFixed(2));
}

export function computeTickPayout(listenerCount: number): {
  multiplier: number;
  hostUtcTick: number;
  perListenerUtcTick: number;
  hostRatePerMin: number;
} {
  if (listenerCount <= 0) {
    return {
      multiplier: 1.0,
      hostUtcTick: 0,
      perListenerUtcTick: 0,
      hostRatePerMin: 0,
    };
  }
  const multiplier = computeCrowdMultiplier(listenerCount);
  // Base 0.20 UTC per 10s per listener, multiplied by crowd bonus
  const hostUtcTick = Number((0.2 * listenerCount * multiplier).toFixed(4));
  const perListenerUtcTick = Number((0.1 * (1 + 0.05 * Math.min(listenerCount, 10))).toFixed(4));
  const hostRatePerMin = Number((hostUtcTick * 6).toFixed(2));
  return {
    multiplier,
    hostUtcTick,
    perListenerUtcTick,
    hostRatePerMin,
  };
}

export function sanitizeMusicEmbedUrl(platform: string, rawUrl: string): {
  playlistUrl: string;
  embedUrl: string;
} {
  const clean = (rawUrl || '').trim();
  if (!clean) {
    throw new Error('Playlist URL or track ID is required.');
  }

  // Block dangerous URI schemes immediately
  if (/^(javascript|data|vbscript|file):/i.test(clean)) {
    throw new Error('Invalid playlist URL scheme.');
  }

  if (platform === 'youtube_music') {
    const listMatch = clean.match(/[?&]list=([a-zA-Z0-9_-]+)/);
    if (listMatch && listMatch[1]) {
      return {
        playlistUrl: `https://music.youtube.com/playlist?list=${listMatch[1]}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${listMatch[1]}`,
      };
    }
    const videoMatch = clean.match(/(?:watch\?v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
    if (videoMatch && videoMatch[1]) {
      return {
        playlistUrl: `https://music.youtube.com/watch?v=${videoMatch[1]}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoMatch[1]}`,
      };
    }
    if (/^[a-zA-Z0-9_-]{11}$/.test(clean)) {
      return {
        playlistUrl: `https://music.youtube.com/watch?v=${clean}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${clean}`,
      };
    }
    if (/^(PL|RD|OL)[a-zA-Z0-9_-]+$/.test(clean)) {
      return {
        playlistUrl: `https://music.youtube.com/playlist?list=${clean}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${clean}`,
      };
    }
    throw new Error('Enter a valid YouTube or YouTube Music playlist or video URL.');
  }

  // Default: Spotify
  const playlistMatch = clean.match(/playlist[/:]([a-zA-Z0-9]+)/);
  if (playlistMatch && playlistMatch[1]) {
    return {
      playlistUrl: `https://open.spotify.com/playlist/${playlistMatch[1]}`,
      embedUrl: `https://open.spotify.com/embed/playlist/${playlistMatch[1]}?utm_source=generator&theme=0`,
    };
  }
  const albumMatch = clean.match(/album[/:]([a-zA-Z0-9]+)/);
  if (albumMatch && albumMatch[1]) {
    return {
      playlistUrl: `https://open.spotify.com/album/${albumMatch[1]}`,
      embedUrl: `https://open.spotify.com/embed/album/${albumMatch[1]}?utm_source=generator&theme=0`,
    };
  }
  const trackMatch = clean.match(/track[/:]([a-zA-Z0-9]+)/);
  if (trackMatch && trackMatch[1]) {
    return {
      playlistUrl: `https://open.spotify.com/track/${trackMatch[1]}`,
      embedUrl: `https://open.spotify.com/embed/track/${trackMatch[1]}?utm_source=generator&theme=0`,
    };
  }
  if (/^[a-zA-Z0-9]{16,32}$/.test(clean)) {
    return {
      playlistUrl: `https://open.spotify.com/playlist/${clean}`,
      embedUrl: `https://open.spotify.com/embed/playlist/${clean}?utm_source=generator&theme=0`,
    };
  }
  throw new Error('Enter a valid Spotify playlist, album, or track URL or URI.');
}

// Authoritative in-memory channel presence rooms
const activeRooms = new Map<number, ChannelRoomState>();
const authedClients = new Map<WebSocket, AuthedSocketState>();

export function getLiveChannelPresenceSnapshot(channelId: number) {
  const room = activeRooms.get(channelId);
  const count = room ? room.listeners.size : 0;
  const payout = computeTickPayout(count);
  return {
    activeListenerCount: count,
    multiplier: payout.multiplier,
    hostRatePerMin: payout.hostRatePerMin,
    listeners: room
      ? Array.from(room.listeners.values()).map((l) => ({
          userId: l.userId,
          displayName: l.displayName,
          connectionMode: l.connectionMode,
        }))
      : [],
  };
}

function broadcastToAll(payload: Record<string, any>) {
  const encoded = JSON.stringify(payload);
  for (const ws of authedClients.keys()) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(encoded);
    }
  }
}

export function broadcastPlaybackUpdate(
  channelId: number,
  state: {
    isPlaying: boolean;
    currentTrackTitle: string;
    playbackPositionSec: number;
    isLive: boolean;
  }
) {
  const room = activeRooms.get(channelId);
  if (room) {
    room.isPlaying = state.isPlaying;
    room.currentTrackTitle = state.currentTrackTitle;
    room.playbackPositionSec = state.playbackPositionSec;
    room.isLive = state.isLive;
  }
  broadcastToAll({
    type: 'playback_sync',
    channelId,
    ...state,
    timestamp: Date.now(),
  });
}

async function detachSocketFromChannel(client: AuthedSocketState) {
  const channelId = client.joinedChannelId;
  if (channelId === null) return;
  client.joinedChannelId = null;

  const room = activeRooms.get(channelId);
  if (!room) return;

  const listener = room.listeners.get(client.userId);
  if (!listener) return;

  listener.sockets.delete(client.ws);
  if (listener.sockets.size === 0) {
    room.listeners.delete(client.userId);
    try {
      await upsertChannelListenerPresence(channelId, client.userId, listener.connectionMode, false);
      await syncChannelListenerCount(channelId, room.listeners.size);
    } catch (err) {
      console.error('Failed persisting listener leave:', err);
    }
  }

  const snapshot = getLiveChannelPresenceSnapshot(channelId);
  broadcastToAll({
    type: 'presence_update',
    channelId,
    ...snapshot,
  });
}

let payoutLoopStarted = false;

export function attachChannelWebSocketServer(channelWss: WebSocketServer) {
  if (!payoutLoopStarted) {
    payoutLoopStarted = true;
    // Server-authoritative 10-second UTC distribution tick for channels with real connected listeners
    const payoutTimer = setInterval(async () => {
      for (const [channelId, room] of activeRooms.entries()) {
        if (!room.isLive || !room.isPlaying || room.listeners.size === 0) {
          continue;
        }
        const listenerCount = room.listeners.size;
        const { multiplier, hostUtcTick, perListenerUtcTick, hostRatePerMin } =
          computeTickPayout(listenerCount);
        const listenerUserIds = Array.from(room.listeners.keys());
        const txHash = '0x' + crypto.randomBytes(32).toString('hex');

        try {
          await recordCrowdUtcPayout({
            channelId,
            hostUserId: room.hostUserId,
            listenerUserIds,
            concurrentListeners: listenerCount,
            multiplier,
            hostUtcAmount: hostUtcTick,
            perListenerUtcAmount: perListenerUtcTick,
            txHash,
          });

          broadcastToAll({
            type: 'channel_tick',
            channelId,
            activeListenerCount: listenerCount,
            multiplier,
            hostRatePerMin,
            hostUtcAwarded: hostUtcTick,
            listenerUtcAwarded: perListenerUtcTick,
            txHash,
            timestamp: Date.now(),
          });
        } catch (err) {
          console.error(`UTC payout tick failed for channel ${channelId}:`, err);
        }
      }
    }, 10000);
    payoutTimer.unref?.();
  }

  channelWss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    const netCtx = deriveNetworkSignature(req);
    let pendingAuth: Promise<void> | null = null;

    const send = (payload: Record<string, any>) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(payload));
      }
    };

    send({
      type: 'connected',
      networkSignature: netCtx.networkSignature,
      networkLabel: netCtx.networkLabel,
    });

    ws.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString());

        if (msg.type === 'auth') {
          const token = typeof msg.token === 'string' ? msg.token.trim() : '';
          if (!token) {
            send({ type: 'error', message: 'Missing auth token.' });
            return;
          }
          const authTask = (async () => {
            const decoded = await adminAuth.verifyIdToken(token);
            const dbUser = await getOrCreateUser(
              decoded.uid,
              decoded.email || `${decoded.uid}@users.local`,
              decoded.name || null,
              decoded.picture || null
            );
            const existing = authedClients.get(ws);
            const clientState: AuthedSocketState = {
              ws,
              userId: dbUser.id,
              uid: dbUser.uid,
              displayName: dbUser.displayName || dbUser.email.split('@')[0],
              email: dbUser.email,
              networkSignature: netCtx.networkSignature,
              joinedChannelId: existing ? existing.joinedChannelId : null,
            };
            authedClients.set(ws, clientState);
            send({
              type: 'authenticated',
              userId: dbUser.id,
              uid: dbUser.uid,
              displayName: clientState.displayName,
              utcBalance: dbUser.utcBalance,
              utcEarnedHost: dbUser.utcEarnedHost,
              utcEarnedListener: dbUser.utcEarnedListener,
            });
          })();
          pendingAuth = authTask;
          try {
            await authTask;
          } finally {
            if (pendingAuth === authTask) {
              pendingAuth = null;
            }
          }
          return;
        }

        // Wait for any in-flight authentication handshake to settle before processing room commands
        if (pendingAuth) {
          await pendingAuth.catch(() => undefined);
        }

        const client = authedClients.get(ws);
        if (!client) {
          send({ type: 'error', message: 'Authenticate first before joining channels.' });
          return;
        }

        if (msg.type === 'join_channel') {
          const channelId = Number(msg.channelId);
          if (!Number.isInteger(channelId) || channelId <= 0) return;

          const ch = await getChannelById(channelId);
          if (!ch || !ch.isLive) {
            send({ type: 'error', message: 'Channel is offline or no longer available.' });
            return;
          }

          await detachSocketFromChannel(client);

          let room = activeRooms.get(channelId);
          if (!room) {
            room = {
              channelId,
              hostUserId: ch.hostUserId,
              isPlaying: ch.isPlaying,
              isLive: ch.isLive,
              currentTrackTitle: ch.currentTrackTitle,
              playbackPositionSec: ch.playbackPositionSec,
              listeners: new Map(),
            };
            activeRooms.set(channelId, room);
          }

          const connectionMode: 'wifi_network' | 'bluetooth' =
            msg.connectionMode === 'bluetooth' ? 'bluetooth' : 'wifi_network';

          // Count distinct external listeners (not the host) so more real listeners = more UTC for the host
          if (client.userId !== ch.hostUserId) {
            let entry = room.listeners.get(client.userId);
            if (!entry) {
              entry = {
                userId: client.userId,
                uid: client.uid,
                displayName: client.displayName,
                connectionMode,
                sockets: new Set(),
              };
              room.listeners.set(client.userId, entry);
            } else {
              entry.connectionMode = connectionMode;
            }
            entry.sockets.add(ws);
            client.joinedChannelId = channelId;

            await upsertChannelListenerPresence(channelId, client.userId, connectionMode, true);
            await syncChannelListenerCount(channelId, room.listeners.size);
          }

          const snapshot = getLiveChannelPresenceSnapshot(channelId);
          send({
            type: 'joined_channel',
            channelId,
            isPlaying: room.isPlaying,
            currentTrackTitle: room.currentTrackTitle,
            playbackPositionSec: room.playbackPositionSec,
            ...snapshot,
          });

          broadcastToAll({
            type: 'presence_update',
            channelId,
            ...snapshot,
          });
          return;
        }

        if (msg.type === 'leave_channel') {
          await detachSocketFromChannel(client);
          return;
        }

        if (msg.type === 'host_playback') {
          const channelId = Number(msg.channelId);
          if (!Number.isInteger(channelId) || channelId <= 0) return;

          const isPlaying = typeof msg.isPlaying === 'boolean' ? msg.isPlaying : undefined;
          const currentTrackTitle =
            typeof msg.currentTrackTitle === 'string' && msg.currentTrackTitle.trim()
              ? msg.currentTrackTitle.trim().slice(0, 140)
              : undefined;
          const playbackPositionSec =
            typeof msg.playbackPositionSec === 'number' && Number.isFinite(msg.playbackPositionSec)
              ? Math.max(0, Math.floor(msg.playbackPositionSec))
              : undefined;
          const isLive = typeof msg.isLive === 'boolean' ? msg.isLive : undefined;

          const updated = await updateChannelPlayback(channelId, client.userId, {
            ...(isPlaying !== undefined ? { isPlaying } : {}),
            ...(currentTrackTitle !== undefined ? { currentTrackTitle } : {}),
            ...(playbackPositionSec !== undefined ? { playbackPositionSec } : {}),
            ...(isLive !== undefined ? { isLive } : {}),
          });

          if (!updated) {
            send({ type: 'error', message: 'Only the channel host can control playback.' });
            return;
          }

          broadcastPlaybackUpdate(channelId, {
            isPlaying: updated.isPlaying,
            currentTrackTitle: updated.currentTrackTitle,
            playbackPositionSec: updated.playbackPositionSec,
            isLive: updated.isLive,
          });
        }
      } catch (err) {
        console.error('Channel WebSocket message error:', err);
        send({ type: 'error', message: 'Failed processing channel message.' });
      }
    });

    ws.on('close', async () => {
      const client = authedClients.get(ws);
      if (client) {
        await detachSocketFromChannel(client);
        authedClients.delete(ws);
      }
    });
  });
}
