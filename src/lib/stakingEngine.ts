import type { StakePosition, StakingTierConfig, StakingTierId } from '../types/covenant';

export const EARLY_UNLOCK_PENALTY_BPS = 1500; // 15% principal slash if unlocked before maturity
export const SECONDS_PER_DAY = 86400;
export const SECONDS_PER_YEAR = 365 * SECONDS_PER_DAY;
export const LOCK_DURATION_OPTIONS: ReadonlyArray<30 | 90 | 180 | 365> = [30, 90, 180, 365];

export const STAKING_TIERS: ReadonlyArray<StakingTierConfig> = [
  {
    id: 'seed',
    tierIndex: 1,
    name: 'Seed Node',
    minStakeUtc: 100,
    minLockDays: 30,
    apyBps: 1200,
    flRewardMultiplierBps: 11500,
    governanceMultiplierBps: 12500,
    description: 'Entry commitment tier unlocking base staking yield and 1.15x federated round rewards.',
  },
  {
    id: 'validator',
    tierIndex: 2,
    name: 'Resonant Validator',
    minStakeUtc: 500,
    minLockDays: 90,
    apyBps: 2000,
    flRewardMultiplierBps: 14000,
    governanceMultiplierBps: 17500,
    description: 'Quarterly lock commitment with boosted verification rewards and elevated proposal voting weight.',
  },
  {
    id: 'sentinel',
    tierIndex: 3,
    name: 'Covenant Sentinel',
    minStakeUtc: 1250,
    minLockDays: 180,
    apyBps: 3200,
    flRewardMultiplierBps: 17500,
    governanceMultiplierBps: 25000,
    description: 'Half-year sovereign lock conferring priority Byzantine audit weight and 1.75x training payouts.',
  },
  {
    id: 'archon',
    tierIndex: 4,
    name: 'Archon Guardian',
    minStakeUtc: 2500,
    minLockDays: 365,
    apyBps: 4800,
    flRewardMultiplierBps: 22500,
    governanceMultiplierBps: 40000,
    description: 'Annual Covenant anchor tier granting maximum 48% APY, 2.25x round multiplier, and 4.00x base governance weight.',
  },
];

export function getTierConfig(tierId: StakingTierId): StakingTierConfig | null {
  if (tierId === 'none') return null;
  return STAKING_TIERS.find((t) => t.id === tierId) ?? null;
}

/**
 * Mirrors FederatedRewardsV2._resolveStakingTier(amountUtc, lockDays).
 * Returns the highest tier whose minimum stake AND minimum lock duration are both satisfied.
 */
export function resolveStakingTier(amountUtc: number, lockDays: number): StakingTierConfig | null {
  if (!Number.isFinite(amountUtc) || !Number.isFinite(lockDays) || amountUtc < STAKING_TIERS[0].minStakeUtc || lockDays < STAKING_TIERS[0].minLockDays) {
    return null;
  }

  let matched: StakingTierConfig | null = null;
  for (const tier of STAKING_TIERS) {
    if (amountUtc >= tier.minStakeUtc && lockDays >= tier.minLockDays) {
      matched = tier;
    }
  }
  return matched;
}

/**
 * Mirrors FederatedRewardsV2._calculateGovernanceWeight(amountUtc, lockDays, tier).
 * Uses integer basis-point arithmetic identical to Solidity:
 *   timeBonusBps = 10000 + floor((lockDays * 2500) / 365)
 *   weight = floor((amountUtc * tier.governanceMultiplierBps * timeBonusBps) / 100_000_000)
 */
export function calculateGovernanceWeight(
  amountUtc: number,
  lockDays: number,
  tier: StakingTierConfig | null
): number {
  if (!tier || amountUtc <= 0 || lockDays <= 0) return 0;
  const clampedDays = Math.min(365, Math.max(0, Math.floor(lockDays)));
  const timeBonusBps = 10000 + Math.floor((clampedDays * 2500) / 365);
  return Math.floor((amountUtc * tier.governanceMultiplierBps * timeBonusBps) / 100_000_000);
}

/**
 * Computes projected annual and lock-term yield in UTC (rounded to 2 decimal places).
 */
export function calculateProjectedYield(
  amountUtc: number,
  lockDays: number,
  apyBps: number
): { annualYieldUtc: number; termYieldUtc: number } {
  if (amountUtc <= 0 || lockDays <= 0 || apyBps <= 0) {
    return { annualYieldUtc: 0, termYieldUtc: 0 };
  }
  const annualYieldUtc = Math.round(((amountUtc * apyBps) / 10000) * 100) / 100;
  const termYieldUtc = Math.round(((amountUtc * apyBps * lockDays) / (10000 * 365)) * 100) / 100;
  return { annualYieldUtc, termYieldUtc };
}

