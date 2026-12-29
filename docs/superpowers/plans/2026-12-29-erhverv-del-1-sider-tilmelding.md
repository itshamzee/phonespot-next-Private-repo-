# Erhvervsaftale del 1: skift, sider, tilmelding og godkendelse — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** En virksomhed kan skifte til erhvervsvisning, læse vilkårene og byerne, tilmelde sig med CVR og bekræftet e-mail, og personalet kan godkende aftalen i admin.

**Architecture:** Vilkår og byer ligger som konstanter i `src/lib/business/`, og alle sider læser derfra. Erhvervsvisningen er en cookie, der kun læses i klienten, så de statiske reparationssider (`revalidate = 3600`) forbliver statiske og Google altid ser privatpriser. Tilmelding gemmes først som en ubekræftet række; kunde og aftale oprettes først, når e-mail-linket er åbnet.

**Tech Stack:** Next.js App Router, TypeScript, Supabase (Postgres), Resend, vitest.

**Spec:** `docs/superpowers/specs/2026-12-29-erhvervsaftale-design.md`

Trin 1 i designet er delt i tre planer, der hver kan gå live for sig:

1. **Denne plan:** Privat/Erhverv-skift, siderne, tilmelding, godkendelse i admin.
2. **Del 2 (skrives bagefter):** login-link og "Bestil afhentning", leveringsmåden afhentning, listen "Afhentninger i dag", automatisk rabat, it-timer og klippekort.
3. **Del 3 (venter på bogholder og kreditsvar):** månedsliste til faktura, kreditramme, slettebevis.

## Global Constraints

- Alt kundevendt er dansk, uden emojis, DM Sans i sentence-case. Ingen fire-ens-kort-grids.
- Aldrig "Apple Authorized", "Foxway", "dropship" eller "Panserglas" i kundevendt tekst. Trustpilot kun som tekstlink.
- Garanti-tekst: livstidsgaranti på reparationer, 6 måneder på batteriskift, 36 måneder på enheder. Ingen garantiløfte om computere.
- Brugte enheder vises aldrig uden moms. Teksten er præcis: "Sælges efter brugtmomsordningen, momsen kan ikke trækkes fra".
- Reparationssiderne må ikke blive dynamiske: ingen `cookies()` eller `headers()` i server-komponenter under `src/app/reparation`.
- Der kobles aldrig et login eller en aftale på en eksisterende kunde ud fra e-mail alene.
- Hver ny offentlig side har egen `alternates.canonical` og står i `src/app/sitemap.ts`.
- Erhvervskunder ligger under Kunder i admin. Intet nyt menupunkt i sidebaren.
- Admin-skærmen vises for ejeren (skærmbillede), før den pushes.
- Migrationer køres mod produktion af den, der bygger (Supabase Management API), efter at constraints er tjekket i prod.
- Ingen mail til en virksomhed, der ikke selv har tilmeldt sig.

## Review Focus

1. En tilmelding med en e-mail, der allerede tilhører en privatkunde: der oprettes en ny erhvervskunde, den eksisterende kunde røres ikke. (Task 4)
2. Samme virksomhed tilmelder sig to gange (samme CVR): anden bekræftelse giver ikke to aftaler; den viser "I har allerede en aftale" eller "afventer godkendelse". (Task 4)
3. Bekræftelseslinket åbnes to gange eller efter 48 timer: første gang opretter, anden gang viser samme kvittering, udløbet link beder om ny tilmelding. (Task 4)
4. En by skrevet med andre bogstaver ("fredericia ", "Naestved", "Korsor"): `areaForTown` finder området alligevel; ukendt by giver `null` og teksten om fragtlabel. (Task 1)
5. En reparation til 0 kr. (gratis diagnose) i erhvervsvisning: vises som i dag, ikke "0 kr. ekskl. moms". (Task 2)

---

### Task 1: Vilkår og byer ét sted

**Files:**
- Create: `src/lib/business/terms.ts`
- Create: `src/lib/business/areas.ts`
- Test: `src/lib/business/__tests__/areas.test.ts`

