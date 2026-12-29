# Erhvervsaftale: design (29/12 2026)

Status: godkendt af ejeren 29/12 med it-support tilføjet. Intet er bygget. Timeprisen på it-support mangler.

## Hvorfor

Ejeren vil være det foretrukne valg for virksomheder omkring butikkerne og kunne findes i Google på erhvervssøgninger. I dag er /erhverv en uforpligtende forespørgsel, hvor alt aftales fra gang til gang, og siden får 2 klik på 90 dage.

Konkurrenterne (Telerepair, GreenMind, Humac, Elgiganten, læst 29/12) har alle "kontakt os for et tilbud". Ingen viser rabat, svartid eller dækningsområde med tal. Det er hullet: en aftale, hvor vilkårene står på siden, og virksomheden selv kan sige ja.

## Mål

1. En virksomhed kan læse alle vilkår, oprette sig med CVR og bestille første afhentning uden at vente på et tilbud.
2. Afhentning og returnering samme dag i de navngivne byer omkring butikkerne.
3. Fast erhvervsrabat, månedlig samlefaktura og betaling på kredit.
4. Et Privat/Erhverv-skift øverst til højre på hele siden.
5. Erhvervssider, der kan ranke lokalt: én hovedside og én side pr. område.
6. En konto, hvor virksomheden ser enheder, sager og fakturaer og bestiller afhentning.
7. It-support som en del af aftalen, så virksomheden har én kontakt til både enheder og drift (tilføjet af ejeren 29/12).

## Ikke mål

- Abonnement pr. enhed pr. måned eller eget forsikringsprodukt (ejeren har sagt nej; Storstrøm dækker forsikring).
- Forsikringsselskaber, SKI og offentlige udbud (kræver ISO-certificering, tidligst 2028).
- Ruteplanlægning med kort. Afhentninger er en liste pr. butik pr. dag.
- Reservedelssalg til forhandlere (den gamle /b2b-portal). Den lukkes.
- It-support til fast månedspris med lovet svartid, overvågning eller drift af servere. It-support sælges pr. time.

## Det må ikke ske

- En virksomhed får kredit eller adgang til en andens data uden bekræftet e-mail og godkendelse.
- Siden lover samme dag i en by, hvor butikken ikke kan nå det.
- Brugte enheder vises "uden moms", som om momsen kan trækkes fra.
- Erhvervsrabat lægges oven i kampagner, eller en enhed sælges under bundprisen (kostpris + 10 %).
- Kolde mails til virksomheder (markedsføringslovens § 10).
- Ordene "Apple Authorized", "Foxway" eller "dropship" i kundevendt tekst.

## Vilkårene (det kunden ser)

Tallene er forslag fra 29/12, som ejeren kan rette. Ejeren har bekræftet: alle fire butikker henter og bringer, lånetelefoner findes, og fakturaer sendes fra Dinero.

**Afhentning og returnering**

- Gratis for virksomheder med aftale.
- Bestilt før kl. 10 på hverdage: hentes og bringes tilbage samme dag, når reparationen er en af dem, vi laver på under en time, og delen er på lager. Ellers aftales dag ved afhentning.
- Bestilt efter kl. 10: hentes næste hverdag.
- Uden for byerne nedenfor: gratis fragtlabel begge veje.

**Byer med afhentning samme dag**

| Butik | Byer |
|---|---|
| Vejle (Gågaden og Vejle N) | Vejle, Kolding, Horsens, Fredericia, Middelfart, Hedensted, Børkop, Jelling, Give, Egtved, Tørring |
| Esbjerg | Esbjerg, Varde, Ribe, Bramming, Tjæreborg, Oksbøl |
| Strækningen Esbjerg-Vejle | Holsted, Brørup, Vejen, Lunderskov (hentes af den bil, der kører mellem butikkerne) |
| Slagelse | Slagelse, Næstved, Sorø, Korsør, Skælskør, Ringsted, Kalundborg, Høng, Dianalund, Fuglebjerg |

Bylisten ligger ét sted i koden, så den kan rettes uden at røre siderne.

**Rabat**

- Reparation: 15 % fra første reparation. 20 %, når virksomheden har haft 10 reparationer inden for de seneste 12 måneder.
- Brugte enheder: 3 % ved 5-9 enheder i samme ordre, 5 % ved 10 eller flere. Aldrig under bundprisen.
- Største rabat gælder. Erhvervsrabatten lægges ikke oven i kampagner eller mængderabatten for private.

**Betaling**

- Én samlet faktura pr. måned, 14 dages betaling.
- Kreditramme 10.000 kr. som standard. Når den er brugt, betales næste sag ved levering, indtil fakturaen er betalt.
- EAN-faktura til kommuner, skoler og institutioner.

