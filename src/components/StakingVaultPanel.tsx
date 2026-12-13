import React, { useMemo, useState } from 'react';
import {
  Lock,
  Unlock,
  TrendingUp,
  Scale,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Coins,
} from 'lucide-react';
import type { ParticipantProfile, StakePosition } from '../types/covenant';
import {
  EARLY_UNLOCK_PENALTY_BPS,
  LOCK_DURATION_OPTIONS,
  STAKING_TIERS,
  calculateAccruedYield,
  calculateEarlyUnlockPenalty,
  calculateGovernanceWeight,
  calculateProjectedYield,
  formatBpsAsMultiplier,
  formatBpsAsPercent,
  getTierConfig,
  resolveStakingTier,
  summarizeStakingPool,
} from '../lib/stakingEngine';

export interface StakingVaultPanelProps {
  profiles: ParticipantProfile[];
  stakePositions: StakePosition[];
  onStakeTokens: (
    wallet: string,
    amountUtc: number,
    lockDays: 30 | 90 | 180 | 365
  ) => { ok: boolean; error?: string; position?: StakePosition };
  onExtendStakeLock: (
    positionId: string,
    newLockDays: 30 | 90 | 180 | 365,
    additionalAmountUtc: number
  ) => { ok: boolean; error?: string };
  onClaimStakingYield: (
    positionId: string
  ) => { ok: boolean; yieldUtc?: number; error?: string };
  onUnstakeTokens: (
    positionId: string
  ) => {
    ok: boolean;
    returnedUtc?: number;
    slashedUtc?: number;
    paidYieldUtc?: number;
    error?: string;
  };
}

function getAvailableLiquidUtc(profile: ParticipantProfile): number {
  return Math.max(
    0,
    Math.floor(
      (profile.totalRewardsEarned || 0) -
        (profile.appCreditsSpent || 0) -
        (profile.stakedUtc || 0)
    )
  );
}

