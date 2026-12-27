import crypto from 'crypto';
import type Stripe from 'stripe';

export const OWNER_EMAIL = 'izzieslaton420@gmail.com';
export const MONTHLY_PRICE_CENTS = 299;
export const MONTHLY_PRICE_USD = 2.99;
export const PROMO_PASS_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export type MembershipPlan = 'owner' | 'monthly_pro' | 'promo' | 'none';
export type MembershipStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | 'inactive';

export interface MembershipRecord {
  hasAccess: boolean;
  plan: MembershipPlan;
  status: MembershipStatus;
  currentPeriodEnd: number | null;
  stripeCustomerId: string | null;
  stripeConfigured: boolean;
  promoEnabled: boolean;
  priceUsd: number;
  cancelAtPeriodEnd?: boolean;
}

export interface CachedStripeSubscription {
  email: string;
  customerId: string;
  subscriptionId: string;
  status: MembershipStatus;
  currentPeriodEnd: number | null;
  cancelAtPeriodEnd: boolean;
  updatedAt: number;
}

// Ephemeral fallback signing key when BILLING_SESSION_SECRET is not provided in env
const ephemeralHmacKey = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  return (process.env.BILLING_SESSION_SECRET || '').trim() || ephemeralHmacKey;
}

/**
 * Verifies owner bypass strictly requires both matching email AND verified email claim.
 */
export function isVerifiedOwner(email?: string | null, emailVerified?: boolean | null): boolean {
  if (!email || emailVerified !== true) return false;
  return email.trim().toLowerCase() === OWNER_EMAIL;
}

function sha256Digest(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

/**
 * Parses comma-separated promo codes from env (trimmed, uppercased, non-empty).
 */
export function parsePromoCodes(envValue: string | undefined = process.env.PROMO_ACCESS_CODES): string[] {
  if (!envValue) return [];
  return envValue
    .split(',')
    .map((c) => c.trim().toUpperCase())
    .filter((c) => c.length >= 4 && c.length <= 64);
}

/**
 * Timing-safe promo code check against configured PROMO_ACCESS_CODES.
 */
export function verifyPromoCode(
  submittedCode: string,
  envValue: string | undefined = process.env.PROMO_ACCESS_CODES
): boolean {
  const normalized = (submittedCode || '').trim().toUpperCase();
  if (normalized.length < 4 || normalized.length > 64) return false;

  const validCodes = parsePromoCodes(envValue);
  if (validCodes.length === 0) return false;

  const submittedDigest = sha256Digest(normalized);
  let matched = false;
  for (const candidate of validCodes) {
    const candidateDigest = sha256Digest(candidate);
    if (crypto.timingSafeEqual(submittedDigest, candidateDigest)) {
      matched = true;
    }
  }
  return matched;
}

interface PromoPassPayload {
  uid: string;
  email: string;
  exp: number;
  iat: number;
}

/**
 * Issues an HMAC-SHA256 signed 30-day membership pass bound to a specific Firebase UID.
 */
export function signPromoPassToken(uid: string, email: string, nowMs = Date.now()): string {
  const payload: PromoPassPayload = {
    uid,
    email: email.trim().toLowerCase(),
    iat: nowMs,
    exp: nowMs + PROMO_PASS_DURATION_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded, 'utf8')
    .digest('base64url');
  return `${encoded}.${sig}`;
}

/**
 * Verifies an HMAC-SHA256 promo pass token and ensures it belongs to expectedUid and is not expired.
 */
export function verifyPromoPassToken(
  token: string | undefined | null,
  expectedUid: string,
  nowMs = Date.now()
): { valid: boolean; exp: number | null } {
  if (!token || typeof token !== 'string') return { valid: false, exp: null };
  const parts = token.trim().split('.');
  if (parts.length !== 2) return { valid: false, exp: null };

  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return { valid: false, exp: null };

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded, 'utf8')
    .digest('base64url');

  const sigA = sha256Digest(providedSig);
  const sigB = sha256Digest(expectedSig);
  if (!crypto.timingSafeEqual(sigA, sigB)) {
    return { valid: false, exp: null };
  }

  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as PromoPassPayload;
    if (!decoded || typeof decoded.uid !== 'string' || typeof decoded.exp !== 'number') {
      return { valid: false, exp: null };
    }
    if (decoded.uid !== expectedUid) {
      return { valid: false, exp: null };
    }
    if (decoded.exp <= nowMs) {
      return { valid: false, exp: decoded.exp };
    }
    return { valid: true, exp: decoded.exp };
  } catch {
    return { valid: false, exp: null };
  }
}

