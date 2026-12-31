import type { StaffIdentity } from "@/lib/auth/require-staff";
import { buildAccessoryRows, uniqueSlugs } from "@/lib/admin/products/create";
import { danishCopy, emcSearchUrl, parseEmcProduct, parseEmcSearch, suggestedPriceOere, type DanishCopy } from "@/lib/admin/products/emc";
import {
  NT_SUPPLIER,
  canLookUpAtNt,
  ntCostOere,
  ntDanishCopy,
  ntProductUrl,
  ntSearchUrl,
  ntSellingPriceOere,
  parseNtProduct,
  pickNtMatch,
} from "@/lib/admin/products/ntmobiel";
import { safeFetchPublic } from "@/lib/admin/products/safe-fetch";
import type { SupplierProduct } from "@/lib/admin/products/supplier-paste";
import { planTemplateLinks } from "@/lib/admin/products/update";
import { IMAGE_CACHE_SECONDS, optimizeProductImage } from "@/lib/images/optimize";
import { createAdminClient } from "@/lib/supabase/admin";
import { TransferError } from "@/lib/transfers/errors";
import { codeVariants, findByCode, setCount, type SetCountResult } from "./count";
import { canSeeCost, type CountStoreSlug } from "./rules";

/**
 * Ukendt stregkode under optælling: slå varen op hos leverandørerne (NT Mobiel og
 * Euro Mobile Company), så personalet kun skal vælge salgspris og antal. Varen
 * oprettes på webshoppen med leverandørens billeder, dansk tekst og modeller.
 */

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128 Safari/537.36";
const TIMEOUT = 12000;

export type SupplierKey = typeof NT_SUPPLIER | "emc";
const SUPPLIER_LABEL: Record<SupplierKey, string> = { [NT_SUPPLIER]: "NT Mobiel", emc: "Euro Mobile Company" };

type Hit = {
  supplier: SupplierKey;
  product: SupplierProduct & { ean: string | null; sourceUrl: string };
  copy: DanishCopy;
  /** øre */
  suggestedPrice: number | null;
  /** øre; kun NT Mobiel viser indkøbsprisen uden login. */
  costPrice: number | null;
};

/** Det klienten får at se, før varen oprettes. */
export type SupplierPreview = {
  found: true;
  supplier: string;
  title: string;
  image: string | null;
  /** øre */
  suggestedPrice: number | null;
  /** øre; null uden ret til kostpriser. */
  costPrice: number | null;
  /** Modeller leverandøren nævner, som vi ikke kender. */
  unknownModels: string[];
};
export type SupplierLookup = SupplierPreview | { found: false };

async function get(url: string, accept: string, extra: Record<string, string> = {}): Promise<Response | null> {
  try {
    const res = await safeFetchPublic(url, { headers: { "user-agent": UA, accept, "accept-language": "en", ...extra }, timeoutMs: TIMEOUT });
    return res.ok ? res : null;
  } catch {
    return null;
  }
}

async function findAtNt(code: string): Promise<Hit | null> {
  const search = await get(ntSearchUrl(code), "application/json");
  const summary = pickNtMatch(await search?.json().catch(() => null), code);
  if (!summary) return null;
  // Varens egen side har alle billederne; søgesvaret har kun det første.
  const detailUrl = ntProductUrl(typeof summary.url === "string" ? summary.url : "");
  const detail = detailUrl ? ((await (await get(detailUrl, "application/json"))?.json().catch(() => null)) as { product?: unknown } | null) : null;
  const full = parseNtProduct(detail?.product, summary.image);
  const product = full && pickNtMatch({ collection: { products: [detail?.product] } }, code) ? full : parseNtProduct({ ...summary, images: [] }, summary.image);
  if (!product) return null;
  return { supplier: NT_SUPPLIER, product, copy: ntDanishCopy(product), suggestedPrice: ntSellingPriceOere(product), costPrice: ntCostOere(product.priceEur) };
}

async function findAtEmc(code: string): Promise<Hit | null> {
  const search = await get(emcSearchUrl(code), "application/json", { "x-requested-with": "XMLHttpRequest" });
  const urls = parseEmcSearch((await search?.text().catch(() => "")) ?? "");
  // En stregkode giver ét træf. Flere træf betyder, at søgningen ramte på tekst.
  if (urls.length !== 1) return null;
  const page = await get(urls[0], "text/html,application/xhtml+xml");
  const html = (await page?.text().catch(() => "")) ?? "";
  if (!html) return null;
  const keywords = (html.match(/<meta[^>]*name="keywords"[^>]*content="([^"]*)"/i)?.[1] ?? "").split(",").map((s) => s.trim());
  const variants = codeVariants(code);
  if (!keywords.some((k) => variants.includes(k))) return null;
  const product = parseEmcProduct(html, urls[0]);
  if (!product.title) return null;
  return { supplier: "emc", product: { ...product, ean: code }, copy: danishCopy(product), suggestedPrice: suggestedPriceOere(product.advisedPriceEur), costPrice: null };
}

async function findAtSuppliers(rawCode: string): Promise<Hit | null> {
  const code = rawCode.trim();
  if (!canLookUpAtNt(code)) return null;
  return (await findAtNt(code)) ?? (await findAtEmc(code));
}

