import { z } from "zod";

/** Uniform API error envelope returned by the API on every failure. */
export const ApiErrorDtoSchema = z.object({
  statusCode: z.number().int(),
  error: z.string(),
  /** Human-readable message; Nest validation failures may return a list. */
  message: z.union([z.string(), z.array(z.string())]),
  path: z.string(),
  /** ISO 8601 timestamp. */
  timestamp: z.string(),
  correlationId: z.string(),
});
export type ApiErrorDto = z.infer<typeof ApiErrorDtoSchema>;
