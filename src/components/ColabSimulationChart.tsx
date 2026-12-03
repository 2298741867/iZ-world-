import React, { useMemo, useState } from 'react';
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
import { BarChart3, Crosshair } from 'lucide-react';

export interface ColabIterationPoint {
  iteration: string;
  roundName: string;
  statusTag: 'Verified' | 'Live Run' | 'Live Preview' | 'Projected';
  mintedUtc: number;
  byzantineSlashedUtc: number;
  netDistributedUtc: number;
  rewardPerNodeUtc: number;
  rewardMultiplier: number;
  cumulativeNetUtc: number;
  deltaFromPrevPct: number | null;
  accuracyPct: number;
  honestNodes: number;
  slashedNodes: number;
  lossDeltaBps: number;
}

interface ColabSimulationChartProps {
  currentSimResult?: {
    totalMinted: number;
    exactTotalMinted?: number;
    exactRewardPerNode?: number;
    rewardMultiplier?: number;
    totalSlashed: number;
    medianAccuracy: number;
    validNodes: number;
    slashedNodes: number;
  } | null;
  baseReward: number;
  nodeCount: number;
  baseAccuracyPct?: number;
  dpEpsilon?: number;
  outlierRatePct?: number;
}

const formatPreciseUtc = (value: number, decimals: number = 4): string =>
  value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

interface PreciseTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: ColabIterationPoint }>;
  label?: string;
}

const PreciseUtcTooltip: React.FC<PreciseTooltipProps> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const point = payload[0]?.payload;
  if (!point) {
    return null;
  }

  const statusBadgeClass =
    point.statusTag === 'Live Run'
      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
      : point.statusTag === 'Live Preview'
      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
      : point.statusTag === 'Projected'
      ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
      : 'bg-sky-500/15 text-sky-300 border-sky-500/35';

  return (
    <div
      role="tooltip"
      className="bg-[#070b14]/95 border border-amber-500/35 rounded-xl p-3.5 shadow-2xl shadow-black/70 text-xs font-mono backdrop-blur-md min-w-[272px] space-y-2.5 tabular-nums pointer-events-none"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-2">
        <div>
          <div className="font-bold text-white font-cinzel text-sm leading-tight">
            {label || point.iteration}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">{point.roundName}</div>
        </div>
        <span
          className={`px-1.5 py-0.5 rounded text-[10px] uppercase font-bold border shrink-0 ${statusBadgeClass}`}
        >
          {point.statusTag}
        </span>
      </div>

      {/* Precise UTC Reward Breakdown */}
      <div className="space-y-1.5">
        <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
          Precise UTC Reward Breakdown
        </div>

        <div className="flex justify-between items-center gap-4 text-emerald-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Minted Reward:</span>
          </span>
          <strong className="font-bold">+{formatPreciseUtc(point.mintedUtc, 4)} UTC</strong>
        </div>

        <div className="flex justify-between items-center gap-4 text-amber-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            <span>Per Honest Node:</span>
          </span>
          <strong className="font-bold">{formatPreciseUtc(point.rewardPerNodeUtc, 4)} UTC</strong>
        </div>

        <div className="flex justify-between items-center gap-4 text-rose-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-400" />
            <span>Byzantine Slashed:</span>
          </span>
          <strong className="font-bold">
            {point.byzantineSlashedUtc > 0
              ? `-${formatPreciseUtc(point.byzantineSlashedUtc, 4)} UTC`
              : '0.0000 UTC'}
          </strong>
        </div>

        <div className="flex justify-between items-center gap-4 text-cyan-300 border-t border-slate-800/90 pt-1.5">
          <span className="flex items-center gap-1.5 font-semibold">
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            <span>Net Distributed:</span>
          </span>
          <div className="flex items-center gap-1.5">
            <strong className="font-bold">{formatPreciseUtc(point.netDistributedUtc, 4)} UTC</strong>
            {point.deltaFromPrevPct !== null && (
              <span
                className={`text-[10px] px-1 py-0.2 rounded ${
                  point.deltaFromPrevPct >= 0
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-rose-500/15 text-rose-300'
                }`}
              >
                {point.deltaFromPrevPct >= 0 ? '+' : ''}
                {point.deltaFromPrevPct.toFixed(1)}%
              </span>
            )}
          </div>
        </div>

        <div className="flex justify-between items-center gap-4 text-slate-300 text-[11px] bg-slate-900/80 border border-slate-800/80 rounded-lg px-2 py-1">
          <span className="text-slate-400">Cumulative Pool:</span>
          <strong className="text-white">{formatPreciseUtc(point.cumulativeNetUtc, 2)} UTC</strong>
        </div>
      </div>

      {/* Round Telemetry Footer */}
      <div className="grid grid-cols-3 gap-1.5 pt-1.5 border-t border-slate-800 text-[10px]">
        <div className="bg-slate-950/90 rounded-lg px-2 py-1 border border-slate-800/70">
          <span className="text-slate-500 block">Accuracy</span>
          <strong className="text-purple-300">{point.accuracyPct.toFixed(2)}%</strong>
        </div>
        <div className="bg-slate-950/90 rounded-lg px-2 py-1 border border-slate-800/70">
          <span className="text-slate-500 block">Multiplier</span>
          <strong className="text-amber-300">{point.rewardMultiplier.toFixed(3)}x</strong>
        </div>
        <div className="bg-slate-950/90 rounded-lg px-2 py-1 border border-slate-800/70">
          <span className="text-slate-500 block">Nodes (H/S)</span>
          <strong className="text-slate-200">
            {point.honestNodes} / {point.slashedNodes}
          </strong>
        </div>
      </div>
    </div>
  );
};

