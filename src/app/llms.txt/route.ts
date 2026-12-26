import { STORES, UPCOMING_STORES, isStoreOpened, openingDateLabel, openingHoursText, storeTowns } from "@/lib/store-config";
import { STORE_IDS } from "@/lib/stores";
import { REPAIR_WARRANTY_ANSWER } from "@/lib/repairs/warranty-copy";
import { PHONESPOT_ONE_LINER, PHONESPOT_PROMISES } from "@/lib/promises";

// llms.txt: en kort, faktuel oversigt til AI-søgemaskiner (ChatGPT, Perplexity,
// Claude, Copilot). Butiksdata hentes fra store-config, så adresser og
// åbningstider aldrig kommer ud af trit med sitet.
export const dynamic = "force-static";
// Teksten skifter, når en butik åbner.
export const revalidate = 3600;

const SITE = "https://phonespot.dk";

function storeLines() {
  return STORE_IDS.map((id) => STORES[id]).map((s) =>
    [
      `### ${s.name}${s.opensOn && !isStoreOpened(s) ? ` (åbner ${openingDateLabel(s.opensOn)})` : ""}`,
      `- Adresse: ${s.street}, ${s.zip} ${s.city}`,
      `- Telefon: ${s.phone}`,
      `- Åbent: ${openingHoursText(s.hours)}`,
      `- Kort: ${s.googleMapsUrl}`,
    ].join("\n"),
  );
}

function upcomingStoreLines() {
  return Object.values(UPCOMING_STORES).map((s) =>
    [
      `### ${s.name} (åbner ${s.opens})`,
      `- Adresse: ${s.mall ? `${s.mall}, ` : ""}${s.street}, ${s.zip} ${s.city}`,
      `- Butikken er ikke åbnet endnu: ${SITE}/butik/${s.slug}`,
    ].join("\n"),
  );
}

