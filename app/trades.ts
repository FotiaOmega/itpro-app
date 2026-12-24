const onSite=(...labels:string[])=>labels.map(label=>({label,remote:false}));
// Métiers prêts. Les prestations sont des noms proposés, sans prix : chaque entreprise fixe les siens.
export const trades={
 electricien:{name:'Électricien',
  services:onSite('Dépannage électrique','Remplacement d’une prise ou d’un interrupteur','Pose d’un luminaire','Remplacement du tableau électrique','Ajout d’un circuit','Mise en sécurité de l’installation'),
  devices:['Tableau électrique','Chauffage électrique','Ventilation (VMC)','Interphone','Alarme','Volet ou portail motorisé','Borne de recharge','Autre']},
 plombier:{name:'Plombier',
  services:onSite('Recherche et réparation de fuite','Débouchage','Remplacement d’un robinet','Réparation ou remplacement de WC','Remplacement d’un chauffe-eau','Pose d’un lavabo ou d’un évier'),
  devices:['Chauffe-eau','Robinetterie','WC','Douche ou baignoire','Adoucisseur','Pompe de relevage','Autre']},
 chauffagiste:{name:'Chauffagiste',
  services:onSite('Entretien annuel de chaudière','Dépannage de chauffage','Remplacement d’un radiateur','Désembouage du circuit','Remplacement d’un circulateur','Entretien de pompe à chaleur'),
  devices:['Chaudière gaz','Chaudière fioul','Pompe à chaleur','Poêle','Chauffe-eau','Radiateur','Plancher chauffant','Thermostat','Autre']},
 informatique:{name:'Dépanneur informatique',
  services:[...onSite('Diagnostic','Installation d’une box et du Wi-Fi','Sauvegarde de données','Suppression de virus','Installation d’une imprimante'),{label:'Assistance à distance',remote:true}],
  devices:['PC portable','PC fixe','Mac','Téléphone','Tablette','Imprimante','Réseau','Serveur / NAS','Autre']}
} satisfies Record<string,{name:string;services:{label:string;remote:boolean}[];devices:string[]}>;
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
