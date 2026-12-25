import Link from "next/link";
import { COUNT_STORE_SLUGS, STOCK_LABELS } from "@/lib/stock/rules";

/** Ejeren uden valgt butik. */
export function StoreChooser({ basePath = "/admin/varer/optaelling" }: { basePath?: string }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4 text-charcoal">
      <h1 className="text-[22px] font-semibold leading-tight">Hvilken butik tæller du i?</h1>
      <div className="grid gap-3">
        {COUNT_STORE_SLUGS.map((slug) => (
          <Link
            key={slug}
            href={`${basePath}?butik=${slug}`}
            className="m-press flex h-16 items-center justify-center rounded-xl border border-sand bg-white text-[17px] font-semibold hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-light"
          >
            {STOCK_LABELS[slug]}
          </Link>
        ))}
      </div>
    </div>
  );
}
