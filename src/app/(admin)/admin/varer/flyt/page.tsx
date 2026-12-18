import { staffScopeForPage } from "@/lib/auth/store-scope-page";
import { SCOPE_LABELS, normalizeScopeSlug, type ScopeSlug } from "@/lib/auth/store-scope";
import { loadLocationIndex } from "@/lib/auth/store-scope-server";
import { canSeeCost } from "@/lib/stock/rules";
import { canMoveParts, loadMovableParts, partStores } from "@/lib/stock/move-parts";
import { MovePartsForm } from "@/components/admin/varer/move-parts-form";
import { VarerTabs } from "@/components/admin/varer/varer-tabs";

export const dynamic = "force-dynamic";

type Search = Promise<{ fra?: string; til?: string; kategori?: string }>;

/** Flyt reservedele fra én butiks lager til en andens (fx skærmlageret til Vejle Gågade). Kun ejeren. */
export default async function FlytLagerPage({ searchParams }: { searchParams: Search }) {
  const auth = await staffScopeForPage();
  if (!auth) return <p className="text-[15px] text-[#5E6A63]">Log ind som personale for at flytte lager.</p>;
  const { staff } = auth;
  const tabs = <VarerTabs active="flyt" canManageRepairs={canSeeCost(staff)} canMoveStock={canMoveParts(staff)} />;
  if (!canMoveParts(staff)) {
    return (
      <div className="flex flex-col gap-5 text-[#15211B]">
        {tabs}
        <p className="text-[15px] text-[#5E6A63]">Kun ejeren kan flytte lager mellem butikker.</p>
      </div>
    );
  }

  const sp = await searchParams;
  const stores = partStores(await loadLocationIndex());
  const pick = (raw: string | undefined, fallback: ScopeSlug): ScopeSlug => {
    const s = normalizeScopeSlug(raw);
    return s && stores.includes(s) ? s : fallback;
  };
  const from = pick(sp.fra, "vejle");
  let to = pick(sp.til, "vejle-gaagade");
  if (to === from) to = stores.find((s) => s !== from) ?? to;

  const { parts, categories } = await loadMovableParts(from, to);
  const category = categories.find((c) => c.slug === sp.kategori) ?? categories.find((c) => c.slug === "skaerme") ?? categories[0] ?? null;

  return (
    <div className="flex flex-col gap-5 text-[#15211B]">
      {tabs}
      <MovePartsForm
        // Ny nøgle = ny formular, så gamle antal ikke hænger ved efter et skift eller en flytning.
        key={`${from}:${to}:${category?.slug ?? ""}:${parts.reduce((a, p) => a + p.available, 0)}`}
        stores={stores.map((s) => ({ slug: s, label: SCOPE_LABELS[s] }))}
        from={from}
        to={to}
        categories={categories}
        category={category?.slug ?? null}
        parts={category ? parts.filter((p) => p.categoryId === category.id) : []}
      />
    </div>
  );
}
