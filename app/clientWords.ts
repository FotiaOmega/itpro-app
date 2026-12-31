import {euros,pretty,shortDate} from './model';

// Ce que lit le client dans son espace. Les montants, les dates et les textes de loi viennent d'ailleurs : ici, seulement des phrases, qui le vouvoient.
const day=(d:string)=>pretty(d,{day:'numeric',month:'long',year:'numeric'});
export const french={
 title:'Espace client',loading:'Ouverture de votre espace…',offline:'Pas de connexion. Vérifiez votre réseau, puis réessayez.',failed:'Ce service est momentanément indisponible. Réessayez dans un instant.',retry:'Réessayer',
 // La porte.
 lost:'Ouvrez le lien reçu',lostText:'Votre espace s’ouvre avec le lien envoyé par votre artisan. S’il ne marche plus, demandez-lui en un nouveau.',
 door:(name:string)=>'Votre espace chez '+name,doorMail:(mail:string)=>'Pour vérifier que c’est bien vous, un code à 8 chiffres va partir à l’adresse '+mail+'.',
 doorSpoken:(name:string)=>'Tapez le code que '+name+' vous a donné.',doorNone:(name:string)=>'Demandez un code à '+name+' pour ouvrir votre espace.',
 ask:'Recevoir mon code',again:'Recevoir un autre code',sent:(mail:string)=>'Le code est parti à '+mail+'. Il arrive en une minute, parfois dans les courriers indésirables.',code:'Code à 8 chiffres',enter:'Ouvrir mon espace',confirm:'Confirmer',
 // L'accueil.
 hello:(name:string)=>'Bonjour '+name,todo:'À faire',nothing:'Rien à faire pour l’instant.',
 toSign:(total:number)=>'Devis à lire et à signer, '+euros(total),toDeposit:(sum:number)=>'Acompte à verser\u00a0: '+euros(sum),toPay:(sum:number,until:string)=>'À régler\u00a0: '+euros(sum)+', avant le '+shortDate(until),
 works:'Vos travaux',noWork:'Aucun travail pour l’instant.',at:(date:string,time:string)=>'Le '+day(date)+' à '+time,report:'Compte rendu',news:'Les nouvelles du chantier',photo:'Voir la photo en grand',
 papers:'Vos documents',noPaper:'Aucun document pour l’instant.',quotes:'Devis',bills:'Factures',
 states:{waiting:'À signer',expired:'Expiré',agreed:'Signé',refused:'Refusé',dropped:'Abandonné',due:'À régler',paid:'Payée',cancelled:'Annulée',credit:'Avoir'},
 // « e » : le mot du métier est au féminin, comme une intervention.
 job:(state:'plan'|'actif'|'fini',e:string)=>({plan:'Prévu'+e,actif:'En cours',fini:'Terminé'+e})[state],
 warranties:'Vos garanties',covered:(until:string)=>'Sous garantie jusqu’au '+day(until),over:(until:string)=>'Garantie terminée depuis le '+day(until),
 // Un document ouvert.
 back:'Retour',pdf:'Préparer le PDF',making:'Préparation…',save:'Enregistrer le PDF',noPdf:'Le PDF n’a pas pu être préparé. Imprimez la page.',print:'Imprimer',
 owe:(sum:number,until:string)=>'Il reste '+euros(sum)+' à régler avant le '+day(until)+'.',how:'Comment régler',recall:(number:string)=>'Rappelez le numéro '+number+' avec votre règlement.',
 deposit:(sum:number,from:string)=>'Un acompte de '+euros(sum)+' est à verser'+(from?' à partir du '+day(from):'')+'.',signedOn:(date:string,who:string,mailed:boolean)=>'Signé le '+day(date)+' par '+who+'.'+(mailed?' Une copie complète est partie à votre adresse e-mail.':''),
 expired:(until:string)=>'Ce devis n’est plus valable depuis le '+day(until)+'. Demandez-en un nouveau.',
 // La signature.
 sign:'Signer ce devis',signer:'Votre prénom et votre nom',ink:'Votre signature',inkWords:['Effacer','Signez du doigt','Zone de signature'] as [string,string,string],
 housing:'J’ai lu l’attestation pour la TVA réduite, écrite dans le devis, et je la signe en même temps.',
 order:'Signer et commander, avec obligation de paiement',proof:'L’heure, votre appareil, votre adresse internet et votre adresse e-mail sont gardés avec le devis\u00a0: ils prouvent votre accord.',
 noMail:(name:string)=>'Pour signer ici, il faut une adresse e-mail. Demandez à '+name+' d’ajouter la vôtre.',
 fresh:'Avant de signer, confirmez que c’est bien vous.',done:'C’est signé. Une copie part à votre adresse e-mail.',
 refuse:'Je ne donne pas suite',why:'Une raison à lui dire (facultatif)',refuseSure:'Refuser ce devis',keep:'Revenir',
 // La rétractation. Les deux boutons portent les mots de la loi.
 quit:'Renoncer au contrat ici',quitTitle:'Renoncer à ce contrat',quitText:(number:string,label:string)=>'Vous déclarez renoncer au contrat du devis '+number+', «\u00a0'+label+'\u00a0».',quitMail:'Adresse e-mail où recevoir l’accusé de réception',quitSure:'Confirmer la rétractation',
 quitSent:'Votre rétractation est envoyée. L’accusé de réception, avec la date et l’heure, est parti par e-mail.',
 // Écrire.
 write:(name:string)=>'Écrire à '+name,text:'Votre message',send:'Envoyer',you:'Vous',meet:'Demander un rendez-vous',wish:'Jour souhaité (facultatif)',part:'Moment',parts:{'':'Peu importe',am:'Le matin',pm:'L’après-midi'},need:'Pour quoi faire',ask2:'Envoyer la demande',told:'C’est envoyé.',
 abouts:{message:'',rdv:'Demande de rendez-vous',retractation:'Rétractation',accord:'Devis signé',refus:'Devis refusé'},wished:(date:string,part:string)=>[date&&'souhaité le '+day(date),part].filter(Boolean).join(', '),
 call:'Appeler',mail:'E-mail',
 // Le pied de page.
 about:(name:string)=>name+' utilise Arwetowa pour suivre ses devis et ses chantiers. Pour lire, corriger ou effacer vos données, écrivez-lui.',privacy:'Ce que deviennent vos données',leave:'Fermer mon espace sur cet appareil',left:'Votre espace est fermé sur cet appareil. Le lien reçu le rouvre.',
 preview:'Aperçu\u00a0: ton client signe, paie et écrit ici.'
};
export type ClientWords=typeof french;
