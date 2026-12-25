import Link from "next/link";
import { staffScopeForPage } from "@/lib/auth/store-scope-page";
import { isOwner } from "@/lib/auth/store-scope";
import { listTransfers } from "@/lib/transfers/service";
import { canSeeCost, myStoreSlug } from "@/lib/stock/rules";
import { TransferBoard } from "@/components/admin/varer/transfer-board";
import { VarerTabs } from "@/components/admin/varer/varer-tabs";

export const dynamic = "force-dynamic";

export default async function OverforslerPage() {
  const auth = await staffScopeForPage();
  if (!auth) {
    return <p className="text-[15px] text-[#5E6A63]">Log ind som personale for at se overførsler.</p>;
  }
  const { staff, scope } = auth;
  const transfers = await listTransfers(staff, scope);
  const open = transfers.filter((t) => t.status === "requested" || t.status === "sent").length;

  return (
    <div className="flex flex-col gap-5 text-[#15211B]">
      <VarerTabs active="overforsler" transferCount={open} canManageRepairs={canSeeCost(staff)} canMoveStock={isOwner(staff)} />
      {canSeeCost(staff) && (
        <Link
          href="/admin/varer/overforsler/mellemregning"
          className="self-start rounded-lg border border-[#C9D0C7] px-3.5 py-2 text-[14px] font-semibold text-[#1A3D2E] hover:bg-[#F7F8F6]"
        >
          Mellemregning pr. måned ›
        </Link>
      )}
      <TransferBoard transfers={transfers} mine={myStoreSlug(staff, scope)} />
    </div>
  );
}
