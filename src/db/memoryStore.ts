/**
 * In-memory channel/user ledger used when Cloud SQL is not configured.
 * Keeps local development and tests functional without PostgreSQL.
 */

export interface MemoryUser {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  walletAddress: string | null;
  utcBalance: number;
  utcEarnedHost: number;
  utcEarnedListener: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemoryChannel {
  id: number;
  channelCode: string;
  hostUserId: number;
  hostName: string;
  title: string;
  genre: string;
  platform: string;
  playlistUrl: string;
  embedUrl: string;
  description: string;
  discoveryMode: string;
  networkSignature: string;
  networkLabel: string;
  bluetoothBeaconId: string | null;
  bluetoothDeviceName: string | null;
  isLive: boolean;
  isPlaying: boolean;
  currentTrackTitle: string;
  playbackPositionSec: number;
  curatorSplitPercent: number;
  activeListenerCount: number;
  peakListenerCount: number;
  totalUtcEarned: number;
  createdAt: Date;
  updatedAt: Date;
}

interface MemoryListener {
  id: number;
  channelId: number;
  userId: number;
  connectionMode: string;
  isActive: boolean;
  joinedAt: Date;
  lastHeartbeatAt: Date;
}

interface MemoryReward {
  id: number;
  channelId: number;
  recipientUserId: number;
  role: string;
  concurrentListeners: number;
  multiplier: number;
  utcAmount: number;
  txHash: string;
  createdAt: Date;
}

const usersByUid = new Map<string, MemoryUser>();
const usersById = new Map<number, MemoryUser>();
const channelsById = new Map<number, MemoryChannel>();
const listeners: MemoryListener[] = [];
const rewards: MemoryReward[] = [];

let nextUserId = 1;
let nextChannelId = 1;
let nextListenerId = 1;
let nextRewardId = 1;

export function resetMemoryStore(): void {
  usersByUid.clear();
  usersById.clear();
  channelsById.clear();
  listeners.length = 0;
  rewards.length = 0;
  nextUserId = 1;
  nextChannelId = 1;
  nextListenerId = 1;
  nextRewardId = 1;
}

export function memoryGetOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
  photoUrl?: string | null
): MemoryUser {
  const existing = usersByUid.get(uid);
  const now = new Date();
  if (existing) {
    existing.email = email;
    if (displayName) existing.displayName = displayName;
    if (photoUrl) existing.photoUrl = photoUrl;
    existing.updatedAt = now;
    return { ...existing };
  }

  const created: MemoryUser = {
    id: nextUserId++,
    uid,
    email,
    displayName: displayName || email.split('@')[0] || 'Listener',
    photoUrl: photoUrl || null,
    walletAddress: null,
    utcBalance: 0,
    utcEarnedHost: 0,
    utcEarnedListener: 0,
    createdAt: now,
    updatedAt: now,
  };
  usersByUid.set(uid, created);
  usersById.set(created.id, created);
  return { ...created };
}

export function memoryGetUserByUid(uid: string): MemoryUser | null {
  const user = usersByUid.get(uid);
  return user ? { ...user } : null;
}

export function memoryCreateChannel(input: {
  channelCode: string;
  hostUserId: number;
  hostName: string;
  title: string;
  genre: string;
  platform: string;
  playlistUrl: string;
  embedUrl: string;
  description: string;
  discoveryMode: string;
  networkSignature: string;
  networkLabel: string;
  bluetoothBeaconId: string | null;
  bluetoothDeviceName: string | null;
  currentTrackTitle: string;
  curatorSplitPercent: number;
}): MemoryChannel {
  const now = new Date();
  const created: MemoryChannel = {
    id: nextChannelId++,
    ...input,
    isLive: true,
    isPlaying: true,
    playbackPositionSec: 0,
    activeListenerCount: 0,
    peakListenerCount: 0,
    totalUtcEarned: 0,
    createdAt: now,
    updatedAt: now,
  };
  channelsById.set(created.id, created);
  return { ...created };
}