**Interfaces:**
- Produces:
  - `BUSINESS_TERMS` (as const): `repairDiscountPct: 15`, `repairDiscountPctVolume: 20`, `volumeRepairs: 10`, `volumeMonths: 12`, `deviceDiscounts: [{ minQty: 5, pct: 3 }, { minQty: 10, pct: 5 }]`, `paymentDays: 14`, `creditLimitDkk: 10000`, `sameDayCutoff: "10"`.
  - `IT_SUPPORT = { hourlyPriceDkk: null as number | null, punchCardHours: [5, 10] }` (timeprisen sættes, når ejeren har givet den).
  - `type BusinessAreaSlug = "vejle" | "esbjerg" | "slagelse"`
  - `BUSINESS_AREAS: { slug: BusinessAreaSlug; name: string; storeSlugs: string[]; towns: string[]; corridorTowns: string[] }[]` med byerne fra designets tabel; strækningen Esbjerg-Vejle (Holsted, Brørup, Vejen, Lunderskov) er `corridorTowns` på Vejle.
  - `areaForTown(town: string): BusinessAreaSlug | null`
  - `allTowns(area: BusinessAreaSlug): string[]` (towns + corridorTowns)

- [ ] **Step 1: Write the failing tests**

```ts
it("finder området for en by uanset store bogstaver, mellemrum og æøå-omskrivning", () => {
  expect(areaForTown("Kolding")).toBe("vejle");
  expect(areaForTown(" fredericia ")).toBe("vejle");
  expect(areaForTown("Naestved")).toBe("slagelse");
  expect(areaForTown("Korsor")).toBe("slagelse");
  expect(areaForTown("Vejen")).toBe("vejle");
  expect(areaForTown("Ribe")).toBe("esbjerg");
});
it("ukendt by giver null", () => {
  expect(areaForTown("Aarhus")).toBeNull();
  expect(areaForTown("")).toBeNull();
});
it("ingen by står i to områder", () => {
  const all = BUSINESS_AREAS.flatMap((a) => allTowns(a.slug));
  expect(new Set(all).size).toBe(all.length);
});
it("Vejle har 11 byer plus 4 på strækningen, Esbjerg 6, Slagelse 10", () => {
  expect(BUSINESS_AREAS.find((a) => a.slug === "vejle")!.towns).toHaveLength(11);
  expect(allTowns("vejle")).toHaveLength(15);
  expect(allTowns("esbjerg")).toHaveLength(6);
  expect(allTowns("slagelse")).toHaveLength(10);
});
```

- [ ] **Step 2:** Run `npx vitest run src/lib/business` — FAIL (module not found).
- [ ] **Step 3:** Implement. Sammenligning sker på en nøgle: lowercase, trim, æ→ae, ø→o, å→aa (og "aa"/"oe" i input foldes til samme nøgle).
- [ ] **Step 4:** Run again — PASS.
- [ ] **Step 5:** Commit `feat(erhverv): vilkår og byliste ét sted`.

### Task 2: Privat/Erhverv-skift og priser uden moms

**Files:**
- Create: `src/lib/business/audience.ts`
- Create: `src/components/layout/audience-switch.tsx` (client)
- Create: `src/components/repair/business-price.tsx` (client)
- Modify: `src/components/layout/header.tsx` (toplinjen og mobilmenuen)
- Modify: `src/components/home/storefront.module.css` (klasse `audienceSwitch`)
- Modify: `src/components/repair/repair-price-table.tsx:90-91`
- Modify: `src/app/reparation/[brand]/[model]/page.tsx` (ydelsesrækkerne, ikke "fra"-teksterne og ikke metadata)
- Test: `src/lib/business/__tests__/audience.test.ts`, `src/components/layout/__tests__/audience-switch.test.tsx`, `src/components/repair/__tests__/business-price.test.tsx`

