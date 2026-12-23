"use client";

import { AdminPopup, useNewArrival } from "./admin-popup";
import { dayLabel } from "@/lib/admin/overview/web-bookings";
import { formatTimeWindow } from "@/lib/admin/overview/format";
import { normalizeStoreId, storeLabel } from "@/lib/stores";

export type LatestWebBooking = {
  id: string;
  device: string | null;
  store: string | null;
  date: string | null;
  time: string | null;
  createdAt: string;
};

const STORAGE_KEY = "phonespot_admin_last_seen_booking";

/** "Pixel 9 Pro XL · Vejle, tirsdag 27. okt. 16.00–18.00" */
export function bookingSummary(b: LatestWebBooking): string {
  const when = [b.date ? dayLabel(b.date.slice(0, 10)).toLowerCase() : null, formatTimeWindow(b.time)].filter(Boolean).join(" ");
  const where = [storeLabel(normalizeStoreId(b.store)), when].filter(Boolean).join(", ");
  return [b.device, where].filter(Boolean).join(" · ");
}

/** Besked, når en ny reparationsanmodning lander, mens admin er åben. */
export function NewBookingToast({ latest }: { latest: LatestWebBooking | null | undefined }) {
  const { shown, open, close } = useNewArrival(latest, STORAGE_KEY);
  return (
    <AdminPopup
      open={open}
      onClose={close}
      content={
        shown
          ? { title: "Ny reparationsanmodning", body: bookingSummary(shown), href: `/admin/reparationer/${shown.id}` }
          : null
      }
    />
  );
}
