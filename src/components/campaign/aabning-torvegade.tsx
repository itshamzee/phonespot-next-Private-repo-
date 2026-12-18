import Image from "next/image";
import Link from "next/link";
import { AABNING_TORVEGADE as A, TORVEGADE_SALES_OFFERS, TORVEGADE_VISIT_HREF, isTorvegadeOpen } from "@/lib/campaign/aabning-torvegade";
import styles from "./aabning-torvegade.module.css";

// Åbningen af Torvegade 1C. Bjælken ligger øverst på alle sider, sektionen på forsiden
// og tilbudskortene på butikssiden. Samme grønne system som annoncerne og skiltene.

/** Smal grøn bjælke øverst på alle offentlige sider. `sales`: kun købstilbuddene (salgs- og besøgssider). */
export function TorvegadeOpeningBar({ open, sales = false }: { open: boolean; sales?: boolean }) {
  const [first, ...rest] = sales ? TORVEGADE_SALES_OFFERS : A.offers;
  return (
    <div role="region" aria-label="Ny butik på Torvegade" className={styles.bar}>
      <Link href={sales ? TORVEGADE_VISIT_HREF : A.href} className={styles.barLink}>
        <span className={styles.barText}>
          <strong>{open ? "Nu åbent på Torvegade 1C, Vejle" : `Åbner ${A.opensLabel} på Torvegade 1C`}</strong>
          <span className={styles.barDivider} aria-hidden="true" />
          <span>{first.short}</span>
          <span className={styles.barMore}>{rest.map((o) => ` · ${o.short}`).join("")}</span>
        </span>
        <span className={styles.barCta}>Se tilbud</span>
      </Link>
    </div>
  );
}

function OfferCards({ compact = false }: { compact?: boolean }) {
  return (
    <ul className={`${styles.cards} ${compact ? styles.cardsCompact : ""}`}>
      {A.offers.map((o) => (
        <li key={o.key} className={`${styles.card} ${styles[`card_${o.key}`]}`}>
          <span className={styles.figure}>{o.figure}</span>
          <span className={styles.cardTitle}>{o.title}</span>
          <span className={styles.cardText}>{o.text}</span>
          <Link href={o.href} className={styles.cardCta}>{o.cta} <span aria-hidden="true">→</span></Link>
        </li>
      ))}
    </ul>
  );
}

/** Stor sektion på forsiden: foto af butikken og de tre tilbud. */
export function TorvegadeOpeningFeature({ now }: { now?: number }) {
  const open = isTorvegadeOpen(now);
  return (
    <section className={styles.feature} aria-labelledby="aabning-torvegade">
      <div className={styles.featureTop}>
        <div className={styles.photo}>
          <Image src={A.photo} alt="PhoneSpot på Torvegade 1C i Vejle" fill sizes="(max-width: 900px) 100vw, 50vw" className={styles.photoImg} priority />
        </div>
        <div className={styles.copy}>
          <span className={styles.kk}>{open ? "Nu åbent" : `Åbner ${A.opensLabel}`} · Torvegade 1C, Vejle</span>
          <h2 id="aabning-torvegade" className={styles.h}>{open ? "Vi har åbnet på gågaden." : "Ny butik på gågaden."}</h2>
          <p className={styles.lead}>
            Reparation, brugte iPhones med 36 måneders garanti, opkøb og tilbehør midt i Vejle.
            Åbningstilbuddene gælder til og med {A.untilLabel}.
          </p>
          <p className={styles.hours}>Man-tor 10-17.30 · Fre 10-18 · Lør 10-15</p>
          <div className={styles.actions}>
            <Link href={A.href} className={styles.primary}>Se butikken</Link>
            <a href="https://maps.google.com/?q=Torvegade+1C,+7100+Vejle" target="_blank" rel="noopener noreferrer" className={styles.secondary}>Find vej</a>
          </div>
        </div>
      </div>
      <OfferCards />
    </section>
  );
}

/** Forsiden: ét smalt headline-banner med de tre tilbud. */
export function TorvegadeOpeningBanner({ now }: { now?: number }) {
  const open = isTorvegadeOpen(now);
  return (
    <Link href={A.href} className={styles.banner} aria-label="Ny butik på Torvegade 1C i Vejle: se åbningstilbud">
      <span className={styles.bannerHead}>
        <span className={styles.kk}>{open ? "Nu åbent" : `Åbner ${A.opensLabel}`} · Torvegade 1C, Vejle</span>
        <span className={styles.bannerH}>{open ? "Vi har åbnet på gågaden." : "Ny butik på gågaden."}</span>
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

/** Butikssiden: overskrift og de tre tilbud. */
export function TorvegadeOpeningOffers() {
  return (
    <section className={styles.storeOffers} aria-labelledby="aabningstilbud">
      <h2 id="aabningstilbud" className={styles.storeH}>Åbningstilbud.</h2>
      <OfferCards compact />
    </section>
  );
}
