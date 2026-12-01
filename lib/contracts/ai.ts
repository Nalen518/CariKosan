import { z } from "zod";
import { FACILITIES, genderSchema, type ListingCard } from "@/lib/contracts/listings";

// AI-01 / AI-02 (API_Contract.md §3.5). The server is stateless: the client sends the
// conversation and the previous `filters` with every call (FR-AI-C-02/03).

/** OI-11: ≤ 20 turns × 1000 chars. */
export const MAX_TURNS = 20;
export const MAX_TURN_CHARS = 1000;
/** AI-01 returns at most 10 ranked cards. */
export const MAX_AI_RESULTS = 10;

export const aiMessageSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(MAX_TURN_CHARS),
  })
  .strict();
export type AiMessage = z.infer<typeof aiMessageSchema>;

const conversation = z
  .array(aiMessageSchema)
  .min(1)
  .max(MAX_TURNS)
  .refine((m) => m.at(-1)?.role === "user", { message: "the last message must be from the user" });

/** Interpretations offered for "tenang" (FR-AI-C-01). Not filterable: no listing data covers it. */
export const QUIET_PREFERENCES = ["away_from_main_road", "strict_curfew"] as const;

/**
 * The `filters` object of AI-01. Every key is always present (null / [] = no constraint) so the
 * client can send it back unchanged on the next turn.
 */
export const aiFiltersSchema = z
  .object({
    gender: genderSchema.nullable().default(null),
    priceMin: z.number().int().min(0).nullable().default(null),
    priceMax: z.number().int().min(0).nullable().default(null),
    campusId: z
      .string()
      .regex(/^[a-z0-9-]+$/)
      .nullable()
      .default(null),
    maxDistanceKm: z.number().positive().max(50).nullable().default(null),
    cookingAllowed: z.boolean().nullable().default(null),
    facilities: z.array(z.enum(FACILITIES)).max(FACILITIES.length).default([]),
    area: z.array(z.string().min(1).max(100)).max(20).default([]),
    noCurfew: z.boolean().nullable().default(null),
    quietPreference: z.enum(QUIET_PREFERENCES).nullable().default(null),
  })
  .strip();
export type AiFilters = z.infer<typeof aiFiltersSchema>;
export const EMPTY_FILTERS: AiFilters = aiFiltersSchema.parse({});

export const aiSearchSchema = z
  .object({
    sessionId: z.uuid(),
    messages: conversation,
    filters: aiFiltersSchema.nullable().optional(),
  })
  .strict();
export type AiSearchRequest = z.infer<typeof aiSearchSchema>;

export type Relaxation = { field: string; from: unknown; to: unknown; explanation: string };

export type AiSearchResponse = {
  logId: string;
  type: "results" | "clarification" | "out_of_scope";
  reply: string;
  filters: AiFilters;
  relaxed: Relaxation[];
  clarification: { question: string; options: { label: string; value: string }[] } | null;
  results: ListingCard[];
};

export const aiCompareSchema = z
  .object({
    sessionId: z.uuid(),
    listingIds: z
      .array(z.uuid())
      .min(2)
      .max(3)
      .refine((ids) => new Set(ids).size === ids.length, { message: "listingIds must be unique" }),
    messages: conversation,
    campusId: z
      .string()
      .regex(/^[a-z0-9-]+$/)
      .nullable()
      .optional(),
  })
  .strict();
export type AiCompareRequest = z.infer<typeof aiCompareSchema>;

export type AiCompareRow = {
  listingId: string;
  monthlyTotal: number;
  distanceKm: number | null;
  facilities: string[];
  rating: number | null;
  ownerVerified: boolean;
};

export type AiCompareResponse = {
  logId: string;
  reply: string;
  table: AiCompareRow[];
  unknownAttributes: string[];
};

/** FR-AI-S-05: the fixed polite refusal for off-topic requests and prompt injection. */
export const OUT_OF_SCOPE_REPLY =
  "Maaf, aku hanya bisa membantu mencari dan membandingkan kos di CariKosan. " +
  "Coba ceritakan kos seperti apa yang kamu cari, misalnya lokasi, budget, atau fasilitas.";
