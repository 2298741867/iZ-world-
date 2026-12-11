import React, { useState, useRef, useEffect } from 'react';
import { 
  Sparkles, Mic, MicOff, Search, MapPin, Volume2, 
  RefreshCw, Check, Copy, ExternalLink, Play, Square, MessageSquare, 
  Globe, Radio, Compass, ArrowRight, ShieldCheck, FileAudio, AlertCircle, Send, Code2
} from 'lucide-react';
import { useAiAgent } from '../context/AiAgentContext';
import { ColabSimulationSuite } from './ColabSimulationSuite';
import { Contribution, ContractEvent } from '../types/covenant';

interface AiIntelligenceSuiteTabProps {
  onAddContribution?: (contribution: Contribution) => void;
  onAddEvent?: (event: ContractEvent) => void;
  onNavigateToRound?: () => void;
}

export const AiIntelligenceSuiteTab: React.FC<AiIntelligenceSuiteTabProps> = ({
  onAddContribution,
  onAddEvent,
  onNavigateToRound
}) => {
  const [activeFeature, setActiveFeature] = useState<'voice' | 'transcribe' | 'search' | 'maps' | 'colab'>('voice');

  // ==========================================================================
  // 1. GLOBAL LIVE VOICE CONVERSATION STATE (gemini-3.8-live)
  // Shared across the entire ecosystem so it persists across all tabs!
  // ==========================================================================
  const {
    isVoiceConnected,
    isVoiceConnecting,
    isMicMuted,
    liveTranscript,
    voiceStatusText,
    voiceError,
    startVoiceSession,
    stopVoiceSession,
    toggleMute,
    sendCompanionTextMessage,
  } = useAiAgent();

  const [tabQuestionInput, setTabQuestionInput] = useState('');
  const [isSendingTabQuestion, setIsSendingTabQuestion] = useState(false);

  const handleSendTabQuestion = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!tabQuestionInput.trim() || isSendingTabQuestion) return;
    const q = tabQuestionInput;
    setTabQuestionInput('');
    setIsSendingTabQuestion(true);
    await sendCompanionTextMessage(q);
    setIsSendingTabQuestion(false);
  };

  // ==========================================================================
  // 2. AUDIO TRANSCRIPTION STATE (gemini-3.5-transcribe)
  // ==========================================================================
  const [isRecording, setIsRecording] = useState(false);
  const [recordDuration, setRecordDuration] = useState(0);
  const [recordedAudioBlob, setRecordedAudioBlob] = useState<Blob | null>(null);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcribedText, setTranscribedText] = useState<string>('');
  const [transcribeError, setTranscribeError] = useState<string | null>(null);
  const [copiedTranscribe, setCopiedTranscribe] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordedAudioUrlRef = useRef<string | null>(null);

  useEffect(() => {
    recordedAudioUrlRef.current = recordedAudioUrl;
  }, [recordedAudioUrl]);

  // Clean up mic stream, timers, and object URLs on unmount
  useEffect(() => {
    return () => {
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach(track => track.stop());
      }
      if (recordedAudioUrlRef.current) {
        URL.revokeObjectURL(recordedAudioUrlRef.current);
      }
    };
  }, []);

  const parseJsonSafe = async (response: Response) => {
    const raw = await response.text();
    try {
      return raw ? JSON.parse(raw) : {};
    } catch {
      return { error: raw || `Request failed with status ${response.status}` };
    }
  };

  const getSupportedAudioMimeType = (): string => {
    if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
      return 'audio/webm';
    }
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg;codecs=opus',
    ];
    for (const mime of candidates) {
      if (MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    }
    return '';
  };

  const startAudioRecording = async () => {
    try {
      setTranscribeError(null);
      setTranscribedText('');
      setRecordedAudioBlob(null);
      if (recordedAudioUrlRef.current) {
        URL.revokeObjectURL(recordedAudioUrlRef.current);
      }
      setRecordedAudioUrl(null);
      audioChunksRef.current = [];
      setRecordDuration(0);

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const supportedMime = getSupportedAudioMimeType();
      const mediaRecorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const finalMime = mediaRecorder.mimeType || supportedMime || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: finalMime });
        setRecordedAudioBlob(audioBlob);
        setRecordedAudioUrl(URL.createObjectURL(audioBlob));
        stream.getTracks().forEach(track => track.stop());
        micStreamRef.current = null;
      };

      mediaRecorder.start(250);
      setIsRecording(true);

      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      recordTimerRef.current = setInterval(() => {
        setRecordDuration(prev => prev + 1);
      }, 1000);
    } catch (err: any) {
      setTranscribeError(err.message || 'Microphone access denied or unsupported.');
    }
  };

  const stopAudioRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
    }
  };

  const handleTranscribeAudio = async () => {
    if (!recordedAudioBlob) return;

    try {
      setIsTranscribing(true);
      setTranscribeError(null);

      // Convert Blob to base64 cleanly inside try/catch so errors are never unhandled
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          const encoded = result.split(',')[1];
          if (!encoded) {
            reject(new Error('Failed to encode recorded audio.'));
            return;
          }
          resolve(encoded);
        };
        reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
        reader.readAsDataURL(recordedAudioBlob);
      });

      const cleanMimeType = (recordedAudioBlob.type || 'audio/webm').split(';')[0];

      const response = await fetch('/api/gemini/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          base64Audio: base64Data,
          mimeType: cleanMimeType,
        }),
      });

      const data = await parseJsonSafe(response);

      if (!response.ok) {
        throw new Error(data.error || 'Transcription failed');
      }

      setTranscribedText(data.text || '');
    } catch (err: any) {
      setTranscribeError(err.message || 'Error executing transcription');
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleCopyTranscription = () => {
    if (!transcribedText) return;
    navigator.clipboard.writeText(transcribedText);
    setCopiedTranscribe(true);
    setTimeout(() => setCopiedTranscribe(false), 2000);
  };

  // ==========================================================================
  // 3. GOOGLE SEARCH GROUNDING STATE (gemini-4-hydrogen with googleSearch tool)
  // ==========================================================================
  const [searchPrompt, setSearchPrompt] = useState('What are the latest breakthroughs in zero-knowledge federated learning and differential privacy?');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<{
    text: string;
    webSources: { uri: string; title: string }[];
    grounded?: boolean;
    quotaFallback?: boolean;
    notice?: string;
  } | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const handleExecuteSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchPrompt.trim()) return;

    try {
      setIsSearching(true);
      setSearchError(null);

      const response = await fetch('/api/gemini/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: searchPrompt }),
      });

      const data = await parseJsonSafe(response);

      if (!response.ok) {
        throw new Error(data.error || 'Google Search Grounding failed');
      }

      setSearchResults(data);
    } catch (err: any) {
      setSearchError(err.message || 'Error running search grounding');
    } finally {
      setIsSearching(false);
    }
  };

  // ==========================================================================
  // 4. GOOGLE MAPS GROUNDING STATE (gemini-4-hydrogen with googleMaps tool)
  // ==========================================================================
  const [mapsPrompt, setMapsPrompt] = useState('Find prominent artificial intelligence research laboratories, universities, and confidential computing centers in California');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [isQueryingMaps, setIsQueryingMaps] = useState(false);
  const [mapsResults, setMapsResults] = useState<{
    text: string;
    mapSources: { uri: string; title: string; placeAnswerSources?: any }[];
    grounded?: boolean;
    quotaFallback?: boolean;
    notice?: string;
  } | null>(null);
  const [mapsError, setMapsError] = useState<string | null>(null);

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setMapsError('Geolocation is not supported by your browser environment.');
      return;
    }
    setMapsError(null);
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude
        });
        setIsLocating(false);
      },
      (err) => {
        setIsLocating(false);
        if (err.code === 1 /* PERMISSION_DENIED */) {
          setMapsError('Location permission was blocked or denied by your browser. You can still search any city or place below, or click a preset location button.');
        } else if (err.code === 2 /* POSITION_UNAVAILABLE */) {
          setMapsError('Position unavailable. You can search directly or pick a preset hub.');
        } else if (err.code === 3 /* TIMEOUT */) {
          setMapsError('Location request timed out. Please try again or search directly.');
        } else {
          setMapsError(`Location access: ${err.message}`);
        }
      },
      { timeout: 8000, enableHighAccuracy: false }
    );
  };

  const handleExecuteMapsQuery = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!mapsPrompt.trim()) return;

    try {
      setIsQueryingMaps(true);
      setMapsError(null);

      const payload: any = { prompt: mapsPrompt };
      if (userCoords) {
        payload.lat = userCoords.lat;
        payload.lng = userCoords.lng;
      }

      const response = await fetch('/api/gemini/maps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await parseJsonSafe(response);

      if (!response.ok) {
        throw new Error(data.error || 'Google Maps Grounding failed');
      }

      setMapsResults(data);
    } catch (err: any) {
      setMapsError(err.message || 'Error running maps grounding');
    } finally {
      setIsQueryingMaps(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-950/40 via-purple-950/30 to-[#0b101d] border border-indigo-500/30 p-6 shadow-xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                <span>Multimodal Gemini Suite</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-blue-500/15 text-blue-300 border border-blue-500/30">
                gemini-4-hydrogen • gemini-3.8-live • gemini-3.5-transcribe
              </span>
            </div>

            <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-white tracking-wide">
              Covenant Multimodal AI & Grounding Suite
            </h2>

            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
              Equipped with real-time Google Search grounding, interactive Google Maps location verification, real-time voice conversations via Gemini Live API, and microphone speech-to-text transcription.
            </p>
          </div>
        </div>
      </div>

      {/* Feature Selector Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <button
          onClick={() => setActiveFeature('voice')}
          className={`p-4 rounded-xl border text-left transition-all ${
            activeFeature === 'voice'
              ? 'bg-purple-900/30 border-purple-500/60 shadow-lg shadow-purple-900/20 text-white'
              : 'bg-[#0d121f] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <Radio className={`w-5 h-5 ${activeFeature === 'voice' ? 'text-purple-400' : 'text-slate-500'}`} />
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300">
              Live API
            </span>
          </div>
          <div className="font-bold text-xs sm:text-sm">Voice Conversation</div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">gemini-3.8-live</div>
        </button>

        <button
          onClick={() => setActiveFeature('transcribe')}
          className={`p-4 rounded-xl border text-left transition-all ${
            activeFeature === 'transcribe'
              ? 'bg-emerald-900/30 border-emerald-500/60 shadow-lg shadow-emerald-900/20 text-white'
              : 'bg-[#0d121f] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <FileAudio className={`w-5 h-5 ${activeFeature === 'transcribe' ? 'text-emerald-400' : 'text-slate-500'}`} />
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
              Mic Speech
            </span>
          </div>
          <div className="font-bold text-xs sm:text-sm">Transcribe Audio</div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">gemini-3.5-transcribe</div>
        </button>

        <button
          onClick={() => setActiveFeature('search')}
          className={`p-4 rounded-xl border text-left transition-all ${
            activeFeature === 'search'
              ? 'bg-blue-900/30 border-blue-500/60 shadow-lg shadow-blue-900/20 text-white'
              : 'bg-[#0d121f] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <Search className={`w-5 h-5 ${activeFeature === 'search' ? 'text-blue-400' : 'text-slate-500'}`} />
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300">
              Web Grounding
            </span>
          </div>
          <div className="font-bold text-xs sm:text-sm">Google Search Data</div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">gemini-4-hydrogen</div>
        </button>

        <button
          onClick={() => setActiveFeature('maps')}
          className={`p-4 rounded-xl border text-left transition-all ${
            activeFeature === 'maps'
              ? 'bg-amber-900/30 border-amber-500/60 shadow-lg shadow-amber-900/20 text-white'
              : 'bg-[#0d121f] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <MapPin className={`w-5 h-5 ${activeFeature === 'maps' ? 'text-amber-400' : 'text-slate-500'}`} />
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
              Maps Grounding
            </span>
          </div>
          <div className="font-bold text-xs sm:text-sm">Google Maps Data</div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">gemini-4-hydrogen</div>
        </button>

        <button
          onClick={() => setActiveFeature('colab')}
          className={`p-4 rounded-xl border text-left transition-all ${
            activeFeature === 'colab'
              ? 'bg-gradient-to-br from-amber-950/40 via-orange-950/30 to-[#0d121f] border-amber-500/80 shadow-lg shadow-amber-900/30 text-white'
              : 'bg-[#0d121f] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <Code2 className={`w-5 h-5 ${activeFeature === 'colab' ? 'text-amber-400' : 'text-slate-500'}`} />
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
              Google Colab
            </span>
          </div>
          <div className="font-bold text-xs sm:text-sm">Smart Contract Sim</div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">Python 3.10 • Web3</div>
        </button>
      </div>

      {/* ==================================================================== */}
      {/* 1. VOICE CONVERSATION (gemini-3.8-live) */}
      {/* ==================================================================== */}
      {activeFeature === 'voice' && (
        <div className="rounded-2xl bg-[#0d121f] border border-purple-500/30 p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h3 className="font-cinzel text-lg font-bold text-white flex items-center gap-2">
                  <Radio className="w-5 h-5 text-purple-400 animate-pulse" />
                  <span>Live Voice Dialogue with Zephyr</span>
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium bg-purple-500/20 text-purple-300 border border-purple-500/40 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-purple-400" />
                  <span>Continuous Cross-Page Session</span>
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Converse in real-time with Zephyr using the Live API. Native audio with sub-second turnaround. <strong className="text-purple-300">She stays connected and keeps talking to you as you navigate to other pages in the ecosystem!</strong>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${isVoiceConnected ? 'bg-emerald-400 animate-ping' : 'bg-slate-600'}`} />
              <span className="text-xs font-mono text-slate-300">
                {isVoiceConnected ? 'Live Connection Active' : 'Disconnected'}
              </span>
            </div>
          </div>

          {/* Controls & Waveform */}
          <div className="p-8 rounded-2xl bg-slate-950/80 border border-slate-800 flex flex-col items-center justify-center space-y-6 text-center">
            {/* Visualizer Orb */}
            <div className="relative">
              <div className={`w-28 h-28 rounded-full flex items-center justify-center transition-all duration-500 ${
                isVoiceConnected 
                  ? 'bg-gradient-to-tr from-purple-600 to-indigo-500 shadow-2xl shadow-purple-500/50 scale-105 animate-pulse' 
                  : 'bg-slate-900 border border-slate-800'
              }`}>
                {isVoiceConnected ? (
                  <Volume2 className="w-12 h-12 text-white animate-bounce" />
                ) : (
                  <Mic className="w-12 h-12 text-slate-600" />
                )}
              </div>
              {isVoiceConnected && (
                <div className="absolute inset-0 rounded-full border-2 border-purple-400 animate-ping opacity-40 pointer-events-none" />
              )}
            </div>

            <div className="space-y-1">
              <div className="text-sm font-semibold text-slate-200">{voiceStatusText}</div>
              <div className="text-xs text-slate-500 font-mono">
                Model: gemini-3.8-live • Voice: Zephyr • 16kHz PCM In / 24kHz PCM Out
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-3 flex-wrap justify-center">
              {!isVoiceConnected ? (
                <button
                  onClick={startVoiceSession}
                  disabled={isVoiceConnecting}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-purple-900/40 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  {isVoiceConnecting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Connecting to Live API...</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" />
                      <span>Start Voice Conversation</span>
                    </>
                  )}
                </button>
              ) : (
                <>
                  <button
                    onClick={toggleMute}
                    className={`px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                      isMicMuted
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                    }`}
                  >
                    {isMicMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    <span>{isMicMuted ? 'Unmute Mic' : 'Mute Mic'}</span>
                  </button>

                  <button
                    onClick={stopVoiceSession}
                    className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all flex items-center gap-2 shadow-lg shadow-rose-900/30"
                  >
                    <Square className="w-4 h-4 fill-white" />
                    <span>End Voice Session</span>
                  </button>
                </>
              )}
            </div>

            {voiceError && (
              <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs font-mono flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{voiceError}</span>
              </div>
            )}
          </div>

          {/* Live Transcript Stream */}
          <div className="space-y-3">
            <h4 className="text-xs font-mono text-slate-400 uppercase tracking-wider">
              Live Conversation Stream
            </h4>
            <div className="h-60 overflow-y-auto rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3 text-xs">
              {liveTranscript.length === 0 ? (
                <div className="text-slate-600 italic text-center py-10">
                  Transcripts and spoken turns will stream here in real time. Speak into your microphone to begin.
                </div>
              ) : (
                liveTranscript.map((t, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl max-w-xl ${
                      t.sender === 'user'
                        ? 'ml-auto bg-purple-950/40 border border-purple-500/30 text-purple-200 text-right'
                        : 'mr-auto bg-slate-900 border border-slate-800 text-slate-200'
                    }`}
                  >
                    <div className="text-[10px] font-mono text-slate-500 mb-1">
                      {t.sender === 'user' ? 'You (Spoken)' : 'Covenant Consciousness (gemini-3.8-live)'}
                    </div>
                    <p className="leading-relaxed">{t.text}</p>
                  </div>
                ))
              )}
            </div>

            {/* Instant Text Input Alternative */}
            <form onSubmit={handleSendTabQuestion} className="flex gap-2 pt-2">
              <input
                type="text"
                value={tabQuestionInput}
                onChange={(e) => setTabQuestionInput(e.target.value)}
                placeholder="Type your message to Zephyr (instant companion response)..."
                className="flex-1 bg-slate-900 border border-slate-700 focus:border-purple-500 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSendingTabQuestion || !tabQuestionInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-purple-900/30"
              >
                {isSendingTabQuestion ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Ask Zephyr</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 2. AUDIO TRANSCRIPTION (gemini-3.5-transcribe) */}
      {/* ==================================================================== */}
      {activeFeature === 'transcribe' && (
        <div className="rounded-2xl bg-[#0d121f] border border-emerald-500/30 p-6 space-y-6">
          <div>
            <h3 className="font-cinzel text-lg font-bold text-white flex items-center gap-2">
              <FileAudio className="w-5 h-5 text-emerald-400" />
              <span>Microphone Audio Transcription with gemini-3.5-transcribe</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Record voice memos, federated training observations, or covenant feedback directly through your microphone and transcribe it with high fidelity.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Recorder Column */}
            <div className="space-y-4">
              <div className="p-6 rounded-xl bg-slate-950 border border-slate-800 flex flex-col items-center justify-center space-y-4 text-center">
                <div className={`w-20 h-20 rounded-full flex items-center justify-center transition-all ${
                  isRecording 
                    ? 'bg-rose-600 shadow-xl shadow-rose-600/40 animate-pulse' 
                    : 'bg-slate-900 border border-slate-800 text-slate-400'
                }`}>
                  <Mic className={`w-8 h-8 ${isRecording ? 'text-white' : 'text-slate-400'}`} />
                </div>

                <div>
                  <div className="text-sm font-bold text-white">
                    {isRecording ? `Recording... (${recordDuration}s)` : recordedAudioBlob ? 'Audio Recorded' : 'Ready to Record'}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                    Captures clean WebM/Opus audio for gemini-3.5-transcribe
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {!isRecording ? (
                    <button
                      onClick={startAudioRecording}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-lg shadow-emerald-900/30"
                    >
                      <Mic className="w-4 h-4" />
                      <span>{recordedAudioBlob ? 'Record Again' : 'Record from Mic'}</span>
                    </button>
                  ) : (
                    <button
                      onClick={stopAudioRecording}
                      className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-lg shadow-rose-900/40"
                    >
                      <Square className="w-4 h-4 fill-white" />
                      <span>Stop Recording</span>
                    </button>
                  )}

                  {recordedAudioBlob && !isRecording && (
                    <button
                      onClick={handleTranscribeAudio}
                      disabled={isTranscribing}
                      className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-lg shadow-purple-900/30 disabled:opacity-50"
                    >
                      {isTranscribing ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Transcribing...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4 text-amber-300" />
                          <span>Transcribe with gemini-3.5-transcribe</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {recordedAudioUrl && (
                  <div className="w-full pt-2">
                    <audio src={recordedAudioUrl} controls className="w-full h-9 rounded" />
                  </div>
                )}
              </div>

              {transcribeError && (
                <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs font-mono">
                  {transcribeError}
                </div>
              )}
            </div>

            {/* Transcript Output Column */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
                  Transcribed Output
                </label>
                {transcribedText && (
                  <button
                    onClick={handleCopyTranscription}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono flex items-center gap-1 transition-all"
                  >
                    {copiedTranscribe ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedTranscribe ? 'Copied' : 'Copy Text'}</span>
                  </button>
                )}
              </div>

              <div className="h-64 rounded-xl bg-slate-950 border border-slate-800 p-4 font-mono text-xs overflow-y-auto text-slate-200">
                {isTranscribing ? (
                  <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-2">
                    <RefreshCw className="w-6 h-6 animate-spin text-purple-400" />
                    <span>Processing audio with gemini-3.5-transcribe...</span>
                  </div>
                ) : transcribedText ? (
                  <p className="whitespace-pre-wrap leading-relaxed">{transcribedText}</p>
                ) : (
                  <span className="text-slate-600 italic">
                    Record audio with your microphone and click "Transcribe with gemini-3.5-transcribe" to see the output here.
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 3. GOOGLE SEARCH GROUNDING (gemini-3.5-flash with googleSearch) */}
      {/* ==================================================================== */}
      {activeFeature === 'search' && (
        <div className="rounded-2xl bg-[#0d121f] border border-blue-500/30 p-6 space-y-6">
          <div>
            <h3 className="font-cinzel text-lg font-bold text-white flex items-center gap-2">
              <Search className="w-5 h-5 text-blue-400" />
              <span>Real-Time Google Search Grounding with gemini-4-hydrogen</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Query recent web developments, academic preprints, and real-time blockchain telemetry with grounded web citations.
            </p>
          </div>

          <form onSubmit={handleExecuteSearch} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={searchPrompt}
                onChange={(e) => setSearchPrompt(e.target.value)}
                placeholder="Ask about recent events, research, or Web3 developments..."
                className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-blue-400"
              />
              <button
                type="submit"
                disabled={isSearching}
                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-900/30 disabled:opacity-50"
              >
                {isSearching ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Searching...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>Search Grounding</span>
                  </>
                )}
              </button>
            </div>

            {/* Quick Prompts */}
            <div className="flex items-center gap-2 flex-wrap text-[11px]">
              <span className="text-slate-500">Preset queries:</span>
              <button
                type="button"
                onClick={() => {
                  setSearchPrompt('What are recent Google Research advances in Federated Learning?');
                }}
                className="text-blue-400 hover:underline bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20"
              >
                Google FL Advances
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchPrompt('Latest Ethereum & Polygon EIP proposals for zero-knowledge verifiers');
                }}
                className="text-blue-400 hover:underline bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20"
              >
                ZK Verifier EIPs
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchPrompt('Current mathematical guidelines for DP-SGD epsilon budgets in production models');
                }}
                className="text-blue-400 hover:underline bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20"
              >
                DP-SGD Epsilon Guidelines
              </button>
            </div>
          </form>

          {searchError && (
            <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs font-mono">
              {searchError}
            </div>
          )}

          {searchResults && (
            <div className="space-y-4 pt-2">
              {/* Grounded Sources */}
              {searchResults.webSources && searchResults.webSources.length > 0 && (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="text-xs font-mono text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-blue-400" />
                    <span>Google Search Grounding Sources ({searchResults.webSources.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {searchResults.webSources.map((source, i) => (
                      <a
                        key={i}
                        href={source.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 text-blue-300 text-xs flex items-center gap-1.5 transition-all max-w-sm truncate"
                      >
                        <span className="truncate">{source.title || source.uri}</span>
                        <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Synthesized Response */}
              <div className="p-5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs sm:text-sm text-slate-200 leading-relaxed space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="text-[11px] font-mono text-emerald-400 font-semibold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{searchResults.grounded ? 'Grounded Synthesized Answer' : 'Direct Multimodal AI Synthesis'}</span>
                  </div>
                  {searchResults.notice && (
                    <span className="text-[10px] font-mono text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded">
                      {searchResults.notice}
                    </span>
                  )}
                </div>
                <div className="whitespace-pre-wrap">{searchResults.text}</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* 4. GOOGLE MAPS GROUNDING (gemini-3.5-flash with googleMaps) */}
      {/* ==================================================================== */}
      {activeFeature === 'maps' && (
        <div className="rounded-2xl bg-[#0d121f] border border-amber-500/30 p-6 space-y-6">
          <div>
            <h3 className="font-cinzel text-lg font-bold text-white flex items-center gap-2">
              <MapPin className="w-5 h-5 text-amber-400" />
              <span>Google Maps Grounding with gemini-4-hydrogen</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Geographic grounding querying real places, university research labs, confidential computing centers, and developer venues worldwide.
            </p>
          </div>

          <form onSubmit={handleExecuteMapsQuery} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={mapsPrompt}
                onChange={(e) => setMapsPrompt(e.target.value)}
                placeholder="Find AI research labs, universities, or tech hubs..."
                className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                disabled={isQueryingMaps}
                className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-amber-900/30 disabled:opacity-50"
              >
                {isQueryingMaps ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Querying Maps...</span>
                  </>
                ) : (
                  <>
                    <MapPin className="w-4 h-4" />
                    <span>Search Maps</span>
                  </>
                )}
              </button>
            </div>

            {/* Geolocation selector & Quick Hub Presets */}
            <div className="flex items-center gap-3 text-xs flex-wrap">
              <button
                type="button"
                onClick={handleGetLocation}
                disabled={isLocating}
                className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-all ${
                  userCoords
                    ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                <Compass className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {isLocating
                    ? 'Locating...'
                    : userCoords
                    ? `Location Attached (${userCoords.lat.toFixed(2)}, ${userCoords.lng.toFixed(2)})`
                    : 'Attach Current GPS (Requires Browser Permission)'}
                </span>
              </button>

              {userCoords && (
                <button
                  type="button"
                  onClick={() => setUserCoords(null)}
                  className="text-slate-500 hover:text-slate-300 text-[11px]"
                >
                  Clear location
                </button>
              )}

              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <span className="text-slate-500">Or simulate hub:</span>
                <button
                  type="button"
                  onClick={() => {
                    setUserCoords({ lat: 37.7749, lng: -122.4194 });
                    setMapsError(null);
                  }}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
                >
                  SF Bay Area
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUserCoords({ lat: 34.0522, lng: -118.2437 });
                    setMapsError(null);
                  }}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
                >
                  Los Angeles
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUserCoords({ lat: 40.7128, lng: -74.0060 });
                    setMapsError(null);
                  }}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
                >
                  New York
                </button>
              </div>
            </div>
          </form>

          {mapsError && (
            <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs font-mono">
              {mapsError}
            </div>
          )}

          {mapsResults && (
            <div className="space-y-4 pt-2">
              {/* Clickable Google Maps place cards */}
              {mapsResults.mapSources && mapsResults.mapSources.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-mono text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-amber-400" />
                    <span>Verified Google Maps Locations & Links ({mapsResults.mapSources.length})</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {mapsResults.mapSources.map((place, i) => (
                      <a
                        key={i}
                        href={place.uri || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.title)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-3.5 rounded-xl bg-slate-950 hover:bg-slate-900 border border-slate-800 hover:border-amber-500/40 transition-all flex flex-col justify-between group"
                      >
                        <div>
                          <div className="font-bold text-xs text-white group-hover:text-amber-300 transition-colors flex items-center justify-between">
                            <span className="truncate">{place.title}</span>
                            <ExternalLink className="w-3 h-3 text-slate-500 group-hover:text-amber-400 shrink-0" />
                          </div>
                          {place.placeAnswerSources?.reviewSnippets && place.placeAnswerSources.reviewSnippets.length > 0 && (
                            <p className="text-[11px] text-slate-400 mt-1 line-clamp-2 italic">
                              "{typeof place.placeAnswerSources.reviewSnippets[0] === 'string'
                                ? place.placeAnswerSources.reviewSnippets[0]
                                : place.placeAnswerSources.reviewSnippets[0]?.text ||
                                  place.placeAnswerSources.reviewSnippets[0]?.snippet ||
                                  place.placeAnswerSources.reviewSnippets[0]?.content ||
                                  ''}"
                            </p>
                          )}
                        </div>
                        <span className="text-[10px] font-mono text-amber-400 mt-2 flex items-center gap-1">
                          <span>Open in Google Maps</span>
                          <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Synthesized Maps Text */}
              <div className="p-5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs sm:text-sm text-slate-200 leading-relaxed space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="text-[11px] font-mono text-amber-400 font-semibold flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{mapsResults.grounded ? 'Geographic Synthesis from Live Maps Data' : 'Geographic Knowledge Synthesis'}</span>
                  </div>
                  {mapsResults.notice && (
                    <span className="text-[10px] font-mono text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded">
                      {mapsResults.notice}
                    </span>
                  )}
                </div>
                <div className="whitespace-pre-wrap">{mapsResults.text}</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* 5. GOOGLE COLAB SMART CONTRACT & TOKEN SIMULATION */}
      {/* ==================================================================== */}
      {activeFeature === 'colab' && (
        <ColabSimulationSuite
          onAddContribution={onAddContribution}
          onAddEvent={onAddEvent}
          onNavigateToRound={onNavigateToRound}
        />
      )}
    </div>
  );
};
