import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Wifi,
  Bluetooth,
  Radio,
  Users,
  Play,
  Pause,
  Plus,
  Headphones,
  Zap,
  RefreshCw,
  LogIn,
  Volume2,
  X,
  Check,
  PowerOff,
  Compass,
  MapPin,
  ExternalLink,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { auth, authFetch } from '../lib/firebase';
import type { MusicPlatform } from '../types/covenant';

export interface LiveChannelItem {
  id: number;
  channelCode: string;
  hostUserId: number;
  hostUid: string;
  hostName: string;
  title: string;
  genre: string;
  platform: MusicPlatform;
  playlistUrl: string;
  embedUrl: string;
  description: string;
  discoveryMode: 'wifi_network' | 'bluetooth' | 'both';
  networkSignature: string;
  networkLabel: string;
  bluetoothBeaconId: string | null;
  bluetoothDeviceName: string | null;
  isLive: boolean;
  isPlaying: boolean;
  currentTrackTitle: string;
  playbackPositionSec: number;
  curatorSplitPercent: number;
  activeListenerCount: number;
  peakListenerCount: number;
  totalUtcEarned: number;
  multiplier: number;
  hostRatePerMin: number;
  isSameWifiOrNetwork: boolean;
  isBluetoothNearby: boolean;
  listeners: Array<{ userId: number; displayName: string; connectionMode: string }>;
}

interface NearbyChannelHubProps {
  externalSelectedChannelId?: number | null;
  onClearExternalSelection?: () => void;
}

