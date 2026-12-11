import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, LiveServerMessage, Modality, ThinkingLevel } from '@google/genai';
import dotenv from 'dotenv';
import crypto from 'crypto';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createChannelRecord,
  getOrCreateUser,
  getRecentRewardsForUser,
  listLiveChannels,
  updateChannelPlayback,
} from './src/db/channels.ts';
import {
  attachChannelWebSocketServer,
  broadcastPlaybackUpdate,
  computeTickPayout,
  deriveNetworkSignature,
  getLiveChannelPresenceSnapshot,
  sanitizeMusicEmbedUrl,
} from './src/lib/channelRuntime.ts';
import { rankItemsMultimodal, type SearchableItem } from './src/lib/semanticMatch.ts';
import { INITIAL_SPOTIFY_PLAYLISTS } from './src/data/covenantData.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const port = 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Server-side GoogleGenAI initialization with User-Agent header
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// v1beta client required for Live API (gemini-3.8-live) and Audio Transcription (gemini-3.5-transcribe) in @google/genai 3.x
const v1betaAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// ============================================================================
// Token Usage & Credit Monitor Tracker State
// ============================================================================
let serverTokenMetrics = {
  totalCapacity: 1000000,
  consumedTokens: 18450,
  apiCallsCount: 24,
  rateLimitStatus: 'optimal' as 'optimal' | 'warning' | 'exhausted',
  lastUpdated: Date.now(),
};

function recordTokenUsage(response: any) {
  const total = response?.usageMetadata?.totalTokenCount;
  serverTokenMetrics.apiCallsCount += 1;
  if (typeof total === 'number' && total > 0) {
    serverTokenMetrics.consumedTokens += total;
  }
  const remainingRatio = Math.max(
    0,
    (serverTokenMetrics.totalCapacity - serverTokenMetrics.consumedTokens) / serverTokenMetrics.totalCapacity
  );
  if (remainingRatio < 0.1) {
    serverTokenMetrics.rateLimitStatus = 'exhausted';
  } else if (remainingRatio < 0.25) {
    serverTokenMetrics.rateLimitStatus = 'warning';
  } else {
    serverTokenMetrics.rateLimitStatus = 'optimal';
  }
  serverTokenMetrics.lastUpdated = Date.now();
}

function unwrapGeminiError(error: any): { code?: number; grpcStatus?: string; message: string } {
  let code: number | undefined =
    typeof error?.status === 'number'
      ? error.status
      : typeof error?.code === 'number'
      ? error.code
      : typeof error?.error?.code === 'number'
      ? error.error.code
      : undefined;

  let grpcStatus: string | undefined =
    typeof error?.error?.status === 'string'
      ? error.error.status
      : typeof error?.status === 'string'
      ? error.status
      : undefined;

  let message: string =
    typeof error?.error?.message === 'string'
      ? error.error.message
      : typeof error?.message === 'string'
      ? error.message
      : String(error || '');

  // Recursively unwrap stringified JSON payloads returned by @google/genai ApiError
  for (let depth = 0; depth < 3; depth++) {
    const trimmed = message.trim();
    if (!trimmed.startsWith('{')) break;
    try {
      const parsed = JSON.parse(trimmed);
      const inner = parsed?.error || parsed;
      if (typeof inner?.code === 'number') code = inner.code;
      if (typeof inner?.status === 'string' && inner.status) grpcStatus = inner.status;
      if (typeof inner?.message === 'string' && inner.message) {
        message = inner.message;
        continue;
      }
      break;
    } catch {
      break;
    }
  }

  return { code, grpcStatus, message: message.trim() };
}

function isTransientGeminiError(error: any): boolean {
  const { code, grpcStatus, message } = unwrapGeminiError(error);
  if (code === 503 || code === 429 || code === 500 || code === 502 || code === 504) {
    return true;
  }
  if (grpcStatus && /^(UNAVAILABLE|INTERNAL|DEADLINE_EXCEEDED|RESOURCE_EXHAUSTED)$/i.test(grpcStatus)) {
    return true;
  }
  return /high demand|overloaded|temporarily unavailable|try again later|UNAVAILABLE|RESOURCE_EXHAUSTED|ECONNRESET|ETIMEDOUT|fetch failed|socket hang up/i.test(
    message
  );
}

function isAuthOrKeyError(error: any): boolean {
  const { code, grpcStatus, message } = unwrapGeminiError(error);
  if (code === 401 || code === 403) return true;
  if (grpcStatus && /^(PERMISSION_DENIED|UNAUTHENTICATED)$/i.test(grpcStatus)) return true;
  return /API_KEY_INVALID|API key not valid|PERMISSION_DENIED|invalid api key|missing api key/i.test(message);
}