**Interfaces:**
- Produces:
  - `AUDIENCE_COOKIE = "ps_audience"`; `type Audience = "privat" | "erhverv"`
  - `readAudience(cookieString: string): Audience` (alt andet end `erhverv` er `privat`)
  - `audienceCookie(a: Audience): string` (`ps_audience=erhverv; path=/; max-age=15552000; samesite=lax`; privat sletter cookien)
  - `exVat(priceDkk: number): number` = `Math.round(priceDkk / 1.25)`
  - `useAudience(): Audience` (hook; `privat` ved første render, læser cookien efter mount og lytter på en `ps-audience`-window-event)
  - `<AudienceSwitch />`: to links "Privat" og "Erhverv", den aktive har `aria-current="true"`. Erhverv sætter cookien og går til `/erhverv`; Privat sletter den og bliver på siden.
  - `<BusinessPrice priceDkk={number} />`: privat → `799 kr.`; erhverv → `639 kr. ekskl. moms`; `priceDkk <= 0` rendrer ingenting (den kaldende kode beholder sin nuværende tekst for 0 kr.).

- [ ] **Step 1: Write the failing tests**

```ts
expect(exVat(799)).toBe(639);
expect(exVat(1199)).toBe(959);
expect(readAudience("a=1; ps_audience=erhverv")).toBe("erhverv");
expect(readAudience("ps_audience=hacker")).toBe("privat");
expect(readAudience("")).toBe("privat");
```

```tsx
// business-price.test.tsx
document.cookie = "ps_audience=erhverv";
render(<BusinessPrice priceDkk={799} />);
expect(await screen.findByText("639 kr. ekskl. moms")).toBeInTheDocument();
// uden cookie:
expect(screen.getByText("799 kr.")).toBeInTheDocument();
// 0 kr.:
expect(container).toBeEmptyDOMElement();
```

```tsx
// audience-switch.test.tsx
render(<AudienceSwitch />);
await user.click(screen.getByRole("link", { name: "Erhverv" }));
expect(document.cookie).toContain("ps_audience=erhverv");
expect(screen.getByRole("link", { name: "Erhverv" })).toHaveAttribute("aria-current", "true");
```

- [ ] **Step 2:** Run the three test files — FAIL.
- [ ] **Step 3:** Implement `audience.ts`, `BusinessPrice`, `AudienceSwitch`. Server-HTML er altid privatvisningen (ingen hydration-fejl, Google ser privatpriser).
- [ ] **Step 4:** Sæt `<AudienceSwitch />` yderst til højre i `styles.topline` (efter Trustpilot-linket) og øverst i mobilmenuen. Under 760 px vises den kun i mobilmenuen.
- [ ] **Step 5:** Brug `<BusinessPrice>` i pristabellen og i modelsidens ydelsesrækker. Rækker med 0 kr. beholder nuværende tekst.
- [ ] **Step 6:** Run `npx vitest run src/lib/business src/components/layout src/components/repair` — PASS. Run `npx tsc --noEmit` — 0 fejl i de rørte filer.
- [ ] **Step 7:** Bekræft at `src/app/reparation/[brand]/[model]/page.tsx` stadig har `revalidate = 3600` og ingen `cookies()`-import.
- [ ] **Step 8:** Commit `feat(erhverv): Privat/Erhverv-skift og reparationspriser uden moms`.

### Task 3: Erhvervssiderne

**Files:**
- Modify: `src/app/erhverv/page.tsx` (skrives om)
- Create: `src/app/erhverv/[omraade]/page.tsx` (`generateStaticParams` over `BUSINESS_AREAS`, `dynamicParams = false`)
- Create: `src/app/erhverv/opkoeb/page.tsx`
- Create: `src/app/erhverv/it-support/page.tsx`
- Create: `src/components/business/terms-figures.tsx`, `src/components/business/town-table.tsx`, `src/components/business/business-faq.ts`
- Modify: `src/components/business/business-repair.module.css`
- Modify: `src/app/sitemap.ts:85`
- Modify: `next.config.ts:70-71` (tilføj `/b2b/login` og `/b2b/dashboard` → `/erhverv`, 301)
- Delete: `src/app/b2b/`, `src/app/api/b2b/`
- Test: `src/app/erhverv/__tests__/erhverv-pages.test.tsx`

