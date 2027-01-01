import {hourText} from './dates';
import {euros,pretty,readable,shortDate} from './model';
import {earlyRequest} from './quotes';
import type {Tongue} from './tongues';

// Ce que lit le client dans son espace. Les montants, les dates et les textes de loi viennent d'ailleurs : ici, seulement des phrases, qui le vouvoient.
const day=(d:string)=>pretty(d,{day:'numeric',month:'long',year:'numeric'});
export const french={
 tongue:'' as Tongue|'',short:(d:string)=>shortDate(d),bill:(kind:'invoice'|'deposit'|'credit')=>({invoice:'Facture',deposit:'Facture d’acompte',credit:'Avoir'})[kind],quote:'Devis',serial:(n:string)=>'N° '+n,
 // Un refus du serveur, écrit en français, tel qu'il se lit ici.
 problem:(text:string)=>text,
 title:'Espace client',loading:'Ouverture de votre espace…',offline:'Pas de connexion. Vérifiez votre réseau, puis réessayez.',failed:'Ce service est momentanément indisponible. Réessayez dans un instant.',retry:'Réessayer',
 // La porte.
 lost:'Ouvrez le lien reçu',lostText:'Votre espace s’ouvre avec le lien envoyé par votre artisan. S’il ne marche plus, demandez-lui en un nouveau.',
 door:(name:string)=>'Votre espace chez '+name,doorMail:(mail:string)=>'Pour vérifier que c’est bien vous, un code à 8 chiffres va partir à l’adresse '+mail+'.',
 doorSpoken:(name:string)=>'Tapez le code que '+name+' vous a donné.',doorNone:(name:string)=>'Demandez un code à '+name+' pour ouvrir votre espace.',
 ask:'Recevoir mon code',again:'Recevoir un autre code',sent:(mail:string)=>'Le code est parti à '+mail+'. Il arrive en une minute, parfois dans les courriers indésirables.',code:'Code à 8 chiffres',enter:'Ouvrir mon espace',confirm:'Confirmer',
 // L'accueil.
 away:(back:string,text:string)=>'Absent en ce moment, de retour le '+day(back)+'. '+(text?text+' ':'')+'Vos messages sont bien reçus, la réponse viendra au retour.',
 hello:(name:string)=>'Bonjour '+name,todo:'À faire',nothing:'Rien à faire pour l’instant.',
 toSign:(total:number)=>'Devis à lire et à signer, '+euros(total),toDeposit:(sum:number)=>'Acompte à verser\u00a0: '+euros(sum),toPay:(sum:number,until:string)=>'À régler\u00a0: '+euros(sum)+', avant le '+shortDate(until),
 works:'Vos travaux',noWork:'Aucun travail pour l’instant.',at:(date:string,time:string)=>'Le '+day(date)+' à '+hourText(time),report:'Compte rendu',news:'Les nouvelles du chantier',photo:'Voir la photo en grand',
 papers:'Vos documents',noPaper:'Aucun document pour l’instant.',quotes:'Devis',bills:'Factures',
 // Ses autres documents, et ceux qu'il dépose.
 filed:'Autres documents',insured:(name:string)=>'Attestations de '+name,open:'Ouvrir',byYou:'Déposé par vous',drop:'Déposer un document',dropHint:'Un PDF ou une photo, 10\u00a0Mo au plus.',dropping:'Envoi du document…',dropped:'Document envoyé.',badFile:'Ce fichier ne peut pas être lu. Choisissez un PDF ou une photo.',bigFile:'Ce fichier est trop lourd\u00a0: 10\u00a0Mo au plus.',
 states:{waiting:'À signer',expired:'Expiré',agreed:'Signé',refused:'Refusé',dropped:'Abandonné',due:'À régler',paid:'Payée',cancelled:'Annulée',credit:'Avoir'},
 // « e » : le mot du métier est au féminin, comme une intervention.
 job:(state:'plan'|'actif'|'fini',e:string)=>({plan:'Prévu'+e,actif:'En cours',fini:'Terminé'+e})[state],
 warranties:'Vos garanties',covered:(until:string)=>'Sous garantie jusqu’au '+day(until),over:(until:string)=>'Garantie terminée depuis le '+day(until),
 // Un devis traduit : sa traduction d'abord, puis l'original, qui engage.
 original:'Le devis',version:'Traduction',
 // Un document ouvert.
 back:'Retour',pdf:'Préparer le PDF',making:'Préparation…',save:'Enregistrer le PDF',noPdf:'Le PDF n’a pas pu être préparé. Imprimez la page.',print:'Imprimer',
 owe:(sum:number,until:string)=>'Il reste '+euros(sum)+' à régler avant le '+day(until)+'.',how:'Comment régler',recall:(number:string)=>'Rappelez le numéro '+number+' avec votre règlement.',
 deposit:(sum:number,from:string)=>'Un acompte de '+euros(sum)+' est à verser'+(from?' à partir du '+day(from):'')+'.',signedOn:(date:string,who:string,mailed:boolean)=>'Signé le '+day(date)+' par '+who+'.'+(mailed?' Une copie complète est partie à votre adresse e-mail.':''),
 expired:(until:string)=>'Ce devis n’est plus valable depuis le '+day(until)+'. Demandez-en un nouveau.',
 // La signature.
 sign:'Signer ce devis',signer:'Votre prénom et votre nom',ink:'Votre signature',inkWords:['Effacer','Signez du doigt','Zone de signature'] as [string,string,string],
 housing:'J’ai lu l’attestation pour la TVA réduite, écrite dans le devis, et je la signe en même temps.',early:earlyRequest,
 order:'Signer et commander, avec obligation de paiement',proof:'L’heure, votre appareil, votre adresse internet et votre adresse e-mail sont gardés avec le devis\u00a0: ils prouvent votre accord.',
 noMail:(name:string)=>'Pour signer ici, il faut une adresse e-mail. Demandez à '+name+' d’ajouter la vôtre.',
 fresh:'Avant de signer, confirmez que c’est bien vous.',done:'C’est signé. Une copie part à votre adresse e-mail.',
 refuse:'Je ne donne pas suite',why:'Une raison à lui dire (facultatif)',refuseSure:'Refuser ce devis',keep:'Revenir',
 // La rétractation. Les deux boutons portent les mots de la loi.
 quit:'Renoncer au contrat ici',quitTitle:'Renoncer à ce contrat',quitText:(number:string,label:string)=>'Vous déclarez renoncer au contrat du devis '+number+', «\u00a0'+label+'\u00a0».',quitMail:'Adresse e-mail où recevoir l’accusé de réception',quitSure:'Confirmer la rétractation',
 quitSent:'Votre rétractation est envoyée. L’accusé de réception, avec la date et l’heure, est parti par e-mail.',
 // Écrire.
 write:(name:string)=>'Écrire à '+name,text:'Votre message',send:'Envoyer',you:'Vous',meet:'Demander un rendez-vous',wish:'Jour souhaité (facultatif)',part:'Moment',parts:{'':'Peu importe',am:'Le matin',pm:'L’après-midi'},need:'Pour quoi faire',ask2:'Envoyer la demande',told:'C’est envoyé.',
 abouts:{message:'',rdv:'Demande de rendez-vous',retractation:'Rétractation',accord:'Devis signé',refus:'Devis refusé',besoin:'Demande',document:'Document déposé'},wished:(date:string,part:string)=>[date&&'souhaité le '+day(date),part].filter(Boolean).join(', '),
 call:'Appeler',mail:'E-mail',
 // Une demande sans compte : depuis le site, la carte ou le lien d'un parrain.
 lead:{title:'Demande',lostText:'Cette adresse n’est pas en ligne. Demandez la bonne à l’entreprise.',head:(name:string)=>'Demander un devis à '+name,meet:(name:string)=>'Réserver un créneau chez '+name,plain:(name:string)=>'Laisser votre besoin à '+name,
  sponsor:(name:string)=>'Un client de '+name+' vous recommande.',away:(back:string,text:string)=>'Absent en ce moment, de retour le '+day(back)+'. '+(text?text+' ':'')+'Votre demande sera traitée en priorité au retour.',
  name:'Votre nom',phone:'Téléphone',mail:'E-mail',either:'Un téléphone ou un e-mail suffit, pour vous répondre.',city:'Commune',need:'Ce qu’il vous faut',needHint:'Ex. Une fuite sous l’évier depuis hier',
  slot:'Choisissez un créneau',onDay:'Jour',onHour:'Heure',free:(date:string)=>pretty(date,{weekday:'long',day:'numeric',month:'long'}),noSlot:'Aucun créneau libre pour le moment. Laissez votre besoin, on vous rappelle.',other:'Aucun créneau ne me convient',back:'Revenir aux créneaux',
  more:'Ajouter un jour ou une photo',moreDay:'Ajouter un jour souhaité',photos:'Photos du besoin, quatre au plus',addPhoto:'Ajouter une photo',shot:(n:number)=>'Photo '+n,remove:'Enlever',preparing:'Préparation de la photo…',badPhoto:'Cette image ne peut pas être lue. Choisissez une photo JPEG, PNG ou WebP.',
  urgent:'C’est urgent',check:'Cochez la case ci-dessous pour continuer.',robot:'La vérification anti-robot ne répond pas. Rechargez la page, ou appelez.',closed:'Ce formulaire est fermé pour le moment. Appelez l’entreprise.',
  privacy:(name:string)=>name+' reçoit ces informations pour vous répondre et préparer votre devis. Elles sont gardées trois ans au plus si rien ne suit. Pour les lire, les corriger ou les effacer, écrivez à '+name+'.',
  send:'Envoyer ma demande',book:'Réserver ce créneau',sending:'Envoi…',done:'Votre demande est partie',doneText:(name:string)=>name+' vous répond dès que possible.',booked:(date:string,hour:string)=>'Le créneau du '+day(date)+' à '+hour+' vous est réservé. Vous recevrez une confirmation.',waiting:(back:string)=>'Vous êtes sur la liste d’attente, traitée en priorité au retour, le '+day(back)+'.',
  lostPhoto:'Votre demande est partie, mais une photo n’a pas pu suivre.',see:'Voir le site',again:'Envoyer une autre demande'},
 // Un avis, après un travail terminé.
 review:{title:'Votre avis',lostText:'Ce lien n’est plus valable. Demandez-en un nouveau à l’entreprise.',head:(name:string)=>'Votre avis sur '+name,about:(label:string,date:string)=>label+', le '+day(date)+'.',stars:'Votre note',star:(n:number)=>n+' sur 5',text:'Votre avis (facultatif)',name:'Le nom affiché avec votre avis',nameHint:'Ex. Alice M.',
  rule:(name:string)=>'Votre avis paraît tel quel sur le site de '+name+', avec ce nom, la date du travail et la date du jour. Il y reste trois ans au plus. Vous pouvez le corriger avec ce même lien.',send:'Publier mon avis',change:'Enregistrer la correction',done:'Merci, votre avis est publié.',hidden:'Votre avis a été retiré du site. Le motif vous a été envoyé par e-mail.',mine:(n:number)=>'Votre avis\u00a0: '+n+' sur 5',give:'Donner mon avis',fix:'Corriger mon avis'},
 // L'étiquette collée sur un matériel.
 tag:{title:'Votre matériel',lost:'Étiquette inconnue',lostText:'Cette étiquette ne mène plus à rien. Demandez-en une nouvelle à l’entreprise qui l’a collée.',unknown:'La date de garantie n’est pas renseignée. Appelez pour la connaître.',free:(name:string)=>'Une panne\u00a0? Appelez '+name+' avant toute réparation\u00a0: ce matériel est encore couvert.',paid:(name:string)=>'Une panne\u00a0? Appelez '+name+' pour un devis de dépannage.',mine:'Ouvrir la fiche'},
 // Des travaux en plus, découverts sur place : un lien reçu par SMS, sans code.
 extra:{title:'Travaux en plus',lostText:'Ce lien n’est plus valable. Demandez-en un nouveau à votre artisan.',about:(name:string,label:string)=>name+' vous propose des travaux en plus pour «\u00a0'+label+'\u00a0». Lisez le détail, puis répondez en bas de la page.',
  answer:'Votre réponse',order:'Accepter et commander, avec obligation de paiement',proof:'L’heure, votre appareil et votre adresse internet sont gardés avec le devis\u00a0: ils prouvent votre accord.',
  done:(date:string,who:string,mailed:boolean)=>'Accepté le '+day(date)+' par '+who+'. '+(mailed?'Une copie complète est partie à votre adresse e-mail.':'Enregistrez votre exemplaire en PDF, plus bas.'),refused:'Vous avez refusé ces travaux.'},
 // Un dépannage urgent : le prix s'accepte avant le départ.
 rush:{title:'Dépannage urgent',about:(name:string,date:string,time:string)=>name+' peut intervenir le '+day(date)+' vers '+time+'. Lisez le prix, puis répondez en bas de la page.',
  done:(date:string,who:string,mailed:boolean)=>'Accepté le '+day(date)+' par '+who+'. Votre artisan est prévenu. '+(mailed?'Une copie complète est partie à votre adresse e-mail.':'Enregistrez votre exemplaire en PDF, plus bas.'),refused:'Vous avez refusé ce dépannage. Votre artisan est prévenu.',
  card:'Une dernière étape avant le départ',cardText:(name:string)=>name+' demande de bloquer cette somme sur votre carte. Rien n’est débité avant la fin du travail.',
  noQuit:'Vous avez demandé cette réparation en urgence, chez vous\u00a0: vous ne pourrez pas y renoncer après votre accord. Tout autre travail demande un autre devis.'},
 // Un document transmis à quelqu'un qui n'est pas forcément un client : un avocat, un assureur.
 file:{title:'Document transmis',lostText:'Ce lien n’est plus valable. Demandez-en un nouveau à l’entreprise.',head:(name:string)=>name+' vous transmet un document',until:(date:string)=>'Le lien s’ouvre jusqu’au '+day(date)+'.',secret:'Il peut contenir des informations sur d’autres personnes. Ne le transmettez qu’à qui en a besoin.',open:'Télécharger le document',opening:'Téléchargement…'},
 // Payer en ligne. La phrase sur le crédit est celle de la loi (code de la consommation, L312-5, depuis le 20 novembre 2026) : elle ne se reformule pas.
 pay:{title:'Payer en ligne',lostText:'Ce lien ne sert plus. Demandez-en un nouveau à votre artisan.',button:'Payer en ligne',how:'Par carte, sur la page d’un prestataire de paiement.',
  abouts:{acompte:'Acompte',devis:'Tout le devis',facture:'Facture',urgence:'Avant le départ'},once:(sum:number)=>'Payer '+euros(sum)+' par carte',split:(n:number)=>'Payer en '+n+'\u00a0fois',
  credit:'Attention\u00a0! Un crédit coûte de l’argent et doit être remboursé.',lender:'En plusieurs fois, un prêteur étudie votre demande et fixe ses frais. Il vous montre tout avant votre accord.',
  hold:(sum:number)=>'Bloquer '+euros(sum)+' sur ma carte',holdText:(name:string)=>'Rien n’est débité maintenant. '+name+' encaisse cette somme une fois le travail terminé, ou la libère. Sans nouvelle, votre banque la libère au bout de sept jours.',
  from:(date:string)=>'À partir du '+day(date)+'\u00a0: la loi vous laisse d’abord sept jours.',safe:(name:string)=>'Votre carte se tape chez le prestataire de paiement. Ni '+name+' ni Arwetowa ne la voient.',
  paid:(sum:number,date:string)=>'Payé\u00a0: '+euros(sum)+', le '+day(date)+'. Merci.',held:(sum:number,until:string)=>euros(sum)+' sont bloqués sur votre carte, au plus tard jusqu’au '+day(until)+'. Rien n’est débité pour l’instant.',freed:'La somme bloquée est libérée. Rien n’a été débité.',
  refused:'Le paiement n’a pas abouti. Rien n’a été débité. Vous pouvez recommencer.',waiting:'Votre banque confirme le paiement. Cette page se met à jour toute seule.',check:(name:string)=>'Votre paiement est arrivé. '+name+' le vérifie et revient vers vous.',nothing:'Il n’y a rien à payer ici pour l’instant.',
  test:'Version d’essai\u00a0: aucun argent ne bouge, et aucune carte n’est demandée.',testText:'Le prestataire ouvrirait ici sa page de paiement. Choisissez sa réponse.',testYes:'Répondre «\u00a0accepté\u00a0»',testNo:'Répondre «\u00a0refusé\u00a0»'},
 // L'artisan est en route.
 arrival:{title:'Suivre une arrivée',lostText:'Ce lien ne sert plus. Si vous attendez toujours, appelez votre artisan.',over:'Le suivi est terminé',overText:'Votre artisan est arrivé, ou il a arrêté le suivi.',
  head:(who:string,eta:string)=>who+' arrive vers '+hourText(eta),soon:(who:string)=>who+' arrive d’un instant à l’autre',left:(n:number)=>'Encore '+readable(n)+' environ. Cette page se met à jour toute seule.',late:(eta:string)=>'L’arrivée était prévue vers '+hourText(eta)+'.',
  map:'Voir sa position sur une carte',ago:(n:number)=>(n?'Position d’il y a '+n+' min':'Position reçue à l’instant')+', à cent mètres près. La carte s’ouvre sur un autre site.',call:(name:string)=>'Appeler '+name,stale:'Pas de nouvelle depuis un moment. L’heure affichée est la dernière reçue.',rule:'Ce suivi s’arrête à l’arrivée. Aucun trajet n’est gardé.'},
 // Montrer un problème en vidéo.
 visio:{title:'Montrer un problème en vidéo',lost:'Ce lien ne sert plus',lostText:'Demandez-en un nouveau à votre artisan.',head:(name:string)=>name+' vous propose une vidéo',what:'Montrez le problème avec l’appareil photo de votre téléphone. Il n’y a rien à installer.',
  direct:'La vidéo passe en direct. Elle n’est pas enregistrée.',photos:(name:string)=>name+' peut prendre des photos. Chacune s’annonce sur cet écran.',careful:'Ne filmez ni visage, ni papier personnel.',start:'Ouvrir ma caméra',asking:'Votre téléphone demande votre accord…',yours:'Ce que montre votre caméra',
  waiting:(name:string)=>'En attente de '+name,wait:'Votre caméra est prête. La vidéo commence dès que l’entreprise répond. Gardez cette page ouverte.',live:(name:string)=>name+' voit votre caméra',talk:'Restez au téléphone avec l’entreprise, ou parlez par la vidéo.',speak:'Parler par la vidéo',mute:'Couper mon micro',stop:'Arrêter la vidéo',
  taken:(n:number,name:string)=>n>1?n+' photos prises par '+name+'.':'1 photo prise par '+name+'.',refused:'La caméra est bloquée. Autorisez-la pour cette page dans votre navigateur, puis recommencez.',none:'Aucune caméra ne répond. Fermez les autres applications qui s’en servent, puis recommencez.',mic:'Le micro est bloqué. Autorisez-le pour cette page, ou restez au téléphone.',
  ended:'La vidéo est terminée',endedText:'Votre caméra est éteinte. Vous pouvez fermer cette page.'},
 // Un travail confié à un confrère, sans aucun prix.
 mission:{title:'Ordre de mission',lostText:'Ce lien ne sert plus. Demandez à votre confrère de vous en envoyer un autre.',head:(name:string)=>name+' vous confie un travail',taken:'Votre travail',refused:'C’est noté, votre confrère est prévenu.',done:'Travail rendu, merci',
  when:(date:string,time:string,minutes:number)=>'Le '+day(date)+' à '+hourText(time)+', '+readable(minutes)+' environ',route:'Itinéraire',todo:'À faire',things:'Matériel prévu',photos:'Photos',papers:'Plans et documents',take:'Je prends ce travail',refuse:'Je ne peux pas',
  after:'Vos photos de fin de chantier',add:'Ajouter une photo',sending:(n:number,all:number)=>'Photo '+n+' sur '+all+'…',sent:(n:number)=>n>1?n+' photos envoyées.':'1 photo envoyée.',report:'Votre compte rendu',reportHint:'Ex. Receveur posé, joint fait, essai d’eau sans fuite',finish:'Rendre le travail',
  doneText:(name:string)=>name+' a votre compte rendu. Une photo oubliée\u00a0? Ajoutez-la avec ce même lien.',until:(date:string)=>'Ce lien sert jusqu’au '+day(date)+'.',rule:'Ces informations ne servent qu’à ce travail\u00a0: ne les transmettez à personne d’autre.'},
 // Un chantier transmis par un confrère.
 relay:{title:'Chantier transmis',lostText:'Ce lien ne sert plus. Demandez à votre confrère de vous en envoyer un autre.',head:(name:string)=>name+' vous propose un chantier',where:(city:string)=>'À '+city,need:'Le besoin',agreed:'Le client a donné son accord pour que ses coordonnées vous soient transmises. Elles s’affichent si vous prenez le chantier.',take:'Je prends ce chantier',refuse:'Je ne peux pas',taken:'C’est à vous. Appelez le client.',contact:'Le client',keep:'L’ajouter à mes fiches Arwetowa',kept:'C’est ajouté. Le chantier vous attend sur votre accueil.',keepHint:'Vous avez Arwetowa sur cet appareil ? Le client et son besoin s’ajoutent à vos fiches.',photo:(n:number)=>'Voir la photo '+n+' en grand',signIn:'Connectez-vous d’abord à Arwetowa dans ce navigateur, puis revenez sur cette page.',refused:'C’est noté, votre confrère est prévenu.',rule:'Ces coordonnées ne servent qu’à ce chantier. Ne les transmettez à personne d’autre.'},
 // Le pied de page.
 about:(name:string)=>name+' utilise Arwetowa pour suivre ses devis et ses chantiers. Pour lire, corriger ou effacer vos données, écrivez-lui.',privacy:'Ce que deviennent vos données',leave:'Fermer mon espace sur cet appareil',left:'Votre espace est fermé sur cet appareil. Le lien reçu le rouvre.',
 preview:'Aperçu\u00a0: ton client signe, paie et écrit ici.'
};
export type ClientWords=typeof french;