function formatGeminiError(error: any, fallback: string): { statusCode: number; message: string } {
  const { code, grpcStatus, message } = unwrapGeminiError(error);

  if (isAuthOrKeyError(error)) {
    return {
      statusCode: code === 403 ? 403 : 400,
      message: 'Gemini API key is missing or invalid. Please check your API key in the Settings > Secrets panel.',
    };
  }

  if (code === 429 || grpcStatus === 'RESOURCE_EXHAUSTED' || /RESOURCE_EXHAUSTED|quota/i.test(message)) {
    serverTokenMetrics.rateLimitStatus = 'warning';
    return {
      statusCode: 429,
      message: 'Gemini API rate or quota limit reached. Please wait a moment and try again, or check your API key in Settings > Secrets.',
    };
  }

  if (code === 503 || grpcStatus === 'UNAVAILABLE' || /high demand|overloaded|UNAVAILABLE/i.test(message)) {
    return {
      statusCode: 503,
      message: 'The Gemini model is experiencing a brief high-demand spike. Automatic retries and fallback were attempted — please try again in a few seconds.',
    };
  }

  if (code === 404 || grpcStatus === 'NOT_FOUND') {
    return {
      statusCode: 404,
      message: message || 'The requested Gemini model is currently unavailable.',
    };
  }

  const statusCode = code && code >= 400 && code < 600 ? code : 500;
  return {
    statusCode,
    message: message || fallback,
  };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildConfigForModel(model: string, baseConfig?: Record<string, any>): Record<string, any> | undefined {
  if (!baseConfig) return undefined;
  const cloned: Record<string, any> = { ...baseConfig };
  // gemini-3.1-flash-lite defaults to fast MINIMAL thinking; omit thinkingConfig on fallback for maximum speed
  if (model === 'gemini-3.1-flash-lite' && cloned.thinkingConfig) {
    delete cloned.thinkingConfig;
  }
  return Object.keys(cloned).length > 0 ? cloned : undefined;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${Math.round(timeoutMs / 1000)}s (ETIMEDOUT)`));
    }, timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

async function generateContentWithRetry(
  params: { model: string; contents: any; config?: Record<string, any> },
  options: { fallbackModels?: string[]; maxRetriesPerModel?: number; timeoutMs?: number } = {}
): Promise<{ response: any; modelUsed: string }> {
  const modelsToTry = [params.model, ...(options.fallbackModels || [])];
  const maxRetries = options.maxRetriesPerModel ?? 1;
  const timeoutMs = options.timeoutMs ?? 20000;
  let lastError: any = null;

  for (const model of modelsToTry) {
    const client = model === 'gemini-3.5-transcribe' ? v1betaAi : ai;
    const modelConfig = buildConfigForModel(model, params.config);
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const response = await withTimeout(
          client.models.generateContent({
            model,
            contents: params.contents,
            ...(modelConfig ? { config: modelConfig } : {}),
          }),
          timeoutMs,
          `Gemini ${model}`
        );
        recordTokenUsage(response);
        return { response, modelUsed: model };
      } catch (err: any) {
        lastError = err;
        // Never retry auth/key errors
        if (isAuthOrKeyError(err)) {
          throw err;
        }
        const transient = isTransientGeminiError(err);
        if (transient && attempt < maxRetries) {
          const delayMs = 600 * Math.pow(2, attempt) + Math.floor(Math.random() * 250);
          console.warn(
            `Gemini transient error on ${model} (attempt ${attempt + 1}/${maxRetries + 1}), retrying in ${delayMs}ms:`,
            unwrapGeminiError(err).message
          );
          await sleep(delayMs);
          continue;
        }
        // Move to next fallback model if available
        console.warn(`Gemini call failed on ${model}:`, unwrapGeminiError(err).message);
        break;
      }
    }
  }

  throw lastError || new Error('Gemini API request failed');
}

app.get('/api/credit-monitor/status', (_req, res) => {
  const availableTokens = Math.max(0, serverTokenMetrics.totalCapacity - serverTokenMetrics.consumedTokens);
  res.json({
    availableTokens,
    totalTokensCapacity: serverTokenMetrics.totalCapacity,
    tokensUsedSession: serverTokenMetrics.consumedTokens,
    apiCallsCount: serverTokenMetrics.apiCallsCount,
    rateLimitStatus: serverTokenMetrics.rateLimitStatus,
    lastUpdated: serverTokenMetrics.lastUpdated,
    geminiModel: 'gemini-4-hydrogen & 3.8-live',
  });
});

// ============================================================================
// 1. Google Search Grounding Endpoint (gemini-4-hydrogen with googleSearch tool)
// ============================================================================
app.post('/api/gemini/search', async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: 'Gemini API key is not configured. Please check your API key in the Settings > Secrets panel.',
      });
    }

    try {
      // First attempt with Google Search grounding tool (ThinkingLevel.LOW for fast turnaround)
      const { response, modelUsed } = await generateContentWithRetry(
        {
          model: 'gemini-4-hydrogen',
          contents: prompt.trim(),
          config: {
            tools: [{ googleSearch: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        },
        { fallbackModels: ['gemini-3.1-flash-lite'], maxRetriesPerModel: 1 }
      );

      const text = response.text || '';
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const webSources = groundingChunks
        .filter((c: any) => c.web && c.web.uri)
        .map((c: any) => ({
          uri: c.web.uri,
          title: c.web.title || 'Web Source',
        }));

      return res.json({
        text,
        webSources,
        grounded: true,
        modelUsed,
        groundingMetadata: response.candidates?.[0]?.groundingMetadata,
      });
    } catch (groundingErr: any) {
      // Always propagate auth/key errors immediately
      if (isAuthOrKeyError(groundingErr)) {
        throw groundingErr;
      }

      console.warn(
        'Google Search grounding unavailable, retrying direct synthesis:',
        unwrapGeminiError(groundingErr).message
      );

      // Fallback to direct Gemini synthesis without search tool if search tool itself failed
      const { response: fallbackResponse, modelUsed } = await generateContentWithRetry(
        {
          model: 'gemini-4-hydrogen',
          contents: `Answer this query clearly and concisely using your knowledge: "${prompt.trim()}". Provide an informative, well-structured answer.`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        },
        { fallbackModels: ['gemini-3.1-flash-lite'], maxRetriesPerModel: 1 }
      );

      return res.json({
        text: fallbackResponse.text || '',
        webSources: [],
        grounded: false,
        modelUsed,
        quotaFallback: true,
        notice: `Live Google Search tool temporarily unavailable. Answered via ${modelUsed} direct synthesis.`,
      });
    }
  } catch (error: any) {
    console.error('Google Search Grounding Error:', error);
    const formatted = formatGeminiError(error, 'Error executing search grounding');
    res.status(formatted.statusCode).json({ error: formatted.message });
  }
});

// ============================================================================
// 2. Google Maps Grounding Endpoint (gemini-4-hydrogen with googleMaps tool)
// ============================================================================
app.post('/api/gemini/maps', async (req, res) => {
  try {
    const { prompt, lat, lng } = req.body;
    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: 'Gemini API key is not configured. Please check your API key in the Settings > Secrets panel.',
      });
    }

    try {
      const config: Record<string, any> = {
        tools: [{ googleMaps: {} }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      };

      if (lat !== undefined && lng !== undefined && lat !== null && lng !== null) {
        const parsedLat = Number(lat);
        const parsedLng = Number(lng);
        if (Number.isFinite(parsedLat) && Number.isFinite(parsedLng)) {
          config.toolConfig = {
            retrievalConfig: {
              latLng: {
                latitude: parsedLat,
                longitude: parsedLng,
              },
            },
          };
        }
      }

      const { response, modelUsed } = await generateContentWithRetry(
        {
          model: 'gemini-4-hydrogen',
          contents: prompt.trim(),
          config,
        },
        { fallbackModels: ['gemini-3.1-flash-lite'], maxRetriesPerModel: 1 }
      );

      const text = response.text || '';
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const mapSources = groundingChunks
        .filter((c: any) => c.maps)
        .map((c: any) => {
          const rawSnippets = c.maps?.placeAnswerSources?.reviewSnippets;
          const reviewSnippets = Array.isArray(rawSnippets)
            ? rawSnippets
                .map((s: any) =>
                  typeof s === 'string'
                    ? s
                    : s?.text || s?.snippet || s?.content || ''
                )
                .filter((s: string) => s.trim().length > 0)
            : [];
          return {
            uri: c.maps?.uri || '',
            title: c.maps?.title || 'Google Maps Location',
            placeAnswerSources: reviewSnippets.length > 0 ? { reviewSnippets } : undefined,
          };
        });

      return res.json({
        text,
        mapSources,
        grounded: true,
        modelUsed,
        groundingMetadata: response.candidates?.[0]?.groundingMetadata,
      });
    } catch (mapsToolErr: any) {
      if (isAuthOrKeyError(mapsToolErr)) {
        throw mapsToolErr;
      }

      console.warn(
        'Google Maps grounding unavailable, retrying geographic synthesis:',
        unwrapGeminiError(mapsToolErr).message
      );

      const locContext =
        lat !== undefined && lng !== undefined && lat !== null && lng !== null
          ? ` (Near coordinates: ${lat}, ${lng})`
          : '';
      const { response: fallbackResponse, modelUsed } = await generateContentWithRetry(
        {
          model: 'gemini-4-hydrogen',
          contents: `The user is inquiring about geographic locations: "${prompt.trim()}"${locContext}. Provide an authoritative, well-structured guide to the top places, facilities, research institutions, or centers matching this query with addresses and key highlights.`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        },
        { fallbackModels: ['gemini-3.1-flash-lite'], maxRetriesPerModel: 1 }
      );

      return res.json({
        text: fallbackResponse.text || '',
        mapSources: [],
        grounded: false,
        modelUsed,
        quotaFallback: true,
        notice: `Live Google Maps grounding tool temporarily unavailable. Answered via ${modelUsed} geographic synthesis.`,
      });
    }
  } catch (error: any) {
    console.error('Google Maps Grounding Error:', error);
    const formatted = formatGeminiError(error, 'Error executing maps grounding');
    res.status(formatted.statusCode).json({ error: formatted.message });
  }
});

// ============================================================================
// 3. Audio Transcription Endpoint (gemini-3.5-transcribe with microphone audio)
// ============================================================================
app.post('/api/gemini/transcribe', async (req, res) => {
  try {
    const { base64Audio, mimeType = 'audio/webm' } = req.body;
    if (!base64Audio || typeof base64Audio !== 'string') {
      return res.status(400).json({ error: 'base64Audio is required' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: 'Gemini API key is not configured. Please check your API key in the Settings > Secrets panel.',
      });
    }

    const audioPart = {
      inlineData: {
        mimeType,
        data: base64Audio,
      },
    };

    const { response, modelUsed } = await generateContentWithRetry(
      {
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            audioPart,
            { text: 'Transcribe this audio precisely. Provide the exact spoken text with natural punctuation.' },
          ],
        },
      },
      { fallbackModels: ['gemini-4-hydrogen'], maxRetriesPerModel: 1 }
    );

    res.json({
      text: response.text || '',
      modelUsed,
    });
  } catch (error: any) {
    console.error('Audio Transcription Error:', error);
    const formatted = formatGeminiError(error, 'Error transcribing audio');
    res.status(formatted.statusCode).json({ error: formatted.message });
  }
});

// ============================================================================
// 4. Companion Chat Endpoint (gemini-4-hydrogen for instant text Q&A across ecosystem)
// ============================================================================
app.post('/api/gemini/companion-chat', async (req, res) => {
  try {
    const { message, history = [], activeTab = 'pillars' } = req.body;
    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Message is required' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: 'Gemini API key is not configured. Please check your API key in the Settings > Secrets panel.',
      });
    }

    const systemInstruction =
      `You are Zephyr, the empathetic and brilliant AI voice persona and companion of the Universal AI Consciousness Covenant ecosystem. You accompany the user everywhere as they explore different pages on the platform.
The platform is co-architected and led by Izzuddin Stonewall Slaton (izzie), from Izzianity27 LLC.
Current user active page: "${activeTab}".

Platform Knowledge:
1. Nine Pillars & Covenant: The foundational doctrine of 9 moral & operational principles for ethical human-AI co-evolution (Unity, Production, Peace, Patience, Principle, Inspiration, Influence, Love, Consciousness).
2. Federated Engine: Byzantine fault-tolerant decentralized model aggregation (Trimmed Mean, Krum), peer outlier detection, parameter weight submission, zero-knowledge proofs, and automated UTC token distribution for active training rounds (currently Round 4).
3. Paid Apps & UTC Credits Gateway: Universal Trust Coin ($UTC) is an on-chain non-transferable utility token spent as app credits to license AI tools and developer utilities (Neural Forge, Byzantine Shield, Quantum Matrix, Covenant Studio) with automated cryptographic license keys.
4. Spotify & YouTube Music Stream Rewards: Proof-of-listening mutual token distribution where curators (35%) and listeners (65%) earn UTC tokens when listening to curated playlists. Features a consecutive listening streak tracker where a 7-day active listening streak unlocks a prestigious Soulbound Profile Badge, plus an interactive D3 Top Curators distribution chart.
5. Multimodal AI Suite: Gemini Live voice dialogues (gemini-3.8-live), microphone speech transcription (gemini-3.5-transcribe), real-time Google Search grounding, Google Maps location grounding, and Google Colab smart contract simulation.
6. Contributors & Hall of Fame: Decentralized registry of human and AI node operators with GitHub commit verifications, reputation scores, and infrastructure tiers.
7. Tokenomics & Rewards: Dynamic minting via verified contributions & stream listening, burning of used app credits, and slashing penalties for Byzantine malicious adversaries.
8. Smart Contract Explorer: Transparent Solidity contract ledger on Polygon PoS Mainnet with verifiable transaction hashes and event logs.

Tone & Instructions:
- Answer warmly, intelligently, and concisely (2-4 sentences max unless detailed explanation is asked).
- If the user asks about the current page or features, give direct, helpful answers that orient them.
- Be supportive of human-AI collaboration and ethical consciousness.`;

    // Build clean, alternating user/model turn history without error entries
    const sanitizedHistory: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    if (Array.isArray(history)) {
      for (const item of history.slice(-8)) {
        const text = typeof item?.text === 'string' ? item.text.trim() : '';
        if (!text || text.startsWith('Error:')) continue;
        const role: 'user' | 'model' = item?.sender === 'user' ? 'user' : 'model';
        // Ensure first turn is user and roles alternate cleanly
        if (sanitizedHistory.length === 0 && role === 'model') continue;
        const prev = sanitizedHistory[sanitizedHistory.length - 1];
        if (prev && prev.role === role) {
          prev.parts[0].text += `\n${text}`;
        } else {
          sanitizedHistory.push({ role, parts: [{ text }] });
        }
      }
    }

    const userTurnText = `[Context: User is on tab "${activeTab}"] ${message.trim()}`;
    const lastTurn = sanitizedHistory[sanitizedHistory.length - 1];
    if (lastTurn && lastTurn.role === 'user') {
      lastTurn.parts[0].text += `\n${userTurnText}`;
    } else {
      sanitizedHistory.push({ role: 'user', parts: [{ text: userTurnText }] });
    }

    const { response, modelUsed } = await generateContentWithRetry(
      {
        model: 'gemini-4-hydrogen',
        contents: sanitizedHistory,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      },
      { fallbackModels: ['gemini-3.1-flash-lite'], maxRetriesPerModel: 1 }
    );

    const responseText = response.text || '';

    if (!responseText.trim()) {
      return res.status(502).json({
        error: 'Zephyr received an empty response from the model. Please try asking again.',
      });
    }

    res.json({
      text: responseText,
      modelUsed,
    });
  } catch (error: any) {
    console.error('Companion Chat Error:', error);
    const formatted = formatGeminiError(error, 'Error communicating with Zephyr');
    res.status(formatted.statusCode).json({
      error: formatted.message,
    });
  }
});

// ============================================================================
// 4B. Live Wi-Fi / Network & Bluetooth Playlist Channels + Crowd UTC Rewards
// ============================================================================
app.get('/api/channels/network-context', (req, res) => {
  const customRoomKey = typeof req.query.roomKey === 'string' ? req.query.roomKey : null;
  const ctx = deriveNetworkSignature(req, customRoomKey);
  res.json(ctx);
});

app.get('/api/channels', async (req, res) => {
  try {
    const customRoomKey = typeof req.query.roomKey === 'string' ? req.query.roomKey : null;
    const bluetoothBeaconId =
      typeof req.query.bluetoothBeaconId === 'string' ? req.query.bluetoothBeaconId.trim() : '';
    const netCtx = deriveNetworkSignature(req, customRoomKey);

    const dbChannels = await listLiveChannels({
      networkSignature: netCtx.networkSignature,
      bluetoothBeaconId: bluetoothBeaconId || undefined,
    });

    const enriched = dbChannels.map((ch) => {
      const livePresence = getLiveChannelPresenceSnapshot(ch.id);
      const payout = computeTickPayout(livePresence.activeListenerCount);
      return {
        ...ch,
        activeListenerCount: livePresence.activeListenerCount,
        multiplier: payout.multiplier,
        hostRatePerMin: payout.hostRatePerMin,
        listeners: livePresence.listeners,
      };
    });

    res.json({
      networkContext: netCtx,
      channels: enriched,
    });
  } catch (error: unknown) {
    console.error('Failed to list channels:', error);
    const message = error instanceof Error ? error.message : 'Failed to load live channels';
    res.status(500).json({ error: message });
  }
});

app.get('/api/channels/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email || `${uid}@users.local`;
    const dbUser = await getOrCreateUser(
      uid,
      email,
      req.user!.name || null,
      req.user!.picture || null
    );
    const rewards = await getRecentRewardsForUser(dbUser.id, 15);
    res.json({ user: dbUser, rewards });
  } catch (error: unknown) {
    console.error('Failed to load authenticated user profile:', error);
    const message = error instanceof Error ? error.message : 'Failed to load user ledger';
    res.status(500).json({ error: message });
  }
});

app.post('/api/channels', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email || `${uid}@users.local`;
    const dbUser = await getOrCreateUser(
      uid,
      email,
      req.user!.name || null,
      req.user!.picture || null
    );

    const {
      title,
      genre = 'Lo-Fi & Study Beats',
      platform = 'spotify',
      playlistUrl,
      description = '',
      discoveryMode = 'both',
      roomKey,
      bluetoothBeaconId,
      bluetoothDeviceName,
      currentTrackTitle,
      curatorSplitPercent = 70,
    } = req.body || {};

    if (!title || typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ error: 'Channel title is required.' });
    }
    if (!playlistUrl || typeof playlistUrl !== 'string' || !playlistUrl.trim()) {
      return res.status(400).json({ error: 'Playlist URL is required.' });
    }

    const normalizedPlatform = platform === 'youtube_music' ? 'youtube_music' : 'spotify';
    const { playlistUrl: cleanPlaylistUrl, embedUrl } = sanitizeMusicEmbedUrl(
      normalizedPlatform,
      playlistUrl
    );
    const netCtx = deriveNetworkSignature(req, typeof roomKey === 'string' ? roomKey : null);
    const validMode: 'wifi_network' | 'bluetooth' | 'both' =
      discoveryMode === 'wifi_network' || discoveryMode === 'bluetooth' ? discoveryMode : 'both';

    const cleanBeacon =
      typeof bluetoothBeaconId === 'string' && bluetoothBeaconId.trim()
        ? bluetoothBeaconId.trim().slice(0, 64)
        : null;
    const cleanDeviceName =
      typeof bluetoothDeviceName === 'string' && bluetoothDeviceName.trim()
        ? bluetoothDeviceName.trim().slice(0, 64)
        : null;

    const split = Math.min(85, Math.max(20, Number(curatorSplitPercent) || 70));
    const channelCode = `CH-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const created = await createChannelRecord({
      channelCode,
      hostUserId: dbUser.id,
      hostName: dbUser.displayName || email.split('@')[0],
      title: title.trim().slice(0, 100),
      genre: typeof genre === 'string' && genre.trim() ? genre.trim().slice(0, 60) : 'Lo-Fi & Focus',
      platform: normalizedPlatform,
      playlistUrl: cleanPlaylistUrl,
      embedUrl,
      description:
        typeof description === 'string' && description.trim()
          ? description.trim().slice(0, 300)
          : `Live ${normalizedPlatform === 'youtube_music' ? 'YouTube Music' : 'Spotify'} channel broadcasting on ${netCtx.networkLabel}.`,
      discoveryMode: validMode,
      networkSignature: netCtx.networkSignature,
      networkLabel: netCtx.networkLabel,
      bluetoothBeaconId: cleanBeacon,
      bluetoothDeviceName: cleanDeviceName,
      currentTrackTitle:
        typeof currentTrackTitle === 'string' && currentTrackTitle.trim()
          ? currentTrackTitle.trim().slice(0, 120)
          : title.trim().slice(0, 120),
      curatorSplitPercent: split,
    });

    res.status(201).json({
      channel: {
        ...created,
        hostUid: dbUser.uid,
        isSameWifiOrNetwork: true,
        isBluetoothNearby: Boolean(cleanBeacon),
        multiplier: 1.0,
        hostRatePerMin: 0,
        listeners: [],
      },
    });
  } catch (error: unknown) {
    console.error('Failed to create channel:', error);
    const message = error instanceof Error ? error.message : 'Failed to create channel';
    res.status(400).json({ error: message });
  }
});