**Med i aftalen**

- Lånetelefon, mens enheden er til reparation (så længe butikken har en ledig).
- Livstidsgaranti på reparationer, 6 måneder på batteriskift, 36 måneder på enheder.
- Fast kontaktperson og direkte telefonnummer.
- Opkøb af virksomhedens gamle enheder med slettebevis pr. enhed.

**It-support (tilføjet 29/12, indholdet er forslag, som ejeren har sagt ja til)**

- Opsætning af nye telefoner og computere, flytning af data, mail og Microsoft 365, printer og netværk, og hjælp når noget ikke virker.
- Fjernsupport og besøg hos virksomheden i de samme byer som afhentningen.
- Fast timepris. Virksomheder med aftale får erhvervsrabatten på timerne, og der kan købes klippekort med forudbetalte timer.
- Timerne kommer på månedsfakturaen sammen med reparationerne.

## Tre måder at bygge det på

1. **Åben aftale med faste vilkår, selvbetjent (valgt af ejeren 29/12).** Vilkårene står på siden, virksomheden opretter sig selv, og en konto samler det hele. Det er det eneste, der skiller os fra konkurrenterne, men det kræver mest: kredit, samlefaktura og afhentning findes ikke i dag.
2. **Bedre tilbudsside.** Hurtigt, men ligner Telerepair, og virksomheden kan ikke sige ja uden at vente på os.
3. **Abonnement pr. enhed.** Fravalgt, fordi det reelt er forsikring.

Vej 1 bygges i to trin, så det første kan gå live uden at vente på det hele.

## Trin 1: aftalen kan sælges (personalet håndterer resten i admin)

**Sådan genkendes virksomheden i trin 1**

- Når aftalen er godkendt, får kontaktpersonen et login-link pr. mail (det eksisterende /konto-login, ét login pr. virksomhed). Logget ind ser de én ting: "Bestil afhentning", som opretter en reparationssag med `customer_id` sat, så rabat og faktura hænger sammen.
- Virksomheden kan også ringe eller komme ind; butikken finder kunden på sagen, og rabatten følger kunden.
- Køb af brugte enheder på aftalen sker i trin 1 gennem butikken (kassen med betalingsmåden Faktura og rabatten lagt på af personalet inden for bundprisen). Webshoppens kasse får ikke fakturabetaling i trin 1.

**Privat/Erhverv-skift**

- To links øverst til højre i toplinjen i `src/components/layout/header.tsx` (og i mobilmenuen): Privat og Erhverv.
- Erhverv fører til /erhverv og sætter en cookie. Mens den er sat, viser reparationssiderne priser uden moms med teksten "ekskl. moms", og erhvervsfordelene står i stedet for de private kampagner.
- Brugte enheder vises altid med den fulde pris og teksten "Sælges efter brugtmomsordningen, momsen kan ikke trækkes fra". Der regnes aldrig pris ÷ 1,25 på en vare med `vat_scheme = 'brugtmoms'`.
- Skiftet ændrer ikke URL'er eller hvad Google ser. Søgemaskiner får altid privatvisningen på de almindelige sider.

**Sider**

- /erhverv skrives om: aftalen øverst, vilkårene som fire tal (samme dag, 15 %, 14 dage, livstidsgaranti), bytabellen, sådan foregår det, tilmelding.
- Én side pr. område: /erhverv/vejle, /erhverv/esbjerg, /erhverv/slagelse. Hver nævner sine byer i teksten, har egen titel ("Mobil- og computerreparation til erhverv i Vejle, Kolding og Horsens") og FAQ med schema.
- Ingen side pr. by i første omgang. Viser Search Console efter 6 uger visninger på fx "erhverv kolding", laves den side.
- /erhverv/opkoeb: salg af virksomhedens gamle enheder med slettebevis.
- /erhverv/it-support: hvad vi hjælper med, timepris, klippekort og byerne. Skrevet til søgninger som "it support Vejle" og "it hjælp erhverv Esbjerg". Hovedsiden og områdesiderne får et afsnit, der linker hertil. Siden går først live, når timeprisen er kendt.
- /b2b/login og /b2b/dashboard viderestilles til /erhverv. Reservedelsportalen fjernes.

**Tilmelding**

