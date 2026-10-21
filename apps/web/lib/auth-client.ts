"use client";

/**
 * Better Auth client for Phase 2 API mode.
 *
 * The client is only *used* when `apiMode` is true (the store guards every
 * call). It is created lazily on first use so mock-mode bundles never pay
 * for — or trip over — an undefined base URL.
 */

import { createAuthClient } from "better-auth/react";
import { API_URL } from "./services/api-client";

type AuthClient = ReturnType<typeof createAuthClient>;

let cached: AuthClient | null = null;

export function getAuthClient(): AuthClient {
  if (!cached) {
    cached = createAuthClient({
      baseURL: `${API_URL ?? ""}/api/v1/auth`,
    });
  }
  return cached;
}

/** Shape of the Better Auth session user fields the storefront reads. */
export interface SessionUserLike {
  id: string;
  name: string;
  email: string;
  role?: string | null;
  tier?: string | null;
  memberSince?: string | null;
  createdAt?: string | Date | null;
}