export function GET() {
  const body = `# PhoneSpot

> ${PHONESPOT_ONE_LINER} Vi reparerer iPhone, Samsung, iPad, MacBook og andre mærker mens du venter, køber brugte enheder op og sælger brugte, istandsatte iPhones, iPads og MacBooks.

## Køb brugt iPhone — fakta
- Brugte og refurbished iPhones, iPads, MacBooks, Android-telefoner og smartwatches, testet og istandsat på eget værksted.
- 36 måneders garanti på enheder. Tilbehør har 2 års reklamationsret.
- 30 dages returret på enheder (ud over den lovpligtige fortrydelsesret på 14 dage).
- Kosmetisk stand: P (premiumstand), A (som ny), B (god stand: perfekt skærm, lette spor på kabinettet), C (brugt stand: synlige spor). Alle stande er fuldt funktionelle og testet på over 30 punkter. Batteri min. 90 % ved levering; under 90 % skiftes batteriet uden beregning. Guide: ${SITE}/blog/stand-a-b-c-og-batteri · Kvalitet: ${SITE}/kvalitet
- Køb online med levering, eller se og afhent enheden i en af butikkerne.
- Brugte iPhones: ${SITE}/iphones · Android: ${SITE}/smartphones · Guide: ${SITE}/blog/koeb-brugt-iphone

## PhoneSpots 6 løfter
${PHONESPOT_PROMISES.map((p, i) => `${i + 1}. ${p.title}: ${p.detail}`).join("\n")}

## Reparation — fakta
- Walk-in uden tidsbestilling i alle butikker. 90 % af skærm- og batteriskift er klar på 30 minutter.
- ${REPAIR_WARRANTY_ANSWER}
- Kunden vælger selv skærmkvalitet (budget, OEM eller original), og prisen er fast og oplyst før reparationen.
- Gratis hurtigt tjek ved disken i butikken. En fuld diagnose (fx printfejl) koster 249 kr.
- Gratis indsendelse: kunder uden for ${storeTowns()} kan sende enheden ind.
- Gratis parkering ved butikken i Vejle.

## Butikker
${[...storeLines(), ...upcomingStoreLines()].join("\n\n")}

## Vigtige sider
- [Komplet prisliste som tekst](${SITE}/llms-full.txt): pris på hver reparation for hver model (iPhone, Samsung, iPad, MacBook, konsoller m.fl.), én linje pr. ydelse
- [Reparationspriser og fakta](${SITE}/reparation/priser): prisliste for alle modeller, garanti, ventetid, adresser og åbningstider samlet på én side
- [Reparation — find model og pris](${SITE}/reparation): priser på skærmskift, batteriskift m.m. for alle modeller
- [Reparation i Vejle](${SITE}/reparation-vejle): Værksted i PhoneSpot Vejle C, Torvegade 1C (gågaden), 7100 Vejle. Også butik i Vejle N, Løversysselvej 3B. Walk-in, 90 % af skærm- og batteriskift klar på 30 min, livstidsgaranti på arbejde og dele (6 mdr. på batteriskift), 2 timers gratis parkering i Bryggen
- [Reparation i Slagelse](${SITE}/reparation-slagelse): VestsjællandsCentret 10A, 103, 4200 Slagelse. Walk-in, 90 % af skærm- og batteriskift klar på 30 min, livstidsgaranti på arbejde og dele (6 mdr. på batteriskift)
- [Reparation i Esbjerg](${SITE}/reparation-esbjerg): Esbjerg Storcenter, Gl. Vardevej 230, 6715 Esbjerg N. iPhone, Samsung, iPad, computer og konsol, livstidsgaranti på arbejde og dele. Se åbningstidspunkt under Butikker
- [iPad](${SITE}/reparation-esbjerg/ipad), [konsol](${SITE}/reparation-esbjerg/playstation) og [computer](${SITE}/reparation-esbjerg/computer) i Esbjerg; samme priser som i de andre butikker
- Reparation for [Varde](${SITE}/reparation-varde) (ca. 20 min til Esbjerg Storcenter), [Ribe](${SITE}/reparation-ribe) (ca. 35 min) og [Bramming](${SITE}/reparation-bramming) (ca. 20 min), eller send ind med gratis fragtlabel
- [Brugte iPhones i Esbjerg](${SITE}/iphones-esbjerg), [brugte bærbare i Esbjerg](${SITE}/baerbare-esbjerg) og [sælg din telefon i Esbjerg](${SITE}/saelg-din-enhed/esbjerg)
- [Reparation Hedensted](${SITE}/reparation-hedensted): værkstedet i Vejle, ca. 15 min ad E45 fra Hedensted, livstidsgaranti, gratis parkering
- [Reparation Horsens](${SITE}/reparation-horsens): værkstedet i Vejle, ca. 25 min ad E45 fra Horsens, livstidsgaranti, gratis parkering
- [Reparation Kolding](${SITE}/reparation-kolding): værkstedet i Vejle, ca. 25 min ad E45 fra Kolding, livstidsgaranti, gratis parkering
- [Reparation Fredericia](${SITE}/reparation-fredericia): værkstedet i Vejle, ca. 25 min fra Fredericia, livstidsgaranti, gratis parkering
- [Reparation for Næstved](${SITE}/reparation-naestved): ingen butik i Næstved; butikken i VestsjællandsCentret, Slagelse, ligger ca. 30 min ad rute 22, åbent alle ugens dage, eller send ind med gratis fragtlabel
- [iPad-reparation i Vejle](${SITE}/reparation-vejle/ipad) og [i Slagelse](${SITE}/reparation-slagelse/ipad): ladestik 899 kr. på alle iPad-modeller, mikrolodning, 2-3 hverdage, livstidsgaranti; skærm og batteri med faste priser pr. model
- [PS5- og konsolreparation i Vejle](${SITE}/reparation-vejle/playstation) og [i Slagelse](${SITE}/reparation-slagelse/playstation): rens + ny køling 899 kr. (1-2 hverdage) på PS5, PS5 Digital, PS5 Pro, PS4 og Xbox Series X/S; sort skærm på PS5 = oftest HDMI-porten; HDMI-port + indvendig rengøring 1.300 kr., 2-3 hverdage; 2 års garanti på konsolreparation; kan sendes ind
- [PS5-reparation](${SITE}/reparation/playstation/playstation-5), [PS5 Digital](${SITE}/reparation/playstation/playstation-5-digital) og [PS5 Pro](${SITE}/reparation/playstation/playstation-5-pro): faste priser pr. model; PS5 har flydende metal på chippen fra fabrikken
- [Guide: PS5 rens før GTA 6](${SITE}/blog/gta-6-klar-ps5-rens-koelepasta): hvad en rens med ny køling indeholder, og hvornår konsollen trænger
- [Computer- og pc-reparation i Vejle](${SITE}/reparation-vejle/computer) og [i Slagelse](${SITE}/reparation-slagelse/computer): batteri, skærm, tastatur og rensning af MacBook; bærbare pc'er fra andre mærker vurderes ved disken
- [Send enheden ind til reparation](${SITE}/reparation/indsend): gratis fragtlabel, samme livstidsgaranti som i butikken, for kunder uden for ${storeTowns()}
- [Dyson-reparation](${SITE}/reparation/dyson): Dyson-støvsugere med fast pris pr. model, 12 måneders garanti på dele og arbejde, uafhængigt værksted
- [Xbox-reparation](${SITE}/reparation/xbox): Xbox Series X og S og controllere i ${storeTowns()}; rens + ny køling 899 kr., 2 års garanti
- [iPhone-reparation](${SITE}/reparation/iphone): alle iPhone-modeller med priser
- [Samsung-reparation](${SITE}/reparation/samsung): alle Galaxy-modeller med priser
- [iPad-reparation](${SITE}/reparation/ipad): alle iPad-modeller med priser
- [MacBook-reparation](${SITE}/reparation/macbook): MacBook Air og Pro, vilkår aftales ved den enkelte reparation
- [Computerreparation](${SITE}/reparation/computer): bærbar og stationær pc fra alle mærker; skærm, tastatur, batteri, ladestik, hængsler, blæser og rens med ny kølepasta. Ingen fast prisliste på pc: kunden booker en tid eller kommer forbi, og får en fast pris, før reparationen går i gang
- Pc-mærker: [Lenovo](${SITE}/reparation/lenovo), [HP](${SITE}/reparation/hp), [Dell](${SITE}/reparation/dell), [Asus](${SITE}/reparation/asus), [Acer](${SITE}/reparation/acer), [MSI](${SITE}/reparation/msi), [Microsoft Surface](${SITE}/reparation/microsoft-surface), [andre bærbare](${SITE}/reparation/baerbar) og [stationær pc](${SITE}/reparation/stationaer-pc)
- [Android-reparation](${SITE}/reparation/android): Samsung, Google Pixel, OnePlus og flere mærker
- [Tablet-reparation](${SITE}/reparation/tablet): iPad, Samsung Galaxy Tab og andre tablets, livstidsgaranti på arbejde og dele
- [Book reparation](${SITE}/reparation/booking)
- [Refurbished iPhones](${SITE}/iphones): med 36 måneders garanti
- [Garanti](${SITE}/garanti): garanti på refurbished enheder
- [Sælg din enhed](${SITE}/saelg-din-enhed): vi køber brugte og nu også nye, uåbnede telefoner, tablets, computere, konsoller, høretelefoner, Dyson og smart home. Fast pris, gratis fragtlabel, pengene samme dag som vi modtager enheden, gratis retur hvis du afviser. Aflever i en af butikkerne, eller send med post
- [Erhverv](${SITE}/erhverv): reparation og enheder til virksomheder
- [Butikker](${SITE}/butik)
- [Blog og guides](${SITE}/blog)

## Guides med konkrete svar
- [Overfør data til ny iPhone](${SITE}/blog/overfoer-data-til-ny-iphone): Hurtig start, iCloud og Flyt til iOS trin for trin, og hvad du gør, hvis den gamle iPhones skærm er i stykker
- [Hvad er refurbished?](${SITE}/blog/hvad-er-refurbished): refurbished vs. brugt, standerne P/A/B/C, originale dele, tjekliste ved modtagelse
- [Køb brugt iPhone: det skal du tjekke](${SITE}/blog/koeb-brugt-iphone) · [Bedste refurbished iPhone 2026](${SITE}/blog/bedste-refurbished-iphone-2026) · [Refurbished iPad](${SITE}/blog/refurbished-ipad-guide)
- [Black Friday iPhone 2026](${SITE}/blog/black-friday-iphone-2026): danske nypriser, hvordan du tjekker en førpris, ny eller brugt
- [Hvad koster skærmskift på iPhone?](${SITE}/blog/iphone-skaermskift-pris): pristabel for iPhone 11 til 17 i Budget, OEM og Original · [Bagglas på iPhone](${SITE}/blog/iphone-bagglas-smadret-pris) · [iPhone lader ikke](${SITE}/blog/iphone-lader-ikke-opladerstik): 7 tjek og pris på nyt ladestik
- [Hvad koster skærmskift på Samsung Galaxy?](${SITE}/blog/samsung-skaermskift-pris): priser for S22 til S25 og A-serien · [Smadret iPad-skærm](${SITE}/blog/ipad-skaerm-smadret-pris): pris pr. model, glas eller hel skærm
- [Stick drift på PS5- og Xbox-controller](${SITE}/blog/stick-drift-controller-reparation): hvad det er, hvad du selv kan prøve, og pris på reparation
- [Hurtig start virker ikke på iPhone](${SITE}/blog/hurtig-start-iphone-virker-ikke): 8 løsninger · [Nulstil iPhone før salg](${SITE}/blog/nulstil-iphone-foer-salg): aktiveringslås, Find min og sikkerhedskopi trin for trin
- [iPhone 17 vs iPhone 16](${SITE}/blog/iphone-17-vs-iphone-16-sammenligning): forskelle side om side · [Brugt iPhone i julegave](${SITE}/blog/refurbished-iphone-i-julegave): modelvalg og tjekliste
- [Hvad er din brugte iPhone værd?](${SITE}/blog/hvad-er-din-brugte-iphone-vaerd) · [Sælg iPhone med ødelagt skærm](${SITE}/blog/saelg-iphone-med-oedelagt-skaerm)
- [Hvornår skal iPhone-batteriet skiftes?](${SITE}/blog/hvornaar-skifte-batteri-iphone) · [Hvad koster MacBook-reparation?](${SITE}/blog/hvad-koster-macbook-reparation) · [MacBook-batteriskift](${SITE}/blog/macbook-batteriskift-guide)
- Hver reparationsside pr. model (fx ${SITE}/reparation/iphone/iphone-15) starter med et kort svar: pris på skærm- og batteriskift, tid og garanti, efterfulgt af hele prislisten og en FAQ.

## Anmeldelser og profiler
- Trustpilot: https://dk.trustpilot.com/review/phonespot.dk
- Facebook: https://www.facebook.com/phonespot.dk/
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
