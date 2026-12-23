"use client";

import type { LatestTransferNotice } from "@/lib/transfers/notices";
import { AdminPopup, useNewArrival } from "./admin-popup";

/** "Esbjerg beder om 2× Skærm iPhone 13", "Vejle Kontor har sendt ..." eller et afslag. */
export function TransferToast({ latest }: { latest: LatestTransferNotice | null | undefined }) {
  const { shown, open, close } = useNewArrival(latest, "phonespot_admin_last_seen_transfer");
  return (
    <AdminPopup open={open} onClose={close} content={shown ? { title: shown.title, href: "/admin/varer/overforsler" } : null} />
  );
}