export const StakingVaultPanel: React.FC<StakingVaultPanelProps> = ({
  profiles,
  stakePositions,
  onStakeTokens,
  onExtendStakeLock,
  onClaimStakingYield,
  onUnstakeTokens,
}) => {
  const [selectedWallet, setSelectedWallet] = useState<string>(
    profiles[0]?.wallet ?? ''
  );
  const [stakeAmountInput, setStakeAmountInput] = useState<string>('500');
  const [lockDays, setLockDays] = useState<30 | 90 | 180 | 365>(90);
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  // Inline action states (no window.confirm / window.alert)
  const [extendingId, setExtendingId] = useState<string | null>(null);
  const [extendLockDays, setExtendLockDays] = useState<30 | 90 | 180 | 365>(365);
  const [extendTopUpInput, setExtendTopUpInput] = useState<string>('0');
  const [confirmUnstakeId, setConfirmUnstakeId] = useState<string | null>(null);

  const nowSec = Math.floor(Date.now() / 1000);

  const selectedProfile = useMemo(
    () =>
      profiles.find(
        (p) => p.wallet.toLowerCase() === selectedWallet.toLowerCase()
      ) ?? profiles[0],
    [profiles, selectedWallet]
  );

  const availableLiquidUtc = selectedProfile
    ? getAvailableLiquidUtc(selectedProfile)
    : 0;

  const parsedStakeAmount = Math.max(0, Math.floor(Number(stakeAmountInput) || 0));
  const previewTier = resolveStakingTier(parsedStakeAmount, lockDays);
  const previewGovWeight = calculateGovernanceWeight(
    parsedStakeAmount,
    lockDays,
    previewTier
  );
  const previewYield = calculateProjectedYield(
    parsedStakeAmount,
    lockDays,
    previewTier?.apyBps ?? 0
  );

  const poolSummary = useMemo(
    () => summarizeStakingPool(stakePositions, nowSec),
    [stakePositions, nowSec]
  );

  const activePositions = useMemo(
    () => stakePositions.filter((p) => p.active),
    [stakePositions]
  );

  const showToast = (kind: 'success' | 'error', message: string) => {
    setFeedback({ kind, message });
  };

  const handleSelectTierPreset = (minStake: number, minDays: 30 | 90 | 180 | 365) => {
    setLockDays(minDays);
    const targetAmount =
      availableLiquidUtc >= minStake
        ? minStake
        : Math.max(100, availableLiquidUtc);
    setStakeAmountInput(String(targetAmount));
    setFeedback(null);
  };

  const handlePercentageFill = (pct: number) => {
    const val = Math.floor((availableLiquidUtc * pct) / 100);
    setStakeAmountInput(String(val));
    setFeedback(null);
  };

  const handleStakeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProfile) return;

    const result = onStakeTokens(
      selectedProfile.wallet,
      parsedStakeAmount,
      lockDays
    );
    if (!result.ok) {
      showToast('error', result.error || 'Unable to lock stake.');
      return;
    }

    const tierLabel = result.position
      ? getTierConfig(result.position.tier)?.name ?? result.position.tier
      : '';
    showToast(
      'success',
      `Locked ${parsedStakeAmount.toLocaleString()} UTC for ${lockDays} days in ${tierLabel} (${previewGovWeight.toLocaleString()} VP).`
    );
  };

  const handleStartExtend = (pos: StakePosition) => {
    const nextOption =
      LOCK_DURATION_OPTIONS.find((d) => d > pos.lockDays) ?? pos.lockDays;
    setExtendingId(pos.id);
    setExtendLockDays(nextOption);
    setExtendTopUpInput('0');
    setConfirmUnstakeId(null);
  };

  const handleCommitExtend = (pos: StakePosition) => {
    const topUp = Math.max(0, Math.floor(Number(extendTopUpInput) || 0));
    const res = onExtendStakeLock(pos.id, extendLockDays, topUp);
    if (!res.ok) {
      showToast('error', res.error || 'Unable to extend lock.');
      return;
    }
    setExtendingId(null);
    showToast(
      'success',
      `Extended ${pos.id} to ${extendLockDays} days${topUp > 0 ? ` with +${topUp.toLocaleString()} UTC top-up` : ''}. Tier and governance weight updated.`
    );
  };

  const handleClaimYield = (pos: StakePosition) => {
    const res = onClaimStakingYield(pos.id);
    if (!res.ok) {
      showToast('error', res.error || 'No accrued yield available to claim.');
      return;
    }
    showToast(
      'success',
      `Claimed ${(res.yieldUtc ?? 0).toFixed(2)} UTC staking yield from ${pos.id} to @${pos.githubHandle}.`
    );
  };

  const handleConfirmUnstake = (pos: StakePosition) => {
    const res = onUnstakeTokens(pos.id);
    setConfirmUnstakeId(null);
    if (!res.ok) {
      showToast('error', res.error || 'Unable to unstake position.');
      return;
    }
    if ((res.slashedUtc ?? 0) > 0) {
      showToast(
        'success',
        `Unstaked ${pos.id} early: returned ${(res.returnedUtc ?? 0).toLocaleString()} UTC and slashed ${(res.slashedUtc ?? 0).toLocaleString()} UTC (${EARLY_UNLOCK_PENALTY_BPS / 100}% early-exit penalty).`
      );
    } else {
      showToast(
        'success',
        `Unstaked matured lock ${pos.id}: returned ${(res.returnedUtc ?? 0).toLocaleString()} UTC principal + ${(res.paidYieldUtc ?? 0).toFixed(2)} UTC final yield.`
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* 4-Column Staking Vault KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-[#0d121f] border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="uppercase tracking-wider font-mono text-[11px]">
              Total Value Locked
            </span>
            <Lock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white">
            {poolSummary.totalStakedUtc.toLocaleString()} UTC
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {poolSummary.activePositionsCount} active locks · {poolSummary.uniqueStakers} contributors
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#0d121f] border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="uppercase tracking-wider font-mono text-[11px]">
              Network Governance Weight
            </span>
            <Scale className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-indigo-300">
            {poolSummary.totalGovernanceWeight.toLocaleString()} VP
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Lock-weighted voting power
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#0d121f] border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="uppercase tracking-wider font-mono text-[11px]">
              Weighted Avg APY
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400">
            {formatBpsAsPercent(poolSummary.weightedApyBps)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Up to 48.0% APY at Archon tier
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#0d121f] border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="uppercase tracking-wider font-mono text-[11px]">
              Claimable Pending Yield
            </span>
            <Coins className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-cyan-300">
            {poolSummary.totalPendingYieldUtc.toFixed(2)} UTC
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {poolSummary.totalClaimedYieldUtc.toFixed(2)} UTC claimed to date
          </p>
        </div>
      </div>

      {/* Inline Status Notification */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            feedback.kind === 'success'
              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-white text-xs font-mono shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Split: Lock & Stake Workbench + Tier Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Lock & Stake Form */}
        <div className="lg:col-span-5 rounded-xl bg-[#0d121f] border border-slate-800 p-6 space-y-5">
          <div>
            <h3 className="font-cinzel text-lg font-bold text-white">
              Lock & Stake UTC
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Escrow soulbound UTC inside FederatedRewardsV2 to earn tiered yield, federated round multipliers, and governance voting weight.
            </p>
          </div>

          <form onSubmit={handleStakeSubmit} className="space-y-4 text-xs">
            {/* Contributor Wallet Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-slate-300 font-medium">
                  Contributor Wallet
                </label>
                <span className="font-mono tabular-nums text-emerald-400">
                  Available: {availableLiquidUtc.toLocaleString()} UTC
                </span>
              </div>
              <select
                value={selectedWallet}
                onChange={(e) => {
                  setSelectedWallet(e.target.value);
                  setFeedback(null);
                }}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-lg px-3 py-2.5 text-slate-200 font-mono focus:outline-none focus:border-amber-400"
              >
                {profiles.map((p) => {
                  const liquid = getAvailableLiquidUtc(p);
                  return (
                    <option key={p.wallet} value={p.wallet}>
                      @{p.githubHandle} ({liquid.toLocaleString()} UTC liquid)
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Stake Amount Input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-slate-300 font-medium">
                  Stake Principal (Min 100 UTC)
                </label>
                <div className="flex items-center gap-1">
                  {[25, 50, 75, 100].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handlePercentageFill(pct)}
                      className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-[11px] font-mono text-slate-300 transition-colors"
                    >
                      {pct === 100 ? 'Max' : `${pct}%`}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={100}
                  max={Math.max(100, availableLiquidUtc)}
                  step={10}
                  value={stakeAmountInput}
                  onChange={(e) => {
                    setStakeAmountInput(e.target.value);
                    setFeedback(null);
                  }}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-lg px-3 py-2.5 text-slate-100 font-mono tabular-nums focus:outline-none focus:border-amber-400"
                />
                <span className="font-mono text-slate-400 shrink-0">UTC</span>
              </div>
            </div>

            {/* Lock Duration Selector */}
            <div className="space-y-1.5">
              <label className="text-slate-300 font-medium block">
                Commitment Lock Duration
              </label>
              <div className="grid grid-cols-4 gap-2">
                {LOCK_DURATION_OPTIONS.map((days) => {
                  const selected = lockDays === days;
                  return (
                    <button
                      key={days}
                      type="button"
                      onClick={() => {
                        setLockDays(days);
                        setFeedback(null);
                      }}
                      className={`py-2 px-2 rounded-lg font-mono tabular-nums text-xs border transition-colors ${
                        selected
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-semibold'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      {days}d
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Position Preview */}
            <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs border-b border-slate-800/80 pb-2">
                <span className="text-slate-400">Qualified Tier</span>
                <span className="font-semibold text-amber-300">
                  {previewTier ? `Tier ${previewTier.tierIndex} · ${previewTier.name}` : 'Below Minimum (100 UTC / 30d)'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-y-2 text-xs">
                <span className="text-slate-400">Staking APY</span>
                <span className="text-right font-mono tabular-nums text-emerald-400 font-semibold">
                  {previewTier ? formatBpsAsPercent(previewTier.apyBps) : '0.0%'}
                </span>

                <span className="text-slate-400">Projected Term Yield</span>
                <span className="text-right font-mono tabular-nums text-slate-200">
                  +{previewYield.termYieldUtc.toFixed(2)} UTC ({lockDays}d)
                </span>

                <span className="text-slate-400">FL Round Boost</span>
                <span className="text-right font-mono tabular-nums text-cyan-300 font-semibold">
                  {previewTier ? formatBpsAsMultiplier(previewTier.flRewardMultiplierBps) : '1.00x'}
                </span>

                <span className="text-slate-400">Governance Weight</span>
                <span className="text-right font-mono tabular-nums text-indigo-300 font-semibold">
                  {previewGovWeight.toLocaleString()} VP
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={!previewTier || parsedStakeAmount > availableLiquidUtc}
              className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>
                {parsedStakeAmount > availableLiquidUtc
                  ? 'Insufficient Liquid UTC'
                  : 'Lock & Stake UTC'}
              </span>
            </button>

            <p className="text-[11px] text-slate-500">
              Early unstaking before lock maturity incurs a {EARLY_UNLOCK_PENALTY_BPS / 100}% principal slash and forfeits unclaimed yield. Matured locks unstake with 0% penalty.
            </p>
          </form>
        </div>

        {/* Tier Comparison Schedule */}
        <div className="lg:col-span-7 rounded-xl bg-[#0d121f] border border-slate-800 p-6 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-cinzel text-lg font-bold text-white">
                  Tiered Staking & Governance Matrix
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Select any tier row to load its minimum stake and lock commitment into the staking workbench.
                </p>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                tierConfigs[StakingTier]
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-mono text-[10px] uppercase tracking-wider">
                    <th className="py-2.5 pr-3">Tier</th>
                    <th className="py-2.5 px-3 text-right">Min Stake</th>
                    <th className="py-2.5 px-3 text-right">Min Lock</th>
                    <th className="py-2.5 px-3 text-right">Staking APY</th>
                    <th className="py-2.5 px-3 text-right">FL Boost</th>
                    <th className="py-2.5 pl-3 text-right">Gov Mult</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {STAKING_TIERS.map((tier) => {
                    const isActivePreview = previewTier?.id === tier.id;
                    return (
                      <tr
                        key={tier.id}
                        onClick={() =>
                          handleSelectTierPreset(tier.minStakeUtc, tier.minLockDays)
                        }
                        className={`cursor-pointer transition-colors ${
                          isActivePreview
                            ? 'bg-amber-500/10'
                            : 'hover:bg-slate-900/70'
                        }`}
                      >
                        <td className="py-3.5 pr-3">
                          <div className="font-semibold text-white flex items-center gap-1.5">
                            <span className="font-mono text-[11px] text-amber-400">
                              T{tier.tierIndex}
                            </span>
                            <span>{tier.name}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 max-w-xs">
                            {tier.description}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                          {tier.minStakeUtc.toLocaleString()} UTC
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                          {tier.minLockDays} days
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-emerald-400 font-semibold whitespace-nowrap">
                          {formatBpsAsPercent(tier.apyBps)}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-cyan-300 font-semibold whitespace-nowrap">
                          {formatBpsAsMultiplier(tier.flRewardMultiplierBps)}
                        </td>
                        <td className="py-3.5 pl-3 text-right font-mono tabular-nums text-indigo-300 font-semibold whitespace-nowrap">
                          {formatBpsAsMultiplier(tier.governanceMultiplierBps)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800/80 text-xs text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>
              Governance weight formula:{' '}
              <code className="font-mono text-slate-200">
                stake × tierMult × (1 + 0.25 × lockDays / 365)
              </code>
            </span>
            <span className="font-mono text-[11px] text-slate-500">
              Non-transferable P2P invariant preserved
            </span>
          </div>
        </div>
      </div>

      {/* Active Staked Positions & Governance Power Table */}
      <div className="rounded-xl bg-[#0d121f] border border-slate-800 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-cinzel text-lg font-bold text-white">
              Active Staked Positions & Governance Weight
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Claim accrued yield, extend locks to climb tiers, or unstake positions directly against FederatedRewardsV2 state.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {activePositions.length} active positions
          </span>
        </div>

        {activePositions.length === 0 ? (
          <div className="p-8 rounded-lg bg-slate-950 border border-slate-800 text-center text-xs text-slate-400">
            No active staking positions yet. Lock UTC above to initialize a staking position and earn governance weight.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono text-[10px] uppercase tracking-wider">
                  <th className="py-2.5 pr-3">Position · Contributor</th>
                  <th className="py-2.5 px-3">Tier & Boost</th>
                  <th className="py-2.5 px-3 text-right">Locked Principal</th>
                  <th className="py-2.5 px-3 text-right">Lock Status</th>
                  <th className="py-2.5 px-3 text-right">Accrued Yield</th>
                  <th className="py-2.5 px-3 text-right">Governance Power</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {activePositions.map((pos) => {
                  const tierCfg = getTierConfig(pos.tier);
                  const pendingYield = calculateAccruedYield(pos, nowSec);
                  const unlockCalc = calculateEarlyUnlockPenalty(pos, nowSec);
                  const remainingDays = Math.max(
                    0,
                    Math.ceil((pos.unlockAt - nowSec) / 86400)
                  );
                  const govSharePct =
                    poolSummary.totalGovernanceWeight > 0
                      ? (pos.governanceWeight / poolSummary.totalGovernanceWeight) *
                        100
                      : 0;
                  const ownerProfile = profiles.find(
                    (p) =>
                      p.wallet.toLowerCase() === pos.participant.toLowerCase()
                  );
                  const ownerLiquid = ownerProfile
                    ? getAvailableLiquidUtc(ownerProfile)
                    : 0;

                  return (
                    <React.Fragment key={pos.id}>
                      <tr className="hover:bg-slate-900/50 transition-colors">
                        <td className="py-3.5 pr-3">
                          <div className="font-mono font-semibold text-white">
                            {pos.id}{' '}
                            <span className="text-amber-300 font-sans">
                              @{pos.githubHandle}
                            </span>
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {pos.participant.slice(0, 8)}...
                            {pos.participant.slice(-6)}
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="font-semibold text-slate-100">
                            {tierCfg?.name ?? pos.tier}
                          </div>
                          <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                            {formatBpsAsPercent(pos.apyBps)} APY ·{' '}
                            {formatBpsAsMultiplier(pos.flRewardMultiplierBps)} FL
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-white whitespace-nowrap">
                          {pos.amountUtc.toLocaleString()} UTC
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {unlockCalc.isEarly ? (
                            <span className="text-amber-300 inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>{remainingDays}d left</span>
                            </span>
                          ) : (
                            <span className="text-emerald-400 font-semibold">
                              Matured
                            </span>
                          )}
                          <div className="text-[10px] text-slate-500">
                            {pos.lockDays}d term
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <div className="text-emerald-400 font-semibold">
                            +{pendingYield.toFixed(2)} UTC
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {pos.claimedYieldUtc.toFixed(2)} claimed
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <div className="text-indigo-300 font-semibold">
                            {pos.governanceWeight.toLocaleString()} VP
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {govSharePct.toFixed(1)}% share
                          </div>
                        </td>

                        <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={pendingYield <= 0}
                              onClick={() => handleClaimYield(pos)}
                              className="px-2.5 py-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 text-emerald-300 border border-emerald-500/30 font-medium transition-colors"
                            >
                              Claim Yield
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartExtend(pos)}
                              className="px-2.5 py-1.5 rounded-md bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 font-medium transition-colors inline-flex items-center gap-1"
                            >
                              <ArrowUpRight className="w-3 h-3" />
                              <span>Extend</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmUnstakeId(
                                  confirmUnstakeId === pos.id ? null : pos.id
                                );
                                setExtendingId(null);
                              }}
                              className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-medium transition-colors inline-flex items-center gap-1"
                            >
                              <Unlock className="w-3 h-3" />
                              <span>Unstake</span>
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Inline Extend Lock Row */}
                      {extendingId === pos.id && (
                        <tr className="bg-slate-950/90">
                          <td colSpan={7} className="p-4">
                            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                                <div>
                                  <label className="block text-[11px] text-slate-400 mb-1">
                                    New Lock Duration (must be ≥ {pos.lockDays}d)
                                  </label>
                                  <select
                                    value={extendLockDays}
                                    onChange={(e) =>
                                      setExtendLockDays(
                                        Number(e.target.value) as
                                          | 30
                                          | 90
                                          | 180
                                          | 365
                                      )
                                    }
                                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-200"
                                  >
                                    {LOCK_DURATION_OPTIONS.filter(
                                      (d) => d >= pos.lockDays
                                    ).map((d) => (
                                      <option key={d} value={d}>
                                        {d} days
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-[11px] text-slate-400 mb-1">
                                    Optional Top-Up UTC (Liquid: {ownerLiquid.toLocaleString()} UTC)
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={ownerLiquid}
                                    step={50}
                                    value={extendTopUpInput}
                                    onChange={(e) =>
                                      setExtendTopUpInput(e.target.value)
                                    }
                                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono tabular-nums text-slate-200"
                                  />
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleCommitExtend(pos)}
                                  className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-colors"
                                >
                                  Confirm Upgrade
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setExtendingId(null)}
                                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition-colors"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}

                      {/* Inline Unstake Confirmation Row */}
                      {confirmUnstakeId === pos.id && (
                        <tr className="bg-slate-950/90">
                          <td colSpan={7} className="p-4">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                              <div className="text-xs space-y-1">
                                {unlockCalc.isEarly ? (
                                  <>
                                    <div className="text-rose-300 font-semibold flex items-center gap-1.5">
                                      <AlertTriangle className="w-4 h-4 text-rose-400" />
                                      <span>
                                        Early Unlock Warning ({remainingDays} days before maturity)
                                      </span>
                                    </div>
                                    <p className="text-slate-300">
                                      Unstaking now slashes{' '}
                                      <strong className="font-mono text-rose-300">
                                        {unlockCalc.slashUtc.toLocaleString()} UTC (15%)
                                      </strong>
                                      , forfeits{' '}
                                      <strong className="font-mono text-slate-200">
                                        {unlockCalc.forfeitedYieldUtc.toFixed(2)} UTC
                                      </strong>{' '}
                                      unclaimed yield, and returns{' '}
                                      <strong className="font-mono text-emerald-300">
                                        {unlockCalc.returnedPrincipalUtc.toLocaleString()} UTC
                                      </strong>{' '}
                                      to @{pos.githubHandle}.
                                    </p>
                                  </>
                                ) : (
                                  <>
                                    <div className="text-emerald-300 font-semibold flex items-center gap-1.5">
                                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                      <span>Matured Lock — 0% Penalty</span>
                                    </div>
                                    <p className="text-slate-300">
                                      Returns full{' '}
                                      <strong className="font-mono text-white">
                                        {unlockCalc.returnedPrincipalUtc.toLocaleString()} UTC
                                      </strong>{' '}
                                      principal plus{' '}
                                      <strong className="font-mono text-emerald-300">
                                        +{unlockCalc.paidYieldUtc.toFixed(2)} UTC
                                      </strong>{' '}
                                      pending yield.
                                    </p>
                                  </>
                                )}
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleConfirmUnstake(pos)}
                                  className={`px-3.5 py-2 rounded-lg font-semibold text-xs transition-colors ${
                                    unlockCalc.isEarly
                                      ? 'bg-rose-600 hover:bg-rose-500 text-white'
                                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                  }`}
                                >
                                  {unlockCalc.isEarly
                                    ? 'Confirm Early Unstake'
                                    : 'Confirm Matured Unstake'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmUnstakeId(null)}
                                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition-colors"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
