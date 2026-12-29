/* Topo Chopper: één weetje per plek, getoond na een goede landing (en voorgelezen als dat aan staat).
   Elk weetje is opgezocht; de bron staat erachter. Sleutel = naam uit de itemlijst; Luxemburg is een land en een stad, Dom = Domtoren. */
'use strict';
const WEETJES={
 "IJsland":"In IJsland worden de meeste huizen verwarmd met heet water uit de grond.", // https://visiticeland.com/article/renewable-energy
 "Noorwegen":"In het noorden van Noorwegen gaat de zon in de zomer wekenlang niet onder.", // https://www.visitnorway.com/things-to-do/nature-attractions/midnight-sun/
 "Zweden":"In Zweden staat een hotel van ijs dat elke winter opnieuw wordt gebouwd.", // https://guide.michelin.com/en/article/travel/icehotel-sweden-the-circle-of-ice-the-hotel-that-melts-every-year
 "Finland":"In Finland is een wedstrijd waarbij mannen rennen met hun vrouw op de rug.", // https://www.euronews.com/2025/07/04/everything-you-need-to-know-about-the-wife-carrying-world-championship-in-finland
 "Rusland":"In Rusland ligt het Baikalmeer, het diepste meer van de wereld.", // https://whc.unesco.org/en/list/754/video
 "Polen":"In een zoutmijn in Polen hebben mijnwerkers beelden van zout gemaakt.", // https://en.wikipedia.org/wiki/Wieliczka_Salt_Mine
 "Denemarken":"LEGO komt uit Denemarken en de naam betekent 'speel goed'.", // https://www.lego.com/en-us/aboutus/lego-history
 "Duitsland":"Gummibeertjes zijn bedacht door een snoepmaker uit Duitsland.", // https://www.smithsonianmag.com/history/the-colorful-history-of-haribo-goldbears-the-worlds-first-gummy-bears-180980094/
 "België":"De saxofoon is bedacht door Adolphe Sax, een uitvinder uit België.", // https://en.wikipedia.org/wiki/Adolphe_Sax
 "Verenigd Koninkrijk":"Op postzegels van het Verenigd Koninkrijk staat de naam van het land niet.", // https://www.postalmuseum.org/?p=68413
 "Ierland":"In Ierland leven geen slangen in het wild.", // https://www.nationalgeographic.com/animals/article/140315-saint-patricks-day-2014-snakes-ireland-nation
 "Frankrijk":"De Eiffeltoren in Frankrijk wordt een heel klein beetje groter als het warm is.", // https://www.toureiffel.paris/en/news/history-and-culture/why-does-eiffel-tower-change-size
 "Zwitserland":"De vlag van Zwitserland is vierkant, en dat is heel bijzonder voor een vlag.", // https://www.aboutswitzerland.eda.admin.ch/en/swiss-flag
 "Oostenrijk":"In Oostenrijk maakt één familie al meer dan honderd jaar sneeuwbollen.", // https://www.austria.info/en/culture/winter-and-the-arts/snowglobes-from-austria
 "Portugal":"In Portugal groeien veel kurkeiken: van hun schors wordt kurk gemaakt.", // https://www.voanews.com/a/portugal-looks-to-put-new-twist-on-cork-industry-/7810370.html
 "Spanje":"Het volkslied van Spanje heeft geen woorden, dus niemand hoeft tekst te leren.", // https://classicfm.com/discover-music/periods-genres/national-anthems/spanish-national-anthem-no-words
 "Italië":"De toren van Pisa in Italië werd al scheef toen hij nog niet af was.", // https://en.wikipedia.org/wiki/Leaning_Tower_of_Pisa
 "Griekenland":"De eerste Olympische Spelen waren heel lang geleden in Griekenland.", // https://www.olympics.com/ioc/ancient-olympic-games/history
 "Nederland":"In Nederland zijn er meer fietsen dan mensen.", // https://www.unep.org/en/news-and-stories/story/fridayfact-netherlands-home-more-bicycles-people
 "Luxemburg|land":"In het land Luxemburg kun je 'moien' zeggen als je iemand groet.", // https://luxembourg.public.lu/en/society-and-culture/languages/introduction-luxembourgish.html
 "Estland":"In Estland is een sport bedacht waarbij je met een schommel over de kop gaat.", // https://www.visitestonia.com/en/why-estonia/kiiking-a-wild-sport-invented-in-estonia
 "Letland":"In Letland dragen mensen bij het zomerfeest kransen van bloemen en bladeren.", // https://www.latvia.travel/en/summer-solstice-celebrations
 "Litouwen":"Aan de kust van Litouwen zoeken mensen na een storm naar barnsteen.", // https://www.etnocentras.lt/amber-hunting-on-the-coast-of-lithuania/
 "Tsjechië":"Het suikerklontje is uitgevonden in Tsjechië.", // https://www.dacice.cz/introduction/world-primacy/
 "Slowakije":"In een dorp in Slowakije zijn de houten huizen versierd met witte patronen.", // https://en.wikipedia.org/wiki/%C4%8Ci%C4%8Dmany
 "Hongarije":"De Rubiks kubus is bedacht door een man uit Hongarije.", // https://lemelson.mit.edu/resources/erno-rubik
 "Slovenië":"In grotten in Slovenië leeft een dier dat jaren zonder eten kan.", // https://www.postojnska-jama.eu/en/wonderland-stories/baby-dragons-secret-stories/
 "Schotland":"Het nationale dier van Schotland is een fabeldier: de eenhoorn.", // https://www.nts.org.uk/stories/the-unicorn-scotlands-national-animal
 "Engeland":"In Engeland zijn in 1863 de officiële regels van het voetbal opgeschreven.", // https://inside.fifa.com/news/london-s-football-history-laws-of-the-game-2902981
 "Noord-Ierland":"In Noord-Ierland staan duizenden stenen zuilen die door vulkanen zijn gemaakt.", // https://unesco.org.uk/our-sites/world-heritage-sites/giants-causeway-and-causeway-coast
 "Wales":"Op de vlag van Wales staat een grote rode draak.", // https://www.flaginstitute.org/wp/flags/wales-flag/
 "Scandinavië":"Alle landen van Scandinavië hebben een kruis in hun vlag.", // https://www.lifeinnorway.net/scandinavian-flags/
 "Oslo":"In Oslo mag je gewoon over het dak van het operagebouw lopen.", // https://www.visitnorway.com/places-to-go/eastern-norway/oslo/oslo-opera-house/?lang=uk
 "Stockholm":"Stockholm is gebouwd op veertien eilanden.", // https://www.visitstockholm.com/islands-of-possibilities/
 "Helsinki":"In Helsinki staat een kerk die in een grote rots is uitgehakt.", // https://myhelsinki.fi/en/see-and-do/sights/temppeliaukio-church
 "Moskou":"In sommige metrostations van Moskou hangen enorme kroonluchters.", // https://www.rbth.com/travel/332729-moscow-metro-chandeliers
 "Warschau":"Op het wapen van Warschau staat een zeemeermin.", // https://en.wikipedia.org/wiki/Coat_of_arms_of_Warsaw
 "Kopenhagen":"In Kopenhagen zit de kleine zeemeermin uit het sprookje op een steen in het water.", // https://www.visitcopenhagen.com/copenhagen/planning/the-little-mermaid-gdk586951
 "Berlijn":"Hoog in de tv-toren van Berlijn zit een restaurant dat langzaam ronddraait.", // https://www.visitberlin.de/en/berlin-television-tower
 "Brussel":"Het Atomium in Brussel heeft negen bollen en lijkt op een reusachtig ijzerkristal.", // https://www.brussels.be/atomium
 "Londen":"Big Ben in Londen is eigenlijk de naam van de grote bel in de toren.", // https://history.com/articles/how-did-big-ben-get-its-name
 "Dublin":"Voor een brug in Dublin moest je vroeger een halve penny betalen.", // https://en.wikipedia.org/wiki/Ha%27penny_Bridge
 "Parijs":"Als het warm is, wordt de Eiffeltoren in Parijs een klein beetje hoger.", // https://www.toureiffel.paris/en/news/history-and-culture/why-does-eiffel-tower-change-size
 "Bern":"Midden in Bern wonen echte beren in een park aan de rivier.", // https://tierpark-bern.ch/en/bearpark/
 "Wenen":"In Wenen vind je de oudste dierentuin ter wereld, uit 1752.", // https://www.guinnessworldrecords.com/world-records/93373-oldest-continuously-operating-zoo
 "Lissabon":"In Lissabon rijden kleine gele trams de steile heuvels op.", // https://visitlisboa.com/en/places/no-28-tram
 "Madrid":"In Madrid staat een beeld van een beer die vruchten uit een boom wil pakken.", // https://en.wikipedia.org/wiki/Statue_of_the_Bear_and_the_Strawberry_Tree
 "Rome":"Midden in Rome ligt het kleinste land ter wereld: Vaticaanstad.", // https://classroom.ricksteves.com/videos/the-vatican-city-a-tiny-country-with-a-billion-citizens
 "Athene":"Athene is genoemd naar Athena, een godin uit oude Griekse verhalen.", // https://greekreporter.com/2026/06/14/athens-name-greece/
 "Luxemburg|stad":"Onder de stad Luxemburg liggen kilometers lange geheimzinnige gangen.", // https://www.luxembourg-city.com/en/things-to-do/sights/underground
 "Praag":"Op een heel oude klok in Praag luidt een skelet een bel.", // https://www.visitczechia.com/en-US/Things-to-Do/Places/Landmarks/Urban-architecture/c-prague-astronomical-clock
 "Bratislava":"In Bratislava kijkt een bronzen man uit een put in de straat.", // https://www.visitbratislava.com/sights-attractions/cumil-statue/
 "Budapest":"In Budapest is een spoorlijn waar kinderen van 10 tot 14 jaar werken.", // https://www.budapest.com/en/news/all-aboard-the-worlds-longest-children-operated-railway
 "Genève":"In Genève spuit een fontein het water 140 meter hoog.", // https://www.geneve.com/en/see-do/attractions/the-jet-deau
 "Basel":"In Basel varen veerboten zonder motor: de stroom van de Rijn duwt ze.", // https://www.basel.com/en/attractions/ferries-1c2b0d1624
 "Innsbruck":"In Innsbruck is een dakje met 2657 vergulde tegels van koper.", // https://www.innsbruck.info/en/sightseeing/i/golden-roof.html
 "Auschwitz":"In kamp Auschwitz zijn in de Tweede Wereldoorlog heel veel mensen vermoord, vooral Joden. Nu herdenken we hen daar.", // https://www.auschwitz.org/en/press/basic-information-on-auschwitz/
 "Glasgow":"De metro van Glasgow rijdt steeds hetzelfde rondje.", // https://en.wikipedia.org/wiki/Glasgow_subway
 "Liverpool":"In Liverpool staan twee reusachtige koperen fabelvogels op een gebouw.", // https://en.wikipedia.org/wiki/Liver_Building
 "Antwerpen":"De dierentuin van Antwerpen ligt vlak naast het grote treinstation.", // https://en.wikipedia.org/wiki/Antwerp_Zoo
 "Keulen":"Het duurde meer dan 600 jaar voordat de Dom van Keulen klaar was.", // https://cologne-tourism.com/see-experience/cologne-cathedral/history
 "Hamburg":"In Hamburg is een miniatuurwereld waar zelfs kleine vliegtuigjes opstijgen.", // https://www.cbsnews.com/news/all-aboard-the-worlds-biggest-model-train-collection/
 "München":"In de toren van het stadhuis van München dansen poppen op klokkenmuziek.", // https://www.muenchen.de/en/sights/glockenspiel
 "Bordeaux":"In Bordeaux ligt een plein met een laagje water dat werkt als een spiegel.", // https://en.wikipedia.org/wiki/Miroir_d%27eau
 "Lyon":"In Lyon kun je via doorgangen dwars door huizen naar een andere straat lopen.", // https://en.visiterlyon.com/discover/heritage-unesco/lyon-s-traboules-and-courtyards
 "Marseille":"In Marseille maken ze al honderden jaren zeep van plantaardige olie.", // https://en.wikipedia.org/wiki/Marseille_soap
 "Calais":"In Calais loopt een grote mechanische draak waar mensen op kunnen meerijden.", // https://compagniedudragon.com/en/decouvrir/le-dragon-de-calais
 "Straatsburg":"In de kathedraal van Straatsburg staat een klok met een mechanische haan die kraait.", // https://en.wikipedia.org/wiki/Strasbourg_astronomical_clock
 "Frankfurt":"In een museum in Frankfurt zie je een T. rex, een Triceratops en andere dino's.", // https://museumfrankfurt.senckenberg.de/en/exhibition/permanent-exhibitions/dinosaurs-unlimited/
 "Sint-Petersburg":"In Sint-Petersburg gaan bruggen in de zomer 's nachts open voor grote schepen.", // https://russiable.com/drawbridges-st-petersburg-schedules/
 "Reykjavik":"De naam Reykjavik betekent rookbaai, door de damp van warme bronnen.", // https://www.etymonline.com/word/reykjavik
 "Bergen":"In Bergen brengt een treintje je vanuit het centrum zo een berg op.", // https://floyen.no/en/floibanen/about-floibanen
 "Göteborg":"Nederlanders hielpen lang geleden om de stad Göteborg te bouwen.", // https://en.wikipedia.org/wiki/Gothenburg
 "Tallinn":"Rond het oude centrum van Tallinn staan nog 26 torens van de stadsmuur.", // https://visitestonia.com/en/tallinns-city-wall
 "Riga":"In Riga staan twee katten van koper met een bolle rug op het dak van een huis.", // https://www.liveriga.com/en/3177-cat-house
 "Vilnius":"Een wijk in Vilnius heeft een eigen regel: een hond mag een hond zijn.", // https://en.wikipedia.org/wiki/U%C5%BEupis
 "Dom":"De Domtoren in Utrecht is de hoogste kerktoren van Nederland en heeft 465 treden.", // https://en.wikipedia.org/wiki/Dom_Tower_of_Utrecht
 "Atlantische Oceaan":"De Atlantische Oceaan wordt elk jaar een paar centimeter breder.", // https://www.snexplores.org/article/upwelling-rock-beneath-atlantic-ocean-may-drive-continents-apart
 "Noordzee":"Waar nu de Noordzee is, liepen in de ijstijd mammoeten over het land.", // https://ecomare.nl/verdiep/blog/het-verleden-van-de-noordzee
 "Oostzee":"Aan de Oostzee spoelt barnsteen aan: hars van bomen van miljoenen jaren oud.", // https://europe.oceana.org/blog/baltic-amber
 "Middellandse Zee":"De Middellandse Zee heet zo omdat ze midden tussen het land ligt.", // https://www.etymonline.com/word/mediterranean
 "Zwarte Zee":"Diep in de Zwarte Zee ligt een scheepswrak van ongeveer 2400 jaar oud.", // https://www.npr.org/2018/10/23/659808976/oldest-intact-shipwreck-known-to-mankind-found-in-depths-of-black-sea
 "Rijn":"De Rijn begint hoog in de bergen van Zwitserland, bij een klein meer.", // https://en.wikipedia.org/wiki/Tomasee
 "Donau":"De Donau stroomt door vier hoofdsteden, zoals Wenen en Budapest.", // https://worldatlas.com/articles/which-river-passes-through-most-national-capital-cities.html
 "Rhône":"De Rhône begint bij een gletsjer: een dikke rivier van ijs in de Alpen.", // https://science.nasa.gov/earth/earth-observatory/the-rhone-river-in-geneva-144296
 "Elbe":"In Hamburg kun je door een tunnel onder de Elbe door lopen.", // https://www.hamburg.com/visitors/sights/architecture/old-elbe-tunnel-19380
 "Het Kanaal":"Onder de bodem van Het Kanaal rijden treinen van Frankrijk naar Engeland.", // https://www.leshuttle.com/nl-nl/ontdekken/waarom-leshuttle/bouwen/de-kanaal-tunnel
 "Theems":"In de Theems leven zeehonden en zelfs zeepaardjes.", // https://nhm.ac.uk/discover/news/2021/november/sharks-seahorses-and-seals-found-in-river-thames-first-health-check.html
 "Schelde":"In de Schelde merk je eb en vloed tot in Gent, ver van de zee.", // https://publicaties.vlaanderen.be/view-file/9591
 "Maas":"De mosasaurus, een reusachtig zeereptiel, is genoemd naar de Maas.", // https://en.wikipedia.org/wiki/Mosasaurus
 "Seine":"Langs de Seine in Parijs verkopen mensen oude boeken uit groene kisten.", // https://en.wikipedia.org/wiki/Bouquinistes
 "Noordelijke IJszee":"De Noordelijke IJszee is de kleinste oceaan van de wereld.", // https://oceanservice.noaa.gov/facts/smallestocean.html
 "Pyreneeën":"Midden in de Pyreneeën ligt een heel klein land: Andorra.", // https://en.wikipedia.org/wiki/Andorra
 "Alpen":"Hoog in de Alpen zijn resten van zeedieren gevonden, want daar was ooit zee.", // https://earth.com/news/massive-marine-ichthyosaur-fossils-found-high-in-the-alps
 "Oeralgebergte":"Het Oeralgebergte ligt op de grens van twee werelddelen: Europa en Azië.", // https://en.wikipedia.org/wiki/Urals
 "Kaukasus":"In de Kaukasus spreken mensen tientallen verschillende talen.", // https://mg.co.za/article/2007-04-11-russian-mountains-cradle-hoard-of-ancient-languages
 "Ardennen":"In de Ardennen verdwijnt de rivier de Lesse onder de grond, in een grot.", // https://en.wikipedia.org/wiki/Lesse
 "Ruhrgebied":"In het Ruhrgebied kun je duiken in een oude gastank vol water.", // https://www.ruhr-tourismus.de/en/poi/landschaftspark-duisburg-nord/
 "Tirol":"In Tirol staat een reus met een waterval uit zijn mond.", // https://www.austria.info/nl-nl/bestemmingen/swarovski-kristalwerelden/
 "Vlaanderen":"Op de gele vlag van Vlaanderen staat een zwarte leeuw.", // https://en.wikipedia.org/wiki/Flemish_flag
 "Wallonië":"Op de gele vlag van Wallonië staat een rode haan.", // https://en.wikipedia.org/wiki/Flag_of_Wallonia
 "Normandië":"Normandië is genoemd naar de Noormannen: de Vikingen uit het noorden.", // https://en.normandie-tourisme.fr/the-normans-a-millennium-of-history/
 "Bretagne":"In Bretagne staan duizenden grote stenen in rijen, al sinds de steentijd.", // https://www.france.fr/de/artikel/steinreihen-carnac
 "Noordkaap":"Op de Noordkaap gaat de zon in juni de hele maand niet onder.", // https://arcticnorway.com/discover/highlights/midnight-sun/
 "Lapland":"In Lapland staat er soms een kudde rendieren midden op de weg.", // https://www.visitfinland.com/en/articles/where-can-I-see-a-reindeer/
 "Jutland":"LEGO komt uit Jutland: het begon daar in het plaatsje Billund.", // https://en.wikipedia.org/wiki/Billund,_Denmark
};
