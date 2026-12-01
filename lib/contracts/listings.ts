import { z } from "zod";
import { paginationQuery } from "@/lib/contracts/common";

// Shared shapes from API_Contract.md §2 and endpoints §3.2–3.4 (REF, LST, OWN).

export const genderSchema = z.enum(["putra", "putri", "campur"]);
export type Gender = z.infer<typeof genderSchema>;

export const feeModeSchema = z.enum(["included", "fixed", "estimate"]);

/** §2 Facility. "list is extensible": add values here and in the UI together. */
export const FACILITIES = [
  "ac",
  "wifi",
  "kamar_mandi_dalam",
  "water_heater",
  "kasur",
  "lemari",
  "meja",
  "dapur",
  "parkir_motor",
  "parkir_mobil",
  "laundry",
  "cctv",
] as const;
export const facilitySchema = z.enum(FACILITIES);
export type Facility = z.infer<typeof facilitySchema>;

export const listingStatusSchema = z.enum([
  "draft",
  "pending_review",
  "active",
  "inactive",
  "rejected",
]);
export type ListingStatus = z.infer<typeof listingStatusSchema>;

const wholeRupiah = z.number().int().min(0);

/** Fee: amount must be 0 when the fee is included in the rent (OWN-02 pricing validation). */
export const feeSchema = z
  .object({ mode: feeModeSchema, amount: wholeRupiah })
  .strict()
  .refine((f) => f.mode !== "included" || f.amount === 0, {
    message: "amount must be 0 when mode is included",
    path: ["amount"],
  });
export type Fee = z.infer<typeof feeSchema>;

/** Price input. `monthlyTotal` is computed by the server and ignored if sent. */
export const priceInputSchema = z
  .object({
    rent: z.number().int().positive(),
    electricity: feeSchema,
    water: feeSchema,
    wifi: feeSchema,
    cleaning: feeSchema,
    deposit: wholeRupiah,
    monthlyTotal: z.unknown().optional(),
  })
  .strict();

export type PriceBreakdown = {
  rent: number;
  electricity: Fee;
  water: Fee;
  wifi: Fee;
  cleaning: Fee;
  deposit: number;
  monthlyTotal: number;
};

export const houseRulesSchema = z
  .object({
    cookingAllowed: z.boolean(),
    curfew: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "use HH:MM")
      .nullable(),
    guestPolicy: z.enum(["none", "same_gender_only", "any"]),
    petsAllowed: z.boolean(),
  })
  .strict();
export type HouseRules = z.infer<typeof houseRulesSchema>;

export const locationSchema = z
  .object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
  .strict();

/**
 * OWN-02 / OWN-04 body. Every field is optional so a draft can be saved step by step
 * (FR-OWN-06); OWN-05 checks completeness before submitting.
 */
export const listingInputSchema = z
  .object({
    kosName: z.string().trim().min(1).max(120),
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().min(1).max(5000),
    area: z.string().trim().min(1),
    address: z.string().trim().min(1).max(300),
    location: locationSchema,
    gender: genderSchema,
    totalRooms: z.number().int().positive(),
    availableRooms: z.number().int().min(0),
    price: priceInputSchema,
    facilities: z.array(facilitySchema).max(FACILITIES.length),
    rules: houseRulesSchema,
  })
  .partial()
  .strict()
  .refine(
    (v) =>
      v.totalRooms === undefined ||
      v.availableRooms === undefined ||
      v.availableRooms <= v.totalRooms,
    { message: "availableRooms must be ≤ totalRooms", path: ["availableRooms"] },
  );
export type ListingInput = z.infer<typeof listingInputSchema>;

/** Fields OWN-05 requires before a listing can go to moderation. */
export const REQUIRED_FOR_SUBMIT = [
  "kosName",
  "title",
  "description",
  "area",
  "address",
  "location",
  "gender",
  "totalRooms",
  "availableRooms",
  "price",
  "rules",
] as const;

/** Fees that can be included in the rent (PriceBreakdown keys). */
export const FEE_KEYS = ["electricity", "water", "wifi", "cleaning"] as const;
export type FeeKey = (typeof FEE_KEYS)[number];

export type ListingCard = {
  id: string;
  title: string;
  kosName: string;
  area: string;
  gender: Gender;
  coverPhotoUrl: string | null;
  price: { rent: number; monthlyTotal: number };
  distanceKm: number | null;
  ownerVerified: boolean;
  rating: { average: number | null; count: number };
  availableRooms: number;
  facilities: Facility[];
  /** Fees with mode "included", for the card note "Udah termasuk …" (added 1 Dec 2026). */
  includedFees: FeeKey[];
};

export type ListingDetail = Omit<ListingCard, "price"> & {
  description: string;
  address: string;
  location: { lat: number; lng: number };
  photos: { id: string; url: string; order: number }[];
  price: PriceBreakdown;
  facilities: Facility[];
  rules: HouseRules;
  totalRooms: number;
  owner: { id: string; displayName: string; verified: boolean; verifiedAt: string | null };
  nearbyCampuses: { campusId: string; name: string; distanceKm: number }[];
  updatedAt: string;
};