**Interfaces:**
- Consumes: `BUSINESS_TERMS`, `IT_SUPPORT`, `BUSINESS_AREAS`, `allTowns` (Task 1).
- Produces: `<TownTable area?: BusinessAreaSlug />` (uden `area` vises alle fire rækker), `<TermsFigures />`, `businessFaq(area?: BusinessAreaSlug): { question: string; answer: string }[]`. Sektionen `id="tilmeld"` på `/erhverv` er pladsen, Task 4 fylder.

Indhold, der ligger fast:

- `/erhverv`: h1 "Erhvervsaftale på reparation og brugte enheder". Fire tal i `<TermsFigures>`: "Samme dag" (hentet og bragt, bestilt før kl. 10), "15 %" (på reparation fra første sag, 20 % efter 10 reparationer på 12 måneder), "14 dage" (én faktura om måneden), "Livstidsgaranti" (på reparationer, 6 måneder på batteriskift). Derefter bytabellen, "Sådan foregår det" (tilmeld, vi godkender, bestil afhentning), "Med i aftalen" (lånetelefon så længe butikken har en ledig, fast kontaktperson, opkøb med slettebevis, it-support), brugte enheder (3 % ved 5-9, 5 % ved 10 eller flere, og brugtmoms-sætningen fra Global Constraints), tilmelding, FAQ. Den gamle `RepairInquiryForm` bliver stående nederst under overskriften "Ring mig op".
- Tallene skrives aldrig i hånden i JSX; de læses fra `BUSINESS_TERMS`.
- "Samme dag" står altid sammen med betingelsen: "når reparationen tager under en time og delen er på lager. Vi bekræfter tidspunktet inden for en time."
- Uden for byerne: "Vi sender en gratis fragtlabel begge veje."
- Kontaktperson og direkte nummer: indtil ejeren har svaret, bruges `STORE.phone`, og der står ikke noget navn.
- `/erhverv/[omraade]`: title `Mobil- og computerreparation til erhverv i {de tre første byer} | PhoneSpot`, h1 med områdets navn, alle områdets byer i brødteksten og i tabellen, link til butikssiderne i `storeSlugs`, FAQ fra `businessFaq(area)`, `FAQPage`- og `Service`-JSON-LD med `areaServed` = byerne.
- `/erhverv/opkoeb`: salg af virksomhedens gamle enheder; slettebevis pr. enhed nævnes som "kommer med aftalen" uden at navngive en slettemetode (uafklaret).
- `/erhverv/it-support`: hvis `IT_SUPPORT.hourlyPriceDkk === null`, kalder siden `notFound()`, og den står ikke i sitemap og linkes ikke. Ellers: hvad vi hjælper med (opsætning af telefoner og computere, flytning af data, mail og Microsoft 365, printer og netværk, hjælp når noget ikke virker), fjernsupport og besøg i byerne, timepris, erhvervsrabat på timerne, klippekort på `punchCardHours`. Ingen lovet svartid.

- [ ] **Step 1: Write the failing tests**

```tsx
it("hovedsiden viser tallene fra BUSINESS_TERMS og alle byer", () => {
  render(<ErhvervPage />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Erhvervsaftale");
  expect(screen.getByText(/15 %/)).toBeInTheDocument();
  for (const t of ["Kolding", "Middelfart", "Varde", "Vejen", "Næstved"]) expect(screen.getAllByText(new RegExp(t)).length).toBeGreaterThan(0);
  expect(screen.getByText(/momsen kan ikke trækkes fra/)).toBeInTheDocument();
});
it("områdesiden for esbjerg nævner kun Esbjergs byer i tabellen", async () => {
  render(await AreaPage({ params: Promise.resolve({ omraade: "esbjerg" }) }));
  expect(screen.getAllByText(/Ribe/).length).toBeGreaterThan(0);
  expect(screen.queryByText(/Næstved/)).toBeNull();
});
it("generateStaticParams giver vejle, esbjerg, slagelse", async () => {
  expect((await generateStaticParams()).map((p) => p.omraade)).toEqual(["vejle", "esbjerg", "slagelse"]);
});
it("it-support-siden findes ikke uden timepris", async () => {
  await expect(async () => ItSupportPage()).rejects.toThrow(); // notFound()
});
it("ingen forbudte ord i erhvervsteksterne", () => {
  const html = renderToString(<ErhvervPage />);
  for (const w of ["Apple Authorized", "Foxway", "dropship", "Panserglas"]) expect(html).not.toContain(w);
});
```

- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement komponenterne og siderne. Udseendet følger `business-repair.module.css` og sitets system; bytabellen er en rigtig `<table>` med `<caption>`.
- [ ] **Step 4:** Sitemap: `/erhverv`, de tre områdesider og `/erhverv/opkoeb`; `/erhverv/it-support` kun når timeprisen er sat.
- [ ] **Step 5:** Slet `src/app/b2b` og `src/app/api/b2b`, tilføj de to redirects. Kør `grep -rn "/b2b" src` og ret de links, der er tilbage (admin-ruten `/admin/b2b` tages i Task 5).
- [ ] **Step 6:** Run `npx vitest run src/app/erhverv src/components/business` og `npx tsc --noEmit` — PASS / 0 nye fejl.
- [ ] **Step 7:** Commit `feat(erhverv): erhvervsaftalen på /erhverv med områdesider`.

### Task 4: Tilmelding med CVR og bekræftet e-mail

**Files:**
- Create: `supabase/migrations/20261230100000_business_agreements.sql`
- Create: `src/lib/business/signup.ts`
- Create: `src/app/api/erhverv/cvr/route.ts`, `src/app/api/erhverv/tilmeld/route.ts`
- Create: `src/app/erhverv/bekraeft/page.tsx` (`robots: noindex`, dynamisk)
- Create: `src/components/business/signup-form.tsx` (client)
- Create: `src/lib/email/business-confirm.ts`
- Modify: `src/app/erhverv/page.tsx` (formularen i `#tilmeld`)
- Test: `src/lib/business/__tests__/signup.test.ts`, `src/app/api/erhverv/__tests__/tilmeld.test.ts`, `src/components/business/__tests__/signup-form.test.tsx`

**Tabeller (RLS slået til, ingen policies; kun service-rollen læser og skriver):**

- `business_signups`: `id uuid pk`, `token_hash text unique not null` (sha256 af tokenet; tokenet gemmes ikke), `cvr text not null`, `company_name text not null`, `address text`, `zip text`, `city text`, `contact_name text not null`, `email text not null`, `phone text not null`, `invoice_email text`, `ean text check (ean is null or ean ~ '^[0-9]{13}$')`, `device_count text`, `ip_hash text not null`, `created_at timestamptz default now()`, `confirmed_at timestamptz`, `agreement_id uuid`.
- `business_agreements`: `id uuid pk`, `customer_id uuid not null references customers(id)`, `status text not null default 'afventer' check (status in ('afventer','godkendt','afvist','spaerret'))`, `repair_discount_pct int not null default 15`, `credit_limit_dkk int not null default 10000`, `payment_days int not null default 14`, `home_area text not null check (home_area in ('vejle','esbjerg','slagelse'))`, `our_contact text`, `decided_by uuid`, `decided_at timestamptz`, `decline_reason text`, `created_at timestamptz default now()`. Unik indeks på `customer_id`.

**Interfaces:**
- Consumes: `normalizeCvr`, `lookupCvr`, `CvrError` fra `src/lib/repairs/cvr.ts`; `areaForTown` (Task 1); `createAdminClient` fra `@/lib/supabase/admin`.
- Produces:
  - `validateSignup(input: unknown): { ok: true; data: SignupInput } | { ok: false; errors: Record<string, string> }` (danske fejltekster; CVR 8 cifre, e-mail, telefon mindst 8 cifre, EAN 13 cifre eller tom, navne 2-120 tegn)
  - `createSignup(db, data: SignupInput, ipHash: string): Promise<{ token: string }>`
  - `confirmSignup(db, token: string, now?: number): Promise<{ result: "oprettet" | "allerede_bekraeftet" | "findes_allerede" | "udloebet" | "ukendt"; status?: "afventer" | "godkendt" | "afvist" | "spaerret" }>`
  - `tooManyAttempts(db, ipHash: string, now?: number): Promise<boolean>` (mere end 5 tilmeldinger eller 20 CVR-opslag fra samme `ip_hash` på en time; CVR-opslag tælles i en lille tabel `business_cvr_lookups(ip_hash, created_at)` i samme migration)
  - `POST /api/erhverv/tilmeld` → 200 `{ ok: true }` uanset om e-mailen findes i forvejen; 400 med `errors`; 429.
  - `GET /api/erhverv/cvr?cvr=` → `CvrLookupResponse`; 400/404/429.

