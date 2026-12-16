import Link from "next/link";

/** Vises i stedet for "åbent nu" og booking, indtil butikken er åbnet. */
export function NotOpenYet({ when, storeHref, className = "" }: { when: string; storeHref: string; className?: string }) {
  return (
    <div className={className}>
      <p className="inline-block rounded-lg bg-white/10 px-4 py-2.5 text-sm font-semibold text-white">
        Butikken åbner {when}. Indtil da kan du sende enheden ind med en gratis fragtlabel.{" "}
        <Link href={storeHref} className="underline underline-offset-4">Se butikken</Link>
      </p>
    </div>
  );
}
