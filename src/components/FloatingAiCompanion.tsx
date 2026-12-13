import React, { useState, useRef, useEffect } from 'react';
import { 
  Sparkles, Mic, MicOff, Square, Radio, Volume2, 
  ChevronUp, ChevronDown, MessageSquare, Send, X, 
  ExternalLink, Maximize2, Trash2, Bot, Compass, Play
} from 'lucide-react';
import { useAiAgent } from '../context/AiAgentContext';

import type { CovenantTabId } from './Header';

interface FloatingAiCompanionProps {
  onNavigateToTab: (tab: CovenantTabId) => void;
  activeTab: CovenantTabId;
}

const TAB_NAMES: Record<string, { label: string; icon: string; questions: string[] }> = {
  pillars: {
    label: 'Nine Pillars & Doctrine',
    icon: '📜',
    questions: [
      'Explain the core philosophy of the Nine Pillars',
      'Who is the visionary architect behind the Covenant?',
      'How does the Covenant balance technology and spirit?'
    ]
  },
  engine: {
    label: 'Federated Engine & Byzantine Sim',
    icon: '⚙️',
    questions: [
      'How does Byzantine outlier detection protect Round 4?',
      'What are the requirements for node verification?',
      'How are UTC rewards calculated for edge training?'
    ]
  },
  apps: {
    label: 'Paid Apps & UTC Credits Gateway',
    icon: '🛍️',
    questions: [
      'How do I redeem UTC to purchase app licenses?',
      'What is the difference between metered credits and seat licenses?',
      'Can I use Neural Forge or Byzantine Shield right now?'
    ]
  },
  music: {
    label: 'Live Channels & Stream Rewards',
    icon: '🎵',
    questions: [
      'How do Wi-Fi & Bluetooth playlist channels multiply UTC rewards?',
      'How do consecutive 7-day listening streak badges work?',
      'How does the D3 Top Curators leaderboard distribute tokens?'
    ]
  },
  ai: {
    label: 'Multimodal AI Suite',
    icon: '✨',
    questions: [
      'What AI models power the Covenant suite?',
      'How does Google Search and Maps grounding work?',
      'Can I transcribe audio files directly?'
    ]
  },
  chat: {
    label: 'Google Chat Workspace Bridge',
    icon: '💬',
    questions: [
      'How do I connect my Google Workspace Chat spaces?',
      'Why does Google Chat require a Workspace account?',
      'How do I post a Round #4 summary to a team space?'
    ]
  },
  contributors: {
    label: 'Global Contributors Registry',
    icon: '👥',
    questions: [
      'How are GitHub commits verified on-chain?',
      'What are the infrastructure tiers for node operators?',
      'How does a contributor improve their reputation score?'
    ]
  },
  rewards: {
    label: 'UTC Tokenomics & Leaderboard',
    icon: '🏆',
    questions: [
      'What mechanisms cause UTC tokens to be burned?',
      'How are Byzantine adversaries slashed on-chain?',
      'What is the circulating supply of UTC?'
    ]
  },
  contract: {
    label: 'Solidity Contract & Live ABI',
    icon: '⚡',
    questions: [
      'What smart contracts govern the Covenant on Polygon?',
      'How are event logs cryptographically validated?',
      'Where can I view the Solidity contract code?'
    ]
  }
};