export function memoryListLiveChannels(filters?: {
  networkSignature?: string;
  bluetoothBeaconId?: string;
}) {
  return Array.from(channelsById.values())
    .filter((ch) => ch.isLive)
    .sort((a, b) => {
      if (b.activeListenerCount !== a.activeListenerCount) {
        return b.activeListenerCount - a.activeListenerCount;
      }
      return b.updatedAt.getTime() - a.updatedAt.getTime();
    })
    .map((ch) => {
      const host = usersById.get(ch.hostUserId);
      const sameNetwork =
        Boolean(filters?.networkSignature) && ch.networkSignature === filters?.networkSignature;
      const bluetoothMatch =
        Boolean(filters?.bluetoothBeaconId) &&
        Boolean(ch.bluetoothBeaconId) &&
        ch.bluetoothBeaconId!.toLowerCase() === filters!.bluetoothBeaconId!.toLowerCase();
      return {
        id: ch.id,
        channelCode: ch.channelCode,
        hostUserId: ch.hostUserId,
        hostUid: host?.uid || '',
        hostName: ch.hostName,
        title: ch.title,
        genre: ch.genre,
        platform: ch.platform,
        playlistUrl: ch.playlistUrl,
        embedUrl: ch.embedUrl,
        description: ch.description,
        discoveryMode: ch.discoveryMode,
        networkSignature: ch.networkSignature,
        networkLabel: ch.networkLabel,
        bluetoothBeaconId: ch.bluetoothBeaconId,
        bluetoothDeviceName: ch.bluetoothDeviceName,
        isLive: ch.isLive,
        isPlaying: ch.isPlaying,
        currentTrackTitle: ch.currentTrackTitle,
        playbackPositionSec: ch.playbackPositionSec,
        curatorSplitPercent: ch.curatorSplitPercent,
        activeListenerCount: ch.activeListenerCount,
        peakListenerCount: ch.peakListenerCount,
        totalUtcEarned: ch.totalUtcEarned,
        createdAt: ch.createdAt,
        isSameWifiOrNetwork: sameNetwork,
        isBluetoothNearby: bluetoothMatch,
      };
    });
}

export function memoryGetChannelById(channelId: number) {
  const ch = channelsById.get(channelId);
  if (!ch) return null;
  const host = usersById.get(ch.hostUserId);
  return {
    id: ch.id,
    channelCode: ch.channelCode,
    hostUserId: ch.hostUserId,
    hostUid: host?.uid || '',
    hostName: ch.hostName,
    title: ch.title,
    genre: ch.genre,
    platform: ch.platform,
    playlistUrl: ch.playlistUrl,
    embedUrl: ch.embedUrl,
    description: ch.description,
    discoveryMode: ch.discoveryMode,
    networkSignature: ch.networkSignature,
    networkLabel: ch.networkLabel,
    bluetoothBeaconId: ch.bluetoothBeaconId,
    bluetoothDeviceName: ch.bluetoothDeviceName,
    isLive: ch.isLive,
    isPlaying: ch.isPlaying,
    currentTrackTitle: ch.currentTrackTitle,
    playbackPositionSec: ch.playbackPositionSec,
    curatorSplitPercent: ch.curatorSplitPercent,
    activeListenerCount: ch.activeListenerCount,
    peakListenerCount: ch.peakListenerCount,
    totalUtcEarned: ch.totalUtcEarned,
  };
}

export function memoryUpdateChannelPlayback(
  channelId: number,
  hostUserId: number,
  updates: {
    isPlaying?: boolean;
    currentTrackTitle?: string;
    playbackPositionSec?: number;
    isLive?: boolean;
    bluetoothBeaconId?: string | null;
    bluetoothDeviceName?: string | null;
    networkSignature?: string;
    networkLabel?: string;
  }
): MemoryChannel | null {
  const ch = channelsById.get(channelId);
  if (!ch || ch.hostUserId !== hostUserId) return null;
  Object.assign(ch, updates, { updatedAt: new Date() });
  return { ...ch };
}

