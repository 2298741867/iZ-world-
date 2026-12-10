import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';

export interface TranscriptItem {
  id: string;
  sender: 'user' | 'model';
  text: string;
  timestamp: number;
}

interface AiAgentContextType {
  // Voice connection state
  isVoiceConnected: boolean;
  isVoiceConnecting: boolean;
  isMicMuted: boolean;
  liveTranscript: TranscriptItem[];
  voiceStatusText: string;
  voiceError: string | null;
  isModelSpeaking: boolean;
  isUserSpeaking: boolean;
  audioVolumeLevel: number;
  
  // Actions
  startVoiceSession: () => Promise<void>;
  stopVoiceSession: () => void;
  toggleMute: () => void;
  sendLiveTextMessage: (text: string) => void;
  sendCompanionTextMessage: (text: string) => Promise<string | null>;
  clearTranscript: () => void;
  
  // Floating companion UI controls
  isCompanionOpen: boolean;
  setIsCompanionOpen: (open: boolean) => void;
  isMinimized: boolean;
  setIsMinimized: (min: boolean) => void;
  
  // Context metadata
  activeTab: string;
}

const AiAgentContext = createContext<AiAgentContextType | null>(null);

export const AiAgentProvider: React.FC<{
  children: React.ReactNode;
  activeTab: string;
}> = ({ children, activeTab }) => {
  const [isVoiceConnected, setIsVoiceConnected] = useState(false);
  const [isVoiceConnecting, setIsVoiceConnecting] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState<TranscriptItem[]>([]);
  const [voiceStatusText, setVoiceStatusText] = useState('Zephyr is ready. Start voice session to speak across the ecosystem.');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isModelSpeaking, setIsModelSpeaking] = useState(false);
  const [isUserSpeaking, setIsUserSpeaking] = useState(false);
  const [audioVolumeLevel, setAudioVolumeLevel] = useState(0);

  // Floating companion window state
  const [isCompanionOpen, setIsCompanionOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  // References for continuous audio and websocket
  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const activeAudioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);
  const isMutedRef = useRef<boolean>(false);
  const isLiveReadyRef = useRef<boolean>(false);
  const liveTranscriptRef = useRef<TranscriptItem[]>([]);
  const activeModelTurnIdRef = useRef<string | null>(null);
  const activeUserTurnIdRef = useRef<string | null>(null);
  const speakingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentTabRef = useRef<string>(activeTab);

  useEffect(() => {
    currentTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    isMutedRef.current = isMicMuted;
  }, [isMicMuted]);

  useEffect(() => {
    liveTranscriptRef.current = liveTranscript;
  }, [liveTranscript]);

  const toggleMute = useCallback(() => {
    setIsMicMuted(prev => !prev);
  }, []);

  const clearTranscript = useCallback(() => {
    activeModelTurnIdRef.current = null;
    activeUserTurnIdRef.current = null;
    setLiveTranscript([]);
  }, []);

  const stopAllQueuedAudio = useCallback(() => {
    activeAudioSourcesRef.current.forEach(source => {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // ignore already stopped
      }
    });
    activeAudioSourcesRef.current.clear();
    if (outputAudioCtxRef.current) {
      nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
    if (speakingTimeoutRef.current) {
      clearTimeout(speakingTimeoutRef.current);
      speakingTimeoutRef.current = null;
    }
    setIsModelSpeaking(false);
  }, []);

  const playRawPcmChunk = useCallback((base64Audio: string) => {
    try {
      const outputCtx = outputAudioCtxRef.current;
      if (!outputCtx) return;

      if (outputCtx.state === 'suspended') {
        outputCtx.resume().catch(() => {});
      }

      const binary = atob(base64Audio);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }

      const pcm16 = new Int16Array(bytes.buffer);
      if (pcm16.length === 0) return;

      const audioBuffer = outputCtx.createBuffer(1, pcm16.length, 24000);
      const channelData = audioBuffer.getChannelData(0);

      for (let i = 0; i < pcm16.length; i++) {
        channelData[i] = pcm16[i] / 32768.0;
      }

      const sourceNode = outputCtx.createBufferSource();
      sourceNode.buffer = audioBuffer;
      sourceNode.connect(outputCtx.destination);

      const currentTime = outputCtx.currentTime;
      if (nextStartTimeRef.current < currentTime) {
        nextStartTimeRef.current = currentTime;
      }

      activeAudioSourcesRef.current.add(sourceNode);
      sourceNode.onended = () => {
        activeAudioSourcesRef.current.delete(sourceNode);
      };

      sourceNode.start(nextStartTimeRef.current);
      nextStartTimeRef.current += audioBuffer.duration;

      // Indicate model is speaking
      setIsModelSpeaking(true);
      if (speakingTimeoutRef.current) {
        clearTimeout(speakingTimeoutRef.current);
      }
      const durationMs = Math.max(300, (nextStartTimeRef.current - currentTime) * 1000);
      speakingTimeoutRef.current = setTimeout(() => {
        setIsModelSpeaking(false);
      }, durationMs);
    } catch (err) {
      console.error('Error decoding/playing PCM chunk:', err);
    }
  }, []);

  const stopVoiceSession = useCallback(() => {
    isLiveReadyRef.current = false;
    activeModelTurnIdRef.current = null;
    activeUserTurnIdRef.current = null;
    stopAllQueuedAudio();

    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    }
    if (micSourceRef.current) {
      micSourceRef.current.disconnect();
      micSourceRef.current = null;
    }
    if (scriptProcessorRef.current) {
      scriptProcessorRef.current.disconnect();
      scriptProcessorRef.current = null;
    }
    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }
    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(track => track.stop());
      micStreamRef.current = null;
    }
    setIsVoiceConnected(false);
    setIsVoiceConnecting(false);
    setIsModelSpeaking(false);
    setIsUserSpeaking(false);
    setAudioVolumeLevel(0);
    setVoiceStatusText('Voice session stopped.');
  }, [stopAllQueuedAudio]);

  const startVoiceSession = useCallback(async () => {
    if (isVoiceConnecting || isVoiceConnected) return;

    try {
      setIsVoiceConnecting(true);
      setVoiceError(null);
      setVoiceStatusText('Requesting microphone access...');

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      // Audio contexts: 16kHz for input mic, 24kHz for model output
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const inputCtx = new AudioCtx({ sampleRate: 16000 });
      const outputCtx = new AudioCtx({ sampleRate: 24000 });
      if (inputCtx.state === 'suspended') await inputCtx.resume();
      if (outputCtx.state === 'suspended') await outputCtx.resume();

      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      setVoiceStatusText('Connecting to gemini-3.8-live WebSocket...');
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/api/live`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      const startMicStreaming = () => {
        if (!micStreamRef.current || !inputAudioCtxRef.current || scriptProcessorRef.current) return;
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        micSourceRef.current = source;
        scriptProcessorRef.current = processor;

        processor.onaudioprocess = (e) => {
          if (
            isMutedRef.current ||
            !isLiveReadyRef.current ||
            ws.readyState !== WebSocket.OPEN
          ) {
            setAudioVolumeLevel(0);
            setIsUserSpeaking(false);
            return;
          }
          const inputData = e.inputBuffer.getChannelData(0);

          // Calculate approximate volume/energy
          let sumSquares = 0;
          for (let i = 0; i < inputData.length; i++) {
            sumSquares += inputData[i] * inputData[i];
          }
          const rms = Math.sqrt(sumSquares / inputData.length);
          setAudioVolumeLevel(Math.min(1, rms * 5));
          setIsUserSpeaking(rms > 0.02);

          // Convert Float32Array to 16-bit PCM
          const pcm16 = new Int16Array(inputData.length);
          for (let i = 0; i < inputData.length; i++) {
            const s = Math.max(-1, Math.min(1, inputData[i]));
            pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
          }

          // Convert to base64
          let binary = '';
          const bytes = new Uint8Array(pcm16.buffer);
          for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i]);
          }
          const base64Audio = btoa(binary);

          ws.send(JSON.stringify({ type: 'audio', audio: base64Audio }));
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);
      };

      ws.onopen = () => {
        setVoiceStatusText('Initializing Zephyr live voice session...');
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'ready') {
            isLiveReadyRef.current = true;
            setIsVoiceConnecting(false);
            setIsVoiceConnected(true);
            setVoiceStatusText('Voice session active. Zephyr will accompany you anywhere on the website.');
            startMicStreaming();
          } else if (data.type === 'audio' && data.audio) {
            playRawPcmChunk(data.audio);
          } else if (data.type === 'modelText' && data.text) {
            activeUserTurnIdRef.current = null;
            setLiveTranscript(prev => {
              const turnId = activeModelTurnIdRef.current;
              const last = prev[prev.length - 1];
              if (turnId && last && last.id === turnId && last.sender === 'model') {
                return [...prev.slice(0, -1), { ...last, text: last.text + data.text, timestamp: Date.now() }];
              }
              const newId = 'm-live-' + Date.now();
              activeModelTurnIdRef.current = newId;
              return [...prev, { id: newId, sender: 'model', text: data.text, timestamp: Date.now() }];
            });
          } else if (data.type === 'userText' && data.text) {
            activeModelTurnIdRef.current = null;
            setLiveTranscript(prev => {
              const turnId = activeUserTurnIdRef.current;
              const last = prev[prev.length - 1];
              if (turnId && last && last.id === turnId && last.sender === 'user') {
                return [...prev.slice(0, -1), { ...last, text: last.text + data.text, timestamp: Date.now() }];
              }
              const newId = 'u-live-' + Date.now();
              activeUserTurnIdRef.current = newId;
              return [...prev, { id: newId, sender: 'user', text: data.text, timestamp: Date.now() }];
            });
          } else if (data.type === 'turnComplete') {
            activeModelTurnIdRef.current = null;
            activeUserTurnIdRef.current = null;
          } else if (data.type === 'interrupted') {
            activeModelTurnIdRef.current = null;
            stopAllQueuedAudio();
          } else if (data.type === 'sessionClosed') {
            stopVoiceSession();
          } else if (data.type === 'error') {
            setVoiceError(data.message || 'Zephyr Live session encountered an error.');
            stopVoiceSession();
          }
        } catch (err) {
          console.error('Error handling live message:', err);
        }
      };

      ws.onerror = (e) => {
        console.error('WebSocket Live Error:', e);
        setVoiceError('WebSocket connection error with Live API.');
        stopVoiceSession();
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          stopVoiceSession();
        }
      };

    } catch (err: any) {
      console.error('Failed to start voice session:', err);
      stopVoiceSession();

      let userMsg = err.message || 'Microphone access or network connection failed';
      if (err.name === 'NotAllowedError' || err.message?.includes('Permission denied') || err.message?.includes('permission denied')) {
        userMsg = 'Microphone permission was denied by your browser. Please tap the lock / media icon in your browser address bar to allow microphone access, or use the interactive text chat below.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        userMsg = 'No microphone device was detected. You can chat with Zephyr using the text input below.';
      }

      setVoiceError(userMsg);
      setVoiceStatusText('Microphone permission needed.');
    }
  }, [isVoiceConnected, isVoiceConnecting, playRawPcmChunk, stopAllQueuedAudio, stopVoiceSession]);

  const sendLiveTextMessage = useCallback((text: string) => {
    if (!text.trim()) return;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && isLiveReadyRef.current) {
      activeModelTurnIdRef.current = null;
      activeUserTurnIdRef.current = null;
      wsRef.current.send(JSON.stringify({ type: 'text', text }));
      setLiveTranscript(prev => [
        ...prev,
        { id: 'u-' + Date.now(), sender: 'user', text, timestamp: Date.now() }
      ]);
    }
  }, []);

  const sendCompanionTextMessage = useCallback(async (text: string): Promise<string | null> => {
    const trimmed = text.trim();
    if (!trimmed) return null;

    // Add user question to transcript immediately
    setLiveTranscript(prev => [
      ...prev,
      { id: 'u-' + Date.now(), sender: 'user', text: trimmed, timestamp: Date.now() }
    ]);

    // If live voice WebSocket is ready and active, route directly into the Live session
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && isLiveReadyRef.current) {
      activeModelTurnIdRef.current = null;
      activeUserTurnIdRef.current = null;
      wsRef.current.send(JSON.stringify({ type: 'text', text: trimmed }));
      return null;
    }

    // Otherwise use companion chat API endpoint
    try {
      setIsModelSpeaking(true);
      const historySnapshot = liveTranscriptRef.current
        .slice(-8)
        .filter(t => !t.text.startsWith('Error:'))
        .map(t => ({ sender: t.sender, text: t.text }));

      const res = await fetch('/api/gemini/companion-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: historySnapshot,
          activeTab: currentTabRef.current,
        }),
      });

      const rawBody = await res.text();
      let data: { text?: string; error?: string } = {};
      try {
        data = rawBody ? JSON.parse(rawBody) : {};
      } catch {
        data = { error: rawBody || `Zephyr returned status ${res.status}` };
      }
      setIsModelSpeaking(false);

      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch response from Zephyr');
      }

      const answer = data.text || '';
      if (!answer.trim()) {
        throw new Error('Zephyr returned an empty response. Please try again.');
      }

      setLiveTranscript(prev => [
        ...prev,
        { id: 'm-' + Date.now(), sender: 'model', text: answer, timestamp: Date.now() }
      ]);
      return answer;
    } catch (err: any) {
      setIsModelSpeaking(false);
      const errorMsg = `Error: ${err.message || 'Could not communicate with Zephyr'}`;
      setLiveTranscript(prev => [
        ...prev,
        { id: 'm-' + Date.now(), sender: 'model', text: errorMsg, timestamp: Date.now() }
      ]);
      return null;
    }
  }, []);

  // Clean up on unmount of App
  useEffect(() => {
    return () => {
      stopVoiceSession();
    };
  }, [stopVoiceSession]);

  return (
    <AiAgentContext.Provider
      value={{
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
        sendLiveTextMessage,
        sendCompanionTextMessage,
        clearTranscript,
        isCompanionOpen,
        setIsCompanionOpen,
        isMinimized,
        setIsMinimized,
        activeTab,
      }}
    >
      {children}
    </AiAgentContext.Provider>
  );
};

export const useAiAgent = () => {
  const context = useContext(AiAgentContext);
  if (!context) {
    throw new Error('useAiAgent must be used within an AiAgentProvider');
  }
  return context;
};
