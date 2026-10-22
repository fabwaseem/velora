"use client";

import { create, type StoreApi, type UseBoundStore } from "zustand";
import { persist } from "zustand/middleware";
import type { Address, MockUser, Order, Product, PromoCode } from "../data/types";
import { MOCK_USER, SEED_ADDRESSES, SEED_ORDERS } from "../data/user";
import { getAuthClient, type SessionUserLike } from "../auth-client";
import { apiMode } from "../services/api-client";
import {
  createApiAddress,
  deleteApiAddress,
  fetchAddresses,
  fetchProfile,
  fetchWishlistSlugs,
  addWishlistSlug,
  removeWishlistSlug,
  setDefaultApiAddress,
  updateApiAddress,
} from "../services/account";
import { fetchServerCart, mergeGuestCart, unionCartLines } from "../services/cart";
import { fetchOrders } from "../services/orders";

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

/** Credentials accepted by signIn. In mock mode only `email` is used. */
export interface SignInCredentials {
  email: string;
  password?: string;
  /** When present (register flow), an account is created instead. */
  name?: string;
}

interface VeloraState {
  cart: CartLine[];
  /** Lines parked outside the bag. Deliberately separate from `cart`:
   *  every total, badge count and server-cart sync reads `cart` only, so
   *  saved lines are never totalled, synced or checked out. */
  savedForLater: CartLine[];
  wishlist: string[];
  recent: string[];
  recentlyViewed: string[];
  quickViewSlug: string | null;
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
  moveToSaved: (key: string) => void;
  moveToBag: (key: string) => void;
  removeSaved: (key: string) => void;
  toggleWishlist: (slug: string) => void;
  pushRecent: (slug: string) => void;
  recordRecentlyViewed: (slug: string) => void;
  setQuickViewSlug: (slug: string | null) => void;
  setPromo: (p: PromoCode | null) => void;
  signIn: (creds: SignInCredentials) => Promise<void>;
  signOut: () => void;
  placeOrder: (o: Order) => void;
  saveAddress: (a: Address) => void;
  deleteAddress: (id: string) => void;
  setDefaultAddress: (id: string) => void;
  setCartOpen: (b: boolean) => void;
  setSearchOpen: (b: boolean) => void;
  setMenuOpen: (b: boolean) => void;
}

type SetState = StoreApi<VeloraState>["setState"];
type GetState = StoreApi<VeloraState>["getState"];

function sessionUserToMockUser(u: SessionUserLike): MockUser {
  return {
    name: u.name,
    email: u.email,
    memberSince:
      typeof u.memberSince === "string" && u.memberSince
        ? u.memberSince
        : u.createdAt
          ? new Date(u.createdAt).toISOString()
          : "",
    tier: u.tier ?? "Member",
  };
}

/**
 * API mode only: after a session exists, pull the account's server state
 * into the store — profile, merged server cart, orders, wishlist, saved
 * addresses. Every step is best-effort: a failed hydration leaves the
 * local state untouched rather than breaking sign-in.
 */
async function hydrateSignedInUser(
  get: GetState,
  set: SetState,
  sessionUser?: SessionUserLike | null,
  opts: { mergeGuestCart: boolean } = { mergeGuestCart: false },
): Promise<void> {
  // 1. Profile — prefer /account/me (authoritative tier/memberSince),
  //    fall back to the session user object.
  try {
    const profile = await fetchProfile();
    set({
      user: {
        name: profile.name,
        email: profile.email,
        memberSince: profile.memberSince,
        tier: profile.tier,
      },
    });
  } catch {
    if (sessionUser) set({ user: sessionUserToMockUser(sessionUser) });
  }

  // 2. Cart: after a fresh sign-in/sign-up, merge the local guest cart into
  //    the server cart and hydrate the merged result back. On a passive
  //    session restore, union the server cart with the local one instead of
  //    replacing it: the local cart normally mirrors the server, but when
  //    it doesn't (guest items added under a lingering session, a server
  //    cart cleared elsewhere) a straight replace silently deletes items
  //    the shopper is looking at. The union never loses a line; checkout
  //    re-syncs the server cart from the local one before ordering anyway.
  try {
    const lines = opts.mergeGuestCart
      ? await mergeGuestCart(get().cart)
      : unionCartLines(await fetchServerCart(), get().cart);
    set({ cart: lines });
  } catch {
    // Keep the local cart; checkout re-syncs before placing the order.
  }

  // 3. Orders + wishlist + addresses from the API.
  try {
    set({ orders: await fetchOrders() });
  } catch {
    // Leave existing orders in place.
  }
  try {
    const serverSlugs = await fetchWishlistSlugs();
    set((s) => ({ wishlist: Array.from(new Set([...s.wishlist, ...serverSlugs])) }));
  } catch {
    // Leave the local wishlist in place.
  }
  try {
    set({ addresses: await fetchAddresses() });
  } catch {
    // Leave existing addresses in place.
  }
}

