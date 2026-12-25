import Link from "next/link";
import { staffScopeForPage } from "@/lib/auth/store-scope-page";
import { isOwner, staffStoreSlug } from "@/lib/auth/store-scope";
import { STOCK_LABELS, isCountStore } from "@/lib/stock/rules";
import { PartsCount } from "@/components/admin/varer/count/parts-count";
import { StoreChooser } from "@/components/admin/varer/count/store-chooser";

export const dynamic = "force-dynamic";

type Search = Promise<{ butik?: string }>;

/** Reservedele talt op pr. model: vælg mærke og model, tast antal på alle modellens dele. */
export default async function ReservedeleOptaellingPage({ searchParams }: { searchParams: Search }) {
  const auth = await staffScopeForPage();
  if (!auth) return <p className="text-[15px] text-[#5E6A63]">Log ind som personale for at tælle op.</p>;
  const { staff, scope } = auth;
  const owner = isOwner(staff);
  const { butik } = await searchParams;
  const wanted = owner ? (butik ?? scope) : staffStoreSlug(staff);
  const store = isCountStore(wanted) ? wanted : null;
  const back = `/admin/varer/optaelling${owner && store ? `?butik=${store}` : ""}`;

  return (
    <div className="flex min-h-full flex-col gap-3 text-[#15211B]">
      <Link href={back} className="flex min-h-11 items-center self-start text-[14px] text-[#5E6A63]">
        Tilbage til optælling
      </Link>
      {store ? (
        <PartsCount key={store} location={{ slug: store, label: STOCK_LABELS[store] }} />
      ) : owner ? (
        <StoreChooser basePath="/admin/varer/optaelling/reservedele" />
      ) : (
        <p className="text-[15px] text-[#5E6A63]">Din bruger er ikke tilknyttet en butik med lager.</p>
      )}
    </div>
  );
}
