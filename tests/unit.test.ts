import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isOriginAllowed,
  isTokenAuthorized,
  isTransientGeminiError,
  recordTokenUsage,
  resolveServerPort,
  serverTokenMetrics,
  timingSafeMatch,
  unwrapGeminiError,
} from '../server.ts';
import { normalizeFeatures, scoreTelemetryHealth } from '../src/ml/tensorflowEngine.ts';
import { CovenantTelemetry } from '../src/telemetry/otel.ts';
import {
  computeCrowdMultiplier,
  computeTickPayout,
  sanitizeMusicEmbedUrl,
} from '../src/lib/channelRuntime.ts';
import { cosineSimilarity } from '../src/lib/semanticMatch.ts';

describe('iZ-world- server security & Gemini error helpers', () => {
  it('timingSafeMatch compares secrets accurately across lengths', () => {
    assert.equal(timingSafeMatch('secret-token-123', 'secret-token-123'), true);
    assert.equal(timingSafeMatch('secret-token-123', 'secret-token-124'), false);
    assert.equal(timingSafeMatch('short', 'much-longer-secret'), false);
  });

  it('defaults origin and token checks cleanly when env allowlists are unset', () => {
    assert.equal(isOriginAllowed(undefined), true);
    assert.equal(isTokenAuthorized(undefined, undefined, undefined), true);
  });

  it('enforces ALLOWED_ORIGINS and API_AUTH_TOKEN when explicitly set', () => {
    const prevOrigins = process.env.ALLOWED_ORIGINS;
    const prevToken = process.env.API_AUTH_TOKEN;
    try {
      process.env.ALLOWED_ORIGINS = 'https://covenant.example,https://app.example';
      process.env.API_AUTH_TOKEN = 'top-secret-token';

      assert.equal(isOriginAllowed('https://covenant.example'), true);
      assert.equal(isOriginAllowed('https://evil.example'), false);
      assert.equal(isOriginAllowed(undefined), false);

      assert.equal(isTokenAuthorized('Bearer top-secret-token'), true);
      assert.equal(isTokenAuthorized(undefined, 'top-secret-token'), true);
      assert.equal(isTokenAuthorized('Bearer wrong-token'), false);
      assert.equal(isTokenAuthorized(undefined, undefined, undefined), false);
    } finally {
      if (prevOrigins === undefined) delete process.env.ALLOWED_ORIGINS;
      else process.env.ALLOWED_ORIGINS = prevOrigins;
      if (prevToken === undefined) delete process.env.API_AUTH_TOKEN;
      else process.env.API_AUTH_TOKEN = prevToken;
    }
  });

  it('resolveServerPort avoids nginx port collisions and honors CLI and Cloud Run ports', () => {
    // AI Studio container: nginx binds 8080, app must bind DEFAULT_APP_PORT (3000)
    assert.equal(
      resolveServerPort({ NGINX_PORT: '8080', PORT: '8080', DEFAULT_APP_PORT: '3000' }, ['node', 'server.ts']),
      3000
    );
    // Standalone Cloud Run: no nginx proxy, honor PORT=8080
    assert.equal(resolveServerPort({ PORT: '8080' }, ['node', 'server.ts']), 8080);
    // Explicit CLI --port flag takes top precedence
    assert.equal(
      resolveServerPort({ NGINX_PORT: '8080', PORT: '8080' }, ['node', 'server.ts', '--port', '4123']),
      4123
    );
    assert.equal(resolveServerPort({ PORT: '8080' }, ['node', 'server.ts', '--port=4200']), 4200);
    // Clean default
    assert.equal(resolveServerPort({}, ['node', 'server.ts']), 3000);
  });

  it('unwraps nested stringified JSON Gemini ApiError payloads and classifies transient errors', () => {
    const wrapped = {
      message: JSON.stringify({
        error: { code: 503, status: 'UNAVAILABLE', message: 'Model overloaded, try again later' },
      }),
    };
    const unwrapped = unwrapGeminiError(wrapped);
    assert.equal(unwrapped.code, 503);
    assert.equal(unwrapped.grpcStatus, 'UNAVAILABLE');
    assert.equal(isTransientGeminiError(wrapped), true);

    const permanent = { status: 400, message: 'Invalid argument in prompt schema' };
    assert.equal(isTransientGeminiError(permanent), false);
  });

  it('tracks token consumption honestly and transitions rateLimitStatus thresholds', () => {
    serverTokenMetrics.consumedTokens = 0;
    serverTokenMetrics.apiCallsCount = 0;
    serverTokenMetrics.totalCapacity = 1000;
    serverTokenMetrics.rateLimitStatus = 'optimal';

    recordTokenUsage({ usageMetadata: { totalTokenCount: 200 } });
    assert.equal(serverTokenMetrics.consumedTokens, 200);
    assert.equal(serverTokenMetrics.apiCallsCount, 1);
    assert.equal(serverTokenMetrics.rateLimitStatus, 'optimal');

    recordTokenUsage({ usageMetadata: { totalTokenCount: 600 } });
    assert.equal(serverTokenMetrics.rateLimitStatus, 'warning');

    recordTokenUsage({ usageMetadata: { totalTokenCount: 150 } });
    assert.equal(serverTokenMetrics.rateLimitStatus, 'exhausted');
  });
});

