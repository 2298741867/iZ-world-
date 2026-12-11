import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Headphones, Play, Pause, Music, Award, Sparkles, ExternalLink, 
  Clock, ShieldCheck, Share2, Plus, Zap, CheckCircle2, Copy, 
  Sliders, Radio, Heart, TrendingUp, DollarSign, ArrowRight,
  Info, AlertCircle, RefreshCw, Volume2, VolumeX, ListMusic,
  BarChart3, PieChart, Layers, Trophy, Crown, Flame, Disc3,
  Star, UserCheck, Search, Filter
} from 'lucide-react';
import { SpotifyPlaylist, StreamSessionEvent, ParticipantProfile, ContractEvent, MusicPlatform } from '../types/covenant';
import { TopCuratorsD3Chart, CuratorStats } from './TopCuratorsD3Chart';
import { UserProfileModal } from './UserProfileModal';
import { NearbyChannelHub } from './NearbyChannelHub';
import { SmartChannelSearch } from './SmartChannelSearch';

interface SpotifyStreamRewardsTabProps {
  playlists: SpotifyPlaylist[];
  streamSessions: StreamSessionEvent[];
  profiles: ParticipantProfile[];
  onAddPlaylist: (playlist: SpotifyPlaylist) => void;
  onRecordStreamSession: (session: StreamSessionEvent) => void;
  onAddEvent: (event: ContractEvent) => void;
  onNavigateToApps?: () => void;
}