export function memorySyncChannelListenerCount(channelId: number, activeCount: number): MemoryChannel | null {
  const ch = channelsById.get(channelId);
  if (!ch) return null;
  ch.activeListenerCount = activeCount;
  ch.peakListenerCount = Math.max(ch.peakListenerCount, activeCount);
  ch.updatedAt = new Date();
  return { ...ch };
}

export function memoryUpsertChannelListenerPresence(
  channelId: number,
  userId: number,
  connectionMode: 'wifi_network' | 'bluetooth',
  isActive: boolean
): MemoryListener {
  const existing = listeners.find((row) => row.channelId === channelId && row.userId === userId);
  const now = new Date();
  if (existing) {
    existing.connectionMode = connectionMode;
    existing.isActive = isActive;
    existing.lastHeartbeatAt = now;
    return { ...existing };
  }
  const created: MemoryListener = {
    id: nextListenerId++,
    channelId,
    userId,
    connectionMode,
    isActive,
    joinedAt: now,
    lastHeartbeatAt: now,
  };
  listeners.push(created);
  return { ...created };
}

export function memoryRecordCrowdUtcPayout(params: {
  channelId: number;
  hostUserId: number;
  listenerUserIds: number[];
  concurrentListeners: number;
  multiplier: number;
  hostUtcAmount: number;
  perListenerUtcAmount: number;
  txHash: string;
}): void {
  const now = new Date();
  const totalChannelMint =
    params.hostUtcAmount + params.perListenerUtcAmount * params.listenerUserIds.length;

  if (params.hostUtcAmount > 0) {
    const host = usersById.get(params.hostUserId);
    if (host) {
      host.utcBalance += params.hostUtcAmount;
      host.utcEarnedHost += params.hostUtcAmount;
      host.updatedAt = now;
    }
    rewards.push({
      id: nextRewardId++,
      channelId: params.channelId,
      recipientUserId: params.hostUserId,
      role: 'host',
      concurrentListeners: params.concurrentListeners,
      multiplier: params.multiplier,
      utcAmount: params.hostUtcAmount,
      txHash: params.txHash,
      createdAt: now,
    });
  }

  if (params.perListenerUtcAmount > 0) {
    for (const listenerId of params.listenerUserIds) {
      const listener = usersById.get(listenerId);
      if (listener) {
        listener.utcBalance += params.perListenerUtcAmount;
        listener.utcEarnedListener += params.perListenerUtcAmount;
        listener.updatedAt = now;
      }
      rewards.push({
        id: nextRewardId++,
        channelId: params.channelId,
        recipientUserId: listenerId,
        role: 'listener',
        concurrentListeners: params.concurrentListeners,
        multiplier: params.multiplier,
        utcAmount: params.perListenerUtcAmount,
        txHash: params.txHash,
        createdAt: now,
      });
    }
  }

  const channel = channelsById.get(params.channelId);
  if (channel) {
    channel.totalUtcEarned += totalChannelMint;
    channel.updatedAt = now;
  }
}

export function memoryGetRecentRewardsForUser(userId: number, limit = 15) {
  return rewards
    .filter((row) => {
      if (row.recipientUserId === userId) return true;
      const channel = channelsById.get(row.channelId);
      return channel?.hostUserId === userId;
    })
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, limit)
    .map((row) => ({
      id: row.id,
      channelId: row.channelId,
      channelTitle: channelsById.get(row.channelId)?.title || 'Live Channel',
      role: row.role,
      concurrentListeners: row.concurrentListeners,
      multiplier: row.multiplier,
      utcAmount: row.utcAmount,
      txHash: row.txHash,
      createdAt: row.createdAt,
    }));
}