describe('iZ-world- Live Channels & Semantic Match helpers', () => {
  it('scales crowd UTC multiplier and host rewards monotonically with active listeners', () => {
    assert.equal(computeCrowdMultiplier(0), 1.0);
    assert.equal(computeCrowdMultiplier(1), 1.0);
    assert.equal(computeCrowdMultiplier(3), 1.5);
    assert.equal(computeCrowdMultiplier(5), 2.0);

    const zero = computeTickPayout(0);
    const one = computeTickPayout(1);
    const five = computeTickPayout(5);

    assert.equal(zero.hostRatePerMin, 0);
    assert.equal(one.hostRatePerMin, 1.2);
    assert.equal(five.hostRatePerMin, 12.0);
    assert.ok(five.hostUtcTick > one.hostUtcTick);
  });

  it('sanitizes Spotify and YouTube Music embed URLs and blocks dangerous URI schemes', () => {
    const sp = sanitizeMusicEmbedUrl('spotify', 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M');
    assert.equal(
      sp.embedUrl,
      'https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M?utm_source=generator&theme=0'
    );

    const yt = sanitizeMusicEmbedUrl('youtube_music', 'https://music.youtube.com/playlist?list=PL12345abcde');
    assert.equal(yt.embedUrl, 'https://www.youtube-nocookie.com/embed/videoseries?list=PL12345abcde');

    assert.throws(() => sanitizeMusicEmbedUrl('spotify', 'javascript:alert(1)'), /Invalid playlist URL scheme/i);
    assert.throws(() => sanitizeMusicEmbedUrl('youtube_music', 'data:text/html,xss'), /Invalid playlist URL scheme/i);
  });

  it('computes cosineSimilarity accurately for matching, orthogonal, and inverted vectors', () => {
    assert.ok(Math.abs(cosineSimilarity([1, 2, 3], [1, 2, 3]) - 1) < 1e-9);
    assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
    assert.ok(Math.abs(cosineSimilarity([1, 0], [-1, 0]) + 1) < 1e-9);
  });
});

describe('iZ-world- ML & OpenTelemetry modules', () => {
  it('normalizes telemetry features and scores health deterministically', async () => {
    assert.deepEqual(
      normalizeFeatures({ latencyMs: 0, uptimePct: 100, solarDriftDays: 0, covenantSignals: 9 }),
      [1, 1, 1, 1]
    );
    const res = await scoreTelemetryHealth({
      latencyMs: 120,
      uptimePct: 99.8,
      solarDriftDays: 0.2,
      covenantSignals: 9,
    });
    assert.equal(res.status, 'OPTIMAL');
  });

  it('emits valid W3C traceparent headers and OTLP payloads', () => {
    const otel = new CovenantTelemetry('iz-world-test');
    assert.match(otel.getTraceparent(), /^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
    otel.startSpan('covenant.eval').end({ ok: true });
    assert.equal(otel.toOtlpPayload().resourceSpans[0].scopeSpans[0].spans.length, 1);
  });
});
