import Link from "next/link";
import { staffScopeForPage } from "@/lib/auth/store-scope-page";
import { isOwner, staffStoreSlug } from "@/lib/auth/store-scope";
import { STOCK_LABELS, canSeeCost, isCountStore } from "@/lib/stock/rules";
import { canMoveParts } from "@/lib/stock/move-parts";
import { CountScreen } from "@/components/admin/varer/count/count-screen";
import { StoreChooser } from "@/components/admin/varer/count/store-chooser";
import { VarerTabs } from "@/components/admin/varer/varer-tabs";

export const dynamic = "force-dynamic";

type Search = Promise<{ butik?: string }>;

/**
 * Optælling pr. butik, bygget til telefonen. Ejeren vælger butik (?butik= eller
 * topbjælkens valg); alle andre tæller altid i egen butik. API'et håndhæver det samme.
 */
export default async function OptaellingPage({ searchParams }: { searchParams: Search }) {
  const auth = await staffScopeForPage();
  if (!auth) return <p className="text-[15px] text-[#5E6A63]">Log ind som personale for at tælle op.</p>;
  const { staff, scope } = auth;
  const owner = isOwner(staff);
  const { butik } = await searchParams;
  const wanted = owner ? (butik ?? scope) : staffStoreSlug(staff);
  const store = isCountStore(wanted) ? wanted : null;

  return (
    <div className="flex min-h-full flex-col gap-4 text-[#15211B]">
      {/* På telefonen fylder fanerne for meget; her er der kun en vej tilbage. */}
      <div className="hidden sm:block">
        <VarerTabs active="optaelling" canManageRepairs={canSeeCost(staff)} canMoveStock={canMoveParts(staff)} />
      </div>
      <Link href="/admin/varer" className="flex min-h-11 items-center self-start text-[14px] text-[#5E6A63] sm:hidden">
        Tilbage til Varer
      </Link>
      {store ? (
        <CountScreen key={store} location={{ slug: store, label: STOCK_LABELS[store] }} canSwitch={owner} />
      ) : owner ? (
        <StoreChooser />
      ) : (
        <p className="text-[15px] text-[#5E6A63]">Din bruger er ikke tilknyttet en butik med lager.</p>
      )}
    </div>
  );
}
