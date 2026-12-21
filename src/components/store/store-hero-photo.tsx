import Image from "next/image";
import styles from "./store-hero-photo.module.css";

/** Foto og udsnit pr. butik. Butikker uden eget foto får ingen. */
const HERO_PHOTOS: Record<string, { src: string; position: string }> = {
  "vejle-gaagade": { src: "/images/store/vejle-gaagade/facade.webp", position: "50% 38%" },
  esbjerg: { src: "/images/store/esbjerg/facade.webp", position: "50% 16%" },
  slagelse: { src: "/images/store/butik-indvendig.jpg", position: "50% 55%" },
};

/** Klassen, der gør <header> til ramme for fotoet. Tom, når butikken ikke har et foto. */
export function storeHeroClass(slug: string): string {
  return HERO_PHOTOS[slug] ? styles.hero : "";
}

/** Dekorativt butiksfoto i butikssidens top. Skjult på telefon; samme foto vises længere nede på siden. */
export function StoreHeroPhoto({ slug }: { slug: string }) {
  const photo = HERO_PHOTOS[slug];
  if (!photo) return null;
  return (
    <span className={styles.photo} aria-hidden="true">
      <Image src={photo.src} alt="" fill sizes="(max-width: 900px) 1px, 700px" style={{ objectPosition: photo.position }} priority />
    </span>
  );
}
