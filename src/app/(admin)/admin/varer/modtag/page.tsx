import { staffScopeForPage } from "@/lib/auth/store-scope-page";
import { isOwner } from "@/lib/auth/store-scope";
import { canReceiveGoods, myStoreSlug } from "@/lib/stock/rules";
import { ReceiveGoodsScreen } from "@/components/admin/varer/receive-goods-screen";

export const dynamic = "force-dynamic";

/** Menupunktet "Modtag varer": samme dialog som knappen på Varer. */
export default async function ModtagVarerPage() {
  const auth = await staffScopeForPage();
  if (!auth) return <p className="text-[15px] text-[#5E6A63]">Log ind som personale for at modtage varer.</p>;
  const { staff, scope } = auth;
  if (!canReceiveGoods(staff)) {
    return <p className="text-[15px] text-[#5E6A63]">Kun ejere og managere kan modtage varer.</p>;
  }
  return <ReceiveGoodsScreen defaultLocation={myStoreSlug(staff, scope) ?? "vejle-kontor"} lockLocation={!isOwner(staff)} />;
}