export const SpotifyStreamRewardsTab: React.FC<SpotifyStreamRewardsTabProps> = ({
  playlists,
  streamSessions,
  profiles,
  onAddPlaylist,
  onRecordStreamSession,
  onAddEvent,
  onNavigateToApps
}) => {
  // Active playing playlist (kept live-synced by ID as playlists update)
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>(playlists[0]?.id || '');
  const [selectedLiveChannelId, setSelectedLiveChannelId] = useState<number | null>(null);
  const selectedPlaylist = playlists.find(p => p.id === selectedPlaylistId) || playlists[0] || null;
  const setSelectedPlaylist = (playlist: SpotifyPlaylist | null) => {
    setSelectedPlaylistId(playlist?.id || '');
  };
  
  // Active listener wallet
  const [listenerWallet, setListenerWallet] = useState<string>(
    profiles[1]?.wallet || '0x442710673624fB99e31d99901452140A8E5E7aD1'
  );

  // User Profile Dossier Modal (kept live-synced by wallet)
  const [inspectedProfileWallet, setInspectedProfileWallet] = useState<string | null>(null);
  const inspectedProfile = inspectedProfileWallet
    ? profiles.find(p => p.wallet.toLowerCase() === inspectedProfileWallet.toLowerCase()) || null
    : null;
  const setInspectedProfile = (profile: ParticipantProfile | null) => {
    setInspectedProfileWallet(profile?.wallet || null);
  };

  // Stream Sessions Log Streak Filter & Search
  const [streakLogFilter, setStreakLogFilter] = useState<'all' | 'seven_day' | 'active'>('all');
  const [logSearchQuery, setLogSearchQuery] = useState<string>('');

  // 7-Day streak achievement unlock celebration modal / banner
  const [streakCelebration, setStreakCelebration] = useState<{
    handle: string;
    wallet: string;
    streakDays: number;
  } | null>(null);

  // Proof-of-listening session timer state
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [sessionTotalMinted, setSessionTotalMinted] = useState<number>(0);
  const [sessionCuratorEarned, setSessionCuratorEarned] = useState<number>(0);
  const [sessionListenerEarned, setSessionListenerEarned] = useState<number>(0);
  const [claimStatus, setClaimStatus] = useState<'idle' | 'claiming' | 'claimed'>('idle');
  const [lastTxHash, setLastTxHash] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Optional background generative Web Audio synth
  const [ambientAudioActive, setAmbientAudioActive] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscNodesRef = useRef<any[]>([]);

  // Register new playlist modal
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [newPlatform, setNewPlatform] = useState<MusicPlatform>('spotify');
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newGenre, setNewGenre] = useState('Lo-Fi & Study Beats');
  const [newDescription, setNewDescription] = useState('');
  const [newCuratorWallet, setNewCuratorWallet] = useState(profiles[0]?.wallet || '0x8B32E87aB372B53833446001099238e833f44383');
  const [newCuratorName, setNewCuratorName] = useState('izzie27');
  const [newCuratorSplit, setNewCuratorSplit] = useState<number>(70); // 70% curator / 30% listener

  // Catalog Filters
  const [selectedGenre, setSelectedGenre] = useState<string>('all');
  const [selectedPlatformFilter, setSelectedPlatformFilter] = useState<'all' | 'spotify' | 'youtube_music'>('all');

  // Top Curators Leaderboard Controls
  const [chartViewMode, setChartViewMode] = useState<'stacked_bars' | 'donut' | 'platform_split'>('stacked_bars');
  const [chartMetric, setChartMetric] = useState<'total' | 'curator' | 'listeners' | 'streams'>('total');
  const [selectedCuratorWallet, setSelectedCuratorWallet] = useState<string | undefined>(undefined);

  // Interactive Calculator Slider
  const [simHours, setSimHours] = useState<number>(2);
  const [simListeners, setSimListeners] = useState<number>(25);
  const [simSplit, setSimSplit] = useState<number>(70);

  // Rate: 2 UTC per minute = ~0.0333 UTC/sec
  const REWARD_RATE_PER_MINUTE = 2.0;

  // Real-time ticker effect
  useEffect(() => {
    let interval: any = null;
    if (isStreaming) {
      interval = setInterval(() => {
        setElapsedSeconds(prev => {
          const next = prev + 1;
          const totalTokens = (next / 60) * REWARD_RATE_PER_MINUTE;
          const curatorPct = selectedPlaylist?.curatorSplitPercent || 70;
          const curatorAmount = (totalTokens * curatorPct) / 100;
          const listenerAmount = totalTokens - curatorAmount;

          setSessionTotalMinted(Number(totalTokens.toFixed(3)));
          setSessionCuratorEarned(Number(curatorAmount.toFixed(3)));
          setSessionListenerEarned(Number(listenerAmount.toFixed(3)));
          return next;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isStreaming, selectedPlaylist]);

  // Handle ambient synth soundscape (chill chords via Web Audio API)
  const toggleAmbientSound = () => {
    if (ambientAudioActive) {
      oscNodesRef.current.forEach(node => {
        try { node.stop(); } catch (e) {}
      });
      oscNodesRef.current = [];
      if (audioCtxRef.current) {
        audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
      setAmbientAudioActive(false);
    } else {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioContextClass();
        audioCtxRef.current = ctx;

        const freqs = [174.61, 220.00, 261.63, 329.63, 523.25];
        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.08, ctx.currentTime);
        masterGain.connect(ctx.destination);

        const nodes: any[] = [];
        freqs.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq, ctx.currentTime);
          gain.gain.setValueAtTime(0.12, ctx.currentTime);
          osc.connect(gain);
          gain.connect(masterGain);
          osc.start();
          nodes.push(osc);
        });

        oscNodesRef.current = nodes;
        setAmbientAudioActive(true);
      } catch (err) {
        console.error('Web Audio Synth failed:', err);
      }
    }
  };

  // Stop ambient Web Audio synth cleanly when unmounting tab
  useEffect(() => {
    return () => {
      oscNodesRef.current.forEach(node => {
        try { node.stop(); } catch { /* ignore */ }
      });
      oscNodesRef.current = [];
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  // Helper to extract Spotify or YouTube Music Embed URL
  const parseMusicUrlToEmbed = (platform: MusicPlatform, urlOrId: string): string => {
    if (!urlOrId) return '';
    const clean = urlOrId.trim();

    if (platform === 'youtube_music') {
      if (clean.includes('youtube.com/embed/') || clean.includes('youtube-nocookie.com/embed/')) {
        return clean;
      }
      // Extract playlist list ID if present
      const listMatch = clean.match(/[?&]list=([a-zA-Z0-9_-]+)/);
      if (listMatch && listMatch[1]) {
        return `https://www.youtube-nocookie.com/embed/videoseries?list=${listMatch[1]}`;
      }
      // Extract video ID
      const videoMatch = clean.match(/(?:watch\?v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
      if (videoMatch && videoMatch[1]) {
        return `https://www.youtube-nocookie.com/embed/${videoMatch[1]}`;
      }
      if (clean.startsWith('PL') || clean.startsWith('RD') || clean.startsWith('OL')) {
        return `https://www.youtube-nocookie.com/embed/videoseries?list=${clean}`;
      }
      if (clean.length === 11) {
        return `https://www.youtube-nocookie.com/embed/${clean}`;
      }
      return `https://www.youtube-nocookie.com/embed/videoseries?list=${clean}`;
    }

    // Spotify
    if (clean.includes('open.spotify.com/embed/')) {
      return clean;
    }
    if (clean.includes('open.spotify.com/playlist/')) {
      const match = clean.match(/playlist\/([a-zA-Z0-9]+)/);
      if (match && match[1]) {
        return `https://open.spotify.com/embed/playlist/${match[1]}?utm_source=generator&theme=0`;
      }
    }
    if (clean.includes('spotify:playlist:')) {
      const id = clean.replace('spotify:playlist:', '');
      return `https://open.spotify.com/embed/playlist/${id}?utm_source=generator&theme=0`;
    }
    return `https://open.spotify.com/embed/playlist/${clean}?utm_source=generator&theme=0`;
  };

  const handleClaimTokens = () => {
    if (elapsedSeconds < 5 || !selectedPlaylist) return;
    setClaimStatus('claiming');

    const totalToMint = Math.max(1, Math.round(sessionTotalMinted));
    const curatorPct = selectedPlaylist.curatorSplitPercent || 70;
    const curatorToMint = Math.round((totalToMint * curatorPct) / 100);
    const listenerToMint = totalToMint - curatorToMint;
    const txHash = '0x' + Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join('');
    const proofHash = '0x' + Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join('');

    setTimeout(() => {
      const listenerProfile = profiles.find(p => p.wallet.toLowerCase() === listenerWallet.toLowerCase());
      const currentStreak = listenerProfile?.listeningStreakDays || 0;
      const nextStreak = currentStreak + 1;
      const willHaveBadge = (listenerProfile?.hasSevenDayStreakBadge) || nextStreak >= 7;

      const newSession: StreamSessionEvent = {
        id: 'stream-' + Date.now(),
        platform: selectedPlaylist.platform || 'spotify',
        playlistId: selectedPlaylist.id,
        playlistName: selectedPlaylist.name,
        curatorWallet: selectedPlaylist.curatorWallet,
        curatorName: selectedPlaylist.curatorName,
        listenerWallet: listenerWallet,
        listenerHandle: listenerProfile?.githubHandle || (listenerWallet.slice(0, 6) + '...' + listenerWallet.slice(-4)),
        streamDurationSeconds: elapsedSeconds,
        totalTokensMinted: totalToMint,
        curatorTokens: curatorToMint,
        listenerTokens: listenerToMint,
        curatorSplitPercent: curatorPct,
        txHash,
        timestamp: Math.floor(Date.now() / 1000),
        proofHash,
        listenerStreakDays: nextStreak,
        listenerHasSevenDayBadge: willHaveBadge
      };

      onRecordStreamSession(newSession);

      // Trigger 7-day milestone celebration if hitting 7 consecutive days
      if (nextStreak >= 7 && !listenerProfile?.hasSevenDayStreakBadge) {
        setStreakCelebration({
          handle: listenerProfile?.githubHandle || 'Active Listener',
          wallet: listenerWallet,
          streakDays: nextStreak
        });
      }

      // Emit on-chain event
      onAddEvent({
        id: 'evt-stream-' + Date.now(),
        name: 'PlaylistStreamRewardMinted',
        blockNumber: 19842240 + Math.floor(Math.random() * 50),
        txHash,
        timestamp: Math.floor(Date.now() / 1000),
        details: {
          platform: selectedPlaylist.platform === 'youtube_music' ? 'YouTube Music' : 'Spotify',
          playlist: selectedPlaylist.name,
          curator: `${selectedPlaylist.curatorName} (${selectedPlaylist.curatorWallet.slice(0, 6)}...${selectedPlaylist.curatorWallet.slice(-4)})`,
          curatorReward: `+${curatorToMint} UTC (${curatorPct}%)`,
          listener: `${listenerProfile?.githubHandle || listenerWallet.slice(0, 6)}... (${nextStreak}-day streak)`,
          listenerReward: `+${listenerToMint} UTC (${100 - curatorPct}%)`,
          durationListened: `${Math.floor(elapsedSeconds / 60)}m ${elapsedSeconds % 60}s`,
          proofHash: proofHash.slice(0, 16) + '...'
        }
      });

      setLastTxHash(txHash);
      setClaimStatus('claimed');
      setElapsedSeconds(0);
      setSessionTotalMinted(0);
      setSessionCuratorEarned(0);
      setSessionListenerEarned(0);
      setIsStreaming(false);

      setTimeout(() => {
        setClaimStatus('idle');
      }, 5000);
    }, 1200);
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newUrl.trim()) return;

    const embedUrl = parseMusicUrlToEmbed(newPlatform, newUrl);
    const newId = 'playlist-' + Date.now();

    const created: SpotifyPlaylist = {
      id: newId,
      platform: newPlatform,
      spotifyUri: newUrl,
      embedUrl,
      name: newTitle,
      curatorName: newCuratorName,
      curatorWallet: newCuratorWallet,
      curatorSplitPercent: Number(newCuratorSplit),
      genre: newGenre,
      description: newDescription || `Curated community playlist on ${newPlatform === 'youtube_music' ? 'YouTube Music' : 'Spotify'} rewarding creator & active listeners.`,
      totalStreams: 1,
      totalMinutesListened: 0,
      totalUtcDistributed: 0,
      featured: false,
      coverGradient: newPlatform === 'youtube_music' 
        ? 'from-red-600/30 via-orange-600/20 to-slate-900' 
        : 'from-emerald-600/30 via-teal-600/20 to-slate-900',
      trackCount: Math.floor(30 + Math.random() * 50)
    };

    onAddPlaylist(created);
    setSelectedPlaylist(created);
    setShowRegisterModal(false);

    // Emit event
    onAddEvent({
      id: 'evt-pl-reg-' + Date.now(),
      name: 'PlaylistRegistered',
      blockNumber: 19842250,
      txHash: '0x' + Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join(''),
      timestamp: Math.floor(Date.now() / 1000),
      details: {
        platform: newPlatform === 'youtube_music' ? 'YouTube Music' : 'Spotify',
        playlistId: newId,
        name: newTitle,
        curator: newCuratorWallet,
        split: `${newCuratorSplit}% Curator / ${100 - newCuratorSplit}% Listener`
      }
    });

    // Reset fields
    setNewTitle('');
    setNewUrl('');
    setNewDescription('');
  };

  const copyShareLink = (playlist: SpotifyPlaylist) => {
    const url = window.location.href;
    navigator.clipboard.writeText(`${url}#playlist=${playlist.id}`);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // ==========================================
  // AGGREGATE TOP CURATORS LEADERBOARD (MEMOIZED)
  // ==========================================
  const curatorLeaderboard: CuratorStats[] = useMemo(() => {
    const map = new Map<string, CuratorStats>();

    playlists.forEach(pl => {
      const wallet = pl.curatorWallet;
      const platform = pl.platform || 'spotify';
      if (!map.has(wallet)) {
        map.set(wallet, {
          wallet,
          name: pl.curatorName,
          avatarGradient: pl.coverGradient || 'from-amber-500 to-purple-600',
          platforms: [platform],
          playlistCount: 0,
          playlists: [],
          totalStreams: 0,
          totalMinutesListened: 0,
          totalDistributedUtc: 0,
          curatorEarnedUtc: 0,
          listenersEarnedUtc: 0,
          avgCuratorSplit: 0,
          spotifyUtc: 0,
          youtubeUtc: 0
        });
      }
      const c = map.get(wallet)!;
      c.playlistCount += 1;
      c.playlists.push(pl);
      if (!c.platforms.includes(platform)) {
        c.platforms.push(platform);
      }
      c.totalStreams += pl.totalStreams;
      c.totalMinutesListened += pl.totalMinutesListened;
      c.totalDistributedUtc += pl.totalUtcDistributed;
      const curatorShare = Math.round((pl.totalUtcDistributed * pl.curatorSplitPercent) / 100);
      c.curatorEarnedUtc += curatorShare;
      c.listenersEarnedUtc += (pl.totalUtcDistributed - curatorShare);
      if (platform === 'spotify') {
        c.spotifyUtc += pl.totalUtcDistributed;
      } else {
        c.youtubeUtc += pl.totalUtcDistributed;
      }
    });

    map.forEach(c => {
      if (c.playlists.length > 0) {
        c.avgCuratorSplit = Math.round(
          c.playlists.reduce((acc, p) => acc + p.curatorSplitPercent, 0) / c.playlists.length
        );
      } else {
        c.avgCuratorSplit = 70;
      }
    });

    return Array.from(map.values()).sort((a, b) => b.totalDistributedUtc - a.totalDistributedUtc);
  }, [playlists]);

  // Filtered Playlists for catalog
  const genres = ['all', 'Lo-Fi', 'Synthwave', 'Ambient', 'Afro-Tech'];
  const filteredPlaylists = playlists.filter(p => {
    // Platform check
    if (selectedPlatformFilter !== 'all') {
      const plPlatform = p.platform || 'spotify';
      if (plPlatform !== selectedPlatformFilter) return false;
    }
    // Genre check
    if (selectedGenre === 'all') return true;
    return p.genre.toLowerCase().includes(selectedGenre.toLowerCase());
  });

  // Calculate high-level stats directly from live playlists (which already accumulate recorded sessions)
  const totalStreamsCount = playlists.reduce((s, p) => s + p.totalStreams, 0);
  const totalMinutesCount = playlists.reduce((s, p) => s + p.totalMinutesListened, 0);
  const totalDistributedUtc = playlists.reduce((s, p) => s + p.totalUtcDistributed, 0);
  const totalSpotifyStreams = playlists.filter(p => (p.platform || 'spotify') === 'spotify').reduce((s, p) => s + p.totalStreams, 0);
  const totalYtStreams = playlists.filter(p => p.platform === 'youtube_music').reduce((s, p) => s + p.totalStreams, 0);

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Hero Protocol Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-[#0c1422] via-[#090d16] to-[#06080e] p-6 sm:p-8 shadow-2xl">
        <div className="absolute -right-16 -top-16 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-16 w-80 h-80 bg-red-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-emerald-500/30 via-amber-500/20 to-red-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-inner">
                <Music className="w-6 h-6 animate-pulse" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold font-cinzel text-white">
                    Spotify & YouTube Music Stream Rewards
                  </h1>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    Dual-Mint Protocol
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-red-500/20 text-red-300 border border-red-500/30">
                    YouTube Music Enabled
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-3xl">
                  <strong>Proof-of-Listening & Playlist Dual Incentives:</strong> When listeners tune in to your curated playlists on <strong>Spotify</strong> or <strong>YouTube Music</strong>, you earn $UTC tokens, and listeners earn a customizable community split. All tokens are non-transferable app credits spendable on AI compute, ZK provers, and confidential VMs.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowRegisterModal(true)}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-red-500 hover:from-emerald-400 hover:to-red-400 text-slate-950 font-semibold text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Register Playlist</span>
              </button>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mt-6 pt-6 border-t border-slate-800/80">
            <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
              <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-emerald-400" />
                <span>Verified Streams</span>
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono text-white mt-1">
                {totalStreamsCount.toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {totalSpotifyStreams} Spotify / {totalYtStreams} YT Music
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
              <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                <span>Minutes Listened</span>
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono text-amber-300 mt-1">
                {totalMinutesCount.toLocaleString()} min
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">Proof-of-attention logged</div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
              <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-purple-400" />
                <span>Total Stream UTC Minted</span>
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono text-purple-300 mt-1">
                {totalDistributedUtc.toLocaleString()} UTC
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">Split across creators & listeners</div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
              <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-yellow-400" />
                <span>Top Curators Active</span>
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono text-yellow-300 mt-1">
                {curatorLeaderboard.length} Curators
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">#1 {curatorLeaderboard[0]?.name.split(' ')[0] || 'Izzie'}</div>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* SECTION: WI-FI / NETWORK & BLUETOOTH LIVE CHANNELS        */}
      {/* ========================================================= */}
      <NearbyChannelHub
        externalSelectedChannelId={selectedLiveChannelId}
        onClearExternalSelection={() => setSelectedLiveChannelId(null)}
      />

      {/* ========================================================= */}
      {/* SECTION: MULTIMODAL SMART SEARCH & MATCH                  */}
      {/* ========================================================= */}
      <SmartChannelSearch
        onSelectChannelId={(channelId) => setSelectedLiveChannelId(channelId)}
        onSelectPlaylistId={(playlistId) => {
          const matched = playlists.find((p) => p.id === playlistId);
          if (matched) {
            setSelectedPlaylist(matched);
            setIsStreaming(true);
          }
        }}
      />

      {/* ========================================================= */}
      {/* SECTION: TOP CURATORS LEADERBOARD WITH D3 VISUALIZATION  */}
      {/* ========================================================= */}
      <div id="top-curators-section" className="rounded-2xl border border-slate-800 bg-[#0a0e1a] p-5 sm:p-7 shadow-2xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30">
                <Trophy className="w-5 h-5 text-amber-400" />
              </span>
              <div>
                <h2 className="text-lg sm:text-xl font-bold font-cinzel text-white flex items-center gap-2">
                  <span>Top Curators Leaderboard</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    d3 Data Visualization
                  </span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Interactive distribution of UTC rewards across top-performing playlist curators on Spotify & YouTube Music
                </p>
              </div>
            </div>
          </div>

          {/* D3 View Mode and Metric Selectors */}
          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Buttons */}
            <div className="p-1 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-1">
              <button
                onClick={() => setChartViewMode('stacked_bars')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
                  chartViewMode === 'stacked_bars'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Stacked Split</span>
              </button>

              <button
                onClick={() => setChartViewMode('donut')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
                  chartViewMode === 'donut'
                    ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <PieChart className="w-3.5 h-3.5" />
                <span>Reward Donut</span>
              </button>

              <button
                onClick={() => setChartViewMode('platform_split')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
                  chartViewMode === 'platform_split'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Spotify vs YT Music</span>
              </button>
            </div>

            {/* Metric Filter (active when in stacked bars) */}
            {chartViewMode === 'stacked_bars' && (
              <div className="p-1 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-1 text-[11px] font-mono">
                <button
                  onClick={() => setChartMetric('total')}
                  className={`px-2 py-1 rounded-lg transition-all ${
                    chartMetric === 'total' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Total UTC
                </button>
                <button
                  onClick={() => setChartMetric('curator')}
                  className={`px-2 py-1 rounded-lg transition-all ${
                    chartMetric === 'curator' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Curator Net
                </button>
                <button
                  onClick={() => setChartMetric('listeners')}
                  className={`px-2 py-1 rounded-lg transition-all ${
                    chartMetric === 'listeners' ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Listener Pool
                </button>
                <button
                  onClick={() => setChartMetric('streams')}
                  className={`px-2 py-1 rounded-lg transition-all ${
                    chartMetric === 'streams' ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Streams
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Podium Display: Top 3 Curators */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {curatorLeaderboard.slice(0, 3).map((curator, idx) => {
            const isFirst = idx === 0;
            const isSecond = idx === 1;
            const isThird = idx === 2;

            const badgeBg = isFirst
              ? 'border-amber-500/50 bg-gradient-to-b from-amber-500/15 via-[#0f172a] to-[#090d16]'
              : isSecond
              ? 'border-slate-400/40 bg-gradient-to-b from-slate-400/10 via-[#0f172a] to-[#090d16]'
              : 'border-orange-500/40 bg-gradient-to-b from-orange-500/10 via-[#0f172a] to-[#090d16]';

            const crownColor = isFirst ? 'text-amber-400' : isSecond ? 'text-slate-300' : 'text-amber-600';

            return (
              <div
                key={curator.wallet}
                onClick={() => setSelectedCuratorWallet(curator.wallet)}
                className={`rounded-2xl border p-4.5 sm:p-5 relative transition-all cursor-pointer hover:border-emerald-500/50 shadow-xl ${badgeBg} ${
                  selectedCuratorWallet === curator.wallet ? 'ring-2 ring-emerald-400' : ''
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className={`p-1.5 rounded-lg bg-black/40 border border-slate-700 ${crownColor}`}>
                      {isFirst ? <Crown className="w-5 h-5 fill-amber-400 text-amber-300" /> : <Trophy className="w-4 h-4" />}
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-300">
                      Rank #{idx + 1}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    {curator.platforms.includes('spotify') && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                        Spotify
                      </span>
                    )}
                    {curator.platforms.includes('youtube_music') && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-red-500/20 text-red-300 border border-red-500/40">
                        YT Music
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 mb-3">
                  <div className={`w-11 h-11 rounded-full bg-gradient-to-br ${curator.avatarGradient} flex items-center justify-center text-white font-bold text-sm shadow-md flex-shrink-0`}>
                    {curator.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-white truncate">{curator.name}</h3>
                    <p className="text-[11px] font-mono text-slate-400 truncate">
                      {curator.wallet.slice(0, 6)}...{curator.wallet.slice(-4)}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 pt-3 border-t border-slate-800 text-xs font-mono">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Total Distributed:</span>
                    <span className="text-amber-300 font-bold">+{curator.totalDistributedUtc.toLocaleString()} UTC</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-500">Curator Net ({curator.avgCuratorSplit}%):</span>
                    <span className="text-amber-400 font-semibold">+{curator.curatorEarnedUtc.toLocaleString()} UTC</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-500">Listener Pool ({100 - curator.avgCuratorSplit}%):</span>
                    <span className="text-emerald-400 font-semibold">+{curator.listenersEarnedUtc.toLocaleString()} UTC</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>Playlists & Streams:</span>
                    <span>{curator.playlistCount} lists · {curator.totalStreams} streams</span>
                  </div>
                </div>

                {curator.playlists[0] && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedPlaylist(curator.playlists[0]);
                      setIsStreaming(true);
                      window.scrollTo({ top: 180, behavior: 'smooth' });
                    }}
                    className="w-full mt-3 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Stream {curator.playlists[0].name.split(':')[0]}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* D3 Data Visualization Canvas Component */}
        <TopCuratorsD3Chart
          curators={curatorLeaderboard}
          viewMode={chartViewMode}
          activeMetric={chartMetric}
          selectedCuratorWallet={selectedCuratorWallet}
          onSelectCurator={(wallet) => {
            setSelectedCuratorWallet(wallet);
            const found = playlists.find(p => p.curatorWallet === wallet);
            if (found) {
              setSelectedPlaylist(found);
            }
          }}
        />

        {/* Detailed Leaderboard Table */}
        <div className="rounded-xl border border-slate-800 bg-[#070b13] p-4 overflow-hidden">
          <div className="flex items-center justify-between mb-3 px-1">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Disc3 className="w-4 h-4 text-emerald-400" />
              <span>Full Ranked Curator Registry</span>
            </h3>
            <span className="text-xs font-mono text-slate-400">
              Sorted by Total Distributed UTC
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-3">Rank</th>
                  <th className="py-2.5 px-3">Curator</th>
                  <th className="py-2.5 px-3">Platforms</th>
                  <th className="py-2.5 px-3">Playlists</th>
                  <th className="py-2.5 px-3 text-right">Streams</th>
                  <th className="py-2.5 px-3 text-right">Listening Time</th>
                  <th className="py-2.5 px-3 text-right">Split</th>
                  <th className="py-2.5 px-3 text-right">Listener Pool</th>
                  <th className="py-2.5 px-3 text-right">Curator Net</th>
                  <th className="py-2.5 px-3 text-right">Total Rewards</th>
                  <th className="py-2.5 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {curatorLeaderboard.map((curator, rank) => {
                  const isSelected = selectedCuratorWallet === curator.wallet;

                  return (
                    <tr
                      key={curator.wallet}
                      onClick={() => setSelectedCuratorWallet(curator.wallet)}
                      className={`hover:bg-slate-900/60 transition-colors cursor-pointer ${
                        isSelected ? 'bg-emerald-500/10' : ''
                      }`}
                    >
                      <td className="py-3 px-3 font-bold text-white">
                        <span className={`inline-flex items-center justify-center w-6 h-6 rounded-lg text-xs ${
                          rank === 0 ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' :
                          rank === 1 ? 'bg-slate-400/20 text-slate-300 border border-slate-400/40' :
                          rank === 2 ? 'bg-orange-500/20 text-orange-400 border border-orange-500/40' :
                          'text-slate-400'
                        }`}>
                          #{rank + 1}
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <div className={`w-7 h-7 rounded-full bg-gradient-to-br ${curator.avatarGradient} flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0`}>
                            {curator.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="text-white font-medium truncate max-w-[150px] font-sans text-xs">
                              {curator.name}
                            </div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              {curator.wallet.slice(0, 6)}...{curator.wallet.slice(-4)}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1">
                          {curator.platforms.includes('spotify') && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                              Spotify
                            </span>
                          )}
                          {curator.platforms.includes('youtube_music') && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] bg-red-500/20 text-red-300 border border-red-500/30">
                              YT Music
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-slate-300">
                        <div className="truncate max-w-[140px]" title={curator.playlists.map(p => p.name).join(', ')}>
                          {curator.playlists[0]?.name || 'Curated Mix'}
                          {curator.playlists.length > 1 && (
                            <span className="text-[10px] text-slate-500 ml-1">
                              (+{curator.playlists.length - 1})
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right text-slate-200">
                        {curator.totalStreams.toLocaleString()}
                      </td>

                      <td className="py-3 px-3 text-right text-slate-300">
                        {Math.floor(curator.totalMinutesListened / 60)}h {curator.totalMinutesListened % 60}m
                      </td>

                      <td className="py-3 px-3 text-right text-cyan-300">
                        {curator.avgCuratorSplit}% / {100 - curator.avgCuratorSplit}%
                      </td>

                      <td className="py-3 px-3 text-right text-emerald-400 font-semibold">
                        +{curator.listenersEarnedUtc.toLocaleString()} UTC
                      </td>

                      <td className="py-3 px-3 text-right text-amber-400 font-semibold">
                        +{curator.curatorEarnedUtc.toLocaleString()} UTC
                      </td>

                      <td className="py-3 px-3 text-right text-purple-300 font-bold">
                        {curator.totalDistributedUtc.toLocaleString()} UTC
                      </td>

                      <td className="py-3 px-3 text-center">
                        {curator.playlists[0] && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedPlaylist(curator.playlists[0]);
                              setIsStreaming(true);
                              window.scrollTo({ top: 180, behavior: 'smooth' });
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 font-semibold text-[11px] transition-all cursor-pointer"
                          >
                            Listen
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* MAIN INTERACTIVE STAGE: PLAYER & STREAM ENGINE           */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Player & Stream Controls (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-slate-800 bg-[#0b0f19] p-5 sm:p-6 shadow-xl">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <span className={`p-1.5 rounded-lg ${
                  selectedPlaylist?.platform === 'youtube_music'
                    ? 'bg-red-500/10 text-red-400'
                    : 'bg-emerald-500/10 text-emerald-400'
                }`}>
                  <Headphones className="w-4 h-4" />
                </span>
                <span className="text-sm font-semibold text-white">Active Playlist Player</span>
                {selectedPlaylist?.platform === 'youtube_music' ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-red-500/20 text-red-300 border border-red-500/30">
                    YouTube Music
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Spotify
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {/* Optional Generative Web Audio ambient pad */}
                <button
                  onClick={toggleAmbientSound}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono flex items-center gap-1.5 border transition-all ${
                    ambientAudioActive
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-sm'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                  title="Play generative Nine Pillars ambient chord synthesizer in background"
                >
                  {ambientAudioActive ? <Volume2 className="w-3.5 h-3.5 text-amber-400 animate-pulse" /> : <VolumeX className="w-3.5 h-3.5 opacity-60" />}
                  <span>{ambientAudioActive ? 'Lo-Fi Synth ON' : 'Lo-Fi Synth Pad'}</span>
                </button>

                <button
                  onClick={() => copyShareLink(selectedPlaylist)}
                  className="px-2.5 py-1 rounded-lg text-xs font-mono bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 flex items-center gap-1 transition-all"
                  title="Share playlist listening link"
                >
                  <Share2 className="w-3 h-3" />
                  <span>{copiedLink ? 'Copied Link!' : 'Share'}</span>
                </button>
              </div>
            </div>

            {/* Embedded Spotify or YouTube Music IFrame */}
            <div className="relative rounded-xl overflow-hidden bg-black/40 border border-slate-800/80 aspect-[16/9] sm:aspect-auto sm:h-[352px]">
              {selectedPlaylist?.embedUrl ? (
                selectedPlaylist.platform === 'youtube_music' || selectedPlaylist.embedUrl.includes('youtube') ? (
                  <iframe
                    title={`YouTube Music Player - ${selectedPlaylist.name}`}
                    src={selectedPlaylist.embedUrl}
                    width="100%"
                    height="100%"
                    className="w-full h-full border-0 rounded-xl"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    loading="lazy"
                  />
                ) : (
                  <iframe
                    title={`Spotify Player - ${selectedPlaylist.name}`}
                    src={selectedPlaylist.embedUrl}
                    width="100%"
                    height="100%"
                    className="w-full h-full border-0 rounded-xl"
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    loading="lazy"
                  />
                )
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 p-8 text-center">
                  <Music className="w-12 h-12 mb-2 opacity-40 text-emerald-400" />
                  <p className="text-sm">Select a playlist from the catalog below</p>
                </div>
              )}
            </div>

            {/* Playlist Meta Details */}
            <div className="mt-4 p-4 rounded-xl bg-slate-900/60 border border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-white">{selectedPlaylist.name}</h3>
                  {selectedPlaylist.platform === 'youtube_music' ? (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-red-500/20 text-red-300 border border-red-500/40">
                      YouTube Music
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                      Spotify
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
                  <span>Curator: <strong className="text-amber-300 font-mono">{selectedPlaylist.curatorName}</strong></span>
                  <span>•</span>
                  <span>Genre: <span className="text-slate-300">{selectedPlaylist.genre}</span></span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-lg text-xs font-mono bg-purple-500/10 text-purple-300 border border-purple-500/30">
                  Dual Split: {selectedPlaylist.curatorSplitPercent}% Curator / {100 - selectedPlaylist.curatorSplitPercent}% Listener
                </span>
                {selectedPlaylist.platform === 'youtube_music' ? (
                  <a
                    href={selectedPlaylist.spotifyUri.startsWith('http') ? selectedPlaylist.spotifyUri : `https://music.youtube.com`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-red-400 transition-colors"
                    title="Open on YouTube Music"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                ) : (
                  <a
                    href={selectedPlaylist.spotifyUri.startsWith('http') ? selectedPlaylist.spotifyUri : `https://open.spotify.com/playlist/${selectedPlaylist.spotifyUri}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-400 transition-colors"
                    title="Open on Spotify"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
              </div>
            </div>

            {/* Proof-of-Listening Streaming Engine */}
            <div className="mt-5 p-5 rounded-xl bg-gradient-to-br from-[#070b13] via-[#090e1a] to-[#0d1424] border border-emerald-500/40 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className={`w-3 h-3 rounded-full ${isStreaming ? 'bg-emerald-400 animate-ping' : 'bg-slate-600'}`} />
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-300 font-mono">
                    {isStreaming ? 'Proof-of-Listening: Live Attestation Active' : 'Proof-of-Listening: Idle'}
                  </span>
                </div>

                <div className="text-xs font-mono text-slate-400">
                  Reward Rate: <strong className="text-emerald-400">{REWARD_RATE_PER_MINUTE} UTC</strong> / minute
                </div>
              </div>

              {/* Ticker & Earned Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="text-[10px] text-slate-400 uppercase font-mono">Session Time</div>
                  <div className="text-xl font-bold font-mono text-white mt-0.5">
                    {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="text-[10px] text-slate-400 uppercase font-mono">Total Tokens Minted</div>
                  <div className="text-xl font-bold font-mono text-purple-300 mt-0.5">
                    {sessionTotalMinted.toFixed(2)} UTC
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="text-[10px] text-amber-400 uppercase font-mono">
                    Curator Share ({selectedPlaylist.curatorSplitPercent}%)
                  </div>
                  <div className="text-xl font-bold font-mono text-amber-300 mt-0.5">
                    +{sessionCuratorEarned.toFixed(2)} UTC
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="text-[10px] text-emerald-400 uppercase font-mono">
                    Your Share ({100 - selectedPlaylist.curatorSplitPercent}%)
                  </div>
                  <div className="text-xl font-bold font-mono text-emerald-300 mt-0.5">
                    +{sessionListenerEarned.toFixed(2)} UTC
                  </div>
                </div>
              </div>

              {/* Listener Wallet Selector */}
              <div className="p-3 rounded-xl bg-slate-900/50 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-slate-400">
                  <span>Receiving Listener Wallet:</span>
                </div>
                <select
                  value={listenerWallet}
                  onChange={(e) => setListenerWallet(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-slate-200 font-mono text-xs focus:outline-none focus:border-emerald-500"
                >
                  {profiles.map(p => (
                    <option key={p.wallet} value={p.wallet}>
                      {p.githubHandle} ({p.wallet.slice(0, 6)}...{p.wallet.slice(-4)})
                    </option>
                  ))}
                </select>
              </div>

              {/* Active Listener Consecutive Streak Indicator Card */}
              {(() => {
                const activeListenerProfile = profiles.find(p => p.wallet.toLowerCase() === listenerWallet.toLowerCase());
                const streakDays = activeListenerProfile?.listeningStreakDays || 0;
                const hasStreakBadge = activeListenerProfile?.hasSevenDayStreakBadge || streakDays >= 7;
                const activeHandle = activeListenerProfile?.githubHandle || listenerWallet.slice(0, 6);

                return (
                  <div className={`p-4 rounded-xl border transition-all ${
                    hasStreakBadge
                      ? 'bg-gradient-to-r from-amber-950/30 via-orange-950/20 to-slate-900 border-amber-500/50 shadow-md shadow-amber-500/10'
                      : 'bg-slate-900/70 border-slate-800'
                  }`}>
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                          hasStreakBadge
                            ? 'bg-gradient-to-br from-amber-500/25 to-orange-500/20 border-amber-400 text-amber-300 shadow-md shadow-orange-500/10'
                            : 'bg-slate-800/80 border-slate-700 text-slate-400'
                        }`}>
                          <Flame className={`w-5 h-5 ${hasStreakBadge ? 'text-orange-400 fill-orange-400 animate-pulse' : 'text-amber-400'}`} />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-white font-mono">@{activeHandle}</span>
                            {hasStreakBadge ? (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-gradient-to-r from-amber-500/20 via-orange-500/20 to-red-500/20 text-amber-300 border border-amber-500/50 flex items-center gap-1 shadow-sm animate-pulse">
                                <Flame className="w-2.5 h-2.5 text-orange-400 fill-orange-400" />
                                <span>7-Day Streak Badge Active</span>
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700">
                                🔥 {streakDays}/7 Days Active Streak
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {hasStreakBadge
                              ? '7-Day Active Listening Streak achieved! Badge permanently displayed on your profile.'
                              : `${Math.max(1, 7 - streakDays)} consecutive day(s) of streaming needed to earn the 7-Day Streak Badge.`}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {activeListenerProfile && (
                          <button
                            onClick={() => setInspectedProfile(activeListenerProfile)}
                            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] font-mono transition-colors cursor-pointer"
                          >
                            View Profile
                          </button>
                        )}
                        <button
                          onClick={() => {
                            // Advance streak simulation test button
                            const nextStreakVal = streakDays + 1;
                            const willEarn = nextStreakVal >= 7;
                            const mockSession: StreamSessionEvent = {
                              id: 'stream-sim-' + Date.now(),
                              platform: selectedPlaylist.platform || 'spotify',
                              playlistId: selectedPlaylist.id,
                              playlistName: selectedPlaylist.name,
                              curatorWallet: selectedPlaylist.curatorWallet,
                              curatorName: selectedPlaylist.curatorName,
                              listenerWallet: listenerWallet,
                              listenerHandle: activeHandle,
                              streamDurationSeconds: 120,
                              totalTokensMinted: 4,
                              curatorTokens: 3,
                              listenerTokens: 1,
                              curatorSplitPercent: 70,
                              txHash: '0x' + Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join(''),
                              timestamp: Math.floor(Date.now() / 1000),
                              proofHash: '0x' + Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join(''),
                              listenerStreakDays: nextStreakVal,
                              listenerHasSevenDayBadge: willEarn
                            };
                            onRecordStreamSession(mockSession);
                            if (willEarn && !hasStreakBadge) {
                              setStreakCelebration({
                                handle: activeHandle,
                                wallet: listenerWallet,
                                streakDays: nextStreakVal
                              });
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 hover:text-amber-200 text-[10px] font-mono transition-all flex items-center gap-1 cursor-pointer"
                          title="Simulate advancing 1 consecutive streak day"
                        >
                          <Zap className="w-3 h-3 text-amber-400" />
                          <span>+1 Day Streak</span>
                        </button>
                      </div>
                    </div>

                    {/* 7-Segment Visual Track */}
                    <div className="grid grid-cols-7 gap-1.5 pt-1.5 border-t border-slate-800/80">
                      {[1, 2, 3, 4, 5, 6, 7].map((d) => {
                        const isDone = streakDays >= d;
                        const isGoal = d === 7;
                        return (
                          <div
                            key={d}
                            className={`p-1.5 rounded-lg text-center border transition-all ${
                              isDone
                                ? isGoal
                                  ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-sm shadow-amber-500/20'
                                  : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                                : isGoal
                                ? 'bg-amber-500/5 border-amber-500/20 text-slate-500 border-dashed'
                                : 'bg-slate-950/60 border-slate-800 text-slate-600'
                            }`}
                          >
                            <div className="text-[9px] font-mono text-slate-400">Day {d}</div>
                            <div className="flex items-center justify-center mt-0.5">
                              {isDone ? (
                                isGoal ? (
                                  <Star className="w-3 h-3 text-amber-300 fill-amber-300 animate-spin-slow" />
                                ) : (
                                  <Flame className="w-3 h-3 text-emerald-400 fill-emerald-400" />
                                )
                              ) : (
                                <span className="w-1.5 h-1.5 rounded-full bg-slate-700" />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  onClick={() => setIsStreaming(!isStreaming)}
                  className={`py-3 px-5 rounded-xl font-semibold text-xs sm:text-sm flex items-center gap-2 transition-all cursor-pointer ${
                    isStreaming
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20'
                  }`}
                >
                  {isStreaming ? (
                    <>
                      <Pause className="w-4 h-4" />
                      <span>Pause Attestation Session</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      <span>Start Listening Session</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleClaimTokens}
                  disabled={elapsedSeconds < 5 || claimStatus === 'claiming'}
                  className={`py-3 px-5 rounded-xl font-semibold text-xs sm:text-sm flex items-center gap-2 border transition-all ${
                    elapsedSeconds >= 5 && claimStatus !== 'claiming'
                      ? 'bg-purple-600 hover:bg-purple-500 text-white border-purple-500 cursor-pointer shadow-lg shadow-purple-600/20'
                      : 'bg-slate-900 text-slate-500 border-slate-800 cursor-not-allowed opacity-60'
                  }`}
                >
                  {claimStatus === 'claiming' ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-purple-300" />
                      <span>Minting On-Chain...</span>
                    </>
                  ) : claimStatus === 'claimed' ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>Tokens Distributed!</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 text-amber-300" />
                      <span>Claim & Mint Tokens</span>
                    </>
                  )}
                </button>
              </div>

              {/* Success Banner */}
              {lastTxHash && (
                <div className="mt-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center justify-between gap-2 animate-fadeIn">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <span>
                      Successfully minted stream tokens to Curator and Listener! Transaction: <span className="font-mono">{lastTxHash.slice(0, 10)}...{lastTxHash.slice(-6)}</span>
                    </span>
                  </div>
                  {onNavigateToApps && (
                    <button
                      onClick={onNavigateToApps}
                      className="underline text-emerald-200 hover:text-white font-medium flex-shrink-0"
                    >
                      Spend in Paid Apps →
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Dual Reward Split Simulator & How It Works (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Interactive Split Simulator */}
          <div className="rounded-2xl border border-slate-800 bg-[#0b0f19] p-5 sm:p-6 shadow-xl">
            <div className="flex items-center gap-2 mb-3">
              <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
                <Sliders className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-white">Curator Dual Split Simulator</h3>
                <p className="text-[11px] text-slate-400">Calculate passive tokens earned from your playlist audience</p>
              </div>
            </div>

            <div className="space-y-4 text-xs font-mono">
              {/* Split Ratio Slider */}
              <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
                <div className="flex justify-between items-center mb-1.5">
                  <span className="text-slate-400">Curator Split Ratio:</span>
                  <span className="text-amber-400 font-bold">{simSplit}% Curator / {100 - simSplit}% Listener</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="85"
                  step="5"
                  value={simSplit}
                  onChange={(e) => setSimSplit(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                  <span>20% (Listener Favored)</span>
                  <span>50% (Equal)</span>
                  <span>85% (Curator Favored)</span>
                </div>
              </div>

              {/* Audience Scale Sliders */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                  <div className="text-slate-400 mb-1">Active Listeners:</div>
                  <div className="text-base font-bold text-white mb-1">{simListeners} users</div>
                  <input
                    type="range"
                    min="1"
                    max="200"
                    value={simListeners}
                    onChange={(e) => setSimListeners(Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                </div>

                <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                  <div className="text-slate-400 mb-1">Daily Stream Hours:</div>
                  <div className="text-base font-bold text-white mb-1">{simHours} hours/day</div>
                  <input
                    type="range"
                    min="1"
                    max="12"
                    value={simHours}
                    onChange={(e) => setSimHours(Number(e.target.value))}
                    className="w-full accent-purple-500 cursor-pointer"
                  />
                </div>
              </div>

              {/* Simulation Result Box */}
              {(() => {
                const totalDailyMinutes = simListeners * simHours * 60;
                const totalDailyTokens = totalDailyMinutes * REWARD_RATE_PER_MINUTE;
                const curatorDaily = (totalDailyTokens * simSplit) / 100;
                const listenerIndividualDaily = (totalDailyTokens * (100 - simSplit)) / 100 / simListeners;
                const curatorMonthly = curatorDaily * 30;

                return (
                  <div className="p-4 rounded-xl bg-gradient-to-br from-amber-500/10 via-purple-500/10 to-slate-900 border border-amber-500/30 space-y-3">
                    <div className="text-slate-300 font-semibold flex items-center justify-between text-xs">
                      <span>Monthly Projected Yield:</span>
                      <span className="text-amber-300 font-bold text-sm">~{curatorMonthly.toLocaleString()} UTC</span>
                    </div>

                    <div className="space-y-1.5 text-[11px] text-slate-300">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Curator Daily Inflow:</span>
                        <strong className="text-amber-400">+{curatorDaily.toLocaleString()} UTC / day</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Each Listener Earns:</span>
                        <strong className="text-emerald-400">+{listenerIndividualDaily.toFixed(1)} UTC / day</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Total Stream Pool:</span>
                        <strong className="text-purple-300">{totalDailyTokens.toLocaleString()} UTC / day</strong>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-[10px] text-slate-400 space-y-1">
                      <div className="text-amber-300 font-semibold flex items-center gap-1">
                        <Zap className="w-3 h-3" />
                        <span>Purchasing Power of Earned Credits:</span>
                      </div>
                      <p>
                        With {curatorMonthly.toLocaleString()} UTC per month, you can afford{' '}
                        <strong className="text-slate-200">
                          {Math.floor(curatorMonthly / 60)} months of Byzantine Sentinel Pro
                        </strong>{' '}
                        or{' '}
                        <strong className="text-slate-200">
                          {Math.floor(curatorMonthly / 40) * 100} Circom ZK Proof generations
                        </strong>{' '}
                        in the Paid Apps marketplace!
                      </p>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Smart Contract Proof-of-Listen Details */}
          <div className="rounded-2xl border border-slate-800 bg-[#0b0f19] p-5 sm:p-6 shadow-xl space-y-3">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-purple-500/10 text-purple-400">
                <Music className="w-4 h-4" />
              </span>
              <h3 className="text-sm font-semibold text-white">How Proof-of-Listening Works</h3>
            </div>

            <div className="space-y-2.5 text-xs text-slate-300">
              <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 flex items-start gap-2.5">
                <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-mono text-[10px] flex-shrink-0 mt-0.5">
                  1
                </div>
                <div>
                  <strong className="text-white">Curator Registers Playlist</strong>: Supports Spotify or YouTube Music. Sets custom Dual Reward split ratio (e.g. 70% curator / 30% listener).
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 flex items-start gap-2.5">
                <div className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center font-mono text-[10px] flex-shrink-0 mt-0.5">
                  2
                </div>
                <div>
                  <strong className="text-white">Stream & Attention Attestation</strong>: The dApp stream heartbeat validates continuous playback without bot spamming, calculating real listening seconds.
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 flex items-start gap-2.5">
                <div className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center font-mono text-[10px] flex-shrink-0 mt-0.5">
                  3
                </div>
                <div>
                  <strong className="text-white">Dual Token Minting</strong>: Smart contract executes <code className="text-purple-300 bg-purple-950/60 px-1 py-0.5 rounded text-[10px]">recordStreamSession()</code>, crediting both parties instantly as non-transferable app credits.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* SECTION: PLAYLIST CATALOG & DISCOVERY STRIP               */}
      {/* ========================================================= */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold font-cinzel text-white flex items-center gap-2">
              <ListMusic className="w-5 h-5 text-emerald-400" />
              <span>Verified Spotify & YouTube Music Playlists</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose a playlist to stream, support the curator, and earn tokens simultaneously
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Platform Filter Buttons */}
            <div className="p-1 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-1 text-xs">
              <button
                onClick={() => setSelectedPlatformFilter('all')}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  selectedPlatformFilter === 'all'
                    ? 'bg-slate-700 text-white font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                All Platforms
              </button>
              <button
                onClick={() => setSelectedPlatformFilter('spotify')}
                className={`px-2.5 py-1 rounded-lg flex items-center gap-1 transition-all ${
                  selectedPlatformFilter === 'spotify'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Spotify
              </button>
              <button
                onClick={() => setSelectedPlatformFilter('youtube_music')}
                className={`px-2.5 py-1 rounded-lg flex items-center gap-1 transition-all ${
                  selectedPlatformFilter === 'youtube_music'
                    ? 'bg-red-500/20 text-red-300 border border-red-500/40 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-red-400" />
                YT Music
              </button>
            </div>

            {/* Genre filter buttons */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-1">
              {genres.map(g => (
                <button
                  key={g}
                  onClick={() => setSelectedGenre(g)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono capitalize transition-all whitespace-nowrap ${
                    selectedGenre === g
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Playlists Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredPlaylists.map(playlist => {
            const isSelected = selectedPlaylist?.id === playlist.id;
            const isYt = playlist.platform === 'youtube_music';

            return (
              <div
                key={playlist.id}
                className={`rounded-2xl border transition-all p-5 flex flex-col justify-between ${
                  isSelected
                    ? isYt
                      ? 'bg-gradient-to-b from-[#180d12] to-[#090d16] border-red-500/50 shadow-lg shadow-red-500/10 ring-1 ring-red-500/40'
                      : 'bg-gradient-to-b from-[#0f172a] to-[#090d16] border-emerald-500/50 shadow-lg shadow-emerald-500/10 ring-1 ring-emerald-500/40'
                    : 'bg-[#090d16] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-1.5">
                      {isYt ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-red-500/20 text-red-300 border border-red-500/40 font-bold">
                          YT Music
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                          Spotify
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700">
                        {playlist.genre.split('/')[0]}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30 font-semibold">
                      {playlist.curatorSplitPercent}% / {100 - playlist.curatorSplitPercent}%
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-white line-clamp-1">{playlist.name}</h4>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2 min-h-[32px]">
                    {playlist.description}
                  </p>

                  <div className="mt-4 pt-3 border-t border-slate-800/80 space-y-1.5 text-xs font-mono">
                    <div className="flex justify-between text-slate-400 text-[11px]">
                      <span>Curator:</span>
                      <span className="text-amber-300 font-semibold">{playlist.curatorName}</span>
                    </div>
                    <div className="flex justify-between text-slate-400 text-[11px]">
                      <span>Total Streams:</span>
                      <span className="text-slate-200">{playlist.totalStreams.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-slate-400 text-[11px]">
                      <span>Distributed:</span>
                      <span className="text-purple-300">{playlist.totalUtcDistributed.toLocaleString()} UTC</span>
                    </div>
                  </div>
                </div>

                <div className="mt-5">
                  <button
                    onClick={() => {
                      setSelectedPlaylist(playlist);
                      setIsStreaming(true);
                      window.scrollTo({ top: 380, behavior: 'smooth' });
                    }}
                    className={`w-full py-2.5 px-3 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      isSelected
                        ? isYt
                          ? 'bg-red-500 text-white hover:bg-red-400'
                          : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{isSelected ? 'Currently Playing' : 'Listen & Earn Tokens'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ========================================================= */}
      {/* SECTION: ON-CHAIN STREAM ATTESTATIONS LEDGER              */}
      {/* ========================================================= */}
      {(() => {
        // Compute streak analytics for sessions log
        const getSessionListenerStreak = (session: StreamSessionEvent) => {
          const prof = profiles.find(p => p.wallet.toLowerCase() === session.listenerWallet.toLowerCase());
          const streak = session.listenerStreakDays || prof?.listeningStreakDays || 0;
          const has7Badge = session.listenerHasSevenDayBadge || prof?.hasSevenDayStreakBadge || streak >= 7;
          const handle = session.listenerHandle || prof?.githubHandle || (session.listenerWallet.slice(0, 6) + '...' + session.listenerWallet.slice(-4));
          return { prof, streak, has7Badge, handle };
        };

        const totalSessions = streamSessions.length;
        const streak7SessionsCount = streamSessions.filter(s => getSessionListenerStreak(s).has7Badge || getSessionListenerStreak(s).streak >= 7).length;
        const activeStreakSessionsCount = streamSessions.filter(s => getSessionListenerStreak(s).streak >= 3).length;

        // Active listeners with streaks for the banner showcase
        const listenersWithStreaks = profiles
          .filter(p => (p.listeningStreakDays || 0) > 0)
          .sort((a, b) => (b.listeningStreakDays || 0) - (a.listeningStreakDays || 0));

        // Filter sessions by selected streak tab and search query
        const filteredSessions = streamSessions.filter(session => {
          const { prof, streak, has7Badge, handle } = getSessionListenerStreak(session);

          if (streakLogFilter === 'seven_day' && !has7Badge && streak < 7) {
            return false;
          }
          if (streakLogFilter === 'active' && streak < 3) {
            return false;
          }

          if (logSearchQuery.trim()) {
            const query = logSearchQuery.toLowerCase();
            const matchesQuery = 
              session.playlistName.toLowerCase().includes(query) ||
              session.curatorName.toLowerCase().includes(query) ||
              session.listenerWallet.toLowerCase().includes(query) ||
              handle.toLowerCase().includes(query) ||
              session.txHash.toLowerCase().includes(query);
            if (!matchesQuery) return false;
          }

          return true;
        });

        return (
          <div className="rounded-2xl border border-slate-800 bg-[#090d16] p-5 sm:p-6 shadow-xl space-y-5">
            {/* Ledger Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold font-cinzel text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Proof-of-Listening Attestations Ledger</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Immutable on-chain stream mint records & consecutive active listening streak tracking (Spotify & YouTube Music)
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs font-mono">
                <span className="text-slate-400">
                  Total Sessions: <strong className="text-emerald-400">{totalSessions}</strong>
                </span>
                <span className="text-slate-700">|</span>
                <span className="text-amber-400 font-semibold flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-orange-400 fill-orange-400" />
                  <span>7-Day Badge Sessions: {streak7SessionsCount}</span>
                </span>
              </div>
            </div>

            {/* ========================================================================= */}
            {/* CONSECUTIVE LISTENING STREAKS TRACKER BANNER & ACTIVE STREAKERS STRIP   */}
            {/* ========================================================================= */}
            <div className="p-4 sm:p-5 rounded-xl bg-gradient-to-r from-amber-950/25 via-slate-900 to-[#0b101c] border border-amber-500/30 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300">
                    <Flame className="w-4 h-4 text-orange-400 fill-orange-400 animate-pulse" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-xs sm:text-sm font-bold text-white font-cinzel">
                        Consecutive Listening Streak Engine
                      </h4>
                      <span className="px-2 py-0.2 rounded-full text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold">
                        7-Day Profile Badge Quest
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Stream daily to build your active listening streak. Reaching a verified <strong className="text-amber-300">7-day active listening streak</strong> unlocks the permanent soulbound badge on your profile!
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-mono text-slate-400 hidden md:inline">Badge Milestone:</span>
                  <div className="flex items-center gap-1 text-[11px] font-mono px-2.5 py-1 rounded-lg bg-slate-900 border border-amber-500/30 text-amber-300">
                    <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                    <span>7 Days = Profile Badge 🏅</span>
                  </div>
                </div>
              </div>

              {/* Active Listeners Streaks Showcase Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-1">
                {listenersWithStreaks.map(p => {
                  const sDays = p.listeningStreakDays || 0;
                  const hasBadge = p.hasSevenDayStreakBadge || sDays >= 7;

                  return (
                    <div
                      key={p.wallet}
                      onClick={() => setInspectedProfile(p)}
                      className={`p-2.5 rounded-xl border transition-all cursor-pointer hover:border-amber-400/60 ${
                        hasBadge
                          ? 'bg-gradient-to-b from-amber-500/15 to-slate-900/90 border-amber-500/40 shadow-sm shadow-amber-500/10'
                          : 'bg-slate-900/60 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 mb-1.5">
                        <span className="text-xs font-bold text-white font-mono truncate">
                          @{p.githubHandle}
                        </span>
                        <div className="flex items-center gap-1 shrink-0 font-mono text-xs font-bold text-amber-400">
                          <Flame className={`w-3.5 h-3.5 ${hasBadge ? 'text-orange-400 fill-orange-400' : 'text-amber-400'}`} />
                          <span>{sDays}d</span>
                        </div>
                      </div>

                      {/* 7-Segment Dot Indicator */}
                      <div className="flex items-center gap-1 my-1.5" title={`${sDays}/7 consecutive days completed`}>
                        {[1, 2, 3, 4, 5, 6, 7].map(d => (
                          <span
                            key={d}
                            className={`h-1.5 flex-1 rounded-full transition-all ${
                              sDays >= d
                                ? d === 7
                                  ? 'bg-amber-400 ring-1 ring-amber-300'
                                  : 'bg-emerald-400'
                                : 'bg-slate-800'
                            }`}
                          />
                        ))}
                      </div>

                      <div className="flex items-center justify-between text-[10px] font-mono mt-1">
                        {hasBadge ? (
                          <span className="text-amber-300 font-bold flex items-center gap-0.5">
                            <span>🏅 7-Day Badge</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">
                            {7 - sDays}d to Badge
                          </span>
                        )}
                        <span className="text-slate-500 hover:text-slate-300">View →</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Filter Buttons & Search */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setStreakLogFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-all ${
                    streakLogFilter === 'all'
                      ? 'bg-slate-700 text-white font-bold'
                      : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  All Sessions ({totalSessions})
                </button>
                <button
                  onClick={() => setStreakLogFilter('seven_day')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-all flex items-center gap-1.5 ${
                    streakLogFilter === 'seven_day'
                      ? 'bg-gradient-to-r from-amber-500/25 to-orange-500/25 text-amber-300 border border-amber-500/50 shadow-sm font-bold'
                      : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5 text-orange-400 fill-orange-400" />
                  <span>7-Day Badge Achievers ({streak7SessionsCount})</span>
                </button>
                <button
                  onClick={() => setStreakLogFilter('active')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-all flex items-center gap-1.5 ${
                    streakLogFilter === 'active'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold'
                      : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Active Streaks ≥3d ({activeStreakSessionsCount})</span>
                </button>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={logSearchQuery}
                  onChange={(e) => setLogSearchQuery(e.target.value)}
                  placeholder="Filter sessions by listener, curator, playlist..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>
            </div>

            {/* Sessions Table with Streak Indicator Column */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Session Hash</th>
                    <th className="py-2.5 px-3">Platform</th>
                    <th className="py-2.5 px-3">Playlist</th>
                    <th className="py-2.5 px-3">Curator</th>
                    <th className="py-2.5 px-3">Listener</th>
                    <th className="py-2.5 px-3 text-center">Consecutive Streak</th>
                    <th className="py-2.5 px-3">Duration</th>
                    <th className="py-2.5 px-3 text-right">Curator Earned</th>
                    <th className="py-2.5 px-3 text-right">Listener Earned</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-850">
                  {filteredSessions.map(session => {
                    const { prof, streak, has7Badge, handle } = getSessionListenerStreak(session);

                    return (
                      <tr key={session.id} className="hover:bg-slate-900/50 transition-colors">
                        <td className="py-2.5 px-3 font-mono text-slate-400">
                          <span className="text-indigo-400">{session.txHash.slice(0, 10)}...</span>
                        </td>
                        <td className="py-2.5 px-3">
                          {session.platform === 'youtube_music' ? (
                            <span className="px-2 py-0.5 rounded text-[10px] bg-red-500/20 text-red-300 border border-red-500/40">
                              YT Music
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                              Spotify
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-white font-medium max-w-[180px] truncate">
                          {session.playlistName}
                        </td>
                        <td className="py-2.5 px-3 text-amber-300">
                          {session.curatorName}
                        </td>
                        <td className="py-2.5 px-3">
                          <div 
                            className="cursor-pointer hover:text-amber-300 transition-colors flex items-center gap-1.5"
                            onClick={() => prof && setInspectedProfile(prof)}
                            title="Click to view participant profile & streak badges"
                          >
                            <span className="text-white font-semibold">@{handle}</span>
                            {has7Badge && (
                              <Flame className="w-3 h-3 text-orange-400 fill-orange-400" />
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {session.listenerWallet.slice(0, 6)}...{session.listenerWallet.slice(-4)}
                          </div>
                        </td>

                        {/* VISUAL INDICATOR: CONSECUTIVE LISTENING STREAK */}
                        <td className="py-2.5 px-3 text-center">
                          <div className="flex flex-col items-center justify-center">
                            <div className="flex items-center gap-1 font-bold text-xs">
                              <Flame className={`w-3.5 h-3.5 ${has7Badge ? 'text-orange-400 fill-orange-400' : 'text-amber-400'}`} />
                              <span className={has7Badge ? 'text-amber-300' : 'text-slate-300'}>
                                {streak}d Streak
                              </span>
                            </div>

                            {/* 7-Segment Dot Meter */}
                            <div className="flex items-center gap-0.5 my-1" title={`${streak}/7 days active streak`}>
                              {[1, 2, 3, 4, 5, 6, 7].map(d => (
                                <span
                                  key={d}
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    streak >= d
                                      ? d === 7
                                        ? 'bg-amber-400 ring-1 ring-amber-300'
                                        : 'bg-emerald-400'
                                      : 'bg-slate-700'
                                  }`}
                                />
                              ))}
                            </div>

                            {/* Badge Indicator on Milestone Hit */}
                            {has7Badge ? (
                              <button
                                onClick={() => prof && setInspectedProfile(prof)}
                                className="px-2 py-0.2 rounded-full text-[9px] font-bold font-mono bg-gradient-to-r from-amber-500/25 via-orange-500/25 to-red-500/25 text-amber-300 border border-amber-500/50 shadow-sm flex items-center gap-1 animate-pulse hover:bg-amber-500/30 transition-all cursor-pointer"
                                title="7-day streak achieved! Click to view profile badge."
                              >
                                <Flame className="w-2.5 h-2.5 text-orange-400 fill-orange-400" />
                                <span>7-Day Badge</span>
                              </button>
                            ) : (
                              <span className="text-[9px] text-slate-500 font-mono">
                                Day {streak}/7 ({7 - streak} to badge)
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-2.5 px-3 text-slate-300">
                          {Math.floor(session.streamDurationSeconds / 60)}m {session.streamDurationSeconds % 60}s
                        </td>
                        <td className="py-2.5 px-3 text-right text-amber-400 font-bold">
                          +{session.curatorTokens} UTC
                        </td>
                        <td className="py-2.5 px-3 text-right text-emerald-400 font-bold">
                          +{session.listenerTokens} UTC
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            Attested
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* ========================================================= */}
      {/* MODAL: REGISTER PLAYLIST (SPOTIFY & YOUTUBE MUSIC)        */}
      {/* ========================================================= */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0b0f19] border border-emerald-500/40 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Music className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold font-cinzel text-white">
                  Register Your Playlist on-Chain
                </h3>
              </div>
              <button
                onClick={() => setShowRegisterModal(false)}
                className="text-slate-400 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-300">
              Paste your public Spotify or YouTube Music playlist link. Whenever listeners stream your playlist in the dApp, you gain $UTC tokens and your audience earns their configured community share!
            </p>

            <form onSubmit={handleRegisterSubmit} className="space-y-4 text-xs">
              {/* Platform Selector */}
              <div>
                <label className="block text-slate-400 mb-1.5 font-medium">Select Platform *</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setNewPlatform('spotify')}
                    className={`p-3 rounded-xl border text-center transition-all ${
                      newPlatform === 'spotify'
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 font-bold shadow-md shadow-emerald-500/20'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    🟢 Spotify Playlist
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewPlatform('youtube_music')}
                    className={`p-3 rounded-xl border text-center transition-all ${
                      newPlatform === 'youtube_music'
                        ? 'bg-red-500/20 border-red-500 text-red-300 font-bold shadow-md shadow-red-500/20'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    🔴 YouTube Music
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Playlist Title *</label>
                <input
                  type="text"
                  required
                  placeholder={newPlatform === 'youtube_music' ? "e.g. Izzie's Synthwave Coding Pulse" : "e.g. Izzie's Ambient Nine Pillars Study Mix"}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500 font-sans"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">
                  {newPlatform === 'youtube_music' ? 'YouTube Music Playlist URL, Video URL, or List ID *' : 'Spotify Playlist URL or URI *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    newPlatform === 'youtube_music'
                      ? 'https://music.youtube.com/playlist?list=PLRBp0Fe2GpgnIh0HN-4628466572'
                      : 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M'
                  }
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500 font-mono text-[11px]"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">
                  {newPlatform === 'youtube_music'
                    ? 'Copy playlist or track link from YouTube Music / YouTube: Share → Copy link'
                    : 'Copy from Spotify app: Share → Copy link to playlist'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Genre / Mood</label>
                  <select
                    value={newGenre}
                    onChange={(e) => setNewGenre(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Lo-Fi & Study Beats">Lo-Fi & Study Beats</option>
                    <option value="Synthwave & Cyberpunk">Synthwave & Cyberpunk</option>
                    <option value="Ambient & Consciousness">Ambient & Consciousness</option>
                    <option value="Afro-Tech & House">Afro-Tech & House</option>
                    <option value="Hip Hop Focus & Flow">Hip Hop Focus & Flow</option>
                    <option value="Classical & Deep Work">Classical & Deep Work</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Curator Handle</label>
                  <input
                    type="text"
                    value={newCuratorName}
                    onChange={(e) => setNewCuratorName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Curator Receiving Wallet</label>
                <select
                  value={newCuratorWallet}
                  onChange={(e) => setNewCuratorWallet(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-emerald-500"
                >
                  {profiles.map(p => (
                    <option key={p.wallet} value={p.wallet}>
                      {p.githubHandle} ({p.wallet.slice(0, 8)}...{p.wallet.slice(-6)})
                    </option>
                  ))}
                </select>
              </div>

              {/* Split selection */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-slate-400 font-medium">Dual Token Split Ratio:</label>
                  <span className="font-bold text-amber-300 font-mono">
                    {newCuratorSplit}% Curator / {100 - newCuratorSplit}% Listener
                  </span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="85"
                  step="5"
                  value={newCuratorSplit}
                  onChange={(e) => setNewCuratorSplit(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Description (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="Describe your musical vibe, focus purpose, or dedication..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-white font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-red-500 hover:from-emerald-400 hover:to-red-400 text-slate-950 font-bold shadow-lg shadow-emerald-500/20 cursor-pointer"
                >
                  Register Playlist on-Chain
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 7-DAY ACTIVE LISTENING STREAK CELEBRATION MODAL           */}
      {/* ========================================================= */}
      {streakCelebration && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-gradient-to-b from-[#1c1206] via-[#100d16] to-[#080b12] border-2 border-amber-500/60 rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl text-center relative space-y-4 shadow-amber-500/20">
            <div className="w-16 h-16 rounded-2xl mx-auto bg-gradient-to-br from-amber-500/30 to-orange-500/20 border border-amber-400 flex items-center justify-center text-amber-300 shadow-xl shadow-orange-500/30">
              <Flame className="w-9 h-9 text-orange-400 fill-orange-400 animate-bounce" />
            </div>

            <div>
              <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase tracking-wider">
                Milestone Achievement Unlocked!
              </span>
              <h3 className="text-xl sm:text-2xl font-bold font-cinzel text-white mt-2">
                7-Day Listening Streak!
              </h3>
              <p className="text-xs text-amber-200/90 font-mono mt-1">
                @{streakCelebration.handle}
              </p>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Incredible dedication! You have streamed music for <strong className="text-amber-300">7 consecutive days</strong>. The official <strong className="text-amber-300">"🔥 7-Day Active Listening Streak"</strong> badge is now permanently activated on your profile!
            </p>

            {/* 7 Days Complete Track */}
            <div className="p-3 rounded-xl bg-slate-950/80 border border-amber-500/30">
              <div className="flex justify-between text-[11px] font-mono text-amber-300 mb-1.5 font-bold">
                <span>Streak Milestone:</span>
                <span>7 / 7 Days Complete 🏅</span>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {[1, 2, 3, 4, 5, 6, 7].map(d => (
                  <div key={d} className="p-1 rounded bg-amber-500/20 border border-amber-400/60 text-center text-amber-300 text-[10px] font-mono flex items-center justify-center">
                    <Flame className="w-3 h-3 text-orange-400 fill-orange-400" />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <button
                onClick={() => {
                  const prof = profiles.find(p => p.wallet.toLowerCase() === streakCelebration.wallet.toLowerCase());
                  setStreakCelebration(null);
                  if (prof) setInspectedProfile(prof);
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs shadow-lg shadow-orange-500/30 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Award className="w-4 h-4" />
                <span>View Badge on Profile</span>
              </button>
              <button
                onClick={() => setStreakCelebration(null)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition-colors cursor-pointer"
              >
                Keep Streaming
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* USER PROFILE DOSSIER MODAL                                */}
      {/* ========================================================= */}
      <UserProfileModal
        profile={inspectedProfile}
        onClose={() => setInspectedProfile(null)}
        onNavigateToApps={onNavigateToApps}
      />
    </div>
  );
};
