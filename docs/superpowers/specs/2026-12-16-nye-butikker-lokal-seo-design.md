# Nye butikker i Vejle gågade og Esbjerg: butikssider, lokal SEO og GEO

Dato: 2026-12-16. Status: afventer ejerens godkendelse.

## Formål

Ejeren vil være nr. 1 i Vejle og Esbjerg på reparation, køb og salg af elektronik, både på Google og i AI-svar. Torvegade 1C åbner fredag 18/12-2026, Esbjerg Storcenter i uge 52. I dag findes Torvegade ikke på sitet, og /butik/esbjerg siger "november 2026".

## Besluttet af ejeren (16/12)

- Løversysselvej 3B og Torvegade 1C er begge åbne for kunder.
- Google-profiler for begge nye butikker er godkendt.
- Esbjerg Storcenter og fuld adresse må vises nu. Det ophæver hemmeligholdelsen fra 29/10.
- Begge nye butikker reparerer på stedet.
- Torvegade: man-tor 10-17.30, fre 10-18, lør 10-15, søn lukket.
- Vejle har ét sæt ydelsessider, der viser begge butikker.
- Alle fire områder prioriteres: telefon; iPad/computer/konsol; køb af brugt; sælg + tilbehør.
- Åbningstilbuddet vises på butikssiderne, ikke på forsiden.
- Varde, Ribe og Bramming får egne sider nu.
- OneFone på Gl. Vardevej 230 er en tidligere lejer, der er lukket og uden forbindelse til PhoneSpot. Navnet bruges ikke på sitet. Gamle opslag på adressen skal markeres som lukket af ejeren.

## Antaget, ikke bekræftet

- Telefon 61 10 00 48 i begge butikker.
- Esbjerg: hverdage 10-19, weekend 10-16. "Åbner i uge 52", til datoen er fast.
- Esbjergs adresse: Gl. Vardevej 230, 6715 Esbjerg N (fra commit 707d59a9; samme adresse på OneFones Trustpilot-side).
- Siderne går live uden butiksfotos.

## Tilgange

1. **Ét sæt ydelsessider pr. by + en butiksside pr. adresse (valgt).** Beholder Vejles placeringer. Kræver, at sider kan vise flere butikker.
2. Ydelsessider pr. butik. Mere at indeksere, men to Vejle-sæt konkurrerer om de samme søgninger.
3. Kun nye butikssider. Hurtigst, men Esbjerg får intet at rangere med på "iPhone-reparation Esbjerg".

## Sider

Nye:
- /butik/vejle-gaagade
- /reparation-esbjerg med /ipad, /playstation og /computer
- /iphones-esbjerg, /baerbare-esbjerg
- /saelg-din-enhed/esbjerg, /beskyttelsesglas/esbjerg
- /reparation-varde, /reparation-ribe, /reparation-bramming

Ændres, med samme URL, title og H1:
- /reparation-vejle og undersider, /iphones-vejle, /baerbare-vejle, /saelg-din-enhed/vejle, /beskyttelsesglas/vejle: viser begge Vejle-butikker.

Ændres i øvrigt:
- /butik/esbjerg: fra "på vej" til fuld butiksside.
- /butik, /kontakt, /reparation, /reparation/priser, sidehoved, sidefod, forsidens butiksliste, sitemap, llms.txt, llms-full.txt: alle fire butikker.
- Blogindlægget phonespot-aabner-i-esbjerg: dato og adresse.

Der laves ikke /besoeg-sider til de nye butikker; de overlapper /butik.

## Butiksside, indhold i rækkefølge

1. H1, svar på 40-60 ord med adresse, åbningstider og hvad man kan få lavet.
2. Book reparation, rutevejledning, telefon.
3. Åbningstilbud, kun i tilbudsperioden: "15 % på reparation. Gælder i butikken."
4. Åbningstider dag for dag og helligdage.
5. Ydelser med livepriser og link til byens ydelsessider.
6. Enheder, der faktisk ligger i butikken. Tom liste skjuler afsnittet.
7. Find vej: kort, parkering, offentlig transport. Kun bekræftede oplysninger.
8. Fotos, når de ægte findes.
9. FAQ og link til butikkens Google-profil.

## Data og system

- `hours` får et valgfrit `friday`, og søndag kan være lukket. Én fælles formatter bruges alle steder; JSON-LD udelader lukkede dage.
- STORES får `vejle-gaagade` og `esbjerg`. `StoreId` udvides. Butikken får `opensOn`; booking, afhentning og kontaktvalg tilbyder først butikken fra den dato.
- Slug `vejle-gaagade` findes allerede i admin. "Vejle" må aldrig matche gågaden ved delvis sammenligning.
- `store_id`-CHECK på contact_inquiries og repair_tickets samt triggeren i 20261005120000 kender kun to butikker og udvides. Prod afviger fra migrationsfilerne, så constraints læses i prod først.
- Anmeldelses-SMS får link pr. butik. Uden link sendes ingen SMS for den butik.
- Steder med `[STORES.vejle, STORES.slagelse]` gennemgås enkeltvis. Juridiske adresser (cookies, privatliv, fortrydelse) ændres ikke.
- Lagerbokse, lagerkolonner og Googles lokale lagerfeed er ikke med.

## GEO og schema

- Hver butik er sin egen virksomhed i JSON-LD med eget @id, adresse, tider, koordinater og link til Google-profilen. Ydelsessider henviser til butikkernes @id.
- FAQ i schema er præcis den tekst, kunden ser.
- Navn, adresse, telefon og tider er ens på site, Google-profil og llms.txt.

## Tekstregler

- Esbjerg-tekster skrives fra bunden; ingen bynavne byttet ud i Vejle-tekster.
- Omegnssider har hver egen rute, køretid og FAQ. Køretider slås op.
- Livstidsgaranti på reparation, 6 mdr. på batteri, 36 mdr. på enheder. Aldrig "Panserglas", "30+ tests", Trustpilot-stjerner eller løfte om afhentning af enheder samme dag.
- Intet løfte om udvalg i butikken, som lageret ikke viser.

## Etaper

1. **Før fredag 18/12:** butiksdata, database, Torvegade-siden, Vejle-siderne med to butikker, adresse på Esbjerg-siden.
2. **Før Esbjerg åbner:** Esbjergs ydelses-, købs- og sælg-sider samt Varde, Ribe og Bramming.
3. **Efter åbningen:** fotos, Google-opslag og måling. Første vurdering i Search Console tidligst tre uger efter live.

## Færdig når

- Booking og kontakt kan gemmes på begge nye butikker i prod, og henvendelsen lander hos den rigtige butik.
- Ingen eksisterende URL, title eller H1 på Vejle-ydelsessiderne er ændret.
- Alle nye sider er i sitemap, har én canonical og gyldig JSON-LD.
- Typetjek, relevante tests og visuel gennemgang på mobil og desktop er i orden.

## Mangler fra ejeren

- Åbningsdato i Esbjerg, slutdato for tilbuddet, juletider.
- Links til de to Google-profiler, inkl. anmeldelseslink.
- Bekræftet telefonnummer, parkering ved Torvegade, placering i Esbjerg Storcenter.