export const FloatingAiCompanion: React.FC<FloatingAiCompanionProps> = ({
  onNavigateToTab,
  activeTab
}) => {
  const {
    isVoiceConnected,
    isVoiceConnecting,
    isMicMuted,
    liveTranscript,
    voiceStatusText,
    voiceError,
    isModelSpeaking,
    isUserSpeaking,
    audioVolumeLevel,
    startVoiceSession,
    stopVoiceSession,
    toggleMute,
    sendCompanionTextMessage,
    clearTranscript,
    isCompanionOpen,
    setIsCompanionOpen,
    isMinimized,
    setIsMinimized
  } = useAiAgent();

  const [inputQuestion, setInputQuestion] = useState('');
  const [isSending, setIsSending] = useState(false);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  // Auto scroll transcript to bottom
  useEffect(() => {
    if (isCompanionOpen && !isMinimized) {
      transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [liveTranscript, isCompanionOpen, isMinimized]);

  const handleSendQuestion = async (textToSend?: string) => {
    const q = textToSend || inputQuestion;
    if (!q.trim() || isSending) return;

    setInputQuestion('');
    setIsSending(true);
    await sendCompanionTextMessage(q);
    setIsSending(false);
  };

  const currentTabMeta = TAB_NAMES[activeTab] || {
    label: 'Covenant Ecosystem',
    icon: '🌌',
    questions: [
      'What can you do on this platform?',
      'Who is izzie and what is Izzianity27?',
      'How do I earn Universal Trust Coins?'
    ]
  };

  // If on the AI tab and the companion is not explicitly opened, we can keep it as a discreet indicator
  // But if voice is active, show the floating badge everywhere!

  return (
    <aside 
      aria-label="Covenant AI Companion Assistant"
      className="fixed bottom-5 right-5 z-50 flex flex-col items-end pointer-events-none"
    >
      {/* 1. EXPANDED COMPANION HUD WINDOW */}
      {isCompanionOpen && !isMinimized && (
        <section 
          aria-label="Zephyr AI Conversation Panel"
          className="pointer-events-auto mb-3 w-[92vw] max-w-[420px] bg-[#0c101b]/95 backdrop-blur-xl border border-purple-500/40 rounded-2xl shadow-2xl shadow-purple-950/60 overflow-hidden flex flex-col transition-all duration-300 animate-in fade-in slide-in-from-bottom-4"
          style={{ maxHeight: '82vh' }}
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-purple-950/80 via-slate-900 to-indigo-950/80 p-3.5 border-b border-purple-500/30 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="relative">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                  isModelSpeaking 
                    ? 'bg-gradient-to-tr from-purple-500 to-pink-500 shadow-lg shadow-purple-500/50 scale-105' 
                    : isVoiceConnected
                      ? 'bg-purple-600/30 border border-purple-400 text-purple-300'
                      : 'bg-slate-800 border border-slate-700 text-slate-400'
                }`}>
                  <Bot className="w-5 h-5 text-white" />
                </div>
                {isVoiceConnected && (
                  <span className={`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-slate-900 ${
                    isModelSpeaking ? 'bg-pink-400 animate-ping' : isMicMuted ? 'bg-amber-400' : 'bg-emerald-400'
                  }`} />
                )}
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-cinzel text-sm font-bold text-white flex items-center gap-1.5">
                    <span>Zephyr</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                      Covenant AI
                    </span>
                  </h3>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <span>{currentTabMeta.icon}</span>
                  <span className="truncate max-w-[190px]">{currentTabMeta.label}</span>
                </div>
              </div>
            </div>

            {/* Window action controls */}
            <div className="flex items-center gap-1">
              {activeTab !== 'ai' && (
                <button
                  onClick={() => onNavigateToTab('ai')}
                  title="Open Full AI Suite Tab"
                  className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={() => setIsMinimized(true)}
                title="Minimize Companion"
                className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsCompanionOpen(false)}
                title="Close Companion Panel"
                className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Persistent Voice Status & Quick Controls */}
          <div className="p-3 bg-slate-950/70 border-b border-slate-800/80">
            {isVoiceConnected ? (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex items-center gap-1 h-4">
                    <span className={`w-1 rounded-full bg-purple-400 transition-all duration-150 ${isModelSpeaking || isUserSpeaking ? 'h-4 animate-bounce' : 'h-1.5'}`} />
                    <span className={`w-1 rounded-full bg-pink-400 transition-all duration-150 ${isModelSpeaking || isUserSpeaking ? 'h-3 animate-bounce delay-75' : 'h-2'}`} />
                    <span className={`w-1 rounded-full bg-indigo-400 transition-all duration-150 ${isModelSpeaking || isUserSpeaking ? 'h-4 animate-bounce delay-150' : 'h-1.5'}`} />
                  </div>
                  <div className="truncate">
                    <span className="text-xs font-semibold text-slate-200 block truncate">
                      {isModelSpeaking ? 'Zephyr is speaking...' : isUserSpeaking ? 'Hearing you...' : isMicMuted ? 'Microphone muted' : 'Listening... Speak anytime'}
                    </span>
                    <span className="text-[10px] text-purple-300 font-mono block">
                      Active across all pages
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={toggleMute}
                    title={isMicMuted ? 'Unmute microphone' : 'Mute microphone'}
                    className={`p-2 rounded-xl text-xs font-medium border transition-all ${
                      isMicMuted 
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' 
                        : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                    }`}
                  >
                    {isMicMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-emerald-400" />}
                  </button>
                  <button
                    onClick={stopVoiceSession}
                    title="End voice session"
                    className="p-2 rounded-xl text-xs font-medium bg-rose-600/30 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/40 transition-all"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs text-slate-300">
                  <span className="font-semibold block text-white">Live Voice Connection</span>
                  <span className="text-[10px] text-slate-400">Talk to Zephyr as you browse the ecosystem</span>
                </div>
                <button
                  onClick={startVoiceSession}
                  disabled={isVoiceConnecting}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-semibold text-xs shadow-md shadow-purple-900/40 transition-all flex items-center gap-1.5 disabled:opacity-50 shrink-0"
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>{isVoiceConnecting ? 'Connecting...' : 'Start Voice'}</span>
                </button>
              </div>
            )}

            {voiceError && (
              <div className="mt-2 text-[11px] text-rose-300 bg-rose-950/40 border border-rose-500/30 p-1.5 rounded-lg">
                {voiceError}
              </div>
            )}
          </div>

          {/* Transcript / Conversation History */}
          <div className="flex-1 p-3.5 overflow-y-auto space-y-3 min-h-[180px] max-h-[300px] text-xs">
            {liveTranscript.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 mx-auto flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <p className="text-slate-300 font-medium text-xs">
                  "I'm Zephyr, your Covenant companion."
                </p>
                <p className="text-[11px] text-slate-500 max-w-[260px] mx-auto">
                  Ask me anything about <strong className="text-slate-400">{currentTabMeta.label}</strong>, UTC tokens, 7-day listening streaks, or the Nine Pillars doctrine.
                </p>
              </div>
            ) : (
              liveTranscript.map((t) => (
                <div
                  key={t.id}
                  className={`p-2.5 rounded-xl max-w-[88%] leading-relaxed ${
                    t.sender === 'user'
                      ? 'ml-auto bg-purple-600/30 border border-purple-500/40 text-purple-100 text-right'
                      : 'mr-auto bg-slate-900/90 border border-slate-800 text-slate-200 shadow-sm'
                  }`}
                >
                  <div className="text-[9px] font-mono text-slate-500 mb-0.5 flex items-center gap-1">
                    {t.sender === 'user' ? 'You' : 'Zephyr'}
                  </div>
                  <div className="text-xs break-words">{t.text}</div>
                </div>
              ))
            )}
            {isSending && !isVoiceConnected && (
              <div className="p-2.5 rounded-xl max-w-[88%] mr-auto bg-slate-900/90 border border-slate-800 text-slate-400 text-xs flex items-center gap-2">
                <span className="inline-flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" />
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce [animation-delay:120ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce [animation-delay:240ms]" />
                </span>
                <span>Zephyr is thinking...</span>
              </div>
            )}
            <div ref={transcriptEndRef} />
          </div>

          {/* Contextual Suggestions for Current Page */}
          <div className="px-3 py-2 bg-slate-950/50 border-t border-slate-800/60">
            <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider mb-1.5 flex items-center justify-between">
              <span>Ask about {currentTabMeta.label}</span>
              {liveTranscript.length > 0 && (
                <button
                  onClick={clearTranscript}
                  title="Clear history"
                  className="text-slate-500 hover:text-slate-300 transition-colors flex items-center gap-1"
                >
                  <Trash2 className="w-2.5 h-2.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {currentTabMeta.questions.slice(0, 2).map((q, i) => (
                <button
                  key={i}
                  onClick={() => handleSendQuestion(q)}
                  disabled={isSending}
                  className="text-[11px] text-slate-300 hover:text-white bg-slate-900/90 hover:bg-purple-900/40 border border-slate-800 hover:border-purple-500/40 px-2.5 py-1 rounded-lg text-left transition-colors truncate max-w-full"
                >
                  💡 {q}
                </button>
              ))}
            </div>
          </div>

          {/* Text Input Bar */}
          <form 
            onSubmit={(e) => {
              e.preventDefault();
              handleSendQuestion();
            }}
            className="p-3 bg-[#080b13] border-t border-purple-500/20 flex items-center gap-2"
          >
            <input
              type="text"
              value={inputQuestion}
              onChange={(e) => setInputQuestion(e.target.value)}
              placeholder={isVoiceConnected ? "Or type a question..." : "Ask Zephyr anything about this page..."}
              className="flex-1 bg-slate-950 border border-slate-800 focus:border-purple-500 focus:outline-none rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500"
            />
            <button
              type="submit"
              disabled={!inputQuestion.trim() || isSending}
              className="p-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white disabled:opacity-40 transition-colors shrink-0"
              title="Send question"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </section>
      )}

      {/* 2. PERSISTENT FLOATING TRIGGER / MINIMIZED PILL */}
      <div className="pointer-events-auto flex items-center gap-2">
        {/* If minimized and active or open */}
        {isVoiceConnected ? (
          <div className="flex items-center gap-2 bg-[#0c101b]/95 backdrop-blur-xl border border-purple-500/60 p-1.5 pr-3 rounded-full shadow-2xl shadow-purple-900/50">
            {/* Visualizer Orb Button */}
            <button
              onClick={() => {
                setIsCompanionOpen(true);
                setIsMinimized(false);
              }}
              title="Click to expand Zephyr HUD"
              className="relative w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-tr from-purple-600 via-indigo-600 to-pink-500 text-white shadow-lg shadow-purple-600/50 transition-transform hover:scale-105 active:scale-95"
            >
              {isModelSpeaking ? (
                <Volume2 className="w-5 h-5 animate-pulse" />
              ) : (
                <Bot className="w-5 h-5" />
              )}
              {/* Outer pulsing ring */}
              <span className={`absolute inset-0 rounded-full border-2 border-purple-400 ${isModelSpeaking || isUserSpeaking ? 'animate-ping opacity-60' : 'opacity-20'}`} />
            </button>

            {/* Status text & info */}
            <div 
              onClick={() => {
                setIsCompanionOpen(true);
                setIsMinimized(false);
              }}
              className="cursor-pointer max-w-[150px] sm:max-w-[180px] text-left"
            >
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-white">Zephyr</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              </div>
              <div className="text-[10px] text-purple-300 font-mono truncate">
                {isModelSpeaking ? 'Speaking...' : isMicMuted ? 'Muted' : 'Listening wherever you go'}
              </div>
            </div>

            {/* Quick action buttons on pill */}
            <div className="flex items-center gap-1 ml-1 border-l border-slate-800 pl-2">
              <button
                onClick={toggleMute}
                title={isMicMuted ? 'Unmute microphone' : 'Mute microphone'}
                className={`p-1.5 rounded-full transition-colors ${isMicMuted ? 'text-amber-400 hover:bg-amber-500/20' : 'text-slate-300 hover:text-white hover:bg-slate-800'}`}
              >
                {isMicMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-emerald-400" />}
              </button>
              <button
                onClick={stopVoiceSession}
                title="End voice session"
                className="p-1.5 rounded-full text-rose-400 hover:text-rose-300 hover:bg-rose-500/20 transition-colors"
              >
                <Square className="w-3 h-3 fill-current" />
              </button>
            </div>
          </div>
        ) : (
          /* Idle trigger button when session is not connected */
          <button
            onClick={() => {
              setIsCompanionOpen(true);
              setIsMinimized(false);
            }}
            className="group flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-gradient-to-r from-purple-900/90 via-slate-900/90 to-indigo-950/90 hover:from-purple-800 hover:to-indigo-900 backdrop-blur-xl border border-purple-500/40 hover:border-purple-400/80 text-white shadow-xl shadow-purple-950/50 transition-all duration-200 hover:scale-105 active:scale-95"
            title="Open Covenant AI Companion (Zephyr) - Works across all pages"
          >
            <div className="relative">
              <div className="w-7 h-7 rounded-full bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-purple-300 group-hover:text-white transition-colors">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400" />
            </div>

            <div className="text-left">
              <div className="text-xs font-bold flex items-center gap-1.5">
                <span>Talk to Zephyr</span>
                <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-purple-500/30 text-purple-200">
                  AI
                </span>
              </div>
              <div className="text-[10px] text-slate-400">
                Ask about {currentTabMeta.label.split('&')[0].trim()}
              </div>
            </div>
          </button>
        )}
      </div>
    </aside>
  );
};
