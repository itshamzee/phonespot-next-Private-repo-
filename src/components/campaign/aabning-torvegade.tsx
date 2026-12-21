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

/** Butikssiden: overskrift og tilbuddene. */
export function TorvegadeOpeningOffers({ campaign: A = AABNING_TORVEGADE }: { campaign?: OpeningCampaign }) {
  return (
    <section className={styles.storeOffers} aria-labelledby="aabningstilbud">
      <h2 id="aabningstilbud" className={styles.storeH}>Åbningstilbud.</h2>
      <OfferCards A={A} compact />
    </section>
  );
}
