const onSite=(...labels:string[])=>labels.map(label=>({label,remote:false}));
const building='Métiers du bâtiment',onCall='Services sur place';
export const families=[building,onCall] as const;
// Métiers prêts, par ordre alphabétique dans leur famille : c'est l'ordre affiché.
// Les prestations sont des noms proposés, sans prix : chaque entreprise fixe les siens.
export const trades={
 carreleur:{name:'Carreleur',family:building,
  services:onSite('Pose de carrelage au sol','Pose de faïence murale','Carrelage et étanchéité de douche','Dépose d’un ancien carrelage','Ragréage ou chape','Réfection des joints'),
  devices:['Carrelage au sol','Faïence','Douche','Terrasse','Autre']},
 chauffagiste:{name:'Chauffagiste',family:building,
  services:onSite('Entretien annuel de chaudière','Dépannage de chauffage','Remplacement d’un radiateur','Désembouage du circuit','Remplacement d’un circulateur','Entretien de pompe à chaleur'),
  devices:['Chaudière gaz','Chaudière fioul','Pompe à chaleur','Poêle','Chauffe-eau','Radiateur','Plancher chauffant','Thermostat','Autre']},
 climaticien:{name:'Climaticien',family:building,
  services:onSite('Entretien de climatisation','Dépannage de climatisation','Pose d’une climatisation monosplit','Pose d’une climatisation multisplit','Mise en service','Recherche de fuite et recharge de gaz'),
  devices:['Climatisation monosplit','Climatisation multisplit','Climatisation gainable','Pompe à chaleur','Ventilation (VMC)','Autre']},
 couvreur:{name:'Couvreur',family:building,
  services:onSite('Recherche et réparation de fuite','Remplacement de tuiles ou d’ardoises','Nettoyage et démoussage de toiture','Nettoyage des gouttières','Remplacement des gouttières','Pose d’une fenêtre de toit'),
  devices:['Toiture','Gouttières','Fenêtre de toit','Cheminée','Autre']},
 electricien:{name:'Électricien',family:building,
  services:onSite('Dépannage électrique','Remplacement d’une prise ou d’un interrupteur','Pose d’un luminaire','Remplacement du tableau électrique','Ajout d’un circuit','Mise en sécurité de l’installation'),
  devices:['Tableau électrique','Chauffage électrique','Ventilation (VMC)','Interphone','Alarme','Volet ou portail motorisé','Borne de recharge','Autre']},
 menuisier:{name:'Menuisier',family:building,
  services:onSite('Pose d’une porte intérieure','Remplacement d’une fenêtre','Pose de volets','Placard ou dressing sur mesure','Pose de parquet','Pose ou réparation d’un escalier'),
  devices:['Fenêtre','Porte','Volet','Placard ou dressing','Escalier','Parquet','Autre']},
 peintre:{name:'Peintre',family:building,
  services:onSite('Peinture des murs','Peinture d’un plafond','Peinture des boiseries','Pose de papier peint','Préparation des murs','Peinture de façade'),
  devices:['Murs','Plafond','Boiseries','Papier peint','Façade','Autre']},
 plombier:{name:'Plombier',family:building,
  services:onSite('Recherche et réparation de fuite','Débouchage','Remplacement d’un robinet','Réparation ou remplacement de WC','Remplacement d’un chauffe-eau','Pose d’un lavabo ou d’un évier'),
  devices:['Chauffe-eau','Robinetterie','WC','Douche ou baignoire','Adoucisseur','Pompe de relevage','Autre']},
 serrurier:{name:'Serrurier',family:building,
  services:onSite('Ouverture de porte claquée','Ouverture de porte verrouillée','Remplacement d’un cylindre','Remplacement d’une serrure','Blindage de porte','Mise en sécurité après effraction'),
  devices:['Serrure','Porte blindée','Porte de garage','Rideau métallique','Autre']},
 vitrier:{name:'Vitrier',family:building,
  services:onSite('Remplacement d’une vitre cassée','Remplacement d’un double vitrage','Mise en sécurité après un bris de vitre','Remplacement d’une vitrine','Pose d’un miroir ou d’une crédence','Pose d’une paroi de douche'),
  devices:['Simple vitrage','Double vitrage','Vitrine','Miroir','Paroi de douche','Autre']},
 informatique:{name:'Dépanneur informatique',family:onCall,
  services:[...onSite('Diagnostic','Installation d’une box et du Wi-Fi','Sauvegarde de données','Suppression de virus','Installation d’une imprimante'),{label:'Assistance à distance',remote:true}],
  devices:['PC portable','PC fixe','Mac','Téléphone','Tablette','Imprimante','Réseau','Serveur / NAS','Autre']},
 jardinier:{name:'Jardinier-paysagiste',family:onCall,
  services:onSite('Tonte de pelouse','Taille de haies','Débroussaillage','Désherbage et entretien des massifs','Plantation','Création de gazon'),
  devices:['Pelouse','Haie','Massif','Arbre','Arrosage automatique','Robot de tonte','Autre']},
 pisciniste:{name:'Pisciniste',family:onCall,
  services:onSite('Remise en service après l’hiver','Hivernage','Nettoyage et traitement de l’eau','Remplacement de la pompe ou du filtre','Recherche de fuite','Remplacement du liner'),
  devices:['Piscine','Pompe','Filtre','Électrolyseur','Volet','Pompe à chaleur','Spa','Autre']},
 ramoneur:{name:'Ramoneur',family:onCall,
  services:onSite('Ramonage de cheminée','Ramonage d’insert ou de poêle à bois','Ramonage de poêle à granulés','Débistrage','Tubage d’un conduit','Pose d’un chapeau de cheminée'),
  devices:['Cheminée ouverte','Insert','Poêle à bois','Poêle à granulés','Chaudière','Autre']},
 electromenager:{name:'Réparateur d’électroménager',family:onCall,
  services:onSite('Diagnostic de panne','Réparation de lave-linge ou de sèche-linge','Réparation de lave-vaisselle','Réparation de réfrigérateur ou de congélateur','Réparation de four ou de plaque de cuisson','Remplacement d’une pièce'),
  devices:['Lave-linge','Sèche-linge','Lave-vaisselle','Réfrigérateur ou congélateur','Four','Plaque de cuisson','Hotte','Autre']}
} satisfies Record<string,{name:string;family:typeof families[number];services:{label:string;remote:boolean}[];devices:string[]}>;
export type Trade=keyof typeof trades;
export const tradeIds=Object.keys(trades) as [Trade,...Trade[]];

// Modules au choix. « id » est aussi la page du menu. Planning, clients et interventions sont toujours là.
export const modules=[
 {id:'estimates',name:'Devis',text:'Prépare une estimation, imprime-la, puis planifie l’intervention.'},
 {id:'rates',name:'Catalogue',text:'Tes prestations et tes prix, repris dans tes fiches.'},
 {id:'tasks',name:'Rappels',text:'Les choses à faire, avec une échéance.'},
 {id:'devices',name:'Matériel',text:'Les appareils de tes clients, leur garantie et leur entretien.'},
 {id:'finance',name:'Finances',text:'Tes encaissements, tes dépenses et ton bilan.'},
 {id:'billing',name:'Facturation',text:'Tes factures et tes avoirs numérotés, en PDF.'}
] as const;
export type ModuleId=typeof modules[number]['id'];
export const planned='Prévu : appels ratés et demandes, estimation des cotisations.';
