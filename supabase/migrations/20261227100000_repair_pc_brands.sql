-- Pc-mærker i reparationskataloget: Lenovo, HP, Dell, Asus, Acer, MSI,
-- Microsoft Surface, andre bærbare og stationær pc.
-- GENERERET fra src/lib/repairs/pc-catalog.ts (se pc-catalog.test.ts).
-- Ingen listepriser (price_dkk = 0): kunden booker et tjek og får en fast pris.
-- Kan køres flere gange: eksisterende rækker røres ikke.

insert into repair_brands (slug, name, device_type, sort_order, active) values
  ('lenovo', 'Lenovo', 'laptop', 20, true),
  ('hp', 'HP', 'laptop', 21, true),
  ('dell', 'Dell', 'laptop', 22, true),
  ('asus', 'Asus', 'laptop', 23, true),
  ('acer', 'Acer', 'laptop', 24, true),
  ('msi', 'MSI', 'laptop', 25, true),
  ('microsoft-surface', 'Microsoft Surface', 'laptop', 26, true),
  ('baerbar', 'Bærbar pc', 'laptop', 27, true),
  ('stationaer-pc', 'Stationær pc', 'laptop', 28, true)
on conflict (slug) do nothing;

-- Pc-mærkerne skal stå før husholdningsapparaterne i mærkelisterne.
update repair_brands set sort_order = sort_order + 30 where device_type = 'appliance' and sort_order < 30;

insert into repair_models (brand_id, slug, name, sort_order, active)
select b.id, v.slug, v.name, v.sort_order, true
from (values
  ('lenovo', 'lenovo-thinkpad', 'Lenovo ThinkPad', 1),
  ('lenovo', 'lenovo-ideapad', 'Lenovo IdeaPad', 2),
  ('lenovo', 'lenovo-yoga', 'Lenovo Yoga', 3),
  ('lenovo', 'lenovo-legion', 'Lenovo Legion', 4),
  ('lenovo', 'lenovo-thinkbook', 'Lenovo ThinkBook', 5),
  ('lenovo', 'anden-model', 'Anden Lenovo-model', 6),
  ('hp', 'hp-pavilion', 'HP Pavilion', 1),
  ('hp', 'hp-elitebook', 'HP EliteBook', 2),
  ('hp', 'hp-probook', 'HP ProBook', 3),
  ('hp', 'hp-envy', 'HP Envy', 4),
  ('hp', 'hp-omen', 'HP Omen', 5),
  ('hp', 'anden-model', 'Anden HP-model', 6),
  ('dell', 'dell-latitude', 'Dell Latitude', 1),
  ('dell', 'dell-inspiron', 'Dell Inspiron', 2),
  ('dell', 'dell-xps', 'Dell XPS', 3),
  ('dell', 'dell-vostro', 'Dell Vostro', 4),
  ('dell', 'dell-alienware', 'Dell Alienware', 5),
  ('dell', 'anden-model', 'Anden Dell-model', 6),
  ('asus', 'asus-vivobook', 'Asus VivoBook', 1),
  ('asus', 'asus-zenbook', 'Asus ZenBook', 2),
  ('asus', 'asus-rog', 'Asus ROG', 3),
  ('asus', 'asus-tuf-gaming', 'Asus TUF Gaming', 4),
  ('asus', 'anden-model', 'Anden Asus-model', 5),
  ('acer', 'acer-aspire', 'Acer Aspire', 1),
  ('acer', 'acer-swift', 'Acer Swift', 2),
  ('acer', 'acer-nitro', 'Acer Nitro', 3),
  ('acer', 'anden-model', 'Anden Acer-model', 4),
  ('msi', 'msi-gaming', 'MSI gaming-bærbar', 1),
  ('msi', 'msi-modern', 'MSI Modern', 2),
  ('msi', 'anden-model', 'Anden MSI-model', 3),
  ('microsoft-surface', 'surface-pro', 'Surface Pro', 1),
  ('microsoft-surface', 'surface-laptop', 'Surface Laptop', 2),
  ('microsoft-surface', 'anden-model', 'Anden Surface-model', 3),
  ('baerbar', 'huawei-matebook', 'Huawei MateBook', 1),
  ('baerbar', 'samsung-galaxy-book', 'Samsung Galaxy Book', 2),
  ('baerbar', 'anden-model', 'Anden bærbar', 3),
  ('stationaer-pc', 'stationaer-computer', 'Stationær computer', 1),
  ('stationaer-pc', 'gaming-pc', 'Gaming-pc', 2),
  ('stationaer-pc', 'anden-model', 'Anden stationær pc', 3)
) as v(brand_slug, slug, name, sort_order)
join repair_brands b on b.slug = v.brand_slug
on conflict (brand_id, slug) do nothing;

