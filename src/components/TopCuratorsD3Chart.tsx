import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { SpotifyPlaylist } from '../types/covenant';

export interface CuratorStats {
  wallet: string;
  name: string;
  avatarGradient: string;
  platforms: ('spotify' | 'youtube_music')[];
  playlistCount: number;
  playlists: SpotifyPlaylist[];
  totalStreams: number;
  totalMinutesListened: number;
  totalDistributedUtc: number;
  curatorEarnedUtc: number;
  listenersEarnedUtc: number;
  avgCuratorSplit: number;
  spotifyUtc: number;
  youtubeUtc: number;
}

interface TopCuratorsD3ChartProps {
  curators: CuratorStats[];
  viewMode: 'stacked_bars' | 'donut' | 'platform_split';
  activeMetric: 'total' | 'curator' | 'listeners' | 'streams';
  selectedCuratorWallet?: string;
  onSelectCurator?: (wallet: string) => void;
}

export const TopCuratorsD3Chart: React.FC<TopCuratorsD3ChartProps> = ({
  curators,
  viewMode,
  activeMetric,
  selectedCuratorWallet,
  onSelectCurator
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 380 });
  const [hoveredCurator, setHoveredCurator] = useState<CuratorStats | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  // Resize listener
  useEffect(() => {
    if (!containerRef.current) return;
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setDimensions({
          width: Math.max(320, rect.width),
          height: viewMode === 'donut' ? 400 : Math.max(340, Math.min(460, curators.length * 58 + 90))
        });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [curators.length, viewMode]);

  // Main D3 Rendering Effect
  useEffect(() => {
    if (!svgRef.current || curators.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove(); // Clear previous render

    const { width, height } = dimensions;

    // Define gradients & filters in defs
    const defs = svg.append('defs');

    // Curator Gold Gradient
    const goldGrad = defs.append('linearGradient')
      .attr('id', 'curator-gold-grad')
      .attr('x1', '0%').attr('y1', '0%')
      .attr('x2', '100%').attr('y2', '0%');
    goldGrad.append('stop').attr('offset', '0%').attr('stop-color', '#f59e0b');
    goldGrad.append('stop').attr('offset', '100%').attr('stop-color', '#fbbf24');

    // Listener Emerald Gradient
    const emeraldGrad = defs.append('linearGradient')
      .attr('id', 'listener-emerald-grad')
      .attr('x1', '0%').attr('y1', '0%')
      .attr('x2', '100%').attr('y2', '0%');
    emeraldGrad.append('stop').attr('offset', '0%').attr('stop-color', '#059669');
    emeraldGrad.append('stop').attr('offset', '100%').attr('stop-color', '#10b981');

    // Spotify Green Gradient
    const spotifyGrad = defs.append('linearGradient')
      .attr('id', 'spotify-grad')
      .attr('x1', '0%').attr('y1', '0%')
      .attr('x2', '100%').attr('y2', '0%');
    spotifyGrad.append('stop').attr('offset', '0%').attr('stop-color', '#1db954');
    spotifyGrad.append('stop').attr('offset', '100%').attr('stop-color', '#1ed760');

    // YouTube Music Red Gradient
    const ytGrad = defs.append('linearGradient')
      .attr('id', 'youtube-grad')
      .attr('x1', '0%').attr('y1', '0%')
      .attr('x2', '100%').attr('y2', '0%');
    ytGrad.append('stop').attr('offset', '0%').attr('stop-color', '#dc2626');
    ytGrad.append('stop').attr('offset', '100%').attr('stop-color', '#ff4e45');

    // Glow filter
    const filter = defs.append('filter')
      .attr('id', 'glow')
      .attr('x', '-20%').attr('y', '-20%').attr('width', '140%').attr('height', '140%');
    filter.append('feGaussianBlur').attr('stdDeviation', '4').attr('result', 'blur');
    filter.append('feComposite').attr('in', 'SourceGraphic').attr('in2', 'blur').attr('operator', 'over');

    // ==========================================
    // 1. VIEW MODE: STACKED BARS (Curator vs Listener UTC)
    // ==========================================
    if (viewMode === 'stacked_bars') {
      const margin = { top: 30, right: 90, bottom: 40, left: 160 };
      const innerWidth = width - margin.left - margin.right;
      const innerHeight = height - margin.top - margin.bottom;

      if (innerWidth <= 0 || innerHeight <= 0) return;

      const g = svg.append('g')
        .attr('transform', `translate(${margin.left}, ${margin.top})`);

      // Sort curators based on metric
      const sorted = [...curators].sort((a, b) => {
        if (activeMetric === 'curator') return b.curatorEarnedUtc - a.curatorEarnedUtc;
        if (activeMetric === 'listeners') return b.listenersEarnedUtc - a.listenersEarnedUtc;
        if (activeMetric === 'streams') return b.totalStreams - a.totalStreams;
        return b.totalDistributedUtc - a.totalDistributedUtc;
      });

      const maxVal = d3.max(sorted, d => {
        if (activeMetric === 'curator') return d.curatorEarnedUtc * 1.15;
        if (activeMetric === 'listeners') return d.listenersEarnedUtc * 1.15;
        if (activeMetric === 'streams') return d.totalStreams * 1.15;
        return d.totalDistributedUtc * 1.15;
      }) || 100;

      const yScale = d3.scaleBand()
        .domain(sorted.map(d => d.wallet))
        .range([0, innerHeight])
        .padding(0.3);

      const xScale = d3.scaleLinear()
        .domain([0, maxVal])
        .nice()
        .range([0, innerWidth]);

      // Horizontal subtle gridlines
      g.append('g')
        .attr('class', 'grid')
        .call(
          d3.axisBottom(xScale)
            .ticks(5)
            .tickSize(innerHeight)
            .tickFormat(() => '')
        )
        .call(grid => grid.select('.domain').remove())
        .call(grid => grid.selectAll('line').attr('stroke', '#1e293b').attr('stroke-dasharray', '2,2'));

      // Render Each Curator Row
      sorted.forEach((c) => {
        const y = yScale(c.wallet) || 0;
        const barHeight = yScale.bandwidth();
        const isSelected = selectedCuratorWallet === c.wallet;

        const rowG = g.append('g')
          .attr('class', 'curator-row')
          .attr('cursor', 'pointer')
          .on('mouseenter', (event) => {
            setHoveredCurator(c);
            const [x, yPos] = d3.pointer(event, containerRef.current);
            setTooltipPos({ x, y: yPos });
          })
          .on('mousemove', (event) => {
            const [x, yPos] = d3.pointer(event, containerRef.current);
            setTooltipPos({ x, y: yPos });
          })
          .on('mouseleave', () => {
            setHoveredCurator(null);
            setTooltipPos(null);
          })
          .on('click', () => {
            onSelectCurator?.(c.wallet);
          });

        // Background hover highlight rect
        rowG.append('rect')
          .attr('x', -margin.left + 8)
          .attr('y', y - 4)
          .attr('width', width - 16)
          .attr('height', barHeight + 8)
          .attr('rx', 6)
          .attr('fill', isSelected ? '#10b98115' : 'transparent')
          .attr('stroke', isSelected ? '#10b98150' : 'transparent')
          .attr('class', 'transition-all duration-200');

        // Curator Label on Y-Axis
        const labelG = rowG.append('g')
          .attr('transform', `translate(-12, ${y + barHeight / 2})`);

        // Platform badge icons/dots
        if (c.platforms.includes('youtube_music')) {
          labelG.append('circle')
            .attr('cx', -138)
            .attr('cy', 0)
            .attr('r', 4.5)
            .attr('fill', '#ef4444')
            .attr('stroke', '#fff')
            .attr('stroke-width', 1);
        }
        if (c.platforms.includes('spotify')) {
          labelG.append('circle')
            .attr('cx', c.platforms.includes('youtube_music') ? -126 : -138)
            .attr('cy', 0)
            .attr('r', 4.5)
            .attr('fill', '#10b981')
            .attr('stroke', '#fff')
            .attr('stroke-width', 1);
        }

        // Curator Name
        const nameText = c.name.length > 15 ? c.name.slice(0, 14) + '…' : c.name;
        labelG.append('text')
          .attr('x', -8)
          .attr('y', -3)
          .attr('text-anchor', 'end')
          .attr('fill', isSelected ? '#34d399' : '#f8fafc')
          .attr('font-size', '12px')
          .attr('font-weight', isSelected ? '700' : '600')
          .attr('font-family', 'sans-serif')
          .text(nameText);

        // Wallet short snippet
        labelG.append('text')
          .attr('x', -8)
          .attr('y', 11)
          .attr('text-anchor', 'end')
          .attr('fill', '#64748b')
          .attr('font-size', '9.5px')
          .attr('font-family', 'monospace')
          .text(`${c.wallet.slice(0, 6)}…${c.wallet.slice(-4)}`);

        // Background Bar Track
        rowG.append('rect')
          .attr('x', 0)
          .attr('y', y)
          .attr('width', innerWidth)
          .attr('height', barHeight)
          .attr('rx', 4)
          .attr('fill', '#0f172a')
          .attr('stroke', '#1e293b')
          .attr('stroke-width', 0.5);

        if (activeMetric === 'total') {
          // STACKED BAR: Curator Earned (Gold) + Listener Earned (Emerald)
          const curatorW = Math.max(0, xScale(c.curatorEarnedUtc));
          const listenerW = Math.max(0, xScale(c.listenersEarnedUtc));

          // Curator portion
          rowG.append('rect')
            .attr('x', 0)
            .attr('y', y)
            .attr('width', 0)
            .attr('height', barHeight)
            .attr('rx', 4)
            .attr('fill', 'url(#curator-gold-grad)')
            .transition()
            .duration(800)
            .ease(d3.easeCubicOut)
            .attr('width', curatorW);

          // Listener portion (stacked next to it)
          rowG.append('rect')
            .attr('x', curatorW)
            .attr('y', y)
            .attr('width', 0)
            .attr('height', barHeight)
            .attr('rx', 4)
            .attr('fill', 'url(#listener-emerald-grad)')
            .transition()
            .duration(800)
            .ease(d3.easeCubicOut)
            .attr('x', curatorW)
            .attr('width', listenerW);

          // Total Value Label
          rowG.append('text')
            .attr('x', curatorW + listenerW + 8)
            .attr('y', y + barHeight / 2 + 4)
            .attr('fill', '#cbd5e1')
            .attr('font-size', '11px')
            .attr('font-family', 'monospace')
            .attr('font-weight', '700')
            .text(`${c.totalDistributedUtc.toLocaleString()} UTC`);
        } else {
          // SINGLE METRIC BAR
          const val = activeMetric === 'curator'
            ? c.curatorEarnedUtc
            : activeMetric === 'listeners'
            ? c.listenersEarnedUtc
            : c.totalStreams;

          const barW = Math.max(0, xScale(val));
          const fill = activeMetric === 'curator'
            ? 'url(#curator-gold-grad)'
            : activeMetric === 'listeners'
            ? 'url(#listener-emerald-grad)'
            : 'url(#spotify-grad)';

          rowG.append('rect')
            .attr('x', 0)
            .attr('y', y)
            .attr('width', 0)
            .attr('height', barHeight)
            .attr('rx', 4)
            .attr('fill', fill)
            .transition()
            .duration(800)
            .ease(d3.easeCubicOut)
            .attr('width', barW);

          rowG.append('text')
            .attr('x', barW + 8)
            .attr('y', y + barHeight / 2 + 4)
            .attr('fill', '#cbd5e1')
            .attr('font-size', '11px')
            .attr('font-family', 'monospace')
            .attr('font-weight', '700')
            .text(activeMetric === 'streams' ? `${val.toLocaleString()} streams` : `${val.toLocaleString()} UTC`);
        }
      });

      // Bottom X-Axis
      const xAxis = d3.axisBottom(xScale)
        .ticks(Math.max(3, Math.floor(innerWidth / 120)))
        .tickFormat(d => (activeMetric === 'streams' ? `${d}` : `${d} UTC`));

      const xAxisG = g.append('g')
        .attr('transform', `translate(0, ${innerHeight})`)
        .call(xAxis);

      xAxisG.select('.domain').attr('stroke', '#334155');
      xAxisG.selectAll('text').attr('fill', '#94a3b8').attr('font-size', '10px').attr('font-family', 'monospace');
      xAxisG.selectAll('line').attr('stroke', '#334155');
    }

    // ==========================================
    // 2. VIEW MODE: DONUT / PROPORTIONAL SHARE
    // ==========================================
    else if (viewMode === 'donut') {
      const radius = Math.min(width, height) / 2 - 40;
      const innerRadius = radius * 0.58;

      const g = svg.append('g')
        .attr('transform', `translate(${width / 2}, ${height / 2})`);

      const sorted = [...curators].sort((a, b) => b.totalDistributedUtc - a.totalDistributedUtc);
      const totalAll = d3.sum(sorted, d => d.totalDistributedUtc) || 1;

      // Color Scale
      const colorPalette = [
        '#f59e0b', // Amber/Gold (Izzie)
        '#ef4444', // YouTube Red
        '#10b981', // Spotify Emerald
        '#8b5cf6', // Violet
        '#06b6d4', // Cyan
        '#ec4899', // Pink
        '#3b82f6'  // Blue
      ];

      const pie = d3.pie<CuratorStats>()
        .value(d => d.totalDistributedUtc)
        .sort(null)
        .padAngle(0.03);

      const arc = d3.arc<d3.PieArcDatum<CuratorStats>>()
        .innerRadius(innerRadius)
        .outerRadius(radius)
        .cornerRadius(6);

      const hoverArc = d3.arc<d3.PieArcDatum<CuratorStats>>()
        .innerRadius(innerRadius - 4)
        .outerRadius(radius + 10)
        .cornerRadius(8);

      const arcs = g.selectAll('.arc')
        .data(pie(sorted))
        .enter()
        .append('g')
        .attr('class', 'arc')
        .attr('cursor', 'pointer');

      arcs.append('path')
        .attr('d', arc)
        .attr('fill', (_, i) => colorPalette[i % colorPalette.length])
        .attr('stroke', '#090d16')
        .attr('stroke-width', 2.5)
        .each(function () {
          // Animation
          const d = this as SVGPathElement;
          d3.select(d)
            .transition()
            .duration(800)
            .attrTween('d', function (datum: any) {
              const i = d3.interpolate({ startAngle: 0, endAngle: 0 }, datum);
              return function (t) {
                return arc(i(t)) || '';
              };
            });
        })
        .on('mouseenter', function (event, d) {
          d3.select(this)
            .transition()
            .duration(200)
            .attr('d', hoverArc as any)
            .attr('filter', 'url(#glow)');

          setHoveredCurator(d.data);
          const [x, yPos] = d3.pointer(event, containerRef.current);
          setTooltipPos({ x, y: yPos });
        })
        .on('mousemove', function (event) {
          const [x, yPos] = d3.pointer(event, containerRef.current);
          setTooltipPos({ x, y: yPos });
        })
        .on('mouseleave', function () {
          d3.select(this)
            .transition()
            .duration(200)
            .attr('d', arc as any)
            .attr('filter', null);

          setHoveredCurator(null);
          setTooltipPos(null);
        })
        .on('click', (_, d) => {
          onSelectCurator?.(d.data.wallet);
        });

      // Center Information Display
      const centerG = g.append('g').attr('text-anchor', 'middle');

      centerG.append('text')
        .attr('y', -16)
        .attr('fill', '#94a3b8')
        .attr('font-size', '11px')
        .attr('font-family', 'sans-serif')
        .text('Total Distributed Pool');

      centerG.append('text')
        .attr('y', 14)
        .attr('fill', '#fbbf24')
        .attr('font-size', '20px')
        .attr('font-weight', '800')
        .attr('font-family', 'monospace')
        .text(`${totalAll.toLocaleString()} UTC`);

      centerG.append('text')
        .attr('y', 34)
        .attr('fill', '#34d399')
        .attr('font-size', '11px')
        .attr('font-family', 'sans-serif')
        .text(`${sorted.length} Top Curators`);
    }

    // ==========================================
    // 3. VIEW MODE: PLATFORM SPLIT (Spotify vs YT Music)
    // ==========================================
    else if (viewMode === 'platform_split') {
      const margin = { top: 30, right: 80, bottom: 40, left: 160 };
      const innerWidth = width - margin.left - margin.right;
      const innerHeight = height - margin.top - margin.bottom;

      if (innerWidth <= 0 || innerHeight <= 0) return;

      const g = svg.append('g')
        .attr('transform', `translate(${margin.left}, ${margin.top})`);

      const sorted = [...curators].sort((a, b) => b.totalDistributedUtc - a.totalDistributedUtc);
      const maxVal = d3.max(sorted, d => Math.max(d.spotifyUtc, d.youtubeUtc) * 1.2) || 100;

      const yScale = d3.scaleBand()
        .domain(sorted.map(d => d.wallet))
        .range([0, innerHeight])
        .padding(0.35);

      const xScale = d3.scaleLinear()
        .domain([0, maxVal])
        .nice()
        .range([0, innerWidth]);

      // Render for each curator 2 parallel bars: Spotify (green) and YouTube Music (red)
      sorted.forEach((c) => {
        const y = yScale(c.wallet) || 0;
        const totalBarHeight = yScale.bandwidth();
        const halfBarHeight = (totalBarHeight - 2) / 2;

        const rowG = g.append('g')
          .attr('class', 'platform-row')
          .attr('cursor', 'pointer')
          .on('mouseenter', (event) => {
            setHoveredCurator(c);
            const [x, yPos] = d3.pointer(event, containerRef.current);
            setTooltipPos({ x, y: yPos });
          })
          .on('mousemove', (event) => {
            const [x, yPos] = d3.pointer(event, containerRef.current);
            setTooltipPos({ x, y: yPos });
          })
          .on('mouseleave', () => {
            setHoveredCurator(null);
            setTooltipPos(null);
          })
          .on('click', () => {
            onSelectCurator?.(c.wallet);
          });

        // Curator Label
        const nameText = c.name.length > 15 ? c.name.slice(0, 14) + '…' : c.name;
        rowG.append('text')
          .attr('x', -12)
          .attr('y', y + totalBarHeight / 2 + 4)
          .attr('text-anchor', 'end')
          .attr('fill', '#f8fafc')
          .attr('font-size', '11.5px')
          .attr('font-weight', '600')
          .attr('font-family', 'sans-serif')
          .text(nameText);

        // Spotify Bar
        const spotW = Math.max(0, xScale(c.spotifyUtc));
        rowG.append('rect')
          .attr('x', 0)
          .attr('y', y)
          .attr('width', 0)
          .attr('height', halfBarHeight)
          .attr('rx', 3)
          .attr('fill', 'url(#spotify-grad)')
          .transition()
          .duration(800)
          .ease(d3.easeCubicOut)
          .attr('width', spotW);

        if (c.spotifyUtc > 0) {
          rowG.append('text')
            .attr('x', spotW + 6)
            .attr('y', y + halfBarHeight / 2 + 3)
            .attr('fill', '#10b981')
            .attr('font-size', '9.5px')
            .attr('font-family', 'monospace')
            .attr('font-weight', '600')
            .text(`${c.spotifyUtc} UTC`);
        }

        // YouTube Music Bar
        const ytW = Math.max(0, xScale(c.youtubeUtc));
        rowG.append('rect')
          .attr('x', 0)
          .attr('y', y + halfBarHeight + 2)
          .attr('width', 0)
          .attr('height', halfBarHeight)
          .attr('rx', 3)
          .attr('fill', 'url(#youtube-grad)')
          .transition()
          .duration(800)
          .ease(d3.easeCubicOut)
          .attr('width', ytW);

        if (c.youtubeUtc > 0) {
          rowG.append('text')
            .attr('x', ytW + 6)
            .attr('y', y + halfBarHeight + 2 + halfBarHeight / 2 + 3)
            .attr('fill', '#ef4444')
            .attr('font-size', '9.5px')
            .attr('font-family', 'monospace')
            .attr('font-weight', '600')
            .text(`${c.youtubeUtc} UTC`);
        }
      });

      // Bottom X-Axis
      const xAxis = d3.axisBottom(xScale)
        .ticks(Math.max(3, Math.floor(innerWidth / 120)))
        .tickFormat(d => `${d} UTC`);

      const xAxisG = g.append('g')
        .attr('transform', `translate(0, ${innerHeight})`)
        .call(xAxis);

      xAxisG.select('.domain').attr('stroke', '#334155');
      xAxisG.selectAll('text').attr('fill', '#94a3b8').attr('font-size', '10px').attr('font-family', 'monospace');
    }
  }, [curators, viewMode, activeMetric, selectedCuratorWallet, dimensions, onSelectCurator]);

  return (
    <div ref={containerRef} className="relative w-full rounded-2xl bg-[#070b13] border border-slate-800/80 p-4 sm:p-5 shadow-2xl overflow-hidden">
      {/* Legend and Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-800/60 text-xs">
        <div className="flex items-center gap-4">
          {viewMode === 'stacked_bars' && (
            <>
              <div className="flex items-center gap-1.5 font-mono">
                <span className="w-3 h-3 rounded bg-gradient-to-r from-amber-500 to-amber-400 inline-block shadow-sm" />
                <span className="text-amber-300 font-semibold">Curator Share</span>
              </div>
              <div className="flex items-center gap-1.5 font-mono">
                <span className="w-3 h-3 rounded bg-gradient-to-r from-emerald-600 to-emerald-400 inline-block shadow-sm" />
                <span className="text-emerald-300 font-semibold">Listener Community Pool</span>
              </div>
            </>
          )}

          {viewMode === 'platform_split' && (
            <>
              <div className="flex items-center gap-1.5 font-mono">
                <span className="w-3 h-3 rounded bg-emerald-500 inline-block shadow-sm" />
                <span className="text-emerald-300 font-semibold">Spotify Rewards</span>
              </div>
              <div className="flex items-center gap-1.5 font-mono">
                <span className="w-3 h-3 rounded bg-red-500 inline-block shadow-sm" />
                <span className="text-red-400 font-semibold">YouTube Music Rewards</span>
              </div>
            </>
          )}

          {viewMode === 'donut' && (
            <div className="flex items-center gap-2 text-slate-400">
              <span className="text-[11px] font-mono">Interactive D3 Arc Distribution: Hover slices to inspect curator share</span>
            </div>
          )}
        </div>

        <div className="text-[11px] font-mono text-slate-400 flex items-center gap-2">
          <span>Platform Key:</span>
          <span className="inline-flex items-center gap-1 text-emerald-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400" /> Spotify
          </span>
          <span className="inline-flex items-center gap-1 text-red-400">
            <span className="w-2 h-2 rounded-full bg-red-400" /> YouTube Music
          </span>
        </div>
      </div>

      {/* SVG Canvas */}
      <svg
        ref={svgRef}
        width={dimensions.width}
        height={dimensions.height}
        className="overflow-visible select-none"
      />

      {/* Floating Interactive Tooltip */}
      {hoveredCurator && tooltipPos && (
        <div
          className="pointer-events-none absolute z-50 rounded-xl bg-slate-950/95 border border-emerald-500/40 p-3.5 shadow-2xl backdrop-blur-md text-xs font-sans max-w-xs transition-opacity duration-150 animate-fadeIn"
          style={{
            left: `${Math.min(dimensions.width - 240, Math.max(10, tooltipPos.x + 15))}px`,
            top: `${Math.min(dimensions.height - 180, Math.max(10, tooltipPos.y - 10))}px`
          }}
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div className="font-bold text-white text-sm truncate">{hoveredCurator.name}</div>
            <div className="flex items-center gap-1">
              {hoveredCurator.platforms.includes('spotify') && (
                <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono">
                  Spotify
                </span>
              )}
              {hoveredCurator.platforms.includes('youtube_music') && (
                <span className="px-1.5 py-0.5 rounded text-[9px] bg-red-500/20 text-red-300 border border-red-500/40 font-mono">
                  YT Music
                </span>
              )}
            </div>
          </div>

          <div className="mt-2 space-y-1.5 font-mono text-[11px]">
            <div className="flex justify-between">
              <span className="text-slate-400">Wallet:</span>
              <span className="text-slate-300">{hoveredCurator.wallet.slice(0, 6)}...{hoveredCurator.wallet.slice(-4)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-amber-400">Curator Earned:</span>
              <span className="text-amber-300 font-bold">+{hoveredCurator.curatorEarnedUtc.toLocaleString()} UTC</span>
            </div>
            <div className="flex justify-between">
              <span className="text-emerald-400">Listener Pool:</span>
              <span className="text-emerald-300 font-bold">+{hoveredCurator.listenersEarnedUtc.toLocaleString()} UTC</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Total Distributed:</span>
              <span className="text-purple-300 font-bold">{hoveredCurator.totalDistributedUtc.toLocaleString()} UTC</span>
            </div>
            <div className="flex justify-between pt-1 border-t border-slate-800/60">
              <span className="text-slate-400">Streams / Minutes:</span>
              <span className="text-slate-200">{hoveredCurator.totalStreams} / {hoveredCurator.totalMinutesListened}m</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Average Split:</span>
              <span className="text-cyan-300">{hoveredCurator.avgCuratorSplit}% Curator / {100 - hoveredCurator.avgCuratorSplit}% Listener</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
