import Image from "next/image";
import Link from "next/link";
import pc from "@/components/repair/pc.module.css";

/** Billeder til computersiderne. De tre fra indersiden er frie fotos (CC0). */
export const PC_PHOTOS = {
  opened: {
    src: "/images/repair/computer/baerbar-aabnet.webp",
    alt: "En åbnet bærbar med bundkort, køling og to RAM-moduler",
  },
  keyboard: {
    src: "/images/repair/computer/tastatur.webp",
    alt: "Tastaturet på en bærbar computer set tæt på",
  },
  fan: {
    src: "/images/repair/computer/blaeser-stoev.webp",
    alt: "Blæseren i en bærbar, fyldt med støv",
  },
  ram: {
    src: "/images/repair/computer/ram-moduler.webp",
    alt: "RAM-moduler til bærbare lagt på række",
  },
  desktop: {
    src: "/images/repair/computer/stationaer-bundkort.webp",
    alt: "Bundkortet i en stationær pc med RAM-pladser og køler",
  },
  store: {
    src: "/images/store/vejle-gaagade/baerbare.webp",
    alt: "Bærbare computere på bordet i PhoneSpots butik i Vejle",
  },
} as const;

type Photo = { src: string; alt: string };

export function PcHero({
  title,
  lead,
  photo,
  primary,
  secondary,
}: {
  title: string;
  lead: string;
  photo: Photo;
  primary: { href: string; label: string };
  secondary?: { href: string; label: string };
}) {
  return (
    <header className={pc.hero}>
      <div className={pc.heroCopy}>
        <h1>{title}</h1>
        <p>{lead}</p>
        <div className={pc.heroActions}>
          <Link href={primary.href}>{primary.label}</Link>
          {secondary && <a href={secondary.href}>{secondary.label}</a>}
        </div>
      </div>
      <div className={pc.heroPhoto}>
        <Image src={photo.src} alt={photo.alt} fill priority sizes="(max-width: 900px) 100vw, 600px" />
      </div>
    </header>
  );
}

export function PcFacts({ towns }: { towns: string }) {
  return (
    <ul className={pc.facts}>
      <li>
        <strong>Fast pris, før vi går i gang</strong>
        Du siger selv ja eller nej til reparationen.
      </li>
      <li>
        <strong>Kom forbi uden tid</strong>
        Eller book online og vælg butik og dag.
      </li>
      <li>
        <strong>Eget værksted</strong>
        Butikker i {towns}.
      </li>
    </ul>
  );
}

export function PcJump({ items }: { items: { href: string; label: string }[] }) {
  return (
    <nav aria-label="På denne side" className={pc.jump}>
      {items.map((item) => (
        <a key={item.href} href={item.href}>
          {item.label}
        </a>
      ))}
    </nav>
  );
}

export function PcPart({
  id,
  title,
  intro,
  children,
}: {
  id: string;
  title: string;
  intro?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={pc.part} aria-labelledby={`${id}-titel`}>
      <div className={pc.partHead}>
        <h2 id={`${id}-titel`}>{title}</h2>
        {intro && <p>{intro}</p>}
      </div>
      {children}
    </section>
  );
}

export type PcTile = { href: string; name: string; text?: string; logo?: string; icon?: React.ReactNode };

export function PcTiles({ tiles, wide = false }: { tiles: PcTile[]; wide?: boolean }) {
  return (
    <ul className={wide ? `${pc.tiles} ${pc.tilesWide}` : pc.tiles}>
      {tiles.map((tile) => (
        <li key={tile.href}>
          <Link href={tile.href}>
            {tile.logo ? (
              <Image src={tile.logo} alt="" width={38} height={38} />
            ) : tile.icon ? (
              <span className={pc.tileIcon}>{tile.icon}</span>
            ) : null}
            <span className={pc.tileText}>
              <strong>{tile.name}</strong>
              {tile.text && <small>{tile.text}</small>}
            </span>
            <span aria-hidden="true">→</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function PcPhotos({ photos }: { photos: (Photo & { title: string; text: string })[] }) {
  return (
    <div className={pc.photos}>
      {photos.map((photo, index) => (
        <figure key={photo.src}>
          <div>
            <Image
              src={photo.src}
              alt={photo.alt}
              fill
              sizes={index === 0 ? "(max-width: 600px) 100vw, 560px" : "(max-width: 600px) 50vw, 330px"}
            />
          </div>
          <figcaption>
            <strong>{photo.title}.</strong> {photo.text}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

export type PcRepair = {
  slug: string;
  name: string;
  description?: string | null;
  note?: string | null;
  bookHref?: string;
};

/** "Skærmskift" -> "skærmskift", men "SSD og RAM" bliver stående. */
const lowerFirst = (name: string) =>
  /^\p{Lu}\p{Lu}/u.test(name) ? name : name.charAt(0).toLocaleLowerCase("da-DK") + name.slice(1);

export function PcRepairs({ repairs }: { repairs: PcRepair[] }) {
  return (
    <ul className={pc.repairs}>
      {repairs.map((repair) => (
        <li key={repair.slug}>
          <h3>{repair.name}</h3>
          {repair.description && <p>{repair.description}</p>}
          {repair.note && <p className={pc.note}>{repair.note}</p>}
          {repair.bookHref && (
            <Link href={repair.bookHref}>
              Book {lowerFirst(repair.name)}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

export function PcSteps({ steps }: { steps: { title: string; text: string }[] }) {
  return (
    <ol className={pc.steps}>
      {steps.map((step) => (
        <li key={step.title}>
          <h3>{step.title}</h3>
          <p>{step.text}</p>
        </li>
      ))}
    </ol>
  );
}

export function PcSplit({
  photo,
  title,
  children,
}: {
  photo: Photo;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className={pc.part}>
      <div className={pc.split}>
        <div className={pc.splitPhoto}>
          <Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 900px) 100vw, 600px" />
        </div>
        <div>
          <h2>{title}</h2>
          {children}
        </div>
      </div>
    </section>
  );
}

export const LAPTOP_ICON = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.4} width={38} height={38} aria-hidden="true">
    <path d="M4 5h16a1 1 0 011 1v10H3V6a1 1 0 011-1z" />
    <path d="M2 17h20l-1 3H3l-1-3z" />
  </svg>
);

export const DESKTOP_ICON = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.4} width={38} height={38} aria-hidden="true">
    <rect x="3" y="4" width="18" height="12" rx="1.5" />
    <path d="M9 20h6M12 16v4" />
  </svg>
);
