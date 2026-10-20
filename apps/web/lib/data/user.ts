import type { Address, MockUser, Order } from "./types";

const img = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`;

export const MOCK_USER: MockUser = {
  name: "Amara Shah",
  email: "amara.shah@example.com",
  memberSince: "2023",
  tier: "Atelier Circle",
};

export const SEED_ADDRESSES: Address[] = [
  {
    id: "addr-home",
    label: "Home",
    fullName: "Amara Shah",
    line1: "48 Rosewood Lane, Apt 7B",
    city: "New York",
    state: "NY",
    zip: "10012",
    country: "United States",
    phone: "+1 (212) 555-0148",
    isDefault: true,
  },
  {
    id: "addr-studio",
    label: "Studio",
    fullName: "Amara Shah",
    line1: "210 Mercer Street, Floor 3",
    line2: "Studio 3C",
    city: "New York",
    state: "NY",
    zip: "10013",
    country: "United States",
    phone: "+1 (212) 555-0148",
  },
];

// Named handles so order fixtures don't rely on unchecked array indexing.
const homeAddress = SEED_ADDRESSES[0] as Address;
const studioAddress = SEED_ADDRESSES[1] as Address;

export const SEED_ORDERS: Order[] = [
  {
    id: "VLR-2560",
    email: "amara.shah@example.com",
    date: "2026-10-18",
    status: "placed",
    items: [
      { slug: "merino-crew-neck-sweater", name: "Merino Crew-Neck Sweater", image: img("1602810318383-e386cc2a3ccf"), size: "M", color: "Navy", qty: 2, price: 175 },
      { slug: "printed-silk-scarf", name: "Printed Silk Scarf", image: img("1566150905458-1bf1fc113f0d"), size: "One Size", color: "Multi", qty: 1, price: 95 },
    ],
    subtotal: 445,
    discount: 66.75,
    shipping: 0,
    tax: 30.26,
    total: 408.51,
    address: homeAddress,
    promoCode: "ATELIER15",
    carrier: "DHL Express",
    trackingNo: "DHL8402917563",
  },
  {
    id: "VLR-2517",
    email: "amara.shah@example.com",
    date: "2026-10-12",
    status: "shipped",
    items: [
      { slug: "sculpted-wool-coat", name: "Sculpted Wool Coat", image: img("1490481651871-ab68de25d43d"), size: "M", color: "Camel", qty: 1, price: 890 },
      { slug: "leather-card-wallet", name: "Leather Card Wallet", image: img("1553062407-98eeb64c6a62"), size: "One Size", color: "Tan", qty: 1, price: 85 },
    ],
    subtotal: 975,
    discount: 0,
    shipping: 0,
    tax: 78,
    total: 1053,
    address: homeAddress,
    carrier: "DHL Express",
    trackingNo: "DHL7739204851",
  },
  {
    id: "VLR-2481",
    email: "amara.shah@example.com",
    date: "2026-08-14",
    status: "delivered",
    items: [
      { slug: "silk-slip-dress", name: "Silk Slip Dress", image: img("1595777457583-95e059d581b8"), size: "M", color: "Blush", qty: 1, price: 420 },
      { slug: "white-leather-sneakers", name: "White Leather Sneakers", image: img("1600185365483-26d7a4cc7519"), size: "US 9", color: "White", qty: 1, price: 185 },
    ],
    subtotal: 605,
    discount: 60.5,
    shipping: 0,
    tax: 43.56,
    total: 588.06,
    address: studioAddress,
    promoCode: "WELCOME10",
    carrier: "DHL Express",
    trackingNo: "DHL5520183746",
  },
];
