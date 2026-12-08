# Talia Cienia — Ninja Platformer (styl kart)

MVP świata 1 (Las Cieni): 3 plansze + boss Strażnik Lasu. Czysty HTML5 Canvas + JavaScript, bez instalacji i bez budowania.

## Uruchomienie
Otwórz `index.html` w przeglądarce (podwójne kliknięcie). Postęp zapisuje się w `localStorage`.
Na telefonie obróć ekran poziomo; sterowanie dotykowe pojawi się automatycznie.

## Sterowanie
| Klawisz | Akcja |
|---|---|
| Ekran dotykowy | Przyciski ruchu i akcji na ekranie; można naciskać kilka jednocześnie |
| ← → / A D | bieg |
| Spacja / ↑ / W | skok (przytrzymaj = wyżej, coyote time + bufor) |
| ↓ w biegu | ślizg · ↓ w miejscu: kucnięcie (w krzakach = ukrycie) |
| ↓ + Spacja | zeskok z kładki |
| Shift | dymny dash (30 chi, nietykalność) |
| J / Z | katana (cios w nieświadomego wroga lub ogłuszonego = natychmiastowe zabicie) |
| K / X | shuriken (10 chi) |
| L / C | parowanie — ogłusza strażnika, odbija strzały i nasiona |
| Q | ożyw narysowaną broń (40 chi) — przez 6 s sama walczy z potworami |
| E | rozmowa z przyjazną postacią (↑↓ wybór, Enter dalej) |
| Esc / P | pauza · M dźwięk |
| F / I / G (na mapie) | Kuźnia Kredy / karta ninja / kolekcja |

## Skradanie
- **Cień** (kreskowane, ciemne miejsca): wykrycie trwa 2,5× dłużej; kucając bez ruchu jesteś niewidoczny.
- **Lampy** oświetlają cię — w świetle nie skryją cię nawet krzaki. Shuriken gasi lampę, ale hałas zwabi strażnika.
- **Hałas**: bieg, twarde lądowanie, shuriken w ścianę i walka rozchodzą się kręgiem. Strażnik idzie sprawdzić źródło, rozgląda się i wraca. Kucanie jest bezgłośne.
- Wskaźnik pod HUD-em: UKRYTY / CIEŃ / WIDOCZNY / ŚWIATŁO / ALARM. Cios w nieświadomego wroga z powietrza = „Z powietrza!”.

## Pułapki
- **Głazy na linie** (jaskinia): trzęsą się i spadają na każdego, kto wejdzie pod spód — zgniatają (także strażników). Na widok drżenia zatrzymaj się albo przeskocz dashem. Shuriken przecina linę; huk zwabia straż.
- **Wyskakujące kolce** z bambusa: wysuwają się z ziemi w rytmie (czerwony pasek = ostrzeżenie) i zabijają.
- **Wahadła** z kolczastą kłodą: ranią i mocno odrzucają — nad polem kolców to śmiertelne.
- **Kruszące się kładki** (spróchniałe, popękane deski): pękają chwilę po wejściu i odrastają po kilku sekundach.
- **Sidła** w trawie: ranią, unieruchamiają na sekundę i głośno hałasują. Złapią też goniącego cię strażnika (nieświadomi strażnicy je omijają).
- **Kamienne maski** w murach: strzelają w rytmie (czerwony błysk w ustach); strzały da się sparować.

## AI wrogów i dialogi
- Strażnicy nie wiedzą, gdzie jesteś, gdy cię nie widzą: idą do miejsca, w którym widzieli cię ostatnio, przeszukują okolicę i po chwili się poddają (zostają czujni).
- Słysząc hałas, ostrzegają sąsiadów; ranny strażnik wycofuje się i woła o pomoc; atakuje jeden naraz, reszta czeka w dystansie.
- Ciała zostają na mapie — strażnik, który je znajdzie, wszczyna śledztwo i przez chwilę widzi dalej.
- Wrogowie mówią w dymkach: pogawędki na warcie (także rozmowy dwóch strażników), reakcje na hałas, zgaszoną lampę, ciało, alarm. Bossowie mają kwestie na start, w drugiej fazie i przy porażce.

