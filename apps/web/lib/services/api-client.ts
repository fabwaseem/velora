/**
 * Phase 2 API client.
 *
 * PRIME RULE: when `NEXT_PUBLIC_API_URL` is not set the storefront runs in
 * Phase 1 mock mode and nothing in this module is ever used to make a
 * request. Every service branches on `apiMode` before touching `apiFetch`.
 */

const rawApiUrl = process.env.NEXT_PUBLIC_API_URL;

/** Base URL of the VELORA API (no trailing slash), or undefined in mock mode. */
export const API_URL: string | undefined =
  rawApiUrl && rawApiUrl.trim().length > 0
    ? rawApiUrl.trim().replace(/\/+$/, "")
    : undefined;

/** True when the storefront should talk to the Nest API instead of mock data. */
export const apiMode: boolean = API_URL !== undefined;

/** Error thrown by `apiFetch`, carrying the API envelope's message + status. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

interface ApiErrorEnvelope {
  statusCode?: number;
  error?: string;
  message?: string | string[];
}

export interface ApiFetchOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

/**
 * Fetch `${API_URL}/api/v1${path}` and return the parsed JSON body.
 * Sends cookies (`credentials: "include"`) so Better Auth sessions work.
 * On a non-2xx response, throws an `ApiError` whose message is the API
 * error envelope's `message` field.
 */
export async function apiFetch<T>(path: string, opts: ApiFetchOptions = {}): Promise<T> {
  if (!API_URL) {
    throw new ApiError(0, "API mode is not enabled (NEXT_PUBLIC_API_URL is not set).");
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/v1${path}`, {
      method: opts.method ?? "GET",
      credentials: "include",
      headers: {
        ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...opts.headers,
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "We couldn't reach the VELORA service — please check your connection and try again.");
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text) as unknown;
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const envelope = (data ?? {}) as ApiErrorEnvelope;
    const message = Array.isArray(envelope.message)
      ? envelope.message.join("; ")
      : typeof envelope.message === "string" && envelope.message.length > 0
        ? envelope.message
        : `Request failed (${res.status}). Please try again.`;
    throw new ApiError(res.status, message);
  }

  return data as T;
}
