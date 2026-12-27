import type {Guide,Scene,Step} from './help';
import type {Panel} from './ui';
import {worksite} from './trades';

// Les parcours « Fais-le avec moi ». Une étape désigne une marque « data-help », dit un seul geste, et se termine quand l'application montre qu'il est fait.
const on=(...types:Panel['type'][])=>({panel}:Scene)=>!!panel&&types.includes(panel.type);
const free=({panel}:Scene)=>!panel;
// Le devis d'essai, une fois enregistré : c'est là que l'exercice reprend si l'artisan a fermé la fenêtre.
const mine=({work}:Scene):Panel|null=>{const q=work?.rows.quotes.at(-1);return q?{type:'quote',id:q.id}:null};
const quoteOpen=({panel,work}:Scene)=>panel?.type==='quote'?work?.rows.quotes.find(q=>q.id===panel.id):undefined;

// Demandées une seule fois, avant le premier devis.
const legal='Tes informations légales',told=({work}:Scene)=>!!work?.book.issuer,asked={part:legal,at:on('issuer'),write:true};
const box=(target:string,say:string,more:Partial<Step>={}):Step=>({...asked,target,say,done:(_,s)=>s.filled(target),skip:told,...more});
const issuer:Step[]=[
 box('issuer.form','Choisis « Entreprise individuelle » si tu travailles à ton nom, micro-entreprise comprise.'),
 box('issuer.legal','Écris ton nom officiel : prénom et nom, ou le nom de ta société.'),
 box('issuer.company','Écris la forme de ta société, puis son capital. Les deux sont sur ton Kbis.',{skip:(scene,s)=>told(scene)||!s.shown('issuer.company')}),
 box('issuer.siren','Écris ton SIREN : les 9 premiers chiffres de ton SIRET.'),
 box('issuer.address','Écris l’adresse officielle de ton entreprise.'),
 box('issuer.contact','Ajoute ton téléphone ou ton e-mail. Ton client doit pouvoir te joindre.',{optional:true}),
 box('issuer.tax','Choisis ton régime de TVA. Regarde ton courrier des impôts : ne devine pas.'),
 box('issuer.vat','Écris ton numéro de TVA. Il commence par FR et finit par ton SIREN.',{skip:(scene,s)=>told(scene)||!s.shown('issuer.vat')}),
 box('issuer.insurance','Écris ton assureur, son adresse et la zone couverte, si ton métier doit être assuré. Sinon, passe.',{optional:true}),
 box('issuer.mediator','Écris le nom et l’adresse de ton médiateur, si tu travailles pour des particuliers. Tu peux aussi le faire plus tard.',{optional:true}),
 box('issuer.initial','Écris 1 si tu n’as jamais fait de facture. Sinon, continue tes anciens numéros.'),
 box('issuer.instructions','Dis à ton client comment te payer : espèces, chèque ou virement.'),
 {part:legal,at:on('issuer'),skip:told,target:'issuer.save',say:'Relis, puis enregistre. Tu n’auras plus à le refaire.',done:told}
];

const make='Commencer le devis',who='Ton client',work='Ton travail et son prix',rest='Délai et acompte',keep='Enregistrer',paper=on('estimate');
const saved=(scene:Scene)=>!!quoteOpen(scene);