/** API mode only: re-pull saved addresses after a mutation (best-effort). */
function refreshAddresses(set: SetState): void {
  void fetchAddresses()
    .then((addresses) => set({ addresses }))
    .catch(() => undefined);
}

export const useStore: UseBoundStore<StoreApi<VeloraState>> = create<VeloraState>()(
  persist(
    (set, get) => ({
      cart: [],
      savedForLater: [],
      wishlist: [],
      recent: [],
      recentlyViewed: [],
      quickViewSlug: null,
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

      moveToSaved: (key) =>
        set((s) => {
          const line = s.cart.find((l) => l.key === key);
          if (!line) return s;
          const parked = s.savedForLater.find((l) => l.key === key);
          return {
            cart: s.cart.filter((l) => l.key !== key),
            savedForLater: parked
              ? s.savedForLater.map((l) =>
                  l.key === key ? { ...l, qty: Math.min(9, l.qty + line.qty) } : l,
                )
              : [...s.savedForLater, line],
          };
        }),

      moveToBag: (key) =>
        set((s) => {
          const line = s.savedForLater.find((l) => l.key === key);
          if (!line) return s;
          const inBag = s.cart.find((l) => l.key === key);
          return {
            savedForLater: s.savedForLater.filter((l) => l.key !== key),
            cart: inBag
              ? s.cart.map((l) =>
                  l.key === key ? { ...l, qty: Math.min(9, l.qty + line.qty) } : l,
                )
              : [...s.cart, line],
          };
        }),

      removeSaved: (key) =>
        set((s) => ({ savedForLater: s.savedForLater.filter((l) => l.key !== key) })),

      toggleWishlist: (slug) => {
        const wasWishlisted = get().wishlist.includes(slug);
        set((s) => ({
          wishlist: s.wishlist.includes(slug)
            ? s.wishlist.filter((x) => x !== slug)
            : [...s.wishlist, slug],
        }));
        // API mode: mirror the toggle to the server wishlist (best-effort).
        if (apiMode && get().user) {
          void (wasWishlisted ? removeWishlistSlug(slug) : addWishlistSlug(slug)).catch(
            () => undefined,
          );
        }
      },

      pushRecent: (slug) =>
        set((s) => ({ recent: [slug, ...s.recent.filter((x) => x !== slug)].slice(0, 8) })),

      recordRecentlyViewed: (slug) =>
        set((s) => ({
          recentlyViewed: [slug, ...s.recentlyViewed.filter((x) => x !== slug)].slice(0, 12),
        })),

      setQuickViewSlug: (slug) => set({ quickViewSlug: slug }),

      setPromo: (p) => set({ promo: p }),

      signIn: async (creds) => {
        if (!apiMode) {
          // Phase 1 mock behaviour, byte-for-byte: email only.
          set({ user: { ...MOCK_USER, email: creds.email } });
          return;
        }
        if (!creds.password) {
          throw new Error("Please enter your password.");
        }
        const authClient = getAuthClient();
        if (creds.name) {
          const { data, error } = await authClient.signUp.email({
            name: creds.name,
            email: creds.email,
            password: creds.password,
          });
          if (error) {
            throw new Error(
              error.message ?? "We couldn't create your account — please try again.",
            );
          }
          await hydrateSignedInUser(get, set, (data?.user ?? null) as SessionUserLike | null, {
            mergeGuestCart: true,
          });
        } else {
          const { data, error } = await authClient.signIn.email({
            email: creds.email,
            password: creds.password,
          });
          if (error) {
            throw new Error(
              error.message ??
                "That email and password don't match our records — please try again.",
            );
          }
          await hydrateSignedInUser(get, set, (data?.user ?? null) as SessionUserLike | null, {
            mergeGuestCart: true,
          });
        }
      },

      signOut: () => {
        if (apiMode) {
          void getAuthClient()
            .signOut()
            .catch(() => undefined);
          // Keep the local cart as the guest cart; drop account data so the
          // next account never sees this account's orders/addresses.
          set({ user: null, orders: [], addresses: [] });
          return;
        }
        set({ user: null });
      },

      placeOrder: (o) =>
        set((s) => ({ orders: [o, ...s.orders], cart: [], promo: null })),

      saveAddress: (a) => {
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
        });
        // API mode: persist to the account, then re-pull the server list
        // (locally created addresses carry `addr-<timestamp>` placeholder
        // ids; the refresh swaps in the real server ids).
        if (apiMode && get().user) {
          const op = a.id.startsWith("addr-")
            ? createApiAddress(a)
            : updateApiAddress(a);
          void op
            .then(() => refreshAddresses(set))
            .catch(() => undefined);
        }
      },

      deleteAddress: (id) => {
        set((s) => ({ addresses: s.addresses.filter((x) => x.id !== id) }));
        if (apiMode && get().user && !id.startsWith("addr-")) {
          void deleteApiAddress(id)
            .then(() => refreshAddresses(set))
            .catch(() => undefined);
        }
      },

      setDefaultAddress: (id) => {
        set((s) => ({
          addresses: s.addresses.map((x) => ({ ...x, isDefault: x.id === id })),
        }));
        if (apiMode && get().user && !id.startsWith("addr-")) {
          void setDefaultApiAddress(id)
            .then(() => refreshAddresses(set))
            .catch(() => undefined);
        }
      },

      setCartOpen: (b) => set({ cartOpen: b }),
      setSearchOpen: (b) => set({ searchOpen: b }),
      setMenuOpen: (b) => set({ menuOpen: b }),
    }),
    {
      name: "velora-store-v1",
      partialize: (s) => ({
        cart: s.cart,
        savedForLater: s.savedForLater,
        wishlist: s.wishlist,
        recent: s.recent,
        recentlyViewed: s.recentlyViewed,
        user: s.user,
        orders: s.orders,
        addresses: s.addresses,
        promo: s.promo,
      }),
    },
  ),
);

// API mode only: restore the Better Auth session on load. If a live session
// exists for a different (or not-yet-loaded) user, adopt it and hydrate the
// account's server state. Fire-and-forget; mock mode never runs this.
if (apiMode && typeof window !== "undefined") {
  void (async () => {
    try {
      const { data } = await getAuthClient().getSession();
      const sessionUser = (data?.user ?? null) as SessionUserLike | null;
      if (!sessionUser) return;
      const current = useStore.getState().user;
      if (current?.email === sessionUser.email) {
        // Same user as persisted — just refresh server state.
        await hydrateSignedInUser(useStore.getState, useStore.setState, sessionUser);
      } else {
        useStore.setState({ user: sessionUserToMockUser(sessionUser) });
        await hydrateSignedInUser(useStore.getState, useStore.setState, sessionUser);
      }
    } catch {
      // No reachable API / no session: leave persisted state as-is.
    }
  })();
}

export const cartCount = (lines: CartLine[]): number =>
  lines.reduce((sum, l) => sum + l.qty, 0);

export const cartSubtotal = (lines: CartLine[]): number =>
  lines.reduce((sum, l) => sum + l.qty * l.price, 0);