## Przyjazne postacie
- **Mistrz Hiro** (Brama Bambusów) — mentor, wskazówki; rozmowa zmienia się z postępem.
- **Zielarka Yuki** (Szepczące Korzenie) — zadanie: zgaś obie lampy w jaskini (nagroda: pełne zdrowie, +30).
- **Rolnik Taro** (Mglista Wioska) — zadanie: dojdź do bramy samuraja, nikogo nie zabijając (+50).
Postacie spacerują, zwracają się do ciebie, a podczas walki kulą się ze strachu. Teksty i drzewka rozmów: `js/dialogue.js`.

## Bossowie
Każda plansza ma bossa pośredniego na arenie, której bramy zamykają się na czas walki; talia kończy się bossem głównym.
Każdy boss zaczyna nieświadomy (drzemie, czuwa, medytuje): podkradnij się kucając, a pierwszy cios zabierze mu 40% zdrowia.
- **Kapitan Straży** — seria trzech pchnięć (sparuj trzecie) i szarża, po której uderzeniu w bramę jest zamroczony.
- **Kunoichi Cienia** — znika w dymie; zdradzają ją kręgi kroków. Wachlarze kunai, pchnięcie z zapowiedzią.
- **Pancerny Samuraj** — pancerz odbija ciosy; każde sparowane cięcie z góry kruszy płytę. Niskie cięcie i fale z wyskoku trzeba przeskoczyć.
- **Strażnik Lasu** (boss główny) — korzenie spod ziemi, zamach gałęzią, nasiona; szał przy 50% zdrowia.

## Kuźnia Kredy
Na mapie naciśnij **F** i narysuj broń myszką lub palcem, zaczynając od rękojeści. Kształt rysunku wyznacza statystyki:
długość → zasięg, ilość kredy → moc (ale broń jest wolniejsza), ostre kąty → szansa na trafienie krytyczne.
Kreda jest ograniczona. Przycisk „Katana” przywraca zwykłą broń.

**Wytrzymałość.** Kreda się kruszy: każde trafienie wroga (bossa — mocniej), uderzenie ostrzem w ścianę lub skałę,
pancerz samuraja i odbicia ożywionej broni od skał zużywają ją. Gruba, mocna kreska wytrzymuje dłużej; długie, cienkie
i kanciaste ostrza pękają najszybciej. Poniżej 60% broń jest wyszczerbiona (−1 obrażeń), poniżej 30% pęknięta
(odłamany czubek: krótszy zasięg, bez krytyków), a przy zera rozpada się — do końca planszy walczysz kataną.
Napraw ją w Kuźni (F): rysunek wczyta się sam, a „Napraw” odnowi kredę.

## Struktura
- `js/levels.js` — plansze jako ASCII (legenda w nagłówku pliku; łatwe do edycji)
- `js/world.js` — kafle, kolizje, statystyki, drzewko umiejętności, XP
- `js/entities.js` — ninja, strażnik, łucznik, boss
- `js/bosses.js` — bossowie pośredni: Kapitan, Kunoichi, Samuraj
- `js/dialogue.js` — okrzyki wrogów, przyjazne NPC, drzewka dialogów i zadania
- `js/hazards.js` — pułapki otoczenia (głazy, kolce, wahadła, kładki, sidła, maski)
- `js/weapon.js` — Kuźnia Kredy: analiza rysunku, ożywiona broń
- `js/play.js` — scena rozgrywki, pauza, awans poziomu
- `js/menus.js` — tytuł, mapa-talia, karta ninja, kolekcja, wynik
- `js/ambient.js` — ruchome tło: chmury, ptaki, mgła, liście, trawa na wietrze
- `js/art.js` — cała grafika rysowana proceduralnie (czarno-biały szkic kredką, czerwony akcent)
- `js/util.js` — wejście, dźwięk (WebAudio), zapis
