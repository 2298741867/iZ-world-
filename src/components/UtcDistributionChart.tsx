import React, { useState, useRef, useEffect } from 'react';
import * as d3 from 'd3';
import { BarChart3, TrendingUp, Flame, Award, Shield, CheckCircle2 } from 'lucide-react';

export interface RoundTokenHistoryPoint {
  round: string;
  roundName: string;
  minted: number;
  burned: number;
  slashed: number;
  netCirculating: number;
  accuracy: number;
  participants: number;
  status: 'Finalized' | 'Active';
}

interface UtcDistributionChartProps {
  totalMinted: number;
  totalBurned: number;
  totalSlashed: number;
}

export const UtcDistributionChart: React.FC<UtcDistributionChartProps> = ({
  totalMinted,
  totalBurned,
  totalSlashed,
}) => {
  const [viewMode, setViewMode] = useState<'perRound' | 'cumulative'>('perRound');
  const [activeMetric, setActiveMetric] = useState<'all' | 'minted' | 'burned'>('all');
  const [hoveredPoint, setHoveredPoint] = useState<RoundTokenHistoryPoint | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(800);
  const height = 320;

  // Compute live round 4 minted & burned
  const round4Minted = Math.max(1480, totalMinted - (2450 + 3420 + 4190));
  const round4Burned = Math.max(45, totalBurned - (25 + 35 + 40));
  const round4Slashed = Math.max(0, totalSlashed - 1000);

  const rawData: RoundTokenHistoryPoint[] = [
    {
      round: 'Round 1',
      roundName: 'Genesis Baseline',
      minted: 2450,
      burned: 25,
      slashed: 0,
      netCirculating: 2425,
      accuracy: 89.2,
      participants: 14,
      status: 'Finalized',
    },
    {
      round: 'Round 2',
      roundName: 'ZK Gradient Attest',
      minted: 3420,
      burned: 35,
      slashed: 0,
      netCirculating: 3385,
      accuracy: 92.4,
      participants: 19,
      status: 'Finalized',
    },
    {
      round: 'Round 3',
      roundName: 'Byzantine Shield',
      minted: 4190,
      burned: 40,
      slashed: 1000,
      netCirculating: 3150,
      accuracy: 94.8,
      participants: 23,
      status: 'Finalized',
    },
    {
      round: 'Round 4',
      roundName: 'Conscious Synthesis',
      minted: round4Minted,
      burned: round4Burned,
      slashed: round4Slashed,
      netCirculating: Math.max(0, round4Minted - round4Burned - round4Slashed),
      accuracy: 95.5,
      participants: 28,
      status: 'Active',
    },
  ];

  // Cumulative projection
  let runningMinted = 0;
  let runningBurned = 0;
  let runningSlashed = 0;

  const cumulativeData: RoundTokenHistoryPoint[] = rawData.map((d) => {
    runningMinted += d.minted;
    runningBurned += d.burned;
    runningSlashed += d.slashed;
    return {
      round: d.round,
      roundName: d.roundName,
      minted: runningMinted,
      burned: runningBurned,
      slashed: runningSlashed,
      netCirculating: runningMinted - runningBurned - runningSlashed,
      accuracy: d.accuracy,
      participants: d.participants,
      status: d.status,
    };
  });

  const chartData = viewMode === 'perRound' ? rawData : cumulativeData;

  // Resize handler
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      if (entries[0]) {
        setWidth(Math.max(320, entries[0].contentRect.width));
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // D3 Rendering
  useEffect(() => {
    if (!svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const margin = { top: 25, right: 25, bottom: 40, left: 55 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Gradient definitions
    const defs = svg.append('defs');

    // Minted gradient (emerald)
    const mintedGrad = defs
      .append('linearGradient')
      .attr('id', 'd3MintedGrad')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    mintedGrad.append('stop').attr('offset', '0%').attr('stop-color', '#10b981').attr('stop-opacity', 0.95);
    mintedGrad.append('stop').attr('offset', '100%').attr('stop-color', '#059669').attr('stop-opacity', 0.4);

    // Burned gradient (amber)
    const burnedGrad = defs
      .append('linearGradient')
      .attr('id', 'd3BurnedGrad')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    burnedGrad.append('stop').attr('offset', '0%').attr('stop-color', '#f59e0b').attr('stop-opacity', 0.95);
    burnedGrad.append('stop').attr('offset', '100%').attr('stop-color', '#d97706').attr('stop-opacity', 0.4);

    // Slashed gradient (rose)
    const slashedGrad = defs
      .append('linearGradient')
      .attr('id', 'd3SlashedGrad')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    slashedGrad.append('stop').attr('offset', '0%').attr('stop-color', '#f43f5e').attr('stop-opacity', 0.9);
    slashedGrad.append('stop').attr('offset', '100%').attr('stop-color', '#be123c').attr('stop-opacity', 0.35);

    // Net circulating area gradient (cyan)
    const netAreaGrad = defs
      .append('linearGradient')
      .attr('id', 'd3NetAreaGrad')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    netAreaGrad.append('stop').attr('offset', '0%').attr('stop-color', '#06b6d4').attr('stop-opacity', 0.25);
    netAreaGrad.append('stop').attr('offset', '100%').attr('stop-color', '#0891b2').attr('stop-opacity', 0.0);

    // Scales
    const xScale = d3
      .scaleBand()
      .domain(chartData.map((d) => d.round))
      .range([0, innerWidth])
      .padding(0.28);

    const maxVal = d3.max(chartData, (d) => Math.max(d.minted, d.netCirculating)) || 5000;
    const yScale = d3
      .scaleLinear()
      .domain([0, maxVal * 1.15])
      .range([innerHeight, 0])
      .nice();

    // Horizontal Grid lines
    g.append('g')
      .attr('class', 'grid')
      .call(
        d3
          .axisLeft(yScale)
          .tickSize(-innerWidth)
          .tickFormat(() => '')
      )
      .selectAll('line')
      .attr('stroke', '#1e293b')
      .attr('stroke-dasharray', '3 3');

    g.select('.grid .domain').remove();

    // X Axis
    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(d3.axisBottom(xScale).tickSize(0))
      .call((axis) => {
        axis.select('.domain').attr('stroke', '#334155');
        axis
          .selectAll('text')
          .attr('fill', '#94a3b8')
          .attr('font-size', '11px')
          .attr('font-family', 'monospace')
          .attr('dy', '14px');
      });

    // Y Axis
    g.append('g')
      .call(
        d3
          .axisLeft(yScale)
          .ticks(5)
          .tickFormat((d) => {
            const num = Number(d);
            return num >= 1000 ? `${(num / 1000).toFixed(1)}k` : `${num}`;
          })
      )
      .call((axis) => {
        axis.select('.domain').attr('stroke', '#334155');
        axis
          .selectAll('text')
          .attr('fill', '#94a3b8')
          .attr('font-size', '11px')
          .attr('font-family', 'monospace');
      });

    // Net circulating area & curve
    if (activeMetric === 'all') {
      const areaGen = d3
        .area<RoundTokenHistoryPoint>()
        .x((d) => (xScale(d.round) || 0) + xScale.bandwidth() / 2)
        .y0(innerHeight)
        .y1((d) => yScale(d.netCirculating))
        .curve(d3.curveMonotoneX);

      g.append('path')
        .datum(chartData)
        .attr('fill', 'url(#d3NetAreaGrad)')
        .attr('d', areaGen);

      const lineGen = d3
        .line<RoundTokenHistoryPoint>()
        .x((d) => (xScale(d.round) || 0) + xScale.bandwidth() / 2)
        .y((d) => yScale(d.netCirculating))
        .curve(d3.curveMonotoneX);

      g.append('path')
        .datum(chartData)
        .attr('fill', 'none')
        .attr('stroke', '#06b6d4')
        .attr('stroke-width', 2.2)
        .attr('stroke-dasharray', 'none')
        .attr('d', lineGen);

      // Points on net line
      g.selectAll('.net-point')
        .data(chartData)
        .enter()
        .append('circle')
        .attr('class', 'net-point')
        .attr('cx', (d) => (xScale(d.round) || 0) + xScale.bandwidth() / 2)
        .attr('cy', (d) => yScale(d.netCirculating))
        .attr('r', 3.5)
        .attr('fill', '#06b6d4')
        .attr('stroke', '#0b101d')
        .attr('stroke-width', 2);
    }

    // Bars per round
    chartData.forEach((d) => {
      const bandX = xScale(d.round) || 0;
      const bandW = xScale.bandwidth();

      // Sub-bar layout depending on activeMetric
      let subBars: { key: string; val: number; fill: string; widthRatio: number; offsetRatio: number }[] = [];

      if (activeMetric === 'all') {
        subBars = [
          { key: 'minted', val: d.minted, fill: 'url(#d3MintedGrad)', widthRatio: 0.42, offsetRatio: 0.05 },
          { key: 'burned', val: d.burned, fill: 'url(#d3BurnedGrad)', widthRatio: 0.24, offsetRatio: 0.49 },
          { key: 'slashed', val: d.slashed, fill: 'url(#d3SlashedGrad)', widthRatio: 0.22, offsetRatio: 0.75 },
        ];
      } else if (activeMetric === 'minted') {
        subBars = [
          { key: 'minted', val: d.minted, fill: 'url(#d3MintedGrad)', widthRatio: 0.8, offsetRatio: 0.1 },
        ];
      } else if (activeMetric === 'burned') {
        subBars = [
          { key: 'burned', val: d.burned, fill: 'url(#d3BurnedGrad)', widthRatio: 0.8, offsetRatio: 0.1 },
        ];
      }

      subBars.forEach((sb) => {
        if (sb.val <= 0 && sb.key !== 'burned') return;
        const bW = bandW * sb.widthRatio;
        const bX = bandX + bandW * sb.offsetRatio;
        const bY = yScale(Math.max(sb.val, 5));
        const bH = Math.max(2, innerHeight - bY);

        g.append('rect')
          .attr('x', bX)
          .attr('y', bY)
          .attr('width', bW)
          .attr('height', bH)
          .attr('rx', 4)
          .attr('ry', 4)
          .attr('fill', sb.fill)
          .attr('opacity', 0.95);
      });

      // Transparent hover overlay across the whole round band
      g.append('rect')
        .attr('x', bandX)
        .attr('y', 0)
        .attr('width', bandW)
        .attr('height', innerHeight)
        .attr('fill', 'transparent')
        .attr('cursor', 'pointer')
        .on('mouseenter', (event) => {
          setHoveredPoint(d);
          const [mx, my] = d3.pointer(event, containerRef.current);
          setTooltipPos({ x: mx, y: my });
        })
        .on('mousemove', (event) => {
          const [mx, my] = d3.pointer(event, containerRef.current);
          setTooltipPos({ x: mx, y: my });
        })
        .on('mouseleave', () => {
          setHoveredPoint(null);
          setTooltipPos(null);
        });
    });
  }, [chartData, width, height, activeMetric]);

  return (
    <div className="rounded-2xl bg-[#0d121f] border border-slate-800 p-6 space-y-5 shadow-xl relative">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-400">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-cinzel text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                <span>Historical UTC Distribution (Minted vs. Burned)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Verifiable token lifecycle across federated rounds, governance burns, and Byzantine slashing.
              </p>
            </div>
          </div>
        </div>

        {/* View Mode & Filter Toggles */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex rounded-xl bg-slate-900 border border-slate-800 p-1 text-xs font-mono">
            <button
              onClick={() => setViewMode('perRound')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                viewMode === 'perRound'
                  ? 'bg-purple-600 text-white font-bold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Per Round
            </button>
            <button
              onClick={() => setViewMode('cumulative')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                viewMode === 'cumulative'
                  ? 'bg-purple-600 text-white font-bold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Cumulative Growth
            </button>
          </div>

          <div className="flex rounded-xl bg-slate-900 border border-slate-800 p-1 text-xs font-mono">
            <button
              onClick={() => setActiveMetric('all')}
              className={`px-2.5 py-1.5 rounded-lg transition-all ${
                activeMetric === 'all'
                  ? 'bg-slate-800 text-white font-bold'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setActiveMetric('minted')}
              className={`px-2.5 py-1.5 rounded-lg transition-all ${
                activeMetric === 'minted'
                  ? 'bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              Minted
            </button>
            <button
              onClick={() => setActiveMetric('burned')}
              className={`px-2.5 py-1.5 rounded-lg transition-all ${
                activeMetric === 'burned'
                  ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              Burned
            </button>
          </div>
        </div>
      </div>

      {/* SVG Canvas Container */}
      <div ref={containerRef} className="w-full relative">
        <svg
          ref={svgRef}
          width={width}
          height={height}
          className="w-full overflow-visible"
        />

        {/* Custom Glassmorphic Tooltip */}
        {hoveredPoint && tooltipPos && (
          <div
            className="absolute z-20 pointer-events-none bg-[#0b101d] border border-slate-700/90 rounded-xl p-3.5 shadow-2xl text-xs font-mono space-y-2 backdrop-blur-md min-w-[210px] transform -translate-x-1/2 -translate-y-full"
            style={{
              left: Math.max(120, Math.min(width - 120, tooltipPos.x)),
              top: Math.max(10, tooltipPos.y - 12),
            }}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
              <span className="font-bold text-white font-cinzel text-sm">{hoveredPoint.round}</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] uppercase font-bold ${
                  hoveredPoint.status === 'Active'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 animate-pulse'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {hoveredPoint.status}
              </span>
            </div>

            <div className="text-[11px] text-slate-400 italic font-sans">{hoveredPoint.roundName}</div>

            <div className="space-y-1 pt-1">
              <div className="flex justify-between items-center text-emerald-400">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span>Minted UTC:</span>
                </span>
                <strong className="font-bold">{hoveredPoint.minted.toLocaleString()} UTC</strong>
              </div>

              <div className="flex justify-between items-center text-amber-400">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  <span>Burned UTC:</span>
                </span>
                <strong className="font-bold">{hoveredPoint.burned.toLocaleString()} UTC</strong>
              </div>

              <div className="flex justify-between items-center text-rose-400">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-400" />
                  <span>Slashed UTC:</span>
                </span>
                <strong className="font-bold">{hoveredPoint.slashed.toLocaleString()} UTC</strong>
              </div>

              <div className="border-t border-slate-800 pt-1 flex justify-between items-center text-cyan-300">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-cyan-400" />
                  <span>Net Circulating:</span>
                </span>
                <strong className="font-bold">{hoveredPoint.netCirculating.toLocaleString()} UTC</strong>
              </div>
            </div>

            <div className="border-t border-slate-800/80 pt-1.5 flex justify-between text-[10px] text-slate-400">
              <span>Accuracy: {hoveredPoint.accuracy}%</span>
              <span>Nodes: {hoveredPoint.participants}</span>
            </div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-5 text-xs font-mono flex-wrap pt-1 text-slate-400">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-emerald-500" />
          <span className="text-emerald-400 font-semibold">Minted UTC</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-amber-500" />
          <span className="text-amber-400 font-semibold">Burned (Governance)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-rose-500" />
          <span className="text-rose-400 font-semibold">Slashed (Byzantine)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-1 bg-cyan-400 rounded-full" />
          <span className="text-cyan-400 font-semibold">Net Circulating Supply</span>
        </div>
      </div>

      {/* Mini Summary Cards Under Chart */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs font-mono">
        <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800/80">
          <div className="text-slate-500 text-[10px] uppercase">R1 Genesis Mint</div>
          <div className="text-sm font-bold text-emerald-400 mt-0.5">2,450 UTC</div>
          <span className="text-[10px] text-slate-500">14 baseline nodes</span>
        </div>

        <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800/80">
          <div className="text-slate-500 text-[10px] uppercase">R2 ZK Proof Mint</div>
          <div className="text-sm font-bold text-emerald-400 mt-0.5">3,420 UTC</div>
          <span className="text-[10px] text-slate-500">+39.5% growth</span>
        </div>

        <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800/80">
          <div className="text-slate-500 text-[10px] uppercase">R3 Byzantine Slash</div>
          <div className="text-sm font-bold text-rose-400 mt-0.5">-1,000 UTC</div>
          <span className="text-[10px] text-slate-500">Adversary penalized</span>
        </div>

        <div className="p-3 rounded-xl bg-slate-950/80 border border-emerald-500/30 bg-emerald-950/10">
          <div className="text-emerald-400 text-[10px] uppercase font-bold flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            <span>R4 Active Pool</span>
          </div>
          <div className="text-sm font-bold text-emerald-300 mt-0.5">{round4Minted.toLocaleString()} UTC</div>
          <span className="text-[10px] text-emerald-400/80">Live streaming rewards</span>
        </div>
      </div>
    </div>
  );
};
