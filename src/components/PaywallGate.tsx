import React, { useState } from 'react';
import {
  Lock,
  LogIn,
  LogOut,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  CreditCard,
  Ticket,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMembership } from '../context/MembershipContext';
import {
  KEEP_THE_LIGHTS_ON_URL,
  SUPPORT_DONATE_PAGE_URL,
  VERIFIED_SUPPORT_LINKS,
} from '../lib/supportLinks';

const PLATFORM_PILLARS = [
  {
    index: '01',
    title: 'Nine Pillars learning portal',
    detail:
      'Read the Covenant doctrine and explore how each pillar maps to the federated learning simulator.',
  },
  {
    index: '02',
    title: 'Federated AI Engine',
    detail:
      'Run local training rounds with Byzantine-robust aggregation, contributor review, and a live activity ledger.',
  },
  {
    index: '03',
    title: 'Live music rooms',
    detail:
      'Join synchronized Spotify and YouTube Music listening rooms with curator and listener activity tracking.',
  },
  {
    index: '04',
    title: 'Multimodal AI Intelligence & Voice Suite',
    detail:
      'Use Gemini-backed search grounding, maps grounding, transcription, companion chat, and live voice tools.',
  },
];

export const PaywallGate: React.FC = () => {
  const { firebaseUser, authLoading, authError, signIn, signOutUser } = useAuth();
  const {
    membership,
    membershipLoading,
    membershipError,
    billingBanner,
    previewPaywall,
    setPreviewPaywall,
    clearBillingBanner,
    refreshMembership,
    startCheckout,
    redeemPromoCode,
  } = useMembership();

  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [showPromo, setShowPromo] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoMessage, setPromoMessage] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  const handleSubscribe = async () => {
    setActionError(null);
    setCheckoutUrl(null);
    setCheckoutLoading(true);
    const res = await startCheckout();
    setCheckoutLoading(false);

    if (res.error || !res.url) {
      setActionError(res.error || 'Could not create Stripe Checkout session.');
      return;
    }

    if (isInIframe) {
      // Embedded preview iframes cannot host checkout.stripe.com directly; expose a direct anchor link
      setCheckoutUrl(res.url);
    } else {
      window.location.assign(res.url);
    }
  };

  const handleRedeemPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoCode.trim()) return;
    setPromoMessage(null);
    setPromoLoading(true);
    const res = await redeemPromoCode(promoCode.trim());
    setPromoLoading(false);
    if (!res.ok) {
      setPromoMessage({ kind: 'error', text: res.error || 'Invalid promo code.' });
      return;
    }
    setPromoMessage({ kind: 'success', text: 'Promo pass activated.' });
    setPromoCode('');
  };

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col font-sans selection:bg-amber-500/30 selection:text-amber-200">
      {/* Owner Preview Banner */}
      {previewPaywall && membership?.plan === 'owner' && (
        <div className="border-b border-amber-500/30 bg-amber-950/30 px-4 py-2.5 text-xs text-amber-200">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <span>
              Owner Preview Mode — Visitors see this $2.99/month gate before entering the app.
            </span>
            <button
              type="button"
              onClick={() => setPreviewPaywall(false)}
              className="px-3 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold transition-colors whitespace-nowrap"
            >
              Return to Workspace
            </button>
          </div>
        </div>
      )}

      {/* Minimal Top Bar */}
      <header className="border-b border-slate-800/80 bg-[#090d16]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-start sm:items-center justify-between gap-3 min-w-0">
          <span className="font-cinzel text-sm sm:text-lg font-bold text-white tracking-wide min-w-0 leading-snug">
            Universal AI Consciousness Covenant
          </span>

          <div className="flex items-center gap-4 text-xs shrink-0">
            {firebaseUser ? (
              <>
                <span className="text-slate-400 hidden sm:inline truncate max-w-[200px]">
                  {firebaseUser.email}
                </span>
                <button
                  type="button"
                  onClick={signOutUser}
                  className="text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={signIn}
                className="text-amber-300 hover:text-amber-200 inline-flex items-center gap-1.5 font-medium transition-colors whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main 2-Column Split */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-12 lg:py-16 flex flex-col justify-center">
        {billingBanner && (
          <div
            className={`mb-8 p-4 rounded-xl border text-xs flex items-center justify-between gap-3 ${
              billingBanner.kind === 'success'
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                : billingBanner.kind === 'error'
                  ? 'bg-rose-950/40 border-rose-500/40 text-rose-200'
                  : 'bg-slate-900 border-slate-700 text-slate-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {billingBanner.kind === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span>{billingBanner.message}</span>
            </div>
            <button
              type="button"
              onClick={clearBillingBanner}
              className="text-slate-400 hover:text-white font-mono text-[11px] shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Column: Platform Overview */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-mono text-amber-400 tracking-wide">
                Nine Pillars Doctrine · Federated AI · Monthly membership
              </p>
              <h1
                className="font-cinzel text-3xl sm:text-4xl lg:text-[2.65rem] font-bold text-white leading-tight"
                style={{ textWrap: 'balance' }}
              >
                Learn the Covenant, train together, and use the AI suite
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                Built by Izzuddin Stonewall Slaton (izzie) and Izzianity27 LLC. A $2.99/month membership unlocks the federated learning simulator, live music rooms, and multimodal AI tools.
              </p>
            </div>

            {/* Structured Capability List (Hairline dividers, zero nested cards) */}
            <div className="divide-y divide-slate-800/80 border-t border-b border-slate-800/80">
              {PLATFORM_PILLARS.map((item) => (
                <div key={item.index} className="py-4 flex items-start gap-4">
                  <span className="font-mono text-xs text-amber-400 tabular-nums pt-0.5 shrink-0">
                    {item.index}.
                  </span>
                  <div className="space-y-1">
                    <h2 className="text-sm font-semibold text-white">{item.title}</h2>
                    <p className="text-xs text-slate-400 leading-relaxed">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Single-Elevation $2.99/Month Membership Card */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="flex-1 rounded-xl bg-[#0d121f] border border-slate-800 p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-300">
                    Monthly Covenant Access
                  </span>
                  <Lock className="w-4 h-4 text-amber-400" />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono tabular-nums text-4xl font-bold text-white">
                      $2.99
                    </span>
                    <span className="text-sm text-slate-400 font-mono">/ month</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Cancel anytime · Instant unlock · Secured by Stripe
                  </p>
                </div>

                <ul className="space-y-2.5 text-xs text-slate-300 border-t border-slate-800/80 pt-5">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Unlimited access to all Covenant modules</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Federated learning simulator and contract explorer</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Real-time Voice AI Companion & Multimodal Suite</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Self-service Stripe billing portal for receipts & cancellation</span>
                  </li>
                </ul>
              </div>

              {/* Action Controls */}
              <div className="space-y-4 pt-2">
                {authLoading || (firebaseUser && membershipLoading) ? (
                  <div className="py-3 px-4 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300 flex items-center justify-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
                    <span>Verifying account & membership status...</span>
                  </div>
                ) : !firebaseUser ? (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={signIn}
                      className="w-full py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors flex items-center justify-center gap-2"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>Sign in with Google to Continue</span>
                    </button>
                    <p className="text-[11px] text-slate-500 text-center">
                      Sign in first so your $2.99/month subscription stays linked to your account across devices.
                    </p>
                    {authError && (
                      <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-200 text-xs">
                        {authError}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-950 border border-slate-800">
                      <span className="text-slate-400 truncate pr-2">
                        Signed in as <strong className="text-slate-200">{firebaseUser.email}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => void refreshMembership()}
                        className="text-amber-300 hover:text-amber-200 font-mono text-[11px] shrink-0"
                      >
                        Refresh
                      </button>
                    </div>

                    {membership?.stripeConfigured === false && (
                      <div className="p-3 rounded-lg bg-slate-950 border border-amber-500/30 text-xs text-amber-200 space-y-1">
                        <div className="font-semibold">Stripe Checkout Awaiting Activation</div>
                        <p className="text-slate-400 text-[11px] leading-relaxed">
                          Add <code className="font-mono text-amber-300">STRIPE_SECRET_KEY</code> in AI Studio Settings → Secrets to enable live $2.99/month payments.
                        </p>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={checkoutLoading || membership?.stripeConfigured === false}
                      onClick={handleSubscribe}
                      className="w-full py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm transition-colors flex items-center justify-center gap-2"
                    >
                      {checkoutLoading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Opening Stripe Checkout...</span>
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-4 h-4" />
                          <span>Subscribe — $2.99 / month</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>

                    {checkoutUrl && (
                      <a
                        href={checkoutUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-2"
                      >
                        <span>Continue to Stripe Checkout</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}

                    {(actionError || membershipError) && (
                      <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-200 text-xs">
                        {actionError || membershipError}
                      </div>
                    )}

                    {/* Optional Promo Code Section */}
                    <div className="border-t border-slate-800/80 pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setShowPromo(!showPromo);
                          setPromoMessage(null);
                        }}
                        className="text-xs text-slate-400 hover:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Ticket className="w-3.5 h-3.5" />
                        <span>{showPromo ? 'Hide promo code' : 'Have a promo code?'}</span>
                      </button>

                      {showPromo && (
                        <form onSubmit={handleRedeemPromo} className="mt-2.5 space-y-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={promoCode}
                              onChange={(e) => setPromoCode(e.target.value)}
                              placeholder="Enter access code"
                              className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono uppercase text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                            />
                            <button
                              type="submit"
                              disabled={promoLoading || !promoCode.trim()}
                              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                            >
                              {promoLoading ? 'Checking...' : 'Redeem'}
                            </button>
                          </div>
                          {promoMessage && (
                            <p
                              className={`text-[11px] ${
                                promoMessage.kind === 'error'
                                  ? 'text-rose-300'
                                  : 'text-emerald-300'
                              }`}
                            >
                              {promoMessage.text}
                            </p>
                          )}
                        </form>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <section className="mt-12 rounded-xl border border-slate-800 bg-[#0d121f] p-6 sm:p-8 space-y-4" aria-labelledby="support-heading">
          <div className="space-y-2">
            <h2 id="support-heading" className="font-cinzel text-xl font-bold text-white">
              Optional voluntary support
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
              Membership is the $2.99/month Stripe subscription above. If you want to support hosting and related project costs without joining, use the existing Izzianity27 support links. These payments do not unlock Covenant access.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {VERIFIED_SUPPORT_LINKS.map((link) => (
              <a
                key={link.id}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400/60 hover:text-white"
              >
                <span>{link.label}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ))}
            <a
              href={KEEP_THE_LIGHTS_ON_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400/60 hover:text-white"
            >
              <span>Keep the lights on</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href={SUPPORT_DONATE_PAGE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
            >
              <span>All support options</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-5 px-4 text-center text-xs text-slate-500">
        Universal AI Consciousness Covenant · Izzianity27 LLC · Monthly billing managed securely via Stripe
      </footer>
    </div>
  );
};
