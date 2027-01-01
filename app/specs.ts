import type {Trade} from './trades';
import {z} from './zod';

// Les cases propres à ce que l'on suit pour ses clients : une chaudière n'a pas de kilométrage, une voiture n'a pas de conduit de fumée.
// Des données seulement, les mêmes pour les 73 métiers. Pour une case de plus : la décrire dans « boxes », puis la nommer dans « sheets ».
// Le nom d'une case ne change plus : il est écrit dans les fiches. Jamais un code, jamais un mot de passe.
export type Box={label:string;is:'text'|'number'|'choice'|'check'|'date';unit?:string;hint?:string;min?:number;max?:number;whole?:true;options?:readonly string[];
 // Une année ou un compteur de bornes : pas d'espace entre les milliers.
 bare?:true};
const text=(label:string,hint='',max=80):Box=>({label,is:'text',max,...(hint&&{hint})});
const number=(label:string,unit:string,max:number,more:Partial<Box>={}):Box=>({label,is:'number',min:0,max,...(unit&&{unit}),...more});
const whole=(label:string,unit:string,max:number,more:Partial<Box>={}):Box=>number(label,unit,max,{whole:true,...more});
const pick=(label:string,...options:string[]):Box=>({label,is:'choice',options});
const date=(label:string):Box=>({label,is:'date'}),check=(label:string):Box=>({label,is:'check'});
export const boxes={
 // Véhicules
 km:whole('Kilométrage','km',9_999_999),tank:pick('Niveau de carburant ou de charge','Vide','Un quart','La moitié','Trois quarts','Plein'),
 energy:pick('Énergie','Essence','Diesel','Hybride','Électrique','GPL','Autre'),first:date('Première mise en circulation'),vin:text('Numéro de châssis','17 caractères',30),
 tyres:text('Dimension des pneus','205/55 R16 91V'),oil:text('Huile préconisée','5W30'),paint:text('Code peinture','Sur la plaque du constructeur'),
 pads:whole('Plaquettes de frein restantes','%',100),tread:number('Profondeur des pneus','mm',30),cell:number('Tension de la batterie','V',1000),
 inflate:number('Pression des pneus','bar',20),torque:whole('Couple de serrage','N·m',2000),varnish:whole('Épaisseur du vernis','µm',5000),coat:text('Traitement posé','Céramique, cire…'),lasts:whole('Tenue annoncée','mois',240),
 pane:text('Référence du vitrage'),camera:pick('Caméra d’aide à la conduite','Sans caméra','Calibrée','À calibrer'),horses:number('Puissance mesurée','ch',5000),twist:whole('Couple mesuré','N·m',9000),
 frame:text('Taille du cadre','54 ou M'),wheels:text('Roues et pneus','700 × 28C'),brakes:pick('Freins','Disque hydraulique','Disque mécanique','Patins','Autre'),chain:whole('Usure de la chaîne','%',100),charge:whole('Capacité restante de la batterie','%',100),
 // Chauffage, eau et froid
 year:whole('Année de fabrication','',2100,{min:1850,bare:true}),power:number('Puissance','kW',9999),fuel:pick('Combustible','Gaz naturel','Propane','Fioul','Bûches','Granulés','Électricité','Autre'),
 flue:text('Conduit de fumée','Ventouse, inox 150 mm…'),rise:number('Hauteur du conduit','m',200),co:number('CO dans l’air de la pièce','ppm',9999),co2:number('CO₂ dans les fumées','%',100),smoke:whole('Température des fumées','°C',1500),
 yields:number('Rendement','%',120),circuit:number('Pression du circuit','bar',50),vacancy:pick('Vacuité du conduit','Vérifiée','Conduit obstrué'),draught:number('Tirage','Pa',500),
 fluid:text('Fluide frigorigène','R32'),load:number('Charge en fluide','kg',9999),indoor:whole('Unités intérieures','',200),added:number('Fluide ajouté','kg',9999),taken:number('Fluide récupéré','kg',9999),leak:pick('Contrôle d’étanchéité','Sans fuite','Fuite trouvée'),
 wanted:number('Température réglée','°C',400,{min:-90}),cold:number('Température relevée','°C',400,{min:-90}),flow:whole('Débit d’air','m³/h',99_999),
 litres:whole('Contenance','L',99_999),pressure:number('Pression de l’eau','bar',50),hardness:number('Dureté de l’eau','°f',200),
 // Électricité, réseau et sécurité
 circuits:whole('Nombre de circuits','',999),supply:number('Puissance souscrite','kVA',9999),phase:pick('Alimentation','Monophasé','Triphasé'),breaker:text('Disjoncteur principal'),
 earth:number('Prise de terre','Ω',99_999),trips:pick('Différentiels 30 mA','Déclenchent bien','Un défaut'),insulation:number('Isolement','MΩ',99_999),
 guard:text('Protection','Différentiel type A, 40 A'),zones:whole('Zones ou détecteurs','',999),route:pick('Transmission','Internet','Carte SIM','Les deux','Aucune'),firmware:text('Version du logiciel'),spot:text('Emplacement'),
 cameras:whole('Nombre de caméras','',999),badges:whole('Nombre de badges','',9999),siren:pick('Essai de la sirène','Bon','Un défaut'),posts:whole('Nombre de postes','',999),
 signal:number('Niveau du signal','dBµV',200),quality:whole('Qualité du signal','%',100),outlets:whole('Nombre de prises','',999),
 peak:number('Puissance installée','kWc',99_999),panels:whole('Nombre de panneaux','',99_999),store:number('Capacité de stockage','kWh',99_999),produced:whole('Production au compteur','kWh',99_999_999),volts:number('Tension mesurée','V',9999),
 motor:text('Motorisation'),width:number('Largeur','m',99),leaf:whole('Poids du vantail','kg',9999),remotes:whole('Nombre de télécommandes','',999),moves:whole('Compteur de manœuvres','',99_999_999),safety:pick('Sécurités','Vérifiées','Un défaut'),protocol:text('Protocole','Zigbee, KNX…'),
 // Bâtiment
 area:number('Surface','m²',999_999),thick:number('Épaisseur','mm',9999),length:number('Longueur','m',99_999),size:text('Dimensions','215 × 90 cm'),product:text('Produit ou modèle posé'),shade:text('Teinte','RAL 7016'),batch:text('Numéro de bain ou de lot'),
 grout:text('Couleur des joints'),finish:text('Finition','Mat, satin, huilé…'),wood:text('Essence du bois'),care:text('Traitement du bois'),stuff:text('Matière','PVC, aluminium, bois…'),glass:text('Vitrage','4/16/4 argon'),
 slope:number('Pente','%',500),cover:text('Couverture','Tuile mécanique, ardoise…'),laid:whole('Année de pose','',2100,{min:1500,bare:true}),filling:text('Isolant'),board:text('Plaque','BA13 hydrofuge'),laying:pick('Pose','Collée','Flottante','Clouée','Tendue'),fabric:text('Toile ou tissu'),
 cylinder:text('Profil du cylindre'),bolts:whole('Points de fermeture','',50),keys:whole('Clés remises au client','',999),ownerCard:check('Carte de propriété remise au client'),rating:text('Classe de résistance','A2P BP1'),
 cubic:number('Volume','m³',99_999),people:whole('Équivalents-habitants','EH',99_999),sludge:whole('Hauteur des boues','%',100),bore:whole('Diamètre','mm',9999),
 // Hygiène, extérieurs
 access:text('Accès','Regard devant le garage'),cleared:number('Longueur curée','m',9999),pest:text('Nuisible'),stations:whole('Postes posés','',9999),used:text('Produit utilisé'),permit:text('Autorisation du produit','Numéro d’AMM'),dose:text('Quantité utilisée'),eaten:pick('Appâts consommés','Aucun','En partie','Entièrement'),
 ground:text('Nature du sol','Carrelage, moquette…'),count:whole('Nombre de vitres','',9999),
 species:text('Espèce'),tall:number('Hauteur','m',200),trunk:whole('Diamètre du tronc','cm',2000),pool:pick('Traitement de l’eau','Chlore','Sel','Brome','Oxygène actif','Autre'),filter:text('Filtration'),ph:number('pH','',14),chlorine:number('Chlore libre','mg/L',100),salt:number('Taux de sel','g/L',100),alkalinity:number('Alcalinité (TAC)','°f',200),
 // Appareils et machines
 cpu:text('Processeur'),ram:whole('Mémoire vive','Go',9999),disk:text('Stockage','SSD 512 Go'),os:text('Système','Windows 11'),bought:date('Acheté le'),health:whole('État du disque','%',100),free:whole('Place libre','%',100),backup:pick('Sauvegarde','Vérifiée','À refaire','Aucune'),
 pages:whole('Compteur de pages','',99_999_999),provider:text('Opérateur internet'),colour:text('Couleur'),unlocked:check('Le client a retiré son verrouillage'),error:text('Code d’erreur affiché'),hours:whole('Heures au compteur','h',9_999_999),engine:text('Moteur'),blade:text('Lame, chaîne ou fil'),
 speed:whole('Vitesse','tr/min',999_999),voltage:whole('Tension d’alimentation','V',99_999),amps:number('Intensité mesurée','A',99_999),lamp:whole('Heures de lampe','h',999_999),screen:number('Diagonale','pouces',999),
 // Animaux
 breed:text('Race'),born:date('Né le'),weight:number('Poids','kg',200),cut:text('Coupe habituelle'),temper:text('Caractère','Craint le séchoir'),watch:text('Précautions','Oreille sensible')
} as const satisfies Record<string,Box>;
export type BoxId=keyof typeof boxes;
export type Specs=Partial<Record<BoxId,string|number|true>>;
export const boxIds=Object.keys(boxes) as BoxId[];
export const isBox=(id:string):id is BoxId=>Object.hasOwn(boxes,id);
// Une valeur possible pour cette case. Le serveur et l'écran appliquent la même règle.
export function fits(id:string,value:unknown):boolean{
 if(!isBox(id))return false;
 const {is,min=0,max=80,whole,options=[]}:Box=boxes[id];
 if(is==='check')return value===true;
 if(is==='number')return typeof value==='number'&&value>=min&&value<=max&&(whole?Number.isInteger(value):Math.round(value*100)/100===value);
 if(typeof value!=='string'||!value||value!==value.trim())return false;
 return is==='choice'?options.includes(value):is==='date'?z.string().date().safeParse(value).success:value.length<=max;
}
export const specsSchema=z.record(z.string().max(20),z.union([z.string().max(80),z.number(),z.literal(true)])).refine(all=>Object.entries(all).every(([id,value])=>fits(id,value)),'Une des caractéristiques n’a pas une valeur possible.');

