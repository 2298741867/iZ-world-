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
  const nextStartTimeRef = useRef<number>(0);
  const isMutedRef = useRef<boolean>(false);
  const speakingTimeoutRef = useRef<any>(null);
  const currentTabRef = useRef<string>(activeTab);

  useEffect(() => {
    currentTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    isMutedRef.current = isMicMuted;
  }, [isMicMuted]);

  const toggleMute = useCallback(() => {
    setIsMicMuted(prev => !prev);
  }, []);

  const clearTranscript = useCallback(() => {
    setLiveTranscript([]);
  }, []);

  const playRawPcmChunk = useCallback((base64Audio: string) => {
    try {
      const outputCtx = outputAudioCtxRef.current;
      if (!outputCtx) return;

      const binary = atob(base64Audio);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }

      const pcm16 = new Int16Array(bytes.buffer);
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

      sourceNode.start(nextStartTimeRef.current);
      nextStartTimeRef.current += audioBuffer.duration;

      // Indicate model is speaking
      setIsModelSpeaking(true);
      if (speakingTimeoutRef.current) {
        clearTimeout(speakingTimeoutRef.current);
      }
      const durationMs = Math.max(500, (nextStartTimeRef.current - currentTime) * 1000);
      speakingTimeoutRef.current = setTimeout(() => {
        setIsModelSpeaking(false);
      }, durationMs);
    } catch (err) {
      console.error('Error decoding/playing PCM chunk:', err);
    }
  }, []);

  const stopVoiceSession = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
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
    if (speakingTimeoutRef.current) {
      clearTimeout(speakingTimeoutRef.current);
    }
    setIsVoiceConnected(false);
    setIsVoiceConnecting(false);
    setIsModelSpeaking(false);
    setIsUserSpeaking(false);
    setAudioVolumeLevel(0);
    setVoiceStatusText('Voice session stopped.');
  }, []);

  const startVoiceSession = useCallback(async () => {
    try {
      setIsVoiceConnecting(true);
      setVoiceError(null);
      setVoiceStatusText('Requesting microphone access...');

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      setVoiceStatusText('Connecting to gemini-3.8-live WebSocket...');
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/api/live`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      // Audio contexts: 16kHz for input mic, 24kHz for model output
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const inputCtx = new AudioCtx({ sampleRate: 16000 });
      const outputCtx = new AudioCtx({ sampleRate: 24000 });
      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      ws.onopen = () => {
        setIsVoiceConnecting(false);
        setIsVoiceConnected(true);
        setVoiceStatusText('Voice session active. Zephyr will accompany you anywhere on the website.');

        // Stream mic input
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        scriptProcessorRef.current = processor;

        processor.onaudioprocess = (e) => {
          if (isMutedRef.current || ws.readyState !== WebSocket.OPEN) {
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

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'audio' && data.audio) {
            playRawPcmChunk(data.audio);
          } else if (data.type === 'modelText' && data.text) {
            setLiveTranscript(prev => {
              const last = prev[prev.length - 1];
              if (last && last.sender === 'model' && Date.now() - last.timestamp < 4000) {
                return [...prev.slice(0, -1), { ...last, text: last.text + ' ' + data.text }];
              }
              return [...prev, { id: 'm-' + Date.now(), sender: 'model', text: data.text, timestamp: Date.now() }];
            });
          } else if (data.type === 'userText' && data.text) {
            setLiveTranscript(prev => [
              ...prev,
              { id: 'u-' + Date.now(), sender: 'user', text: data.text, timestamp: Date.now() }
            ]);
          } else if (data.type === 'interrupted') {
            if (outputAudioCtxRef.current) {
              nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
            }
            setIsModelSpeaking(false);
          } else if (data.type === 'error') {
            setVoiceError(data.message);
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
        setIsVoiceConnected(false);
        setIsVoiceConnecting(false);
        setIsModelSpeaking(false);
        setVoiceStatusText('Voice session closed.');
      };

    } catch (err: any) {
      console.error('Failed to start voice session:', err);
      setIsVoiceConnecting(false);
      setIsVoiceConnected(false);
      
      let userMsg = err.message || 'Microphone access or network connection failed';
      if (err.name === 'NotAllowedError' || err.message?.includes('Permission denied') || err.message?.includes('permission denied')) {
        userMsg = 'Microphone permission was denied by your browser. Please tap the lock / media icon in your browser address bar to allow microphone access, or use the interactive text chat below.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        userMsg = 'No microphone device was detected. You can chat with Zephyr using the text input below.';
      }

      setVoiceError(userMsg);
      setVoiceStatusText('Microphone permission needed.');
    }
  }, [playRawPcmChunk, stopVoiceSession]);

  const sendLiveTextMessage = useCallback((text: string) => {
    if (!text.trim()) return;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'text', text }));
      setLiveTranscript(prev => [
        ...prev,
        { id: 'u-' + Date.now(), sender: 'user', text, timestamp: Date.now() }
      ]);
    }
  }, []);

  const sendCompanionTextMessage = useCallback(async (text: string): Promise<string | null> => {
    if (!text.trim()) return null;

    // Add user question to transcript
    setLiveTranscript(prev => [
      ...prev,
      { id: 'u-' + Date.now(), sender: 'user', text, timestamp: Date.now() }
    ]);

    // If live voice WebSocket is active, we can send it directly
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'text', text }));
      return null;
    }

    // Otherwise use companion chat API endpoint
    try {
      setIsModelSpeaking(true);
      const res = await fetch('/api/gemini/companion-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: liveTranscript.slice(-6).map(t => ({ sender: t.sender, text: t.text })),
          activeTab: currentTabRef.current,
        }),
      });

      const data = await res.json();
      setIsModelSpeaking(false);

      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch response');
      }

      const answer = data.text;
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
  }, [liveTranscript]);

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
