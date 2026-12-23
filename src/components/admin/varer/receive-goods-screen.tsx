"use client";

import { useState } from "react";
import type { ScopeSlug } from "@/lib/auth/store-scope";
import { Button } from "@/components/admin/ui/button";
import { GoodsReceiptDialog } from "./goods-receipt-dialog";

export function ReceiveGoodsScreen({ defaultLocation, lockLocation }: { defaultLocation: ScopeSlug; lockLocation: boolean }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="flex flex-col items-start gap-4 text-[#15211B]">
      <h1 className="text-[32px] font-bold leading-tight tracking-[-0.02em]">Modtag varer</h1>
      <p className="max-w-[60ch] text-[14px] text-[#5E6A63]">
        Læg tilbehør og reservedele på lager mod en faktura. Varer fra en anden butik modtages under Overførsler.
      </p>
      <Button variant="primary" className="min-h-11" onClick={() => setOpen(true)}>
        Ny varemodtagelse
      </Button>
      {open && <GoodsReceiptDialog onClose={() => setOpen(false)} defaultLocation={defaultLocation} lockLocation={lockLocation} />}
    </div>
  );
}