- Formular: CVR (slår firmanavn og adresse op via den eksisterende `src/lib/repairs/cvr.ts`, åbnet for offentlig brug med grænse pr. IP), kontaktperson, e-mail, telefon, faktura-mail, EAN (valgfrit), antal enheder cirka.
- E-mailen skal bekræftes via link, før noget oprettes. Der kobles aldrig et login på en eksisterende kunde ud fra e-mail alene.
- Virksomheden gemmes som `customers` med `type = 'erhverv'` (felterne company_name, cvr, ean, invoice_email findes). Aftalen gemmes i en ny tabel `business_agreements` (kunde, status afventer/godkendt/afvist/spærret, rabatsats, kreditramme, betalingsdage, hjemmebutik, kontaktperson hos os).
- Personalet godkender i admin. Den eksisterende skærm /admin/b2b bygges om til "Erhvervskunder" under Kunder (ikke et nyt menupunkt). Ved godkendelse sendes en velkomstmail med vilkårene.
- Den gamle tabel `b2b_customers` (6 rækker i produktion 29/12, reservedelsforhandlere) bruges ikke længere. Rækkerne flyttes ikke automatisk og får ingen aftale; ejeren ser listen og vælger, hvem der skal inviteres.

**Rabat**

- Rabatten hægtes på i `priceFromCatalog` (`src/lib/repair/catalog-pricing.ts`), når kunden er en godkendt erhvervskunde, og i `computeCaseTotals` (`src/lib/repairs/case-money.ts`) for sager oprettet i admin. Serveren regner; klientens tal bruges ikke.
- Sager oprettet ved disken får rabatten automatisk, når kunden på sagen har en godkendt aftale. Personalet kan stadig rette prisen med begrundelse.
- Rabatten gælder kun reparationslinjer, ikke enheder eller tilbehør på samme sag. En linje, hvor personalet har rettet prisen i hånden, får ikke erhvervsrabat oveni.

**It-support**

- Timer registreres som en linje på en sag for kunden: antal timer, hvad der blev lavet, og om det var fjernsupport eller besøg. Om det bliver en reparationssag uden enhed eller en ny sagstype, afgør den, der bygger, ud fra hvad sagsmodellen tillader.
- Linjen får erhvervsrabatten som en reparationslinje og kommer med på månedsfakturaen og i kreditrammen.
- Klippekort er et forudbetalt antal timer pr. virksomhed. Brugte timer trækkes fra kortet i stedet for at blive faktureret. Saldoen står på erhvervskunden i admin.
- Bestilling i trin 1 sker pr. telefon eller via "Ring mig op". Ingen onlinebooking af tekniker og ingen fjernstyringssoftware bygges; I bruger det værktøj, I bruger i dag.

**Afhentning**

- Ny leveringsmåde "Afhentning hos virksomheden" på reparationssager ved siden af butik og indsendelse: adresse, kontaktperson på stedet, ønsket dag, og om lånetelefon ønskes.
- Ny admin-liste "Afhentninger i dag" pr. butik under Reparationer: hent, afleveret på værksted, klar, bragt retur. Butikken får besked med det samme (samme faste bjælke som lageranmodninger).
- Butikken vælges ud fra byen i bylisten. Byer på strækningen Esbjerg-Vejle går til Vejle.
- Ingen tidsvinduer eller kapacitetsstyring i trin 1. Bliver en dag fuld, ringer butikken og aftaler en anden.
- Systemet lover ikke "samme dag" automatisk. Ved bestilling står der "Vi bekræfter tidspunktet inden for en time", og butikken bekræfter pr. sms eller opkald. Gælder alle fire butikker fra start.

**Faktura og kredit**

- En sag for en godkendt erhvervskunde kan afsluttes med betalingsmåden "Faktura" (findes i kassen og sætter `payment_status = 'pending'`).
- Den 1. i måneden samler et job forrige måneds ubetalte sager og ordrer pr. virksomhed i en ny tabel `business_invoices` med linjer (den eksisterende `invoices` kræver præcis én ordre og kan ikke bruges). Personalet får en liste og opretter fakturaen i Dinero ud fra den, indtil Dinero-koblingen i trin 2 er klar.
- Kreditrammen tjekkes, når en sag afsluttes på faktura. Alt ubetalt tæller med, også afsluttede sager, der endnu ikke er kommet på en månedsfaktura. Er rammen brugt, kan sagen kun afsluttes med betaling. Kun ejeren kan hæve rammen.
- Kassens dagsopgørelse til Dinero bogfører allerede fakturasalg på en debitorkonto (`src/lib/pos/dinero-mapping.ts`, kontonummeret er endnu en pladsholder). Månedsfakturaen må derfor ikke bogføre omsætningen én gang til. Hvordan det skal konteres, afklares med bogholderen, før fakturadelen bygges.
- Personalet markerer en faktura som betalt. Forfaldne fakturaer står i en liste i admin.

**Slettebevis**

- PDF pr. opkøbt enhed med IMEI/serienummer, dato, metode og medarbejder. IMEI pr. enhed findes allerede på opkøb.
- Der findes ingen registrering af sletning i dag. Opkøbsflowet får et trin, hvor medarbejderen markerer hver enhed som slettet og vælger metode. Beviset kan først udstedes, når det er gjort. Hvilken metode I bruger, er et spørgsmål til ejeren (se nedenfor).