Regler i `confirmSignup`, i denne rækkefølge:

1. Ukendt token-hash → `ukendt`. Ældre end 48 timer og ikke bekræftet → `udloebet`.
2. Allerede bekræftet → `allerede_bekraeftet` med aftalens status. Intet oprettes.
3. Findes der en `customers`-række med `type = 'erhverv'` og samme `cvr`, som har en aftale → `findes_allerede` med status. Intet oprettes.
4. Findes der en erhvervskunde med samme `cvr` uden aftale → aftalen oprettes på den kunde. Kundens e-mail, telefon og `auth_id` ændres ikke.
5. Ellers oprettes en ny `customers`-række (`type 'erhverv'`, `name` = kontaktpersonen, `contact_person`, `company_name`, `cvr`, `ean`, `invoice_email`, `email`, `phone`, adresse i `addresses`). En privatkunde med samme e-mail røres ikke og matches ikke.
6. Aftalen oprettes med `status 'afventer'`, vilkår fra `BUSINESS_TERMS`, `home_area = areaForTown(city) ?? "vejle"`. Personalet får besked via den eksisterende `staff-routing` (mail til butikken i `home_area`).

- [ ] **Step 1: Check constraints in prod** — kør `select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.customers'::regclass` og bekræft, at der stadig ikke er unik e-mail på `customers` (29/12: kun `auth_id` er unik, `phone` er NOT NULL).
- [ ] **Step 2: Write the failing tests** (`signup.test.ts` mod en lille in-memory-fake af de tre tabeller, samme stil som `src/lib/repairs/__tests__`):

```ts
it("ugyldigt CVR, e-mail og EAN afvises med danske fejl", () => {
  const r = validateSignup({ cvr: "123", email: "x", ean: "12", contact_name: "A", phone: "1" });
  expect(r.ok).toBe(false);
  if (!r.ok) expect(Object.keys(r.errors)).toEqual(expect.arrayContaining(["cvr", "email", "ean", "contact_name", "phone"]));
});
it("bekræftelse opretter erhvervskunde og aftale med standardvilkår", async () => {
  const { token } = await createSignup(db, valid, "ip1");
  expect(await confirmSignup(db, token)).toEqual({ result: "oprettet", status: "afventer" });
  expect(db.rows("business_agreements")[0]).toMatchObject({ status: "afventer", repair_discount_pct: 15, credit_limit_dkk: 10000, payment_days: 14, home_area: "vejle" });
});
it("en privatkunde med samme e-mail røres ikke", async () => {
  db.insert("customers", { id: "p1", type: "privat", email: valid.email, phone: "11111111", name: "Privat" });
  const { token } = await createSignup(db, valid, "ip1");
  await confirmSignup(db, token);
  expect(db.rows("customers").find((c) => c.id === "p1")).toMatchObject({ type: "privat", name: "Privat" });
  expect(db.rows("customers")).toHaveLength(2);
});
it("samme CVR to gange giver én aftale", async () => {
  const a = await createSignup(db, valid, "ip1"); await confirmSignup(db, a.token);
  const b = await createSignup(db, { ...valid, email: "anden@firma.dk" }, "ip2");
  expect((await confirmSignup(db, b.token)).result).toBe("findes_allerede");
  expect(db.rows("business_agreements")).toHaveLength(1);
});
it("linket kan åbnes to gange uden at oprette igen", async () => {
  const { token } = await createSignup(db, valid, "ip1");
  await confirmSignup(db, token);
  expect((await confirmSignup(db, token)).result).toBe("allerede_bekraeftet");
  expect(db.rows("customers")).toHaveLength(1);
});
it("linket udløber efter 48 timer", async () => {
  const { token } = await createSignup(db, valid, "ip1");
  expect((await confirmSignup(db, token, Date.now() + 49 * 3600_000)).result).toBe("udloebet");
});
it("ukendt token giver ukendt", async () => {
  expect((await confirmSignup(db, "findes-ikke")).result).toBe("ukendt");
});
it("by uden for områderne får hjemmebutik vejle", async () => {
  const { token } = await createSignup(db, { ...valid, city: "Aarhus" }, "ip1");
  await confirmSignup(db, token);
  expect(db.rows("business_agreements")[0].home_area).toBe("vejle");
});
it("sjette tilmelding fra samme ip på en time afvises", async () => {
  for (let i = 0; i < 5; i++) await createSignup(db, valid, "ip9");
  expect(await tooManyAttempts(db, "ip9")).toBe(true);
});
```

