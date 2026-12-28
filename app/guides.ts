import {openVisit} from './activity';
import {activeModules} from './company';
import type {Guide,Scene,Sight,Step} from './help';
import {currentBills} from './invoicing';
import {euros} from './model';
import {balance} from './payments';
import {quoteTotal} from './quotes';
import {worksite,type ModuleId} from './trades';
import type {Page,Panel} from './ui';

// Les parcours « Fais-le avec moi ». Une étape désigne une marque « data-help », dit un seul geste, et se termine quand l'application montre qu'il est fait.
// « saves » attend la confirmation du serveur. Les montants viennent des calculs de l'application, jamais d'ici.
const on=(...types:Panel['type'][])=>({panel}:Scene)=>!!panel&&types.includes(panel.type);
const free=({panel}:Scene)=>!panel;
const inside=({panel}:Scene)=>!!panel;
const page=(id:Page)=>({panel,work}:Scene)=>!panel&&work?.page===id;
const elsewhere=(id:Page)=>({work}:Scene)=>work?.page!==id;
const has=({work}:Scene,id:ModuleId)=>!!work&&activeModules(work.company).includes(id);
const filled=(id:string)=>(_:Scene,s:Sight)=>s.filled(id);
const shown=(id:string)=>(_:Scene,s:Sight)=>s.shown(id);
const hidden=(id:string)=>(_:Scene,s:Sight)=>!s.shown(id);
// Une case à écrire, dans la fenêtre de « at ».
const write=(at:Step['at'],part:string,target:string,say:string,more:Partial<Step>={}):Step=>({part,at,target,say,write:true,done:filled(target),...more});
// Ouvrir une fiche neuve : le bouton de sa page, ou « Ajouter » partout ailleurs. La fiche d'un client a aussi les siens : le client est alors déjà choisi.
const opening=(part:string,at:Page,own:string,say:string,choice:string,pick:string,from:Panel['type'][],...to:Panel['type'][]):Step[]=>[
 {part,at:free,skip:elsewhere(at),target:own,say,done:on(...from,...to)},
 {part,at:free,skip:({work})=>work?.page===at,target:'nav.add',say:'Touche « Ajouter », le bouton avec un plus.',done:on(...from,...to)},
 {part,at:on(...from),target:choice,say:pick,done:on(...to)}
];
const anywhere:Panel['type'][]=['new','contact'];
const open='Ouvrir la fiche',who='Ton client',keep='Enregistrer';

// Le travail ouvert, et ce que son client doit encore.
const jobOpen=({panel,work}:Scene)=>panel?.type==='detail'?work?.rows.visits.find(v=>v.id===panel.id):undefined;
const left=(scene:Scene)=>{const v=jobOpen(scene),{work}=scene;return v&&work?balance(work.rows,v,work.book.docs).owed:0};
const owed=({work}:Scene)=>!!work&&work.rows.visits.some(v=>balance(work.rows,v,work.book.docs).owed>0);
const billed=(scene:Scene)=>{const v=jobOpen(scene);return !!v&&currentBills(scene.work!.book).has(v.id)};
// Seul ce qui reste à faire part dans l'agenda : le mois affiché peut n'avoir rien à copier.
const coming=({work}:Scene)=>!!work?.rows.visits.some(v=>openVisit(v)&&v.date.slice(0,7)===work.date.slice(0,7));
const copies=(scene:Scene)=>{const v=jobOpen(scene);return v?openVisit(v):page('calendar')(scene)&&coming(scene)};
const quoteOpen=({panel,work}:Scene)=>panel?.type==='quote'?work?.rows.quotes.find(q=>q.id===panel.id):undefined;

// Le client d'un devis ou d'un travail : déjà là, ou créé sur place.
const client=(at:Step['at'],why:string):Step[]=>[
 {part:who,at,target:['client.list','client.name'],write:true,say:'Écris les premières lettres du nom. Si ton client est dans la liste, touche-le. Sinon, écris son nom en entier.',
  done:({facts})=>!!facts.client,missing:'Il manque le client. Touche un nom dans la liste, ou écris un nouveau nom en entier.'},
 {part:who,at,target:'client.new',optional:true,say:why,topic:'client.street',skip:({facts})=>facts.client==='known',done:({facts})=>!!facts.reach}
];
const prevenir={label:'Prévenir mon client',topic:'job.message'};