## Trin 2: virksomheden klarer sig selv

- Erhvervslogin bygger på det eksisterende /konto-login (adgangskode eller login-link pr. mail). Flere brugere pr. virksomhed via en ny tabel `business_users` (i dag er der ét login pr. kunde).
- Kontoen viser: bestil afhentning, enheder og sager med status, fakturaer med PDF, virksomhedens brugere, rabattrin og hvor langt der er til næste.
- Onlinebooking sætter i dag ikke `customer_id`. Når man er logget ind som erhverv, sættes den, så sager og rabat hænger sammen.
- Dinero: samlefakturaen oprettes og sendes automatisk, og betalt-status hentes tilbage. Om Dineros API kan det, og om EAN-faktura kan sendes derfra, er ikke undersøgt og er første opgave i trin 2. Kan det ikke, bliver trin 1's manuelle liste stående.
- Rykker pr. mail ved forfald (dag 3 og dag 10).
- Enhedsoversigt: virksomheden kan navngive enheder ("Lager-iPad 3") og se historik pr. enhed.

## Det bygger på

| Findes i dag | Bruges til |
|---|---|
| `customers` med type, CVR, EAN, faktura-mail | Virksomheden |
| CVR-opslag (`src/lib/repairs/cvr.ts`) | Tilmelding |
| `/admin/b2b` godkendelsesskærm | Bygges om til Erhvervskunder |
| Betalingsmåden "faktura" i kassen | Kredit |
| `priceFromCatalog`, `computeCaseTotals` | Rabat |
| `/konto` login | Erhvervskonto i trin 2 |
| IMEI pr. opkøbt enhed | Slettebevis |
| /erhverv og `contact_inquiries` | Hovedside; den gamle formular bliver til "Ring mig op" |

## Mine valg, som ejeren ikke har taget stilling til

- Tallene under Vilkårene og bylisterne.
- "Samme dag" gælder kun reparationer under en time med delen på lager.
- Ingen side pr. by før Search Console viser efterspørgsel.
- Søgemaskiner ser altid privatvisningen på de almindelige sider.
- Erhvervskunder ligger under Kunder i admin, ikke som nyt menupunkt.
- Den gamle reservedelsportal fjernes.
- Trin 1 har et enkelt login pr. virksomhed til at bestille afhentning; resten af kontoen kommer i trin 2.
- Brugte enheder på aftalen sælges gennem butikken i trin 1.
- Rabatten gælder kun reparationslinjer, og butikken bekræfter "samme dag" manuelt.
- Alt ubetalt tæller mod kreditrammen, og kun ejeren kan hæve den.
- It-support: timepris med erhvervsrabat og klippekort, ingen fast månedspris, bestilling pr. telefon i trin 1.

## Åbent hos ejeren

1. Ansvarsforsikring, databehandleraftale og skriftlig svartid mangler i salgsmappen. Uden dem kan større firmaer og kommuner ikke sige ja. Databehandleraftalen bør laves af en jurist.
2. Kreditvurdering: er et aktivt CVR-nummer nok til 10.000 kr., eller skal noget tjekkes?
3. Gælder livstidsgarantien også computere for erhverv (uafklaret for private siden 26/12)?
4. Hvem er den faste kontaktperson, og hvilket telefonnummer står på erhvervssiden?
5. Hvordan sletter I data på opkøbte enheder i dag (nulstilling på enheden eller et sletteværktøj)? Det er det, slettebeviset dokumenterer.
6. Bogholderen: hvordan skal månedsfakturaen konteres, når dagsopgørelsen allerede har bogført salget som debitor?

7. Timeprisen på it-support og størrelsen på klippekortet (fx 5 og 10 timer). Mindste fakturerede tid pr. opgave og om kørsel koster ekstra.

## Overladt til den, der bygger

- Udseendet af siderne (følger sitets system: DM Sans, rolig, ingen ens-fliser).
- Cookie-navn, tabelkolonner, mailtekster.
- Rækkefølgen inden for hvert trin.

## Sådan måles det

- Search Console: visninger og klik på /erhverv-siderne efter 6 uger (i dag 201 visninger og 2 klik på 90 dage).
- Antal tilmeldte og godkendte virksomheder, antal afhentninger, fakturerede kroner pr. måned.
- Solgte it-timer pr. måned og hvor mange aftalekunder, der køber både reparation og it-support.
- Andel af "samme dag"-afhentninger, der faktisk blev bragt tilbage samme dag. Tallet skal måles, før det bruges i annoncer.