export const guides:Record<string,Guide>={
 quote:{title:'Faire un devis',module:'estimates',start:{page:'home'},steps:[
  {part:make,at:free,target:['quote.new','nav.add'],say:({work})=>work?.page==='estimates'?'Touche « Devis », en haut de la liste.':'Touche « Ajouter », le bouton avec un plus.',done:on('new','issuer','estimate','quote')},
  {part:make,at:on('new'),target:'new.quote',say:'Choisis « Devis ».',done:on('issuer','estimate','quote')},
  ...issuer,
  {part:who,at:paper,target:['client.list','client.name'],write:true,say:'Écris les premières lettres du nom. Si ton client est dans la liste, touche-le. Sinon, écris son nom en entier.',
   done:({facts})=>!!facts.client,missing:'Il manque le client. Touche un nom dans la liste, ou écris un nouveau nom en entier.'},
  {part:who,at:paper,target:'client.new',optional:true,say:'Ajoute son téléphone et son adresse si tu les as. L’adresse sera écrite sur le devis.',topic:'client.street',
   skip:({facts})=>facts.client==='known',done:({facts})=>!!facts.reach},
  {part:work,at:paper,target:'line.label',write:true,say:({work})=>work?.company.services.length&&work.company.modules.includes('rates')?'Écris ce que tu vas faire, ou choisis-le dans « Catalogue ».':'Écris ce que tu vas faire, avec tes mots.',
   done:({facts})=>!!facts.named,missing:'Il manque le nom du travail.'},
  {part:work,at:paper,target:'line.price',write:true,say:'Écris le prix d’une unité. Tu en fais plusieurs ? Change aussi la quantité, juste à côté.',done:({facts})=>!!facts.priced,missing:'Il manque un prix ou une quantité.'},
  {part:work,at:paper,target:'line.total',say:'Voici le total. Pour un autre travail, écris-le dans « Ajouter une ligne ». Sinon, touche « Suite ».'},
  {part:rest,at:paper,target:'quote.timing',optional:true,write:true,say:'Écris quand tu comptes faire le travail. Tu ne sais pas encore ? Passe.',done:({facts})=>!!facts.timing},
  {part:rest,at:paper,target:'quote.waste',optional:true,write:true,say:'Écris ce que deviennent les déchets du chantier : la loi le demande pour des travaux. Vérifie le texte s’il est déjà rempli.',
   skip:({work})=>!work||!worksite(work.company.trade),done:({facts})=>facts.waste==='own'},
  {part:rest,at:paper,target:'quote.withdrawal',skip:(_,s)=>!s.shown('quote.withdrawal'),say:'Tu fournis du matériel ? Choisis « avec du matériel fourni ». Sinon, garde le choix proposé.'},
  {part:rest,at:paper,target:'quote.deposit',optional:true,write:true,say:'Écris un pourcentage si tu veux une part à l’avance, par exemple 30. Sinon, passe.',done:({facts})=>Number(facts.deposit)>0},
  {part:keep,at:paper,target:'quote.save',say:'Enregistre le devis. Ton client ne reçoit rien pour l’instant.',done:saved}
 ],end:{say:'Ton devis est prêt. Pour l’instant, il est enregistré dans ton espace.',next:[{label:'L’envoyer',guide:'send'},{label:'Le faire signer',guide:'agree'}]}},

 issuer:{title:'Remplir tes informations légales',start:{panel:'issuer'},steps:issuer,end:{say:'Tes informations sont enregistrées. Elles seront reprises sur chaque devis et chaque facture.',next:[{label:'Faire un devis',guide:'quote'}]}},

 send:{title:'Envoyer un devis',module:'estimates',start:{page:'estimates'},steps:[
  {part:'Le bon devis',at:free,target:'quote.line',say:'Touche le devis à envoyer.',done:on('quote','message')},
  {part:'Le PDF',at:on('quote'),target:['pdf.share','pdf.download'],say:'Commence par le PDF : partage-le avec ta messagerie, ou télécharge-le. Touche « Suite » quand c’est fait.',topic:'pdf.download'},
  {part:'Le message',at:on('quote'),target:'quote.send',say:'Le message est déjà écrit. Touche ce bouton pour le relire.',done:on('message')},
  {part:'Le message',at:on('message'),target:['message.mail','message.copy'],say:'Relis, ouvre ton e-mail, ajoute le PDF, puis envoie. Burodepoche n’envoie rien à ta place.'}
 ],end:{say:'Quand ton client te répond, note sa réponse sur la fiche du devis.',next:[{label:'Le faire signer',guide:'agree'}]}},

 agree:{title:'Faire signer un devis',module:'estimates',start:{page:'estimates'},steps:[
  {part:'Le bon devis',at:free,target:'quote.line',say:'Touche le devis à faire signer.',done:on('quote','agreement')},
  {part:'Le bon devis',at:on('quote'),target:'quote.agree',say:'Touche « Accord du client ».',done:scene=>on('agreement','issuer')(scene)||!!quoteOpen(scene)?.accepted},
  {part:'La signature',at:on('agreement'),target:'agree.signer',say:'Vérifie le nom de la personne qui signe.'},
  {part:'La signature',at:on('agreement'),target:['agree.sign','agree.date'],wait:true,say:'Tends ton appareil à ton client : il signe dans le cadre. Un papier est déjà signé ? Coche la case au-dessus.',
   done:({facts})=>!!facts.signed,missing:'Il manque la signature, ou la case d’un accord déjà donné par écrit.'},
  {part:'La signature',at:on('agreement'),skip:(_,s)=>!s.shown('agree.early'),target:'agree.early',say:'Ton client veut que tu commences tout de suite ? C’est à lui de cocher cette case.'},
  {part:'Enregistrer',at:on('agreement'),target:'agree.save',say:'Enregistre l’accord. Ensuite, le devis ne change plus.',done:scene=>!!quoteOpen(scene)?.accepted}
 ],end:{say:'L’accord est enregistré. Le devis ne change plus.',next:[{label:'Planifier {the}',topic:'quote.plan'}]}},

 again:{title:'Refaire un devis',module:'estimates',start:{page:'estimates'},steps:[
  {part:'Le bon devis',at:free,target:'quote.line',say:'Touche le devis que tu veux refaire. Regarde aussi dans l’onglet « Acceptés ».',done:on('quote','estimate')},
  {part:'Le bon devis',at:on('quote'),target:'quote.copy',say:'Touche « Dupliquer ». L’ancien devis ne change pas.',done:on('estimate')},
  {part:'Vérifier',at:paper,target:'client.name',say:'Vérifie le client. Touche « Changer » si c’est pour quelqu’un d’autre.'},
  {part:'Vérifier',at:paper,target:['line.row','line.label'],say:'Vérifie les lignes et les prix. Touche une ligne pour la corriger.'},
  {part:'Vérifier',at:paper,target:'quote.until',say:'Vérifie jusqu’à quand ces prix sont valables.'},
  {part:'Enregistrer',at:paper,target:'quote.save',say:'Enregistre. Le nouveau devis aura son propre numéro.',done:saved}
 ],end:{say:'Ton nouveau devis est prêt. L’ancien n’a pas changé.',next:[{label:'L’envoyer',guide:'send'}]}},

 training:{title:'Je fais mon premier devis',start:{page:'home'},steps:[
  {part:'Retrouver la création d’un devis',at:free,target:'nav.add',say:'Ceci est un essai : rien n’est envoyé. Touche « Ajouter », le bouton avec un plus.',done:on('new','estimate','quote')},
  {part:'Retrouver la création d’un devis',at:on('new'),target:'new.quote',say:'Choisis « Devis ».',done:on('estimate','quote')},
  {part:'Choisir la cliente',at:paper,target:['client.list','client.name'],say:'Écris « Mul », puis touche Mme Muller dans la liste.',done:({facts})=>facts.client==='known',missing:'Écris « Mul » dans la case, puis touche le nom de Mme Muller.'},
  {part:'Ajouter le travail',at:paper,target:'line.label',write:true,say:'Écris un travail. Par exemple : « {service} ». Tu peux aussi le prendre dans « Catalogue ».',done:({facts})=>!!facts.named,missing:'Écris le nom d’un travail, ou choisis-le dans « Catalogue ».'},
  {part:'Ajouter le travail',at:paper,target:'line.price',write:true,say:'Écris 250 dans la case du prix. C’est un prix inventé, pour compter sans effort.',done:({facts})=>facts.unit===25000,missing:'Pour l’exercice, écris 250 dans la case du prix.'},
  {part:'Ajouter le travail',at:paper,target:'line.qty',write:true,say:'Écris 4 dans « Quantité ».',done:({facts})=>facts.qty===4,missing:'Pour l’exercice, écris 4 dans « Quantité ».'},
  {part:'Ajouter le travail',at:paper,target:'line.total',say:'Le total est de 1 000 € : 4 fois 250 €. Burodepoche le calcule tout seul.'},
  {part:'Retrouver une partie repliée',at:paper,target:'quote.fold',say:'Touche « Lieu, dates, acompte, note » pour ouvrir cette partie.',done:(_,s)=>s.shown('quote.deposit')},
  {part:'Demander un acompte',at:paper,target:'quote.deposit',write:true,say:'Écris 30 : tu demandes 30 % du prix à l’avance.',done:({facts})=>facts.deposit===30,missing:'Pour l’exercice, écris 30.'},
  {part:'Demander un acompte',at:paper,target:'quote.deposit',say:'« Soit 300 € » : c’est la somme que tu demandes. Personne n’a encore payé, et aucun paiement n’est enregistré.'},
  {part:'Enregistrer et relire',at:paper,target:'quote.save',say:'Enregistre le devis d’essai.',done:saved},
  {part:'Enregistrer et relire',open:mine,at:on('quote'),target:'quote.paper',say:'Voici ce que ton client lirait. Ce devis est marqué « EXEMPLE ». Fais défiler, puis touche « Suite ».'},
  {part:'Corriger une quantité',open:mine,at:on('quote'),target:'quote.edit',say:'Une erreur ? Touche « Modifier ».',done:on('estimate')},
  {part:'Corriger une quantité',open:mine,at:paper,target:'line.row',say:'Touche la ligne pour la rouvrir.',done:(_,s)=>s.shown('line.qty')},
  {part:'Corriger une quantité',open:mine,at:paper,target:'line.qty',write:true,say:'Remplace 4 par 5, et regarde le total changer.',done:({facts})=>facts.qty===5,missing:'Pour l’exercice, écris 5 dans « Quantité ».'},
  {part:'Corriger une quantité',open:mine,at:paper,target:'line.total',say:'Le total passe à 1 250 €.'},
  {part:'Corriger une quantité',open:mine,at:paper,target:'line.qty',write:true,say:'Remets 4, comme au départ.',done:({facts})=>facts.qty===4,missing:'Pour l’exercice, remets 4 dans « Quantité ».'},
  {part:'Corriger une quantité',open:mine,at:paper,target:'quote.save',say:'Le total est revenu à 1 000 €. Enregistre la correction.',done:saved}
 ],end:{say:'Tu as préparé ton premier devis d’essai. Aucun client n’a été contacté.',next:[{label:'Créer mon propre devis',run:'own'},{label:'Refaire l’exercice',run:'again'},{label:'Quitter l’entraînement',run:'quit'}]}}
};
