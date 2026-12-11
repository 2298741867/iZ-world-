import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isOriginAllowed,
  isTokenAuthorized,
  isTransientGeminiError,
  recordTokenUsage,
  serverTokenMetrics,
  timingSafeMatch,
  unwrapGeminiError,
} from '../server.ts';
import { normalizeFeatures, scoreTelemetryHealth } from '../src/ml/tensorflowEngine.ts';
import { CovenantTelemetry } from '../src/telemetry/otel.ts';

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
