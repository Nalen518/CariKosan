import { z } from "zod";

// Shared shapes from API_Contract.md §1.5–1.7. Used by Route Handlers and the client.

export const uuid = z.uuid();

/** Integer Rupiah, no decimals (§1.5). */
export const rupiah = z.number().int().nonnegative();

/** ?page=&pageSize= (§1.6). Query values arrive as strings, so coerce. */
export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
export type PaginationQuery = z.infer<typeof paginationQuery>;

export type Paginated<T> = { data: T[]; page: number; pageSize: number; total: number };

/** RFC 7807 body (§1.7). `code` is the stable machine-readable value. */
export type Problem = {
  type: string;
  title: string;
  status: number;
  code: string;
  detail?: string;
  errors?: { field: string; message: string }[];
};