export const NearbyChannelHub: React.FC<NearbyChannelHubProps> = ({
  externalSelectedChannelId,
  onClearExternalSelection,
}) => {
  const { firebaseUser, dbUser, recentRewards, signIn, refreshProfile, applyUtcDelta } = useAuth();

  const [channels, setChannels] = useState<LiveChannelItem[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(true);
  const [channelsError, setChannelsError] = useState<string | null>(null);
  const [networkContext, setNetworkContext] = useState<{
    networkSignature: string;
    networkLabel: string;
    isCustomRoom: boolean;
  } | null>(null);

  // Wi-Fi / Network room key & Bluetooth pairing state
  const [customRoomKey, setCustomRoomKey] = useState('');
  const [appliedRoomKey, setAppliedRoomKey] = useState('');
  const [bluetoothStatus, setBluetoothStatus] = useState<string>('');
  const [pairedBluetoothDevice, setPairedBluetoothDevice] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [manualBeaconInput, setManualBeaconInput] = useState('');
  const [discoveryFilter, setDiscoveryFilter] = useState<'all' | 'wifi' | 'bluetooth'>('all');

  // Tuned-in channel state
  const [tunedChannelId, setTunedChannelId] = useState<number | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [wsError, setWsError] = useState<string | null>(null);
  const [liveFeedNote, setLiveFeedNote] = useState<string | null>(null);

  // Create Channel modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPlatform, setNewPlatform] = useState<MusicPlatform>('spotify');
  const [newPlaylistUrl, setNewPlaylistUrl] = useState('');
  const [newTrackTitle, setNewTrackTitle] = useState('');
  const [newGenre, setNewGenre] = useState('Ambient Lo-Fi');
  const [newDiscoveryMode, setNewDiscoveryMode] = useState<'both' | 'wifi_network' | 'bluetooth'>('both');
  const [newBeaconId, setNewBeaconId] = useState('');
  const [creatingChannel, setCreatingChannel] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Host track quick edit
  const [hostTrackDraft, setHostTrackDraft] = useState('');

  // Maps Grounding nearby Wi-Fi/listening venues
  const [venueQuery, setVenueQuery] = useState('Cafes and listening lounges with Wi-Fi near me');
  const [venueCoords, setVenueCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [venueLoading, setVenueLoading] = useState(false);
  const [venueError, setVenueError] = useState<string | null>(null);
  const [venueResult, setVenueResult] = useState<{
    text: string;
    mapSources: Array<{
      uri: string;
      title: string;
      placeAnswerSources?: { reviewSnippets?: string[] };
    }>;
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const tunedChannelIdRef = useRef<number | null>(null);
  tunedChannelIdRef.current = tunedChannelId;
  const dbUserRef = useRef(dbUser);
  dbUserRef.current = dbUser;
  const refreshProfileRef = useRef(refreshProfile);
  refreshProfileRef.current = refreshProfile;
  const channelsRef = useRef<LiveChannelItem[]>(channels);
  channelsRef.current = channels;

  const fetchChannels = useCallback(async () => {
    try {
      setChannelsError(null);
      const params = new URLSearchParams();
      if (appliedRoomKey.trim()) params.set('roomKey', appliedRoomKey.trim());
      if (pairedBluetoothDevice?.id) params.set('bluetoothBeaconId', pairedBluetoothDevice.id);

      const res = await fetch(`/api/channels?${params.toString()}`);
      if (!res.ok) throw new Error('Unable to load live channels right now.');
      const data = await res.json();
      setNetworkContext(data.networkContext || null);
      setChannels(Array.isArray(data.channels) ? data.channels : []);
    } catch (err) {
      console.error('Failed loading channels:', err);
      setChannelsError('Live channels are temporarily unavailable. Please retry in a moment.');
      // Still resolve local Wi-Fi / room zone cleanly
      try {
        const ctxParams = new URLSearchParams();
        if (appliedRoomKey.trim()) ctxParams.set('roomKey', appliedRoomKey.trim());
        const ctxRes = await fetch(`/api/channels/network-context?${ctxParams.toString()}`);
        if (ctxRes.ok) {
          setNetworkContext(await ctxRes.json());
        }
      } catch {
        // ignore network-context fallback error
      }
    } finally {
      setLoadingChannels(false);
    }
  }, [appliedRoomKey, pairedBluetoothDevice]);

  useEffect(() => {
    fetchChannels();
  }, [fetchChannels]);

  // WebSocket live connection for presence, playback sync, and UTC ticks
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/api/channels/ws`);
    wsRef.current = ws;

    ws.onopen = async () => {
      setWsConnected(true);
      setWsError(null);
      if (auth.currentUser) {
        try {
          const token = await auth.currentUser.getIdToken();
          ws.send(JSON.stringify({ type: 'auth', token }));
        } catch {
          // ignore if unauthenticated
        }
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'presence_update') {
          setChannels((prev) =>
            prev.map((ch) =>
              ch.id === msg.channelId
                ? {
                    ...ch,
                    activeListenerCount: msg.activeListenerCount,
                    multiplier: msg.multiplier,
                    hostRatePerMin: msg.hostRatePerMin,
                    listeners: msg.listeners || [],
                  }
                : ch
            )
          );
        } else if (msg.type === 'playback_sync') {
          setChannels((prev) =>
            prev.map((ch) =>
              ch.id === msg.channelId
                ? {
                    ...ch,
                    isPlaying: msg.isPlaying,
                    currentTrackTitle: msg.currentTrackTitle,
                    playbackPositionSec: msg.playbackPositionSec,
                    isLive: msg.isLive,
                  }
                : ch
            )
          );
        } else if (msg.type === 'channel_tick') {
          const target = channelsRef.current.find((c) => c.id === msg.channelId);
          const activeUser = dbUserRef.current;
          if (target && activeUser) {
            if (target.hostUserId === activeUser.id && msg.hostUtcAwarded > 0) {
              applyUtcDelta(msg.hostUtcAwarded, 'host');
              setLiveFeedNote(
                `+${msg.hostUtcAwarded.toFixed(2)} UTC earned from ${msg.activeListenerCount} live listener(s) (${msg.multiplier}x)`
              );
              refreshProfileRef.current().catch(() => undefined);
            } else if (tunedChannelIdRef.current === msg.channelId && msg.listenerUtcAwarded > 0) {
              applyUtcDelta(msg.listenerUtcAwarded, 'listener');
              refreshProfileRef.current().catch(() => undefined);
            }
          }
          setChannels((prev) =>
            prev.map((ch) =>
              ch.id === msg.channelId
                ? {
                    ...ch,
                    activeListenerCount: msg.activeListenerCount,
                    multiplier: msg.multiplier,
                    hostRatePerMin: msg.hostRatePerMin,
                    totalUtcEarned: Number(
                      (
                        ch.totalUtcEarned +
                        (msg.hostUtcAwarded || 0) +
                        (msg.listenerUtcAwarded || 0) * (msg.activeListenerCount || 0)
                      ).toFixed(4)
                    ),
                  }
                : ch
            )
          );
        } else if (msg.type === 'error') {
          setWsError(msg.message || 'Live channel sync error.');
        }
      } catch (err) {
        console.error('Channel WS parse error:', err);
      }
    };

    ws.onclose = () => {
      setWsConnected(false);
    };

    return () => {
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
      wsRef.current = null;
    };
  }, [firebaseUser?.uid, applyUtcDelta]);

  // Re-authenticate socket when Firebase user signs in after socket already opened
  useEffect(() => {
    const syncAuth = async () => {
      if (firebaseUser && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        const token = await firebaseUser.getIdToken();
        wsRef.current.send(JSON.stringify({ type: 'auth', token }));
      }
    };
    syncAuth();
  }, [firebaseUser]);

  const handleTuneIn = async (channel: LiveChannelItem) => {
    if (!firebaseUser) {
      await signIn();
      return;
    }
    setWsError(null);
    const connectionMode =
      channel.isBluetoothNearby || discoveryFilter === 'bluetooth' ? 'bluetooth' : 'wifi_network';

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      const token = await firebaseUser.getIdToken();
      wsRef.current.send(JSON.stringify({ type: 'auth', token }));
      wsRef.current.send(
        JSON.stringify({
          type: 'join_channel',
          channelId: channel.id,
          connectionMode,
        })
      );
      setTunedChannelId(channel.id);
    } else {
      setWsError('Live sync connection is reconnecting. Try again in a moment.');
    }
  };

  useEffect(() => {
    if (externalSelectedChannelId && channels.length > 0) {
      const target = channels.find((c) => c.id === externalSelectedChannelId);
      if (target) {
        handleTuneIn(target);
        onClearExternalSelection?.();
      }
    }
  }, [externalSelectedChannelId, channels]);

  const handleLeaveChannel = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && tunedChannelId) {
      wsRef.current.send(JSON.stringify({ type: 'leave_channel', channelId: tunedChannelId }));
    }
    setTunedChannelId(null);
  };

  const handleScanBluetooth = async () => {
    const nav = navigator as any;
    if (!nav.bluetooth || typeof nav.bluetooth.requestDevice !== 'function') {
      setBluetoothStatus(
        'Web Bluetooth scanner requires HTTPS/supported Chromium. Enter a Bluetooth Beacon ID below to pair manually.'
      );
      return;
    }
    try {
      setBluetoothStatus('Scanning for nearby Bluetooth audio devices...');
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
      });
      const devId = (device?.id || device?.name || 'BT-DEVICE').slice(0, 48);
      const devName = device?.name || `Bluetooth Device (${devId.slice(0, 6)})`;
      setPairedBluetoothDevice({ id: devId, name: devName });
      setNewBeaconId(devId);
      setBluetoothStatus(`Paired nearby Bluetooth device: ${devName}`);
    } catch (err: any) {
      setBluetoothStatus(
        err?.name === 'NotFoundError'
          ? 'No Bluetooth device selected. You can enter a shared Beacon ID below.'
          : err?.message || 'Bluetooth scan unavailable; use a shared Beacon ID below.'
      );
    }
  };

  const handleApplyManualBeacon = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualBeaconInput.trim();
    if (!trimmed) return;
    setPairedBluetoothDevice({ id: trimmed, name: `Beacon ${trimmed}` });
    setNewBeaconId(trimmed);
    setBluetoothStatus(`Listening for Bluetooth beacon: ${trimmed}`);
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      await signIn();
      return;
    }
    try {
      setCreatingChannel(true);
      setCreateError(null);
      const res = await authFetch('/api/channels', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle,
          genre: newGenre,
          platform: newPlatform,
          playlistUrl: newPlaylistUrl,
          discoveryMode: newDiscoveryMode,
          roomKey: appliedRoomKey || undefined,
          bluetoothBeaconId: newBeaconId.trim() || pairedBluetoothDevice?.id || undefined,
          bluetoothDeviceName: pairedBluetoothDevice?.name || undefined,
          currentTrackTitle: newTrackTitle.trim() || newTitle.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not start channel broadcast');
      }
      setShowCreateModal(false);
      setNewTitle('');
      setNewPlaylistUrl('');
      setNewTrackTitle('');
      await fetchChannels();
      await refreshProfile();
      if (data.channel?.id) {
        setTunedChannelId(data.channel.id);
      }
    } catch (err: any) {
      setCreateError(err.message || 'Failed creating live channel');
    } finally {
      setCreatingChannel(false);
    }
  };

  const handleHostPlaybackControl = async (
    channel: LiveChannelItem,
    updates: { isPlaying?: boolean; currentTrackTitle?: string; isLive?: boolean }
  ) => {
    try {
      const res = await authFetch(`/api/channels/${channel.id}/playback`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        await fetchChannels();
        if (updates.isLive === false && tunedChannelId === channel.id) {
          setTunedChannelId(null);
        }
      }
    } catch (err) {
      console.error('Playback update error:', err);
    }
  };

  const handleLocateForVenues = () => {
    if (!navigator.geolocation) {
      setVenueError('Geolocation is unavailable in this browser.');
      return;
    }
    setVenueError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => setVenueCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setVenueError('Location permission denied. Specify a neighborhood or city in your search instead.')
    );
  };

  const handleSearchNearbyVenues = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!venueQuery.trim()) return;
    try {
      setVenueLoading(true);
      setVenueError(null);
      const res = await fetch('/api/gemini/maps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: venueQuery.trim(),
          ...(venueCoords ? { lat: venueCoords.lat, lng: venueCoords.lng } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to look up nearby venues');
      setVenueResult(data);
    } catch (err: any) {
      setVenueError(err.message || 'Failed searching nearby spots');
    } finally {
      setVenueLoading(false);
    }
  };

  const visibleChannels = channels.filter((ch) => {
    if (discoveryFilter === 'wifi') return ch.isSameWifiOrNetwork || ch.discoveryMode !== 'bluetooth';
    if (discoveryFilter === 'bluetooth') return ch.isBluetoothNearby || Boolean(ch.bluetoothBeaconId);
    return true;
  });

  const activeTunedChannel = channels.find((c) => c.id === tunedChannelId) || null;
  const myHostedChannels = dbUser ? channels.filter((c) => c.hostUserId === dbUser.id) : [];

  return (
    <div className="space-y-6">
      {/* Live Wi-Fi / Network & Bluetooth Channel Header */}
      <div className="rounded-2xl border border-slate-800 bg-[#0b101d] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <Radio className="w-5 h-5 text-emerald-400" />
              <h2 className="text-lg sm:text-xl font-bold font-cinzel text-white">
                Same Wi-Fi, Network &amp; Bluetooth Live Channels
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-3xl">
              Broadcast your active playlist to nearby listeners on the same Wi-Fi, shared network room, or Bluetooth beacon. Every concurrent listener scales your UTC earning multiplier automatically.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!firebaseUser ? (
              <button
                type="button"
                onClick={signIn}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-emerald-400" />
                <span>Sign In to Broadcast &amp; Earn</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Go Live with Playlist</span>
              </button>
            )}
          </div>
        </div>

        {/* Proximity & Multiplier Strip */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Wi-Fi / Network & Bluetooth Controls */}
          <div className="lg:col-span-8 p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-300 font-mono">
                <Wifi className="w-4 h-4 text-emerald-400" />
                <span>
                  Network Zone:{' '}
                  <strong className="text-white">{networkContext?.networkLabel || 'Detecting...'}</strong>
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-400 tabular-nums">
                  {wsConnected ? 'Live Sync Ready' : 'Connecting...'}
                </span>
              </div>

              <button
                type="button"
                onClick={fetchChannels}
                className="text-xs font-mono text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Refresh</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Custom Wi-Fi / Network Room Key */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customRoomKey}
                  onChange={(e) => setCustomRoomKey(e.target.value)}
                  placeholder="Optional shared Wi-Fi / room key..."
                  className="flex-1 bg-slate-900 border border-slate-700 focus:border-emerald-500 rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none font-mono"
                />
                <button
                  type="button"
                  onClick={() => setAppliedRoomKey(customRoomKey.trim())}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-medium whitespace-nowrap cursor-pointer"
                >
                  Join Net
                </button>
              </div>

              {/* Bluetooth Scan or Beacon Pairing */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleScanBluetooth}
                  className="px-3 py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-blue-300 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Bluetooth className="w-3.5 h-3.5" />
                  <span>Scan Bluetooth</span>
                </button>
                <form onSubmit={handleApplyManualBeacon} className="flex-1 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={manualBeaconInput}
                    onChange={(e) => setManualBeaconInput(e.target.value)}
                    placeholder="Or BLE beacon ID..."
                    className="w-full bg-slate-900 border border-slate-700 focus:border-blue-400 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none font-mono"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                  >
                    Pair
                  </button>
                </form>
              </div>
            </div>

            {bluetoothStatus && (
              <div className="text-[11px] font-mono text-blue-300 flex items-center justify-between">
                <span>{bluetoothStatus}</span>
                {pairedBluetoothDevice && (
                  <button
                    type="button"
                    onClick={() => {
                      setPairedBluetoothDevice(null);
                      setBluetoothStatus('');
                    }}
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Account UTC Balance & Crowd Multiplier Rate Card */}
          <div className="lg:col-span-4 p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span>Your Live Channel Wallet</span>
              {dbUser && (
                <span className="text-emerald-400 tabular-nums font-semibold">
                  {dbUser.utcBalance.toFixed(2)} UTC
                </span>
              )}
            </div>
            <div className="mt-2 space-y-1 text-xs font-mono tabular-nums">
              <div className="flex justify-between text-slate-300">
                <span>1 Listener (1.00x):</span>
                <span className="text-amber-300">1.20 UTC/min</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>3 Listeners (1.50x):</span>
                <span className="text-amber-300">5.40 UTC/min</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>5 Listeners (2.00x):</span>
                <span className="text-emerald-300 font-semibold">12.00 UTC/min</span>
              </div>
            </div>
            {liveFeedNote && (
              <div className="mt-2 text-[11px] font-mono text-emerald-400 truncate">
                {liveFeedNote}
              </div>
            )}
          </div>
        </div>

        {wsError && (
          <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs">
            {wsError}
          </div>
        )}

        {channelsError && (
          <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-500/40 text-amber-200 text-xs flex items-center justify-between gap-3">
            <span>{channelsError}</span>
            <button
              type="button"
              onClick={fetchChannels}
              className="px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 font-semibold shrink-0 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Active Tuned-In Player Bar (Synchronized) */}
        {activeTunedChannel && (
          <div className="rounded-xl border border-emerald-500/40 bg-slate-950/90 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
                  <Volume2 className="w-4 h-4" />
                  <span>
                    Tuned In · {activeTunedChannel.hostName} · {activeTunedChannel.networkLabel}
                  </span>
                  <span>·</span>
                  <span className="tabular-nums">
                    {activeTunedChannel.activeListenerCount} Listening ({activeTunedChannel.multiplier}x)
                  </span>
                </div>
                <h3 className="text-base font-bold text-white mt-1">
                  {activeTunedChannel.title} —{' '}
                  <span className="text-amber-300 font-medium">{activeTunedChannel.currentTrackTitle}</span>
                </h3>
              </div>

              <div className="flex items-center gap-2">
                {dbUser && activeTunedChannel.hostUserId === dbUser.id && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        handleHostPlaybackControl(activeTunedChannel, {
                          isPlaying: !activeTunedChannel.isPlaying,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                    >
                      {activeTunedChannel.isPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5 text-amber-400" />
                          <span>Pause Room</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Resume Room</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleHostPlaybackControl(activeTunedChannel, { isLive: false })}
                      className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-medium flex items-center gap-1 cursor-pointer"
                    >
                      <PowerOff className="w-3.5 h-3.5" />
                      <span>End</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleLeaveChannel}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium cursor-pointer"
                >
                  Leave Channel
                </button>
              </div>
            </div>

            {dbUser && activeTunedChannel.hostUserId === dbUser.id && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={hostTrackDraft}
                  onChange={(e) => setHostTrackDraft(e.target.value)}
                  placeholder="Update currently playing track title for all listeners..."
                  className="flex-1 min-w-[220px] bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (hostTrackDraft.trim()) {
                      handleHostPlaybackControl(activeTunedChannel, {
                        currentTrackTitle: hostTrackDraft.trim(),
                      });
                      setHostTrackDraft('');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs cursor-pointer"
                >
                  Sync Track
                </button>
              </div>
            )}

            <div className="rounded-xl overflow-hidden border border-slate-800 bg-black h-[220px] sm:h-[260px]">
              <iframe
                title={`Channel Player - ${activeTunedChannel.title}`}
                src={activeTunedChannel.embedUrl}
                width="100%"
                height="100%"
                className="w-full h-full border-0"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
              <span>
                Status: {activeTunedChannel.isPlaying ? 'Host Playing · UTC Accruing Every 10s' : 'Host Paused'}
              </span>
              <span className="tabular-nums text-amber-300">
                Channel Rate: {activeTunedChannel.hostRatePerMin.toFixed(2)} UTC/min · Total Earned:{' '}
                {activeTunedChannel.totalUtcEarned.toFixed(2)} UTC
              </span>
            </div>
          </div>
        )}

        {/* Filter Bar & Live Channels Grid */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono">
            <button
              type="button"
              onClick={() => setDiscoveryFilter('all')}
              className={`px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                discoveryFilter === 'all'
                  ? 'bg-slate-800 border-slate-600 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              All Channels ({channels.length})
            </button>
            <button
              type="button"
              onClick={() => setDiscoveryFilter('wifi')}
              className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-colors cursor-pointer ${
                discoveryFilter === 'wifi'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Wifi className="w-3.5 h-3.5" />
              <span>Same Wi-Fi / Network</span>
            </button>
            <button
              type="button"
              onClick={() => setDiscoveryFilter('bluetooth')}
              className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-colors cursor-pointer ${
                discoveryFilter === 'bluetooth'
                  ? 'bg-blue-500/15 border-blue-500/40 text-blue-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Bluetooth className="w-3.5 h-3.5" />
              <span>Bluetooth Nearby</span>
            </button>
          </div>

          {myHostedChannels.length > 0 && (
            <span className="text-xs font-mono text-amber-300 tabular-nums">
              You host {myHostedChannels.length} live channel(s)
            </span>
          )}
        </div>

        {loadingChannels ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="h-44 rounded-xl bg-slate-900/50 border border-slate-800 animate-pulse" />
            ))}
          </div>
        ) : visibleChannels.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/60 p-8 text-center space-y-3">
            <Headphones className="w-8 h-8 text-slate-500 mx-auto" />
            <div>
              <h4 className="text-sm font-semibold text-white">No live channels on this Wi-Fi or Bluetooth beacon yet</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                Start broadcasting your Spotify or YouTube Music playlist so friends on the same network or Bluetooth can tune in and multiply your UTC rewards.
              </p>
            </div>
            <button
              type="button"
              onClick={() => (firebaseUser ? setShowCreateModal(true) : signIn())}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{firebaseUser ? 'Broadcast First Channel' : 'Sign In & Broadcast'}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleChannels.map((ch) => {
              const isTuned = tunedChannelId === ch.id;
              const isHost = Boolean(dbUser && ch.hostUserId === dbUser.id);
              return (
                <div
                  key={ch.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                    isTuned
                      ? 'bg-emerald-950/20 border-emerald-500/60'
                      : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                      <span className="truncate">
                        {ch.channelCode} · {ch.platform === 'youtube_music' ? 'YT Music' : 'Spotify'}
                        {ch.isSameWifiOrNetwork ? ' · Same Wi-Fi' : ''}
                        {ch.isBluetoothNearby ? ' · Bluetooth' : ''}
                      </span>
                      <span className="text-emerald-400 font-semibold tabular-nums shrink-0">
                        {ch.multiplier.toFixed(2)}x
                      </span>
                    </div>

                    <div>
                      <h4 className="text-sm font-bold text-white line-clamp-1">{ch.title}</h4>
                      <p className="text-xs text-amber-300/90 mt-0.5 line-clamp-1">
                        Now Playing: {ch.currentTrackTitle}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                        Host: {ch.hostName} · {ch.networkLabel}
                        {ch.bluetoothBeaconId ? ` · BLE ${ch.bluetoothBeaconId}` : ''}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-slate-300 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{ch.activeListenerCount} listening</span>
                      </span>
                      <span className="text-purple-300">
                        {ch.hostRatePerMin.toFixed(2)} UTC/min
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => (isTuned ? handleLeaveChannel() : handleTuneIn(ch))}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        isTuned
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-white'
                      }`}
                    >
                      <Headphones className="w-3.5 h-3.5" />
                      <span>{isTuned ? 'Tuned In' : isHost ? 'Open My Room' : 'Listen In'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Recent Real Crowd Payouts */}
        {firebaseUser && recentRewards.length > 0 && (
          <div className="pt-4 border-t border-slate-800/80">
            <h4 className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2">
              Recent Crowd-Scaled UTC Payouts
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-500 text-[10px] uppercase">
                    <th className="py-2 pr-3">Channel</th>
                    <th className="py-2 px-3">Role</th>
                    <th className="py-2 px-3 text-right">Listeners</th>
                    <th className="py-2 px-3 text-right">Multiplier</th>
                    <th className="py-2 pl-3 text-right">UTC Credited</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {recentRewards.slice(0, 5).map((rw) => (
                    <tr key={rw.id} className="hover:bg-slate-900/40">
                      <td className="py-2 pr-3 text-slate-200 truncate max-w-[200px]">{rw.channelTitle}</td>
                      <td className="py-2 px-3 text-slate-400 capitalize">{rw.role}</td>
                      <td className="py-2 px-3 text-right text-slate-300">{rw.concurrentListeners}</td>
                      <td className="py-2 px-3 text-right text-amber-300">{rw.multiplier.toFixed(2)}x</td>
                      <td className="py-2 pl-3 text-right text-emerald-400 font-semibold">
                        +{rw.utcAmount.toFixed(3)} UTC
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Nearby Listening Spots & Wi-Fi Hubs (Google Maps Grounding) */}
      <div className="rounded-2xl border border-slate-800 bg-[#0b101d] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold font-cinzel text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-amber-400" />
              <span>Nearby Wi-Fi Listening Spots &amp; Music Venues</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Find nearby coffee shops, acoustic lounges, and community spaces using live Google Maps grounding where listeners share a network.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLocateForVenues}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {venueCoords
                ? `GPS Attached (${venueCoords.lat.toFixed(2)}, ${venueCoords.lng.toFixed(2)})`
                : 'Attach GPS'}
            </span>
          </button>
        </div>

        <form onSubmit={handleSearchNearbyVenues} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={venueQuery}
            onChange={(e) => setVenueQuery(e.target.value)}
            placeholder="Search nearby listening bars, cafes with Wi-Fi, record stores..."
            className="flex-1 bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-xl px-4 py-2 text-xs sm:text-sm text-slate-100 focus:outline-none"
          />
          <button
            type="submit"
            disabled={venueLoading}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50 cursor-pointer"
          >
            {venueLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <MapPin className="w-3.5 h-3.5" />}
            <span>{venueLoading ? 'Searching...' : 'Find Spots'}</span>
          </button>
        </form>

        {venueError && (
          <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs">
            {venueError}
          </div>
        )}

        {venueResult && (
          <div className="space-y-3 pt-1">
            {venueResult.mapSources && venueResult.mapSources.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {venueResult.mapSources.map((place, idx) => (
                  <a
                    key={idx}
                    href={
                      place.uri ||
                      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.title)}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3.5 rounded-xl bg-slate-950 hover:bg-slate-900 border border-slate-800 hover:border-amber-500/40 flex flex-col justify-between gap-2 transition-colors group"
                  >
                    <div>
                      <div className="font-semibold text-xs text-white group-hover:text-amber-300 flex items-center justify-between gap-2">
                        <span className="truncate">{place.title}</span>
                        <ExternalLink className="w-3 h-3 text-slate-500 shrink-0" />
                      </div>
                      {place.placeAnswerSources?.reviewSnippets?.[0] && (
                        <p className="text-[11px] text-slate-400 mt-1 line-clamp-2 italic">
                          "{place.placeAnswerSources.reviewSnippets[0]}"
                        </p>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-amber-400 flex items-center gap-1">
                      <span>Open in Google Maps</span>
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  </a>
                ))}
              </div>
            )}

            <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
              {venueResult.text}
            </div>
          </div>
        )}
      </div>

      {/* Create / Go Live Channel Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0b0f19] border border-emerald-500/40 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Radio className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold font-cinzel text-white">
                  Broadcast Your Playlist Channel
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createError && (
              <div className="p-2.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-rose-300 text-xs">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateChannel} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setNewPlatform('spotify')}
                  className={`p-2.5 rounded-xl border font-semibold cursor-pointer ${
                    newPlatform === 'spotify'
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  Spotify Playlist
                </button>
                <button
                  type="button"
                  onClick={() => setNewPlatform('youtube_music')}
                  className={`p-2.5 rounded-xl border font-semibold cursor-pointer ${
                    newPlatform === 'youtube_music'
                      ? 'bg-red-500/20 border-red-500 text-red-300'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  YouTube Music
                </button>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Channel Name *</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Studio Wi-Fi Late Night Beats"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Spotify or YouTube Music Playlist URL *</label>
                <input
                  type="text"
                  required
                  value={newPlaylistUrl}
                  onChange={(e) => setNewPlaylistUrl(e.target.value)}
                  placeholder="https://open.spotify.com/playlist/..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono text-[11px] focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Current Track Title</label>
                  <input
                    type="text"
                    value={newTrackTitle}
                    onChange={(e) => setNewTrackTitle(e.target.value)}
                    placeholder="Opening track..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Genre</label>
                  <input
                    type="text"
                    value={newGenre}
                    onChange={(e) => setNewGenre(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Proximity Mode</label>
                  <select
                    value={newDiscoveryMode}
                    onChange={(e) => setNewDiscoveryMode(e.target.value as any)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="both">Wi-Fi / Network + Bluetooth</option>
                    <option value="wifi_network">Same Wi-Fi / Network Only</option>
                    <option value="bluetooth">Bluetooth Nearby Only</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Bluetooth Beacon ID (Optional)</label>
                  <input
                    type="text"
                    value={newBeaconId}
                    onChange={(e) => setNewBeaconId(e.target.value)}
                    placeholder="e.g. BLE-STUDIO-01"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-blue-400"
                  />
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 text-[11px] text-slate-400">
                Network zone: <strong className="text-emerald-400">{networkContext?.networkLabel || 'Local Wi-Fi'}</strong>. Everyone on this same Wi-Fi/network or paired Bluetooth beacon will discover your channel and scale your UTC earnings.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingChannel}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {creatingChannel ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{creatingChannel ? 'Starting...' : 'Start Live Channel'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
