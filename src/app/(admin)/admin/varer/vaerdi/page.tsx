import { staffScopeForPage } from "@/lib/auth/store-scope-page";
import { isOwner, staffStoreSlug } from "@/lib/auth/store-scope";
import { canMoveParts } from "@/lib/stock/move-parts";
import { canSeeCost } from "@/lib/stock/rules";
import { loadValuationPage } from "@/lib/stock/valuation";
import { Notice, PageHeader } from "@/components/admin/ui";
import { ValueScreen } from "@/components/admin/varer/value/value-screen";
import { VarerTabs } from "@/components/admin/varer/varer-tabs";

export const dynamic = "force-dynamic";

/**
 * Lagerværdi pr. butik. Kun ejer og manager; en manager ser kun sin egen butik.
 * Adgangen håndhæves i loadValuation og i API-ruterne.
 */
export default async function VaerdiPage({ searchParams }: { searchParams: Promise<{ butik?: string }> }) {
  const auth = await staffScopeForPage();
  if (!auth) return <p className="text-[15px] text-gray">Log ind som personale for at se lagerværdien.</p>;
  const { staff, scope } = auth;
  if (!canSeeCost(staff) || (!isOwner(staff) && !staffStoreSlug(staff))) {
    return <p className="text-[15px] text-gray">Lagerværdien kan kun ses af ejeren og butikkens manager.</p>;
  }

  // Butikken i adressen vinder (så Tilbage husker valget); ellers topbjælkens butiksvalg.
  const { butik } = await searchParams;
  const wanted = butik ?? (isOwner(staff) && scope !== "alle" ? scope : null);

  let data: Awaited<ReturnType<typeof loadValuationPage>> | null = null;
  try {
    data = await loadValuationPage(staff, wanted);
  } catch (err) {
    console.error("[stock] valuation page", err);
  }

  return (
    <div className="flex flex-col gap-5 text-charcoal">
      <VarerTabs active="vaerdi" canManageRepairs canMoveStock={canMoveParts(staff)} />
      <PageHeader title="Lagerværdi" description="Hvad lageret er værd til indkøbspris, og hvad der mangler en pris." />
      {data ? (
        <ValueScreen initial={data.summary} initialStore={data.store} initialList={data.initialList} />
      ) : (
        <Notice tone="danger">Lagerværdien kunne ikke hentes. Genindlæs siden.</Notice>
      )}
    </div>
  );
}
