import Image from "next/image";
import Link from "next/link";
import { AABNING_TORVEGADE, isOpeningOpen, salesOffers, type OpeningCampaign } from "@/lib/campaign/aabning-torvegade";
import { STORES } from "@/lib/store-config";
import styles from "./aabning-torvegade.module.css";

// Åbningen af Torvegade 1C. Bjælken ligger øverst på alle sider, sektionen på forsiden
// og tilbudskortene på butikssiden. Samme grønne system som annoncerne og skiltene.

/**
 * Smal grøn bjælke øverst på alle offentlige sider. `sales`: kun købstilbuddene (salgs- og besøgssider).
 * Med flere åbninger på én gang (`campaigns`) nævner den begge butikker og de fælles tilbud.
 */
export function TorvegadeOpeningBar({ open, sales = false, campaign = AABNING_TORVEGADE, campaigns }: { open: boolean; sales?: boolean; campaign?: OpeningCampaign; campaigns?: readonly OpeningCampaign[] }) {
  const several = campaigns && campaigns.length > 1 ? campaigns : null;
  const A = several ? several[0] : campaign;
  const offers = several
    ? (sales ? ["Op til 60 % på brugt elektronik i forhold til nypris"] : ["15 % på reparation", "Op til 60 % på brugt elektronik i forhold til nypris"])
    : (sales ? salesOffers(A) : A.offers).map((o) => o.short);
  const [first, ...rest] = offers;
  const head = several
    ? `Nu åbent: ${several.map((c) => STORES[c.storeSlug]?.label ?? c.placeShort).join(" og ")}`
    : open ? `Nu åbent ${A.place}` : `Åbner ${A.opensLabel} ${A.place}`;
  return (
    <div role="region" aria-label={several ? "Nye butikker" : `Ny butik ${A.place}`} className={styles.bar}>
      <Link href={several ? "/butik" : sales ? A.visitHref : A.href} className={styles.barLink}>
        <span className={styles.barText}>
          <strong>{head}</strong>
          <span className={styles.barDivider} aria-hidden="true" />
          <span>{first}</span>
          <span className={styles.barMore}>{rest.map((o) => ` · ${o}`).join("")}</span>
        </span>
        <span className={styles.barCta}>{several ? "Se butikkerne" : "Se tilbud"}</span>
      </Link>
    </div>
  );
}

