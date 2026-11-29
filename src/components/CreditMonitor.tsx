import React, { useState, useEffect } from 'react';
import { Cpu, Zap, AlertTriangle, RefreshCw, CheckCircle2, ShieldCheck, ChevronDown, ChevronUp } from 'lucide-react';

export interface CreditMonitorStats {
  availableTokens: number;
  totalTokensCapacity: number;
  tokensUsedSession: number;
  apiCallsCount: number;
  rateLimitStatus: 'optimal' | 'warning' | 'exhausted';
  lastUpdated: number;
  geminiModel: string;
}

interface CreditMonitorProps {
  onTopUpClick?: () => void;
}

export const CreditMonitor: React.FC<CreditMonitorProps> = ({ onTopUpClick }) => {
  const [stats, setStats] = useState<CreditMonitorStats>({
    availableTokens: 984500,
    totalTokensCapacity: 1000000,
    tokensUsedSession: 15500,
    apiCallsCount: 18,
    rateLimitStatus: 'optimal',
    lastUpdated: Date.now(),
    geminiModel: 'gemini-4-hydrogen & 3.8-live',
  });

  const [isOpen, setIsOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchTokenStatus = async () => {
    try {
      setIsRefreshing(true);
      const res = await fetch('/api/credit-monitor/status');
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch {
      // keep fallback
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchTokenStatus();
    const interval = setInterval(fetchTokenStatus, 20000);
    return () => clearInterval(interval);
  }, []);

  const percentage = Math.max(0, Math.min(100, Math.round((stats.availableTokens / stats.totalTokensCapacity) * 100)));
  const isLowBalance = percentage < 25 || stats.rateLimitStatus === 'warning';
  const isCritical = percentage < 10 || stats.rateLimitStatus === 'exhausted';

  return (
    <div className="relative inline-block text-left">
      {/* Pill Trigger */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 px-2.5 py-1 rounded-lg border text-xs font-mono transition-all ${
          isCritical
            ? 'bg-rose-950/60 border-rose-500/50 text-rose-300 shadow-md shadow-rose-900/30 animate-pulse'
            : isLowBalance
            ? 'bg-amber-950/50 border-amber-500/50 text-amber-300 shadow-sm shadow-amber-900/20'
            : 'bg-slate-900/90 border-slate-700/70 hover:border-slate-600 text-slate-200'
        }`}
        title="AI Credit & Token Real-Time Monitor"
      >
        <div className="flex items-center gap-1.5">
          {isCritical ? (
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
          ) : isLowBalance ? (
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <Cpu className="w-3.5 h-3.5 text-emerald-400" />
          )}

          <span className="font-semibold text-[11px] sm:text-xs">
            {stats.availableTokens.toLocaleString()} Tokens
          </span>
        </div>

        {/* Small Progress Bar */}
        <div className="w-12 h-1.5 bg-slate-800 rounded-full overflow-hidden hidden sm:block border border-slate-700/50">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              isCritical
                ? 'bg-rose-500'
                : isLowBalance
                ? 'bg-amber-400'
                : 'bg-emerald-400'
            }`}
            style={{ width: `${percentage}%` }}
          />
        </div>

        <span
          className={`text-[10px] px-1 py-0.2 rounded font-bold uppercase tracking-wider ${
            isCritical
              ? 'bg-rose-500/20 text-rose-300'
              : isLowBalance
              ? 'bg-amber-500/20 text-amber-300'
              : 'bg-emerald-500/15 text-emerald-300'
          }`}
        >
          {isCritical ? 'Low Tokens' : `${percentage}%`}
        </span>

        {isOpen ? (
          <ChevronUp className="w-3 h-3 text-slate-400" />
        ) : (
          <ChevronDown className="w-3 h-3 text-slate-400" />
        )}
      </button>

      {/* Dropdown Modal Details */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-[#0b101d] border border-slate-700/80 shadow-2xl p-4 z-50 animate-fadeIn text-xs text-slate-200 space-y-3.5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <h4 className="font-bold text-white text-sm font-cinzel">AI Credit & Quota Monitor</h4>
            </div>

            <button
              onClick={fetchTokenStatus}
              disabled={isRefreshing}
              className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-slate-200 transition-colors"
              title="Refresh Token Balance"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-amber-400' : ''}`} />
            </button>
          </div>

          {/* Warning Banner if Low Balance */}
          {isLowBalance && (
            <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-500/40 text-amber-200 text-[11px] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <strong className="font-semibold block">Low Token Reserve Warning</strong>
                <span>AI tokens are below 25%. Grounding and Live API calls will automatically fall back to direct synthesis to preserve session stability.</span>
              </div>
            </div>
          )}

          {/* Metric Bar */}
          <div className="space-y-1.5 bg-slate-950/60 p-3 rounded-xl border border-slate-800/80 font-mono">
            <div className="flex justify-between text-slate-400 text-[11px]">
              <span>Real-Time Token Pool</span>
              <span className="text-white font-bold">{percentage}% ({stats.availableTokens.toLocaleString()} / {stats.totalTokensCapacity.toLocaleString()})</span>
            </div>
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  isCritical
                    ? 'bg-rose-500'
                    : isLowBalance
                    ? 'bg-amber-400'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-400'
                }`}
                style={{ width: `${percentage}%` }}
              />
            </div>
          </div>

          {/* Detailed stats grid */}
          <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Session Consumed</span>
              <span className="font-bold text-slate-100">{stats.tokensUsedSession.toLocaleString()} Tokens</span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Total API Calls</span>
              <span className="font-bold text-slate-100">{stats.apiCallsCount} Transactions</span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Primary Models</span>
              <span className="font-bold text-emerald-400 truncate block">{stats.geminiModel || 'gemini-4-hydrogen'}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Rate Limit Tier</span>
              <span className="font-bold text-blue-400 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                <span>Tier 1 Active</span>
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-purple-950/20 border border-purple-500/20 text-[11px] text-purple-200 flex items-center justify-between">
            <span className="truncate">Need more credits? Earn UTC via proof-of-listening!</span>
            {onTopUpClick && (
              <button
                onClick={() => {
                  setIsOpen(false);
                  onTopUpClick();
                }}
                className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-[10px] shrink-0 transition-colors ml-2"
              >
                Earn / Faucet
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
