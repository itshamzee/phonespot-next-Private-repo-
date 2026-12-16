import Link from "next/link";
import {
  STORES,
  isStoreOpened,
  openingDateLabel,
  openingHoursRows,
} from "@/lib/store-config";

/**
 * Vejles anden butik på siderne om Vejle. Byen har ét sæt ydelsessider, som
 * viser begge adresser, så butikkerne ikke konkurrerer om de samme søgninger.
 */
export function SecondVejleStore({ what }: { what: string }) {
  const store = STORES["vejle-gaagade"];
  const opened = isStoreOpened(store);
  return (
    <section className="border-y border-[#E5E5EA] bg-white py-12" aria-labelledby="torvegade">
      <div className="mx-auto grid max-w-4xl gap-8 px-4 md:grid-cols-2">
        <div>
          {!opened && store.opensOn && (
            <p className="text-sm font-semibold text-[#1A3D2E]">Åbner {openingDateLabel(store.opensOn)}</p>
          )}
          <h2 id="torvegade" className="mt-1 font-display text-2xl font-bold tracking-tight text-[#111111]">
            Også midt i Vejle på {store.street}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#6E6E73]">
            {opened ? what : "Vores anden butik i Vejle kommer til at ligge i gågaden. Her kan du også købe, sælge og få repareret elektronik."} {opened ? "Priser og garanti er de samme i begge butikker." : "Priser og garanti bliver de samme i begge butikker."}
          </p>
          <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-[#1A3D2E]">
            <Link href={`/butik/${store.slug}`} className="underline underline-offset-4">Se butikken på {store.street}</Link>
            <a href={store.googleMapsUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Find vej</a>
          </p>
        </div>
        <div>
          <p className="text-sm font-bold text-[#111111]">{store.name}</p>
          <address className="mt-1 text-sm not-italic text-[#6E6E73]">{store.street}, {store.zip} {store.city}</address>
          <dl className="mt-4 space-y-1 text-sm">
            {openingHoursRows(store.hours).map((row) => (
              <div key={row.label} className="flex justify-between gap-3">
                <dt className="text-[#6E6E73]">{row.label}</dt>
                <dd className="font-medium text-[#111111]">{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
