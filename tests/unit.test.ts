import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import {
  app,
  isOriginAllowed,
  isTokenAuthorized,
  isTransientGeminiError,
  MAX_PROMPT_LENGTH,
  normalizeAudioMime,
  parseBoundedPrompt,
  parseGeographicCoordinate,
  recordTokenUsage,
  resolveServerPort,
  serverTokenMetrics,
  timingSafeMatch,
  unwrapGeminiError,
} from '../server.ts';
import { isSqlConfigured } from '../src/db/index.ts';
import {
  createChannelRecord,
  getOrCreateUser,
  listLiveChannels,
} from '../src/db/channels.ts';
import { resetMemoryStore } from '../src/db/memoryStore.ts';
import { normalizeFeatures, scoreTelemetryHealth } from '../src/ml/tensorflowEngine.ts';
import { CovenantTelemetry } from '../src/telemetry/otel.ts';
import {
  computeCrowdMultiplier,
  computeTickPayout,
  sanitizeMusicEmbedUrl,
} from '../src/lib/channelRuntime.ts';
import { cosineSimilarity } from '../src/lib/semanticMatch.ts';
import {
  EARLY_UNLOCK_PENALTY_BPS,
  SECONDS_PER_DAY,
  calculateAccruedYield,
  calculateEarlyUnlockPenalty,
  calculateGovernanceWeight,
  calculateProjectedYield,
  getParticipantStakingSummary,
  resolveStakingTier,
  summarizeStakingPool,
} from '../src/lib/stakingEngine.ts';
import { FULL_SOLIDITY_SOURCE } from '../src/data/contractSource.ts';
import {
  MONTHLY_PRICE_CENTS,
  MONTHLY_PRICE_USD,
  OWNER_EMAIL,
  PROMO_PASS_DURATION_MS,
  isActiveSubscriptionStatus,
  isVerifiedOwner,
  normalizeStripeSubscriptionStatus,
  resolveSafeAppBaseUrl,
  signPromoPassToken,
  subscriptionCache,
  updateSubscriptionCacheFromStripeSub,
  verifyPromoCode,
  verifyPromoPassToken,
} from '../src/lib/billingEngine.ts';
import {
  classifyGoogleChatError,
  formatChatTimestamp,
  isConsumerGmailEmail,
  validateSpaceResourceName,
} from '../src/lib/googleChat.ts';
import {
  KEEP_THE_LIGHTS_ON_URL,
  SUPPORT_DONATE_PAGE_URL,
  VERIFIED_SUPPORT_LINKS,
} from '../src/lib/supportLinks.ts';
import {
  buildRobotsTxt,
  buildSitemapXml,
  injectPublicOrigin,
} from '../src/lib/seoDocuments.ts';

