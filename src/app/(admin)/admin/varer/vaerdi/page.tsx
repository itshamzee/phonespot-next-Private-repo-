import { staffScopeForPage } from "@/lib/auth/store-scope-page";
import { isOwner, staffStoreSlug } from "@/lib/auth/store-scope";
import { canMoveParts } from "@/lib/stock/move-parts";
import { canSeeCost } from "@/lib/stock/rules";
import { loadValuation } from "@/lib/stock/valuation";
import type { ValuationSummary } from "@/lib/stock/valuation-core";
import { Notice, PageHeader } from "@/components/admin/ui";
import { ValueScreen } from "@/components/admin/varer/value/value-screen";
import { VarerTabs } from "@/components/admin/varer/varer-tabs";

export const dynamic = "force-dynamic";

/**
 * Lagerværdi pr. butik. Kun ejer og manager; en manager ser kun sin egen butik.
 * Adgangen håndhæves i loadValuation og i API-ruterne.
 */
export default async function VaerdiPage() {
  const auth = await staffScopeForPage();
  if (!auth) return <p className="text-[15px] text-gray">Log ind som personale for at se lagerværdien.</p>;
  const { staff, scope } = auth;
  if (!canSeeCost(staff) || (!isOwner(staff) && !staffStoreSlug(staff))) {
    return <p className="text-[15px] text-gray">Lagerværdien kan kun ses af ejeren og butikkens manager.</p>;
  }

  let summary: ValuationSummary | null = null;
  try {
    summary = await loadValuation(staff);
  } catch (err) {
    console.error("[stock] valuation page", err);
  }

  // Topbjælkens butiksvalg er startfilteret for ejeren.
  const initialStore = isOwner(staff) && summary?.locations.some((l) => l.slug === scope) ? scope : "alle";

  return (
    <div className="flex flex-col gap-5 text-charcoal">
      <VarerTabs active="vaerdi" canManageRepairs canMoveStock={canMoveParts(staff)} />
      <PageHeader title="Lagerværdi" description="Tilbehør og reservedele på lager pr. butik, og hvor langt optællingen er." />
      {summary ? (
        <ValueScreen initial={summary} initialStore={initialStore} />
      ) : (
        <Notice tone="danger">Lagerværdien kunne ikke hentes. Genindlæs siden.</Notice>
      )}
    </div>
  );
}
