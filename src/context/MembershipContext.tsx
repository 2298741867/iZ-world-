import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { auth, authFetch } from '../lib/firebase';
import { useAuth } from './AuthContext';

export type MembershipPlan = 'owner' | 'monthly_pro' | 'promo' | 'none';
export type MembershipStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | 'inactive';

export interface ClientMembershipRecord {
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

interface MembershipContextValue {
  membership: ClientMembershipRecord | null;
  membershipLoading: boolean;
  membershipError: string | null;
  billingBanner: { kind: 'success' | 'info' | 'error'; message: string } | null;
  previewPaywall: boolean;
  setPreviewPaywall: (val: boolean) => void;
  clearBillingBanner: () => void;
  refreshMembership: (overridePassToken?: string | null, checkoutSessionId?: string | null) => Promise<void>;
  startCheckout: () => Promise<{ url?: string; error?: string }>;
  openBillingPortal: () => Promise<{ url?: string; error?: string }>;
  redeemPromoCode: (code: string) => Promise<{ ok: boolean; error?: string }>;
}

const MembershipContext = createContext<MembershipContextValue | null>(null);

export const MembershipProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { firebaseUser, authLoading } = useAuth();
  const [membership, setMembership] = useState<ClientMembershipRecord | null>(null);
  const [membershipLoading, setMembershipLoading] = useState<boolean>(true);
  const [membershipError, setMembershipError] = useState<string | null>(null);
  const [promoPassToken, setPromoPassToken] = useState<string | null>(null);
  const [previewPaywall, setPreviewPaywall] = useState<boolean>(false);
  const [billingBanner, setBillingBanner] = useState<{
    kind: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);

  const refreshMembership = useCallback(
    async (overridePassToken?: string | null, checkoutSessionId?: string | null) => {
      if (!auth.currentUser) {
        setMembership(null);
        setMembershipLoading(false);
        return;
      }

      setMembershipLoading(true);
      setMembershipError(null);
      try {
        const activeToken =
          overridePassToken !== undefined ? overridePassToken : promoPassToken;
        const headers: Record<string, string> = {};
        if (activeToken) {
          headers['X-Membership-Pass'] = activeToken;
        }
        const qs = checkoutSessionId
          ? `?session_id=${encodeURIComponent(checkoutSessionId)}`
          : '';
        const res = await authFetch(`/api/billing/status${qs}`, { headers });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Could not verify membership status.');
        }
        setMembership(data as ClientMembershipRecord);
      } catch (err: any) {
        setMembershipError(err?.message || 'Unable to verify subscription right now.');
      } finally {
        setMembershipLoading(false);
      }
    },
    [promoPassToken]
  );

  // Sync membership whenever Firebase Auth settles or user returns from Stripe Checkout
  useEffect(() => {
    if (authLoading) return;
    if (!firebaseUser) {
      setMembership(null);
      setPromoPassToken(null);
      setPreviewPaywall(false);
      setMembershipLoading(false);
      return;
    }

    let sessionId: string | null = null;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const billingState = params.get('billing');
      sessionId = params.get('session_id');
      if (billingState === 'success') {
        setBillingBanner({
          kind: 'success',
          message: 'Payment confirmed. Verifying your $2.99/month membership...',
        });
        window.history.replaceState({}, document.title, window.location.pathname);
      } else if (billingState === 'canceled') {
        setBillingBanner({
          kind: 'info',
          message: 'Checkout was canceled. You can subscribe anytime below.',
        });
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }

    void refreshMembership(undefined, sessionId);
  }, [authLoading, firebaseUser, refreshMembership]);

  const startCheckout = useCallback(async (): Promise<{ url?: string; error?: string }> => {
    try {
      setMembershipError(null);
      const res = await authFetch('/api/billing/checkout', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { error: data.error || 'Unable to start Stripe Checkout.' };
      }
      return { url: data.url };
    } catch (err: any) {
      return { error: err?.message || 'Unable to reach billing server.' };
    }
  }, []);

  const openBillingPortal = useCallback(async (): Promise<{ url?: string; error?: string }> => {
    try {
      const res = await authFetch('/api/billing/portal', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { error: data.error || 'Unable to open billing portal.' };
      }
      return { url: data.url };
    } catch (err: any) {
      return { error: err?.message || 'Unable to reach billing server.' };
    }
  }, []);

  const redeemPromoCode = useCallback(
    async (code: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await authFetch('/api/billing/redeem', {
          method: 'POST',
          body: JSON.stringify({ code }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.passToken) {
          return { ok: false, error: data.error || 'Invalid promo code.' };
        }
        setPromoPassToken(data.passToken);
        await refreshMembership(data.passToken, null);
        setBillingBanner({
          kind: 'success',
          message: 'Promo code accepted. 30-day complimentary access unlocked.',
        });
        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Unable to verify promo code.' };
      }
    },
    [refreshMembership]
  );

  return (
    <MembershipContext.Provider
      value={{
        membership,
        membershipLoading,
        membershipError,
        billingBanner,
        previewPaywall,
        setPreviewPaywall,
        clearBillingBanner: () => setBillingBanner(null),
        refreshMembership,
        startCheckout,
        openBillingPortal,
        redeemPromoCode,
      }}
    >
      {children}
    </MembershipContext.Provider>
  );
};

export const useMembership = () => {
  const ctx = useContext(MembershipContext);
  if (!ctx) {
    throw new Error('useMembership must be used inside MembershipProvider');
  }
  return ctx;
};
