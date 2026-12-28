import { z } from "zod";
import { DISCOUNT_REASONS, PAYMENT_TYPES, REFUND_TYPES } from "./constants";
import { normalizeIdentifier } from "@/lib/opkoeb/rules";

/** Loose UUID shape (Postgres uuid_generate_v4 / gen_random_uuid), not RFC-strict. */
const uuid = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Ugyldigt id");

const oere = z.number().int().safe();

/**
 * Correlation key for an integrated card terminal (sent by the Kasse only when a
 * terminal integration is configured, so the cashier can cancel a pending
 * payment). Ignored in the manual flow.
 */
const terminalReference = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9-]{8,64}$/, "Ugyldig terminalreference")
  .optional()
  .nullable();

/**
 * IMEI or serial number typed/scanned at the till for a unit that has none on file.
 * Normalised like the buyback (spaces removed, upper case); an IMEI must pass Luhn.
 * Empty means "not given" (the database decides whether it is required).
 */
const deviceIdentifier = z
  .string()
  .max(40)
  .transform((v, ctx) => {
    if (!v.trim()) return undefined;
    const n = normalizeIdentifier(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: "Ugyldigt IMEI eller serienummer" });
      return z.NEVER;
    }
    return n.value;
  })
  .optional();

export const saleItemSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("device"),
    deviceId: uuid,
    repairTicketItemId: uuid.optional(),
    imei: deviceIdentifier,
    // Price set at the till (up or down). Left out when the unit is sold at its own price.
    unitPriceOere: oere.min(1).optional(),
  }),
  z.object({
    type: z.literal("sku_product"),
    skuProductId: uuid,
    quantity: z.number().int().min(1).max(1000),
    // A product sold from a repair case: consumes the case reservation and marks the case item sold.
    repairTicketItemId: uuid.optional(),
    // Lagersalg 3 for 2 taken off this line. Recomputed and checked on the server (bundle_mismatch).
    bundleDiscountOere: oere.min(0).optional(),
    // Unit price set at the till (up or down). Such a line never takes part in 3 for 2.
    unitPriceOere: oere.min(1).optional(),
  }),
  z.object({
    type: z.literal("free_text"),
    description: z.string().trim().min(1).max(200),
    unitPriceOere: oere.min(1),
    quantity: z.number().int().min(1).max(1000).default(1),
  }),
  // Prepayment on a repair case. Must name the case.
  z.object({
    type: z.literal("deposit"),
    repairTicketId: uuid,
    description: z.string().trim().max(200).optional(),
    unitPriceOere: oere.min(1),
  }),
  // Final payment of a repair case (the case total). Marks the case paid.
  z.object({
    type: z.literal("repair_service"),
    repairTicketId: uuid,
    description: z.string().trim().max(200).optional(),
    unitPriceOere: oere.min(1),
  }),
  // A deposit used against the final payment (becomes a negative line).
  z.object({
    type: z.literal("deposit_applied"),
    depositItemId: uuid,
    amountOere: oere.min(1),
  }),
]);
export type SaleItem = z.infer<typeof saleItemSchema>;

export const paymentLineSchema = z
  .object({
    type: z.enum(PAYMENT_TYPES),
    amountOere: oere.min(1),
    reference: z.string().trim().max(100).optional().nullable(),
  })
  // A trade-in offset names the slutseddel it settles.
  .refine((p) => p.type !== "opkoeb" || !!p.reference, {
    message: "Angiv slutseddelnummeret",
    path: ["reference"],
  });

export const refundLineSchema = z.object({
  type: z.enum(REFUND_TYPES),
  amountOere: oere.min(1),
  reference: z.string().trim().max(100).optional().nullable(),
});

export const saleBodySchema = z
  .object({
    items: z.array(saleItemSchema).min(1, "Tilføj mindst ét produkt"),
    payments: z.array(paymentLineSchema).max(10),
    // Accepted but ignored: the server derives the location from the register.
    locationId: uuid.optional(),
    registerId: uuid,
    customerId: uuid.optional().nullable(),
    discountAmount: oere.min(0).optional(),
    discountReason: z.enum(DISCOUNT_REASONS).optional().nullable(),
    notes: z.string().trim().max(500).optional().nullable(),
    terminalReference,
  })
  .refine((b) => !b.discountAmount || b.discountReason, {
    message: "Vælg en årsag til rabatten",
    path: ["discountReason"],
  });
export type SaleBody = z.infer<typeof saleBodySchema>;

export const returnBodySchema = z.object({
  originalOrderId: uuid,
  // Accepted but ignored: the server derives the location from the register.
  locationId: uuid.optional(),
  registerId: uuid,
  lines: z
    .array(
      z.object({
        orderItemId: uuid,
        quantity: z.number().int().min(0).max(1000),
        restock: z.boolean().default(false),
      }),
    )
    .min(1),
  refunds: z.array(refundLineSchema).min(1).max(10),
  reason: z.string().trim().min(1, "Vælg en returårsag").max(200),
  notes: z.string().trim().max(500).optional().nullable(),
  terminalReference,
});

export const terminalCancelSchema = z.object({
  reference: z.string().trim().regex(/^[A-Za-z0-9-]{8,64}$/, "Ugyldig terminalreference"),
  locationId: uuid,
});
export type ReturnBody = z.infer<typeof returnBodySchema>;

export const expenseSchema = z.object({
  description: z.string().trim().min(1).max(200),
  amountOere: oere.min(1),
});

export const sessionActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("open"), registerId: uuid, openingFloat: oere.min(0) }),
  z.object({
    action: z.literal("close"),
    sessionId: uuid,
    countedCash: oere.min(0),
    cashToBank: oere.min(0).default(0),
    expenses: z.array(expenseSchema).max(50).default([]),
    notes: z.string().trim().max(500).optional().nullable(),
    /** Total from the card terminal's day report (required; 0 allowed). */
    countedCard: oere.min(0),
    /** Required by the database when the card total differs from the kasse. */
    cardNote: z.string().trim().max(300).optional().nullable(),
  }),
  z.object({
    action: z.literal("adjust"),
    sessionId: uuid,
    amountOere: oere.refine((n) => n !== 0, "Justeringen skal være forskellig fra 0"),
    reason: z.string().trim().min(1).max(300),
  }),
]);

export const stockAdjustSchema = z.object({
  productId: uuid,
  locationId: uuid,
  delta: oere.refine((n) => n !== 0, "Ændringen skal være forskellig fra 0"),
  reason: z.enum(["adjust", "receive"]),
  note: z.string().trim().max(300).optional().nullable(),
});

export const uuidSchema = uuid;
