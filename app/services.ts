import type {Counter,FeatureId} from './plans';

// Les services extérieurs dont Arwetowa sait se servir. Chacun est écrit et essayé avec un prestataire simulé, puis fermé : sans clé, il est absent, et aucun écran n'en parle.
// « by » : le prestataire prévu. « counter » : le quota du mois qu'il consomme. « linked » : l'artisan a son propre compte chez lui.
export const services={
 alerte:{name:'Notifications sur tes appareils',by:'Apple, Google, Microsoft ou Mozilla, selon l’appareil',feature:'core'},
 sms:{name:'Envoi des SMS',by:'Brevo',feature:'sms',counter:'sms'},
 lettre:{name:'Lettre recommandée électronique',by:'AR24',feature:'registered',linked:'Ton numéro de compte AR24'},
 texte:{name:'Propositions de texte',by:'Anthropic',feature:'ai',counter:'ai'},
 lecture:{name:'Lecture d’un ticket en photo',by:'Anthropic',feature:'reading',counter:'ai'},
 devis:{name:'Lignes d’un devis proposées',by:'Anthropic',feature:'drafting',counter:'ai'},
 google:{name:'Publication sur ta fiche Google',by:'Google',feature:'google',linked:'Le chemin de ta fiche Google, «\u00a0accounts/…/locations/…\u00a0»'},
 facture:{name:'Envoi des factures électroniques',by:'ta plateforme agréée',feature:'einvoice',linked:'Ton numéro de compte chez elle'},
 carte:{name:'Distances et ordre de la tournée',by:'l’IGN, le service public des cartes',feature:'routes'},
 domaine:{name:'Ton propre nom de domaine',by:'Cloudflare',feature:'site'},
 visio:{name:'Diagnostic en vidéo',by:'Cloudflare, qui relaie l’image',feature:'video'},
 appel:{name:'Secrétaire téléphonique',by:'ton service de réponse téléphonique',feature:'phone',counter:'phone'},
 prix:{name:'Comparaison de tes prix d’achat',by:'les entreprises qui participent',feature:'prices'}
} as const satisfies Record<string,{name:string;by:string;feature:FeatureId;counter?:Counter;linked?:string}>;
export type ServiceId=keyof typeof services;
// Ce que le serveur dit ouvert, avec le quota du mois de chacun. Absent aujourd'hui.
export type Opened=Partial<Record<ServiceId,number>>;
export const serviceIds=Object.keys(services) as ServiceId[];
export const linkedIds=serviceIds.filter(id=>'linked' in services[id]);
// Les prestataires que les textes juridiques nomment. Un vrai prestataire ne s'ouvre pas avant d'être ici, même avec sa clé : ses clients auraient des données ailleurs sans qu'un texte le dise.
// Pour en ajouter un : la page « Confidentialité », l'annexe du contrat et le registre d'abord, puis son nom ici. « tests/services.mjs » compare les deux.
export const declared:readonly ServiceId[]=[];
