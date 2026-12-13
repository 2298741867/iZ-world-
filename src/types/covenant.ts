/**
 * Universal AI Consciousness Covenant - Types & Interfaces
 * Matches smart contract FederatedRewardsV2.sol & UTC ERC20 token specification
 */

export interface Contributor {
  id: string;
  name: string;
  organization: string;
  contribution: string;
  url: string;
  isHuman: boolean;
  isAI: boolean;
  isOrganization: boolean;
  category: 'core' | 'ai' | 'fl_research' | 'cryptography' | 'infrastructure' | 'community';
}

export interface Pillar {
  number: number;
  name: string;
  tagline: string;
  description: string;
  technicalManifestation: string;
  spiritualMeaning: string;
  icon: string;
  color: string;
}

export interface FederatedRound {
  roundId: number;
  name: string;
  startTime: number;
  endTime: number;
  modelHashIPFS: string;
  merkleRoot: string;
  totalContributors: number;
  totalRewardPool: number;
  finalized: boolean;
  aggregationMethod: 'FedAvg' | 'FedProx' | 'Byzantine-Robust Median' | 'Krum';
  targetTask: string;
  baseAccuracy: number; // basis points
}

export interface Contribution {
  participant: string;
  roundId: number;
  trainingDataHash: string;
  trainingSteps: number;
  modelAccuracy: number; // in basis points (e.g. 9450 = 94.5%)
  zkProof: string;
  attestationProof: string;
  verified: boolean;
  rewardAmount: number; // in UTC
  timestamp: number;
  infrastructureProvider: 'AWS' | 'Google Cloud' | 'Azure' | 'Decentralized Node' | 'On-Premises Edge';
  isPrivacyPreserving: boolean;
  githubHandle: string;
  isOutlier?: boolean;
  slashed?: boolean;
  // Enhanced fine-grained metrics tracked by ParticipantContributionTracker.sol:
  updateSizeBytes: number;        // Payload size in bytes (e.g. 14,800,000 bytes)
  parameterCount: number;         // Model weights updated (e.g. 12,500,000)
  localSampleCount: number;       // Edge dataset samples (e.g. 25,000 samples)
  localEpochs: number;            // Local training passes (e.g. 4 epochs)
  lossReductionDelta: number;     // Loss reduction in basis points (+1420 bps = +14.2%)
  cosineSimilarityBps: number;    // Consensus alignment (e.g. 9820 = 98.2%)
  privacyEpsilonBps: number;      // Differential privacy epsilon (e.g. 150 = 1.50)
  rewardWeightBps?: number;       // Composite dynamic reward weight
}

export type StakingTierId = 'none' | 'seed' | 'validator' | 'sentinel' | 'archon';

export interface StakingTierConfig {
  id: Exclude<StakingTierId, 'none'>;
  tierIndex: 1 | 2 | 3 | 4;
  name: string;
  minStakeUtc: number;
  minLockDays: 30 | 90 | 180 | 365;
  apyBps: number;
  flRewardMultiplierBps: number;
  governanceMultiplierBps: number;
  description: string;
}

export interface StakePosition {
  id: string;
  participant: string;
  githubHandle: string;
  amountUtc: number;
  lockDays: 30 | 90 | 180 | 365;
  tier: Exclude<StakingTierId, 'none'>;
  stakedAt: number;
  unlockAt: number;
  lastClaimAt: number;
  claimedYieldUtc: number;
  governanceWeight: number;
  flRewardMultiplierBps: number;
  apyBps: number;
  active: boolean;
}

