"use client";

import { useEffect, useState } from "react";
import { StorefrontIcon } from "@/components/ui/storefront-icon";
import styles from "./storefront.module.css";
import slider from "./store-photo-slider.module.css";

export interface StoreSlide {
  slug: string;
  /** Teksten i mærkaten: "Vejle Gågade", "Esbjerg Storcenter". */
  place: string;
  src: string;
  alt: string;
  /** Udsnit, når billedet beskæres: CSS object-position. */
  position?: string;
}

const INTERVAL_MS = 5000;

/**
 * Butiksfotoet på forsiden: skifter mellem butikkerne med en rolig overgang.
 * Står stille, når musen eller tastaturet er på billedet, og når brugeren har
 * bedt om mindre bevægelse. Så skifter man selv med knapperne.
 */
export function StorePhotoSlider({ slides }: { slides: StoreSlide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || slides.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex(current => (current + 1) % slides.length), INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused, slides.length]);

  const active = slides[index];

  return (
    <div
      className={styles["store-photo"]}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {slides.map((slide, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={slide.src}
          className={`${slider.slide} ${i === index ? slider.active : ""}`}
          src={slide.src}
          alt={slide.alt}
          style={slide.position ? { objectPosition: slide.position } : undefined}
          aria-hidden={i !== index}
          loading="lazy"
          decoding="async"
        />
      ))}
      <span><StorefrontIcon kind="pin" />PhoneSpot · {active.place}</span>
      {slides.length > 1 && (
        <div className={slider.dots} role="group" aria-label="Vælg butik">
          {slides.map((slide, i) => (
            <button
              key={slide.src}
              type="button"
              className={i === index ? slider.current : undefined}
              aria-label={`Vis billede ${i + 1} af ${slides.length}: ${slide.place}`}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
