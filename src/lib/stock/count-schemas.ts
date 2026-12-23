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
