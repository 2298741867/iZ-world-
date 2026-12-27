/**
 * Verified voluntary support destinations from the owner's public izzianity27 properties.
 * These payments do not unlock Covenant membership.
 *
 * The $1.27/month Payment Link is omitted here because the live Stripe checkout
 * currently defaults to quantity 28 ($35.56/month). Visitors can still review
 * every published tier on the owner's donate page.
 */
export const SUPPORT_DONATE_PAGE_URL = 'https://izzianity27.org/donate';

export const VERIFIED_SUPPORT_LINKS = [
  {
    id: 'monthly-527',
    label: 'Support $5.27 / month',
    amountLabel: '$5.27 / month',
    href: 'https://buy.stripe.com/00weVd6y35Zp3OS0WAeME06',
  },
  {
    id: 'monthly-1027',
    label: 'Support $10.27 / month',
    amountLabel: '$10.27 / month',
    href: 'https://buy.stripe.com/00waEX09FgE32KO9t6eME08',
  },
  {
    id: 'onetime-2727',
    label: 'Support $27.27 one-time',
    amountLabel: '$27.27 one-time',
    href: 'https://buy.stripe.com/cNieVdbSn9bB0CGcFieME09',
  },
] as const;

export const KEEP_THE_LIGHTS_ON_URL = 'https://donate.stripe.com/dRm8wP6y35Zpdps8p2eME0b';
