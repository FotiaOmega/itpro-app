import {normalized} from './model';
import type {Tongue} from './tongues';

// Le vocabulaire du chantier et de l'atelier, en allemand puis en anglais. Une ligne : le français, l'allemand, l'anglais.
// Toutes les prestations proposées par les métiers y sont, et un test le vérifie. Une expression absente reste à écrire : rien ne se devine.
// Relu par une machine, pas encore par un traducteur : « docs/lancement.md » le rappelle.
const services=`
Pose de carrelage au sol|Bodenfliesen verlegen|Floor tiling
Pose de faïence murale|Wandfliesen verlegen|Wall tiling
Carrelage et étanchéité de douche|Dusche abdichten und fliesen|Shower waterproofing and tiling
Dépose d’un ancien carrelage|Alte Fliesen entfernen|Removal of old tiles
Ragréage ou chape|Ausgleichsmasse oder Estrich|Self-levelling compound or screed
Réfection des joints|Fugen erneuern|Regrouting
Réparation de charpente|Dachstuhl reparieren|Roof timber repair
Traitement du bois|Holzbehandlung|Timber treatment
Pose de charpente|Dachstuhl errichten|Roof timber installation
Surélévation en ossature bois|Aufstockung in Holzrahmenbauweise|Timber-frame additional storey
Pose de gouttières en zinc|Zinkdachrinnen montieren|Zinc gutter installation
Zinguerie (noue, rive, cheminée)|Spenglerarbeiten (Kehle, Ortgang, Kamin)|Zinc work (valley, verge, chimney)
Entretien annuel de chaudière|Jährliche Wartung des Heizkessels|Annual boiler service
Dépannage de chauffage|Heizung instand setzen|Heating repair
Remplacement d’un radiateur|Heizkörper austauschen|Radiator replacement
Désembouage du circuit|Heizkreis spülen und entschlammen|Heating system flush
Remplacement d’un circulateur|Umwälzpumpe austauschen|Circulation pump replacement
Entretien de pompe à chaleur|Wartung der Wärmepumpe|Heat pump service
Entretien de climatisation|Wartung der Klimaanlage|Air conditioning service
Dépannage de climatisation|Klimaanlage instand setzen|Air conditioning repair
Pose d’une climatisation monosplit|Single-Split-Klimaanlage montieren|Single-split air conditioner installation
Pose d’une climatisation multisplit|Multi-Split-Klimaanlage montieren|Multi-split air conditioner installation
Mise en service|Inbetriebnahme|Commissioning
Recherche de fuite et recharge de gaz|Lecksuche und Kältemittel nachfüllen|Leak detection and refrigerant recharge
Recherche et réparation de fuite|Leck suchen und reparieren|Leak detection and repair
Remplacement de tuiles ou d’ardoises|Dachziegel oder Schieferplatten austauschen|Tile or slate replacement
Nettoyage et démoussage de toiture|Dach reinigen und entmoosen|Roof cleaning and moss removal
Nettoyage des gouttières|Dachrinnen reinigen|Gutter cleaning
Remplacement des gouttières|Dachrinnen austauschen|Gutter replacement
Pose d’une fenêtre de toit|Dachfenster einbauen|Roof window installation
Prise de mesures et conception|Aufmaß und Planung|Measuring and design
Pose d’une cuisine|Küche montieren|Kitchen installation
Pose d’un plan de travail|Arbeitsplatte montieren|Worktop installation
Pose d’une crédence|Küchenrückwand montieren|Splashback installation
Raccordement de l’électroménager|Haushaltsgeräte anschließen|Appliance connection
Dressing ou rangement sur mesure|Ankleide oder Stauraum nach Maß|Made-to-measure wardrobe or storage
Dépannage électrique|Elektrische Störung beheben|Electrical repair
Remplacement d’une prise ou d’un interrupteur|Steckdose oder Schalter austauschen|Socket or switch replacement
Pose d’un luminaire|Leuchte montieren|Light fitting installation
Remplacement du tableau électrique|Sicherungskasten austauschen|Consumer unit replacement
Ajout d’un circuit|Stromkreis ergänzen|Additional circuit
Mise en sécurité de l’installation|Anlage sicher machen|Making the installation safe
Ravalement de façade|Fassade renovieren|Façade renovation
Nettoyage de façade|Fassade reinigen|Façade cleaning
Réparation de fissures|Risse reparieren|Crack repair
Enduit de façade|Fassade verputzen|Façade rendering
Peinture de façade|Fassade streichen|Façade painting
Isolation thermique par l’extérieur|Außenwanddämmung|External wall insulation
Construction d’un mur ou d’un muret|Mauer oder kleine Mauer errichten|Wall or low wall construction
Dalle en béton|Betonplatte|Concrete slab
Ouverture dans un mur porteur|Durchbruch in tragender Wand|Opening in a load-bearing wall
Reprise de fissures|Risse sanieren|Crack repair
Enduit ou crépi|Putz auftragen|Rendering
Extension de maison|Hausanbau|House extension
Pose d’une porte intérieure|Innentür einbauen|Interior door installation
Remplacement d’une fenêtre|Fenster austauschen|Window replacement
Pose de volets|Fensterläden montieren|Shutter installation
Placard ou dressing sur mesure|Einbauschrank oder Ankleide nach Maß|Made-to-measure cupboard or wardrobe
Pose de parquet|Parkett verlegen|Parquet flooring
Pose ou réparation d’un escalier|Treppe einbauen oder reparieren|Staircase installation or repair
Garde-corps ou rampe sur mesure|Geländer oder Handlauf nach Maß|Made-to-measure railing or handrail
Escalier métallique|Metalltreppe|Metal staircase
Portail sur mesure|Tor nach Maß|Made-to-measure gate
Verrière|Glastrennwand|Glazed partition
Grille de sécurité|Sicherheitsgitter|Security grille
Soudure et réparation|Schweißen und reparieren|Welding and repair
Ponçage et vitrification de parquet|Parkett schleifen und versiegeln|Parquet sanding and sealing
Pose de sol souple|Elastischen Bodenbelag verlegen|Vinyl or linoleum flooring
Pose de moquette|Teppichboden verlegen|Carpet laying
Ragréage|Boden ausgleichen|Floor levelling
Pose de plinthes|Sockelleisten anbringen|Skirting board installation
Peinture des murs|Wände streichen|Wall painting
Peinture d’un plafond|Decke streichen|Ceiling painting
Peinture des boiseries|Holzwerk streichen|Woodwork painting
Pose de papier peint|Tapezieren|Wallpapering
Préparation des murs|Wände vorbereiten|Wall preparation
Pose d’une cloison|Trennwand errichten|Partition wall installation
Pose d’un faux plafond|Abgehängte Decke montieren|Suspended ceiling installation
Doublage et isolation des murs|Wände verkleiden und dämmen|Wall lining and insulation
Isolation phonique|Schalldämmung|Soundproofing
Bandes et enduits|Fugen spachteln und verputzen|Jointing and plastering
Réparation d’un mur ou d’un plafond|Wand oder Decke reparieren|Wall or ceiling repair
Débouchage|Verstopfung beseitigen|Unblocking
Remplacement d’un robinet|Wasserhahn austauschen|Tap replacement
Réparation ou remplacement de WC|WC reparieren oder austauschen|Toilet repair or replacement
Remplacement d’un chauffe-eau|Warmwasserbereiter austauschen|Water heater replacement
Pose d’un lavabo ou d’un évier|Waschbecken oder Spüle montieren|Washbasin or sink installation
Pose de volets roulants|Rollläden montieren|Roller shutter installation
Motorisation d’un volet roulant|Rollladen mit Motor ausstatten|Roller shutter motorisation
Réparation d’un volet roulant|Rollladen reparieren|Roller shutter repair
Pose d’un store banne|Markise montieren|Awning installation
Remplacement d’une toile de store|Markisentuch austauschen|Awning fabric replacement
Ouverture de porte claquée|Zugefallene Tür öffnen|Opening a door that has slammed shut
Ouverture de porte verrouillée|Verschlossene Tür öffnen|Opening a locked door
Remplacement d’un cylindre|Schließzylinder austauschen|Lock cylinder replacement
Remplacement d’une serrure|Schloss austauschen|Lock replacement
Blindage de porte|Tür mit Einbruchschutz verstärken|Door reinforcement
Mise en sécurité après effraction|Sicherung nach einem Einbruch|Securing after a break-in
Terrassement|Erdarbeiten|Earthworks
Creusement de tranchées|Gräben ausheben|Trench digging
Pose d’un assainissement individuel|Kleinkläranlage einbauen|Septic system installation
Raccordement au tout-à-l’égout|Anschluss an die Kanalisation|Connection to the main sewer
Drainage|Drainage|Drainage
Aménagement d’une allée ou d’une cour|Zufahrt oder Hof anlegen|Driveway or yard surfacing
Remplacement d’une vitre cassée|Zerbrochene Scheibe austauschen|Broken pane replacement
Remplacement d’un double vitrage|Doppelverglasung austauschen|Double glazing replacement
Mise en sécurité après un bris de vitre|Sicherung nach einem Glasbruch|Securing after broken glass
Remplacement d’une vitrine|Schaufenster austauschen|Shop window replacement
Pose d’un miroir ou d’une crédence|Spiegel oder Küchenrückwand montieren|Mirror or splashback installation
Pose d’une paroi de douche|Duschwand montieren|Shower screen installation
Débosselage sans peinture|Dellen ohne Lackieren entfernen|Paintless dent removal
Réparation d’impacts de grêle|Hagelschäden reparieren|Hail damage repair
Réparation d’une rayure|Kratzer reparieren|Scratch repair
Réparation d’un pare-chocs|Stoßfänger reparieren|Bumper repair
Remplacement d’un élément de carrosserie|Karosserieteil austauschen|Body panel replacement
Peinture de carrosserie|Karosserie lackieren|Vehicle paintwork
Vidange et révision|Ölwechsel und Inspektion|Oil change and service
Remplacement des plaquettes de frein|Bremsbeläge austauschen|Brake pad replacement
Remplacement de la batterie|Batterie austauschen|Battery replacement
Diagnostic électronique|Elektronische Fehlerdiagnose|Electronic diagnostics
Remplacement de la courroie de distribution|Zahnriemen austauschen|Timing belt replacement
Remplacement de l’embrayage|Kupplung austauschen|Clutch replacement
Remplacement du kit chaîne|Kettensatz austauschen|Chain kit replacement
Remplacement des pneus|Reifen austauschen|Tyre replacement
Remplacement de la courroie de transmission|Antriebsriemen austauschen|Drive belt replacement
Montage et équilibrage de pneus|Reifen montieren und auswuchten|Tyre fitting and balancing
Réparation d’une crevaison|Reifenpanne reparieren|Puncture repair
Permutation des roues été et hiver|Sommer- und Winterräder wechseln|Summer and winter wheel change
Équilibrage des roues|Räder auswuchten|Wheel balancing
Remplacement d’une valve|Ventil austauschen|Valve replacement
Contrôle de l’usure et de la pression|Verschleiß und Reifendruck prüfen|Wear and pressure check
Nettoyage intérieur|Innenreinigung|Interior cleaning
Lavage et décontamination de la carrosserie|Karosserie waschen und dekontaminieren|Bodywork wash and decontamination
Polissage de la carrosserie|Karosserie polieren|Bodywork polishing
Protection céramique|Keramikversiegelung|Ceramic coating
Rénovation des phares|Scheinwerfer aufbereiten|Headlight restoration
Nettoyage et protection du cuir|Leder reinigen und pflegen|Leather cleaning and protection
Passage au banc de puissance|Leistungsmessung auf dem Prüfstand|Dyno run
Reprogrammation du calculateur|Motorsteuergerät neu programmieren|ECU remapping
Diagnostic du moteur|Motordiagnose|Engine diagnostics
Réfection de culasse|Zylinderkopf überholen|Cylinder head overhaul
Réfection complète du moteur|Motor komplett überholen|Full engine rebuild
Préparation pour la compétition|Vorbereitung für den Rennsport|Race preparation
Révision complète|Komplette Inspektion|Full service
Réglage des freins|Bremsen einstellen|Brake adjustment
Réglage des vitesses|Schaltung einstellen|Gear adjustment
Dévoilage d’une roue|Laufrad zentrieren|Wheel truing
Diagnostic de la batterie ou du moteur|Diagnose von Akku oder Motor|Battery or motor diagnostics
Remplacement d’un pare-brise|Windschutzscheibe austauschen|Windscreen replacement
Réparation d’un impact|Steinschlag reparieren|Stone chip repair
Calibrage de la caméra du pare-brise|Frontkamera kalibrieren|Windscreen camera calibration
Pose d’un covering|Fahrzeugfolierung|Vehicle wrapping
Pose d’un film de protection (PPF)|Lackschutzfolie anbringen (PPF)|Paint protection film (PPF)
Film teinté sur les vitres arrière|Tönungsfolie auf den hinteren Scheiben|Tinted film on the rear windows
Pose d’une antenne TNT|DVB-T-Antenne montieren|Digital TV aerial installation
Pose ou réglage d’une parabole|Satellitenschüssel montieren oder ausrichten|Satellite dish installation or alignment
Dépannage de la réception TV|TV-Empfang instand setzen|TV reception repair
Ajout d’une prise TV ou réseau|TV- oder Netzwerkdose ergänzen|Additional TV or network socket
Câblage d’un réseau informatique|Netzwerkverkabelung|Network cabling
Installation de bornes Wi-Fi|WLAN-Zugangspunkte installieren|Wi-Fi access point installation
Pose d’une alarme|Alarmanlage montieren|Alarm installation
Pose de caméras|Kameras montieren|Camera installation
Pose d’un interphone ou d’un visiophone|Türsprechanlage oder Videosprechanlage montieren|Intercom or video entry installation
Pose d’un contrôle d’accès|Zutrittskontrolle montieren|Access control installation
Maintenance du système|Wartung der Anlage|System maintenance
Dépannage du système|Anlage instand setzen|System repair
Étude et visite technique|Planung und Besichtigung vor Ort|Site survey and design
Pose d’une borne de recharge|Ladestation montieren|EV charging point installation
Pose d’une prise renforcée|Verstärkte Steckdose montieren|Heavy-duty EV socket installation
Installation en copropriété|Installation in einer Eigentümergemeinschaft|Installation in a shared building
Entretien d’une borne|Wartung der Ladestation|Charging point service
Dépannage d’une borne|Ladestation instand setzen|Charging point repair
Pose de panneaux solaires|Solarmodule montieren|Solar panel installation
Remplacement d’un onduleur|Wechselrichter austauschen|Inverter replacement
Pose d’une batterie de stockage|Batteriespeicher montieren|Storage battery installation
Entretien de l’installation|Wartung der Anlage|System service
Recherche de panne|Fehlersuche|Fault finding
Pose d’un portail|Tor montieren|Gate installation
Motorisation d’un portail|Tor mit Antrieb ausstatten|Gate motorisation
Motorisation d’une porte de garage|Garagentor mit Antrieb ausstatten|Garage door motorisation
Dépannage d’un automatisme|Torantrieb instand setzen|Automatic gate repair
Remplacement d’un moteur|Motor austauschen|Motor replacement
Programmation de télécommandes|Fernbedienungen programmieren|Remote control programming
Étude du projet|Projektplanung|Project design
Installation d’un système domotique|Smart-Home-System installieren|Smart home installation
Programmation de scénarios|Szenarien programmieren|Scenario programming
Commande de l’éclairage et des volets|Steuerung von Licht und Rollläden|Lighting and shutter control
Commande du chauffage|Heizungssteuerung|Heating control
Dépannage à distance|Fernwartung|Remote support
Débouchage d’une canalisation|Verstopftes Abwasserrohr freimachen|Drain unblocking
Débouchage de WC|Verstopftes WC freimachen|Toilet unblocking
Curage à haute pression|Hochdruckspülung|High-pressure drain cleaning
Inspection par caméra|Kamerainspektion|Camera inspection
Nettoyage d’un bac à graisse|Fettabscheider reinigen|Grease trap cleaning
Entretien des canalisations|Wartung der Abwasserrohre|Drain maintenance
Dératisation|Rattenbekämpfung|Rat control
Traitement des punaises de lit|Bettwanzenbekämpfung|Bed bug treatment
Traitement des cafards|Schabenbekämpfung|Cockroach treatment
Destruction d’un nid de guêpes ou de frelons|Wespen- oder Hornissennest entfernen|Wasp or hornet nest removal
Désinfection d’un local|Räume desinfizieren|Premises disinfection
Visite de contrôle|Kontrollbesuch|Follow-up visit
Nettoyage de fin de chantier|Bauendreinigung|Post-construction cleaning
Entretien de bureaux|Büroreinigung|Office cleaning
Entretien de parties communes|Reinigung der Gemeinschaftsflächen|Communal area cleaning
Nettoyage de vitres|Fensterreinigung|Window cleaning
Nettoyage d’un commerce|Reinigung eines Geschäfts|Shop cleaning
Remise en état d’un local|Grundreinigung von Räumen|Deep cleaning of premises
Nettoyage d’un canapé|Sofa reinigen|Sofa cleaning
Nettoyage d’un matelas|Matratze reinigen|Mattress cleaning
Nettoyage d’un tapis|Teppich reinigen|Rug cleaning
Nettoyage de moquette|Teppichboden reinigen|Carpet cleaning
Nettoyage de fauteuils ou de chaises|Sessel oder Stühle reinigen|Armchair or chair cleaning
Détachage|Fleckenentfernung|Stain removal
Traitement hydrofuge|Imprägnierung|Water-repellent treatment
Nettoyage de terrasse|Terrasse reinigen|Terrace cleaning
Nettoyage de panneaux solaires|Solarmodule reinigen|Solar panel cleaning
Ramonage de cheminée|Kamin kehren|Chimney sweeping
Ramonage d’insert ou de poêle à bois|Kamineinsatz oder Holzofen kehren|Wood stove or fireplace insert sweeping
Ramonage de poêle à granulés|Pelletofen kehren|Pellet stove sweeping
Débistrage|Glanzruß entfernen|Creosote removal
Tubage d’un conduit|Kaminrohr einziehen|Flue lining
Pose d’un chapeau de cheminée|Kaminabdeckung montieren|Chimney cowl installation
Élagage|Baumschnitt|Tree pruning
Abattage|Baumfällung|Tree felling
Démontage d’un arbre|Baum stückweise abtragen|Sectional tree removal
Dessouchage|Baumstumpf entfernen|Stump removal
Haubanage|Baumkrone mit Seilen sichern|Tree cabling
Broyage et évacuation des branches|Äste häckseln und abtransportieren|Branch chipping and removal
Installation d’un arrosage automatique|Automatische Bewässerung installieren|Automatic irrigation installation
Remise en route au printemps|Wiederinbetriebnahme im Frühjahr|Spring start-up
Mise en hivernage|Winterfest machen|Winterising
Réparation d’une fuite|Leck reparieren|Leak repair
Installation d’un robot tondeuse|Mähroboter installieren|Robotic mower installation
Entretien d’un robot tondeuse|Wartung des Mähroboters|Robotic mower service
Tonte de pelouse|Rasen mähen|Lawn mowing
Taille de haies|Hecken schneiden|Hedge trimming
Débroussaillage|Gestrüpp entfernen|Brush clearing
Désherbage et entretien des massifs|Unkraut jäten und Beete pflegen|Weeding and flower bed care
Plantation|Pflanzarbeiten|Planting
Création de gazon|Rasen anlegen|Lawn creation
Remise en service après l’hiver|Wiederinbetriebnahme nach dem Winter|Start-up after winter
Hivernage|Winterfest machen|Winterising
Nettoyage et traitement de l’eau|Reinigung und Wasserbehandlung|Cleaning and water treatment
Remplacement de la pompe ou du filtre|Pumpe oder Filter austauschen|Pump or filter replacement
Recherche de fuite|Lecksuche|Leak detection
Remplacement du liner|Poolfolie austauschen|Pool liner replacement
Pose d’une pergola|Pergola montieren|Pergola installation
Pose d’une clôture|Zaun montieren|Fence installation
Pose d’une terrasse en bois ou en composite|Terrasse aus Holz oder WPC verlegen|Timber or composite decking
Pose d’un carport|Carport montieren|Carport installation
Pose d’un portillon|Gartentür montieren|Garden gate installation
Rénovation d’une terrasse|Terrasse renovieren|Terrace renovation
Diagnostic|Diagnose|Diagnostics
Installation d’une box et du Wi-Fi|Router und WLAN einrichten|Router and Wi-Fi setup
Sauvegarde de données|Datensicherung|Data backup
Suppression de virus|Viren entfernen|Virus removal
Installation d’une imprimante|Drucker einrichten|Printer setup
Assistance à distance|Fernunterstützung|Remote assistance
Dépannage d’une machine|Maschine instand setzen|Machine repair
Maintenance préventive|Vorbeugende Wartung|Preventive maintenance
Remplacement d’un moteur électrique|Elektromotor austauschen|Electric motor replacement
Câblage d’une armoire électrique|Schaltschrank verdrahten|Control cabinet wiring
Réglage d’un variateur|Frequenzumrichter einstellen|Variable speed drive setup
Installation d’une machine|Maschine aufstellen|Machine installation
Dépannage d’une chambre froide|Kühlraum instand setzen|Cold room repair
Dépannage d’une vitrine réfrigérée|Kühlvitrine instand setzen|Refrigerated display repair
Contrôle d’étanchéité|Dichtheitsprüfung|Leak tightness check
Entretien préventif|Vorbeugende Wartung|Preventive service
Dépannage de matériel de cuisson|Kochgeräte instand setzen|Cooking equipment repair
Dépannage d’un lave-vaisselle professionnel|Gewerbespülmaschine instand setzen|Commercial dishwasher repair
Pose d’un vidéoprojecteur ou d’un écran|Beamer oder Leinwand montieren|Projector or screen installation
Installation d’un home cinéma|Heimkino installieren|Home cinema installation
Sonorisation d’un lieu|Beschallung eines Raums|Sound system installation
Équipement d’une salle de réunion|Ausstattung eines Besprechungsraums|Meeting room equipment
Réglage du son et de l’image|Ton und Bild einstellen|Sound and picture adjustment
Dépannage d’une installation|Anlage instand setzen|Installation repair
Diagnostic de panne|Fehlerdiagnose|Fault diagnosis
Réparation de lave-linge ou de sèche-linge|Waschmaschine oder Trockner reparieren|Washing machine or tumble dryer repair
Réparation de lave-vaisselle|Geschirrspüler reparieren|Dishwasher repair
Réparation de réfrigérateur ou de congélateur|Kühl- oder Gefrierschrank reparieren|Fridge or freezer repair
Réparation de four ou de plaque de cuisson|Backofen oder Kochfeld reparieren|Oven or hob repair
Remplacement d’une pièce|Ersatzteil einbauen|Part replacement
Révision d’une tondeuse|Rasenmäher warten|Lawn mower service
Révision d’un tracteur tondeuse|Rasentraktor warten|Ride-on mower service
Affûtage de chaînes ou de lames|Ketten oder Messer schärfen|Chain or blade sharpening
Nettoyage du carburateur|Vergaser reinigen|Carburettor cleaning
Remplacement d’un écran|Display austauschen|Screen replacement
Remplacement d’une batterie|Akku austauschen|Battery replacement
Remplacement du connecteur de charge|Ladebuchse austauschen|Charging port replacement
Désoxydation|Reinigung nach Wasserschaden|Liquid damage cleaning
Réparation d’une console|Spielkonsole reparieren|Games console repair
Réparation d’une manette|Controller reparieren|Controller repair
Ménage régulier|Regelmäßige Hausreinigung|Regular house cleaning
Grand ménage|Grundreinigung|Deep clean
Repassage|Bügeln|Ironing
Nettoyage des vitres|Fenster putzen|Window cleaning
Ménage après travaux|Reinigung nach Bauarbeiten|Cleaning after building work
Ménage avant état des lieux|Reinigung vor der Wohnungsübergabe|End-of-tenancy cleaning
Débarras d’une maison ou d’un appartement|Haus oder Wohnung entrümpeln|House or flat clearance
Débarras d’une cave ou d’un grenier|Keller oder Dachboden entrümpeln|Cellar or attic clearance
Débarras d’un garage ou d’un box|Garage oder Lagerraum entrümpeln|Garage or storage unit clearance
Débarras d’un local professionnel|Gewerberäume entrümpeln|Business premises clearance
Débarras après une succession|Haushaltsauflösung nach einem Erbfall|Estate clearance
Tri et évacuation des encombrants|Sperrmüll sortieren und abtransportieren|Bulky waste sorting and removal
Visite technique|Besichtigung vor Ort|Site visit
Déménagement|Umzug|Removal
Emballage et mise en cartons|Verpacken in Umzugskartons|Packing into boxes
Démontage et remontage de meubles|Möbel ab- und wieder aufbauen|Furniture dismantling and reassembly
Installation d’un monte-meuble|Möbelaufzug aufstellen|Furniture lift setup
Transport d’un piano ou d’un objet lourd|Klavier oder schweren Gegenstand transportieren|Piano or heavy item transport
Lavage de fenêtres|Fenster putzen|Window washing
Lavage de baies vitrées|Große Fensterfronten putzen|Patio door washing
Lavage d’une vitrine|Schaufenster putzen|Shop window washing
Lavage d’une véranda|Wintergarten reinigen|Conservatory cleaning
Lavage d’une verrière|Glasdach reinigen|Glass roof cleaning
Montage de meubles en kit|Möbel aufbauen|Flat-pack furniture assembly
Pose d’étagères ou de cadres|Regale oder Bilder aufhängen|Shelf or picture hanging
Pose de tringles et de rideaux|Gardinenstangen und Vorhänge anbringen|Curtain rail and curtain fitting
Remplacement d’ampoules|Glühbirnen austauschen|Light bulb replacement
Débouchage d’un évier|Verstopfte Spüle freimachen|Sink unblocking
Petites réparations|Kleine Reparaturen|Small repairs
Séance individuelle|Einzelstunde|Individual session
Séance en duo|Stunde zu zweit|Session for two
Séance en petit groupe|Stunde in kleiner Gruppe|Small group session
Cours en entreprise|Kurs im Unternehmen|On-site company class
Séance en visio|Stunde per Video|Video session
Programme personnalisé|Persönliches Programm|Personalised programme
Coupe femme|Damenhaarschnitt|Women’s haircut
Coupe homme|Herrenhaarschnitt|Men’s haircut
Coupe enfant|Kinderhaarschnitt|Children’s haircut
Brushing|Föhnen|Blow-dry
Coloration|Haarfärbung|Hair colouring
Mèches|Strähnchen|Highlights
Bilan de comportement|Verhaltensanalyse|Behaviour assessment
Cours individuel|Einzelunterricht|One-to-one lesson
Cours collectif|Gruppenunterricht|Group lesson
École du chiot|Welpenschule|Puppy school
Promenade éducative|Lernspaziergang|Training walk
Rappel et marche en laisse|Rückruf und Leinenführigkeit|Recall and lead walking
Épilation|Haarentfernung|Hair removal
Soin du visage|Gesichtsbehandlung|Facial
Manucure|Maniküre|Manicure
Beauté des pieds|Kosmetische Fußpflege|Cosmetic pedicure
Modelage du corps|Wohltuende Körperbehandlung|Relaxing body treatment
Rehaussement de cils|Wimpernlifting|Lash lift
Maquillage de mariée|Braut-Make-up|Bridal make-up
Essai avant le mariage|Probetermin vor der Hochzeit|Pre-wedding trial
Maquillage de soirée|Abend-Make-up|Evening make-up
Maquillage des invitées|Make-up für Hochzeitsgäste|Guest make-up
Maquillage pour une photo ou un film|Make-up für Foto oder Film|Make-up for photo or film
Cours d’auto-maquillage|Schminkkurs|Make-up lesson
Cours particulier|Privatunterricht|Private lesson
Aide aux devoirs|Hausaufgabenhilfe|Homework help
Préparation à un examen|Prüfungsvorbereitung|Exam preparation
Cours en petit groupe|Unterricht in kleiner Gruppe|Small group lesson
Stage pendant les vacances|Ferienkurs|Holiday course
Cours en visio|Unterricht per Video|Online lesson
Pose complète en gel|Komplette Gelmodellage|Full gel set
Remplissage|Auffüllen|Infill
Vernis semi-permanent|Gellack|Gel polish
Dépose|Entfernen|Removal
Décoration d’ongles (nail art)|Nageldesign (Nail Art)|Nail art
Extension au chablon|Verlängerung mit Schablone|Sculpted nail extension
Bain et séchage|Baden und Trocknen|Bath and dry
Tonte|Scheren|Clipping
Coupe aux ciseaux|Scherenschnitt|Scissor cut
Épilation du poil|Trimmen|Hand stripping
Démêlage|Entfilzen|Dematting
Coupe des griffes|Krallen schneiden|Nail trimming
Diagnostic ou audit|Analyse oder Audit|Assessment or audit
Accompagnement de projet|Projektbegleitung|Project support
Atelier de travail|Workshop|Workshop
Formation d’équipe|Teamschulung|Team training
Rapport et recommandations|Bericht und Empfehlungen|Report and recommendations
Point de suivi|Folgetermin|Follow-up meeting
Création d’un site vitrine|Website erstellen|Business website creation
Création d’une boutique en ligne|Onlineshop erstellen|Online shop creation
Refonte d’un site|Website überarbeiten|Website redesign
Maintenance d’un site|Website-Wartung|Website maintenance
Développement sur mesure|Individuelle Entwicklung|Custom development
Référencement naturel|Suchmaschinenoptimierung (SEO)|Search engine optimisation (SEO)
Formation en entreprise|Schulung im Unternehmen|In-company training
Formation individuelle|Einzelschulung|Individual training
Animation d’un atelier|Workshop leiten|Workshop facilitation
Évaluation des acquis|Lernstandsbewertung|Skills assessment
Formation à distance|Online-Schulung|Remote training
Conception d’un programme|Schulungsprogramm erstellen|Programme design
Audit des réseaux sociaux|Social-Media-Analyse|Social media audit
Stratégie éditoriale|Redaktionsstrategie|Editorial strategy
Calendrier de publication|Redaktionskalender|Publishing calendar
Création de contenus|Inhalte erstellen|Content creation
Animation et réponses aux messages|Community-Betreuung und Beantwortung von Nachrichten|Community management and replies
Rapport mensuel|Monatsbericht|Monthly report
Création d’un logo|Logo gestalten|Logo design
Identité visuelle|Corporate Design|Visual identity
Flyer ou affiche|Flyer oder Plakat|Flyer or poster
Brochure ou catalogue|Broschüre oder Katalog|Brochure or catalogue
Emballage d’un produit|Produktverpackung|Product packaging
Illustration|Illustration|Illustration
Reportage de mariage|Hochzeitsreportage|Wedding photography
Séance portrait|Porträtshooting|Portrait session
Photos d’entreprise|Unternehmensfotos|Corporate photography
Photos de produits|Produktfotos|Product photography
Photos d’un bien immobilier|Immobilienfotos|Property photography
Retouche ou album|Bildbearbeitung oder Fotoalbum|Retouching or album
Article de blog|Blogartikel|Blog article
Textes d’un site|Website-Texte|Website copy
Fiche produit|Produktbeschreibung|Product description
Lettre d’information|Newsletter|Newsletter
Livre blanc|Whitepaper|White paper
Relecture et correction|Korrektorat und Lektorat|Proofreading and editing
Traduction d’un document|Übersetzung eines Dokuments|Document translation
Traduction d’un site|Übersetzung einer Website|Website translation
Relecture d’une traduction|Revision einer Übersetzung|Translation review
Correction d’une traduction automatique|Nachbearbeitung einer Maschinenübersetzung|Machine translation post-editing
Sous-titrage|Untertitelung|Subtitling
Transcription|Transkription|Transcription
Film d’entreprise|Unternehmensfilm|Corporate film
Captation d’un événement|Veranstaltung filmen|Event filming
Interview filmée|Gefilmtes Interview|Filmed interview
Prise de vue par drone|Drohnenaufnahmen|Drone filming
Montage d’une vidéo|Videoschnitt|Video editing
Animation graphique|Motion Design|Motion graphics
`;
// Ce qui revient sur presque tous les devis.
const common=`
Déplacement|Anfahrt|Call-out
Frais de déplacement|Anfahrtskosten|Travel costs
Main-d’œuvre|Arbeitszeit|Labour
Pièces|Ersatzteile|Parts
Fournitures|Material|Supplies
Matériel|Material|Materials
Petites fournitures|Kleinmaterial|Consumables
Évacuation des déchets|Abfälle abtransportieren und entsorgen|Waste removal
Évacuation des gravats|Bauschutt abtransportieren und entsorgen|Rubble removal
Protection du chantier|Baustelle schützen|Site protection
Nettoyage du chantier|Baustelle reinigen|Site cleaning
Location d’un échafaudage|Gerüst mieten|Scaffolding hire
Location d’une nacelle|Hubarbeitsbühne mieten|Aerial platform hire
Location d’une benne|Container mieten|Skip hire
Livraison|Lieferung|Delivery
Installation|Installation|Installation
Installation électrique|Elektroinstallation|Electrical installation
Majoration de nuit|Nachtzuschlag|Night surcharge
Majoration du soir|Abendzuschlag|Evening surcharge
Majoration du week-end|Wochenendzuschlag|Weekend surcharge
Majoration du samedi|Samstagszuschlag|Saturday surcharge
Majoration du dimanche|Sonntagszuschlag|Sunday surcharge
Majoration des jours fériés|Feiertagszuschlag|Public holiday surcharge
Remise|Rabatt|Discount
Forfait|Pauschale|Flat rate
Salle de bain|Badezimmer|Bathroom
Rénovation de salle de bain|Badezimmer renovieren|Bathroom renovation
Rénovation de cuisine|Küche renovieren|Kitchen renovation
Rénovation d’appartement|Wohnung renovieren|Flat renovation
Dépannage|Störung beheben|Repair call-out
Dépannage urgent|Notfallreparatur|Emergency repair
Entretien|Wartung|Service
Réparation|Reparatur|Repair
Contrôle|Prüfung|Inspection
Étude|Planung|Design
Consultation|Beratung|Consultation
Conseil|Beratung|Advice
Formation|Schulung|Training
Création d’une terrasse|Terrasse anlegen|Terrace construction
Création d’une allée|Weg anlegen|Path construction
Création d’une salle de bain|Badezimmer neu einrichten|New bathroom installation
Création d’une cloison|Trennwand errichten|Partition wall construction
`;
// Un travail composé : une action, puis ce sur quoi elle porte. « Pose d’un receveur de douche » devient « Duschwanne einbauen ».
// « * » marque la place de l'objet. Après l'objet, le verbe qui lui convient quand ce n'est pas celui de l'action : un parquet se « verlegen », une haie se « pflegen ».
const acts=`
Pose|* montieren|* installation
Installation|* installieren|* installation
Montage|* montieren|* assembly
Démontage|* demontieren|* dismantling
Dépose|* entfernen|* removal
Remplacement|* austauschen|* replacement
Changement|* austauschen|* replacement
Fourniture|* liefern|* supply
Fourniture et pose|* liefern und montieren|* supply and installation
Fourniture et installation|* liefern und installieren|* supply and installation
Dépose et remplacement|* entfernen und ersetzen|* removal and replacement
Réparation|* reparieren|* repair
Dépannage|* instand setzen|* repair
Entretien|* warten|* service
Révision|* warten|* service
Nettoyage|* reinigen|* cleaning
Contrôle|* prüfen|* inspection
Vérification|* prüfen|* check
Raccordement|* anschließen|* connection
Mise en service|* in Betrieb nehmen|* commissioning
Réglage|* einstellen|* adjustment
Débouchage|* von Verstopfung befreien|* unblocking
Détartrage|* entkalken|* descaling
Purge|* entlüften|* bleeding
Ponçage|* schleifen|* sanding
Peinture|* streichen|* painting
Isolation|* dämmen|* insulation
Rénovation|* renovieren|* renovation
Démolition|* abreißen|* demolition
Traitement|* behandeln|* treatment
Protection|* schützen|* protection
Location|* mieten|* hire
Livraison|* liefern|* delivery
Achat|* kaufen|* purchase
`;
const things=`
robinet|Wasserhahn|tap
robinet d’arrêt|Absperrventil|stop valve
robinet thermostatique|Thermostatventil|thermostatic valve
mitigeur|Mischbatterie|mixer tap
mitigeur de douche|Duscharmatur|shower mixer
mitigeur thermostatique|Thermostatarmatur|thermostatic mixer
chauffe-eau|Warmwasserbereiter|water heater
ballon d’eau chaude|Warmwasserspeicher|hot water tank
chaudière|Heizkessel|boiler
chaudière gaz|Gasheizkessel|gas boiler
chaudière fioul|Ölheizkessel|oil boiler
brûleur|Brenner|burner
circulateur|Umwälzpumpe|circulation pump
vase d’expansion|Ausdehnungsgefäß|expansion vessel
thermostat|Thermostat|thermostat
radiateur|Heizkörper|radiator
sèche-serviettes|Handtuchheizkörper|towel radiator
plancher chauffant|Fußbodenheizung|underfloor heating
pompe à chaleur|Wärmepumpe|heat pump
climatisation|Klimaanlage|air conditioner
poêle|Ofen|stove
poêle à bois|Holzofen|wood stove
poêle à granulés|Pelletofen|pellet stove
évier|Spüle|kitchen sink
lavabo|Waschbecken|washbasin
vasque|Aufsatzwaschbecken|countertop basin
meuble vasque|Waschtischunterschrank|vanity unit
douche|Dusche|shower
douche à l’italienne|bodengleiche Dusche|walk-in shower
receveur de douche|Duschwanne|shower tray
paroi de douche|Duschwand|shower screen
colonne de douche|Duschsäule|shower column
baignoire|Badewanne|bath
WC|WC|toilet
WC suspendu|Wand-WC|wall-hung toilet
chasse d’eau|Spülkasten|toilet cistern
mécanisme de chasse d’eau|Spülmechanik|toilet flush mechanism
siphon|Siphon|trap
bonde|Ablaufgarnitur|waste fitting
joint|Dichtung|seal
joints|Dichtungen|seals
canalisation|Rohrleitung|pipe
tuyau|Rohr|pipe
tuyauterie|Rohrleitungen|pipework
évacuation|Abfluss|drain
groupe de sécurité|Sicherheitsgruppe|safety valve unit
réducteur de pression|Druckminderer|pressure reducer
adoucisseur|Wasserenthärter|water softener
compteur d’eau|Wasserzähler|water meter
lave-linge|Waschmaschine|washing machine
sèche-linge|Wäschetrockner|tumble dryer
lave-vaisselle|Geschirrspüler|dishwasher
four|Backofen|oven
plaque de cuisson|Kochfeld|hob
hotte|Dunstabzugshaube|cooker hood
réfrigérateur|Kühlschrank|fridge
congélateur|Gefrierschrank|freezer
VMC|Lüftungsanlage|ventilation system
ventilation|Lüftung|ventilation
prise|Steckdose|socket
prise électrique|Steckdose|electrical socket
prises électriques|Steckdosen|electrical sockets
prise réseau|Netzwerkdose|network socket
interrupteur|Schalter|switch
va-et-vient|Wechselschaltung|two-way switch
luminaire|Leuchte|light fitting
spot|Einbaustrahler|spotlight
spots|Einbaustrahler|spotlights
éclairage|Beleuchtung|lighting
tableau électrique|Sicherungskasten|consumer unit
disjoncteur|Leitungsschutzschalter|circuit breaker
disjoncteur différentiel|FI-Schutzschalter|residual current device
interrupteur différentiel|FI-Schutzschalter|residual current device
détecteur de fumée|Rauchmelder|smoke alarm
détecteur de mouvement|Bewegungsmelder|motion sensor
câble|Kabel|cable|montieren>verlegen
câblage|Verkabelung|wiring
gaine|Leerrohr|conduit|montieren>verlegen
interphone|Türsprechanlage|intercom
visiophone|Videosprechanlage|video intercom
alarme|Alarmanlage|alarm
caméra|Kamera|camera
borne de recharge|Ladestation|EV charging point
onduleur|Wechselrichter|inverter
panneaux solaires|Solarmodule|solar panels
porte|Tür|door
porte d’entrée|Haustür|front door
porte intérieure|Innentür|interior door
porte de garage|Garagentor|garage door
porte-fenêtre|Terrassentür|French window
baie vitrée|Schiebetür aus Glas|sliding glass door
fenêtre|Fenster|window
fenêtres|Fenster|windows
fenêtre de toit|Dachfenster|roof window
volet|Fensterladen|shutter
volets|Fensterläden|shutters
volet roulant|Rollladen|roller shutter
volets roulants|Rollläden|roller shutters
store|Rollo|blind
store banne|Markise|awning
vitre|Glasscheibe|pane
double vitrage|Doppelverglasung|double glazing
miroir|Spiegel|mirror
serrure|Türschloss|lock
serrure multipoints|Mehrpunktverriegelung|multipoint lock
cylindre|Schließzylinder|lock cylinder
poignée|Türgriff|handle
charnière|Scharnier|hinge
carrelage|Fliesen|tiles|montieren>verlegen
faïence|Wandfliesen|wall tiles|montieren>verlegen
mosaïque|Mosaik|mosaic|montieren>verlegen
parquet|Parkett|parquet|montieren>verlegen
sol stratifié|Laminat|laminate flooring|montieren>verlegen
sol souple|Vinylboden|vinyl flooring|montieren>verlegen
moquette|Teppichboden|carpet|montieren>verlegen
plinthe|Sockelleiste|skirting board
plinthes|Sockelleisten|skirting boards
chape|Estrich|screed
dalle|Betonplatte|slab
terrasse|Terrasse|terrace
mur|Wand|wall
murs|Wände|walls
cloison|Trennwand|partition wall
plafond|Decke|ceiling
plafonds|Decken|ceilings
faux plafond|abgehängte Decke|suspended ceiling
plaque de plâtre|Gipskartonplatte|plasterboard
plaques de plâtre|Gipskartonplatten|plasterboards
papier peint|Tapete|wallpaper
boiseries|Holzwerk|woodwork
enduit|Putz|plaster
façade|Fassade|façade
toiture|Dach|roof
tuiles|Dachziegel|roof tiles|montieren>verlegen
ardoises|Schieferplatten|slates|montieren>verlegen
gouttière|Dachrinne|gutter
gouttières|Dachrinnen|gutters
descente de gouttière|Fallrohr|downpipe
charpente|Dachstuhl|roof timbers
combles|Dachboden|loft
laine de verre|Glaswolle|glass wool|montieren>verlegen
laine de roche|Steinwolle|rock wool|montieren>verlegen
cheminée|Kamin|chimney
conduit de cheminée|Kaminzug|chimney flue
escalier|Treppe|staircase
rampe|Handlauf|handrail
garde-corps|Geländer|railing
placard|Einbauschrank|cupboard
dressing|Ankleide|wardrobe
étagère|Regal|shelf
étagères|Regale|shelves
meuble|Möbelstück|piece of furniture
meubles|Möbel|furniture
cuisine|Küche|kitchen
plan de travail|Arbeitsplatte|worktop
crédence|Küchenrückwand|splashback
salle de bain|Badezimmer|bathroom
salle de bains|Badezimmer|bathroom
clôture|Zaun|fence
portail|Tor|gate
portillon|Gartentür|garden gate
pergola|Pergola|pergola
carport|Carport|carport
haie|Hecke|hedge|warten>pflegen
haies|Hecken|hedges|warten>pflegen
pelouse|Rasen|lawn|warten>pflegen
gazon|Rasen|lawn|warten>pflegen
arbre|Baum|tree|warten>pflegen
arbres|Bäume|trees|warten>pflegen
arbustes|Sträucher|shrubs|warten>pflegen
massif|Beet|flower bed|warten>pflegen
allée|Weg|path|warten>pflegen
piscine|Pool|swimming pool
liner|Poolfolie|pool liner|montieren>verlegen
filtre|Filter|filter
filtre à sable|Sandfilter|sand filter
pompe|Pumpe|pump
moteur|Motor|motor
moteurs|Motoren|motors
télécommande|Fernbedienung|remote control
batterie|Batterie|battery
pneu|Reifen|tyre
pneus|Reifen|tyres
plaquettes de frein|Bremsbeläge|brake pads
disques de frein|Bremsscheiben|brake discs
filtre à huile|Ölfilter|oil filter
filtre à air|Luftfilter|air filter
bougies|Zündkerzen|spark plugs
amortisseurs|Stoßdämpfer|shock absorbers
courroie|Riemen|belt
embrayage|Kupplung|clutch
pare-brise|Windschutzscheibe|windscreen
rétroviseur|Außenspiegel|door mirror
phare|Scheinwerfer|headlight
échappement|Auspuff|exhaust
écran|Bildschirm|screen
clavier|Tastatur|keyboard
disque dur|Festplatte|hard drive
disque SSD|SSD|SSD
mémoire vive|Arbeitsspeicher|memory
carte mère|Hauptplatine|motherboard
carte graphique|Grafikkarte|graphics card
alimentation|Netzteil|power supply
ordinateur|Computer|computer
ordinateur portable|Laptop|laptop
imprimante|Drucker|printer
serveur|Server|server
routeur|Router|router
réseau|Netzwerk|network
logiciel|Software|software
système|System|system
appareil|Gerät|appliance
machine|Maschine|machine
échafaudage|Gerüst|scaffolding
`;
type Entry=Record<Tongue|'own',string>;
// Un nom retrouvé sans tenir compte des majuscules, des accents, des tirets ni de la forme de l'apostrophe.
const key=(s:string)=>normalized(s.replace(/['’`]/g,'’').replace(/[\s\u00a0\u202f]+/g,' ')).replace(/œ/g,'oe').replace(/[.\s]+$/,'');
const read=(text:string)=>new Map(text.trim().split('\n').map(line=>{const [fr,de,en,own='']=line.split('|');return [key(fr),{de,en,own}] as [string,Entry]}));
const whole=new Map([...read(services),...read(common)]),deeds=read(acts),nouns=read(things);
export const vocabulary=()=>({services:services.trim().split('\n'),common:common.trim().split('\n'),acts:acts.trim().split('\n'),things:things.trim().split('\n')});
// « d’un », « de la », « des » : le mot qui relie l'action à son objet, en français seulement.
const link=/\s+(?:d’une?\s+|de l’|de la\s+|des\s+|du\s+|d’|de\s+)/gi,number=/^(\d+)\s+/;
const upper=(s:string)=>s[0].toLocaleUpperCase('fr-FR')+s.slice(1);
// L'objet d'un travail, parfois avec son nombre : « 3 prises électriques ». Sans objet connu, rien.
function thing(name:string,tongue:Tongue){
 const count=name.match(number)?.[1]??'',found=nouns.get(key(name.replace(number,'')));
 return found?{text:(count&&count+' ')+found[tongue],own:found.own}:null;
}
function done(deed:Entry,{text,own}:{text:string;own:string},tongue:Tongue){
 // « 3 sockets » passe après le mot anglais : « Installation of 3 sockets ». Seul, il passe devant : « Socket installation ».
 if(tongue==='en')return /^\d|[^s]s$/.test(text)?deed.en.replace('* ','')+' of '+text:deed.en.replace('*',text);
 const [usual,better]=own.split('>');
 return (better?deed.de.replace(usual,better):deed.de).replace('*',text);
}
// La majoration d'un dépannage urgent, telle que « surchargeLabel » l'écrit.
const surcharge=/^Majoration (.+), (\d+)\s%\sdu travail( et du déplacement)?$/,reasons:Record<string,Record<Tongue,string>>={'jour férié':{de:'Feiertagszuschlag',en:'Public holiday surcharge'},dimanche:{de:'Sonntagszuschlag',en:'Sunday surcharge'},samedi:{de:'Samstagszuschlag',en:'Saturday surcharge'},'soir et nuit':{de:'Abend- und Nachtzuschlag',en:'Evening and night surcharge'}};
function dearer(text:string,tongue:Tongue){
 const [,reason,percent,travel]=text.match(surcharge)??[],name=reason&&Object.hasOwn(reasons,reason)?reasons[reason][tongue]:'';
 return name&&(tongue==='de'?name+', '+percent+'\u00a0% auf die Arbeit'+(travel?' und die Anfahrt':''):name+', '+percent+'% of the work'+(travel?' and call-out':''));
}
// La traduction d'une ligne, ou rien quand un seul mot manque : à moitié traduite, elle tromperait plus qu'elle n'aiderait.
export function translated(label:string,tongue:Tongue):string{
 const text=label.trim().replace(/['`]/g,'’');
 if(!text)return '';
 const known=whole.get(key(text))?.[tongue]??dearer(text,tongue);
 if(known)return known;
 for(const {index,0:word} of text.matchAll(link)){
  const deed=deeds.get(key(text.slice(0,index))),object=thing(text.slice(index+word.length),tongue);
  if(deed&&object)return upper(done(deed,object,tongue));
 }
 // Un matériel seul, vendu ou fourni : « Mitigeur ».
 const alone=thing(text,tongue);
 return alone?upper(alone.text):'';
}