`tilmeld.test.ts`: 400 med `errors` ved ugyldig body; 429 når `tooManyAttempts`; 200 `{ ok: true }` og præcis ét kald til mail-afsenderen med et link, der starter med `https://phonespot.dk/erhverv/bekraeft?token=`; svaret er ens, uanset om e-mailen findes som kunde.

`signup-form.test.tsx`: CVR-feltet slår op ved 8 cifre og udfylder firmanavn og by; efter afsendelse står der "Tjek jeres mail og bekræft tilmeldingen"; serverfejl vises ved felterne.

- [ ] **Step 3:** Run — FAIL.
- [ ] **Step 4:** Skriv migrationen og implementér `signup.ts`. Tokenet er 32 tilfældige bytes som hex; `ip_hash` er sha256 af første adresse i `x-forwarded-for` plus `process.env.CRON_SECRET` som salt (ingen rå IP gemmes).
- [ ] **Step 5:** Implementér de to API-ruter, bekræftelsesmailen (bygget med `emailHeader`/`emailFooter`/`emailButton` fra `src/lib/email/brand.ts`, emne "Bekræft jeres tilmelding til PhoneSpot Erhverv") og siden `/erhverv/bekraeft` med en tekst pr. resultat. `oprettet`: "Tak. Vi gennemgår tilmeldingen og vender tilbage inden for en hverdag."
- [ ] **Step 6:** Implementér formularen og sæt den i `#tilmeld`. Felter: CVR, firmanavn, adresse, postnummer, by, kontaktperson, e-mail, telefon, faktura-mail (valgfri), EAN (valgfri), antal enheder cirka (valgfri).
- [ ] **Step 7:** Run `npx vitest run src/lib/business src/app/api/erhverv src/components/business` og `npx tsc --noEmit` — PASS.
- [ ] **Step 8:** Kør migrationen mod produktion og bekræft med `select count(*) from business_agreements` (0).
- [ ] **Step 9:** Commit `feat(erhverv): tilmelding med CVR og bekræftet e-mail`.

### Task 5: Erhvervskunder i admin

**Files:**
- Create: `src/app/(admin)/admin/kunder/erhverv/page.tsx`
- Create: `src/app/api/admin/erhverv/route.ts` (GET), `src/app/api/admin/erhverv/[id]/route.ts` (PATCH)
- Create: `src/lib/business/agreements.ts`
- Create: `src/lib/email/business-welcome.ts`
- Modify: `src/components/admin/shell/nav.ts:115` (`{ href: "/admin/kunder/erhverv", label: "Erhvervskunder" }`)
- Delete: `src/app/(admin)/admin/b2b/page.tsx`, `src/app/api/admin/b2b/route.ts`, `src/lib/email/b2b-welcome.ts` (efter `grep` har vist, at intet andet bruger dem); `/admin/b2b` får redirect til den nye rute i `next.config.ts`.
- Test: `src/lib/business/__tests__/agreements.test.ts`, `src/app/api/admin/erhverv/__tests__/route.test.ts`

