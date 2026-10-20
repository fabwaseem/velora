"use client";

import { create, type StoreApi, type UseBoundStore } from "zustand";
import { persist } from "zustand/middleware";
import type { Address, MockUser, Order, Product, PromoCode } from "../data/types";
import { MOCK_USER, SEED_ADDRESSES, SEED_ORDERS } from "../data/user";

export interface CartLine {
  key: string;
  slug: string;
  name: string;
  brandLine: string;
  image: string;
  price: number;
  compareAtPrice?: number;
  size: string;
  color: string;
  qty: number;
}

interface VeloraState {
  cart: CartLine[];
  wishlist: string[];
  recent: string[];
  user: MockUser | null;
  orders: Order[];
  addresses: Address[];
  promo: PromoCode | null;
  cartOpen: boolean;
  searchOpen: boolean;
  menuOpen: boolean;
  addToCart: (p: Product, size: string, color: string, qty?: number) => void;
  updateQty: (key: string, qty: number) => void;
  removeLine: (key: string) => void;
  clearCart: () => void;
  toggleWishlist: (slug: string) => void;
  pushRecent: (slug: string) => void;
  setPromo: (p: PromoCode | null) => void;
  signIn: (email: string) => void;
  signOut: () => void;
  placeOrder: (o: Order) => void;
  saveAddress: (a: Address) => void;
  deleteAddress: (id: string) => void;
  setDefaultAddress: (id: string) => void;
  setCartOpen: (b: boolean) => void;
  setSearchOpen: (b: boolean) => void;
  setMenuOpen: (b: boolean) => void;
}

export const useStore: UseBoundStore<StoreApi<VeloraState>> = create<VeloraState>()(
  persist(
    (set) => ({
      cart: [],
      wishlist: [],
      recent: [],
      user: null,
      orders: SEED_ORDERS,
      addresses: SEED_ADDRESSES,
      promo: null,
      cartOpen: false,
      searchOpen: false,
      menuOpen: false,

      addToCart: (p, size, color, qty = 1) =>
        set((s) => {
          const key = `${p.slug}__${size}__${color}`;
          const existing = s.cart.find((l) => l.key === key);
          if (existing) {
            return {
              cart: s.cart.map((l) =>
                l.key === key ? { ...l, qty: Math.min(9, l.qty + qty) } : l,
              ),
            };
          }
          const line: CartLine = {
            key,
            slug: p.slug,
            name: p.name,
            brandLine: p.brandLine,
            image: p.images[0]?.src ?? "",
            price: p.price,
            size,
            color,
            qty: Math.min(9, Math.max(1, qty)),
          };
          if (p.compareAtPrice !== undefined) line.compareAtPrice = p.compareAtPrice;
          return { cart: [...s.cart, line] };
        }),

      updateQty: (key, qty) =>
        set((s) => {
          if (qty <= 0) return { cart: s.cart.filter((l) => l.key !== key) };
          return {
            cart: s.cart.map((l) => (l.key === key ? { ...l, qty: Math.min(9, Math.max(1, qty)) } : l)),
          };
        }),

      removeLine: (key) => set((s) => ({ cart: s.cart.filter((l) => l.key !== key) })),
      clearCart: () => set({ cart: [], promo: null }),

      toggleWishlist: (slug) =>
        set((s) => ({
          wishlist: s.wishlist.includes(slug)
            ? s.wishlist.filter((x) => x !== slug)
            : [...s.wishlist, slug],
        })),

      pushRecent: (slug) =>
        set((s) => ({ recent: [slug, ...s.recent.filter((x) => x !== slug)].slice(0, 8) })),

      setPromo: (p) => set({ promo: p }),

      signIn: (email) => set({ user: { ...MOCK_USER, email } }),
      signOut: () => set({ user: null }),

      placeOrder: (o) =>
        set((s) => ({ orders: [o, ...s.orders], cart: [], promo: null })),

      saveAddress: (a) =>
        set((s) => {
          const exists = s.addresses.some((x) => x.id === a.id);
          const addresses = exists
            ? s.addresses.map((x) => (x.id === a.id ? a : x))
            : [...s.addresses, a];
          return {
            addresses: a.isDefault
              ? addresses.map((x) => ({ ...x, isDefault: x.id === a.id }))
              : addresses,
          };
        }),

      deleteAddress: (id) =>
        set((s) => ({ addresses: s.addresses.filter((x) => x.id !== id) })),

      setDefaultAddress: (id) =>
        set((s) => ({
          addresses: s.addresses.map((x) => ({ ...x, isDefault: x.id === id })),
        })),

      setCartOpen: (b) => set({ cartOpen: b }),
      setSearchOpen: (b) => set({ searchOpen: b }),
      setMenuOpen: (b) => set({ menuOpen: b }),
    }),
    {
      name: "velora-store-v1",
      partialize: (s) => ({
        cart: s.cart,
        wishlist: s.wishlist,
        recent: s.recent,
        user: s.user,
        orders: s.orders,
        addresses: s.addresses,
        promo: s.promo,
      }),
    },
  ),
);

export const cartCount = (lines: CartLine[]): number =>
  lines.reduce((sum, l) => sum + l.qty, 0);

export const cartSubtotal = (lines: CartLine[]): number =>
  lines.reduce((sum, l) => sum + l.qty * l.price, 0);