/**
 * Mirrors FederatedRewardsV2.calculatePendingYield(positionId).
 * Computes accrued unclaimed UTC yield from lastClaimAt to nowSec.
 */
export function calculateAccruedYield(position: StakePosition, nowSec: number): number {
  if (!position.active || position.amountUtc <= 0 || position.apyBps <= 0) return 0;
  const elapsedSec = Math.max(0, nowSec - position.lastClaimAt);
  if (elapsedSec === 0) return 0;
  const raw = (position.amountUtc * position.apyBps * elapsedSec) / (10000 * SECONDS_PER_YEAR);
  return Math.round(raw * 100) / 100;
}

/**
 * Mirrors FederatedRewardsV2.unstakeTokens(positionId) penalty calculation.
 * Unlocking before unlockAt triggers a 15% principal slash (burned) and forfeits unclaimed yield.
 * Unlocking at or after unlockAt returns 100% principal plus all pending yield with zero penalty.
 */
export function calculateEarlyUnlockPenalty(
  position: StakePosition,
  nowSec: number
): {
  isEarly: boolean;
  slashUtc: number;
  returnedPrincipalUtc: number;
  forfeitedYieldUtc: number;
  paidYieldUtc: number;
} {
  const pendingYield = calculateAccruedYield(position, nowSec);
  const isEarly = nowSec < position.unlockAt;

  if (!isEarly) {
    return {
      isEarly: false,
      slashUtc: 0,
      returnedPrincipalUtc: position.amountUtc,
      forfeitedYieldUtc: 0,
      paidYieldUtc: pendingYield,
    };
  }

  const slashUtc = Math.floor((position.amountUtc * EARLY_UNLOCK_PENALTY_BPS) / 10000);
  return {
    isEarly: true,
    slashUtc,
    returnedPrincipalUtc: Math.max(0, position.amountUtc - slashUtc),
    forfeitedYieldUtc: pendingYield,
    paidYieldUtc: 0,
  };
}

/**
 * Aggregates staking metrics across all active positions for a wallet or the entire network.
 */
export function summarizeStakingPool(positions: StakePosition[], nowSec: number) {
  const active = positions.filter((p) => p.active);
  const totalStakedUtc = active.reduce((sum, p) => sum + p.amountUtc, 0);
  const totalGovernanceWeight = active.reduce((sum, p) => sum + p.governanceWeight, 0);
  const totalPendingYieldUtc =
    Math.round(active.reduce((sum, p) => sum + calculateAccruedYield(p, nowSec), 0) * 100) / 100;
  const totalClaimedYieldUtc =
    Math.round(positions.reduce((sum, p) => sum + p.claimedYieldUtc, 0) * 100) / 100;
  const weightedApyBps =
    totalStakedUtc > 0
      ? Math.round(active.reduce((sum, p) => sum + p.amountUtc * p.apyBps, 0) / totalStakedUtc)
      : 0;
  const uniqueStakers = new Set(active.map((p) => p.participant.toLowerCase())).size;

  return {
    activePositionsCount: active.length,
    uniqueStakers,
    totalStakedUtc,
    totalGovernanceWeight,
    totalPendingYieldUtc,
    totalClaimedYieldUtc,
    weightedApyBps,
  };
}

/**
 * Computes the highest active tier & aggregate staking summary for a single participant wallet.
 */
export function getParticipantStakingSummary(positions: StakePosition[], wallet: string) {
  const lower = wallet.toLowerCase();
  const mine = positions.filter((p) => p.active && p.participant.toLowerCase() === lower);

  if (mine.length === 0) {
    return {
      stakedUtc: 0,
      governanceWeight: 0,
      highestTier: 'none' as StakingTierId,
      flRewardMultiplierBps: 10000,
    };
  }

  const stakedUtc = mine.reduce((sum, p) => sum + p.amountUtc, 0);
  const governanceWeight = mine.reduce((sum, p) => sum + p.governanceWeight, 0);

  let highestTierConfig: StakingTierConfig | null = null;
  for (const pos of mine) {
    const cfg = getTierConfig(pos.tier);
    if (cfg && (!highestTierConfig || cfg.tierIndex > highestTierConfig.tierIndex)) {
      highestTierConfig = cfg;
    }
  }

  return {
    stakedUtc,
    governanceWeight,
    highestTier: (highestTierConfig?.id ?? 'none') as StakingTierId,
    flRewardMultiplierBps: highestTierConfig?.flRewardMultiplierBps ?? 10000,
  };
}

export function formatBpsAsPercent(bps: number, decimals = 1): string {
  return `${(bps / 100).toFixed(decimals)}%`;
}

export function formatBpsAsMultiplier(bps: number): string {
  return `${(bps / 10000).toFixed(2)}x`;
}