/** OWN-01/03: drafts may be incomplete, so content fields can be null here. */
export type OwnerListing = {
  id: string;
  status: ListingStatus;
  moderationNote: string | null;
  kosName: string | null;
  title: string | null;
  description: string | null;
  area: string | null;
  address: string | null;
  location: { lat: number; lng: number } | null;
  gender: Gender | null;
  totalRooms: number | null;
  availableRooms: number | null;
  price: PriceBreakdown | null;
  facilities: Facility[];
  rules: HouseRules | null;
  coverPhotoUrl: string | null;
  photos: { id: string; url: string; order: number; approved: boolean }[];
  ownerVerified: boolean;
  rating: { average: number | null; count: number };
  nearbyCampuses: { campusId: string; name: string; distanceKm: number }[];
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

// ---------------------------------------------------------------------------
// Query strings (values arrive as strings)
// ---------------------------------------------------------------------------

export const csv = <T extends z.ZodType<unknown, string>>(item: T) =>
  z
    .string()
    .transform((s) =>
      s
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
    )
    .pipe(z.array(item));

export const boolParam = z.enum(["true", "false"]).transform((v) => v === "true");

export const SORTS = ["monthlyTotal", "rating", "distance", "updatedAt"] as const;

/** LST-01 query (§3.3). */
export const listingFiltersSchema = z
  .object({
    priceMin: z.coerce.number().int().min(0),
    priceMax: z.coerce.number().int().min(0),
    area: csv(z.string().min(1)),
    gender: genderSchema,
    facilities: csv(facilitySchema),
    cookingAllowed: boolParam,
    noCurfew: boolParam,
    campusId: z.string().regex(/^[a-z0-9-]+$/),
    maxDistanceKm: z.coerce.number().positive().max(50),
    verifiedOnly: boolParam,
    q: z.string().trim().min(1).max(100),
    sort: z.string().refine((s) => (SORTS as readonly string[]).includes(s.replace(/^-/, "")), {
      message: `sort must be one of ${SORTS.join(", ")} (prefix - for descending)`,
    }),
  })
  .partial()
  .refine((f) => !f.sort?.replace(/^-/, "").startsWith("distance") || f.campusId, {
    message: "sort=distance requires campusId",
    path: ["sort"],
  })
  .refine((f) => f.maxDistanceKm === undefined || f.campusId, {
    message: "maxDistanceKm requires campusId",
    path: ["maxDistanceKm"],
  });
export type ListingFilters = z.infer<typeof listingFiltersSchema>;

export const listingSearchQuerySchema = z.intersection(paginationQuery, listingFiltersSchema);

/** LST-03: `bbox=minLng,minLat,maxLng,maxLat` + any LST-01 filter. */
export const mapQuerySchema = z.intersection(
  z.object({
    bbox: z
      .string()
      .transform((s) => s.split(",").map(Number))
      .pipe(
        z
          .tuple([z.number(), z.number(), z.number(), z.number()])
          .refine(([a, b, c, d]) => a < c && b < d, "bbox must be minLng,minLat,maxLng,maxLat"),
      ),
  }),
  listingFiltersSchema,
);

/** LST-04 / FAV-04: optional campus for distanceKm. */
export const campusQuerySchema = z.object({
  campusId: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .optional(),
});

// ---------------------------------------------------------------------------
// Owner actions
// ---------------------------------------------------------------------------

/** OWN-06 */
export const listingStatusInputSchema = z
  .object({ status: z.enum(["active", "inactive"]) })
  .strict();

/** OWN-07: max 10 per call, jpeg/png/webp, ≤ 5 MB each. */
export const PHOTO_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_PHOTOS_PER_LISTING = 20;
export const photoUploadRequestSchema = z
  .object({
    files: z
      .array(
        z
          .object({
            contentType: z.enum(Object.keys(PHOTO_TYPES) as [keyof typeof PHOTO_TYPES]),
            sizeBytes: z.number().int().positive().max(MAX_PHOTO_BYTES),
          })
          .strict(),
      )
      .min(1)
      .max(10),
  })
  .strict();

/** OWN-08 */
export const photoRegisterSchema = z
  .object({ paths: z.array(z.string().min(1)).min(1).max(MAX_PHOTOS_PER_LISTING) })
  .strict();

/** OWN-09: photo IDs in display order (first = cover). */
export const photoOrderSchema = z.object({ photoIds: z.array(z.uuid()).min(1) }).strict();

/** OWN-11 / OWN-12 (D-1: per owner, all listings). weekday 1 = Monday … 7 = Sunday. */
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "use HH:MM");
export const availabilitySchema = z
  .object({
    slotMinutes: z.number().int().min(15).max(240),
    weekly: z
      .array(
        z
          .object({ weekday: z.number().int().min(1).max(7), start: hhmm, end: hhmm })
          .strict()
          .refine((w) => w.start < w.end, { message: "start must be before end", path: ["end"] }),
      )
      .max(50),
    blockedDates: z.array(z.iso.date()).max(366),
  })
  .strict();
export type Availability = z.infer<typeof availabilitySchema>;