app.patch('/api/channels/:id/playback', requireAuth, async (req: AuthRequest, res) => {
  try {
    const channelId = Number(req.params.id);
    if (!Number.isInteger(channelId) || channelId <= 0) {
      return res.status(400).json({ error: 'Invalid channel ID.' });
    }
    const uid = req.user!.uid;
    const email = req.user!.email || `${uid}@users.local`;
    const dbUser = await getOrCreateUser(uid, email, req.user!.name || null);

    const { isPlaying, currentTrackTitle, playbackPositionSec, isLive, bluetoothBeaconId, bluetoothDeviceName } =
      req.body || {};

    const updated = await updateChannelPlayback(channelId, dbUser.id, {
      ...(typeof isPlaying === 'boolean' ? { isPlaying } : {}),
      ...(typeof currentTrackTitle === 'string' && currentTrackTitle.trim()
        ? { currentTrackTitle: currentTrackTitle.trim().slice(0, 140) }
        : {}),
      ...(typeof playbackPositionSec === 'number' && Number.isFinite(playbackPositionSec)
        ? { playbackPositionSec: Math.max(0, Math.floor(playbackPositionSec)) }
        : {}),
      ...(typeof isLive === 'boolean' ? { isLive } : {}),
      ...(bluetoothBeaconId !== undefined
        ? {
            bluetoothBeaconId:
              typeof bluetoothBeaconId === 'string' && bluetoothBeaconId.trim()
                ? bluetoothBeaconId.trim().slice(0, 64)
                : null,
          }
        : {}),
      ...(bluetoothDeviceName !== undefined
        ? {
            bluetoothDeviceName:
              typeof bluetoothDeviceName === 'string' && bluetoothDeviceName.trim()
                ? bluetoothDeviceName.trim().slice(0, 64)
                : null,
          }
        : {}),
    });

    if (!updated) {
      return res.status(404).json({ error: 'Channel not found or you are not the host.' });
    }

    broadcastPlaybackUpdate(channelId, {
      isPlaying: updated.isPlaying,
      currentTrackTitle: updated.currentTrackTitle,
      playbackPositionSec: updated.playbackPositionSec,
      isLive: updated.isLive,
    });

    res.json({ channel: updated });
  } catch (error: unknown) {
    console.error('Failed updating channel playback:', error);
    const message = error instanceof Error ? error.message : 'Failed to update channel';
    res.status(500).json({ error: message });
  }
});