async function withTestServer(run: (baseUrl: string) => Promise<void>): Promise<void> {
  const server = await new Promise<http.Server>((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
  });
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

describe('iZ-world- server security & Gemini error helpers', () => {
  it('starts session token metrics honestly at zero', () => {
    assert.equal(serverTokenMetrics.consumedTokens, 0);
    assert.equal(serverTokenMetrics.apiCallsCount, 0);
  });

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

describe('iZ-world- Staking & Tier-Based Reward System', () => {
  it('resolves staking tiers accurately based on both stake amount and lock duration', () => {
    assert.equal(resolveStakingTier(99, 365), null);
    assert.equal(resolveStakingTier(500, 15), null);
    assert.equal(resolveStakingTier(100, 30)?.id, 'seed');
    // High amount with short lock stays in lower tier
    assert.equal(resolveStakingTier(5000, 30)?.id, 'seed');
    assert.equal(resolveStakingTier(500, 90)?.id, 'validator');
    assert.equal(resolveStakingTier(1250, 180)?.id, 'sentinel');
    assert.equal(resolveStakingTier(2500, 365)?.id, 'archon');
  });

  it('computes deterministic governance weight and projected staking yields', () => {
    const seed = resolveStakingTier(100, 30);
    const archon = resolveStakingTier(2500, 365);

    assert.equal(calculateGovernanceWeight(100, 30, seed), 127);
    assert.equal(calculateGovernanceWeight(2500, 365, archon), 12500);

    const archonYield = calculateProjectedYield(2500, 365, archon!.apyBps);
    assert.equal(archonYield.annualYieldUtc, 1200);
    assert.equal(archonYield.termYieldUtc, 1200);
  });

  it('calculates accrued yield and enforces 15% early-unlock slash vs 0% matured unstake', () => {
    const now = 1_800_000_000;
    const lockedPos = {
      id: 'STK-TEST-1',
      participant: '0xabc',
      githubHandle: 'tester',
      amountUtc: 1000,
      lockDays: 90 as const,
      tier: 'validator' as const,
      stakedAt: now - 30 * SECONDS_PER_DAY,
      unlockAt: now + 60 * SECONDS_PER_DAY,
      lastClaimAt: now - 30 * SECONDS_PER_DAY,
      claimedYieldUtc: 0,
      governanceWeight: 1857,
      flRewardMultiplierBps: 14000,
      apyBps: 2000,
      active: true,
    };

    const accrued = calculateAccruedYield(lockedPos, now);
    assert.ok(accrued > 16.4 && accrued < 16.5);

    const earlySettlement = calculateEarlyUnlockPenalty(lockedPos, now);
    assert.equal(earlySettlement.isEarly, true);
    assert.equal(earlySettlement.slashUtc, Math.floor((1000 * EARLY_UNLOCK_PENALTY_BPS) / 10000));
    assert.equal(earlySettlement.returnedPrincipalUtc, 850);
    assert.equal(earlySettlement.paidYieldUtc, 0);
    assert.equal(earlySettlement.forfeitedYieldUtc, accrued);

    const maturedSettlement = calculateEarlyUnlockPenalty(lockedPos, lockedPos.unlockAt + 10);
    assert.equal(maturedSettlement.isEarly, false);
    assert.equal(maturedSettlement.slashUtc, 0);
    assert.equal(maturedSettlement.returnedPrincipalUtc, 1000);
    assert.ok(maturedSettlement.paidYieldUtc > 49.3);

    const pool = summarizeStakingPool([lockedPos], now);
    assert.equal(pool.totalStakedUtc, 1000);
    assert.equal(pool.totalGovernanceWeight, 1857);

    const userSummary = getParticipantStakingSummary([lockedPos], '0xABC');
    assert.equal(userSummary.highestTier, 'validator');
    assert.equal(userSummary.flRewardMultiplierBps, 14000);
  });

  it('includes tiered staking and governance vault methods in Solidity contract source', () => {
    assert.match(FULL_SOLIDITY_SOURCE, /enum StakingTier/);
    assert.match(FULL_SOLIDITY_SOURCE, /function stakeTokens\(/);
    assert.match(FULL_SOLIDITY_SOURCE, /function extendStakeLock\(/);
    assert.match(FULL_SOLIDITY_SOURCE, /function claimStakingYield\(/);
    assert.match(FULL_SOLIDITY_SOURCE, /function unstakeTokens\(/);
    assert.match(FULL_SOLIDITY_SOURCE, /function getGovernanceWeight\(/);
    assert.match(FULL_SOLIDITY_SOURCE, /function lockForStaking\(/);
  });
});

describe('iZ-world- Membership Billing & Paywall Engine ($2.99/mo)', () => {
  it('enforces verified owner bypass strictly on verified owner email', () => {
    assert.equal(MONTHLY_PRICE_CENTS, 299);
    assert.equal(MONTHLY_PRICE_USD, 2.99);
    assert.equal(isVerifiedOwner(OWNER_EMAIL, true), true);
    assert.equal(isVerifiedOwner(OWNER_EMAIL.toUpperCase(), true), true);
    assert.equal(isVerifiedOwner(OWNER_EMAIL, false), false);
    assert.equal(isVerifiedOwner(OWNER_EMAIL, undefined), false);
    assert.equal(isVerifiedOwner('attacker@example.com', true), false);
    assert.equal(isVerifiedOwner(null, true), false);
  });

  it('verifies promo codes case-insensitively and rejects invalid or short codes', () => {
    const codes = 'FOUNDER2026, vip-access , AB';
    assert.equal(verifyPromoCode('founder2026', codes), true);
    assert.equal(verifyPromoCode('  VIP-ACCESS ', codes), true);
    assert.equal(verifyPromoCode('AB', codes), false);
    assert.equal(verifyPromoCode('WRONG-CODE', codes), false);
    assert.equal(verifyPromoCode('FOUNDER2026', ''), false);
  });

  it('signs and verifies UID-bound HMAC promo pass tokens and rejects tampering or expiry', () => {
    const now = 1_800_000_000_000;
    const token = signPromoPassToken('uid-alice', 'alice@example.com', now);

    const ok = verifyPromoPassToken(token, 'uid-alice', now + 1000);
    assert.equal(ok.valid, true);
    assert.equal(ok.exp, now + PROMO_PASS_DURATION_MS);

    // Wrong UID rejected
    assert.equal(verifyPromoPassToken(token, 'uid-bob', now + 1000).valid, false);

    // Expired token rejected
    assert.equal(verifyPromoPassToken(token, 'uid-alice', now + PROMO_PASS_DURATION_MS + 1).valid, false);

    // Tampered token rejected
    const tampered = `${token.slice(0, -3)}xyz`;
    assert.equal(verifyPromoPassToken(tampered, 'uid-alice', now + 1000).valid, false);
  });

  it('derives safe redirect URLs and blocks spoofed origins or dangerous schemes', () => {
    assert.equal(
      resolveSafeAppBaseUrl(
        { origin: 'https://evil.example', host: 'app.example' },
        'https://federated-ai-rewards-covenant.ai.studio'
      ),
      'https://federated-ai-rewards-covenant.ai.studio'
    );
    assert.equal(
      resolveSafeAppBaseUrl({ origin: 'https://evil.example', host: 'app.example', 'x-forwarded-proto': 'https' }, ''),
      'https://app.example'
    );
    assert.equal(
      resolveSafeAppBaseUrl({ host: '127.0.0.1:3000' }, ''),
      'http://127.0.0.1:3000'
    );
    assert.equal(
      resolveSafeAppBaseUrl({ origin: 'javascript:alert(1)', host: 'bad host/path' }, 'data:text/html,hi'),
      'http://localhost:3000'
    );
  });

  it('normalizes Stripe subscription statuses and updates the webhook cache accurately', () => {
    assert.equal(isActiveSubscriptionStatus(normalizeStripeSubscriptionStatus('active')), true);
    assert.equal(isActiveSubscriptionStatus(normalizeStripeSubscriptionStatus('trialing')), true);
    assert.equal(isActiveSubscriptionStatus(normalizeStripeSubscriptionStatus('past_due')), false);
    assert.equal(isActiveSubscriptionStatus(normalizeStripeSubscriptionStatus('canceled')), false);

    subscriptionCache.clear();
    updateSubscriptionCacheFromStripeSub('Member@Example.com', {
      id: 'sub_123',
      customer: 'cus_123',
      status: 'active',
      items: { data: [{ current_period_end: 1900000000 }] },
      cancel_at_period_end: false,
    });

    const cached = subscriptionCache.get('member@example.com');
    assert.ok(cached);
    assert.equal(cached.status, 'active');
    assert.equal(cached.customerId, 'cus_123');
    assert.equal(cached.currentPeriodEnd, 1900000000);
  });
});

describe('iZ-world- Google Chat Workspace Bridge helpers', () => {
  it('validates Google Chat space resource names and blocks path traversal', () => {
    assert.equal(validateSpaceResourceName('spaces/AAAABBBB123'), 'spaces/AAAABBBB123');
    assert.equal(validateSpaceResourceName(' spaces/covenant-round-4 '), 'spaces/covenant-round-4');
    assert.throws(() => validateSpaceResourceName('spaces/../users/me'), /Invalid Google Chat space/i);
    assert.throws(() => validateSpaceResourceName('invalid/123'), /Invalid Google Chat space/i);
  });

  it('detects consumer Gmail accounts vs Business/Enterprise Workspace domains', () => {
    assert.equal(isConsumerGmailEmail('izzieslaton420@gmail.com'), true);
    assert.equal(isConsumerGmailEmail('User@GoogleMail.com'), true);
    assert.equal(isConsumerGmailEmail('alice@izzianity27.com'), false);
    assert.equal(isConsumerGmailEmail(null), false);
  });

  it('classifies HTTP 404 Chat App Not Found, 401 token expiry, and Workspace prerequisites accurately', () => {
    const notFound = classifyGoogleChatError(
      404,
      JSON.stringify({
        error: {
          code: 404,
          message:
            'Google Chat app not found. To create a Chat app, you must turn on the Chat API and configure the app in the Google Cloud console.',
        },
      })
    );
    assert.equal(notFound.kind, 'chat_app_not_configured');
    assert.match(notFound.message, /Google Chat app not found/i);

    const expired = classifyGoogleChatError(401, JSON.stringify({ error: { message: 'Invalid Credentials' } }));
    assert.equal(expired.kind, 'token_expired');

    const workspaceReq = classifyGoogleChatError(
      400,
      JSON.stringify({ error: { message: 'Google Chat is not enabled for consumer Gmail accounts.' } })
    );
    assert.equal(workspaceReq.kind, 'workspace_required');
  });

  it('formats ISO message timestamps gracefully and falls back cleanly on missing dates', () => {
    assert.equal(formatChatTimestamp(undefined), 'Just now');
    assert.equal(formatChatTimestamp('not-a-date'), 'Just now');
    assert.notEqual(formatChatTimestamp('2026-12-12T20:30:00.000Z'), 'Just now');
  });
});

describe('iZ-world- request validation & local channel store', () => {
  it('bounds prompts, audio MIME types, and geographic coordinates', () => {
    assert.equal(parseBoundedPrompt('  hello covenant  '), 'hello covenant');
    assert.equal(parseBoundedPrompt(''), null);
    assert.equal(parseBoundedPrompt('x'.repeat(MAX_PROMPT_LENGTH + 1)), null);
    assert.equal(normalizeAudioMime('audio/webm;codecs=opus'), 'audio/webm');
    assert.equal(normalizeAudioMime('application/javascript'), null);
    assert.deepEqual(parseGeographicCoordinate(37.77, -122.42), { lat: 37.77, lng: -122.42 });
    assert.equal(parseGeographicCoordinate(120, 0), 'invalid');
    assert.equal(parseGeographicCoordinate(undefined, undefined), null);
  });

  it('uses the in-memory channel ledger when Cloud SQL is not configured', async () => {
    assert.equal(isSqlConfigured({}), false);
    resetMemoryStore();
    const host = await getOrCreateUser('uid-host', 'host@example.com', 'Host Listener');
    const created = await createChannelRecord({
      channelCode: 'CH-TEST',
      hostUserId: host.id,
      hostName: 'Host Listener',
      title: 'Night Drive',
      genre: 'Lo-Fi',
      platform: 'spotify',
      playlistUrl: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
      embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M',
      description: 'Local fallback channel',
      discoveryMode: 'both',
      networkSignature: 'wifi-local',
      networkLabel: 'Local Dev Wi-Fi',
      bluetoothBeaconId: null,
      bluetoothDeviceName: null,
      currentTrackTitle: 'Night Drive',
      curatorSplitPercent: 70,
    });
    const listed = await listLiveChannels({ networkSignature: 'wifi-local' });
    assert.equal(listed.length, 1);
    assert.equal(listed[0].id, created.id);
    assert.equal(listed[0].isSameWifiOrNetwork, true);
  });

  it('rejects oversized Gemini prompts and oversized JSON bodies', async () => {
    await withTestServer(async (baseUrl) => {
      const oversizedPrompt = await fetch(`${baseUrl}/api/gemini/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'x'.repeat(MAX_PROMPT_LENGTH + 1) }),
      });
      assert.equal(oversizedPrompt.status, 400);

      const invalidMaps = await fetch(`${baseUrl}/api/gemini/maps`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'nearby labs', lat: 120, lng: 0 }),
      });
      assert.equal(invalidMaps.status, 400);

      const invalidAudio = await fetch(`${baseUrl}/api/gemini/transcribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base64Audio: 'AAAA', mimeType: 'application/javascript' }),
      });
      assert.equal(invalidAudio.status, 400);

      const hugeBody = await fetch(`${baseUrl}/api/gemini/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'x'.repeat(70_000) }),
      });
      assert.equal(hugeBody.status, 413);

      const channelsRes = await fetch(`${baseUrl}/api/channels`);
      assert.equal(channelsRes.status, 200);
      const channelsJson = await channelsRes.json();
      assert.equal(Array.isArray(channelsJson.channels), true);

      const creditRes = await fetch(`${baseUrl}/api/credit-monitor/status`);
      assert.equal(creditRes.status, 200);

      const healthRes = await fetch(`${baseUrl}/api/health`);
      assert.equal(healthRes.status, 200);
      const healthJson = await healthRes.json();
      assert.equal(healthJson.status, 'ok');
      assert.equal(typeof healthJson.geminiConfigured, 'boolean');
      assert.equal(typeof healthJson.sqlConfigured, 'boolean');

      const missingApi = await fetch(`${baseUrl}/api/does-not-exist`);
      assert.equal(missingApi.status, 404);
      const missingJson = await missingApi.json();
      assert.equal(missingJson.error, 'Not found');

      const robotsRes = await fetch(`${baseUrl}/robots.txt`);
      assert.equal(robotsRes.status, 200);
      const robotsText = await robotsRes.text();
      assert.match(robotsText, /Disallow: \/api\//);
      assert.match(robotsText, /Sitemap: /);

      const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
      assert.equal(sitemapRes.status, 200);
      const sitemapText = await sitemapRes.text();
      assert.match(sitemapText, /<urlset /);
    });
  });
});

describe('iZ-world- public SEO documents and verified support links', () => {
  it('builds robots.txt and sitemap.xml for the public origin only', () => {
    const robots = buildRobotsTxt('https://federated-ai-rewards-covenant.ai.studio/');
    assert.match(robots, /Allow: \//);
    assert.match(robots, /Disallow: \/api\//);
    assert.match(robots, /Sitemap: https:\/\/federated-ai-rewards-covenant.ai.studio\/sitemap.xml/);

    const sitemap = buildSitemapXml('https://federated-ai-rewards-covenant.ai.studio');
    assert.match(sitemap, /<loc>https:\/\/federated-ai-rewards-covenant.ai.studio\/<\/loc>/);
    assert.doesNotMatch(sitemap, /\/api\//);
  });

  it('injects the public origin into canonical HTML placeholders', () => {
    const html = injectPublicOrigin(
      '<link rel="canonical" href="__PUBLIC_ORIGIN__/" />',
      'https://example.test'
    );
    assert.equal(html, '<link rel="canonical" href="https://example.test/" />');
  });

  it('reuses only verified HTTPS Stripe support links and keeps membership separate', () => {
    assert.equal(SUPPORT_DONATE_PAGE_URL, 'https://izzianity27.org/donate');
    assert.equal(KEEP_THE_LIGHTS_ON_URL.startsWith('https://donate.stripe.com/'), true);
    assert.equal(VERIFIED_SUPPORT_LINKS.length, 3);
    for (const link of VERIFIED_SUPPORT_LINKS) {
      assert.equal(link.href.startsWith('https://buy.stripe.com/'), true);
    }
    assert.equal(
      VERIFIED_SUPPORT_LINKS.some((link) => link.href.includes('4gM5kD5tZ2Nd1GK7kYeME0a')),
      false
    );
  });
});



