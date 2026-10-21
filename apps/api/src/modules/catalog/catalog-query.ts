import { BadRequestException } from '@nestjs/common';
import { ProductQuerySchema, type ProductQuery } from '@repo/contracts';

/** Task spec: list limit defaults to 24 and is capped at 60. */
export const MAX_PAGE_LIMIT = 60;
export const DEFAULT_PAGE_LIMIT = 24;

export interface ParsedProductQuery extends ProductQuery {
  /** Effective page size (alias-resolved from `limit`, capped at 60). */
  limit: number;
}

export interface ListResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export function buildListResponse<T>(
  items: T[],
  total: number,
  page: number,
  limit: number,
): ListResponse<T> {
  const totalPages = limit > 0 ? Math.ceil(total / limit) : 0;
  return {
    items,
    total,
    page,
    limit,
    totalPages,
    pagination: { page, pageSize: limit, total, totalPages },
  };
}

export function paginate<T>(
  items: T[],
  page: number,
  limit: number,
): ListResponse<T> {
  const total = items.length;
  const start = (page - 1) * limit;
  return buildListResponse(items.slice(start, start + limit), total, page, limit);
}

/**
 * Validates raw query params with the contracts ProductQuerySchema.
 * Accepts the task-spec `limit` as an alias of the contracts `pageSize`.
 * Throws BadRequestException (400 envelope via Nest) on invalid input.
 */
export function parseProductQuery(raw: unknown): ParsedProductQuery {
  const input: Record<string, unknown> = {
    ...((raw ?? {}) as Record<string, unknown>),
  };
  if (input.pageSize == null && input.limit != null) {
    input.pageSize = input.limit;
  }
  delete input.limit;
  // Pre-clamp to the task-spec cap so oversized limits are capped at 60
  // instead of tripping the contracts schema's own max (100).
  const rawSize = Number(input.pageSize);
  if (input.pageSize != null && Number.isFinite(rawSize) && rawSize > MAX_PAGE_LIMIT) {
    input.pageSize = MAX_PAGE_LIMIT;
  }
  const result = ProductQuerySchema.safeParse(input);
  if (!result.success) {
    throw new BadRequestException(
      result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    );
  }
  const limit = Math.min(result.data.pageSize, MAX_PAGE_LIMIT);
  return { ...result.data, pageSize: limit, limit };
}
