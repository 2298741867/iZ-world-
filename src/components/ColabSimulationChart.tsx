import React, { useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  Area,
} from 'recharts';
import { BarChart3, TrendingUp, ShieldAlert, Cpu, Sparkles, Filter } from 'lucide-react';

export interface ColabIterationPoint {
  iteration: string;
  roundName: string;
  mintedUtc: number;
  byzantineSlashedUtc: number;
  netDistributedUtc: number;
  accuracyPct: number;
  honestNodes: number;
  slashedNodes: number;
  lossDeltaBps: number;
}

interface ColabSimulationChartProps {
  currentSimResult?: {
    totalMinted: number;
    totalSlashed: number;
    medianAccuracy: number;
    validNodes: number;
    slashedNodes: number;
  } | null;
  baseReward: number;
  nodeCount: number;
}

export const ColabSimulationChart: React.FC<ColabSimulationChartProps> = ({
  currentSimResult,
  baseReward,
  nodeCount,
}) => {
  const [metricFilter, setMetricFilter] = useState<'all' | 'minted' | 'slashed'>('all');
  const [showAccuracyLine, setShowAccuracyLine] = useState<boolean>(true);

  // If a user has executed a live simulation, compute the dynamic round values
  const activeMinted = currentSimResult ? currentSimResult.totalMinted : Math.round(nodeCount * baseReward * 1.14);
  const activeSlashed = currentSimResult ? currentSimResult.totalSlashed : 0;
  const activeAcc = currentSimResult ? currentSimResult.medianAccuracy : 95.5;
  const activeHonest = currentSimResult ? currentSimResult.validNodes : nodeCount;
  const activeSlashedNodes = currentSimResult ? currentSimResult.slashedNodes : 0;

  // Real-time iteration dataset across Colab simulation rounds
  const iterationData: ColabIterationPoint[] = [
    {
      iteration: 'Iter #1 (R1)',
      roundName: 'Baseline Calibration',
      mintedUtc: 2450,
      byzantineSlashedUtc: 0,
      netDistributedUtc: 2450,
      accuracyPct: 89.2,
      honestNodes: 14,
      slashedNodes: 0,
      lossDeltaBps: 920,
    },
    {
      iteration: 'Iter #2 (R2)',
      roundName: 'ZK-Attested Convergence',
      mintedUtc: 3420,
      byzantineSlashedUtc: 0,
      netDistributedUtc: 3420,
      accuracyPct: 92.4,
      honestNodes: 19,
      slashedNodes: 0,
      lossDeltaBps: 1180,
    },
    {
      iteration: 'Iter #3 (R3)',
      roundName: 'Byzantine Attack Shockwave',
      mintedUtc: 4190,
      byzantineSlashedUtc: 1000,
      netDistributedUtc: 3190,
      accuracyPct: 94.8,
      honestNodes: 22,
      slashedNodes: 1,
      lossDeltaBps: 1390,
    },
    {
      iteration: 'Iter #4 (Live)',
      roundName: 'Colab Active Kernel Run',
      mintedUtc: activeMinted,
      byzantineSlashedUtc: activeSlashed,
      netDistributedUtc: Math.max(0, activeMinted - activeSlashed),
      accuracyPct: Number(activeAcc.toFixed(1)),
      honestNodes: activeHonest,
      slashedNodes: activeSlashedNodes,
      lossDeltaBps: 1480,
    },
    {
      iteration: 'Iter #5 (Proj)',
      roundName: 'Global Multi-Cloud Scale',
      mintedUtc: Math.round(activeMinted * 1.25),
      byzantineSlashedUtc: Math.round(activeSlashed * 0.5),
      netDistributedUtc: Math.round(activeMinted * 1.25 - activeSlashed * 0.5),
      accuracyPct: 96.8,
      honestNodes: Math.round(nodeCount * 1.3),
      slashedNodes: Math.round(activeSlashedNodes * 0.5),
      lossDeltaBps: 1620,
    },
  ];

  // Custom Glassmorphic Tooltip for Recharts
  const CustomRechartsTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const point = iterationData.find((p) => p.iteration === label);
      return (
        <div className="bg-[#090d16]/95 border border-slate-700/80 rounded-xl p-3.5 shadow-2xl text-xs font-mono backdrop-blur-md min-w-[220px] space-y-2">
          <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
            <span className="font-bold text-white font-cinzel text-sm">{label}</span>
            <span className="px-1.5 py-0.5 rounded text-[10px] uppercase font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
              {point?.roundName}
            </span>
          </div>

          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between items-center text-emerald-400">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>Minted UTC:</span>
              </span>
              <strong>{point?.mintedUtc.toLocaleString()} UTC</strong>
            </div>

            <div className="flex justify-between items-center text-rose-400">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-400" />
                <span>Byzantine Slashed:</span>
              </span>
              <strong>-{point?.byzantineSlashedUtc.toLocaleString()} UTC</strong>
            </div>

            <div className="flex justify-between items-center text-cyan-300 border-t border-slate-800 pt-1">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-cyan-400" />
                <span>Net Distributed:</span>
              </span>
              <strong>{point?.netDistributedUtc.toLocaleString()} UTC</strong>
            </div>

            <div className="flex justify-between items-center text-purple-300">
              <span>Model Accuracy:</span>
              <strong>{point?.accuracyPct}%</strong>
            </div>

            <div className="flex justify-between items-center text-slate-400 text-[11px]">
              <span>Honest / Slashed:</span>
              <span>{point?.honestNodes} / {point?.slashedNodes}</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="rounded-2xl bg-[#0b0f19] border border-slate-800 p-5 space-y-4 shadow-xl">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-cinzel text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <span>Real-Time Token Distribution vs. Round Iteration</span>
              {currentSimResult && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 animate-pulse">
                  Live Kernel Updated
                </span>
              )}
            </h4>
            <p className="text-[11px] text-slate-400">
              Recharts plotting of simulated minting yields, Byzantine slashing shocks, and net circulating token growth.
            </p>
          </div>
        </div>

        {/* Metric Filter Toggles */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex rounded-lg bg-slate-900 border border-slate-800 p-1 text-xs font-mono">
            <button
              onClick={() => setMetricFilter('all')}
              className={`px-2.5 py-1 rounded transition-all ${
                metricFilter === 'all'
                  ? 'bg-amber-600 text-white font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All Metrics
            </button>
            <button
              onClick={() => setMetricFilter('minted')}
              className={`px-2.5 py-1 rounded transition-all ${
                metricFilter === 'minted'
                  ? 'bg-emerald-600 text-white font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Minted
            </button>
            <button
              onClick={() => setMetricFilter('slashed')}
              className={`px-2.5 py-1 rounded transition-all ${
                metricFilter === 'slashed'
                  ? 'bg-rose-600 text-white font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Slashed
            </button>
          </div>

          <button
            onClick={() => setShowAccuracyLine(!showAccuracyLine)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono transition-all ${
              showAccuracyLine
                ? 'bg-purple-950/40 text-purple-300 border-purple-500/40'
                : 'bg-slate-900 text-slate-500 border-slate-800'
            }`}
          >
            {showAccuracyLine ? 'Accuracy Curve ON' : 'Accuracy Curve OFF'}
          </button>
        </div>
      </div>

      {/* Main Recharts Chart Area */}
      <div className="h-64 sm:h-72 w-full pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={iterationData}
            margin={{ top: 12, right: 12, left: -10, bottom: 0 }}
          >
            <defs>
              <linearGradient id="colabMintGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity={0.9} />
                <stop offset="100%" stopColor="#059669" stopOpacity={0.35} />
              </linearGradient>
              <linearGradient id="colabSlashGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.9} />
                <stop offset="100%" stopColor="#be123c" stopOpacity={0.35} />
              </linearGradient>
              <linearGradient id="colabNetArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#0891b2" stopOpacity={0.0} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />

            <XAxis
              dataKey="iteration"
              tickLine={false}
              axisLine={{ stroke: '#334155' }}
              tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'monospace' }}
            />

            <YAxis
              yAxisId="tokens"
              tickLine={false}
              axisLine={{ stroke: '#334155' }}
              tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'monospace' }}
              tickFormatter={(v) => `${v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v}`}
            />

            {showAccuracyLine && (
              <YAxis
                yAxisId="accuracy"
                orientation="right"
                domain={[80, 100]}
                tickLine={false}
                axisLine={{ stroke: '#475569' }}
                tick={{ fill: '#c084fc', fontSize: 11, fontFamily: 'monospace' }}
                tickFormatter={(v) => `${v}%`}
              />
            )}

            <Tooltip content={<CustomRechartsTooltip />} />

            <Legend
              wrapperStyle={{ paddingTop: 14, fontSize: 11, fontFamily: 'monospace' }}
              formatter={(value) => {
                if (value === 'mintedUtc') return <span className="text-emerald-400 font-semibold">Minted UTC</span>;
                if (value === 'byzantineSlashedUtc') return <span className="text-rose-400 font-semibold">Byzantine Slashed</span>;
                if (value === 'netDistributedUtc') return <span className="text-cyan-300 font-semibold">Net Circulating</span>;
                if (value === 'accuracyPct') return <span className="text-purple-400 font-semibold">Accuracy %</span>;
                return value;
              }}
            />

            {/* Net Distributed Area */}
            {metricFilter === 'all' && (
              <Area
                yAxisId="tokens"
                type="monotone"
                dataKey="netDistributedUtc"
                stroke="#06b6d4"
                strokeWidth={2}
                fill="url(#colabNetArea)"
                name="netDistributedUtc"
              />
            )}

            {/* Minted Bars */}
            {(metricFilter === 'all' || metricFilter === 'minted') && (
              <Bar
                yAxisId="tokens"
                dataKey="mintedUtc"
                fill="url(#colabMintGrad)"
                radius={[5, 5, 0, 0]}
                maxBarSize={38}
                name="mintedUtc"
              />
            )}

            {/* Slashed Bars */}
            {(metricFilter === 'all' || metricFilter === 'slashed') && (
              <Bar
                yAxisId="tokens"
                dataKey="byzantineSlashedUtc"
                fill="url(#colabSlashGrad)"
                radius={[5, 5, 0, 0]}
                maxBarSize={30}
                name="byzantineSlashedUtc"
              />
            )}

            {/* Accuracy Line */}
            {showAccuracyLine && (
              <Line
                yAxisId="accuracy"
                type="monotone"
                dataKey="accuracyPct"
                stroke="#a855f7"
                strokeWidth={2.5}
                dot={{ stroke: '#a855f7', strokeWidth: 2, fill: '#0b0f19', r: 4 }}
                activeDot={{ stroke: '#c084fc', strokeWidth: 3, fill: '#a855f7', r: 6 }}
                name="accuracyPct"
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Mini metric ticker below chart */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs font-mono">
        <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
          <span className="text-slate-500 text-[10px] block">Live Iteration Yield</span>
          <span className="font-bold text-emerald-400 text-sm">{activeMinted.toLocaleString()} UTC</span>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
          <span className="text-slate-500 text-[10px] block">Current Slash Shock</span>
          <span className="font-bold text-rose-400 text-sm">-{activeSlashed.toLocaleString()} UTC</span>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
          <span className="text-slate-500 text-[10px] block">Effective Accuracy</span>
          <span className="font-bold text-purple-300 text-sm">{activeAcc.toFixed(1)}%</span>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
          <span className="text-slate-500 text-[10px] block">Net Circulating Yield</span>
          <span className="font-bold text-cyan-300 text-sm">{Math.max(0, activeMinted - activeSlashed).toLocaleString()} UTC</span>
        </div>
      </div>
    </div>
  );
};