function OfferCards({ A, compact = false }: { A: OpeningCampaign; compact?: boolean }) {
  return (
    <ul className={`${styles.cards} ${compact ? styles.cardsCompact : ""}`}>
      {A.offers.map((o) => (
        <li key={o.key} className={`${styles.card} ${styles[`card_${o.key}`]}`}>
          <span className={styles.figure}>{o.figure}</span>
          <span className={styles.cardTitle}>{o.title}</span>
          <span className={styles.cardText}>{o.text}</span>
          {o.href.startsWith("http") ? (
            <a href={o.href} target="_blank" rel="noopener noreferrer" className={styles.cardCta}>{o.cta} <span aria-hidden="true">→</span></a>
          ) : (
            <Link href={o.href} className={styles.cardCta}>{o.cta} <span aria-hidden="true">→</span></Link>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Stor sektion på forsiden: foto af butikken og tilbuddene. */
export function TorvegadeOpeningFeature({ now, campaign: A = AABNING_TORVEGADE }: { now?: number; campaign?: OpeningCampaign }) {
  const open = isOpeningOpen(A, now);
  return (
    <section className={styles.feature} aria-labelledby="aabning-torvegade">
      <div className={styles.featureTop}>
        <div className={styles.photo}>
          <Image src={A.photo} alt={A.photoAlt} fill sizes="(max-width: 900px) 100vw, 50vw" className={styles.photoImg} priority />
        </div>
        <div className={styles.copy}>
          <span className={styles.kk}>{open ? "Nu åbent" : `Åbner ${A.opensLabel}`} · {A.placeShort}</span>
          <h2 id="aabning-torvegade" className={styles.h}>{open ? A.headlineOpen : A.headlineSoon}</h2>
          <p className={styles.lead}>
            {A.lead} Åbningstilbuddene gælder til og med {A.untilLabel}.
          </p>
          <p className={styles.hours}>{A.hoursLine}</p>
          <div className={styles.actions}>
            <Link href={A.href} className={styles.primary}>Se butikken</Link>
            <a href={A.mapsUrl} target="_blank" rel="noopener noreferrer" className={styles.secondary}>Find vej</a>
          </div>
        </div>
      </div>
      <OfferCards A={A} />
    </section>
  );
}

/** Forsiden: ét smalt headline-banner med tilbuddene. */
export function TorvegadeOpeningBanner({ now, campaign: A = AABNING_TORVEGADE }: { now?: number; campaign?: OpeningCampaign }) {
  const open = isOpeningOpen(A, now);
  return (
    <Link href={A.href} className={styles.banner} aria-label={`Ny butik ${A.place}: se åbningstilbud`}>
      <span className={styles.bannerHead}>
        <span className={styles.kk}>{open ? "Nu åbent" : `Åbner ${A.opensLabel}`} · {A.placeShort}</span>
        <span className={styles.bannerH}>{open ? A.headlineOpen : A.headlineSoon}</span>
      </span>
      <span className={styles.chips}>
        {A.offers.map((o) => (
          <span key={o.key} className={`${styles.chip} ${styles[`chip_${o.key}`]}`}><b>{o.figure}</b> {o.title.replace(/\.$/, "")}</span>
        ))}
      </span>
      <span className={styles.bannerCta}>Se tilbud <span aria-hidden="true">→</span></span>
    </Link>
  );
}

/** Udsnit af butiksfotoet i miniaturen, så skiltet er med. */
const HALF_PHOTO: Record<string, { src: string; position: string; zoom?: boolean }> = {
  "vejle-gaagade": { src: "/images/store/vejle-gaagade/facade.webp", position: "50% 66%", zoom: true },
  esbjerg: { src: "/images/store/esbjerg/facade.webp", position: "50% 38%" },
};

/** Forsiden, mens to nye butikker har åbningstilbud: to lave, rolige rækker med miniature, butiksnavn og tilbud. */
export function DualOpeningBanner({ campaigns }: { campaigns: readonly OpeningCampaign[] }) {
  return (
    <div className={styles.dual}>
      {campaigns.map((A) => {
        const photo = HALF_PHOTO[A.storeSlug] ?? { src: A.photo, position: "50% 50%", zoom: false };
        const name = STORES[A.storeSlug]?.name ?? A.placeShort;
        return (
          <Link key={A.storeSlug} href={A.href} className={styles.half} aria-label={`Nu åbent: ${name}. Se åbningstilbud`}>
            <span className={`${styles.halfThumb} ${photo.zoom ? styles.halfZoom : ""}`} aria-hidden="true">
              <Image src={photo.src} alt="" fill sizes="96px" style={{ objectFit: "cover", objectPosition: photo.position }} />
            </span>
            <span className={styles.halfCopy}>
              <span className={styles.halfKk}>Nu åbent · tilbud til og med {A.untilLabel}</span>
              <span className={styles.halfH}>{name}</span>
              <span className={styles.halfLine}>{A.offers.map((o) => o.short).join(" · ")}</span>
            </span>
            <span className={styles.halfArrow} aria-hidden="true">→</span>
          </Link>
        );
      })}
    </div>
  );
}

/** Butikssiden: overskrift og tilbuddene. */
export function TorvegadeOpeningOffers({ campaign: A = AABNING_TORVEGADE }: { campaign?: OpeningCampaign }) {
  return (
    <section className={styles.storeOffers} aria-labelledby="aabningstilbud">
      <h2 id="aabningstilbud" className={styles.storeH}>Åbningstilbud.</h2>
      <OfferCards A={A} compact />
    </section>
  );
}
