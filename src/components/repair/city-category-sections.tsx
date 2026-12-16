import Link from "next/link";

type Entry = {
  heading: string;
  text?: string;
  links: { href: string; label: string }[];
};

const TEXT = {
  vejle: {
    android:
      "Samsung Galaxy, Google Pixel og OnePlus repareres på værkstedet i Vejle. Skærmskift og batteriskift er ofte klar på 30 minutter, når delen er på lager, og du får livstidsgaranti på arbejde og dele (6 måneder på batteriskift).",
    tablet:
      "iPad, Samsung Galaxy Tab og andre tablets: knust glas, svagt batteri eller en tablet, der ikke vil lade. Du får en fast pris, før vi går i gang, og livstidsgaranti på arbejde og dele (6 måneder på batteriskift).",
    macbook:
      "Computerreparation i Vejle handler hos os mest om MacBook Air og MacBook Pro: batteri, skærm, tastatur og ladestik, og rensning af maskiner, der bliver varme eller larmer. Har du en anden bærbar, så kom forbi, så vurderer vi den ved disken. Prisen aftaler vi, før vi begynder.",
    console:
      "Larmer eller bliver din PS5 varm, renser vi den og fornyer kølingen for 899 kr. på 1-2 hverdage. Sort skærm skyldes oftest en knækket HDMI-port, som vi skifter med mikrolodning og renser konsollen i samme omgang. Vi reparerer også PS4, Xbox og Nintendo Switch.",
  },
  slagelse: {
    android:
      "Samsung Galaxy, Google Pixel og OnePlus repareres i VestsjællandsCentret. Skærmskift og batteriskift er ofte klar på 30 minutter, når delen er på lager, og du får livstidsgaranti på arbejde og dele (6 måneder på batteriskift).",
    tablet:
      "Knust glas eller et batteri, der ikke holder? Vi reparerer iPad og andre tablets i butikken i VestsjællandsCentret. Du får en fast pris, før vi går i gang, og livstidsgaranti på arbejde og dele (6 måneder på batteriskift).",
    macbook:
      "Vi skifter batteri, skærm, tastatur og ladestik på MacBook Air og MacBook Pro og renser computere, der bliver varme eller larmer. Har du en anden bærbar, så kom forbi, så vurderer vi den ved disken. Prisen aftaler vi, før vi begynder.",
    console:
      "Reparation af porte: HDMI-port på PS5, PS4 og Xbox skiftes med mikrolodning, og på PS5 renser vi konsollen indvendigt i samme omgang. Larmer konsollen bare, koster en rens med ny køling 899 kr.",
  },
  esbjerg: {
    android:
      "Samsung Galaxy, Google Pixel og OnePlus repareres i butikken i Esbjerg Storcenter. Skærmskift og batteriskift er ofte klar på 30 minutter, når delen er på lager, og du får livstidsgaranti på arbejde og dele (6 måneder på batteriskift).",
    tablet:
      "Er glasset knust, eller vil tabletten ikke lade? Vi reparerer iPad, Samsung Galaxy Tab og andre tablets. Et nyt ladestik på iPad koster 899 kr. på alle modeller, og du får livstidsgaranti på arbejde og dele (6 måneder på batteriskift).",
    macbook:
      "MacBook Air og MacBook Pro får nyt batteri, ny skærm, nyt tastatur eller nyt ladestik til en pris, vi aftaler først. Bærbare fra andre mærker vurderer vi ved disken, og vi renser computere, der bliver varme eller larmer.",
    console:
      "PS5 uden billede har oftest en knækket HDMI-port. Den skifter vi og renser konsollen i samme omgang. Er konsollen bare varm og larmende, koster en rens med ny køling 899 kr. Vi reparerer også PS4, Xbox og Nintendo Switch.",
  },
} as const;

const CITY = { vejle: "Vejle", slagelse: "Slagelse", esbjerg: "Esbjerg" } as const;

export function CityCategorySections({ store }: { store: keyof typeof TEXT }) {
  const city = CITY[store];
  const t = TEXT[store];
  const entries: Entry[] = [
    {
      heading: `Samsung og Android i ${city}`,
      text: t.android,
      links: [
        { href: "/reparation/samsung", label: "Samsung-reparation" },
        { href: "/reparation/android", label: "Alle Android-mærker" },
      ],
    },
    {
      heading: `iPad og tablets i ${city}`,
      text: t.tablet,
      links: [
        { href: `/reparation-${store}/ipad`, label: `iPad-reparation i ${city}` },
        { href: "/reparation/tablet", label: "Alle tablets" },
      ],
    },
    {
      heading: `Computer og MacBook i ${city}`,
      text: t.macbook,
      links: [
        { href: `/reparation-${store}/computer`, label: `Computer- og pc-reparation i ${city}` },
        { href: "/blog/hvad-koster-macbook-reparation", label: "Hvad koster MacBook-reparation?" },
      ],
    },
    {
      heading: `PS5 og konsoller i ${city}`,
      text: t.console,
      links: [
        { href: `/reparation-${store}/playstation`, label: `PS5-reparation i ${city}` },
        { href: "/reparation/playstation/playstation-5", label: "PS5-priser" },
        { href: "/blog/gta-6-klar-ps5-rens-koelepasta", label: "PS5 rens før GTA 6" },
        { href: "/blog/ps5-sort-skaerm-hdmi-reparation", label: "Sort skærm på PS5?" },
      ],
    },
  ];

  return (
    <section className="bg-white py-14" aria-labelledby="efter-enhed">
      <div className="mx-auto max-w-3xl px-4">
        <h2
          id="efter-enhed"
          className="font-display text-2xl font-bold tracking-tight text-[#111111]"
        >
          Reparation i {city} efter enhed
        </h2>
        <div className="mt-6 divide-y divide-[#E5E5EA] border-y border-[#E5E5EA]">
          {entries.map((entry) => (
            <div key={entry.heading} className="py-5">
              <h3 className="font-display text-lg font-bold text-[#111111]">{entry.heading}</h3>
              {entry.text && (
                <p className="mt-2 text-base leading-relaxed text-[#6E6E73]">{entry.text}</p>
              )}
              <p className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm font-semibold text-[#1A3D2E]">
                {entry.links.map((l) => (
                  <Link key={l.href} href={l.href} className="underline underline-offset-4">
                    {l.label}
                  </Link>
                ))}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
