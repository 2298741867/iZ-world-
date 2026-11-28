import React, { useState } from 'react';
import { 
  Store, CreditCard, Shield, Lock, AlertTriangle, CheckCircle2, 
  Terminal, Sparkles, ExternalLink, Cpu, Brain, ShieldAlert, 
  Copy, Check, Bot, ArrowRight, Zap, RefreshCw, Layers, Eye, Code
} from 'lucide-react';
import { PaidApp, AppSubscription, AppCreditRedemption, ParticipantProfile, ContractEvent } from '../types/covenant';

interface AppCreditsTabProps {
  apps: PaidApp[];
  subscriptions: AppSubscription[];
  redemptions: AppCreditRedemption[];
  profiles: ParticipantProfile[];
  onPayForApp: (app: PaidApp, quantity: number, userWallet: string) => void;
  onAddEvent: (event: ContractEvent) => void;
}

export const AppCreditsTab: React.FC<AppCreditsTabProps> = ({
  apps,
  subscriptions,
  redemptions,
  profiles,
  onPayForApp,
  onAddEvent
}) => {
  // Active selected wallet to simulate paying from
  const [selectedWallet, setSelectedWallet] = useState<string>(profiles[0]?.wallet || '');
  const [subTab, setSubTab] = useState<'catalog' | 'my_subscriptions' | 'transfer_simulator' | 'redemption_history'>('catalog');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Checkout modal state
  const [checkoutApp, setCheckoutApp] = useState<PaidApp | null>(null);
  const [checkoutQuantity, setCheckoutQuantity] = useState(1);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentSuccessReceipt, setPaymentSuccessReceipt] = useState<{
    appName: string;
    creditsSpent: number;
    licenseKey: string;
    txHash: string;
  } | null>(null);

  // Transfer simulation state (demonstrates non-transferability)
  const [targetRecipient, setTargetRecipient] = useState('0x4A12f9B84d33990E49c71aE9034F40317eC630f9');
  const [transferAmount, setTransferAmount] = useState(50);
  const [transferSimulationResult, setTransferSimulationResult] = useState<{
    status: 'idle' | 'simulating' | 'reverted';
    message: string;
    revertCode: string;
    gasEstimate: number;
    timestamp: number;
  }>({
    status: 'idle',
    message: '',
    revertCode: '',
    gasEstimate: 0,
    timestamp: 0
  });

  // Live App API Tester state
  const [activeTestAppId, setActiveTestAppId] = useState<string>('covenant-ai-api');
  const [apiPromptInput, setApiPromptInput] = useState('Synthesize the relationship between Pillar 8 (Love) and multi-agent loss alignment.');
  const [apiTestResponse, setApiTestResponse] = useState<string | null>(null);
  const [isCallingApi, setIsCallingApi] = useState(false);

  // Copied helper
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const handleCopy = (text: string, keyId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(keyId);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const currentProfile = profiles.find(p => p.wallet.toLowerCase() === selectedWallet.toLowerCase()) || profiles[0];
  const currentTotalEarned = currentProfile ? currentProfile.totalRewardsEarned : 0;
  const currentCreditsSpent = currentProfile ? (currentProfile.appCreditsSpent || 0) : 0;
  const currentAvailableBalance = Math.max(0, currentTotalEarned - currentCreditsSpent);

  // Filtered catalog
  const filteredApps = apps.filter(app => {
    const matchesCategory = categoryFilter === 'all' || app.category === categoryFilter;
    const matchesSearch = app.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          app.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          app.developer.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // Current participant subscriptions
  const userSubscriptions = subscriptions.filter(s => s.userWallet.toLowerCase() === selectedWallet.toLowerCase());

  // Handle Checkout Confirmation
  const handleConfirmPayment = () => {
    if (!checkoutApp) return;
    const totalCost = checkoutApp.priceUtc * checkoutQuantity;
    if (totalCost > currentAvailableBalance) return;

    setIsProcessingPayment(true);
    setTimeout(() => {
      onPayForApp(checkoutApp, checkoutQuantity, selectedWallet);

      const generatedLicense = `UTC-${checkoutApp.id.slice(0, 4).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`;
      const generatedTx = '0x' + Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join('');

      onAddEvent({
        id: 'evt-' + Date.now(),
        name: 'AppCreditRedeemed',
        blockNumber: 19842145,
        txHash: generatedTx,
        timestamp: Math.floor(Date.now() / 1000),
        details: {
          participant: selectedWallet,
          appGateway: checkoutApp.contractAddress,
          appName: checkoutApp.name,
          creditsSpent: `${totalCost} UTC`,
          licenseKey: generatedLicense
        }
      });

      setPaymentSuccessReceipt({
        appName: checkoutApp.name,
        creditsSpent: totalCost,
        licenseKey: generatedLicense,
        txHash: generatedTx
      });

      setIsProcessingPayment(false);
      setCheckoutApp(null);
    }, 600);
  };

  // Handle Peer Transfer Simulator
  const handleSimulatePeerTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    setTransferSimulationResult({
      status: 'simulating',
      message: 'Calling UTC.transfer(recipient, amount)...',
      revertCode: '',
      gasEstimate: 21000,
      timestamp: Date.now()
    });

    setTimeout(() => {
      setTransferSimulationResult({
        status: 'reverted',
        message: 'Transaction execution reverted by EVM on Polygon Mainnet.',
        revertCode: `NonTransferableToOtherAccounts("${selectedWallet}", "${targetRecipient}")`,
        gasEstimate: 23412,
        timestamp: Date.now()
      });

      onAddEvent({
        id: 'evt-blocked-' + Date.now(),
        name: 'TransferBlockedNonTransferable',
        blockNumber: 19842150,
        txHash: '0x' + Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join(''),
        timestamp: Math.floor(Date.now() / 1000),
        details: {
          sender: selectedWallet,
          attemptedRecipient: targetRecipient,
          attemptedAmount: `${transferAmount} UTC`,
          reason: 'UTC is soulbound app credit; peer-to-peer transfers are prohibited on-chain'
        }
      });
    }, 700);
  };

  // Test live API call using app credit
  const handleTestApiCall = () => {
    setIsCallingApi(true);
    setApiTestResponse(null);

    setTimeout(() => {
      setIsCallingApi(false);
      if (activeTestAppId === 'covenant-ai-api') {
        setApiTestResponse(JSON.stringify({
          status: "success",
          model: "covenant-foundation-v2.4-consensus",
          merkleRoot: "0x8fa3012bc45019842aef31048bca7289f664a10842bbcd91732e49c81b2890a1",
          authenticatedWith: "Valid UTC Soulbound License",
          inferenceResult: {
            concept: "Harmonization of Love (Pillar 8) in Loss Optimization",
            summary: "By parameterizing multi-agent reward vectors with compassion penalties, adversarial poisoning is mitigated organically. Synthetic agents prioritize collective resilience over individual metric divergence.",
            latencyMs: 74,
            tokenUsage: { prompt: 22, completion: 86, total: 108 },
            creditsCharged: "0.025 UTC"
          }
        }, null, 2));
      } else if (activeTestAppId === 'circom-zkp-vault') {
        setApiTestResponse(JSON.stringify({
          status: "success",
          circuit: "Circom_Groth16_BoundedDelta",
          proof: {
            pi_a: ["0x23a1...", "0x89f2..."],
            pi_b: [["0x43d1...", "0x98b1..."], ["0x11c2...", "0x334a..."]],
            pi_c: ["0x98f4...", "0x12a9..."]
          },
          verifiedOnChain: true,
          executionTimeMs: 312,
          proverFeePaid: "0.40 UTC"
        }, null, 2));
      } else {
        setApiTestResponse(JSON.stringify({
          status: "active",
          service: "Byzantine Sentinel Telemetry",
          inspectedGradients: 128,
          detectedAnomalies: 0,
          consensusAlignment: "98.4%",
          licenseStatus: "Authorized Active Subscriber"
        }, null, 2));
      }
    }, 800);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Policy Banner: UTC Coins as App Credits & Non-Transferable Guarantee */}
      <div className="rounded-2xl bg-gradient-to-r from-purple-950/40 via-indigo-950/30 to-[#0b101d] border border-purple-500/30 p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-purple-600/5 rounded-full blur-3xl pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40 flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 text-purple-400" />
                <span>Ecosystem App Credits</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-rose-400" />
                <span>Non-Transferable to Other Accounts</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                100% Software & Compute Utility
              </span>
            </div>

            <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-white tracking-wide">
              UTC App Credit Store & Software Utility Gateway
            </h2>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Universal Trust Coins ($UTC) earned from federated learning contributions function exclusively as 
              <strong className="text-purple-300 font-semibold"> prepaid software credits</strong> for paid applications, 
              AI inference APIs, GPU instances, and ZK provers. 
              <span className="text-amber-300 font-medium ml-1">
                UTC tokens are soulbound and non-transferable to other accounts
              </span>, preventing secondary market financial speculation and guaranteeing that real compute rewards real software utility.
            </p>
          </div>

          {/* Participant Wallet Selector */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 min-w-[280px]">
            <label className="block text-[11px] font-mono text-slate-400 uppercase tracking-wider mb-1.5">
              Current Participant Wallet
            </label>
            <select
              value={selectedWallet}
              onChange={(e) => setSelectedWallet(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 font-mono focus:outline-none focus:border-purple-400"
            >
              {profiles.map(p => (
                <option key={p.wallet} value={p.wallet}>
                  {p.githubHandle} ({p.wallet.slice(0, 6)}...{p.wallet.slice(-4)})
                </option>
              ))}
            </select>

            <div className="mt-3 pt-3 border-t border-slate-800/80 grid grid-cols-2 gap-2 text-center font-mono">
              <div>
                <div className="text-[10px] text-slate-500">Available Credit</div>
                <div className="text-sm font-bold text-emerald-400">{currentAvailableBalance.toLocaleString()} UTC</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Spent on Apps</div>
                <div className="text-sm font-bold text-purple-400">{currentCreditsSpent.toLocaleString()} UTC</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setSubTab('catalog')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
              subTab === 'catalog'
                ? 'bg-purple-500/20 text-purple-200 border border-purple-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            <Store className="w-4 h-4 text-purple-400" />
            <span>Paid Apps Catalog</span>
            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-purple-500/20 text-purple-300">
              {apps.length}
            </span>
          </button>

          <button
            onClick={() => setSubTab('my_subscriptions')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
              subTab === 'my_subscriptions'
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            <CreditCard className="w-4 h-4 text-emerald-400" />
            <span>My Active Subscriptions & API Keys</span>
            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300">
              {userSubscriptions.length}
            </span>
          </button>

          <button
            onClick={() => setSubTab('transfer_simulator')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
              subTab === 'transfer_simulator'
                ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            <Lock className="w-4 h-4 text-rose-400" />
            <span>Transfer Prohibition Simulator</span>
            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-rose-500/20 text-rose-300">
              Revert Test
            </span>
          </button>

          <button
            onClick={() => setSubTab('redemption_history')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
              subTab === 'redemption_history'
                ? 'bg-blue-500/20 text-blue-200 border border-blue-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            <Layers className="w-4 h-4 text-blue-400" />
            <span>On-Chain Redemption Ledger</span>
          </button>
        </div>

        {subTab === 'catalog' && (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <input
              type="text"
              placeholder="Search apps or tools..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-purple-400 w-full sm:w-48"
            />
          </div>
        )}
      </div>

      {/* SUB-TAB 1: PAID APPS CATALOG */}
      {subTab === 'catalog' && (
        <div className="space-y-6">
          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            <button
              onClick={() => setCategoryFilter('all')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                categoryFilter === 'all'
                  ? 'bg-slate-800 text-white border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              All Apps ({apps.length})
            </button>
            <button
              onClick={() => setCategoryFilter('ai_inference')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                categoryFilter === 'ai_inference'
                  ? 'bg-purple-900/40 text-purple-300 border border-purple-500/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              AI Inference APIs
            </button>
            <button
              onClick={() => setCategoryFilter('gpu_compute')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                categoryFilter === 'gpu_compute'
                  ? 'bg-blue-900/40 text-blue-300 border border-blue-500/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              Confidential GPU Cloud
            </button>
            <button
              onClick={() => setCategoryFilter('privacy_zk')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                categoryFilter === 'privacy_zk'
                  ? 'bg-emerald-900/40 text-emerald-300 border border-emerald-500/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              Zero-Knowledge & Privacy
            </button>
            <button
              onClick={() => setCategoryFilter('byzantine_defense')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                categoryFilter === 'byzantine_defense'
                  ? 'bg-rose-900/40 text-rose-300 border border-rose-500/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              Byzantine Defense
            </button>
            <button
              onClick={() => setCategoryFilter('agent_swarms')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                categoryFilter === 'agent_swarms'
                  ? 'bg-amber-900/40 text-amber-300 border border-amber-500/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              Agent Swarms
            </button>
          </div>

          {/* Apps Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredApps.map(app => {
              const isSubscribed = userSubscriptions.some(s => s.appId === app.id);
              const canAfford = currentAvailableBalance >= app.priceUtc;

              return (
                <div
                  key={app.id}
                  className="rounded-2xl bg-[#0d121f] border border-slate-800 hover:border-slate-700 transition-all p-5 flex flex-col justify-between group shadow-lg"
                >
                  <div className="space-y-3.5">
                    {/* Top Row: Icon, Badge & Version */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 group-hover:scale-105 transition-transform">
                        {app.icon === 'Brain' && <Brain className="w-6 h-6" />}
                        {app.icon === 'Cpu' && <Cpu className="w-6 h-6" />}
                        {app.icon === 'Lock' && <Lock className="w-6 h-6" />}
                        {app.icon === 'ShieldAlert' && <ShieldAlert className="w-6 h-6" />}
                        {app.icon === 'Sparkles' && <Sparkles className="w-6 h-6" />}
                        {app.icon === 'Bot' && <Bot className="w-6 h-6" />}
                      </div>

                      <div className="flex flex-col items-end gap-1">
                        {app.badge && (
                          <span className="text-[10px] font-mono font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-full">
                            {app.badge}
                          </span>
                        )}
                        <span className="text-[10px] font-mono text-slate-500">
                          {app.version}
                        </span>
                      </div>
                    </div>

                    {/* App Title & Tagline */}
                    <div>
                      <h3 className="font-cinzel text-base font-bold text-white group-hover:text-purple-300 transition-colors">
                        {app.name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                        {app.tagline}
                      </p>
                    </div>

                    {/* Description */}
                    <p className="text-[11px] text-slate-500 line-clamp-3 leading-relaxed">
                      {app.description}
                    </p>

                    {/* Features checklist */}
                    <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
                      {app.features.slice(0, 3).map((feat, i) => (
                        <div key={i} className="flex items-center gap-1.5 text-[11px] text-slate-300">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                          <span className="truncate">{feat}</span>
                        </div>
                      ))}
                    </div>

                    {/* Developer & Contract */}
                    <div className="text-[10px] font-mono text-slate-500 flex items-center justify-between pt-1">
                      <span>Dev: {app.developer}</span>
                      <span>Contract: {app.contractAddress.slice(0, 6)}...</span>
                    </div>
                  </div>

                  {/* Pricing & Action */}
                  <div className="mt-5 pt-4 border-t border-slate-800/80 space-y-3">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="font-mono text-xl font-bold text-purple-300">
                          {app.priceUtc} UTC
                        </span>
                        <span className="text-[11px] text-slate-400 ml-1">
                          {app.priceUnit}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500">
                        ⭐ {app.rating} ({app.activeUsers} users)
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setCheckoutApp(app);
                          setCheckoutQuantity(1);
                        }}
                        disabled={!canAfford}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                          canAfford
                            ? 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-md shadow-purple-900/30'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>{isSubscribed ? 'Top-Up Credits' : 'Pay with UTC'}</span>
                      </button>

                      {isSubscribed && (
                        <button
                          onClick={() => setSubTab('my_subscriptions')}
                          className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono hover:bg-emerald-500/20 transition-all flex items-center gap-1"
                          title="View Active License"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Active</span>
                        </button>
                      )}
                    </div>

                    {!canAfford && (
                      <p className="text-[10px] font-mono text-amber-400 text-center">
                        Need {app.priceUtc - currentAvailableBalance} more UTC (Contribute to FL rounds to earn)
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: MY ACTIVE SUBSCRIPTIONS & LIVE API SANDBOX */}
      {subTab === 'my_subscriptions' && (
        <div className="space-y-8">
          <div>
            <h3 className="font-cinzel text-lg font-bold text-white flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-400" />
              <span>Active App Licenses for {currentProfile?.githubHandle}</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Licenses generated on-chain when spending non-transferable UTC credits. Use these keys to authenticate against app APIs.
            </p>
          </div>

          {userSubscriptions.length === 0 ? (
            <div className="rounded-2xl bg-slate-900/50 border border-slate-800 p-8 text-center space-y-3">
              <Store className="w-10 h-10 text-slate-600 mx-auto" />
              <div className="text-sm font-semibold text-slate-300">No Active App Subscriptions for this Wallet</div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                You have {currentAvailableBalance.toLocaleString()} UTC credits available. Browse the paid apps catalog to unlock AI APIs, GPU nodes, and privacy services.
              </p>
              <button
                onClick={() => setSubTab('catalog')}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold transition-all"
              >
                Browse Paid Apps Catalog
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {userSubscriptions.map(sub => (
                <div key={sub.id} className="rounded-xl bg-[#0d121f] border border-slate-800 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-white font-cinzel">{sub.appName}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      {sub.status.toUpperCase()}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs font-mono bg-slate-950 p-3 rounded-lg border border-slate-800/80">
                    <div>
                      <div className="text-[10px] text-slate-500">Remaining Credits</div>
                      <div className="text-emerald-400 font-bold">{sub.creditsRemaining.toLocaleString()} units</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500">Used Credits</div>
                      <div className="text-purple-400 font-bold">{sub.totalCreditsUsed.toLocaleString()} units</div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-slate-400">Cryptographic License Key</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={sub.licenseKey}
                        className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-300 font-mono select-all"
                      />
                      <button
                        onClick={() => handleCopy(sub.licenseKey, sub.id)}
                        className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono transition-all flex items-center gap-1"
                        title="Copy Key"
                      >
                        {copiedKey === sub.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Interactive Live API Sandbox */}
          <div className="rounded-2xl bg-[#0d121f] border border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-cinzel text-base font-bold text-white flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-purple-400" />
                  <span>Interactive App Service Gateway Tester</span>
                </h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  Verify how third-party paid apps authenticate and deduct your non-transferable UTC credits in real-time.
                </p>
              </div>
              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                Live Gateway Simulator
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Target Application Service</label>
                  <select
                    value={activeTestAppId}
                    onChange={(e) => setActiveTestAppId(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 font-mono"
                  >
                    <option value="covenant-ai-api">Covenant Neural Inference API (api.covenant.network)</option>
                    <option value="circom-zkp-vault">Circom Zero-Knowledge Prover Vault (zk-prover.covenant.network)</option>
                    <option value="byzantine-sentinel-pro">Byzantine Sentinel Guard Pro (sentinel.covenant.network)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">Request Payload</label>
                  <textarea
                    rows={4}
                    value={apiPromptInput}
                    onChange={(e) => setApiPromptInput(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-slate-200 font-mono focus:outline-none focus:border-purple-400 text-xs"
                  />
                </div>

                <button
                  onClick={handleTestApiCall}
                  disabled={isCallingApi}
                  className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  {isCallingApi ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Authenticating UTC Credit & Calling Gateway...</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-3.5 h-3.5 text-amber-300" />
                      <span>Execute Query with UTC Credit</span>
                    </>
                  )}
                </button>
              </div>

              {/* Response console */}
              <div className="space-y-2">
                <label className="block text-[11px] font-mono text-slate-400 uppercase tracking-wider">
                  Service Gateway Response (JSON)
                </label>
                <div className="h-56 bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-xs overflow-y-auto text-emerald-400">
                  {apiTestResponse ? (
                    <pre className="whitespace-pre-wrap">{apiTestResponse}</pre>
                  ) : (
                    <span className="text-slate-600 italic">
                      Click "Execute Query with UTC Credit" to test authorization via soulbound credits.
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: TRANSFER PROHIBITION SIMULATOR (Demonstrating Non-Transferability) */}
      {subTab === 'transfer_simulator' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-rose-950/20 border border-rose-500/30 p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-cinzel text-lg font-bold text-white flex items-center gap-2">
                    <span>Peer-to-Peer Transfer Prohibition Simulator</span>
                  </h3>
                  <p className="text-xs text-slate-300">
                    Verify EVM rule: UTC tokens cannot be transferred between arbitrary accounts or wallets.
                  </p>
                </div>
              </div>

              <span className="text-[10px] font-mono text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-full border border-rose-500/30">
                Rule: Soulbound Utility Credit
              </span>
            </div>

            <div className="text-xs text-slate-300 space-y-2 leading-relaxed bg-slate-950/60 p-4 rounded-xl border border-rose-500/20">
              <div className="font-bold text-rose-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                <span>Protocol Invariant: UTC.transfer(to, amount) Reversion</span>
              </div>
              <p>
                To safeguard the covenant from secondary market manipulation, token dumps, speculative front-running, and Sybil farming, the UTC smart contract overrides <code className="text-rose-300 bg-rose-950/50 px-1 py-0.5 rounded">transfer()</code> and <code className="text-rose-300 bg-rose-950/50 px-1 py-0.5 rounded">transferFrom()</code>:
              </p>
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 font-mono text-[11px] text-slate-300">
                <span className="text-purple-400">function</span> <span className="text-blue-400">transfer</span>(address to, uint256 amount) <span className="text-purple-400">public override returns</span> (bool) &#123;<br />
                &nbsp;&nbsp;<span className="text-purple-400">if</span> (!authorizedAppGateways[to]) &#123;<br />
                &nbsp;&nbsp;&nbsp;&nbsp;<span className="text-rose-400">revert NonTransferableToOtherAccounts</span>(msg.sender, to);<br />
                &nbsp;&nbsp;&#125;<br />
                &nbsp;&nbsp;... <span className="text-slate-500">// Only approved app contracts may consume credits</span><br />
                &#125;
              </div>
            </div>

            {/* Test Form */}
            <form onSubmit={handleSimulatePeerTransfer} className="space-y-4 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Sender Account (Your Wallet)
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={selectedWallet}
                    className="w-full bg-slate-900/80 border border-slate-700/80 rounded-lg px-3 py-2 text-slate-300 font-mono"
                  />
                  <span className="text-[10px] text-emerald-400 font-mono mt-0.5 block">
                    Available: {currentAvailableBalance} UTC
                  </span>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Recipient Peer Account (Attempted Target)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={targetRecipient}
                      onChange={(e) => setTargetRecipient(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-slate-200 font-mono text-xs focus:outline-none focus:border-rose-400"
                    />
                    <button
                      type="button"
                      onClick={() => setTargetRecipient('0x5555666677778888999900001111222233334444')}
                      className="px-2 py-1 text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-300 rounded font-mono whitespace-nowrap"
                    >
                      Peer Node
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium text-xs mb-1">
                  Amount of UTC to Transfer
                </label>
                <div className="flex items-center gap-2 max-w-xs">
                  <input
                    type="number"
                    min="1"
                    max={Math.max(1, currentAvailableBalance)}
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-slate-200 font-mono text-xs focus:outline-none focus:border-rose-400"
                  />
                  <span className="font-mono text-slate-400 text-xs">UTC</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={transferSimulationResult.status === 'simulating'}
                className="py-2.5 px-6 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-bold text-xs shadow-lg shadow-rose-900/30 transition-all flex items-center justify-center gap-2"
              >
                {transferSimulationResult.status === 'simulating' ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Executing EVM Call...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Attempt Peer Transfer (Call UTC.transfer)</span>
                  </>
                )}
              </button>
            </form>

            {/* Simulation Result Box */}
            {transferSimulationResult.status === 'reverted' && (
              <div className="rounded-xl bg-red-950/40 border border-red-500/50 p-4 space-y-2.5 animate-fadeIn">
                <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Transaction Reverted on Polygon POS: NonTransferableToOtherAccounts</span>
                </div>

                <div className="p-3 rounded-lg bg-slate-950 border border-red-900/50 font-mono text-xs space-y-1">
                  <div className="text-red-400 font-semibold">{transferSimulationResult.revertCode}</div>
                  <div className="text-slate-400 text-[11px] mt-1">
                    Error Description: UTC coins can only be consumed as service credits by authorized application gateways. Peer-to-peer transfers are prohibited by covenant tokenomics.
                  </div>
                  <div className="text-[10px] text-slate-500 pt-1">
                    Gas Used: {transferSimulationResult.gasEstimate} • Gas Refunded: 100% (No state change persisted)
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-emerald-400 pt-1 font-mono">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirmed: Participant credits remain 100% intact ({currentAvailableBalance} UTC)</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 4: REDEMPTION HISTORY LEDGER */}
      {subTab === 'redemption_history' && (
        <div className="space-y-4">
          <div>
            <h3 className="font-cinzel text-lg font-bold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-400" />
              <span>Immutable App Credit Redemption History</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              On-chain records of UTC credits redeemed to pay for authorized ecosystem software.
            </p>
          </div>

          <div className="rounded-2xl bg-[#0d121f] border border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/80 text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    <th className="py-3 px-4">Application</th>
                    <th className="py-3 px-4">Participant</th>
                    <th className="py-3 px-4">Credits Spent</th>
                    <th className="py-3 px-4">License Key</th>
                    <th className="py-3 px-4">Tx Hash</th>
                    <th className="py-3 px-4">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono">
                  {redemptions.map(red => (
                    <tr key={red.id} className="hover:bg-slate-900/40 transition-colors">
                      <td className="py-3 px-4 font-semibold text-slate-200">
                        {red.appName}
                      </td>
                      <td className="py-3 px-4 text-purple-300">
                        {red.userWallet.slice(0, 6)}...{red.userWallet.slice(-4)}
                      </td>
                      <td className="py-3 px-4 font-bold text-emerald-400">
                        {red.creditsSpent} UTC
                      </td>
                      <td className="py-3 px-4 text-slate-400">
                        {red.licenseKey}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        <span title={red.txHash}>{red.txHash.slice(0, 8)}...</span>
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {new Date(red.timestamp * 1000).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CHECKOUT MODAL: PAY FOR APP WITH UTC CREDITS */}
      {checkoutApp && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0e1322] border border-purple-500/40 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl relative animate-scaleUp">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-mono text-purple-400 uppercase tracking-wider">
                  Pay for Application with UTC
                </span>
                <h3 className="font-cinzel text-xl font-bold text-white mt-0.5">
                  {checkoutApp.name}
                </h3>
              </div>
              <button
                onClick={() => setCheckoutApp(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {checkoutApp.description}
            </p>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3 font-mono text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Unit Rate:</span>
                <span className="text-white font-bold">{checkoutApp.priceUtc} UTC {checkoutApp.priceUnit}</span>
              </div>

              <div className="flex items-center justify-between text-slate-300 pt-2 border-t border-slate-800">
                <span>Select Quantity / Duration:</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCheckoutQuantity(Math.max(1, checkoutQuantity - 1))}
                    className="w-7 h-7 bg-slate-800 hover:bg-slate-700 text-white rounded font-bold"
                  >
                    -
                  </button>
                  <span className="font-bold text-amber-300 w-8 text-center">{checkoutQuantity}</span>
                  <button
                    onClick={() => setCheckoutQuantity(checkoutQuantity + 1)}
                    className="w-7 h-7 bg-slate-800 hover:bg-slate-700 text-white rounded font-bold"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex justify-between text-slate-400 pt-2 border-t border-slate-800">
                <span>Participant Wallet:</span>
                <span className="text-purple-300">{selectedWallet.slice(0, 6)}...{selectedWallet.slice(-4)}</span>
              </div>

              <div className="flex justify-between text-slate-400">
                <span>Available Balance:</span>
                <span className="text-emerald-400 font-bold">{currentAvailableBalance.toLocaleString()} UTC</span>
              </div>

              <div className="flex justify-between text-base pt-2 border-t border-slate-800">
                <span className="font-bold text-white">Total UTC Credits:</span>
                <span className="font-bold text-purple-400">
                  {(checkoutApp.priceUtc * checkoutQuantity).toLocaleString()} UTC
                </span>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 bg-purple-950/20 p-2.5 rounded-lg border border-purple-500/20 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
              <span>Credits are redeemed directly on-chain via <code className="text-purple-300">redeemCreditForApp()</code>.</span>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCheckoutApp(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPayment}
                disabled={isProcessingPayment || (checkoutApp.priceUtc * checkoutQuantity > currentAvailableBalance)}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-purple-900/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isProcessingPayment ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Redeeming Credits...</span>
                  </>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4" />
                    <span>Confirm & Unlock License</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAYMENT SUCCESS RECEIPT POPUP */}
      {paymentSuccessReceipt && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0e1322] border border-emerald-500/40 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/30">
              <CheckCircle2 className="w-6 h-6" />
            </div>

            <div>
              <h3 className="font-cinzel text-lg font-bold text-white">
                Application Credits Redeemed!
              </h3>
              <p className="text-xs text-slate-300 mt-1">
                You paid <strong className="text-emerald-400">{paymentSuccessReceipt.creditsSpent} UTC</strong> for{' '}
                <strong className="text-purple-300">{paymentSuccessReceipt.appName}</strong>.
              </p>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 font-mono text-xs text-left space-y-2">
              <div>
                <span className="text-[10px] text-slate-500 uppercase block">License Credential:</span>
                <span className="text-emerald-300 font-bold">{paymentSuccessReceipt.licenseKey}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 uppercase block">Transaction Hash:</span>
                <span className="text-slate-400 text-[10px]">{paymentSuccessReceipt.txHash.slice(0, 24)}...</span>
              </div>
            </div>

            <button
              onClick={() => {
                setPaymentSuccessReceipt(null);
                setSubTab('my_subscriptions');
              }}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all"
            >
              View My Active Subscriptions
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