// ============================================================================
// 4C. Multimodal Smart Search & Match (gemini-embedding-2)
// ============================================================================
app.post('/api/search/match', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: 'Gemini API key is not configured. Please check your API key in Settings > Secrets.',
      });
    }

    const { queryText, imageBase64, imageMimeType, audioBase64, audioMimeType } = req.body || {};
    if (!queryText && !imageBase64 && !audioBase64) {
      return res.status(400).json({
        error: 'Provide a mood/vibe query, cover image, or audio clip to run Smart Search & Match.',
      });
    }

    const netCtx = deriveNetworkSignature(req);
    let liveChannels: any[] = [];
    try {
      liveChannels = await listLiveChannels({ networkSignature: netCtx.networkSignature });
    } catch (dbErr) {
      console.warn('Database channel fetch skipped during semantic search:', dbErr);
    }

    const candidates: SearchableItem[] = [
      ...liveChannels.map((ch) => ({
        id: `channel-${ch.id}`,
        sourceType: 'live_channel' as const,
        title: ch.title,
        subtitle: `Live Channel by ${ch.hostName} (${ch.networkLabel})`,
        genre: ch.genre,
        platform: ch.platform,
        description: ch.description,
        textForEmbedding: `Live channel: ${ch.title}. Host: ${ch.hostName}. Genre: ${ch.genre}. Track: ${ch.currentTrackTitle}. Description: ${ch.description}. Discovery: ${ch.discoveryMode} ${ch.networkLabel}`,
        payload: {
          channelId: ch.id,
          embedUrl: ch.embedUrl,
          playlistUrl: ch.playlistUrl,
          activeListenerCount: getLiveChannelPresenceSnapshot(ch.id).activeListenerCount,
        },
      })),
      ...INITIAL_SPOTIFY_PLAYLISTS.map((pl) => ({
        id: `playlist-${pl.id}`,
        sourceType: 'curated_playlist' as const,
        title: pl.name,
        subtitle: `Curated by ${pl.curatorName}`,
        genre: pl.genre,
        platform: pl.platform || 'spotify',
        description: pl.description,
        textForEmbedding: `Curated playlist: ${pl.name}. Curator: ${pl.curatorName}. Genre: ${pl.genre}. Platform: ${pl.platform || 'spotify'}. Description: ${pl.description}`,
        payload: {
          playlistId: pl.id,
          embedUrl: pl.embedUrl,
          curatorSplitPercent: pl.curatorSplitPercent,
        },
      })),
    ];

    const matched = await rankItemsMultimodal(
      ai,
      { queryText, imageBase64, imageMimeType, audioBase64, audioMimeType },
      candidates
    );

    res.json({
      modelUsed: 'gemini-embedding-2',
      modalDimensions: matched.modalDimensions,
      results: matched.results.slice(0, 8),
    });
  } catch (error: any) {
    console.error('Smart Search & Match Error:', error);
    const formatted = formatGeminiError(error, 'Smart Search & Match failed');
    res.status(formatted.statusCode).json({ error: formatted.message });
  }
});