**Interfaces:**
- Consumes: tabellerne fra Task 4; `requireStaff` fra `@/lib/auth/require-staff`; `BUSINESS_AREAS`.
- Produces:
  - `type AgreementRow = { id; status; repair_discount_pct; credit_limit_dkk; payment_days; home_area; our_contact; created_at; decided_at; decline_reason; customer: { id; company_name; cvr; contact_person; email; phone; invoice_email; ean } }`
  - `listAgreements(db, filter?: "afventer" | "godkendt" | "afvist" | "spaerret"): Promise<AgreementRow[]>`
  - `decideAgreement(db, id: string, action: { type: "godkend"; repair_discount_pct?: number; credit_limit_dkk?: number; home_area?: BusinessAreaSlug; our_contact?: string } | { type: "afvis"; reason: string } | { type: "spaer" } | { type: "genaabn" }, staff: StaffIdentity): Promise<AgreementRow>`
  - `getApprovedAgreement(db, customerId: string): Promise<AgreementRow | null>` (bruges af del 2 til rabat og afhentning)

Regler: rabat 0-30 %; kreditramme kan kun sættes over 10.000 kr. af en bruger med rollen ejer (samme rolletjek som resten af admin bruger for ejer-handlinger); afvisning kræver begrundelse; kun `afventer → godkendt/afvist`, `godkendt ↔ spaerret`, `afvist → afventer` er lovlige skift. Velkomstmailen sendes kun ved første skift til `godkendt` og indeholder vilkårene fra aftalens egne tal, byerne for `home_area` og `STORE.phone` til første afhentning.

Skærmen: faner Afventer / Godkendte / Afviste / Spærrede med antal, en række pr. virksomhed (firma, CVR, kontakt, by, oprettet), og et panel med vilkårene og knapperne. Butik vælges med knapper (Vejle, Esbjerg, Slagelse), ikke fritekst. De 6 gamle rækker i `b2b_customers` vises ikke og flyttes ikke.

- [ ] **Step 1: Write the failing tests**

```ts
it("godkendelse sætter status, tidspunkt og medarbejder og sender én velkomstmail", …);
it("afvisning uden begrundelse fejler", …);
it("rabat over 30 % afvises", …);
it("kun ejeren kan sætte kreditrammen over 10.000 kr.", …);
it("ulovligt skift (afvist → godkendt) fejler", …);
it("genåbning og ny godkendelse sender ikke velkomstmail to gange", …);
it("getApprovedAgreement giver null for afventer og spærret", …);
// route.test.ts
it("GET og PATCH svarer 401 uden personale-session", …);
```

- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implementér `agreements.ts`, ruterne og mailen.
- [ ] **Step 4:** Byg skærmen efter admin-designreglerne i `docs/` (lave bundbjælker, klik-vælgere). Ret nav-linket, slet de gamle filer, tilføj redirect.
- [ ] **Step 5:** Run `npx vitest run src/lib/business src/app/api/admin/erhverv` og `npx tsc --noEmit` — PASS.
- [ ] **Step 6:** Tag et skærmbillede af den nye skærm med en testaftale lokalt og vis det for ejeren, før grenen pushes.
- [ ] **Step 7:** Commit `feat(admin): erhvervskunder under Kunder med godkendelse af aftaler`.

### Task 6: Samlet kontrol og udrulning

- [ ] **Step 1:** Run `npx vitest run src/lib/business src/app/erhverv src/app/api/erhverv src/app/api/admin/erhverv src/components/business src/components/layout src/components/repair` — PASS.
- [ ] **Step 2:** Run `npx tsc --noEmit` og `npx eslint` på de rørte filer — 0 fejl.
- [ ] **Step 3:** Push til `main`, vent på Vercel, og tjek live: `/erhverv`, `/erhverv/vejle`, `/erhverv/esbjerg`, `/erhverv/slagelse`, `/erhverv/opkoeb` svarer 200; `/erhverv/it-support` svarer 404; `/b2b/login` viderestiller; en modelside viser privatpris i HTML'en; `POST /api/erhverv/tilmeld` med tom body svarer 400.
- [ ] **Step 4:** Lav én rigtig tilmelding med ejerens eget CVR, bekræft mailen, godkend i admin, og slet testaftalen igen, hvis ejeren ønsker det.
- [ ] **Step 5:** Indsend de nye URL'er via IndexNow (se `reference_phonespot_seo_indexing`), og notér dags dato som start for 6-ugers-målingen i Search Console.
