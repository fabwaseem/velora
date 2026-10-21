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
        { label: 'Shipping & returns', href: '/policies/shipping-returns' },
        { label: 'Privacy policy', href: '/policies/privacy' },
        { label: 'Terms of service', href: '/policies/terms' },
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
export const DEFAULT_CONTENT_PAGES: {
  slug: string;
  title: string;
  body: string;
  seoDescription?: string;
}[] = [
  {
    slug: 'about',
    title: 'About VELORA',
    seoDescription:
      'VELORA is a premium fashion house designing fewer, better pieces — considered fashion made to be lived in.',
    body: `VELORA began with a simple frustration: clothes that looked beautiful for a season and fell apart by the next. We started the house to design fewer, better pieces — and to stand behind every one of them.

## Considered by design

Every VELORA piece starts in our own atelier, where we prototype in real cloth and wear-test each silhouette ourselves. We choose natural, traceable fibres; we cut for movement, not just for photographs; and we produce in small runs with makers we know by name.

## Made to be lived in

A coat should survive a hundred wears and still look new. A dress should move from a morning meeting to a midnight train without a second thought. That is the standard every VELORA piece is held to — modern heirlooms, made to be lived in.

## Honest materials, fair making

We publish the fabric composition of every product, price without theatre, and repair what we sell. If a VELORA piece ever fails you because of how it was made, tell us — we would rather mend it than replace it.`,
  },
  {
    slug: 'faq',
    title: 'Frequently asked questions',
    seoDescription: 'Shipping, returns, sizing and orders — answers to the questions VELORA customers ask most.',
    body: `Q: How long does delivery take?
A: Standard delivery takes 3–5 business days and express delivery 2–3 business days. You will receive tracking as soon as your order ships.

Q: When is shipping free?
A: Shipping is complimentary on all orders over $250. Below that, standard delivery is $12 and express is $24.

Q: What is your return policy?
A: You have 30 days to return or exchange unworn pieces with tags attached. Start from your account page or contact support and we will arrange the rest.

Q: How do VELORA sizes run?
A: Our tailoring runs true to size with a sculpted fit. Between sizes, we recommend sizing up for knitwear and coats. Each product page lists the exact fabric and fit notes.

Q: Which payment methods do you accept?
A: We accept cards, direct bank transfer and cash on delivery where available. Bank transfer orders are confirmed once your payment is verified by our team.

Q: Can I change or cancel my order?
A: Orders can be changed or cancelled before they ship — contact support with your order number and we will take care of it.`,
  },
  {
    slug: 'support',
    title: 'Support',
    seoDescription: 'Contact VELORA support for help with orders, sizing, returns and anything else.',
    body: `Our support team replies within one business day — usually much faster.

## Contact us

Email us any time and include your order number if your question is about an order. For sizing advice, tell us your usual size and the piece you are considering — a stylist, not a script, will answer.

## Orders

Track a delivery from the Track Order page using your order number and the email you checked out with. Changes and cancellations are free before your order ships.

## Returns

You have 30 days for returns and exchanges. Pieces must be unworn with tags attached; we will email you a prepaid label for domestic returns.`,
  },
  {
    slug: 'shipping-returns',
    title: 'Shipping & returns',
    seoDescription: 'VELORA delivery options, rates and our 30-day returns promise.',
    body: `## Shipping

Standard delivery is $12 (3–5 business days) and express delivery is $24 (2–3 business days). Shipping is complimentary on orders over $250. Every order is tracked door to door.

## Returns

You have 30 days to return or exchange unworn pieces with tags attached. Refunds are issued to the original payment method within 5 business days of the return arriving at our atelier. Bank transfer orders are refunded by transfer; cash-on-delivery orders are refunded by transfer or store credit — our team will confirm the details with you.`,
  },
  {
    slug: 'privacy',
    title: 'Privacy policy',
    seoDescription: 'How VELORA collects, uses and protects your personal data.',
    body: `## What we collect

We collect the information needed to fulfil your orders — name, contact details, delivery address and order history — plus account information you choose to save. Payment proofs uploaded for bank transfer verification are stored securely and visible only to you and our payments team.

## How we use it

Your data is used to process orders, provide support, prevent fraud and, with your consent, send our newsletter. We never sell personal data.

## Your rights

You may request a copy, correction or deletion of your personal data at any time by contacting support. We respond within 30 days.`,
  },
  {
    slug: 'terms',
    title: 'Terms of service',
    seoDescription: 'The terms that govern purchases from the VELORA storefront.',
    body: `## Orders

An order is an offer to purchase; a contract forms when we confirm dispatch. Prices are shown in the store currency and include applicable taxes as itemised at checkout. If an item is mispriced or unavailable, we will contact you and offer a full refund.

## Payments

Card payments are captured at checkout. Bank transfer orders ship after payment verification. Cash-on-delivery orders are payable to the courier on delivery.

## Liability

Nothing in these terms limits your statutory consumer rights. Our liability for a defective product is limited to repair, replacement or refund of that product.`,
  },
];