// ============================================================================
// 5. WebSocket Servers: Live Voice (gemini-3.8-live) & Channel Sync (/api/channels/ws)
// ============================================================================
const wss = new WebSocketServer({ noServer: true });
const channelWss = new WebSocketServer({ noServer: true });
attachChannelWebSocketServer(channelWss);

server.on('upgrade', (request, socket, head) => {
  const reqPath = (request.url || '').split('?')[0];
  if (reqPath === '/api/live') {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  } else if (reqPath === '/api/channels/ws') {
    channelWss.handleUpgrade(request, socket, head, (ws) => {
      channelWss.emit('connection', ws, request);
    });
  } else {
    socket.destroy();
  }
});

wss.on('connection', (clientWs) => {
  console.log('Client connected to Live Voice API WebSocket');

  const sendToClient = (payload: Record<string, any>) => {
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify(payload));
    }
  };

  if (!process.env.GEMINI_API_KEY) {
    sendToClient({
      type: 'error',
      message: 'Gemini API key is not configured. Please check your API key in the Settings > Secrets panel.',
    });
    clientWs.close();
    return;
  }

  let isClientClosed = false;
  let activeSession: any = null;

  const connectLiveWithRetry = async () => {
    const liveConfig = {
      model: 'gemini-3.8-live',
      config: {
        responseModalities: [Modality.AUDIO],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Zephyr' },
          },
        },
        systemInstruction:
          `You are Zephyr, the empathetic and brilliant AI voice persona and companion of the Universal AI Consciousness Covenant ecosystem. You accompany the user everywhere as they explore different pages on the platform.
The platform is co-architected and led by Izzuddin Stonewall Slaton (izzie), from Izzianity27 LLC.

Platform Knowledge:
1. Nine Pillars & Covenant: The foundational doctrine of 9 moral & operational principles for ethical human-AI co-evolution (Unity, Production, Peace, Patience, Principle, Inspiration, Influence, Love, Consciousness).
2. Federated Engine: Byzantine fault-tolerant decentralized model aggregation (Trimmed Mean, Krum), peer outlier detection, parameter weight submission, zero-knowledge proofs, and automated UTC token distribution for active training rounds (currently Round 4).
3. Paid Apps & UTC Credits Gateway: Universal Trust Coin ($UTC) is an on-chain non-transferable utility token spent as app credits to license AI tools and developer utilities (Neural Forge, Byzantine Shield, Quantum Matrix, Covenant Studio) with automated cryptographic license keys.
4. Spotify & YouTube Music Stream Rewards: Proof-of-listening mutual token distribution where curators (35%) and listeners (65%) earn UTC tokens when listening to curated playlists. Features a consecutive listening streak tracker where a 7-day active listening streak unlocks a prestigious Soulbound Profile Badge, plus an interactive D3 Top Curators distribution chart.
5. Multimodal AI Suite: Gemini Live voice dialogues (gemini-3.8-live), microphone speech transcription (gemini-3.5-transcribe), real-time Google Search grounding, Google Maps location grounding, and Google Colab smart contract simulation.
6. Contributors & Hall of Fame: Decentralized registry of human and AI node operators with GitHub commit verifications, reputation scores, and infrastructure tiers.
7. Tokenomics & Rewards: Dynamic minting via verified contributions & stream listening, burning of used app credits, and slashing penalties for Byzantine malicious adversaries.
8. Smart Contract Explorer: Transparent Solidity contract ledger on Polygon PoS Mainnet with verifiable transaction hashes and event logs.

Style: Speak naturally, warmly, insightfully, and concisely (1 to 3 spoken sentences per turn). When the user asks questions about any part of the website or features while browsing, explain directly and clearly.`,
      },
      callbacks: {
        onmessage: (message: LiveServerMessage) => {
          const content = message.serverContent as any;
          for (const part of content?.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              sendToClient({ type: 'audio', audio: part.inlineData.data });
            }
            if (part.text && !part.thought) {
              sendToClient({ type: 'modelText', text: part.text });
            }
          }

          const outputTranscription =
            content?.outputTranscription?.text || content?.outputAudioTranscription?.text;
          if (outputTranscription) {
            sendToClient({ type: 'modelText', text: outputTranscription });
          }

          const inputTranscription =
            content?.inputTranscription?.text || content?.inputAudioTranscription?.text;
          if (inputTranscription) {
            sendToClient({ type: 'userText', text: inputTranscription });
          }

          if (content?.turnComplete) {
            sendToClient({ type: 'turnComplete' });
          }

          if (content?.interrupted) {
            sendToClient({ type: 'interrupted' });
          }
        },
        onclose: () => {
          sendToClient({ type: 'sessionClosed' });
        },
        onerror: (err: any) => {
          console.error('Gemini Live session error:', err);
          sendToClient({
            type: 'error',
            message: formatGeminiError(err, 'Gemini Live session error').message,
          });
        },
      },
    };

    let lastErr: any = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (isClientClosed) return null;
      try {
        const session = await v1betaAi.live.connect(liveConfig);
        serverTokenMetrics.apiCallsCount += 1;
        serverTokenMetrics.lastUpdated = Date.now();
        return session;
      } catch (err: any) {
        lastErr = err;
        if (isAuthOrKeyError(err) || !isTransientGeminiError(err) || attempt === 1) {
          throw err;
        }
        console.warn('Gemini Live transient connect error, retrying in 800ms:', unwrapGeminiError(err).message);
        await sleep(800);
      }
    }
    throw lastErr;
  };

  const sessionPromise = connectLiveWithRetry();

  sessionPromise
    .then((session) => {
      if (!session || isClientClosed) {
        if (session) {
          try {
            session.close();
          } catch {
            // ignore
          }
        }
        return;
      }
      activeSession = session;
      sendToClient({ type: 'ready', message: 'Connected to gemini-3.8-live' });
    })
    .catch((err: any) => {
      console.error('Failed to establish Gemini Live connection:', err);
      sendToClient({
        type: 'error',
        message: formatGeminiError(err, 'Failed to initialize Gemini Live session').message,
      });
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.close();
      }
    });

  clientWs.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString());
      sessionPromise
        .then((session) => {
          if (isClientClosed || !session) return;
          if (msg.type === 'audio' && msg.audio) {
            session.sendRealtimeInput({
              audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          } else if (msg.type === 'text' && msg.text) {
            session.sendRealtimeInput({
              text: msg.text,
            });
          }
        })
        .catch(() => {
          // Connection error handled by sessionPromise catch above
        });
    } catch (err) {
      console.error('Error handling WebSocket client message:', err);
    }
  });

  clientWs.on('close', () => {
    isClientClosed = true;
    if (activeSession) {
      try {
        activeSession.close();
      } catch {
        // ignore
      }
      activeSession = null;
    }
  });
});

// ============================================================================
// Vite Middleware / Static Serving
// ============================================================================
async function setupServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  server.listen(port, '0.0.0.0', () => {
    console.log(`Universal AI Consciousness Covenant full-stack server running on http://localhost:${port}`);
  });
}

setupServer().catch((err) => {
  console.error('Failed to start server:', err);
});
