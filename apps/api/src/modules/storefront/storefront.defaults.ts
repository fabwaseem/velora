import type { StoreSettingsDto } from '@repo/contracts';

/**
 * Factory defaults for the singleton StoreSettings row. These replicate
 * the storefront exactly as it shipped before the CMS existed (same
 * announcements, footer columns, SEO copy and pricing rules), so wiring
 * the site to the database changes nothing visually until an admin edits.
 */
export const DEFAULT_SETTINGS: Omit<StoreSettingsDto, 'updatedAt'> = {
  storeName: 'VELORA',
  domain: 'velora.fabwaseem.com',
  currency: 'USD',
  contactEmail: 'care@velora.example',
  contactPhone: '',
  address: '',
  taxRatePercent: 8,
  freeShipThresholdCents: 25000,
  returnsWindowDays: 30,
  announcementEnabled: true,
  announcements: [
    'Complimentary shipping on orders over $250',
    'The Autumn Edit has arrived — new season, limited runs',
    'WELCOME10: 10% off your first order',
  ],
  branding: { tagline: 'Modern Heirlooms, Considered Fashion' },
  socialLinks: {},
  footerColumns: [
    {
      title: 'Shop',
      links: [
        { label: 'Women', href: '/category/women' },
        { label: 'Men', href: '/category/men' },
        { label: 'Accessories', href: '/category/accessories' },
        { label: 'Footwear', href: '/category/footwear' },
        { label: 'Sale', href: '/sale' },
      ],
    },
    {
      title: 'Company',
      links: [
        { label: 'About', href: '/about' },
        { label: 'Collections', href: '/collections/autumn-edit' },
        { label: 'FAQ', href: '/faq' },
        { label: 'Support', href: '/support' },
      ],
    },
    {
      title: 'Support',
      links: [
        { label: 'Track order', href: '/track-order' },
        { label: 'Shipping & returns', href: '/shipping-returns' },
        { label: 'Privacy', href: '/privacy' },
        { label: 'Terms', href: '/terms' },
        { label: 'Size guide', href: '/faq' },
        { label: 'Contact', href: '/support' },
      ],
    },
  ],
  seo: {
    title: 'VELORA — Modern Heirlooms, Considered Fashion',
    description:
      'VELORA is a premium fashion house for women, men, accessories and footwear. Considered pieces, honest materials, timeless silhouettes.',
  },
  payments: {
    cardEnabled: true,
    bank: {
      enabled: false,
      bankName: '',
      accountTitle: '',
      accountNumber: '',
      iban: '',
      instructions: '',
      referenceHint: 'Use your order number as the transfer reference.',
      requireProof: true,
    },
    cod: {
      enabled: true,
      feeCents: 0,
      minOrderCents: null,
      maxOrderCents: null,
      eligibleZones: [],
      note: 'Pay in cash when your order arrives. Please keep the exact amount ready.',
    },
  },
  email: {
    fromName: 'VELORA',
    fromEmail: '',
    adminNotifyEmail: '',
    notifyOnOrder: true,
    orderConfirmationSubject: 'Order {{orderNumber}} confirmed — thank you',
    paymentApprovedSubject: 'Payment verified for order {{orderNumber}}',
    paymentRejectedSubject: 'Action needed: payment for order {{orderNumber}}',
  },
};

/** Homepage sections reproducing the pre-CMS homepage, in order. */
export const DEFAULT_HOME_SECTIONS: {
  type: string;
  config: Record<string, unknown>;
}[] = [
  { type: 'hero', config: {} },
  { type: 'categories', config: {} },
  { type: 'featured_collections', config: {} },
  { type: 'bestsellers', config: {} },
  {
    type: 'promo_band',
    config: {
      kicker: 'The Atelier Event',
      title: 'Up to 40% off Icons',
      text: 'The pieces that built the house, at their most generous — for a short atelier event only. Take a further 10% off your first order with code',
      code: 'WELCOME10',
      ctaLabel: 'Shop the Sale',
      ctaHref: '/sale',
    },
  },
  { type: 'new_arrivals', config: {} },
  {
    type: 'brand_story',
    config: {
      kicker: 'The House',
      title: 'Considered, not seasonal.',
      text: 'VELORA began with a simple frustration: wardrobes full of clothes and nothing worth keeping. So we make fewer pieces, from better cloth, with the patience fast fashion forgot — silhouettes that outlast trends and construction that outlasts wear.\n\nEvery design is prototyped, worn, washed and worn again by our own atelier before it earns a place in the collection. If it does not improve with age, it does not leave the house.',
      ctaLabel: 'Our story',
      ctaHref: '/about',
    },
  },
  {
    type: 'testimonials',
    config: {
      items: [
        {
          quote:
            'VELORA is the first brand where the product that arrives is better than the product in the photograph. My wool coat has been worn a hundred times and still looks new.',
          author: 'Sofia Lindqvist',
          role: 'Creative Director, Stockholm',
          rating: 5,
        },
        {
          quote:
            'The tailoring is immaculate and the sizing advice was spot on. I ordered the full Modern Tailoring set and it resolved my entire work wardrobe in one delivery.',
          author: 'James Whitfield',
          role: 'Architect, London',
          rating: 5,
        },
        {
          quote:
            'Returns were painless, support replied within the hour, and the replacement arrived before my event. This is how online fashion should work.',
          author: 'Priya Nair',
          role: 'Surgeon, Toronto',
          rating: 5,
        },
      ],
    },
  },
  { type: 'social', config: {} },
  {
    type: 'newsletter',
    config: {
      title: 'Join the Atelier Circle',
      text: 'Early access to new collections, atelier stories and 10% off your first order with code WELCOME10. One considered letter a week — never more.',
    },
  },
  {
    type: 'trust_badges',
    config: {
      items: [
        { title: 'Free shipping', text: 'On all orders over $250, worldwide.' },
        { title: '60-day returns', text: 'Changed your mind? You have two full months.' },
        { title: 'Secure checkout', text: 'Encrypted payment, always. No card details stored.' },
        { title: 'Considered materials', text: 'Natural fibres, traced to source.' },
      ],
    },
  },
];

/** Content pages seeded on first use (bodies are markdown-lite: blank-line
 *  separated paragraphs, lines starting with "## " render as headings,
 *  "- " lines render as list items, "Q: "/"A: " pairs render as FAQ). */