// Demandées une seule fois, avant le premier devis ou la première facture. Seul, le guide passe ce qui est déjà rempli.
const legal='Tes informations légales',told=({work}:Scene)=>!!work?.book.issuer;
const issuer=(alone=false):Step[]=>{
 const known=(scene:Scene)=>!alone&&told(scene),only=(id:string)=>(scene:Scene,s:Sight)=>known(scene)||!s.shown(id);
 const box=(target:string,say:string,more:Partial<Step>={})=>write(on('issuer'),legal,target,say,{skip:known,...more});
 return [
  box('issuer.form','Choisis « Entreprise individuelle » si tu travailles à ton nom, micro-entreprise comprise.'),
  box('issuer.legal','Écris ton nom officiel : prénom et nom, ou le nom de ta société.'),
  box('issuer.company','Écris la forme de ta société, puis son capital. Les deux sont sur ton Kbis.',{skip:only('issuer.company')}),
  box('issuer.siren','Écris ton SIREN : les 9 premiers chiffres de ton SIRET.'),
  box('issuer.address','Écris l’adresse officielle de ton entreprise.'),
  box('issuer.contact','Ajoute ton téléphone ou ton e-mail. Ton client doit pouvoir te joindre.',{optional:true}),
  box('issuer.tax','Choisis ton régime de TVA. Regarde ton courrier des impôts : ne devine pas.'),
  box('issuer.vat','Écris ton numéro de TVA. Il commence par FR et finit par ton SIREN.',{skip:only('issuer.vat')}),
  box('issuer.insurance','Écris ton assureur, son adresse et la zone couverte, si ton métier doit être assuré. Sinon, passe.',{optional:true}),
  box('issuer.mediator','Écris le nom et l’adresse de ton médiateur, si tu travailles pour des particuliers. Tu peux aussi le faire plus tard.',{optional:true}),
  // Verrouillé dès la première facture.
  box('issuer.initial','Écris 1 si tu n’as jamais fait de facture. Sinon, continue tes anciens numéros.',{skip:scene=>known(scene)||!!scene.work?.book.docs.length}),
  box('issuer.instructions','Dis à ton client comment te payer : espèces, chèque ou virement.'),
  {part:legal,at:on('issuer'),skip:known,target:'issuer.save',say:'Relis, puis enregistre. Tu n’auras plus à le refaire.',...(alone?{saves:'issuer'}:{done:told})}
 ];
};

const make='Commencer le devis',work='Ton travail et son prix',rest='Délai et acompte',paper=on('estimate'),visit=on('visit'),when='Le jour et l’heure';
// Le devis d'essai, une fois enregistré : l'exercice le rouvre si l'artisan est ailleurs. « fixing » le rouvre pour le corriger.
const tried=({work}:Scene)=>work?.rows.quotes.at(-1);
const mine=(scene:Scene):Panel|null=>{const q=tried(scene);return q?{type:'quote',id:q.id}:null};
const fixing=(scene:Scene):Panel|null=>{const q=tried(scene);return q?{type:'estimate',row:q}:null};
// Le total de l'exercice : 1 000 €, avec 30 % à l'avance. Un devis d'essai enregistré trop tôt n'avance pas.
const exact=(scene:Scene)=>{const q=quoteOpen(scene);return !!q&&quoteTotal(q)===100000&&q.deposit===30};