export async function previewSupplierForCount(staff: Pick<StaffIdentity, "role">, code: string): Promise<SupplierLookup> {
  const hit = await findAtSuppliers(code);
  if (!hit) return { found: false };
  return {
    found: true,
    supplier: SUPPLIER_LABEL[hit.supplier],
    title: hit.copy.title,
    image: hit.product.imageUrls[0] ?? null,
    suggestedPrice: hit.suggestedPrice,
    costPrice: canSeeCost(staff) ? hit.costPrice : null,
    unknownModels: hit.product.unknownModels,
  };
}

export type CreateFromSupplierResult = SetCountResult & { productId: string; title: string };

type Admin = ReturnType<typeof createAdminClient>;

async function copyImages(db: Admin, sources: string[]): Promise<string[]> {
  const stored = await Promise.all(
    sources.slice(0, 4).map(async (source) => {
      try {
        const res = await get(source, "image/*");
        const type = (res?.headers.get("content-type") ?? "").split(";")[0].trim();
        // Kun rigtige fotos, og kun når de kan gemmes om til WebP: leverandørens rå fil lægges aldrig i vores lager.
        if (!res || !["image/jpeg", "image/png", "image/webp"].includes(type)) return null;
        const image = await optimizeProductImage(Buffer.from(await res.arrayBuffer()), type);
        if (image.contentType !== "image/webp") return null;
        const name = `accessories/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${image.ext}`;
        const { error } = await db.storage.from("product-images").upload(name, image.data, { contentType: image.contentType, cacheControl: IMAGE_CACHE_SECONDS, upsert: false });
        return error ? null : db.storage.from("product-images").getPublicUrl(name).data.publicUrl;
      } catch {
        // ét manglende billede stopper ikke oprettelsen
        return null;
      }
    }),
  );
  return stored.filter((u): u is string => u !== null);
}

/**
 * Opret varen fra leverandørens oplysninger og tæl den op i samme hug. Varen
 * udgives på webshoppen med den valgte pris og det talte antal som lager.
 */
export async function createFromSupplierForCount(
  staff: Pick<StaffIdentity, "id">,
  input: { code: string; price: number; counted: number; locationSlug: CountStoreSlug },
  db: Admin = createAdminClient(),
): Promise<CreateFromSupplierResult> {
  const code = input.code.trim();
  const taken = (await findByCode(db, "id, title", code))[0];
  if (taken) throw new TransferError("code_in_use", `Koden bruges allerede af: ${taken.title ?? "en anden vare"}`, 409);

  const hit = await findAtSuppliers(code);
  if (!hit) throw new TransferError("supplier_not_found", "Varen kunne ikke hentes fra leverandøren. Prøv igen, eller opret den i hånden.", 502);
  const { product, copy } = hit;

  const [row] = buildAccessoryRows({
    title: copy.title,
    subcategory: product.guess.subcategory,
    brand: product.brand,
    models: product.modelSlugs,
    mode: "universal",
    sellingPrice: input.price,
    costPrice: hit.costPrice,
    images: [],
    description: copy.description,
    shortDescription: copy.shortDescription,
    highlights: copy.highlights,
    attributes: product.guess.attributes,
    alwaysInStock: false,
    status: "published",
  });

  const [images, slugs] = await Promise.all([
    copyImages(db, product.imageUrls),
    db.from("sku_products").select("slug").like("slug", `${row.slug}%`),
  ]);
  const [slug] = uniqueSlugs([row.slug], new Set((slugs.data ?? []).map((r) => r.slug as string).filter(Boolean)));

  const { data, error } = await db
    .from("sku_products")
    .insert({
      ...row,
      slug,
      images,
      ean: code,
      product_number: product.articleNumber,
      ...(hit.supplier === "emc" ? { barcode: product.articleNumber } : {}),
      ...(hit.costPrice ? { cost_source: hit.supplier, cost_ref: product.articleNumber, cost_updated_at: new Date().toISOString() } : {}),
      attributes: { ...row.attributes, ...copy.attributes },
      specifications: {
        ...(row.specifications as Record<string, unknown>),
        source_url: product.sourceUrl,
        supplier: hit.supplier,
        created_from: "optaelling",
        supplier_title: product.title,
        ...(product.unknownModels.length ? { supplier_models: product.unknownModels } : {}),
        ...(product.modelCodes.length ? { model_codes: product.modelCodes } : {}),
      },
    })
    .select("id, title")
    .single();
  if (error || !data) {
    console.error("[stock-count] supplier create failed", error);
    throw new TransferError("internal", "Varen kunne ikke oprettes", 500);
  }
  const productId = data.id as string;

  try {
    const change = await setCount(staff, { productId, locationSlug: input.locationSlug, counted: input.counted });
    // Modelkobling som på redigér-siden, så "Passer til" og krydssalg virker med det samme.
    if (product.modelSlugs.length) {
      const { data: templates } = await db.from("product_templates").select("id, display_name");
      const plan = planTemplateLinks([], product.modelSlugs, (templates ?? []) as { id: string; display_name: string | null }[]);
      if (plan.add.length) await db.from("sku_product_templates").insert(plan.add.map((template_id) => ({ sku_product_id: productId, template_id })));
    }
    return { ...change, productId, title: data.title as string };
  } catch (err) {
    // Uden optælling ville varen stå udsolgt på webshoppen: fjern den, så et nyt forsøg ikke giver dubletter.
    await db.from("sku_products").delete().eq("id", productId);
    throw err;
  }
}