// « has » : ce qui décrit la chose et change peu. « reads » : ce qui se relève à chaque passage.
export type Sheet={has:readonly BoxId[];reads:readonly BoxId[]};
type Row=readonly [names:string,has:string,reads?:string];
// Un nom de famille vaut pour tous les métiers qui l'utilisent. « métier:famille » passe avant, quand deux métiers y mettent autre chose.
const rows:readonly Row[]=[
 ['Voiture|Utilitaire|Camping-car|Véhicule de compétition','km energy first vin tyres oil paint'],['Moto|Scooter|Cyclomoteur|Quad','km energy first vin tyres oil paint'],['Remorque ou caravane','first vin tyres'],
 ['Vélo|Vélo cargo','frame wheels brakes shade','chain'],['Vélo électrique|Trottinette électrique','frame wheels brakes motor km','km chain charge'],
 ['Chaudière gaz|Chaudière fioul|Chaudière','year power fuel flue','co co2 smoke yields circuit'],['Poêle|Insert|Poêle à bois|Poêle à granulés|Cheminée ouverte','year power fuel flue rise','vacancy draught co'],['Cheminée','flue rise','vacancy'],
 ['Pompe à chaleur|Climatisation monosplit|Climatisation multisplit|Climatisation gainable','year power fluid load indoor','leak added taken cold circuit'],
 ['Chauffe-eau','year power litres fuel','pressure hardness'],['Adoucisseur','year litres','hardness pressure'],['Radiateur|Plancher chauffant','power area','circuit cold'],['Thermostat','firmware spot'],['Ventilation (VMC)','year flow spot','flow'],
 ['Robinetterie|WC','product shade'],['Douche ou baignoire','product size'],['Pompe de relevage|Poste de relevage','power volts access'],
 ['Tableau électrique|Coffret de protection','circuits supply phase breaker laid','earth trips insulation'],['Chauffage électrique','power product'],['Borne de recharge|Borne murale|Borne sur pied|Prise renforcée','power phase guard firmware','earth trips'],
 ['Alarme|Centrale d’alarme','zones route firmware','siren cell'],['Détecteur|Capteur','spot protocol','cell'],['Caméra','spot firmware'],['Enregistreur','cameras disk firmware','health free'],['Contrôle d’accès','badges spot firmware'],['Interphone|Interphone ou visiophone','posts spot product'],
 ['Antenne TNT|Parabole|Amplificateur|Prise TV ou réseau','spot outlets product','signal quality'],['Coffret ou baie réseau|Borne Wi-Fi','spot outlets firmware'],
 ['Panneaux solaires','peak panels laid','produced'],['Onduleur|Micro-onduleur','power firmware laid','produced volts'],['Batterie de stockage','store firmware laid','charge'],
 ['Portail battant|Portail coulissant|Porte de garage|Rideau métallique|Barrière levante|Volet ou portail motorisé','motor width leaf remotes laid','moves safety'],['Moteur','motor laid','moves safety'],
 ['Box ou serveur domotique','firmware protocol','backup'],['Éclairage|Volets|Chauffage','product protocol'],
 ['Carrelage au sol|Faïence|Douche','area product shade batch grout'],['Terrasse','area product shade laid'],
 ['Charpente|Ossature bois','wood care length laid'],['Gouttières|Zinguerie','stuff length laid'],['Toiture','area slope cover laid','used'],['Fenêtre de toit','size glass laid'],
 ['Cuisine|Plan de travail|Crédence|Dressing|Meuble sur mesure|Placard ou dressing','product shade size laid'],['Électroménager encastré','product bought'],
 ['Façade|Enduit|Peinture|Isolation extérieure|Soubassement','area product shade thick laid'],['Mur|Dalle|Escalier|Extension','area stuff thick laid'],
 ['Fenêtre|Baie vitrée','size stuff glass shade laid'],['Porte|Volet|Volet battant','size stuff shade laid'],['Volet roulant','size motor shade laid'],['Store banne|Store intérieur','size fabric motor laid'],
 ['Garde-corps ou rampe|Portail|Verrière|Grille|Structure métallique','size stuff shade laid'],['Parquet|Sol stratifié|Sol souple|Moquette|Plinthes','area product wood finish laying'],
 ['Murs|Plafond|Boiseries|Papier peint','area product shade batch finish'],['Cloison|Faux plafond|Doublage|Isolation','area board filling thick'],
 ['Serrure','product cylinder bolts keys ownerCard'],['Porte blindée','product rating cylinder bolts keys ownerCard'],['Fosse toutes eaux|Micro-station','cubic people access laid','sludge'],['Drain|Raccordement au réseau','length bore laid'],
 ['Simple vitrage|Double vitrage|Vitrine|Miroir|Paroi de douche','size glass laid'],
 ['Canalisation|Colonne d’immeuble|Regard|Bac à graisse','bore length access','cleared'],['Logement|Local professionnel|Immeuble','area pest stations access','used permit dose eaten'],['Poste d’appâtage|Piège','pest spot','used permit dose eaten'],
 ['Bureaux|Parties communes|Commerce|Chantier','area ground access','used'],['Vitres|Fenêtres|Véranda','count area access'],['Canapé|Fauteuil ou chaise|Matelas|Tapis','stuff size shade','used'],
 ['Arbre','species tall trunk access'],['Haie','species length tall'],['Souche','species trunk access'],['Haubanage','species spot laid'],['Pelouse|Massif','area species'],
 ['Arrosage automatique|Programmateur|Électrovanne','zones product firmware','pressure'],['Robot tondeuse|Robot de tonte','area firmware bought','hours'],
 ['Piscine|Spa','cubic pool filter laid','ph chlorine salt alkalinity cold'],['Pompe','power volts bought','amps hours'],['Filtre','filter product laid','pressure'],['Électrolyseur','cubic product laid','salt'],['Pergola|Clôture|Carport|Portillon','size stuff shade motor laid'],
 ['PC portable','cpu ram disk os bought','health charge backup'],['PC fixe|Mac','cpu ram disk os bought','health backup'],['Téléphone|Smartphone','disk os colour bought','charge unlocked'],['Tablette','disk os colour bought','charge unlocked'],['Imprimante','bought firmware','pages'],['Réseau','provider outlets firmware'],['Serveur / NAS','os disk ram bought firmware','health free backup'],
 ['Console de salon|Console portable|Manette|Montre connectée','disk colour bought','charge unlocked'],
 ['Machine|Armoire électrique|Automate|Variateur|Convoyeur','power voltage speed year firmware','amps hours'],['Moteur électrique','power voltage speed year','amps cold hours'],
 ['Chambre froide|Vitrine réfrigérée|Armoire froide|Machine à glaçons','fluid load wanted year','cold leak added taken'],['Matériel de cuisson','fuel power year','error'],['Lave-vaisselle professionnel','power year','pressure error'],['Hotte','flow year','flow'],
 ['Vidéoprojecteur','screen firmware bought','lamp'],['Écran|Visioconférence','screen firmware bought'],['Enceinte|Table de mixage|Micro','product spot bought'],
 ['Lave-linge|Sèche-linge|Lave-vaisselle|Réfrigérateur ou congélateur|Four|Plaque de cuisson','product bought','error'],
 ['Tondeuse|Tracteur tondeuse|Motoculteur','engine blade oil hours','hours'],['Tronçonneuse|Débroussailleuse|Taille-haie','engine blade oil'],
 ['Meuble|Étagère|Tringle à rideaux','product size'],
 ['Chiot|Chien adulte|Chien âgé','breed born weight temper watch','weight'],['Chien|Chat|Lapin','breed born weight cut temper watch','weight'],
 // Le même nom, dans un métier qui y met autre chose.
 ['photovoltaique:Coffret de protection','guard phase laid','volts'],['audiovisuel:Amplificateur','power firmware bought'],['pisciniste:Volet','size stuff motor laid'],['jardinier:Arrosage automatique','zones product','pressure'],['electromenager:Hotte','product bought','error'],
 ['menuisier:Escalier','wood size finish laid'],['metallier:Escalier','stuff size shade laid'],['toiture:Panneaux solaires','area panels access','used'],['vitres:Panneaux solaires','panels area access'],['toiture:Façade','area cover access','used'],['toiture:Gouttières','length stuff access','used'],['toiture:Terrasse','area stuff access','used'],['pergola:Terrasse','area wood care laid'],['nettoyage:Vitres','count area access'],['textile:Moquette','area stuff shade','used']
];
const ids=(list='')=>list.split(' ').filter(Boolean) as BoxId[];
export const sheets:Record<string,Sheet>=Object.fromEntries(rows.flatMap(([names,has,reads])=>names.split('|').map(name=>[name,{has:ids(has),reads:ids(reads)}])));
// Ce qu'un métier relève sur tous ses véhicules, quel que soit le véhicule.
const daily:Partial<Record<Trade,readonly BoxId[]>>={mecanicien:['km','pads','tread','cell'],moto:['km','tread','chain','cell'],carrossier:['km','varnish'],pneus:['km','tread','inflate','torque'],detailing:['km','varnish','coat','lasts'],preparateur:['km','horses','twist'],vitrageauto:['km','pane','camera']};
const none:Sheet={has:[],reads:[]};
export function sheetOf(trade:Trade,family:string):Sheet{
 const own=sheets[trade+':'+family]??(Object.hasOwn(sheets,family)?sheets[family]:none),more=family==='Autre'||family==='Remorque ou caravane'?[]:daily[trade]??[];
 return more.length?{...own,reads:[...new Set([...own.reads,...more])]}:own;
}