insert into repair_services (model_id, slug, name, price_dkk, sort_order, active, service_category, description, info_note, part_mode)
select m.id, v.slug, v.name, 0, v.sort_order, true, v.category, v.description, v.note, 'manual'
from (values
  ('skaermskift', 'Skærmskift', 1, 'Skærmskift', 'Knust glas, streger, flimmer eller en skærm, der er helt sort. Vi skifter panelet og tester lysstyrke, farver og eventuel touch.', 'Prisen afhænger af skærmens størrelse, opløsning og om den har touch.'),
  ('tastatur', 'Tastatur', 2, 'Tastatur', 'Taster, der hænger, mangler eller ikke reagerer, og tastaturer, der har fået væske. Vi skifter tastaturet eller hele overdelen, hvis tastaturet sidder fast i den.', 'På nogle computere kan tastaturet skiftes alene, på andre følger det med overdelen. Det afgør prisen.'),
  ('batteriskift', 'Batteriskift', 3, 'Batteriskift', 'Holder computeren kun strøm med opladeren i, eller buler bunden ud? Vi skifter batteriet og tester opladning og driftstid.', 'Batteriet bestilles ud fra computerens modelnummer.'),
  ('ladestik', 'Ladestik', 4, 'Ladestik', 'Sidder opladeren løst, eller lader computeren kun i en bestemt vinkel? Vi skifter ladestikket, uanset om det er et rundt stik eller USB-C.', 'Tag opladeren med, så vi kan udelukke, at fejlen sidder i den.'),
  ('rens-koelepasta', 'Rens og ny kølepasta', 5, 'Rens og køling', 'En computer, der bliver varm, larmer eller slukker under belastning, er ofte fyldt med støv. Vi renser blæser og køleprofil og lægger ny kølepasta.', 'Er blæseren slidt, oplyser vi prisen på en ny, før vi skifter den.'),
  ('blaeser', 'Blæser', 6, 'Rens og køling', 'Blæser, der skramler, hyler eller står helt stille. Vi skifter den og renser kølingen i samme omgang.', 'Blæseren bestilles ud fra computerens modelnummer.'),
  ('haengsel', 'Hængsel og kabinet', 7, 'Hængsel og kabinet', 'Knækkede hængsler, et låg, der står skævt, eller kabinetdele, der er revnet omkring hængslet. Vi skifter hængsel og de dele, det har revet med sig.', 'Fortsæt ikke med at åbne og lukke computeren. Et knækket hængsel kan ødelægge skærmkablet.'),
  ('ssd-ram', 'SSD og RAM', 8, 'Opgradering', 'Ny eller større SSD og mere RAM, så en langsom computer bliver hurtig igen. Vi oplyser først, hvad din model kan tage.', 'På nogle tynde computere er RAM loddet fast og kan ikke udvides. Det siger vi, før du betaler for noget.'),
  ('vaeskeskade', 'Væskeskade', 9, 'Væskeskade', 'Vand, kaffe eller sodavand i computeren. Vi åbner den, renser bundkort og stik og vurderer, hvilke dele der skal skiftes.', 'Sluk computeren med det samme, og lad være med at tænde eller oplade den. Kom forbi så hurtigt som muligt.'),
  ('taender-ikke', 'Tænder ikke', 10, 'Fejlsøgning', 'Computeren er død, starter og slukker igen, eller viser kun sort skærm. Vi finder årsagen og giver dig en fast pris på reparationen.', 'Tag opladeren med. Du betaler ikke for en reparation, du ikke har sagt ja til.')
) as v(slug, name, sort_order, category, description, note)
cross join repair_models m
join repair_brands b on b.id = m.brand_id
where b.slug in ('lenovo', 'hp', 'dell', 'asus', 'acer', 'msi', 'microsoft-surface', 'baerbar', 'stationaer-pc') and b.slug <> 'stationaer-pc'
on conflict (model_id, slug) do nothing;

insert into repair_services (model_id, slug, name, price_dkk, sort_order, active, service_category, description, info_note, part_mode)
select m.id, v.slug, v.name, 0, v.sort_order, true, v.category, v.description, v.note, 'manual'
from (values
  ('stroemforsyning', 'Strømforsyning', 1, 'Strømforsyning', 'Pc''en er helt død, slukker pludseligt eller lugter brændt. Vi tester strømforsyningen og skifter den, hvis den er defekt.', 'Vi vælger en strømforsyning, der passer til grafikkort og de øvrige dele.'),
  ('grafikkort', 'Grafikkort', 2, 'Grafikkort', 'Intet billede, striber på skærmen eller en pc, der går ned i spil. Vi tester grafikkortet og skifter eller monterer et nyt.', 'Har du selv købt et nyt grafikkort, monterer vi det og tjekker, at strømforsyningen kan trække det.'),
  ('rens-koelepasta', 'Rens og ny kølepasta', 3, 'Rens og køling', 'En computer, der bliver varm, larmer eller slukker under belastning, er ofte fyldt med støv. Vi renser blæser og køleprofil og lægger ny kølepasta.', 'Er blæseren slidt, oplyser vi prisen på en ny, før vi skifter den.'),
  ('blaeser', 'Blæser', 4, 'Rens og køling', 'Blæser, der skramler, hyler eller står helt stille. Vi skifter den og renser kølingen i samme omgang.', 'Blæseren bestilles ud fra computerens modelnummer.'),
  ('ssd-ram', 'SSD og RAM', 5, 'Opgradering', 'Ny eller større SSD og mere RAM, så en langsom computer bliver hurtig igen. Vi oplyser først, hvad din model kan tage.', 'På nogle tynde computere er RAM loddet fast og kan ikke udvides. Det siger vi, før du betaler for noget.'),
  ('vaeskeskade', 'Væskeskade', 6, 'Væskeskade', 'Vand, kaffe eller sodavand i computeren. Vi åbner den, renser bundkort og stik og vurderer, hvilke dele der skal skiftes.', 'Sluk computeren med det samme, og lad være med at tænde eller oplade den. Kom forbi så hurtigt som muligt.'),
  ('taender-ikke', 'Tænder ikke', 7, 'Fejlsøgning', 'Computeren er død, starter og slukker igen, eller viser kun sort skærm. Vi finder årsagen og giver dig en fast pris på reparationen.', 'Tag opladeren med. Du betaler ikke for en reparation, du ikke har sagt ja til.')
) as v(slug, name, sort_order, category, description, note)
cross join repair_models m
join repair_brands b on b.id = m.brand_id
where b.slug in ('lenovo', 'hp', 'dell', 'asus', 'acer', 'msi', 'microsoft-surface', 'baerbar', 'stationaer-pc') and b.slug = 'stationaer-pc'
on conflict (model_id, slug) do nothing;

