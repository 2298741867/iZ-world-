import React, { useState } from 'react';
import { 
  Award, Flame, TrendingUp, Shield, Users, CheckCircle2, 
  ExternalLink, Search, Sparkles, AlertTriangle, ArrowDownRight, RefreshCw,
  Store, Lock, CreditCard, Music, Headphones, UserCheck, Star, Droplets
} from 'lucide-react';
import { ParticipantProfile, ContractEvent } from '../types/covenant';
import { UserProfileModal } from './UserProfileModal';
import { UtcDistributionChart } from './UtcDistributionChart';

interface RewardsTabProps {
  profiles: ParticipantProfile[];
  totalUtcMinted: number;
  totalUtcBurned: number;
  totalUtcSlashed: number;
  onBurnTokens: (amount: number, reason: string) => void;
  onAddEvent: (event: ContractEvent) => void;
  onNavigateToApps?: () => void;
  onNavigateToStaking?: () => void;
  onFaucetClaim?: (recipientWallet: string, amount: number) => void;
}

export const RewardsTab: React.FC<RewardsTabProps> = ({
  profiles,
  totalUtcMinted,
  totalUtcBurned,
  totalUtcSlashed,
  onBurnTokens,
  onAddEvent,
  onNavigateToApps,
  onNavigateToStaking,
  onFaucetClaim
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [streakOnlyFilter, setStreakOnlyFilter] = useState(false);
  const [inspectedProfileWallet, setInspectedProfileWallet] = useState<string | null>(null);
  const inspectedProfile = inspectedProfileWallet
    ? profiles.find(p => p.wallet.toLowerCase() === inspectedProfileWallet.toLowerCase()) || null
    : null;
  const setInspectedProfile = (profile: ParticipantProfile | null) => {
    setInspectedProfileWallet(profile?.wallet || null);
  };
  const [burnAmount, setBurnAmount] = useState(50);
  const [selectedProposal, setSelectedProposal] = useState('Proposal #12: Expand Differential Privacy Grants for Edge Nodes');
  const [burnSuccess, setBurnSuccess] = useState(false);
  const [isBurning, setIsBurning] = useState(false);

  // Token Faucet State
  const [faucetRecipientWallet, setFaucetRecipientWallet] = useState(profiles[0]?.wallet || '');
  const [faucetAmount, setFaucetAmount] = useState(25);
  const [isClaimingFaucet, setIsClaimingFaucet] = useState(false);
  const [faucetSuccessReceipt, setFaucetSuccessReceipt] = useState<{
    wallet: string;
    amount: number;
    txHash: string;
  } | null>(null);

  const handleClaimFaucet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!faucetRecipientWallet || faucetAmount <= 0) return;

    setIsClaimingFaucet(true);
    setTimeout(() => {
      const generatedTx = '0x' + Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join('');
      
      if (onFaucetClaim) {
        onFaucetClaim(faucetRecipientWallet, faucetAmount);
      }

      onAddEvent({
        id: 'evt-faucet-' + Date.now(),
        name: 'TestnetFaucetDripClaimed',
        blockNumber: 19842148,
        txHash: generatedTx,
        timestamp: Math.floor(Date.now() / 1000),
        details: {
          recipient: faucetRecipientWallet,
          amount: `${faucetAmount} UTC`,
          purpose: 'Testnet Gas & App Credit Subsidy',
          status: 'Confirmed'
        }
      });

      setIsClaimingFaucet(false);
      setFaucetSuccessReceipt({
        wallet: faucetRecipientWallet,
        amount: faucetAmount,
        txHash: generatedTx
      });

      setTimeout(() => {
        setFaucetSuccessReceipt(null);
      }, 5000);
    }, 600);
  };

  // Total App Credits Spent across all participant profiles
  const totalAppCreditsSpent = profiles.reduce((sum, p) => sum + (p.appCreditsSpent || 0), 0);

  const filteredProfiles = profiles.filter(p => {
    const matchesSearch = 
      p.githubHandle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.wallet.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.badge.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (streakOnlyFilter) {
      return matchesSearch && (p.hasSevenDayStreakBadge || (p.listeningStreakDays || 0) >= 7);
    }
    return matchesSearch;
  });

  const sevenDayStreakCount = profiles.filter(p => p.hasSevenDayStreakBadge || (p.listeningStreakDays || 0) >= 7).length;

  const handleBurn = (e: React.FormEvent) => {
    e.preventDefault();
    if (burnAmount <= 0) return;

    setIsBurning(true);
    setTimeout(() => {
      onBurnTokens(burnAmount, selectedProposal);

      onAddEvent({
        id: 'evt-' + Date.now(),
        name: 'BurnedForGovernance',
        blockNumber: 19842120,
        txHash: '0x' + Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join(''),
        timestamp: Math.floor(Date.now() / 1000),
        details: {
          participant: profiles[0]?.wallet || '0x8B32E87aB372B53833446001099238e833f44383',
          amount: `${burnAmount} UTC`,
          reason: selectedProposal
        }
      });

      setIsBurning(false);
      setBurnSuccess(true);
      setTimeout(() => setBurnSuccess(false), 3000);
    }, 500);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Tokenomics Policy Banner: Non-Transferable App Service Credits */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-purple-950/30 via-slate-900 to-[#0d121f] border border-purple-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-400 shrink-0">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-bold text-white font-cinzel">
                Soulbound Utility Tokenomics: Non-Transferable App Credit Model
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30">
                P2P Transfers Disabled
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              UTC coins can be used as credit to pay for apps and services, but cannot be transferred between accounts. This prevents financial speculation and ensures rewards represent real software utility.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onNavigateToStaking && (
            <button
              onClick={onNavigateToStaking}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold font-mono transition-all flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Open Staking Vault</span>
            </button>
          )}
          {onNavigateToApps && (
            <button
              onClick={onNavigateToApps}
              className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold font-mono transition-all flex items-center gap-1.5 shadow-lg shadow-purple-900/30"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Open Paid Apps Store</span>
            </button>
          )}
        </div>
      </div>

      {/* Tokenomics Overview Cards */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
              <span>Universal Trust Coin ($UTC) & Leaderboard</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              The cryptographic reward asset minted strictly for verified federated contributions.
            </p>
          </div>
          <span className="text-xs font-mono text-purple-400 bg-purple-500/10 px-2.5 py-1 rounded-full border border-purple-500/20 flex items-center gap-1.5">
            <Lock className="w-3 h-3 text-purple-400" />
            <span>Soulbound App Credit (UTC)</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="p-5 rounded-2xl bg-[#0d121f] border border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono text-slate-400 uppercase tracking-wider">Total Minted</span>
              <Award className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold font-mono text-emerald-400">
              {totalUtcMinted.toLocaleString()} UTC
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Verified Federated Contributions</p>
          </div>

          <div className="p-5 rounded-2xl bg-[#0d121f] border border-purple-500/30 bg-purple-950/10">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono text-purple-300 uppercase tracking-wider">App Credits Spent</span>
              <Store className="w-4 h-4 text-purple-400" />
            </div>
            <div className="text-2xl font-bold font-mono text-purple-300">
              {totalAppCreditsSpent.toLocaleString()} UTC
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Redeemed for Paid Ecosystem Apps</p>
          </div>

          <div className="p-5 rounded-2xl bg-[#0d121f] border border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono text-slate-400 uppercase tracking-wider">Burned for Governance</span>
              <Flame className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-bold font-mono text-amber-400">
              {totalUtcBurned.toLocaleString()} UTC
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Deflationary Protocol Signaling</p>
          </div>

          <div className="p-5 rounded-2xl bg-[#0d121f] border border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono text-slate-400 uppercase tracking-wider">Byzantine Slashed</span>
              <Shield className="w-4 h-4 text-rose-400" />
            </div>
            <div className="text-2xl font-bold font-mono text-rose-400">
              {totalUtcSlashed.toLocaleString()} UTC
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Penalized Poisoned Gradients</p>
          </div>

          <div className="p-5 rounded-2xl bg-[#0d121f] border border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono text-slate-400 uppercase tracking-wider">Available App Credit</span>
              <TrendingUp className="w-4 h-4 text-blue-400" />
            </div>
            <div className="text-2xl font-bold font-mono text-blue-400">
              {Math.max(0, totalUtcMinted - totalUtcBurned - totalAppCreditsSpent).toLocaleString()} UTC
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Unredeemed Compute Credits</p>
          </div>
        </div>
      </div>

      {/* Historical UTC Token Distribution (Recharts Data Visualization) */}
      <UtcDistributionChart
        totalMinted={totalUtcMinted}
        totalBurned={totalUtcBurned}
        totalSlashed={totalUtcSlashed}
      />

      {/* Governance Burning & Reward Policies */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Burn for Governance Widget */}
        <div className="lg:col-span-5 rounded-2xl bg-[#0d121f] border border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-cinzel text-lg font-bold text-white flex items-center gap-2">
              <Flame className="w-5 h-5 text-amber-400" />
              <span>Burn UTC for Governance</span>
            </h3>
            <span className="text-[10px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded">
              burnForGovernance()
            </span>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            Participants burn UTC tokens to signal governance consensus on ethical covenant decisions, differential privacy allocations, and zero-knowledge circuit upgrades.
          </p>

          <form onSubmit={handleBurn} className="space-y-3.5 text-xs">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Select Covenant Proposal</label>
              <select
                value={selectedProposal}
                onChange={(e) => setSelectedProposal(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-amber-400"
              >
                <option value="Proposal #12: Expand Differential Privacy Grants for Edge Nodes">
                  Proposal #12: Expand Differential Privacy Grants for Edge Nodes
                </option>
                <option value="Proposal #13: Integrate Circom ZK Verifier for Vision Foundation Weights">
                  Proposal #13: Integrate Circom ZK Verifier for Vision Foundation Weights
                </option>
                <option value="Proposal #14: Deploy Multi-Cloud Bridges on AWS Nitro and GCP Confidential">
                  Proposal #14: Deploy Multi-Cloud Bridges on AWS Nitro and GCP Confidential
                </option>
                <option value="Proposal #15: Establish Global South Sovereign FL Compute Seed Pool">
                  Proposal #15: Establish Global South Sovereign FL Compute Seed Pool
                </option>
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">UTC Amount to Burn</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="5"
                  max="500"
                  step="5"
                  value={burnAmount}
                  onChange={(e) => setBurnAmount(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-slate-200 font-mono focus:outline-none focus:border-amber-400"
                />
                <span className="font-mono text-slate-400 text-xs">UTC</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isBurning}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-amber-900/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isBurning ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Submitting Burn Transaction...</span>
                </>
              ) : (
                <>
                  <Flame className="w-4 h-4" />
                  <span>Burn {burnAmount} UTC to Vote</span>
                </>
              )}
            </button>

            {burnSuccess && (
              <div className="p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-mono flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Burn confirmed! Governance weight tallied on-chain.</span>
              </div>
            )}
          </form>
        </div>

        {/* Reward Policy Details */}
        <div className="lg:col-span-7 rounded-2xl bg-[#0d121f] border border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-cinzel text-lg font-bold text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-purple-400" />
              <span>Reward Policy & Dynamic Contribution Tracking</span>
            </h3>
            <span className="text-[10px] font-mono bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 px-2 py-0.5 rounded">
              Tracker Module Integrated
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80">
              <div className="text-slate-400 font-medium">Base Reward</div>
              <div className="text-lg font-bold font-mono text-slate-200 mt-0.5">100 UTC</div>
              <p className="text-[11px] text-slate-500 mt-1">Awarded to every verified round contributor</p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80">
              <div className="text-slate-400 font-medium">Model Accuracy Bonus</div>
              <div className="text-lg font-bold font-mono text-emerald-400 mt-0.5">+50 UTC</div>
              <p className="text-[11px] text-slate-500 mt-1">Conferred when model accuracy exceeds 90.00%</p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80">
              <div className="text-slate-400 font-medium">Differential Privacy (DP)</div>
              <div className="text-lg font-bold font-mono text-purple-400 mt-0.5">+25 UTC</div>
              <p className="text-[11px] text-slate-500 mt-1">Rewards training with strict privacy budget ε ≤ 1.5</p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80">
              <div className="text-slate-400 font-medium">Early Node Bonus</div>
              <div className="text-lg font-bold font-mono text-blue-400 mt-0.5">+10 UTC</div>
              <p className="text-[11px] text-slate-500 mt-1">First quartile participants submitting gradients</p>
            </div>
          </div>

          {/* On-Chain Dynamic Weighting Formula */}
          <div className="p-3.5 rounded-xl bg-indigo-950/20 border border-indigo-500/30 text-xs space-y-1.5">
            <div className="font-mono text-indigo-300 font-semibold flex items-center justify-between">
              <span>ParticipantContributionTracker Dynamic Multiplier</span>
              <span className="text-[10px] text-indigo-400">uint256 rewardWeight</span>
            </div>
            <p className="text-[11px] text-slate-300">
              Contract calculates reward weights per update: <span className="text-amber-300 font-mono">35% Accuracy</span> + <span className="text-emerald-300 font-mono">25% Loss Delta</span> + <span className="text-cyan-300 font-mono">20% Volume</span> + <span className="text-purple-300 font-mono">10% DP</span> + <span className="text-blue-300 font-mono">10% Consensus Cosine</span>. Byzantine outliers receive 0 weight and reputation slashing.
            </p>
          </div>
        </div>
      </div>

      {/* Testnet Token Faucet for Insufficient Balance */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-blue-950/40 via-indigo-950/30 to-[#0b101d] border border-blue-500/30 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-500/40 flex items-center justify-center text-blue-400 shrink-0">
              <Droplets className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-cinzel text-lg font-bold text-white">
                  Testnet UTC Token Faucet
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/40">
                  Instant Testnet Liquidity
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Low on tokens for software licenses or transaction simulation? Request a fast drip of testnet UTC to replenish your account balance immediately.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono text-slate-400 bg-slate-900/80 px-3 py-1.5 rounded-xl border border-slate-800">
            <span>Drip Limit:</span>
            <strong className="text-emerald-400 font-bold">50 UTC / Request</strong>
          </div>
        </div>

        <form onSubmit={handleClaimFaucet} className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 text-xs">
          <div className="md:col-span-6 space-y-1">
            <label className="text-slate-300 font-medium">Recipient Account / Wallet</label>
            <select
              value={faucetRecipientWallet}
              onChange={(e) => setFaucetRecipientWallet(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-200 font-mono focus:outline-none focus:border-blue-400"
            >
              {profiles.map((p) => {
                const balance = Math.max(0, Math.floor(p.totalRewardsEarned - (p.appCreditsSpent || 0) - (p.stakedUtc || 0)));
                return (
                  <option key={p.wallet} value={p.wallet}>
                    {p.githubHandle ? `@${p.githubHandle}` : p.wallet.slice(0, 10)} — {p.wallet.slice(0, 6)}...{p.wallet.slice(-4)} (Liquid: {balance} UTC)
                  </option>
                );
              })}
            </select>
          </div>

          <div className="md:col-span-3 space-y-1">
            <label className="text-slate-300 font-medium">Claim Amount</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="5"
                max="50"
                step="5"
                value={faucetAmount}
                onChange={(e) => setFaucetAmount(Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-200 font-mono focus:outline-none focus:border-blue-400"
              />
              <span className="text-slate-400 font-mono">UTC</span>
            </div>
          </div>

          <div className="md:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={isClaimingFaucet}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs transition-all shadow-lg shadow-blue-900/30 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isClaimingFaucet ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Dripping UTC...</span>
                </>
              ) : (
                <>
                  <Droplets className="w-4 h-4" />
                  <span>Request {faucetAmount} UTC Faucet</span>
                </>
              )}
            </button>
          </div>
        </form>

        {faucetSuccessReceipt && (
          <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-200 text-xs font-mono flex items-center justify-between gap-3 animate-fadeIn">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Successfully credited <strong>{faucetSuccessReceipt.amount} UTC</strong> to wallet {faucetSuccessReceipt.wallet.slice(0, 8)}...
              </span>
            </div>
            <span className="text-[11px] text-emerald-400/80 truncate">
              Tx: {faucetSuccessReceipt.txHash.slice(0, 16)}...
            </span>
          </div>
        )}
      </div>

      {/* Participant Profiles Table */}
      <div className="rounded-2xl bg-[#0d121f] border border-slate-800 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-cinzel text-lg font-bold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-400" />
              <span>Participant Reputation & Cumulative Contribution Directory</span>
            </h3>
            <p className="text-xs text-slate-400">
              All-time federated nodes registered in ParticipantContributionTracker and FederatedRewardsV2 contracts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setStreakOnlyFilter(!streakOnlyFilter)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-all flex items-center gap-1.5 ${
                streakOnlyFilter
                  ? 'bg-gradient-to-r from-amber-500/25 to-orange-500/25 text-amber-300 border border-amber-500/50 shadow-md shadow-amber-500/10 font-bold'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-700/80'
              }`}
            >
              <Flame className={`w-3.5 h-3.5 ${streakOnlyFilter ? 'text-orange-400 fill-orange-400' : 'text-slate-400'}`} />
              <span>7-Day Streak Badges ({sevenDayStreakCount})</span>
            </button>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by handle, wallet, badge..."
                className="w-full bg-slate-900 border border-slate-700/80 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-400"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-3">Participant</th>
                <th className="py-2.5 px-3">Node Tier & Badges</th>
                <th className="py-2.5 px-3 text-center">Rounds</th>
                <th className="py-2.5 px-3 text-center">Data Volume</th>
                <th className="py-2.5 px-3 text-center">Stream Rewards & Streak</th>
                <th className="py-2.5 px-3 text-center">Staked & Gov Power</th>
                <th className="py-2.5 px-3 text-right">Liquid Credit</th>
                <th className="py-2.5 px-2 text-center">Dossier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredProfiles.map((p, idx) => {
                const spent = p.appCreditsSpent || 0;
                const staked = p.stakedUtc || 0;
                const govWeight = p.governanceWeight || 0;
                const streamEarned = p.streamingRewardsEarned || 0;
                const available = Math.max(0, Math.floor(p.totalRewardsEarned - spent - staked));
                const streakDays = p.listeningStreakDays || 0;
                const hasStreakBadge = p.hasSevenDayStreakBadge || streakDays >= 7;

                return (
                  <tr 
                    key={idx} 
                    className="hover:bg-slate-900/60 transition-colors group cursor-pointer"
                    onClick={() => setInspectedProfile(p)}
                  >
                    <td className="py-3 px-3">
                      <div className="font-semibold text-white group-hover:text-amber-300 transition-colors flex items-center gap-1.5">
                        <span>@{p.githubHandle}</span>
                        {hasStreakBadge && (
                          <span title="7-Day Active Listening Streak Achieved">
                            <Flame className="w-3.5 h-3.5 text-orange-400 fill-orange-400 inline" />
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {p.wallet.slice(0, 8)}...{p.wallet.slice(-6)}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500/10 text-amber-300 border border-amber-500/20 font-sans">
                          {p.badge}
                        </span>
                        {/* 7-DAY LISTENING STREAK PROFILE BADGE */}
                        {hasStreakBadge && (
                          <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-gradient-to-r from-amber-500/25 via-orange-500/25 to-red-500/25 text-amber-300 border border-amber-500/50 shadow-sm shadow-orange-500/10 animate-pulse">
                            <Flame className="w-3 h-3 text-orange-400 fill-orange-400" />
                            <span>7-Day Streak Badge</span>
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{p.infrastructureTier}</div>
                    </td>
                    <td className="py-3 px-3 text-center text-slate-300">
                      <span className="font-bold text-white">{p.roundsParticipated}</span> rounds
                      <div className="text-[10px] text-slate-500">{p.totalContributions} updates</div>
                    </td>
                    <td className="py-3 px-3 text-center text-indigo-300 font-semibold">
                      {p.totalBytesContributed ? `${(p.totalBytesContributed / (1024 * 1024)).toFixed(0)} MB` : '185 MB'}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-mono font-bold flex items-center justify-center gap-1 w-fit mx-auto">
                        <Music className="w-2.5 h-2.5 text-emerald-400" />
                        <span>+{streamEarned} UTC</span>
                      </span>

                      {/* Visual Streak Tracker Indicator */}
                      <div className="mt-1 flex items-center justify-center gap-1 text-[10px] font-mono">
                        <Flame className={`w-3 h-3 ${hasStreakBadge ? 'text-orange-400 fill-orange-400' : 'text-amber-400'}`} />
                        <span className={hasStreakBadge ? 'text-amber-300 font-bold' : 'text-slate-400'}>
                          {streakDays}d streak
                        </span>
                      </div>

                      {/* 7 Visual Segmented Dots */}
                      <div className="flex items-center justify-center gap-0.5 mt-0.5" title={`${streakDays}/7 days streak progress`}>
                        {[1, 2, 3, 4, 5, 6, 7].map(d => (
                          <span
                            key={d}
                            className={`w-1.5 h-1.5 rounded-full transition-all ${
                              streakDays >= d
                                ? d === 7
                                  ? 'bg-amber-400 ring-1 ring-amber-300'
                                  : 'bg-emerald-400'
                                : 'bg-slate-700'
                            }`}
                          />
                        ))}
                      </div>

                      {p.playlistStreamsCurated ? (
                        <div className="text-[9px] text-slate-500 mt-0.5">{p.playlistStreamsCurated} curated</div>
                      ) : null}
                    </td>
                    <td className="py-3 px-3 text-center tabular-nums">
                      <div className="text-amber-300 font-bold">
                        {staked.toLocaleString()} UTC
                      </div>
                      <div className="text-[10px] text-indigo-300">
                        {govWeight.toLocaleString()} VP
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      <span className="font-bold text-emerald-400 text-sm">
                        {available.toLocaleString()} UTC
                      </span>
                      <div className="text-[10px] text-slate-500 font-sans">({Math.round(p.totalRewardsEarned)} earned · {spent} spent)</div>
                    </td>
                    <td className="py-3 px-2 text-center" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => setInspectedProfile(p)}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[10px] font-sans transition-colors cursor-pointer"
                        title="View Full Profile & Badges"
                      >
                        Profile
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Profile Dossier Modal */}
      <UserProfileModal
        profile={inspectedProfile}
        onClose={() => setInspectedProfile(null)}
        onNavigateToApps={onNavigateToApps}
      />
    </div>
  );
};