export const guides:Record<string,Guide>={
 quote:{title:'Faire un devis',module:'estimates',start:{page:'home'},steps:[
  ...opening(make,'estimates','quote.new','Touche « Devis », en haut de la liste.','new.quote','Choisis « Devis ».',anywhere,'issuer','estimate','quote'),
  ...issuer(),
  ...client(paper,'Ajoute son téléphone et son adresse si tu les as. L’adresse sera écrite sur le devis.'),
  {part:work,at:paper,target:'line.label',write:true,say:scene=>scene.work?.company.services.length&&has(scene,'rates')?'Écris ce que tu vas faire, ou choisis-le dans « Catalogue ».':'Écris ce que tu vas faire, avec tes mots.',
   done:({facts})=>!!facts.named,missing:'Il manque le nom du travail.'},
  {part:work,at:paper,target:'line.price',write:true,say:'Écris le prix d’une unité. Tu en fais plusieurs ? Change aussi la quantité, juste à côté.',done:({facts})=>!!facts.priced,missing:'Il manque un prix ou une quantité.'},
  {part:work,at:paper,target:'line.total',say:'Voici le total. Pour un autre travail, écris-le dans « Ajouter une ligne ». Sinon, touche « Suite ».'},
  {part:rest,at:paper,target:'quote.timing',optional:true,write:true,say:'Écris quand tu comptes faire le travail, ou le temps qu’il te faut.',done:({facts})=>!!facts.timing},
  {part:rest,at:paper,target:'quote.waste',optional:true,write:true,say:'Écris ce que deviennent les déchets du chantier : la loi le demande pour des travaux. Vérifie le texte s’il est déjà rempli.',
   skip:({work})=>!work||!worksite(work.company.trade),done:({facts})=>facts.waste==='own'},
  {part:rest,at:paper,target:'quote.withdrawal',skip:hidden('quote.withdrawal'),say:'Tu fournis du matériel ? Choisis « avec du matériel fourni ». Sinon, garde le choix proposé.'},
  {part:rest,at:paper,target:'quote.deposit',optional:true,write:true,say:'Écris un pourcentage si tu veux une part à l’avance, par exemple 30. Sinon, passe.',done:({facts})=>Number(facts.deposit)>0},
  {part:keep,at:paper,target:'quote.save',say:'Enregistre le devis. Ton client ne reçoit rien pour l’instant.',saves:'quote'}
 ],end:{say:'Ton devis est prêt. Pour l’instant, il est enregistré dans ton espace.',next:[{label:'L’envoyer',guide:'send'},{label:'Le faire signer',guide:'agree'}]}},

 issuer:{title:'Remplir tes informations légales',start:{panel:'issuer'},steps:issuer(true),end:{say:'Tes informations sont enregistrées. Elles seront reprises sur chaque devis et chaque facture.',next:[{label:'Faire un devis',guide:'quote'}]}},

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
  {part:'La signature',at:on('agreement'),skip:hidden('agree.early'),target:'agree.early',say:'Ton client veut que tu commences tout de suite ? C’est à lui de cocher cette case.'},
  {part:keep,at:on('agreement'),target:'agree.save',say:'Enregistre l’accord. Ensuite, le devis ne change plus.',saves:'quote'}
 ],end:{say:'L’accord est enregistré. Le devis ne change plus.',next:[{label:'Planifier {the}',topic:'quote.plan'}]}},

 remote:{title:'Faire signer à distance',module:'estimates',start:{page:'estimates'},steps:[
  {part:'Le bon devis',at:free,target:'quote.line',say:'Touche un devis en attente, celui à faire signer.',done:on('quote','invite')},
  {part:'Le bon devis',at:on('quote'),target:'quote.remote',say:'Touche « Faire signer à distance ».',done:on('invite','issuer')},
  {part:'Le lien',at:on('invite'),skip:hidden('invite.mail'),target:'invite.mail',say:'Écris l’adresse e-mail de ton client : elle reçoit le code.',write:true,done:filled('invite.mail')},
  {part:'Le lien',at:on('invite'),target:'invite.make',say:'Vérifie l’adresse e-mail, puis crée le lien.',done:shown('message.body')},
  {part:'Le message',at:on('invite'),target:['message.mail','message.copy'],say:'Relis, puis envoie avec ton e-mail, ou copie le message pour un SMS. Burodepoche n’envoie rien à ta place.'}
 ],end:{say:'Quand ton client répond, tu reçois un e-mail et le devis change d’état.',next:[{label:'Voir où en est un devis',topic:'quote.tabs'}]}},

 desk:{title:'Ouvrir ma page de rendez-vous',start:{page:'settings'},steps:[
  {part:'Tes horaires',at:page('settings'),target:'desk.open',say:'Touche « Rendez-vous en ligne ».',done:on('desk')},
  {part:'Tes horaires',at:on('desk'),target:'desk.days',say:'Coche les jours où tu acceptes des rendez-vous.'},
  {part:'Tes horaires',at:on('desk'),target:'desk.hours',say:'Choisis la première et la dernière heure.'},
  {part:keep,at:on('desk'),target:'desk.save',say:'Touche ce bouton : ta page s’ouvre avec ces horaires.',saves:'desk',stays:true}
 ],end:{say:'Ta page est ouverte. Copie son adresse pour la donner à tes clients.',next:[{label:'Répondre à un appel raté',topic:'new.missed'}]}},

 missed:{title:'Répondre à un appel raté',start:{page:'home'},steps:[
  {part:'Le numéro',at:free,target:'nav.add',say:'Touche « Ajouter », le bouton avec un plus.',done:on('new','missed')},
  {part:'Le numéro',at:on('new'),target:'new.missed',say:'Touche « Appel raté ».',done:on('missed')},
  {part:'Le numéro',at:on('missed'),target:['missed.phone','desk.open'],say:'Écris le numéro qui t’a appelé. Ta page est encore fermée ? Règle-la d’abord.',done:(scene,s)=>s.filled('missed.phone')||on('desk')(scene)},
  {part:'Le SMS',at:on('missed'),skip:hidden('missed.sms'),target:'missed.sms',say:'Touche ce bouton. C’est ta messagerie qui envoie le SMS.'}
 ],end:{say:'Quand un client demande un rendez-vous sur ta page, il apparaît sur l’accueil.',next:[{label:'Où voir les demandes',topic:'focus.asks'}]}},

 again:{title:'Refaire un devis',module:'estimates',start:{page:'estimates'},steps:[
  {part:'Le bon devis',at:free,target:'quote.line',say:'Touche le devis que tu veux refaire. Regarde aussi dans l’onglet « Acceptés ».',done:on('quote','estimate')},
  {part:'Le bon devis',at:on('quote'),target:'quote.copy',say:'Touche « Dupliquer ». L’ancien devis ne change pas.',done:on('estimate')},
  {part:'Vérifier',at:paper,target:'client.name',say:'Vérifie le client. Touche « Changer » si c’est pour quelqu’un d’autre.'},
  {part:'Vérifier',at:paper,target:['line.row','line.label'],say:'Vérifie les lignes et les prix. Touche une ligne pour la corriger.'},
  {part:'Vérifier',at:paper,target:'quote.until',say:'Vérifie jusqu’à quand ces prix sont valables.'},
  {part:keep,at:paper,target:'quote.save',say:'Enregistre. Le nouveau devis aura son propre numéro.',saves:'quote'}
 ],end:{say:'Ton nouveau devis est prêt. L’ancien n’a pas changé.',next:[{label:'L’envoyer',guide:'send'}]}},

 collect:{title:'Encaisser un acompte',module:'estimates',start:{page:'estimates',tab:1},steps:[
  {part:'Le bon devis',at:free,target:'quote.line',say:'Touche le devis accepté.',done:on('quote','deposit')},
  {part:'Le bon devis',at:on('quote'),target:'quote.collect',say:'Touche ce bouton pour noter l’argent reçu.',done:on('deposit')},
  {part:'L’argent reçu',at:on('deposit'),target:'deposit.amount',say:'Vérifie la somme : c’est celle que ton client t’a vraiment versée.'},
  {part:'L’argent reçu',at:on('deposit'),target:'pay.method',say:'Choisis comment il a payé.',done:filled('pay.method'),missing:'Choisis le moyen de paiement.'},
  // L'acompte crée sa facture : elle demande l'adresse du client, et le SIREN d'une entreprise.
  write(on('deposit'),keep,'buyer.address','Écris l’adresse de ton client : elle est obligatoire sur la facture de l’acompte.',{skip:hidden('buyer.address')}),
  write(on('deposit'),keep,'buyer.siren','Écris le SIREN de ton client : 9 chiffres. La facture de l’acompte en a besoin.',{skip:hidden('buyer.siren')}),
  {part:keep,at:on('deposit'),target:'deposit.save',say:'Relis la somme et le jour, puis enregistre. Ensuite, l’acompte ne se modifie plus.',saves:'payment'}
 ],end:{say:'L’acompte est noté dans ton journal. Il sera retiré du prix à payer à la fin.'}},

 person:{title:'Ajouter un client',start:{page:'clients'},steps:[
  ...opening(open,'clients','new.person','Touche « Client », en haut de la liste.','new.person','Choisis « Client ».',['new'],'person'),
  write(on('person'),who,'client.full','Écris le nom de la personne, ou celui de son entreprise.'),
  {part:who,at:on('person'),target:'client.plan',say:'C’est une entreprise ? Choisis « Professionnel ». Sinon, garde « Particulier ».'},
  write(on('person'),'Le joindre','client.phone','Écris son téléphone si tu l’as. Tu pourras l’appeler d’une touche.',{optional:true}),
  write(on('person'),'Le joindre','client.street','Écris le numéro et la rue. L’adresse est reprise sur tes devis et tes factures.',{optional:true}),
  write(on('person'),'Le joindre','client.city','Écris son code postal et sa ville.',{optional:true}),
  {part:keep,at:on('person'),target:'client.save',say:'Enregistre la fiche. Ton client ne reçoit rien.',saves:'person'}
 ],end:{say:'La fiche est dans « Clients ». Les contacts de ton téléphone ne changent pas.',next:[{label:'Faire un devis',guide:'quote'},{label:'Planifier {a}',guide:'visit'}]}},

 visit:{title:'Planifier {a}',start:{page:'calendar'},steps:[
  ...opening(open,'calendar','new.visit','Touche « {Name} », au-dessus du planning.','new.visit','Choisis « {Name} ».',anywhere,'visit'),
  ...client(visit,'Ajoute son téléphone et son adresse si tu les as. Tu pourras l’appeler et t’y rendre d’une touche.'),
  {part:'Le travail',at:visit,skip:hidden('job.service'),target:'job.service',optional:true,say:'Choisis une prestation de ton catalogue : son nom, sa durée et son prix se remplissent. Sinon, passe.',done:({facts})=>!!facts.service},
  write(visit,'Le travail','job.label','Écris le nom du travail, avec tes mots.'),
  {part:when,at:visit,target:'job.date',say:'Choisis le jour, puis touche « Suite ».'},
  {part:when,at:visit,target:'job.time',say:'Choisis l’heure où tu commences.'},
  {part:when,at:visit,target:'job.minutes',say:'Vérifie la durée, en minutes. Elle sert à trouver tes créneaux libres.'},
  {part:'Le prix',at:visit,target:'job.price',optional:true,write:true,say:'Écris le prix si tu l’as. Sinon, passe, et mets-le avant de faire signer.',done:({facts})=>!!facts.priced},
  {part:keep,at:visit,target:'visit.save',say:'Enregistre {the}. Ton client n’est pas prévenu.',saves:'visit'}
 ],end:{say:'{The} est dans ton planning. Ton client n’est pas encore prévenu.',next:[prevenir]}},

 move:{title:'Changer la date ou l’heure',start:{page:'calendar'},steps:[
  {part:open,at:free,target:'job.line',say:'Touche {the} à déplacer.',done:on('detail','visit')},
  {part:open,at:on('detail'),target:'job.edit',say:'Touche « Modifier ».',done:visit},
  {part:when,at:visit,target:'job.date',say:'Choisis le nouveau jour, puis touche « Suite ».'},
  {part:when,at:visit,target:'job.time',say:'Vérifie aussi l’heure.'},
  {part:keep,at:visit,target:'visit.save',say:'Enregistre. Ton client n’est pas prévenu.',saves:'visit'}
 ],end:{say:'Le changement est dans ton planning. Ton client n’est pas encore prévenu.',next:[prevenir]}},

 finish:{title:'Terminer {a}',start:{page:'calendar'},steps:[
  {part:open,at:free,skip:shown('job.finish'),target:'job.line',say:'Touche {the} que tu viens de finir.',done:on('detail','report')},
  {part:open,at:scene=>free(scene)||on('detail')(scene),target:'job.finish',say:'Touche ce bouton pour écrire ce que tu as fait.',done:on('report')},
  write(on('report'),'Le compte rendu','report.work','Écris ce que tu as fait. Ton client le lira sur le document de fin.'),
  {part:'Le compte rendu',at:on('report'),target:'report.sign',say:'Ton client est là ? Vérifie le prix écrit en haut, puis tends-lui ton appareil : il signe dans le cadre. Sinon, touche « Suite ».'},
  {part:keep,at:on('report'),target:'report.save',say:'Touche le bouton du bas. Si ton client a signé, le compte rendu ne change plus.',saves:'visit'}
 ],end:{say:'{The} est terminé{e}.',next:[{label:'Noter le règlement',guide:'pay',when:scene=>left(scene)>0},{label:'Faire la facture',guide:'bill',when:scene=>left(scene)>0&&!billed(scene)}]}},

 due:{title:'Voir qui me doit de l’argent',module:'finance',start:{page:'finance',tab:0},steps:[
  {part:'La liste',at:page('finance'),skip:shown('finance.older'),target:'finance.tabs',say:'Touche « En attente ».',done:inside},
  {part:'La fiche',at:page('finance'),skip:scene=>!owed(scene),target:'money.due',say:'Voici qui te doit encore de l’argent. Touche une ligne pour ouvrir la fiche.',done:on('detail')}
 ],end:{say:scene=>jobOpen(scene)?'Voilà la fiche. Tu peux noter l’argent reçu, ou préparer un message pour ton client.':'Personne ne te doit d’argent pour l’instant. {A} arrive ici une fois terminé{e}, avec un prix.',
  next:[{label:'Noter l’argent reçu',guide:'pay',when:scene=>left(scene)>0},{label:'Relancer mon client',topic:'job.message',when:scene=>left(scene)>0}]}},

 pay:{title:'Noter un règlement',start:[{page:'finance',tab:0},{page:'clients'}],steps:[
  {part:'Le travail payé',at:page('finance'),skip:(scene,s)=>elsewhere('finance')(scene)||s.shown('finance.older'),target:'finance.tabs',say:'Touche « En attente ».',done:inside},
  {part:'Le travail payé',at:page('finance'),skip:elsewhere('finance'),target:'money.due',say:'Touche le travail que ton client t’a payé.',done:inside},
  {part:'Le travail payé',at:page('clients'),skip:elsewhere('clients'),target:'client.line',say:'Touche le client qui t’a payé.',done:inside},
  {part:'Le travail payé',at:on('contact'),target:'job.line',say:'Touche le travail qu’il t’a payé.',done:on('detail','document','payment')},
  {part:'Le travail payé',at:on('detail','document'),target:'pay.new',say:'Touche ce bouton pour noter l’argent reçu.',done:on('payment')},
  {part:'L’argent reçu',at:on('payment'),target:'pay.amount',say:'Vérifie la somme. Il n’a payé qu’une partie ? Écris seulement ce qu’il t’a donné.'},
  {part:'L’argent reçu',at:on('payment'),target:'pay.day',say:'Vérifie le jour où tu as reçu l’argent.'},
  {part:'L’argent reçu',at:on('payment'),target:'pay.method',say:'Choisis comment il a payé.',done:filled('pay.method'),missing:'Choisis le moyen de paiement.'},
  {part:'L’argent reçu',at:on('payment'),skip:hidden('pay.rate'),target:'pay.rate',say:'Choisis la TVA de ce travail. Tu n’en factures pas ? Choisis « Pas de TVA ».',done:filled('pay.rate')},
  {part:keep,at:on('payment'),target:'pay.save',say:'Relis la somme, puis enregistre. Aucune carte n’est débitée.',saves:'payment'}
 ],end:{say:scene=>left(scene)>0?'Le règlement est noté. Il reste '+euros(left(scene))+' à payer.':'Le règlement est noté dans ton journal.',next:[{label:'Faire la facture',guide:'bill',when:scene=>!!jobOpen(scene)&&!billed(scene)}]}},

 correct:{title:'Corriger un règlement ou un acompte',start:{panel:'journal'},steps:[
  {part:'La bonne ligne',at:on('journal'),target:'entry.line',say:'Touche le règlement ou l’acompte à corriger.',done:on('entry','correct','undo')},
  {part:'La bonne ligne',at:on('entry'),target:'entry.correct',say:'Touche « Corriger ».',done:on('correct','undo')},
  {part:'La correction',at:on('correct','undo'),skip:(_,s)=>!s.shown('correct.kind')&&!s.shown('undo.kind'),target:['correct.kind','undo.kind'],say:'Dis ce qui s’est passé. « Erreur de saisie » annule toute la ligne.'},
  {part:'La correction',at:on('correct','undo'),skip:hidden('correct.amount'),target:'correct.amount',say:'Vérifie la somme que tu as rendue.'},
  {part:'La correction',at:on('correct','undo'),skip:hidden('pay.method'),target:'pay.method',say:'Choisis comment tu l’as rendue.',done:filled('pay.method'),missing:'Choisis le moyen de paiement.'},
  write(on('correct','undo'),'La correction','correct.reason','Écris pourquoi tu corriges, en quelques mots.'),
  {part:keep,at:on('correct','undo'),target:['correct.save','undo.save'],say:'Touche le bouton du bas. « Annuler » annule la ligne, pas ta correction.',saves:'payment'}
 ],end:{say:scene=>jobOpen(scene)?'La correction est dans ton journal. Le montant était faux ? Note maintenant le bon règlement.':'La correction est dans ton journal. Le montant était faux ? Note maintenant le bon acompte.',
  next:[{label:'Noter le bon règlement',guide:'pay',when:scene=>left(scene)>0},{label:'Noter le bon acompte',guide:'collect',when:scene=>!jobOpen(scene)}]}},

 bill:{title:'Faire une facture',module:'billing',start:{page:'billing'},steps:[
  {part:'Le travail',at:scene=>page('billing')(scene)||on('detail')(scene),target:'bill.prepare',say:({panel})=>panel?'Touche « Préparer la facture ».':'Touche le travail à facturer, en haut de la page.',done:on('issuer','draft','issue','document')},
  ...issuer(),
  write(on('draft'),who,'buyer.name','Écris le nom du client à facturer.',{skip:on('issue')}),
  write(on('draft'),who,'buyer.address','Écris son adresse : elle est obligatoire sur une facture.',{skip:on('issue')}),
  write(on('draft'),who,'buyer.siren','Écris le SIREN de ton client : 9 chiffres.',{skip:hidden('buyer.siren')}),
  {part:'Vérifier',at:on('draft'),target:['line.row','line.label'],say:'Vérifie les lignes et les prix. Le total doit rester celui de la fiche.'},
  {part:'Vérifier',at:on('draft'),target:'draft.due',say:'Vérifie jusqu’à quand ton client peut payer.'},
  {part:'Vérifier',at:on('draft'),skip:on('issue'),target:'draft.save',say:'Touche « Enregistrer et vérifier ». Rien n’est encore définitif.',saves:'billDraft'},
  {part:'Vérifier',at:on('issue'),skip:shown('issue.check'),target:'issue.edit',say:'Lis le message : il dit ce qui manque. Touche « Modifier » pour corriger.',done:on('draft')},
  {part:'Émettre',at:on('issue'),target:'issue.check',say:'Relis toute la facture, puis coche la case.',done:filled('issue.check'),missing:'Coche la case quand tu as tout relu.'},
  {part:'Émettre',at:on('issue'),target:'issue.send',say:'Touche « Émettre ». Ensuite, la facture ne se modifie plus.',saves:'invoice'}
 ],end:{say:'Ta facture est émise, avec son numéro. Ton client ne l’a pas encore reçue.',next:[{label:'L’envoyer',topic:'pdf.share'},{label:'Noter le règlement',guide:'pay'}]}},

 rebate:{title:'Baisser une facture',module:'billing',start:{page:'billing'},steps:[
  {part:'La bonne facture',at:page('billing'),target:'bill.line',say:'Touche la facture à corriger.',done:inside},
  {part:'La bonne facture',at:on('detail'),target:['bill.rebate','bill.line'],say:'Touche ce bouton pour corriger la facture de ce travail.',done:on('document','rebate')},
  {part:'La bonne facture',at:on('document'),target:'bill.rebate',say:'Touche « Baisser le montant par un avoir ».',done:on('rebate')},
  write(on('rebate'),'L’avoir','rebate.amount','Écris la somme à enlever, pas le nouveau prix.'),
  write(on('rebate'),'L’avoir','rebate.reason','Écris pourquoi. Ton client le lira sur l’avoir.'),
  {part:'Émettre',at:on('rebate'),target:'rebate.check',say:'Relis la somme et le nouveau montant, puis coche la case.',done:filled('rebate.check'),missing:'Coche la case quand tu as tout relu.'},
  {part:'Émettre',at:on('rebate'),target:'rebate.save',say:'Touche « Émettre l’avoir ». Ensuite, il ne change plus.',saves:'credit'}
 ],end:{say:'L’avoir est fait, et la facture a baissé. Ton client avait déjà payé ? Vérifie la somme à lui rendre.',next:[{label:'L’envoyer',topic:'pdf.share'},{label:'L’argent à rendre',topic:'pay.refund'}]}},

 expense:{title:'Noter une dépense',module:'finance',start:{page:'finance'},steps:[
  ...opening(open,'finance','new.expense','Touche « Dépense ».','new.expense','Choisis « Dépense ».',['new'],'expense'),
  write(on('expense'),'La dépense','expense.label','Écris ce que tu as payé, en quelques mots.'),
  write(on('expense'),'La dépense','expense.amount','Écris le montant payé, taxe comprise.'),
  {part:'La dépense',at:on('expense'),target:'expense.date',say:'Vérifie le jour où tu as payé.'},
  {part:'La dépense',at:on('expense'),target:'expense.category',say:'Choisis la catégorie. Rien ne va ? Laisse « Autre ».'},
  {part:keep,at:on('expense'),target:'expense.save',say:'Enregistre la dépense.',saves:'expense'}
 ],end:{say:'La dépense est notée. Garde le ticket de ton côté : Burodepoche ne le range pas.'}},

 task:{title:'Noter un rappel',module:'tasks',start:{page:'tasks'},steps:[
  ...opening(open,'tasks','new.task','Touche « Rappel », en haut de la liste.','new.task','Choisis « Rappel ».',anywhere,'task'),
  write(on('task'),'Le rappel','task.label','Écris ce que tu ne veux pas oublier.'),
  {part:'Le rappel',at:on('task'),target:'task.date',say:'Choisis le jour. Les boutons dessous vont plus vite.'},
  {part:keep,at:on('task'),target:'task.save',say:'Enregistre le rappel.',saves:'task'}
 ],end:{say:'Le rappel est noté. Il sera sur l’accueil ce jour-là : Burodepoche n’envoie pas de notification.'}},

 prices:{title:'Régler tes prix',module:'rates',start:{page:'rates'},steps:[
  {part:'Ouvrir la liste',at:page('rates'),target:'rate.prices',say:'Touche « Régler mes prix ».',done:on('prices')},
  {part:'Tes prix',at:on('prices'),target:'prices.line',say:'Écris tes prix, taxe comprise. Laisse une case vide si ce prix change à chaque fois.'},
  {part:keep,at:on('prices'),target:'rate.save',say:'Enregistre tes prix.',saves:'company'}
 ],end:{say:'Tes prix sont enregistrés. Tes devis déjà faits ne changent pas.',next:[{label:'Faire un devis',guide:'quote'}]}},

 diary:{title:'Copier mon planning dans mon agenda',start:{page:'calendar'},steps:[
  {part:'Le mois',at:page('calendar'),skip:scene=>!!scene.panel||coming(scene),target:'calendar.move',done:coming,
   say:({work})=>work?.rows.visits.some(openVisit)?'Rien à copier ce mois-ci : seul{e}s les {many} à venir partent dans ton agenda. Change de mois avec les flèches.':'{none} à venir, donc rien à copier. Ajoute d’abord {a}, puis reviens ici.'},
  {part:'Le mois',at:on('diary'),skip:(scene,s)=>coming(scene)||s.shown('diary.file'),target:'sheet.close',say:'Rien à copier ce mois-ci. Ferme cette fenêtre, puis choisis un autre mois.',done:free},
  {part:'Ouvrir l’export',at:copies,skip:on('diary'),target:'diary.open',say:'Touche « Apple et Google Agenda ».',done:on('diary')},
  {part:'Le fichier',at:on('diary'),skip:hidden('diary.lead'),target:'diary.lead',say:'Choisis combien de temps avant ton agenda doit te prévenir.'},
  {part:'Le fichier',at:on('diary'),skip:hidden('diary.details'),target:'diary.details',say:'Coche si tu veux lire le nom du client et l’adresse dans ton agenda.'},
  {part:'Le fichier',at:on('diary'),target:'diary.file',say:'Touche ce bouton, puis ouvre le fichier avec ton agenda.'}
 ],end:{say:'C’est une copie. Si tu changes une date ici, change-la aussi dans ton agenda.'}},

 import:{title:'Importer mes clients',start:{page:'clients'},steps:[
  {part:'Ton fichier',at:page('clients'),target:'clients.import',say:'Touche ce bouton, en bas de la liste.',done:on('import')},
  {part:'Ton fichier',at:on('import'),skip:shown('import.add'),target:'import.where',say:'Choisis d’où viennent tes clients, puis suis les étapes écrites dessous.'},
  {part:'Ton fichier',at:on('import'),skip:shown('import.add'),target:'import.file',say:'Touche la case, puis choisis ton fichier.',done:shown('import.add')},
  {part:'Ta liste',at:on('import'),target:'import.pick',say:'Coche les clients à ajouter, et décoche les autres.'},
  {part:'Ta liste',at:on('import'),target:'import.add',say:'Touche ce bouton pour ajouter les clients cochés. Garde la page ouverte.',saves:'person'}
 ],end:{say:'Les clients ajoutés sont dans « Clients ». Les contacts de ton téléphone ne changent pas.'}},

 backup:{title:'Faire une sauvegarde',start:{page:'settings'},steps:[
  {part:'La phrase secrète',at:page('settings'),target:'backup.open',say:'Touche « Sauvegarde chiffrée ».',done:on('backup')},
  write(on('backup'),'La phrase secrète','backup.pass','Écris une phrase d’au moins 14 signes. Note-la ailleurs : sans elle, le fichier ne s’ouvre plus.',{skip:shown('backup.download')}),
  write(on('backup'),'La phrase secrète','backup.again','Écris la même phrase une deuxième fois.',{skip:shown('backup.download')}),
  {part:'Le fichier',at:on('backup'),target:'backup.make',say:'Touche « Chiffrer la sauvegarde », puis attends quelques secondes.',done:shown('backup.download')},
  {part:'Le fichier',at:on('backup'),target:'backup.download',say:'Touche « Télécharger le fichier ».',saves:'backup',stays:true}
 ],end:{say:'Le fichier est dans tes téléchargements. Copie-le ailleurs que sur cet appareil.'}},

 install:{title:'Installer Burodepoche',start:{panel:'install'},steps:[
  {part:'Ton appareil',at:scene=>!scene.work||on('install')(scene)||page('settings')(scene),target:'install.device',say:'Vérifie que ton appareil est bien celui qui est choisi.'},
  {part:'Les étapes',at:scene=>!scene.work||on('install')(scene)||page('settings')(scene),target:['install.button','install.steps'],say:'Suis ce qui est écrit ici. Touche « Suite » quand c’est fait.'}
 ],end:{say:'Tu peux maintenant ouvrir Burodepoche depuis ton écran d’accueil. Il peut te demander un nouveau code.'}},

 training:{title:'Je fais mon premier devis',start:{page:'home'},steps:[
  {part:'Retrouver la création d’un devis',at:free,target:'nav.add',say:'Ceci est un essai : rien n’est envoyé. Touche « Ajouter », le bouton avec un plus.',done:on('new','estimate','quote')},
  {part:'Retrouver la création d’un devis',at:on('new'),target:'new.quote',say:'Choisis « Devis ».',done:on('estimate','quote')},
  {part:'Choisir la cliente',open:fixing,at:paper,target:['client.list','client.name'],say:'Écris « Mul », puis touche Mme Muller dans la liste.',done:({facts})=>facts.client==='known',missing:'Écris « Mul » dans la case, puis touche le nom de Mme Muller.'},
  {part:'Ajouter le travail',open:fixing,at:paper,target:'line.label',write:true,say:'Écris un travail. Par exemple : « {service} ». Tu peux aussi le prendre dans « Catalogue ».',done:({facts})=>!!facts.named,missing:'Écris le nom d’un travail, ou choisis-le dans « Catalogue ».'},
  {part:'Ajouter le travail',open:fixing,at:paper,target:'line.price',write:true,say:'Écris 250 dans la case du prix. C’est un prix inventé, pour compter sans effort.',done:({facts})=>facts.unit===25000,missing:'Pour l’exercice, écris 250 dans la case du prix.'},
  {part:'Ajouter le travail',open:fixing,at:paper,target:'line.qty',write:true,say:'Écris 4 dans « Quantité ».',done:({facts})=>facts.qty===4,missing:'Pour l’exercice, écris 4 dans « Quantité ».'},
  {part:'Ajouter le travail',open:fixing,at:paper,target:'line.total',say:'Le total est de 1 000 € : 4 fois 250 €. Burodepoche le calcule tout seul.'},
  {part:'Retrouver une partie repliée',open:fixing,at:paper,target:'quote.fold',say:'Touche « Lieu, dates, acompte, note » pour ouvrir cette partie.',done:shown('quote.deposit')},
  {part:'Demander un acompte',open:fixing,at:paper,target:'quote.deposit',write:true,say:'Écris 30 : tu demandes 30 % du prix à l’avance.',done:({facts})=>facts.deposit===30,missing:'Pour l’exercice, écris 30.'},
  {part:'Demander un acompte',open:fixing,at:paper,target:'quote.deposit',say:'« Soit 300 € » : c’est la somme que tu demandes. Personne n’a encore payé, et aucun paiement n’est enregistré.'},
  {part:'Enregistrer et relire',open:fixing,at:paper,target:'quote.save',say:'Enregistre le devis d’essai.',done:exact},
  {part:'Enregistrer et relire',open:mine,at:on('quote'),target:'quote.paper',say:'Voici ce que ton client lirait. Ce devis est marqué « EXEMPLE ». Fais défiler, puis touche « Suite ».'},
  {part:'Corriger une quantité',open:mine,at:on('quote'),target:'quote.edit',say:'Une erreur ? Touche « Modifier ».',done:paper},
  {part:'Corriger une quantité',open:mine,at:paper,target:'line.row',say:'Touche la ligne pour la rouvrir.',done:shown('line.qty')},
  {part:'Corriger une quantité',open:mine,at:paper,target:'line.qty',write:true,say:'Remplace 4 par 5, et regarde le total changer.',done:({facts})=>facts.qty===5,missing:'Pour l’exercice, écris 5 dans « Quantité ».'},
  {part:'Corriger une quantité',open:mine,at:paper,target:'line.total',say:'Le total passe à 1 250 €.'},
  {part:'Corriger une quantité',open:mine,at:paper,target:'line.qty',write:true,say:'Remets 4, comme au départ.',done:({facts})=>facts.qty===4,missing:'Pour l’exercice, remets 4 dans « Quantité ».'},
  {part:'Corriger une quantité',open:mine,at:paper,target:'quote.save',say:'Le total est revenu à 1 000 €. Enregistre la correction.',done:exact}
 ],end:{say:'Tu as préparé ton premier devis d’essai. Aucun client n’a été contacté.',next:[{label:'Créer mon propre devis',run:'own'},{label:'Refaire l’exercice',run:'again'},{label:'Quitter l’entraînement',run:'quit'}]}}
};
