# Torvegade 1C og Esbjerg-adresse (etape 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Torvegade 1C har egen butiksside, kan bookes og kontaktes fra 18/12-2026, og Vejle-siderne viser begge butikker.

**Architecture:** Butikken tilføjes i STORES/StoreId som `vejle-gaagade`. Fælles hjælpere for åbningstider, navn og åbningsdato erstatter gentaget markup. Webshop-afhentning holdes på en eksplicit liste.

**Tech Stack:** Next.js App Router, TypeScript, Vitest, Supabase.

**Spec:** docs/superpowers/specs/2026-12-16-nye-butikker-lokal-seo-design.md

## Global Constraints

- Torvegade 1C, 7100 Vejle. Man-tor 10:00 – 17:30, fre 10:00 – 18:00, lør 10:00 – 15:00, søn Lukket. Åbner 2026-12-18.
- Telefon +45 61 10 00 48. Mail vejle@phonespot.dk (ingen ny postkasse findes).
- Esbjerg Storcenter, Gl. Vardevej 230, 6715 Esbjerg N. "uge 52". Kan ikke bookes.
- Tilbud: "15 % på reparation. Gælder i butikken." fra åbning til og med 2027-01-01. Kun butikssiderne.
- URL, title og H1 på Vejle-ydelsessiderne er uændret.
- Ingen påstand om parkering ved Torvegade.

## Review Focus

- Booking før 18/12 eller via `?store=vejle-gaagade`: butikken må ikke kunne vælges før åbning.
- "Vejle" og "Vejle Gågade" må aldrig forveksles i labels, ordrer eller mailruting.
- Søndag/fredag i "åben nu" og JSON-LD.
- Ordre til `pickup_vejle` og `pickup_slagelse` opfører sig som før; ukendt butik falder ikke stille til Slagelse.
- Tilbuddet forsvinder 2. januar 2027 dansk tid uden ny deploy.

### Task 1: Butiksdata og hjælpere
Files: `src/lib/stores.ts`, `src/lib/store-config.ts`, test `src/lib/__tests__/new-stores.test.ts`.
Produces: `StoreId` med `vejle-gaagade`; `StoreLocationConfig.label`, `.opensOn?`, `.googleProfileUrl?`; `hours.friday?`; `openingHoursRows(hours): {label,value}[]`; `isStoreOpened(store, now?)`; `openedStoreIds(now?)`; `WEBSHOP_PICKUP_STORES`; `openingOfferActive(slug, now?)`.
- [ ] Tests: normalisering, rækker, JSON-LD uden søndag, åbningsdato, tilbudsperiode, mailruting
- [ ] Implementér, kør, commit

### Task 2: Booking, kontakt, ordrer, admin
Files: booking-wizard, repair-cart, open-now-status, pickup-line, shipping-selector, kontakt, StoreBadge, StoreFilter, mail-agent/config.
- [ ] Butikker vises med `label`; kun åbnede kan vælges; webshop-afhentning er uændret
- [ ] Tests, commit

### Task 3: Database
File: `supabase/migrations/20261216120000_store_id_nye_butikker.sql`.
- [ ] CHECK på contact_inquiries og repair_tickets samt sync-triggeren accepterer `vejle-gaagade` og `esbjerg`
- [ ] Røgtest i tilbagerullet transaktion, kør i prod, verificér

### Task 4: Butikssider og Vejle-sider
Files: butik/[slug], butik, upcoming-store-page, reparation-vejle, local-service-page, local-buy-page, saelg vejle, beskyttelsesglas, header, footer, forside, sitemap, llms, brand-hub, Esbjerg-blog.
- [ ] /butik/vejle-gaagade med svar først, tilbud, tider, ydelser, FAQ, kort
- [ ] `VejleStores`-afsnit med begge adresser på Vejle-siderne
- [ ] Tests, commit

### Task 5: Kontrol og live
- [ ] Typetjek, hele testpakken mod main, visuel kontrol mobil/desktop
- [ ] Uafhængig gennemgang af grenen, merge, live-tjek
