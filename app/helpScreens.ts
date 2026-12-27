import type {Move,Scene,ScreenHelp,ScreenId} from './help';
import type {ModuleId} from './trades';
import {quoteState} from './quotes';

// Ce que l'aide dit de chaque écran : sa tâche, les questions les plus utiles, les gestes qui comptent et comment corriger une erreur.
// TypeScript refuse un écran sans aide : « Record<ScreenId,…> ».
const quoteIn=({panel,work}:Scene)=>panel&&'id' in panel?work?.rows.quotes.find(q=>q.id===panel.id):undefined;
const stateIn=(scene:Scene)=>{const q=quoteIn(scene);return q&&quoteState(q,scene.work!.day)};
const signed=(scene:Scene)=>stateIn(scene)==='agreed';

const known:Partial<Record<ScreenId,ScreenHelp>>={
 home:{title:'L’accueil',about:'Ici, tu vois ton prochain travail, puis ce qui attend une réponse. L’argent du mois est plus bas.',asks:['new.quote','new.person','nav.search','nav.add'],kind:'list',next:'Touche « Ajouter » pour créer une fiche, ou ouvre celle qui t’attend.'},
 estimates:{title:'Tes devis',about:'Tous tes devis sont ici, rangés selon la réponse de ton client.',asks:['new.quote','quote.copy','quote.tabs'],guide:'quote',kind:'list',next:'Touche « Devis » pour en faire un, ou ouvre un devis de la liste.'},
 new:{title:'Ajouter une fiche',about:'Choisis ce que tu veux créer. Rien n’est enregistré tant que tu n’as pas rempli et enregistré la fiche.',asks:['new.quote','new.person','new.task'],guide:'quote',kind:'choice',next:'Touche le nom de la fiche à créer.'},
 estimate:{title:({panel})=>panel?.type==='estimate'&&panel.row.rev?'Modifier un devis':'Faire un devis',about:'Choisis ton client, écris le travail et son prix, puis enregistre. Le reste est facultatif ou déjà rempli.',
  asks:['quote.deposit','quote.withdrawal','line.price'],guide:'quote',acts:['quote.save'],kind:'form',fixes:['line.row','client.change'],next:'Choisis le client, écris le travail et son prix, puis enregistre.'},
 quote:{title:'Ton devis',about:'Le devis tel que ton client le lira. Tu peux l’envoyer, le faire signer ou le corriger.',asks:['quote.send','quote.agree','quote.edit'],guide:'send',
  acts:['quote.agree','quote.send','quote.collect','quote.refused','quote.dropped','quote.remove'],kind:scene=>signed(scene)?'final':'record',
  fix:scene=>signed(scene)?'Pour un autre prix, touche « Dupliquer », corrige le nouveau devis, puis fais-le signer. Si ton client ne veut plus, touche « Le client renonce ».'
   :['refused','dropped'].includes(stateIn(scene)??'')?'Ce devis est classé. Touche « Rouvrir » pour le reprendre.':'Ce devis est enregistré et se corrige encore. Touche « Modifier », change ce qu’il faut, puis enregistre.',
  fixes:['quote.edit','quote.copy'],next:'Relis le devis, puis envoie-le ou fais-le signer.'},
 agreement:{title:'L’accord de ton client',about:'Ton client relit le devis, puis signe sur ton écran. Ensuite, le devis ne change plus.',asks:['agree.sign','agree.written','agree.early'],guide:'agree',acts:['agree.save'],kind:'form',
  fix:'Avant d’enregistrer, « Effacer » vide la signature. Après, le devis ne se modifie plus.',next:'Fais signer ton client dans le cadre, puis enregistre l’accord.'},
 message:{title:'Le message à ton client',about:'Le texte est prêt. Relis-le, puis envoie-le avec ton e-mail ou ta messagerie.',asks:['message.body','message.mail','message.copy'],guide:'send',acts:['message.mail','message.done'],kind:'form',next:'Relis le message, puis touche « Ouvrir l’e-mail » ou « Copier ».'},
 issuer:{title:'Tes informations légales',about:'La loi demande de dire qui tu es sur un devis et une facture. Tu remplis ces cases une seule fois.',asks:['issuer.siren','issuer.tax','issuer.initial'],guide:'issuer',acts:['issuer.save'],kind:'form',
  fix:'Un document déjà signé ou émis garde les informations de son jour.',next:'Remplis les cases du haut vers le bas, puis enregistre.'}
};
export const screens=known as Record<ScreenId,ScreenHelp>;

// Un module masqué : ses fiches sont gardées, et l'artisan le réactive lui-même.
export const moduleOff:Record<ModuleId,string>={
 estimates:'Les devis sont désactivés dans ton espace. Tes devis enregistrés sont conservés.',
 rates:'Le catalogue est désactivé dans ton espace. Tes prestations enregistrées sont conservées.',
 tasks:'Les rappels sont désactivés dans ton espace. Tes rappels enregistrés sont conservés.',
 devices:'Le module « {things} » est désactivé dans ton espace. Tes fiches enregistrées sont conservées.',
 finance:'Les finances sont désactivées dans ton espace. Tes dépenses et tes règlements enregistrés sont conservés.',
 billing:'La facturation est désactivée dans ton espace. Tes factures enregistrées sont conservées.'
};
// Un envoi coupé a peut-être réussi. L'aide mène d'abord là où cela se vérifie.
export const doubts:Record<'journal'|'ledger'|'rows',{text:string;label:string;move:Move}>={
 journal:{text:'La connexion a été coupée. Je ne peux pas encore confirmer si le paiement a été enregistré. Vérifie d’abord le journal pour éviter de le noter deux fois.',label:'Vérifier le journal',move:{panel:'journal'}},
 ledger:{text:'La connexion a été coupée. Je ne peux pas encore confirmer si la facture a été créée. Vérifie d’abord le registre pour éviter d’en faire deux.',label:'Vérifier le registre',move:{page:'billing'}},
 rows:{text:'La connexion a été coupée. Je ne peux pas encore confirmer si ta fiche a été enregistrée. Actualise, puis regarde si elle est là avant de recommencer.',label:'Actualiser les données',move:{}}
};
