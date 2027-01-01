// Les actions sensibles que l'artisan peut relire dans ses réglages. Une ligne garde l'action, l'heure et le type d'appareil :
// ni adresse IP, ni nom de client, ni contenu.
export const traces={
 login:'Connexion',
 loginRefused:'Second code refusé',
 loginSpare:'Connexion avec un code de secours',
 everywhere:'Tous les appareils déconnectés',
 doubleOn:'Double vérification activée',
 doubleOff:'Double vérification désactivée',
 issuer:'Informations légales modifiées',
 erased:'Client effacé',
 backup:'Sauvegarde téléchargée',
 taken:'Fiches emportées dans un dossier',
 invited:'Personne invitée',
 joined:'Personne arrivée dans l’équipe',
 removed:'Personne partie de l’équipe',
 role:'Rôle ou permissions modifiés',
 portalLink:'Accès donné à un client',
 portalCut:'Accès d’un client coupé',
 keyMade:'Accès donné à un autre logiciel',
 keyCut:'Accès d’un logiciel coupé',
 siteOn:'Site ou carte publiés',
 siteOff:'Site et carte fermés',
 domainOn:'Nom de domaine relié au site',
 domainOff:'Nom de domaine retiré',
 reviewHidden:'Avis d’un client retiré',
 relay:'Chantier transmis à un confrère',
 mission:'Travail confié à un confrère',
 closed:'Compte fermé',
 reopened:'Compte rouvert'
};
export type Trace=keyof typeof traces;
export type TraceLine={at:number;action:Trace;device:string};
// Douze mois : assez pour retrouver une connexion que l'on ne reconnaît pas, puis la nuit l'efface.
export const traceDays=365;

// « iPhone, Safari » : assez pour reconnaître son appareil, trop peu pour suivre quelqu'un.
const systems:[RegExp,string][]=[[/iPhone|iPod/,'iPhone'],[/iPad/,'iPad'],[/Android/,'Android'],[/Windows/,'Windows'],[/Macintosh/,'Mac ou iPad'],[/CrOS/,'Chromebook'],[/Linux/,'Linux']];
const browsers:[RegExp,string][]=[[/Edg/,'Edge'],[/OPR\//,'Opera'],[/SamsungBrowser/,'Samsung Internet'],[/Firefox|FxiOS/,'Firefox'],[/Chrome|CriOS/,'Chrome'],[/Safari/,'Safari']];
export function deviceName(agent:string){
 const find=(list:[RegExp,string][])=>list.find(([test])=>test.test(agent))?.[1];
 return [find(systems),find(browsers)].filter(Boolean).join(', ')||'Appareil inconnu';
}
