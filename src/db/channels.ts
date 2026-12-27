import { and, desc, eq, or, sql } from 'drizzle-orm';
import { db, isSqlConfigured } from './index.ts';
import {
  memoryCreateChannel,
  memoryGetChannelById,
  memoryGetOrCreateUser,
  memoryGetRecentRewardsForUser,
  memoryGetUserByUid,
  memoryListLiveChannels,
  memoryRecordCrowdUtcPayout,
  memorySyncChannelListenerCount,
  memoryUpdateChannelPlayback,
  memoryUpsertChannelListenerPresence,
} from './memoryStore.ts';
import { channelListeners, channels, users, utcRewardLedger } from './schema.ts';

export interface CreateChannelInput {
  channelCode: string;
  hostUserId: number;
  hostName: string;
  title: string;
  genre: string;
  platform: string;
  playlistUrl: string;
  embedUrl: string;
  description: string;
  discoveryMode: 'wifi_network' | 'bluetooth' | 'both';
  networkSignature: string;
  networkLabel: string;
  bluetoothBeaconId: string | null;
  bluetoothDeviceName: string | null;
  currentTrackTitle: string;
  curatorSplitPercent: number;
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
  photoUrl?: string | null
) {
  if (!isSqlConfigured()) {
    return memoryGetOrCreateUser(uid, email, displayName, photoUrl);
  }
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName || email.split('@')[0] || 'Listener',
        photoUrl: photoUrl || null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(displayName ? { displayName } : {}),
          ...(photoUrl ? { photoUrl } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getUserByUid(uid: string) {
  if (!isSqlConfigured()) {
    return memoryGetUserByUid(uid);
  }
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] || null;
  } catch (error) {
    console.error('Failed to fetch user by uid:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function createChannelRecord(input: CreateChannelInput) {
  if (!isSqlConfigured()) {
    return memoryCreateChannel(input);
  }
  try {
    const rows = await db
      .insert(channels)
      .values({
        channelCode: input.channelCode,
        hostUserId: input.hostUserId,
        hostName: input.hostName,
        title: input.title,
        genre: input.genre,
        platform: input.platform,
        playlistUrl: input.playlistUrl,
        embedUrl: input.embedUrl,
        description: input.description,
        discoveryMode: input.discoveryMode,
        networkSignature: input.networkSignature,
        networkLabel: input.networkLabel,
        bluetoothBeaconId: input.bluetoothBeaconId,
        bluetoothDeviceName: input.bluetoothDeviceName,
        isLive: true,
        isPlaying: true,
        currentTrackTitle: input.currentTrackTitle,
        playbackPositionSec: 0,
        curatorSplitPercent: input.curatorSplitPercent,
        activeListenerCount: 0,
        peakListenerCount: 0,
        totalUtcEarned: 0,
      })
      .returning();
    return rows[0];
  } catch (error) {
    console.error('Failed to create channel:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function listLiveChannels(filters?: {
  networkSignature?: string;
  bluetoothBeaconId?: string;
}) {
  if (!isSqlConfigured()) {
    return memoryListLiveChannels(filters);
  }
  try {
    const allLive = await db
      .select({
        id: channels.id,
        channelCode: channels.channelCode,
        hostUserId: channels.hostUserId,
        hostUid: users.uid,
        hostName: channels.hostName,
        title: channels.title,
        genre: channels.genre,
        platform: channels.platform,
        playlistUrl: channels.playlistUrl,
        embedUrl: channels.embedUrl,
        description: channels.description,
        discoveryMode: channels.discoveryMode,
        networkSignature: channels.networkSignature,
        networkLabel: channels.networkLabel,
        bluetoothBeaconId: channels.bluetoothBeaconId,
        bluetoothDeviceName: channels.bluetoothDeviceName,
        isLive: channels.isLive,
        isPlaying: channels.isPlaying,
        currentTrackTitle: channels.currentTrackTitle,
        playbackPositionSec: channels.playbackPositionSec,
        curatorSplitPercent: channels.curatorSplitPercent,
        activeListenerCount: channels.activeListenerCount,
        peakListenerCount: channels.peakListenerCount,
        totalUtcEarned: channels.totalUtcEarned,
        createdAt: channels.createdAt,
      })
      .from(channels)
      .innerJoin(users, eq(channels.hostUserId, users.id))
      .where(eq(channels.isLive, true))
      .orderBy(desc(channels.activeListenerCount), desc(channels.updatedAt));

    return allLive.map((ch) => {
      const sameNetwork =
        Boolean(filters?.networkSignature) && ch.networkSignature === filters?.networkSignature;
      const bluetoothMatch =
        Boolean(filters?.bluetoothBeaconId) &&
        Boolean(ch.bluetoothBeaconId) &&
        ch.bluetoothBeaconId!.toLowerCase() === filters!.bluetoothBeaconId!.toLowerCase();
      return {
        ...ch,
        isSameWifiOrNetwork: sameNetwork,
        isBluetoothNearby: bluetoothMatch,
      };
    });
  } catch (error) {
    console.error('Failed to list live channels:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getChannelById(channelId: number) {
  if (!isSqlConfigured()) {
    return memoryGetChannelById(channelId);
  }
  try {
    const rows = await db
      .select({
        id: channels.id,
        channelCode: channels.channelCode,
        hostUserId: channels.hostUserId,
        hostUid: users.uid,
        hostName: channels.hostName,
        title: channels.title,
        genre: channels.genre,
        platform: channels.platform,
        playlistUrl: channels.playlistUrl,
        embedUrl: channels.embedUrl,
        description: channels.description,
        discoveryMode: channels.discoveryMode,
        networkSignature: channels.networkSignature,
        networkLabel: channels.networkLabel,
        bluetoothBeaconId: channels.bluetoothBeaconId,
        bluetoothDeviceName: channels.bluetoothDeviceName,
        isLive: channels.isLive,
        isPlaying: channels.isPlaying,
        currentTrackTitle: channels.currentTrackTitle,
        playbackPositionSec: channels.playbackPositionSec,
        curatorSplitPercent: channels.curatorSplitPercent,
        activeListenerCount: channels.activeListenerCount,
        peakListenerCount: channels.peakListenerCount,
        totalUtcEarned: channels.totalUtcEarned,
      })
      .from(channels)
      .innerJoin(users, eq(channels.hostUserId, users.id))
      .where(eq(channels.id, channelId))
      .limit(1);
    return rows[0] || null;
  } catch (error) {
    console.error('Failed to get channel:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function updateChannelPlayback(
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
) {
  if (!isSqlConfigured()) {
    return memoryUpdateChannelPlayback(channelId, hostUserId, updates);
  }
  try {
    const rows = await db
      .update(channels)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(and(eq(channels.id, channelId), eq(channels.hostUserId, hostUserId)))
      .returning();
    return rows[0] || null;
  } catch (error) {
    console.error('Failed to update channel playback:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function syncChannelListenerCount(channelId: number, activeCount: number) {
  if (!isSqlConfigured()) {
    return memorySyncChannelListenerCount(channelId, activeCount);
  }
  try {
    const rows = await db
      .update(channels)
      .set({
        activeListenerCount: activeCount,
        peakListenerCount: sql`GREATEST(${channels.peakListenerCount}, ${activeCount})`,
        updatedAt: new Date(),
      })
      .where(eq(channels.id, channelId))
      .returning();
    return rows[0] || null;
  } catch (error) {
    console.error('Failed to sync listener count:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function upsertChannelListenerPresence(
  channelId: number,
  userId: number,
  connectionMode: 'wifi_network' | 'bluetooth',
  isActive: boolean
) {
  if (!isSqlConfigured()) {
    return memoryUpsertChannelListenerPresence(channelId, userId, connectionMode, isActive);
  }
  try {
    const existing = await db
      .select()
      .from(channelListeners)
      .where(and(eq(channelListeners.channelId, channelId), eq(channelListeners.userId, userId)))
      .limit(1);

    if (existing[0]) {
      const updated = await db
        .update(channelListeners)
        .set({
          connectionMode,
          isActive,
          lastHeartbeatAt: new Date(),
        })
        .where(eq(channelListeners.id, existing[0].id))
        .returning();
      return updated[0];
    }

    const inserted = await db
      .insert(channelListeners)
      .values({
        channelId,
        userId,
        connectionMode,
        isActive,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Failed to update listener presence:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function recordCrowdUtcPayout(params: {
  channelId: number;
  hostUserId: number;
  listenerUserIds: number[];
  concurrentListeners: number;
  multiplier: number;
  hostUtcAmount: number;
  perListenerUtcAmount: number;
  txHash: string;
}) {
  if (!isSqlConfigured()) {
    memoryRecordCrowdUtcPayout(params);
    return;
  }
  try {
    const totalChannelMint =
      params.hostUtcAmount + params.perListenerUtcAmount * params.listenerUserIds.length;

    await db.transaction(async (tx) => {
      // Credit host scaled by crowd multiplier
      if (params.hostUtcAmount > 0) {
        await tx
          .update(users)
          .set({
            utcBalance: sql`${users.utcBalance} + ${params.hostUtcAmount}`,
            utcEarnedHost: sql`${users.utcEarnedHost} + ${params.hostUtcAmount}`,
            updatedAt: new Date(),
          })
          .where(eq(users.id, params.hostUserId));

        await tx.insert(utcRewardLedger).values({
          channelId: params.channelId,
          recipientUserId: params.hostUserId,
          role: 'host',
          concurrentListeners: params.concurrentListeners,
          multiplier: params.multiplier,
          utcAmount: params.hostUtcAmount,
          txHash: params.txHash,
        });
      }

      // Credit each active listener
      if (params.perListenerUtcAmount > 0 && params.listenerUserIds.length > 0) {
        for (const listenerId of params.listenerUserIds) {
          await tx
            .update(users)
            .set({
              utcBalance: sql`${users.utcBalance} + ${params.perListenerUtcAmount}`,
              utcEarnedListener: sql`${users.utcEarnedListener} + ${params.perListenerUtcAmount}`,
              updatedAt: new Date(),
            })
            .where(eq(users.id, listenerId));

          await tx.insert(utcRewardLedger).values({
            channelId: params.channelId,
            recipientUserId: listenerId,
            role: 'listener',
            concurrentListeners: params.concurrentListeners,
            multiplier: params.multiplier,
            utcAmount: params.perListenerUtcAmount,
            txHash: params.txHash,
          });
        }
      }

      // Increment channel cumulative UTC earned
      await tx
        .update(channels)
        .set({
          totalUtcEarned: sql`${channels.totalUtcEarned} + ${totalChannelMint}`,
          updatedAt: new Date(),
        })
        .where(eq(channels.id, params.channelId));
    });
  } catch (error) {
    console.error('Failed to record crowd UTC payout:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getRecentRewardsForUser(userId: number, limit = 15) {
  if (!isSqlConfigured()) {
    return memoryGetRecentRewardsForUser(userId, limit);
  }
  try {
    return await db
      .select({
        id: utcRewardLedger.id,
        channelId: utcRewardLedger.channelId,
        channelTitle: channels.title,
        role: utcRewardLedger.role,
        concurrentListeners: utcRewardLedger.concurrentListeners,
        multiplier: utcRewardLedger.multiplier,
        utcAmount: utcRewardLedger.utcAmount,
        txHash: utcRewardLedger.txHash,
        createdAt: utcRewardLedger.createdAt,
      })
      .from(utcRewardLedger)
      .innerJoin(channels, eq(utcRewardLedger.channelId, channels.id))
      .where(or(eq(utcRewardLedger.recipientUserId, userId), eq(channels.hostUserId, userId)))
      .orderBy(desc(utcRewardLedger.createdAt))
      .limit(limit);
  } catch (error) {
    console.error('Failed to fetch recent UTC rewards:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
