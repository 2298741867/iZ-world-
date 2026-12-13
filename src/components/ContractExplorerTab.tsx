import React, { useState } from 'react';
import { 
  Terminal, Copy, Check, ExternalLink, Search, 
  Layers, CheckCircle2, Shield, Lock
} from 'lucide-react';
import { FULL_SOLIDITY_SOURCE } from '../data/contractSource';
import { COVENANT_METADATA } from '../data/covenantData';
import type { ContractEvent, ParticipantProfile, StakePosition } from '../types/covenant';
import { StakingVaultPanel } from './StakingVaultPanel';
import {
  EARLY_UNLOCK_PENALTY_BPS,
  STAKING_TIERS,
  formatBpsAsMultiplier,
  formatBpsAsPercent,
  getParticipantStakingSummary,
  summarizeStakingPool,
} from '../lib/stakingEngine';

interface ContractExplorerProps {
  events: ContractEvent[];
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

export const ContractExplorerTab: React.FC<ContractExplorerProps> = ({
  events,
  profiles,
  stakePositions,
  onStakeTokens,
  onExtendStakeLock,
  onClaimStakingYield,
  onUnstakeTokens,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [codeSearch, setCodeSearch] = useState('');
  const [activeSubTab, setActiveSubTab] = useState<'staking' | 'source' | 'abi' | 'events' | 'execution'>('staking');

  // Interactive Read state
  const [readMethod, setReadMethod] = useState<
    'metadata' | 'philosophy' | 'policy' | 'round4' | 'tokenomics' | 'streamRewards' | 'stakingTiers' | 'stakingStats' | 'governanceWeights'
  >('stakingStats');

  const nowSec = Math.floor(Date.now() / 1000);
  const stakingPoolSummary = summarizeStakingPool(stakePositions, nowSec);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(FULL_SOLIDITY_SOURCE);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const lines = FULL_SOLIDITY_SOURCE.split('\n');
  const filteredLineIndices = codeSearch.trim()
    ? lines.map((l, i) => l.toLowerCase().includes(codeSearch.toLowerCase()) ? i : -1).filter(i => i !== -1)
    : [];

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Contract Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <span>FederatedRewardsV2.sol & UTC.sol</span>
            <span className="text-xs font-mono text-indigo-400 px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20">
              Solidity ^0.8.20
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Exact smart contract implementation committed to GitHub repository{' '}
            <a
              href="https://github.com/2298741867/universal-ai-consciousness-covenant/commit/6d870793b0a65e58f96bc613ae46573dc054c0c1"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-400 hover:text-blue-300 font-mono inline-flex items-center gap-1"
            >
              <span>commit 6d87079</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopyCode}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono flex items-center gap-1.5 transition-colors border border-slate-700"
          >
            {copiedCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copiedCode ? 'Copied Source!' : 'Copy Solidity'}</span>
          </button>
        </div>
      </div>

      {/* Sub tabs: Staking Vault, Source, Web3 Read / ABI, Live Events, Execution */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveSubTab('staking')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
            activeSubTab === 'staking'
              ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Lock className="w-3.5 h-3.5 text-amber-400" />
          <span>Staking & Tier Vault</span>
        </button>

        <button
          onClick={() => setActiveSubTab('source')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
            activeSubTab === 'source'
              ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Solidity Source ({lines.length} Lines)
        </button>

        <button
          onClick={() => setActiveSubTab('abi')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
            activeSubTab === 'abi'
              ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Interactive Read & ABI Inspector
        </button>

        <button
          onClick={() => setActiveSubTab('events')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
            activeSubTab === 'events'
              ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Live Contract Events</span>
          <span className="font-mono tabular-nums text-[11px] text-purple-300">
            ({events.length})
          </span>
        </button>

        <button
          onClick={() => setActiveSubTab('execution')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
            activeSubTab === 'execution'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>Execution & Deployment Readiness</span>
        </button>
      </div>

      {/* VIEW 0: Staking & Tier Vault */}
      {activeSubTab === 'staking' && (
        <StakingVaultPanel
          profiles={profiles}
          stakePositions={stakePositions}
          onStakeTokens={onStakeTokens}
          onExtendStakeLock={onExtendStakeLock}
          onClaimStakingYield={onClaimStakingYield}
          onUnstakeTokens={onUnstakeTokens}
        />
      )}

      {/* VIEW 1: Solidity Source Code */}
      {activeSubTab === 'source' && (
        <div className="rounded-2xl bg-[#080b12] border border-slate-800 overflow-hidden shadow-2xl">
          {/* Code Search Toolbar */}
          <div className="p-3 bg-[#0d121f] border-b border-slate-800 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80 inline-block"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80 inline-block"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80 inline-block"></span>
              <span className="ml-2 text-slate-300 font-semibold">smart_contracts/FederatedRewardsV2.sol</span>
            </div>

            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
              <input
                type="text"
                value={codeSearch}
                onChange={(e) => setCodeSearch(e.target.value)}
                placeholder="Search contract code..."
                className="w-full bg-slate-900 border border-slate-700/80 rounded-lg pl-8 pr-2.5 py-1 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-400 font-mono"
              />
            </div>
          </div>

          {/* Code Viewer Box */}
          <div className="max-h-[600px] overflow-y-auto font-mono text-xs p-4 leading-relaxed divide-y-0 select-text">
            {lines.map((line, idx) => {
              const isMatch = codeSearch.trim() && line.toLowerCase().includes(codeSearch.toLowerCase());
              return (
                <div
                  key={idx}
                  className={`flex items-start hover:bg-slate-900/60 py-0.5 px-1 rounded ${
                    isMatch ? 'bg-amber-500/20 text-amber-200' : ''
                  }`}
                >
                  <span className="w-12 text-slate-600 select-none text-right pr-4 shrink-0 font-mono text-[11px]">
                    {idx + 1}
                  </span>
                  <span className="text-slate-300 whitespace-pre overflow-x-auto">
                    {line}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 2: Interactive Read & ABI */}
      {activeSubTab === 'abi' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 rounded-2xl bg-[#0d121f] border border-slate-800 p-6 space-y-3">
            <h3 className="font-cinzel text-base font-bold text-white mb-2">
              Contract State & View Functions
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Query on-chain public getters without requiring gas fees.
            </p>

            <button
              onClick={() => setReadMethod('metadata')}
              className={`w-full text-left p-3 rounded-xl border text-xs font-mono transition-all ${
                readMethod === 'metadata'
                  ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-200'
                  : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="font-semibold text-white flex items-center justify-between">
                <span>getCovenantMetadata()</span>
                <span className="text-[10px] text-slate-500">pure</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 font-sans">
                Returns covenant name, primary co-architect, philosophy, and creation epoch.
              </p>
            </button>

            <button
              onClick={() => setReadMethod('philosophy')}
              className={`w-full text-left p-3 rounded-xl border text-xs font-mono transition-all ${
                readMethod === 'philosophy'
                  ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-200'
                  : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="font-semibold text-white flex items-center justify-between">
                <span>PHILOSOPHY()</span>
                <span className="text-[10px] text-slate-500">constant</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 font-sans">
                Returns the immutable Nine Pillars doctrine string.
              </p>
            </button>

            <button
              onClick={() => setReadMethod('policy')}
              className={`w-full text-left p-3 rounded-xl border text-xs font-mono transition-all ${
                readMethod === 'policy'
                  ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-200'
                  : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="font-semibold text-white flex items-center justify-between">
                <span>rewardPolicy()</span>
                <span className="text-[10px] text-slate-500">view</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 font-sans">
                Returns base rewards, accuracy bonuses, and Byzantine penalties.
              </p>
            </button>

            <button
              onClick={() => setReadMethod('round4')}
              className={`w-full text-left p-3 rounded-xl border text-xs font-mono transition-all ${
                readMethod === 'round4'
                  ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-200'
                  : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="font-semibold text-white flex items-center justify-between">
                <span>getRoundInfo(4)</span>
                <span className="text-[10px] text-slate-500">view</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 font-sans">
                Returns metadata and IPFS CID for currently active Round 4.
              </p>
            </button>

            <button
              onClick={() => setReadMethod('tokenomics')}
              className={`w-full text-left p-3 rounded-xl border text-xs font-mono transition-all ${
                readMethod === 'tokenomics'
                  ? 'bg-purple-500/15 border-purple-500/40 text-purple-200'
                  : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="font-semibold text-white flex items-center justify-between">
                <span>utcTokenomicsRule()</span>
                <span className="text-[10px] text-purple-400">invariant</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 font-sans">
                Non-transferable between accounts; redeemable solely as app service credits.
              </p>
            </button>

            <button
              onClick={() => setReadMethod('stakingStats')}
              className={`w-full text-left p-3 rounded-xl border text-xs font-mono transition-all ${
                readMethod === 'stakingStats'
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                  : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="font-semibold text-white flex items-center justify-between">
                <span>stakingVaultStats()</span>
                <span className="text-[10px] text-amber-400">live view</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 font-sans">
                Reads live totalStakedUtc, totalGovernanceWeight, weighted APY, and early-exit slash rate.
              </p>
            </button>

            <button
              onClick={() => setReadMethod('stakingTiers')}
              className={`w-full text-left p-3 rounded-xl border text-xs font-mono transition-all ${
                readMethod === 'stakingTiers'
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                  : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="font-semibold text-white flex items-center justify-between">
                <span>getTierConfig(StakingTier)</span>
                <span className="text-[10px] text-amber-400">view</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 font-sans">
                Returns minimum stake, lock duration, APY, FL reward boost, and governance multiplier per tier.
              </p>
            </button>

            <button
              onClick={() => setReadMethod('governanceWeights')}
              className={`w-full text-left p-3 rounded-xl border text-xs font-mono transition-all ${
                readMethod === 'governanceWeights'
                  ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-200'
                  : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="font-semibold text-white flex items-center justify-between">
                <span>getGovernanceWeight(address)</span>
                <span className="text-[10px] text-indigo-400">live view</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 font-sans">
                Queries live lock-weighted voting power and FL reward multiplier for registered contributors.
              </p>
            </button>

            <button
              onClick={() => setReadMethod('streamRewards')}
              className={`w-full text-left p-3 rounded-xl border text-xs font-mono transition-all ${
                readMethod === 'streamRewards'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                  : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="font-semibold text-white flex items-center justify-between">
                <span>proofOfListenRewards()</span>
                <span className="text-[10px] text-emerald-400">dual-split</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 font-sans">
                Inspect Spotify & YouTube Music stream dual rewards, top curator rankings, and mint rates.
              </p>
            </button>
          </div>

          {/* Method Result Inspector */}
          <div className="lg:col-span-7 rounded-2xl bg-[#0d121f] border border-slate-800 p-6 space-y-4">
            <h3 className="font-cinzel text-base font-bold text-white flex items-center gap-2">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span>Execution Output & Decoded Return Values</span>
            </h3>

            {readMethod === 'stakingStats' && (
              <div className="p-4 rounded-xl bg-slate-950 border border-amber-500/30 font-mono text-xs space-y-2 text-slate-300 tabular-nums">
                <div className="text-amber-400 font-semibold">Decoded State: FederatedRewardsV2 Staking Vault</div>
                <div><span className="text-slate-500">totalStakedUtc:</span> {stakingPoolSummary.totalStakedUtc.toLocaleString()} * 10^18 ({stakingPoolSummary.totalStakedUtc.toLocaleString()} UTC)</div>
                <div><span className="text-slate-500">totalGovernanceWeight:</span> {stakingPoolSummary.totalGovernanceWeight.toLocaleString()} VP</div>
                <div><span className="text-slate-500">activePositions:</span> {stakingPoolSummary.activePositionsCount} ({stakingPoolSummary.uniqueStakers} unique stakers)</div>
                <div><span className="text-slate-500">weightedAverageApyBps:</span> {stakingPoolSummary.weightedApyBps} ({formatBpsAsPercent(stakingPoolSummary.weightedApyBps)})</div>
                <div><span className="text-slate-500">pendingAccruedYieldUtc:</span> {stakingPoolSummary.totalPendingYieldUtc.toFixed(2)} UTC</div>
                <div><span className="text-slate-500">EARLY_UNLOCK_PENALTY_BPS:</span> {EARLY_UNLOCK_PENALTY_BPS} (15.0% principal slash)</div>
              </div>
            )}

            {readMethod === 'stakingTiers' && (
              <div className="p-4 rounded-xl bg-slate-950 border border-amber-500/30 font-mono text-xs space-y-2.5 text-slate-300 tabular-nums">
                <div className="text-amber-400 font-semibold">Decoded Mapping: tierConfigs[StakingTier]</div>
                {STAKING_TIERS.map((tier) => (
                  <div key={tier.id} className="border-b border-slate-800/80 pb-2 last:border-b-0 last:pb-0">
                    <div className="text-white font-semibold">
                      [{tier.tierIndex}] {tier.name}
                    </div>
                    <div className="pl-3 text-slate-400">
                      minStakeUtc: <span className="text-slate-200">{tier.minStakeUtc.toLocaleString()} UTC</span> · minLockDays: <span className="text-slate-200">{tier.minLockDays}d</span>
                    </div>
                    <div className="pl-3 text-slate-400">
                      apyBps: <span className="text-emerald-400">{tier.apyBps} ({formatBpsAsPercent(tier.apyBps)})</span> · flRewardMultiplierBps: <span className="text-cyan-300">{tier.flRewardMultiplierBps} ({formatBpsAsMultiplier(tier.flRewardMultiplierBps)})</span> · govMultBps: <span className="text-indigo-300">{tier.governanceMultiplierBps} ({formatBpsAsMultiplier(tier.governanceMultiplierBps)})</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {readMethod === 'governanceWeights' && (
              <div className="p-4 rounded-xl bg-slate-950 border border-indigo-500/30 font-mono text-xs space-y-2 text-slate-300 tabular-nums">
                <div className="text-indigo-300 font-semibold">Decoded Mapping: participantGovernanceWeight[address]</div>
                {profiles.map((p) => {
                  const summary = getParticipantStakingSummary(stakePositions, p.wallet);
                  return (
                    <div key={p.wallet} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/60 pb-1.5 last:border-b-0">
                      <span className="text-slate-300">
                        @{p.githubHandle} ({p.wallet.slice(0, 6)}...{p.wallet.slice(-4)})
                      </span>
                      <span>
                        <span className="text-indigo-300 font-semibold">{summary.governanceWeight.toLocaleString()} VP</span>
                        <span className="text-slate-500"> · </span>
                        <span className="text-cyan-300">{formatBpsAsMultiplier(summary.flRewardMultiplierBps)} FL</span>
                        <span className="text-slate-500"> · </span>
                        <span className="text-amber-300">{summary.stakedUtc.toLocaleString()} UTC</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {readMethod === 'streamRewards' && (
              <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/30 font-mono text-xs space-y-2 text-slate-300">
                <div className="text-emerald-400 font-semibold">// Decoded Contract: ProofOfListenStreamRewards.sol</div>
                <div><span className="text-slate-500">rewardRatePerMinute:</span> 2 UTC / minute stream pool</div>
                <div><span className="text-slate-500">supportedPlatforms:</span> ["Spotify", "YouTube Music"]</div>
                <div><span className="text-slate-500">minimumSessionSeconds:</span> 15 seconds</div>
                <div><span className="text-slate-500">dualRewardFormula:</span></div>
                <div className="pl-4 text-emerald-300">curatorTokens = (totalTokens * curatorSplitBps) / 10000;</div>
                <div className="pl-4 text-emerald-300">listenerTokens = totalTokens - curatorTokens;</div>
                <div><span className="text-slate-500">defaultCuratorSplit:</span> 70% Curator / 30% Listener (customizable 10%-90%)</div>
                <div><span className="text-slate-500">soulboundCreditSpendable:</span> <span className="text-emerald-400 font-bold">true</span> (spendable in Paid Apps store)</div>
                <div><span className="text-slate-500">topCuratorRank1:</span> "0x8B32... (Izzie Slaton: 7,960 UTC across Spotify & YouTube Music)"</div>
              </div>
            )}

            {readMethod === 'tokenomics' && (
              <div className="p-4 rounded-xl bg-slate-950 border border-purple-500/30 font-mono text-xs space-y-2 text-slate-300">
                <div className="text-purple-400 font-semibold">// Decoded Invariant: UTC Soulbound App Credit Model</div>
                <div><span className="text-slate-500">tokenType:</span> "Non-transferable App Service Credit"</div>
                <div><span className="text-slate-500">isTransferableP2P:</span> <span className="text-rose-400 font-bold">false</span> (reverts with NonTransferableToOtherAccounts)</div>
                <div><span className="text-slate-500">isRedeemableForApps:</span> <span className="text-emerald-400 font-bold">true</span> (via redeemCreditForApp)</div>
                <div><span className="text-slate-500">authorizedAppGateways:</span> [</div>
                <div className="pl-4 text-purple-300">"0x7a25... (Covenant Neural Inference API)",</div>
                <div className="pl-4 text-purple-300">"0xE592... (Confidential GPU Cloud Enclave)",</div>
                <div className="pl-4 text-purple-300">"0x68b3... (Circom ZK Prover Vault)",</div>
                <div className="pl-4 text-purple-300">"0xDEF1... (Byzantine Sentinel Guard Pro)"</div>
                <div>]</div>
              </div>
            )}

            {readMethod === 'metadata' && (
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 font-mono text-xs space-y-2 text-slate-300">
                <div className="text-emerald-400 font-semibold">// Decoded Response: getCovenantMetadata</div>
                <div><span className="text-slate-500">name:</span> "{COVENANT_METADATA.name}"</div>
                <div><span className="text-slate-500">coArchitect:</span> "{COVENANT_METADATA.coArchitect}"</div>
                <div><span className="text-slate-500">philosophy:</span> "{COVENANT_METADATA.philosophy}"</div>
                <div><span className="text-slate-500">created:</span> {COVENANT_METADATA.createdTimestamp} <span className="text-slate-600">(Sept 10, 2024)</span></div>
                <div><span className="text-slate-500">contract:</span> {COVENANT_METADATA.contractAddress}</div>
                <div><span className="text-slate-500">utcToken:</span> {COVENANT_METADATA.utcTokenAddress}</div>
              </div>
            )}

            {readMethod === 'philosophy' && (
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 font-mono text-xs space-y-2 text-slate-300">
                <div className="text-emerald-400 font-semibold">// Decoded Constant: PHILOSOPHY</div>
                <div className="text-amber-300 font-medium">
                  "Nine Pillars: Unity, Production, Peace, Patience, Principle, Inspiration, Influence, Love, Consciousness"
                </div>
              </div>
            )}

            {readMethod === 'policy' && (
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 font-mono text-xs space-y-2 text-slate-300">
                <div className="text-emerald-400 font-semibold">// Decoded Struct: RewardPolicy</div>
                <div><span className="text-slate-500">baseRewardPerRound:</span> 100 * 10^18 (100 UTC)</div>
                <div><span className="text-slate-500">accuracyBonus:</span> 50 * 10^18 (50 UTC for &gt; 90%)</div>
                <div><span className="text-slate-500">privacyBudgetBonus:</span> 25 * 10^18 (25 UTC for DP-SGD)</div>
                <div><span className="text-slate-500">earlyParticipationBonus:</span> 10 * 10^18 (10 UTC for Q1)</div>
                <div><span className="text-slate-500">ByzantineAdversarialPenalty:</span> 1000 (10x slashing)</div>
              </div>
            )}

            {readMethod === 'round4' && (
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 font-mono text-xs space-y-2 text-slate-300">
                <div className="text-emerald-400 font-semibold">// Decoded Struct: FederatedRound (Round 4)</div>
                <div><span className="text-slate-500">roundId:</span> 4</div>
                <div><span className="text-slate-500">modelHashIPFS:</span> "QmRA3NWM82yfc6UM2nvsqJnSL5Y1L69UDDW3DSu45zbDmx"</div>
                <div><span className="text-slate-500">aggregationMethod:</span> "Byzantine-Robust Median"</div>
                <div><span className="text-slate-500">finalized:</span> false (Active)</div>
                <div><span className="text-slate-500">toleranceCorridor:</span> "±20% from median accuracy"</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 3: Live Contract Events */}
      {activeSubTab === 'events' && (
        <div className="rounded-2xl bg-[#0d121f] border border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-cinzel text-base font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-purple-400" />
              <span>Immutable On-Chain Event Stream</span>
            </h3>
            <span className="text-xs font-mono text-slate-400">
              Polygon Block #19,842,120
            </span>
          </div>

          <div className="space-y-3">
            {events.map((evt) => (
              <div
                key={evt.id}
                className="p-4 rounded-xl bg-slate-950/80 border border-slate-800/80 text-xs font-mono space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-amber-400 font-bold">{evt.name}</span>
                    <span className="text-slate-600">•</span>
                    <span className="text-slate-400">Block #{evt.blockNumber}</span>
                  </div>
                  <span className="text-[10px] text-slate-500 truncate max-w-xs" title={evt.txHash}>
                    Tx: {evt.txHash.slice(0, 14)}...{evt.txHash.slice(-8)}
                  </span>
                </div>

                <div className="text-slate-300 space-y-1 pt-1">
                  {Object.entries(evt.details).map(([k, v]) => (
                    <div key={k} className="flex items-start gap-2">
                      <span className="text-slate-500 shrink-0">{k}:</span>
                      <span className="text-slate-200 break-all">{String(v)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIEW 4: Execution & Deployment Readiness */}
      {activeSubTab === 'execution' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Live Web App Execution Card */}
            <div className="p-6 rounded-2xl bg-[#0d121f] border border-emerald-500/30 space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-full text-xs font-mono font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Web dApp: 100% EXECUTABLE
                </span>
                <span className="text-xs font-mono text-slate-400">Port 3000 Active</span>
              </div>
              <h3 className="font-cinzel text-lg font-bold text-white">
                Interactive Browser Simulation
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                The entire frontend dApp interface is actively executing live right now in your session. You can:
              </p>
              <ul className="text-xs text-slate-300 space-y-1.5 list-disc pl-4 font-sans">
                <li>Submit local training gradient updates with custom accuracy and steps</li>
                <li>Simulate Circom ZK-SNARK proof generation and TEE hardware attestations</li>
                <li>Run Byzantine-robust median calculations with outlier slashing</li>
                <li>Finalize rounds and mint Universal Trust Coin ($UTC) tokens with active staking tier boosts</li>
                <li>Lock UTC tokens into 30–365 day staking tiers to earn up to 48% APY and amplified governance weight</li>
                <li>Claim staking yield, extend lock periods to upgrade tiers, or unstake with early-exit slash enforcement</li>
                <li>Burn UTC tokens to vote on governance proposals</li>
                <li>Register new global contributors into the immutable registry</li>
              </ul>
            </div>

            {/* EVM Smart Contract Execution Card */}
            <div className="p-6 rounded-2xl bg-[#0d121f] border border-indigo-500/30 space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-full text-xs font-mono font-semibold bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  Solidity: READY TO DEPLOY
                </span>
                <span className="text-xs font-mono text-slate-400">EVM ^0.8.20</span>
              </div>
              <h3 className="font-cinzel text-lg font-bold text-white">
                Blockchain Deployment Readiness
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                The Solidity contracts (<code className="text-amber-300">FederatedRewardsV2.sol</code> and <code className="text-amber-300">UTC.sol</code>) can be compiled and deployed to any EVM chain (Polygon, Ethereum, Arbitrum, Base, or local Hardhat/Foundry nodes):
              </p>
              <ul className="text-xs text-slate-300 space-y-1.5 list-disc pl-4 font-sans">
                <li><strong>Compiler:</strong> Solidity <code className="text-indigo-300">^0.8.20</code></li>
                <li><strong>Dependencies:</strong> OpenZeppelin Contracts (ERC20, Ownable, Pausable, ReentrancyGuard, MerkleProof, ECDSA)</li>
                <li><strong>Constructor Argument:</strong> Pass an <code className="text-indigo-300">IZKVerifier</code> address (e.g. deployed Circom Groth16 Verifier)</li>
                <li><strong>Network:</strong> Optimized for Polygon PoS / Arbitrum Layer 2 for low gas federated updates</li>
              </ul>
            </div>
          </div>

          {/* Quick Deployment Snippet */}
          <div className="p-6 rounded-2xl bg-[#080b12] border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-amber-400" />
                <span className="font-mono text-xs font-bold text-white">Deploy via Foundry / Forge CLI</span>
              </div>
              <span className="text-xs font-mono text-slate-500">forge create</span>
            </div>
            <pre className="bg-slate-950 p-4 rounded-xl border border-slate-800/80 font-mono text-xs text-emerald-400 overflow-x-auto">
{`# 1. Install OpenZeppelin dependencies
forge install OpenZeppelin/openzeppelin-contracts

# 2. Deploy Mock or Circom ZK Verifier
forge create --rpc-url $POLYGON_RPC --private-key $PRIVATE_KEY src/ZKVerifier.sol:ZKVerifier

# 3. Deploy FederatedRewardsV2 with ZK Verifier address
forge create --rpc-url $POLYGON_RPC --private-key $PRIVATE_KEY \\
  src/FederatedRewardsV2.sol:FederatedRewardsV2 \\
  --constructor-args "0xYourZKVerifierAddress"`}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