export const ColabSimulationChart: React.FC<ColabSimulationChartProps> = ({
  currentSimResult,
  baseReward,
  nodeCount,
  baseAccuracyPct = 95.2,
  dpEpsilon = 1.2,
  outlierRatePct = 5.5,
}) => {
  const [metricFilter, setMetricFilter] = useState<'all' | 'minted' | 'slashed'>('all');
  const [showAccuracyLine, setShowAccuracyLine] = useState<boolean>(true);

  // Compute live dynamic reward formula matching Colab Cell #3
  const previewMultiplier = Number(
    (
      (baseAccuracyPct / 100) * 0.35 +
      0.22 +
      0.18 +
      Math.min(0.2, (1.5 / Math.max(0.1, dpEpsilon)) * 0.1) +
      0.1
    ).toFixed(4)
  );
  const previewSlashedNodes = Math.round((outlierRatePct / 100) * nodeCount);
  const previewHonestNodes = Math.max(1, nodeCount - previewSlashedNodes);
  const previewRewardPerNode = Number((baseReward * previewMultiplier).toFixed(4));
  const previewMinted = Number((previewHonestNodes * previewRewardPerNode).toFixed(4));
  const previewSlashed = previewSlashedNodes * 1000;

  // If a user has executed a live simulation, use the exact kernel result
  const activeMinted = currentSimResult
    ? currentSimResult.exactTotalMinted ?? currentSimResult.totalMinted
    : previewMinted;
  const activeSlashed = currentSimResult ? currentSimResult.totalSlashed : previewSlashed;
  const activeAcc = currentSimResult ? currentSimResult.medianAccuracy : baseAccuracyPct;
  const activeHonest = currentSimResult ? currentSimResult.validNodes : previewHonestNodes;
  const activeSlashedNodes = currentSimResult ? currentSimResult.slashedNodes : previewSlashedNodes;
  const activeMultiplier = currentSimResult?.rewardMultiplier ?? previewMultiplier;
  const activeRewardPerNode =
    currentSimResult?.exactRewardPerNode ??
    Number((activeMinted / Math.max(1, activeHonest)).toFixed(4));

  // Real-time iteration dataset across Colab simulation rounds
  const iterationData: ColabIterationPoint[] = useMemo(() => {
    const rawPoints = [
      {
        iteration: 'Iter #1 (R1)',
        roundName: 'Baseline Calibration',
        statusTag: 'Verified' as const,
        mintedUtc: 2450.0,
        byzantineSlashedUtc: 0.0,
        netDistributedUtc: 2450.0,
        rewardPerNodeUtc: Number((2450 / 14).toFixed(4)),
        rewardMultiplier: 1.042,
        accuracyPct: 89.2,
        honestNodes: 14,
        slashedNodes: 0,
        lossDeltaBps: 920,
      },
      {
        iteration: 'Iter #2 (R2)',
        roundName: 'ZK-Attested Convergence',
        statusTag: 'Verified' as const,
        mintedUtc: 3420.0,
        byzantineSlashedUtc: 0.0,
        netDistributedUtc: 3420.0,
        rewardPerNodeUtc: Number((3420 / 19).toFixed(4)),
        rewardMultiplier: 1.098,
        accuracyPct: 92.4,
        honestNodes: 19,
        slashedNodes: 0,
        lossDeltaBps: 1180,
      },
      {
        iteration: 'Iter #3 (R3)',
        roundName: 'Byzantine Attack Shockwave',
        statusTag: 'Verified' as const,
        mintedUtc: 4190.0,
        byzantineSlashedUtc: 1000.0,
        netDistributedUtc: 3190.0,
        rewardPerNodeUtc: Number((4190 / 22).toFixed(4)),
        rewardMultiplier: 1.132,
        accuracyPct: 94.8,
        honestNodes: 22,
        slashedNodes: 1,
        lossDeltaBps: 1390,
      },
      {
        iteration: 'Iter #4 (Live)',
        roundName: 'Colab Active Kernel Run',
        statusTag: currentSimResult ? ('Live Run' as const) : ('Live Preview' as const),
        mintedUtc: activeMinted,
        byzantineSlashedUtc: activeSlashed,
        netDistributedUtc: Number(Math.max(0, activeMinted - activeSlashed).toFixed(4)),
        rewardPerNodeUtc: activeRewardPerNode,
        rewardMultiplier: activeMultiplier,
        accuracyPct: Number(activeAcc.toFixed(2)),
        honestNodes: activeHonest,
        slashedNodes: activeSlashedNodes,
        lossDeltaBps: 1480,
      },
      {
        iteration: 'Iter #5 (Proj)',
        roundName: 'Global Multi-Cloud Scale',
        statusTag: 'Projected' as const,
        mintedUtc: Number((activeMinted * 1.25).toFixed(4)),
        byzantineSlashedUtc: Number((activeSlashed * 0.5).toFixed(4)),
        netDistributedUtc: Number(Math.max(0, activeMinted * 1.25 - activeSlashed * 0.5).toFixed(4)),
        rewardPerNodeUtc: Number(((activeMinted * 1.25) / Math.max(1, Math.round(nodeCount * 1.3))).toFixed(4)),
        rewardMultiplier: Number((activeMultiplier * 1.045).toFixed(4)),
        accuracyPct: 96.8,
        honestNodes: Math.round(nodeCount * 1.3),
        slashedNodes: Math.round(activeSlashedNodes * 0.5),
        lossDeltaBps: 1620,
      },
    ];

    let runningCumulative = 0;
    return rawPoints.map((pt, idx) => {
      runningCumulative = Number((runningCumulative + pt.netDistributedUtc).toFixed(4));
      const prevNet = idx > 0 ? rawPoints[idx - 1].netDistributedUtc : null;
      const deltaFromPrevPct =
        prevNet !== null && prevNet > 0
          ? Number((((pt.netDistributedUtc - prevNet) / prevNet) * 100).toFixed(2))
          : null;

      return {
        ...pt,
        cumulativeNetUtc: runningCumulative,
        deltaFromPrevPct,
      };
    });
  }, [
    activeAcc,
    activeHonest,
    activeMinted,
    activeMultiplier,
    activeRewardPerNode,
    activeSlashed,
    activeSlashedNodes,
    currentSimResult,
    nodeCount,
  ]);

  return (
    <div className="rounded-2xl bg-[#0b0f19] border border-slate-800 p-5 space-y-4 shadow-xl">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-cinzel text-sm sm:text-base font-bold text-white flex items-center gap-2 flex-wrap">
              <span>Real-Time Token Distribution vs. Round Iteration</span>
              {currentSimResult && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 animate-pulse">
                  Live Kernel Updated
                </span>
              )}
            </h4>
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5 flex-wrap">
              <span>Recharts plotting of simulated minting yields, Byzantine slashing shocks, and net circulating token growth.</span>
              <span className="inline-flex items-center gap-1 text-amber-300/90 font-mono text-[10px]">
                <Crosshair className="w-3 h-3" />
                <span>Hover points for exact UTC rewards</span>
              </span>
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

            <Tooltip
              content={<PreciseUtcTooltip />}
              cursor={{
                fill: 'rgba(245, 158, 11, 0.08)',
                stroke: 'rgba(245, 158, 11, 0.35)',
                strokeWidth: 1,
                strokeDasharray: '4 4',
              }}
              wrapperStyle={{ zIndex: 50, outline: 'none' }}
            />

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
                activeDot={{ r: 5, fill: '#06b6d4', stroke: '#cffafe', strokeWidth: 2 }}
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
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs font-mono tabular-nums">
        <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
          <span className="text-slate-500 text-[10px] block">Live Iteration Yield</span>
          <span className="font-bold text-emerald-400 text-sm">{formatPreciseUtc(activeMinted, 2)} UTC</span>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
          <span className="text-slate-500 text-[10px] block">Current Slash Shock</span>
          <span className="font-bold text-rose-400 text-sm">
            {activeSlashed > 0 ? `-${formatPreciseUtc(activeSlashed, 2)} UTC` : '0.00 UTC'}
          </span>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
          <span className="text-slate-500 text-[10px] block">Effective Accuracy</span>
          <span className="font-bold text-purple-300 text-sm">{activeAcc.toFixed(2)}%</span>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
          <span className="text-slate-500 text-[10px] block">Net Circulating Yield</span>
          <span className="font-bold text-cyan-300 text-sm">
            {formatPreciseUtc(Math.max(0, activeMinted - activeSlashed), 2)} UTC
          </span>
        </div>
      </div>
    </div>
  );
};