/**
 * Safely derives an HTTPS/HTTP base URL for Stripe Checkout success/cancel redirects.
 */
export function resolveSafeAppBaseUrl(
  headers: Record<string, string | string[] | undefined>,
  fallbackEnvUrl: string | undefined = process.env.APP_URL
): string {
  const candidates: string[] = [];

  // 1. Prefer server-configured APP_URL when available (cannot be spoofed by request headers)
  if (fallbackEnvUrl) candidates.push(fallbackEnvUrl);

  const forwardedHost = Array.isArray(headers['x-forwarded-host'])
    ? headers['x-forwarded-host'][0]
    : headers['x-forwarded-host'];
  const rawHost = forwardedHost || (Array.isArray(headers.host) ? headers.host[0] : headers.host);
  const host = rawHost?.trim();
  const safeHostPattern = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/;

  const forwardedProto = Array.isArray(headers['x-forwarded-proto'])
    ? headers['x-forwarded-proto'][0]
    : headers['x-forwarded-proto'];

  const originHeader = Array.isArray(headers.origin) ? headers.origin[0] : headers.origin;
  if (originHeader) {
    try {
      const parsedOrigin = new URL(originHeader.trim());
      if (
        (parsedOrigin.protocol === 'https:' || parsedOrigin.protocol === 'http:') &&
        (!host || parsedOrigin.host.toLowerCase() === host.toLowerCase())
      ) {
        candidates.push(`${parsedOrigin.protocol}//${parsedOrigin.host}`);
      }
    } catch {
      // ignore invalid origin header
    }
  }

  if (host && safeHostPattern.test(host)) {
    const hostname = host.replace(/:\d{1,5}$/, '').toLowerCase();
    const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
    const proto =
      forwardedProto === 'https' || forwardedProto === 'http'
        ? forwardedProto
        : isLocalHost
          ? 'http'
          : 'https';
    candidates.push(`${proto}://${host}`);
  }

  for (const raw of candidates) {
    try {
      const parsed = new URL(raw.trim());
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return `${parsed.protocol}//${parsed.host}`;
      }
    } catch {
      // try next candidate
    }
  }

  return 'http://localhost:3000';
}

export function normalizeStripeSubscriptionStatus(stripeStatus?: string | null): MembershipStatus {
  switch (stripeStatus) {
    case 'active':
      return 'active';
    case 'trialing':
      return 'trialing';
    case 'past_due':
      return 'past_due';
    case 'canceled':
    case 'unpaid':
    case 'incomplete_expired':
      return 'canceled';
    default:
      return 'inactive';
  }
}

export function isActiveSubscriptionStatus(status: MembershipStatus): boolean {
  return status === 'active' || status === 'trialing';
}

// Fast in-memory webhook cache (email -> subscription state)
export const subscriptionCache = new Map<string, CachedStripeSubscription>();

export function updateSubscriptionCacheFromStripeSub(
  email: string | null | undefined,
  sub: {
    id: string;
    customer: string | { id: string };
    status: string;
    current_period_end?: number;
    items?: { data?: Array<{ current_period_end?: number }> };
    cancel_at_period_end?: boolean;
  }
): void {
  if (!email) return;
  const normalizedEmail = email.trim().toLowerCase();
  const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer?.id || '';
  const periodEnd =
    typeof sub.current_period_end === 'number'
      ? sub.current_period_end
      : typeof sub.items?.data?.[0]?.current_period_end === 'number'
        ? sub.items.data[0].current_period_end
        : null;

  subscriptionCache.set(normalizedEmail, {
    email: normalizedEmail,
    customerId,
    subscriptionId: sub.id,
    status: normalizeStripeSubscriptionStatus(sub.status),
    currentPeriodEnd: periodEnd,
    cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
    updatedAt: Date.now(),
  });
}

