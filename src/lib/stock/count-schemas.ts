import { z } from "zod";

/** Request-validering til /api/admin/stock/count/*. */

export const lookupQuerySchema = z
  .object({
    code: z.string().trim().min(1).max(64).optional(),
    q: z.string().trim().min(2, "Skriv mindst 2 tegn").max(100).optional(),
    locationSlug: z.string().max(40).optional(),
  })
  .refine((v) => Boolean(v.code) !== Boolean(v.q), "Angiv enten code eller q");

export const setCountSchema = z.object({
  productId: z.string().uuid(),
  counted: z.number().int().min(0).max(100_000),
  locationSlug: z.string().max(40).optional(),
  note: z.string().trim().max(500).nullish(),
});

export const attachBarcodeSchema = z.object({
  productId: z.string().uuid(),
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9._/-]{4,64}$/, "Koden kan ikke læses"),
});

export const DRAFT_KINDS = ["cover", "glas", "oplader", "kabel", "skaerm", "batteri", "andet"] as const;
export type DraftKind = (typeof DRAFT_KINDS)[number];

export const createDraftSchema = z.object({
  kind: z.enum(DRAFT_KINDS),
  title: z.string().trim().min(3, "Skriv et navn på varen").max(160),
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9._/-]{4,64}$/, "Koden kan ikke læses")
    .nullish(),
  counted: z.number().int().min(0).max(100_000),
  locationSlug: z.string().max(40).optional(),
});

const supplierCode = z.string().trim().regex(/^\d{8,14}$/, "Koden kan ikke læses");

export const supplierCountSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("preview"), code: supplierCode }),
  z.object({
    action: z.literal("create"),
    code: supplierCode,
    /** Salgspris i øre. */
    price: z.number().int().min(100, "Vælg en salgspris").max(10_000_000),
    counted: z.number().int().min(0).max(100_000),
    locationSlug: z.string().max(40).optional(),
  }),
]);
