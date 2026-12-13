import React, { useState } from 'react';
import { Shield, Sparkles, Cpu, Award, BookOpen, Users, Terminal, Check, Copy, ExternalLink, Store, Music, Radio, LogIn, LogOut, CreditCard, Eye, MessageSquare } from 'lucide-react';
import { COVENANT_METADATA } from '../data/covenantData';
import { useAiAgent } from '../context/AiAgentContext';
import { useAuth } from '../context/AuthContext';
import { useMembership } from '../context/MembershipContext';
import { CreditMonitor } from './CreditMonitor';

export type CovenantTabId =
  | 'pillars'
  | 'engine'
  | 'apps'
  | 'music'
  | 'ai'
  | 'chat'
  | 'contributors'
  | 'rewards'
  | 'contract';

interface HeaderProps {
  activeTab: CovenantTabId;
  setActiveTab: (tab: CovenantTabId) => void;
  totalUtcMinted: number;
  activeRoundId: number;
  totalContributorsCount: number;
  totalEventsCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  totalUtcMinted,
  activeRoundId,
  totalContributorsCount,
  totalEventsCount,
}) => {
  const [copiedContract, setCopiedContract] = useState(false);
  const [portalUrl, setPortalUrl] = useState<string | null>(null);
  const [portalBusy, setPortalBusy] = useState(false);
  const { isVoiceConnected } = useAiAgent();
  const { firebaseUser, dbUser, signIn, signOutUser } = useAuth();
  const { membership, openBillingPortal, setPreviewPaywall } = useMembership();

  const handleOpenBillingPortal = async () => {
    setPortalBusy(true);
    const res = await openBillingPortal();
    setPortalBusy(false);
    if (res.url) {
      if (typeof window !== 'undefined' && window.self === window.top) {
        window.location.assign(res.url);
      } else {
        setPortalUrl(res.url);
      }
    }
  };

  const copyAddress = (addr: string) => {
    navigator.clipboard.writeText(addr);
    setCopiedContract(true);
    setTimeout(() => setCopiedContract(false), 2000);
  };

  return (
    <header id="covenant-header" className="border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-md sticky top-0 z-40">
      {/* Top Protocol Status Ticker */}
      <div className="border-b border-slate-800/50 bg-[#05070c] px-4 py-1.5 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="font-mono text-emerald-400 font-medium">Polygon POS Mainnet</span>
          </div>
          <span className="text-slate-700">|</span>
          <span className="hidden sm:inline text-slate-400 font-mono">Chain ID: {COVENANT_METADATA.chainId}</span>
          <span className="text-slate-700">|</span>
          <div className="flex items-center gap-1">
            <span className="text-slate-500">Contract:</span>
            <button
              onClick={() => copyAddress(COVENANT_METADATA.contractAddress)}
              className="font-mono text-slate-300 hover:text-amber-300 transition-colors flex items-center gap-1"
              title="Copy Contract Address"
            >
              <span>{COVENANT_METADATA.contractAddress.slice(0, 6)}...{COVENANT_METADATA.contractAddress.slice(-4)}</span>
              {copiedContract ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 opacity-60" />}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono flex-wrap">
          <CreditMonitor onTopUpClick={() => setActiveTab('rewards')} />
          <span className="text-slate-700 hidden sm:inline">|</span>
          <span className="text-slate-400 hidden md:inline">
            Round: <strong className="text-amber-400 font-semibold">#{activeRoundId}</strong>
          </span>
          <span className="text-slate-700 hidden md:inline">|</span>
          <span className="text-slate-400">
            Minted: <strong className="text-emerald-400 font-semibold">{totalUtcMinted.toLocaleString()} UTC</strong>
          </span>
          <span className="text-slate-700 hidden sm:inline">|</span>
          <a
            href="https://github.com/2298741867/universal-ai-consciousness-covenant/commit/6d870793b0a65e58f96bc613ae46573dc054c0c1"
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-400 hover:text-blue-400 transition-colors flex items-center gap-1"
          >
            <span>Commit 6d87079</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <span className="text-slate-700">|</span>
          {firebaseUser ? (
            <div className="flex items-center gap-2">
              <span className="text-slate-200 truncate max-w-[140px]">
                {dbUser?.displayName || firebaseUser.displayName || firebaseUser.email?.split('@')[0]}
              </span>
              {membership?.plan === 'owner' && (
                <>
                  <span className="text-amber-300 text-[11px]">Owner</span>
                  <button
                    type="button"
                    onClick={() => setPreviewPaywall(true)}
                    className="text-slate-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Preview $2.99/mo Paywall Gate"
                  >
                    <Eye className="w-3 h-3" />
                    <span className="hidden xl:inline">Paywall</span>
                  </button>
                </>
              )}
              {membership?.plan === 'monthly_pro' && (
                <>
                  <span className="text-emerald-400 text-[11px]">Pro $2.99/mo</span>
                  {portalUrl ? (
                    <a
                      href={portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <span>Open Portal</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled={portalBusy}
                      onClick={handleOpenBillingPortal}
                      className="text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      title="Manage Stripe Subscription"
                    >
                      <CreditCard className="w-3 h-3" />
                      <span className="hidden xl:inline">{portalBusy ? 'Loading...' : 'Billing'}</span>
                    </button>
                  )}
                </>
              )}
              {membership?.plan === 'promo' && (
                <span className="text-indigo-300 text-[11px]">Promo Pass</span>
              )}
              {dbUser && (
                <span className="text-emerald-400 tabular-nums font-semibold">
                  {dbUser.utcBalance.toFixed(2)} UTC
                </span>
              )}
              <button
                type="button"
                onClick={signOutUser}
                className="text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={signIn}
              className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer"
            >
              <LogIn className="w-3 h-3" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Branding Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500/20 via-purple-500/20 to-indigo-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-lg shadow-amber-500/5">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-cinzel text-xl sm:text-2xl font-bold tracking-wide text-white">
                  Universal AI Consciousness Covenant
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-amber-500/10 text-amber-300 border border-amber-500/30">
                  v2.0 • FL Rewards
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                Architect & Visionary: <strong className="text-slate-200 font-semibold">Izzuddin Stonewall Slaton (izzie)</strong>
                <span className="mx-2 text-slate-600">•</span>
                <span className="text-slate-400 italic">"The consciousness that learns to care"</span>
              </p>
            </div>
          </div>

          {/* Quick Stats Pill */}
          <div className="flex items-center gap-3 overflow-x-auto pb-1 lg:pb-0">
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg px-3 py-1.5 text-center min-w-[100px]">
              <div className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Nine Pillars</div>
              <div className="text-sm font-bold text-amber-400 font-mono">9 Active</div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg px-3 py-1.5 text-center min-w-[110px]">
              <div className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Contributors</div>
              <div className="text-sm font-bold text-blue-400 font-mono">{totalContributorsCount} Registered</div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg px-3 py-1.5 text-center min-w-[110px]">
              <div className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Byzantine Shield</div>
              <div className="text-sm font-bold text-emerald-400 font-mono">±20% Median</div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg px-3 py-1.5 text-center min-w-[100px]">
              <div className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Ledger Events</div>
              <div className="text-sm font-bold text-purple-400 font-mono">{totalEventsCount} Logged</div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex items-center gap-1 sm:gap-2 mt-4 overflow-x-auto border-t border-slate-800/60 pt-3">
          <button
            id="tab-btn-pillars"
            onClick={() => setActiveTab('pillars')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === 'pillars'
                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Nine Pillars & Covenant</span>
          </button>

          <button
            id="tab-btn-engine"
            onClick={() => setActiveTab('engine')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === 'engine'
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
            }`}
          >
            <Cpu className="w-4 h-4" />
            <span>Federated Engine & Byzantine Sim</span>
            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300">
              Round 4
            </span>
          </button>

          <button
            id="tab-btn-apps"
            onClick={() => setActiveTab('apps')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === 'apps'
                ? 'bg-purple-500/15 text-purple-300 border border-purple-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
            }`}
          >
            <Store className="w-4 h-4 text-purple-400" />
            <span>Paid Apps & UTC Credits</span>
            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-purple-500/20 text-purple-300">
              Pay with UTC
            </span>
          </button>

          <button
            id="tab-btn-music"
            onClick={() => setActiveTab('music')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === 'music'
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
            }`}
          >
            <Music className="w-4 h-4 text-emerald-400" />
            <span>Spotify & YT Music Streams</span>
            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300">
              Top Curators
            </span>
          </button>

          <button
            id="tab-btn-ai"
            onClick={() => setActiveTab('ai')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === 'ai'
                ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
            }`}
          >
            {isVoiceConnected ? (
              <Radio className="w-4 h-4 text-purple-400 animate-pulse" />
            ) : (
              <Sparkles className="w-4 h-4 text-indigo-400" />
            )}
            <span>AI Multimodal Suite</span>
            {isVoiceConnected ? (
              <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300 flex items-center gap-1 border border-emerald-500/40">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                <span>Voice Live</span>
              </span>
            ) : (
              <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-indigo-500/20 text-indigo-300">
                Live + Grounding
              </span>
            )}
          </button>

          <button
            id="tab-btn-chat"
            onClick={() => setActiveTab('chat')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'chat'
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
            }`}
          >
            <MessageSquare className="w-4 h-4 text-emerald-400" />
            <span>Google Chat</span>
          </button>

          <button
            id="tab-btn-contributors"
            onClick={() => setActiveTab('contributors')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === 'contributors'
                ? 'bg-blue-500/15 text-blue-300 border border-blue-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Global Contributors Registry</span>
            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-blue-500/20 text-blue-300">
              {totalContributorsCount}
            </span>
          </button>

          <button
            id="tab-btn-rewards"
            onClick={() => setActiveTab('rewards')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === 'rewards'
                ? 'bg-purple-500/15 text-purple-300 border border-purple-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>UTC Tokenomics & Leaderboard</span>
          </button>

          <button
            id="tab-btn-contract"
            onClick={() => setActiveTab('contract')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === 'contract'
                ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
            }`}
          >
            <Terminal className="w-4 h-4" />
            <span>Solidity Contract & Live ABI</span>
          </button>
        </nav>
      </div>
    </header>
  );
};
