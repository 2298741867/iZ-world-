import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
  walletAddress: text('wallet_address'),
  utcBalance: doublePrecision('utc_balance').default(0).notNull(),
  utcEarnedHost: doublePrecision('utc_earned_host').default(0).notNull(),
  utcEarnedListener: doublePrecision('utc_earned_listener').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const channels = pgTable('channels', {
  id: serial('id').primaryKey(),
  channelCode: text('channel_code').notNull().unique(),
  hostUserId: integer('host_user_id')
    .references(() => users.id)
    .notNull(),
  hostName: text('host_name').notNull(),
  title: text('title').notNull(),
  genre: text('genre').notNull(),
  platform: text('platform').notNull(),
  playlistUrl: text('playlist_url').notNull(),
  embedUrl: text('embed_url').notNull(),
  description: text('description').notNull(),
  discoveryMode: text('discovery_mode').notNull(), // 'wifi_network' | 'bluetooth' | 'both'
  networkSignature: text('network_signature').notNull(),
  networkLabel: text('network_label').notNull(),
  bluetoothBeaconId: text('bluetooth_beacon_id'),
  bluetoothDeviceName: text('bluetooth_device_name'),
  isLive: boolean('is_live').default(true).notNull(),
  isPlaying: boolean('is_playing').default(true).notNull(),
  currentTrackTitle: text('current_track_title').notNull(),
  playbackPositionSec: integer('playback_position_sec').default(0).notNull(),
  curatorSplitPercent: integer('curator_split_percent').default(70).notNull(),
  activeListenerCount: integer('active_listener_count').default(0).notNull(),
  peakListenerCount: integer('peak_listener_count').default(0).notNull(),
  totalUtcEarned: doublePrecision('total_utc_earned').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const channelListeners = pgTable('channel_listeners', {
  id: serial('id').primaryKey(),
  channelId: integer('channel_id')
    .references(() => channels.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  connectionMode: text('connection_mode').notNull(), // 'wifi_network' | 'bluetooth'
  isActive: boolean('is_active').default(true).notNull(),
  joinedAt: timestamp('joined_at').defaultNow(),
  lastHeartbeatAt: timestamp('last_heartbeat_at').defaultNow(),
});

export const utcRewardLedger = pgTable('utc_reward_ledger', {
  id: serial('id').primaryKey(),
  channelId: integer('channel_id')
    .references(() => channels.id, { onDelete: 'cascade' })
    .notNull(),
  recipientUserId: integer('recipient_user_id')
    .references(() => users.id)
    .notNull(),
  role: text('role').notNull(), // 'host' | 'listener'
  concurrentListeners: integer('concurrent_listeners').notNull(),
  multiplier: doublePrecision('multiplier').notNull(),
  utcAmount: doublePrecision('utc_amount').notNull(),
  txHash: text('tx_hash').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  hostedChannels: many(channels),
  listeningSessions: many(channelListeners),
  rewardLedger: many(utcRewardLedger),
}));

export const channelsRelations = relations(channels, ({ one, many }) => ({
  host: one(users, {
    fields: [channels.hostUserId],
    references: [users.id],
  }),
  listeners: many(channelListeners),
  rewards: many(utcRewardLedger),
}));

export const channelListenersRelations = relations(channelListeners, ({ one }) => ({
  channel: one(channels, {
    fields: [channelListeners.channelId],
    references: [channels.id],
  }),
  user: one(users, {
    fields: [channelListeners.userId],
    references: [users.id],
  }),
}));

export const utcRewardLedgerRelations = relations(utcRewardLedger, ({ one }) => ({
  channel: one(channels, {
    fields: [utcRewardLedger.channelId],
    references: [channels.id],
  }),
  recipient: one(users, {
    fields: [utcRewardLedger.recipientUserId],
    references: [users.id],
  }),
}));