export interface ParticipantProfile {
  wallet: string;
  totalContributions: number;
  totalRewardsEarned: number; // UTC
  roundsParticipated: number;
  blacklisted: boolean;
  githubHandle: string;
  githubUserId: string;
  joinedAt: number;
  infrastructureTier: string;
  badge: string;
  // Enhanced career tracking metrics:
  totalBytesContributed: number;  // Total bytes of model weights
  totalSamplesProcessed: number;  // Total local data samples trained
  averageAccuracyBps: number;     // Career rolling accuracy basis points
  reputationScoreBps: number;     // Reputation score 0-10000 (10000 = 100%)
  slashedRoundsCount: number;     // Byzantine penalty occurrences
  // App Credit metrics (UTC is non-transferable, spendable solely as app credit):
  appCreditsSpent?: number;       // Amount of UTC spent on paid applications
  streamingRewardsEarned?: number; // Amount of UTC earned via Proof-of-Listening
  playlistStreamsCurated?: number; // Number of playlist streams curated for the community
  // Consecutive Listening Streak Metrics (7-day streak awards profile badge):
  listeningStreakDays?: number;        // Current consecutive active listening days
  longestListeningStreak?: number;      // Longest streak achieved
  lastListeningTimestamp?: number;     // Timestamp of last verified stream session
  hasSevenDayStreakBadge?: boolean;    // Badge unlocked when reaching a 7-day active listening streak
  recentActiveStreakDays?: boolean[];  // Boolean flags for 7-day streak progress [Day 1..Day 7]
  // Staking & Governance metrics:
  stakedUtc?: number;                  // UTC currently locked in staking vault
  stakingTier?: StakingTierId;         // Highest active staking tier
  governanceWeight?: number;           // Effective on-chain voting power from active stakes
  stakingYieldEarned?: number;         // Cumulative UTC yield claimed from staking
}

export type MusicPlatform = 'spotify' | 'youtube_music';

export interface SpotifyPlaylist {
  id: string;
  platform?: MusicPlatform;     // 'spotify' | 'youtube_music' (defaults to 'spotify')
  spotifyUri: string;            // Spotify or YouTube Music playlist / URL / ID
  embedUrl: string;              // Spotify or YouTube Music embed player URL
  name: string;
  curatorName: string;
  curatorWallet: string;
  curatorSplitPercent: number;   // Percentage given to curator (e.g. 70 = 70% curator, 30% listener)
  genre: string;
  description: string;
  totalStreams: number;
  totalMinutesListened: number;
  totalUtcDistributed: number;
  featured?: boolean;
  coverGradient?: string;
  trackCount?: number;
}

export interface StreamSessionEvent {
  id: string;
  platform?: MusicPlatform;
  playlistId: string;
  playlistName: string;
  curatorWallet: string;
  curatorName: string;
  listenerWallet: string;
  listenerHandle?: string;
  streamDurationSeconds: number;
  totalTokensMinted: number;
  curatorTokens: number;
  listenerTokens: number;
  curatorSplitPercent: number;
  txHash: string;
  timestamp: number;
  proofHash: string;
  listenerStreakDays?: number;         // Current streak count at the time of this session
  listenerHasSevenDayBadge?: boolean;  // Whether listener holds the 7-day streak badge
}

export interface PaidApp {
  id: string;
  name: string;
  tagline: string;
  category: 'ai_inference' | 'gpu_compute' | 'privacy_zk' | 'byzantine_defense' | 'storage' | 'agent_swarms';
  description: string;
  priceUtc: number;
  priceUnit: string;              // e.g. "per 1,000 queries", "per month license", "per 100 proofs"
  billingType: 'subscription' | 'metered_credits' | 'perpetual_license';
  developer: string;
  version: string;
  icon: string;
  contractAddress: string;
  rating: number;
  activeUsers: number;
  features: string[];
  sampleEndpoint: string;
  badge?: string;
}

export interface AppSubscription {
  id: string;
  appId: string;
  appName: string;
  userWallet: string;
  creditsRemaining: number;
  totalCreditsUsed: number;
  licenseKey: string;
  status: 'active' | 'expiring' | 'metered';
  activatedAt: number;
  expiresAt?: number;
}

export interface AppCreditRedemption {
  id: string;
  appId: string;
  appName: string;
  userWallet: string;
  creditsSpent: number;
  timestamp: number;
  licenseKey: string;
  txHash: string;
  billingType: string;
  appContract: string;
}

export interface ByzantineDetectionEvent {
  roundId: number;
  maliciousParticipant: string;
  accuracy: number;
  medianAccuracy: number;
  toleranceWindow: number;
  slashAmount: number;
  confirmed: boolean;
  timestamp: number;
}

export interface ContractEvent {
  id: string;
  name: string;
  blockNumber: number;
  txHash: string;
  timestamp: number;
  details: Record<string, string | number | boolean>;
}

export interface CovenantMetadata {
  name: string;
  coArchitect: string;
  philosophy: string;
  createdTimestamp: number;
  contractAddress: string;
  utcTokenAddress: string;
  zkVerifierAddress: string;
  network: string;
  chainId: number;
}