/**
 * Authoritative live Stripe lookup for a user's active $2.99/month subscription.
 */
export async function lookupStripeMembership(
  stripe: Stripe,
  email: string,
  sessionId?: string
): Promise<{
  hasAccess: boolean;
  status: MembershipStatus;
  currentPeriodEnd: number | null;
  customerId: string | null;
  cancelAtPeriodEnd: boolean;
}> {
  const normalizedEmail = email.trim().toLowerCase();

  // 1. If returning from Stripe Checkout with session_id, verify directly first
  if (sessionId && sessionId.startsWith('cs_')) {
    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId, {
        expand: ['subscription'],
      });
      const sessionEmail = (
        session.customer_details?.email ||
        session.customer_email ||
        ''
      )
        .trim()
        .toLowerCase();

      if (
        (session.payment_status === 'paid' || session.payment_status === 'no_payment_required') &&
        sessionEmail.length > 0 &&
        sessionEmail === normalizedEmail
      ) {
        const subObj =
          typeof session.subscription === 'object' && session.subscription
            ? (session.subscription as Stripe.Subscription)
            : null;
        if (subObj) {
          updateSubscriptionCacheFromStripeSub(normalizedEmail, subObj as any);
          const normStatus = normalizeStripeSubscriptionStatus(subObj.status);
          const cached = subscriptionCache.get(normalizedEmail);
          return {
            hasAccess: isActiveSubscriptionStatus(normStatus),
            status: normStatus,
            currentPeriodEnd: cached?.currentPeriodEnd ?? null,
            customerId: typeof session.customer === 'string' ? session.customer : subObj.customer?.toString() || null,
            cancelAtPeriodEnd: Boolean(subObj.cancel_at_period_end),
          };
        }
      }
    } catch (err) {
      console.warn('Stripe checkout session verify warning:', err instanceof Error ? err.message : err);
    }
  }

  // 2. Fresh webhook cache hit (within last 60 seconds)
  const cached = subscriptionCache.get(normalizedEmail);
  if (cached && Date.now() - cached.updatedAt < 60_000) {
    return {
      hasAccess: isActiveSubscriptionStatus(cached.status),
      status: cached.status,
      currentPeriodEnd: cached.currentPeriodEnd,
      customerId: cached.customerId || null,
      cancelAtPeriodEnd: cached.cancelAtPeriodEnd,
    };
  }

  // 3. Authoritative Stripe Customers + Subscriptions query
  const customers = await stripe.customers.list({
    email: normalizedEmail,
    limit: 5,
  });

  let fallbackCustomerId: string | null = null;
  for (const customer of customers.data) {
    fallbackCustomerId = fallbackCustomerId || customer.id;
    const subs = await stripe.subscriptions.list({
      customer: customer.id,
      status: 'all',
      limit: 10,
    });
    const activeSub = subs.data.find(
      (s) => s.status === 'active' || s.status === 'trialing'
    );
    if (activeSub) {
      updateSubscriptionCacheFromStripeSub(normalizedEmail, activeSub as any);
      const updated = subscriptionCache.get(normalizedEmail);
      return {
        hasAccess: true,
        status: normalizeStripeSubscriptionStatus(activeSub.status),
        currentPeriodEnd: updated?.currentPeriodEnd ?? null,
        customerId: customer.id,
        cancelAtPeriodEnd: Boolean(activeSub.cancel_at_period_end),
      };
    }
  }

  return {
    hasAccess: false,
    status: 'inactive',
    currentPeriodEnd: null,
    customerId: fallbackCustomerId,
    cancelAtPeriodEnd: false,
  };
}
