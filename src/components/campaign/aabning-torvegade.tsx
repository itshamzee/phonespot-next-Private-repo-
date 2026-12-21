import Image from "next/image";
import Link from "next/link";
import { AABNING_TORVEGADE, isOpeningOpen, salesOffers, type OpeningCampaign } from "@/lib/campaign/aabning-torvegade";
import styles from "./aabning-torvegade.module.css";

// Åbningen af Torvegade 1C. Bjælken ligger øverst på alle sider, sektionen på forsiden
// og tilbudskortene på butikssiden. Samme grønne system som annoncerne og skiltene.

/** Smal grøn bjælke øverst på alle offentlige sider. `sales`: kun købstilbuddene (salgs- og besøgssider). */
export function TorvegadeOpeningBar({ open, sales = false, campaign: A = AABNING_TORVEGADE }: { open: boolean; sales?: boolean; campaign?: OpeningCampaign }) {
  const [first, ...rest] = sales ? salesOffers(A) : A.offers;
  return (
    <div role="region" aria-label={`Ny butik ${A.place}`} className={styles.bar}>
      <Link href={sales ? A.visitHref : A.href} className={styles.barLink}>
        <span className={styles.barText}>
          <strong>{open ? `Nu åbent ${A.place}` : `Åbner ${A.opensLabel} ${A.place}`}</strong>
          <span className={styles.barDivider} aria-hidden="true" />
          <span>{first.short}</span>
          <span className={styles.barMore}>{rest.map((o) => ` · ${o.short}`).join("")}</span>
        </span>
        <span className={styles.barCta}>Se tilbud</span>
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

/** Udsnit af butiksfotoet i det halve banner, så skiltet er med. */
const HALF_PHOTO: Record<string, { src: string; position: string; zoom?: boolean }> = {
  "vejle-gaagade": { src: "/images/store/vejle-gaagade/facade.webp", position: "50% 66%", zoom: true },
  esbjerg: { src: "/images/store/esbjerg/facade.webp", position: "50% 38%" },
};

/** Forsiden, mens to nye butikker har åbningstilbud: halv og halv, hver med butikkens foto, der fader ind i det grønne. */
export function DualOpeningBanner({ campaigns }: { campaigns: readonly OpeningCampaign[] }) {
  return (
    <div className={styles.dual}>
      {campaigns.map((A) => {
        const photo = HALF_PHOTO[A.storeSlug] ?? { src: A.photo, position: "50% 50%", zoom: false };
        return (
          <Link key={A.storeSlug} href={A.href} className={styles.half} aria-label={`Ny butik ${A.place}: se åbningstilbud`}>
            <span className={`${styles.halfPhoto} ${photo.zoom ? styles.halfZoom : ""}`} aria-hidden="true">
              <Image src={photo.src} alt="" fill sizes="(max-width: 900px) 70vw, 32vw" style={{ objectFit: "cover", objectPosition: photo.position }} priority />
            </span>
            <span className={styles.halfCopy}>
              <span className={styles.kk}>Nu åbent · {A.placeShort}</span>
              <span className={styles.halfH}>{A.headlineOpen}</span>
              <span className={styles.halfChips}>
                {A.offers.map((o) => (
                  <span key={o.key} className={`${styles.chip} ${styles[`chip_${o.key}`]}`}><b>{o.figure}</b> {o.title.replace(/\.$/, "")}</span>
                ))}
              </span>
              <span className={styles.halfLine}>{A.offers.filter((o) => o.key !== "gaver").map((o) => `${o.figure} ${o.title.replace(/\.$/, "")}`).join(" · ")}</span>
              <span className={styles.halfCta}>Se tilbud <span aria-hidden="true">→</span></span>
            </span>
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
