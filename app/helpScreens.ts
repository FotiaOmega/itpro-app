import {canLeave} from './arrival';
import type {Move,Scene,ScreenHelp,ScreenId} from './help';
import {moduleState} from './help';
import {kindScreens} from './helpKinds';
import {kindOf as kindOfRow} from './kinds';
import {currentBills,reversedBills} from './invoicing';
import {total} from './model';
import {balance,kept,mendable} from './payments';
import {jobOf,quoteState} from './quotes';
import type {ModuleId} from './trades';

// Ce que l'aide dit de chaque écran : sa tâche, les questions les plus utiles, les gestes qui comptent et comment corriger une erreur.
// TypeScript refuse un écran sans aide : « Record<ScreenId,…> ».
const named=({panel}:Scene)=>panel&&'id' in panel?panel.id:undefined;
const quoteIn=(scene:Scene)=>scene.work?.rows.quotes.find(q=>q.id===named(scene));
const stateIn=(scene:Scene)=>{const q=quoteIn(scene);return q&&quoteState(q,scene.work!.day)};
const signed=(scene:Scene)=>stateIn(scene)==='agreed',shelved=(scene:Scene)=>['refused','dropped'].includes(stateIn(scene)??'');
// Écrit sans réseau : il n'a pas encore son numéro.
const unnumbered=({panel,work}:Scene)=>panel?.type==='quote'&&work?.rows.quotes.find(q=>q.id===panel.id)?.seq===0;
// Le travail qui vient déjà de ce devis.
const planned=(scene:Scene)=>{const q=quoteIn(scene);return !!q&&!!jobOf(scene.work!.rows,q)};
const masked=({work}:Scene,module:ModuleId)=>moduleState({module},work?.company)!=='on';
// Une fiche déjà enregistrée se modifie, une fiche neuve s'ajoute.
const edited=({panel}:Scene)=>!!panel&&'row' in panel&&'rev' in panel.row&&panel.row.rev>0;
const either=(change:string,add:string)=>(scene:Scene)=>edited(scene)?change:add;
// Ce qui empêche de modifier un travail : sa facture, son règlement ou la signature du client.
const jobIn=(scene:Scene)=>scene.work?.rows.visits.find(v=>v.id===named(scene));
function sealed(scene:Scene){
 const v=jobIn(scene),{work}=scene;
 return !v||!work?'':currentBills(work.book).has(v.id)?'bill':kept(work.rows,v.id)?'money':v.signature?'signature':'';
}
// Le compte rendu écrit sans réseau, encore sur cet appareil.
const waiting=(scene:Scene)=>scene.work?.pocket?.reports.find(r=>r.id===named(scene));
const seals={
 bill:'Ce travail a une facture, et une facture ne se modifie plus. Ouvre-la : un avoir baisse son montant ou l’annule.',
 money:'Un règlement est noté ici, et il bloque la fiche. Il est faux ? Touche sa ligne, puis « Corriger ».',
 signature:'Ton client a signé : ce compte rendu ne se modifie plus. « Dupliquer » prépare une nouvelle fiche.',
 '':'Cette fiche se corrige encore. Touche « Modifier », change ce qu’il faut, puis enregistre.'
};
function nextOnJob(scene:Scene){
 const v=jobIn(scene),{work}=scene;
 const said=waiting(scene);
 // Fiche effacée, ou figée par une signature, une facture ou un règlement : le compte rendu gardé ne peut plus y entrer.
 if(said&&(!v||sealed(scene)))return 'Recopie ton texte si tu en as besoin, puis touche « Effacer ce compte rendu ».';
 if(!v||!work)return 'Ferme cette fenêtre, puis actualise les données.';
 if(said&&!said.ready)return 'Touche « Reprendre » pour finir ton compte rendu.';
 if(said?.problem)return 'Relis la fiche. Si ton compte rendu est le bon, touche « Envoyer maintenant ». Sinon, touche « Effacer ce compte rendu ».';
 if(said)return 'Ton compte rendu part tout seul avec du réseau. Pour ne pas attendre, touche « Envoyer maintenant ».';
 if(v.state==='plan')return 'Touche « Démarrer » quand tu commences'+(sealed(scene)?'.':', ou « Modifier » pour changer la date.');
 if(v.state==='actif')return 'Quand tu as fini, touche « Terminer et faire signer ».';
 if(v.state==='devis')return 'Touche « Planifier {the} » quand ton client est d’accord.';
 if(balance(work.rows,v,work.book.docs).owed>0)return 'Quand ton client te paie, touche « Enregistrer le règlement ».';
 const unbilled=v.state==='fini'&&total(v)>0&&!currentBills(work.book).has(v.id);
 return unbilled&&!masked(scene,'billing')?'Ce travail n’a pas encore sa facture : touche « Préparer la facture ».':'Rien ne presse ici. « Dupliquer » prépare {a} semblable.';
}
// Une ligne du journal : celle qui se corrige encore, la trace d'une archive, ou une ligne déjà corrigée.
const entryIn=({panel,work}:Scene)=>panel?.type==='entry'?work?.rows.payments.find(p=>p.seq===panel.seq):undefined;
const mends=(scene:Scene)=>{const p=entryIn(scene);return !!p&&mendable(scene.work!.rows,p)};
// Une facture ou un avoir : ce qu'on peut encore y corriger.
const papers={
 copy:'Cette copie se lit et s’imprime. Elle ne se corrige pas.',
 live:'Un avoir baisse le montant de la facture, ou l’annule en entier. Tu peux ensuite la refaire.',
 deposit:'Touche « Corriger l’acompte », en bas : un avoir annule cette facture en même temps.',
 over:'Cette facture est déjà annulée : il n’y a plus rien à y corriger.',
 returned:'Cet avoir annule la facture de l’acompte. Pour noter l’acompte de nouveau, ouvre le devis.',
 lowered:'Si la somme enlevée est fausse, ouvre la facture et annule-la par un avoir intégral, puis refais-la.',
 cancelled:'La facture est annulée. Tu peux la refaire : le travail est de nouveau dans « À facturer ».',
 redone:'La facture est annulée, et une nouvelle l’a remplacée : il n’y a plus rien à corriger ici.',
 ended:'La facture de cet avoir est annulée depuis : il n’y a plus rien à corriger ici.'
};
const billIn=({panel}:Scene)=>panel?.type==='document'?panel.bill:undefined;
function paperIn(scene:Scene):keyof typeof papers{
 const {panel,work}=scene,b=billIn(scene);
 if(!b||!work||panel?.type==='document'&&panel.archive)return 'copy';
 const gone=reversedBills(work.book.docs);
 if(b.kind!=='credit')return gone.has(b.number)?'over':b.deposit?'deposit':'live';
 if(b.deposit)return 'returned';
 if(b.left)return gone.has(b.original)?'ended':'lowered';
 return currentBills(work.book).has(b.draft.visitId)?'redone':'cancelled';
}
function nextOnBill(scene:Scene){
 const {work}=scene,b=billIn(scene),paper=paperIn(scene);
 if(paper==='copy')return 'Lis cette copie, ou garde-la en PDF.';
 if(paper==='over')return 'Rien ne presse ici : cette facture est annulée.';
 const v=paper==='live'&&work!.rows.visits.find(v=>v.id===b!.draft.visitId);
 return 'Donne le PDF à ton client.'+(v&&balance(work!.rows,v,work!.book.docs).owed>0?' Note ensuite son règlement.':'');
}
const unchanged='Tes documents déjà enregistrés gardent leur prix.';

export const screens:Record<ScreenId,ScreenHelp>={
 // Les pages.
 home:{title:'L’accueil',about:'Ici, tu vois ton prochain travail, puis ce qui attend une réponse. L’argent du mois est plus bas.',staff:'Ici, tu vois ton prochain travail, puis ce qui attend une réponse et ton planning.',asks:['new.quote','home.next','focus.all','new.person','nav.search'],kind:'list',next:'Touche « Ajouter » pour créer une fiche, ou ouvre celle qui t’attend.'},
 calendar:{title:'Ton planning',about:'Tes {many}, jour par jour. Touche un jour pour voir ce qui est prévu.',asks:['new.visit','slots.duration','diary.open','calendar.filter'],guide:'visit',kind:'list',next:'Touche un jour, puis la fiche à ouvrir. Pour en ajouter une, touche « {Name} ».'},
 clients:{title:'Tes clients',about:'Toutes les fiches de tes clients. Ouvre-en une pour appeler, trouver l’adresse ou revoir ce que tu as fait.',asks:['new.person','client.line','clients.import'],guide:'person',kind:'list',next:'Touche un nom pour ouvrir sa fiche, ou « Client » pour en ajouter un.'},
 finance:{title:'Tes finances',about:'L’argent reçu et dépensé, mois par mois, et ce que tes clients te doivent encore.',asks:['money.due','finance.totals','new.expense','finance.csv'],guide:'due',kind:'list',
  fix:'Un règlement faux se corrige depuis sa ligne. Une dépense s’ouvre, se modifie ou se supprime.',fixes:['entry.correct'],next:'Touche une ligne pour ouvrir la fiche.'},
 billing:{title:'Tes factures',about:'Les travaux à facturer sont en haut. Tes factures et tes avoirs sont dessous.',asks:['bill.prepare','bill.line','bill.rebate','bill.credit'],guide:'bill',kind:'list',
  fix:'Une facture émise ne se modifie plus. Ouvre-la : un avoir baisse son montant ou l’annule.',fixes:['bill.rebate','bill.credit'],next:'Touche un travail à facturer, ou une facture de la liste.'},
 tasks:{title:'Tes rappels',about:'Ce que tu ne veux pas oublier, rangé par date. Tu y vois aussi le travail passé qui reste à clôturer.',asks:['new.task','focus.missed','device.care'],guide:'task',kind:'list',fix:'Touche le rappel, corrige-le, puis enregistre.',next:'Coche ce qui est fait, ou touche « Rappel » pour en ajouter un.'},
 devices:{title:'La page « {Things} »',about:'Ce que tu suis pour tes clients, avec la prochaine date à ne pas manquer.',asks:['new.device','device.care','ask.empty'],kind:'list',fix:'Touche la fiche, corrige-la, puis enregistre.',next:'Touche une fiche pour l’ouvrir, ou le bouton du haut pour en ajouter une.'},
 estimates:{title:'Tes devis',about:'Tous tes devis sont ici, rangés selon la réponse de ton client.',asks:['new.quote','quote.copy','quote.tabs'],guide:'quote',kind:'list',next:'Touche « Devis » pour en faire un, ou ouvre un devis de la liste.'},
 rates:{title:'Ton catalogue',about:'Tes prestations et leurs prix. Ils remplissent tes devis et tes fiches, pour ne pas tout réécrire.',asks:['rate.prices','rate.new','rate.travel'],guide:'prices',kind:'list',
  fix:'Touche la prestation, corrige-la, puis enregistre. '+unchanged,next:({work})=>work?.company.services.length?'Touche une prestation pour l’ouvrir, ou « Régler mes prix » pour les voir tous.':'Touche « Prestation » pour ajouter un travail que tu fais souvent.'},
 settings:{title:'Tes réglages',about:'Ton entreprise, ce que montre ton menu, tes sauvegardes et ta connexion.',staff:'Ta connexion, ce que montre ton accueil et ce que cet appareil garde.',asks:['settings.company','settings.modules','backup.open','widgets.open','ask.phone'],kind:'list',fix:'Touche le réglage à corriger, change-le, puis enregistre.',next:'Touche le réglage à ouvrir.'},

 // Ajouter, chercher, se déplacer.
 new:{title:'Ajouter une fiche',about:'Choisis ce que tu veux créer. Rien n’est enregistré tant que tu n’as pas rempli et enregistré la fiche.',asks:['new.quote','new.visit','new.person'],guide:'quote',kind:'choice',next:'Touche le nom de la fiche à créer.'},
 search:{title:'Chercher dans tes fiches',about:'Écris un nom, une ville ou un mot. Les fiches qui y ressemblent s’affichent dessous.',asks:['nav.search','ask.empty'],kind:'choice',next:'Écris quelques lettres, puis touche une fiche.'},
 more:{title:'Ton menu',about:'Les autres pages de ton espace, l’installation sur l’écran d’accueil et la mise à jour de tes fiches.',asks:['settings.modules','install.open','nav.sync'],kind:'choice',next:'Touche la page que tu cherches.'},
 install:{title:'Installer Arwetowa',about:'Mets Arwetowa à côté de tes autres applications. Il n’y a rien à acheter.',asks:['install.open','install.steps','ask.phone'],guide:'install',kind:'choice',next:'Choisis ton appareil, puis suis les étapes affichées.'},

 // Les clients et leur matériel.
 contact:{title:'La fiche de ton client',about:'Ses coordonnées, ses devis et tout ce que tu as fait pour lui.',staff:'Ses coordonnées, et tes travaux chez lui.',asks:['contact.call','contact.route','new.quote','new.visit','contact.edit'],kind:'record',
  fix:'Touche le crayon, à côté du nom. Change ce qu’il faut, puis enregistre.',fixes:['contact.edit'],next:'Appelle, prépare un devis, ou ouvre un travail déjà fait.'},
 person:{title:either('Modifier un client','Ajouter un client'),about:'Le nom suffit pour commencer. Tu pourras ajouter le téléphone et l’adresse plus tard.',asks:['client.plan','client.notes','client.street'],guide:'person',acts:['client.save'],kind:'form',next:'Écris le nom, puis enregistre.'},
 import:{title:'Importer des clients',about:'Ajoute d’un coup les clients d’un fichier. Tu vois la liste et les doublons avant d’ajouter qui que ce soit.',asks:['import.where','import.tabs','ask.file'],guide:'import',acts:['import.add'],kind:'form',
  fix:'Rien n’est ajouté avant le dernier bouton. Ensuite, chaque fiche se corrige ou se supprime dans « Clients ».',next:'Choisis ton fichier, coche les clients à garder, puis ajoute-les.'},
 device:{title:either('Modifier une fiche','Ajouter {athing}'),about:'Ce que tu suis pour un client, avec la prochaine date à ne pas manquer.',asks:['device.care','device.every','device.specs','device.status','device.serial','device.book'],acts:['device.save'],kind:'form',next:'Choisis le client, écris le nom, puis enregistre.'},

 // Le travail.
 visit:{title:either('Modifier {a}','Planifier {a}'),about:'Choisis le client, le jour et l’heure. Mets le prix avant de faire signer.',staff:'Choisis le client, le jour et l’heure. Le bureau ajoutera le prix.',asks:['job.price','job.device','job.state','slots.duration'],guide:'visit',acts:['visit.save'],kind:'form',next:'Choisis le client, vérifie le jour et l’heure, puis enregistre.'},
 detail:{title:'La fiche {of}',about:'Tout ce qui concerne ce travail : le client, le prix, ce que tu as fait et l’argent reçu.',staff:'Tout ce qui concerne ce travail : le client, l’adresse, ce que tu as fait et les messages de l’équipe.',asks:['job.finish','reading.open','pay.new','bill.prepare','job.edit','job.message','pocket.kept'],
  acts:['job.start','job.finish','pocket.send','job.edit','pay.new','bill.prepare','job.message'],kind:scene=>sealed(scene)?'final':'record',
  fix:scene=>jobIn(scene)?seals[sealed(scene)]:'Cette fiche n’existe plus : il n’y a rien à y corriger.',fixes:['job.edit','job.copy','entry.correct','bill.rebate'],next:nextOnJob},
 intake:{title:'La prise en charge',about:'Le papier que ton client signe en te laissant {thething} : ce qu’il demande, son état, et pour quand.',asks:['intake.asked','intake.marks','intake.used','intake.sign'],acts:['intake.save'],kind:'form',next:'Remplis avec ton client à côté de toi, fais-le signer, puis enregistre.'},
 readings:{title:'Les relevés du jour',about:'Ce que tu mesures à ce passage, pour le rapport et pour le carnet.',asks:['reading.box','reading.open'],acts:['reading.save'],kind:'form',next:'Remplis ce que tu as mesuré, puis enregistre.'},
 report:{title:'Le compte rendu',about:'Écris ce que tu as fait. Si ton client est là, il peut signer avec son doigt.',asks:['report.sign','report.work','report.signer'],guide:'finish',acts:['report.save'],kind:'form',
  fix:'« Effacer » vide la signature tant que rien n’est enregistré. Une fois signé et enregistré, le compte rendu ne change plus.',next:'Écris le travail fait, fais signer si tu peux, puis touche le bouton du bas.'},
 photo:{title:'Une photo',about:'Une photo de ton travail, en grand. Toi seul la vois ici.',asks:['photo.remove','photo.join','photo.box'],acts:['photo.remove'],kind:'record',
  fix:'Une photo ne se modifie pas. Efface-la, puis ajoute la bonne sur la fiche.',fixes:['photo.remove'],next:'Regarde la photo, puis ferme cette fenêtre.'},
 print:{title:'Le document à imprimer',about:'Le rapport du travail, ou une estimation. Ce n’est pas une facture.',asks:['job.print','photo.join','bill.prepare'],kind:'record',
  fix:'Ce document reprend la fiche. Touche « Retour » : elle se corrige tant que rien n’est signé, payé ou facturé.',fixes:['job.edit'],next:'Relis le document, puis imprime-le ou enregistre-le en PDF.'},
 message:{title:'Le message à ton client',about:'Le texte est prêt. Relis-le, puis envoie-le avec ton e-mail ou ta messagerie.',asks:['message.body','message.mail','message.copy'],acts:['message.mail','message.done'],kind:'form',
  fix:'Tant que tu ne l’as pas envoyé, personne ne l’a reçu. Un message déjà parti ne se rattrape pas ici : écris à ton client.',next:'Relis le message, puis touche « Ouvrir l’e-mail » ou « Copier ».'},
 diary:{title:'Ton agenda',about:'Copie ton planning dans ton agenda, ou lis tes heures occupées pour ne pas avoir deux {many} à la fois.',asks:['diary.open','diary.import','diary.file'],guide:'diary',kind:'choice',
  fix:'Une date changée ici ne change pas dans ton agenda : corrige-la aussi là-bas.',next:'Télécharge le fichier de ton planning, ou choisis l’agenda à lire.'},
 task:{title:either('Modifier un rappel','Noter un rappel'),about:'Une chose à ne pas oublier, avec son jour. Elle apparaît sur l’accueil ce jour-là.',asks:['task.date','task.ring','task.important'],guide:'task',acts:['task.save'],kind:'form',next:'Écris ce qu’il y a à faire, choisis le jour, puis enregistre.'},
 remove:{title:'Confirmer une suppression',about:'Rien n’est encore supprimé. « Supprimer » efface cette fiche pour de bon.',asks:['remove.confirm','remove.cancel'],acts:['remove.confirm'],kind:'choice',
  fix:'Rien n’est encore supprimé. Touche « Annuler » pour garder la fiche.',next:'Touche « Annuler » pour garder la fiche, ou « Supprimer » pour l’effacer.'},

 // Les devis et leurs acomptes.
 estimate:{title:either('Modifier un devis','Faire un devis'),about:'Choisis ton client, écris le travail et son prix, puis enregistre. Le reste est facultatif ou déjà rempli.',
  asks:['quote.deposit','quote.withdrawal','line.price','propose.open','propose.about'],guide:'quote',acts:['quote.save'],kind:'form',fixes:['line.row','client.change'],next:'Choisis le client, écris le travail et son prix, puis enregistre.'},
 extra:{title:'Des travaux en plus',about:'Écris ce que tu as découvert et son prix. Le client et le lieu sont ceux du travail, il n’y a pas d’acompte.',asks:['extra.new','line.price','quote.withdrawal'],acts:['quote.save'],kind:'form',fixes:['line.row'],next:'Écris le travail et son prix, puis enregistre. Tu le feras accepter juste après.'},
 quote:{title:'Ton devis',about:'Le devis tel que ton client le lira. Les boutons changent selon sa réponse.',asks:['quote.send','quote.agree','quote.edit','quote.collect','quote.plan','quote.copy'],guide:'send',
  acts:['quote.agree','quote.send','quote.collect','quote.plan','quote.refused','quote.dropped','quote.remove'],kind:scene=>signed(scene)&&!masked(scene,'estimates')?'final':'record',
  fix:scene=>masked(scene,'estimates')?'Les devis sont désactivés dans ton espace. Celui-ci se lit, sans se corriger.'
   :signed(scene)?'Pour un autre prix, touche « Dupliquer », corrige le nouveau devis, puis fais-le signer. Ton client ne veut plus ? '+(planned(scene)?'Annule d’abord {the}, puis reviens ici pour classer ce devis.':'Touche « Le client renonce ».')
   :shelved(scene)?'Ce devis est classé. Touche « Rouvrir » pour le reprendre.':'Ce devis est enregistré et se corrige encore. Touche « Modifier », change ce qu’il faut, puis enregistre.',
  fixes:['quote.edit','quote.copy'],next:scene=>planned(scene)?'Touche « Voir {the} » pour ouvrir le travail.':masked(scene,'estimates')?'Relis le devis, puis ferme cette fenêtre.':signed(scene)?'Planifie {the}, ou note l’acompte quand tu l’as reçu.'
   :shelved(scene)?'Rien ne presse ici. « Rouvrir » reprend ce devis, « Dupliquer » en prépare un autre.':unnumbered(scene)?'Attends le retour du réseau : ce devis recevra son numéro, puis tu pourras l’envoyer.':'Relis le devis, puis envoie-le ou fais-le signer.'},
 agreement:{title:'L’accord de ton client',about:'Ton client relit le devis, puis signe sur ton écran. Ensuite, le devis ne change plus.',asks:['agree.sign','agree.written','agree.early'],guide:'agree',acts:['agree.save'],kind:'form',
  fix:'Avant d’enregistrer, « Effacer » vide la signature. Après, le devis ne se modifie plus.',next:'Fais signer ton client dans le cadre, puis enregistre l’accord.'},
 deposit:{title:'Encaisser un acompte',about:'Note ici l’argent que ton client t’a versé à l’avance. Aucune carte n’est débitée.',asks:['deposit.amount','quote.deposit','deposit.correct'],guide:'collect',acts:['deposit.save'],kind:'form',
  fix:'Une fois enregistré, un acompte ne se modifie plus. Il s’annule ou se rend en entier, depuis sa ligne.',next:'Vérifie la somme et le jour, choisis le moyen de paiement, puis enregistre.'},
 undo:{title:'Corriger un acompte',about:'Dis si c’était une erreur de saisie, ou si tu as rendu l’acompte. Une nouvelle ligne l’annule.',asks:['undo.kind','correct.reason','ask.credit'],guide:'correct',acts:['undo.save'],kind:'form',next:'Dis ce qui s’est passé, écris le motif, puis touche le bouton du bas.'},

 // Les factures.
 issuer:{title:'Tes informations légales',about:'La loi demande de dire qui tu es sur un devis et une facture. Tu remplis ces cases une seule fois.',asks:['issuer.siren','issuer.tax','issuer.initial'],guide:'issuer',acts:['issuer.save'],kind:'form',
  fix:'Un document déjà signé ou émis garde les informations de son jour.',next:'Remplis les cases du haut vers le bas, puis enregistre.'},
 draft:{title:'Un brouillon de facture',about:'Vérifie le client, les lignes et la date de paiement. Rien n’est définitif : tu reliras la facture juste après.',asks:['draft.due','buyer.siren','buyer.kind'],guide:'bill',acts:['draft.save'],kind:'form',next:'Vérifie chaque case, puis touche « Enregistrer et vérifier ».'},
 issue:{title:'La facture à relire',about:'La facture telle que ton client la lira. Elle n’est pas encore émise : tu peux encore tout corriger.',asks:['issue.send','issue.check','issue.edit'],guide:'bill',acts:['issue.send'],kind:'record',
  fix:'Le brouillon se corrige encore. Touche « Modifier », change ce qu’il faut, puis enregistre.',fixes:['issue.edit'],next:'Relis tout, coche la case, puis touche « Émettre ».'},
 document:{title:scene=>{const b=billIn(scene);return scene.panel?.type==='document'&&scene.panel.archive?'Une copie d’archive':b?.kind==='credit'?'Un avoir':'Une facture émise'},
  about:'Ce document a son numéro et ne change plus. Donne-le à ton client avec le PDF.',asks:['pdf.download','pay.new','bill.chase','bill.rebate','bill.credit','ask.credit'],acts:['pay.new','bill.chase','bill.rebate','bill.credit'],kind:scene=>['copy','over','redone','ended'].includes(paperIn(scene))?'record':'final',
  fix:scene=>papers[paperIn(scene)],fixes:['bill.rebate','bill.credit','deposit.correct'],next:nextOnBill},
 rebate:{title:'Baisser une facture',about:'Un avoir enlève une somme à cette facture. Elle reste valable, avec un montant plus bas.',asks:['ask.credit','rebate.amount','rebate.reason'],guide:'rebate',acts:['rebate.save'],kind:'form',next:'Écris la somme à enlever et le motif, coche la case, puis émets l’avoir.'},

 // L'argent.
 payment:{title:'Noter un règlement',about:'Écris ce que ton client t’a donné, le jour et le moyen de paiement. Aucune carte n’est débitée.',asks:['pay.amount','pay.method','ask.billed'],guide:'pay',acts:['pay.save'],kind:'form',
  fix:'Une fois enregistré, un règlement ne se modifie plus : une nouvelle ligne le corrige.',next:'Vérifie la somme et le jour, choisis le moyen de paiement, puis enregistre.'},
 entry:{title:'Une ligne du journal',about:'De l’argent reçu, rendu ou annulé, avec son jour et son numéro. Cette ligne ne se modifie plus.',asks:['entry.correct','pay.refund','archive.save'],kind:scene=>mends(scene)?'final':'record',
  fix:scene=>mends(scene)?'Touche « Corriger » : une nouvelle ligne annule celle-ci, ou note l’argent rendu.'
   :entryIn(scene)?.action==='archive'?'Cette ligne garde la trace d’une archive. Il n’y a rien à corriger.':'Cette ligne ne se corrige pas. L’argent est bien arrivé ? Note-le de nouveau sur la fiche.',
  fixes:['entry.correct','pay.refund'],next:scene=>mends(scene)?'Relis la ligne. Touche « Corriger » si elle est fausse.':'Relis la ligne, puis ferme cette fenêtre.'},
 correct:{title:({panel})=>panel?.type==='correct'&&panel.refund?'Noter l’argent rendu':'Corriger un règlement',about:'La première ligne reste dans le journal, et la correction s’ajoute dessous.',asks:['correct.kind','pay.refund','correct.reason'],guide:'correct',acts:['correct.save'],kind:'form',next:'Écris le motif, puis touche le bouton du bas.'},
 journal:{title:'Le journal des règlements',about:'Tout l’argent reçu ou rendu, ligne par ligne. Rien ne s’y efface : une erreur se corrige avec une autre ligne.',asks:['entry.correct','archive.save','pay.refund'],guide:'correct',kind:'list',
  fix:'Touche la ligne fausse, puis « Corriger ».',fixes:['entry.correct'],next:'Touche une ligne pour voir le détail.'},
 expense:{title:either('Modifier une dépense','Noter une dépense'),about:'Ce que tu as payé pour ton entreprise. Garde le ticket de ton côté : Arwetowa ne le range pas.',asks:['expense.category','expense.amount','expense.date'],guide:'expense',acts:['expense.save'],kind:'form',next:'Écris ce que tu as payé et le montant, puis enregistre.'},
 year:{title:'Ton bilan de l’année',about:'L’argent reçu et dépensé sur l’année, mois par mois, avec tes dépenses par catégorie.',asks:['finance.totals','finance.csv','ask.billed'],kind:'list',
  fix:'Ces chiffres viennent de tes règlements et de tes dépenses. Corrige la fiche fausse, et le bilan suit.',fixes:['entry.correct'],next:'Regarde les totaux. « Exporter » te donne un fichier pour ton comptable.'},

 // Le catalogue.
 service:{title:({panel,work})=>panel?.type==='service'&&work?.company.services.some(s=>s.id===panel.row.id)?'Modifier une prestation':'Ajouter une prestation',about:'Un travail que tu fais souvent, avec son prix et sa durée. Il remplit ensuite tes devis et tes fiches.',
  asks:['rate.price','rate.minutes','rate.place'],acts:['rate.save'],kind:'form',fix:unchanged,next:'Écris le nom et le prix, puis enregistre.'},
 prices:{title:'Tes prix',about:'Toutes tes prestations, avec une case de prix pour chacune. Laisse vide un prix qui change à chaque fois.',asks:['prices.line','rate.travel'],guide:'prices',acts:['rate.save'],kind:'form',fix:unchanged,next:'Remplis les prix que tu connais, puis enregistre.'},
 travel:{title:'Le prix du déplacement',about:'Ce que tu fais payer pour venir. Il s’ajoute tout seul aux nouvelles fiches et aux devis « Sur place ».',asks:['rate.travel','travel.price'],acts:['rate.save'],kind:'form',fix:unchanged,next:'Écris le prix, ou 0 si tu ne le comptes pas, puis enregistre.'},

 // Les réglages.
 company:{title:'Ton entreprise',about:'Ton nom et ton logo, en haut de tes devis, de tes factures et de tes rapports.',asks:['logo.pick','company.name','company.address'],acts:['company.save'],kind:'form',
  fix:'Un document déjà signé ou émis garde le nom et le logo de son jour.',next:'Corrige ce qu’il faut, puis enregistre.'},
 modules:{title:'Ton métier et tes modules',about:'Choisis ton métier, puis ce que tu veux voir dans ton menu. Masquer une partie n’efface rien.',asks:['modules.pick','trade.change','settings.modules'],acts:['modules.save'],kind:'form',
  fix:'Une partie masquée par erreur ? Coche-la de nouveau : ses fiches reviennent comme avant.',next:'Coche ce que tu utilises, puis enregistre.'},
 backup:{title:'Faire une sauvegarde',about:'Un fichier avec toutes tes fiches, fermé par ta phrase secrète. Garde-le ailleurs que sur ton téléphone.',asks:['backup.pass','backup.open','restore.open'],guide:'backup',acts:['backup.open'],kind:'form',
  fix:'Phrase oubliée ? L’ancien fichier reste fermé. Fais une nouvelle sauvegarde avec une autre phrase.',next:'Écris deux fois ta phrase secrète, puis touche « Chiffrer la sauvegarde ».'},
 restore:{title:'Retrouver des fiches',about:'Ouvre une sauvegarde pour voir ce qu’elle contient. Seules les fiches qui manquent peuvent revenir.',asks:['restore.open','restore.pass','restore.list'],acts:['restore.add'],kind:'form',
  fix:'Rien n’est ajouté avant « Restaurer ». Les fiches déjà présentes ne changent pas.',next:'Choisis le fichier, écris sa phrase secrète, puis touche « Vérifier le fichier ».'},
 handover:{title:'Emporter tes fiches',about:'Un dossier avec tous tes documents, à ouvrir sans Arwetowa. Tes fiches restent aussi ici.',asks:['handover.open','handover.make','backup.open'],acts:['handover.make'],kind:'choice',
  fix:'Préparer ce dossier n’efface et ne change aucune fiche.',next:'Touche « Préparer le dossier », puis télécharge-le.'},
 closing:{title:'Fermer ton compte',about:'Ton compte se ferme tout de suite, et tu as 30 jours pour changer d’avis. Ensuite, tes fiches sont effacées.',asks:['closing.open','handover.open','settings.signout'],acts:['closing.save'],kind:'choice',
  fix:'Rien n’est fermé tant que tu n’as pas touché « Fermer mon compte », en bas. Après, tu as 30 jours pour le rouvrir.',next:'Prépare d’abord ton dossier. Ferme ensuite ton compte, si tu le veux encore.'},

 outbox:{title:'Ce qui attend le réseau',about:'Tes changements faits sans réseau, gardés sur cet appareil. Ils partent tout seuls, dans l’ordre.',asks:['outbox.open','outbox.send','photo.retry','ask.offline'],acts:['outbox.send'],kind:'list',
  fix:'Tu t’es trompé ? Abandonne ton changement : la fiche redevient comme avant.',next:({work})=>work?.vault?.ops.some(o=>o.problem)?'Compare les deux versions, puis choisis celle à garder.':work?.photos?.shots.some(s=>s.problem)?'Lis ce qui retient la photo, puis réessaie ou abandonne-la.':'Rien à faire : garde Arwetowa ouvert quand le réseau revient.'},

 ...kindScreens,
 pipeline:{title:'La page « Prospects »',about:'Les demandes pas encore signées, rangées par étape. Celles à relancer sont en haut.',asks:['deal.new','dormant.open','deal.rate'],kind:'list',fix:'Ouvre l’affaire à corriger, modifie-la, puis enregistre.',next:'Touche une affaire pour l’ouvrir, ou le bouton du haut pour en ajouter une.'},
 silent:{title:'Tes prospects oubliés',about:'Des prospects dont rien ne parle depuis trois ans. Leurs coordonnées sont à effacer.',asks:['focus.silent','entry.remove'],kind:'list',next:'Touche un nom pour ouvrir sa fiche, puis efface-la.'},
 dormant:{title:'Tes clients à recontacter',about:'D’anciens clients sans rien de prévu. Tu choisis à qui écrire, un message à la fois.',asks:['dormant.quiet','dormant.open'],kind:'list',next:'Choisis depuis combien de temps, puis touche un client s’il y en a.'},
 twins:{title:'Tes fiches en double',about:'Des clients qui ont peut-être deux fiches. Rien ne s’efface d’ici.',asks:['twins.open','entry.remove'],kind:'list',next:'Ouvre les fiches qui se ressemblent, s’il y en a, et compare-les.'},
 stock:{title:'La page « Stock »',about:'Tes articles et ce qu’il t’en reste. À côté, les commandes, l’inventaire, les fournisseurs et les lieux.',asks:['item.new','orders.fill','count.open'],kind:'list',fix:'Ouvre l’article à corriger. Pour une quantité fausse, fais l’inventaire.',next:'Touche un article pour l’ouvrir, ou le bouton du haut pour en ajouter un.'},
 loading:{title:'La page « Chargement »',about:'Ce qu’il faut mettre dans le camion, travail par travail.',asks:['loading.tick','kit.new'],kind:'list',next:'Coche ce qui est chargé, ou choisis « Demain » pour préparer la suite.'},
 templates:{title:'La page « Modèles »',about:'Tes fiches à remplir. À côté, ce qu’il faut vérifier avant un travail, et les pièces que tu retrouves en mesurant.',asks:['template.new','precheck.new','fixings.open'],kind:'list',fix:'Ouvre la fiche à corriger, modifie-la, puis enregistre.',next:'Touche un modèle pour le remplir, ou un bouton du haut pour en ajouter un.'},
 fixings:{title:'Retrouver une pièce',about:'Un écart entre deux fixations, et tes pièces les plus proches. Rien n’est gardé ni envoyé.',asks:['fixings.way','fixings.photo','fixings.known'],kind:'choice',fix:'Un point mal placé s’enlève. Une mesure au mètre est toujours plus sûre qu’une photo.',next:'Choisis une photo avec une règle, ou « Au mètre » pour écrire ta mesure.'},
 tools:{title:'La page « Outillage »',about:'Tes outils et ce qui prouve qu’ils sont à toi. À côté, la déclaration de vol.',asks:['tool.new','theft.new','theft.pieces'],kind:'list',fix:'Ouvre l’outil à corriger, modifie-le, puis enregistre.',next:'Touche un outil pour l’ouvrir, ou le bouton du haut pour en ajouter un.'},
 vehicles:{title:'La page « Carnet de bord »',about:'Tes véhicules, leurs prochains contrôles et ce qu’ils coûtent.',asks:['vehicle.new','drive.new','vehicle.costs','vehicle.dates'],kind:'list',fix:'Ouvre le véhicule ou le ticket à corriger, modifie-le, puis enregistre.',next:'Touche un véhicule pour voir ses échéances, ou le bouton du haut pour en ajouter un.'},
 profit:{title:'La page « Rentabilité »',about:'Ce qu’il te reste vraiment, puis ce que laisse chaque travail, chaque client et chaque prestation.',asks:['profit.keep','take.open','profit.tabs','stint.new'],kind:'list',fix:'Un travail te paraît faux ? Ouvre-le et vérifie son temps et ses achats.',next:'Touche un travail, s’il y en a, pour voir le détail.'},
 take:{title:'Régler l’estimation',about:'De quoi estimer tes cotisations. Rien n’est déclaré à ta place.',asks:['take.rate','profit.keep'],acts:['take.save'],kind:'form',next:'Choisis ton statut, vérifie le pourcentage, puis enregistre.'},
 einvoice:{title:'La facture électronique',about:'Ce que la loi demande déjà, ce qui arrive en septembre 2027, et les totaux à donner à ta plateforme. Arwetowa n’envoie rien.',asks:['einvoice.platform','einvoice.ready','einvoice.sales','einvoice.money'],acts:['einvoice.save'],kind:'form',next:'Note ta plateforme agréée, puis complète les clients professionnels sans SIRET.'},
 received:{title:'Une facture reçue',about:'Le fichier de la facture, lu sur ton appareil, puis une dépense déjà remplie. Rien ne part.',asks:['received.open','received.file'],acts:['received.make'],kind:'form',fix:'Le fichier ne se lit pas ? Note la dépense à la main.',next:'Choisis le fichier, compare avec la facture, puis prépare la dépense.'},
 tour:{title:'Le trajet de ta journée',about:'L’ordre de tes rendez-vous, comparé à d’autres, d’après les adresses de tes clients. Rien ne change avant ton accord.',asks:['tour.open','tour.keep'],acts:['tour.apply'],kind:'form',next:'Coche les heures promises, puis regarde l’ordre proposé.'},
 visio:{title:'Voir un problème en vidéo',about:'Ton client ouvre un lien et te montre le problème. Tu prends des photos, rangées sur sa fiche.',asks:['visio.open','visio.photo','visio.shots'],acts:['visio.make','visio.photo','visio.stop'],kind:'choice',fix:'La vidéo ne vient pas ? Demande à ton client de recharger sa page, et garde cette fenêtre ouverte.',next:'Prépare le lien, envoie-le, puis attends la vidéo ici.'},
 reach:{title:'Écrire à l’assistance',about:'Un message pour la personne qui fait Arwetowa. Tu l’envoies depuis ta messagerie.',asks:['reach.open','reach.text','reach.facts'],acts:['reach.mail'],kind:'choice',fix:'Rien ne part tant que tu n’as pas envoyé l’e-mail depuis ta messagerie. Tu peux encore tout y changer.',next:'Écris ta question, puis ouvre ta messagerie.'},
 bells:{title:'Les notifications',about:'Ton téléphone ou ton ordinateur sonne quand quelque chose t’attend, même si Arwetowa est fermé.',asks:['bell.open','bell.list','bell.on'],acts:['bell.on','bell.off'],kind:'choice',fix:'Rien ne sonne ? Envoie un essai, puis regarde si le téléphone est en silencieux.',next:'Inscris cet appareil, puis envoie-toi un essai.'},
 scan:{title:'Lire un ticket en photo',about:'Une photo du ticket ou de la facture, et les cases se remplissent. Tu compares, puis tu enregistres dans le formulaire habituel.',asks:['scan.open','scan.photo','scan.where'],acts:['scan.make'],kind:'form',fix:'Rien ne se lit ? Pose le ticket à plat, en pleine lumière, et prends-le en entier. Un ticket effacé se remplit à la main.',next:'Choisis la photo, compare, puis prépare la dépense ou le ticket.'},
 domain:{title:'Ton nom de domaine',about:'Le nom que tu as acheté, comme www.martin-plomberie.fr, mène à ton site. Une seule ligne à poser chez celui qui te l’a vendu.',asks:['domain.open','domain.line','domain.name'],acts:['domain.check'],kind:'form',fix:'La ligne n’est pas trouvée ? Elle met parfois quelques heures à se voir. Vérifie aussi le nom et la cible, lettre par lettre.',next:'Écris ton nom de domaine, pose la ligne, puis vérifie.'},
 keys:{title:'Relier un autre logiciel',about:'Tu donnes un accès à un tableau de bord, à un formulaire ou à ton agenda. Chaque accès ne permet qu’une chose.',asks:['keys.open','keys.scope','keys.subscribe','keys.cut'],acts:['keys.new','keys.make','keys.copy'],kind:'form',fix:'Un logiciel ne marche plus ? Regarde si son accès est toujours dans la liste.',next:'Donne un nom à l’accès, puis garde-le : il ne se montre qu’une fois.'},
 compare:{title:'Tes prix d’achat comparés',about:'Le prix habituel de tes articles, calculé une fois par mois avec les entreprises qui participent. Aucune n’est nommée.',asks:['prices.open','prices.join'],acts:['prices.join'],kind:'list',next:'Accepte de participer, puis regarde les articles payés plus cher que d’habitude.'},
 services:{title:'Les services reliés',about:'Ce qu’Arwetowa fait avec l’aide d’une autre entreprise, et ce qu’il t’en reste ce mois-ci.',asks:['services.line','services.account'],acts:['services.link'],kind:'form',next:'Regarde ce qui est branché, et recopie ton numéro de compte si une case le demande.'},
 contracts:{title:'La page « Contrats »',about:'Les travaux qui reviennent chez tes clients. À côté, les passages et les renouvellements à prévoir.',asks:['contract.new','contracts.year','contract.bill','contract.tell'],kind:'list',fix:'Ouvre le contrat à corriger, modifie-le, puis enregistre.',next:'Touche un contrat pour planifier son passage, ou le bouton du haut pour en ajouter un.'},
 support:{title:'La page « SAV »',about:'Les problèmes que tes clients te signalent, du plus pressé au plus ancien. À côté, ceux que tu as réglés.',asks:['ticket.new','ticket.done','ticket.plan','support.pace'],kind:'list',fix:'Ouvre le ticket à corriger, modifie-le, puis enregistre.',next:'Touche un ticket pour t’en occuper, ou le bouton du haut pour en noter un.'},
 portal:{title:'L’espace client',about:'Ce que tes clients t’écrivent, à qui tu as ouvert un accès, et ta couleur.',asks:['quote.remote','door.pick','portal.ask','look.open'],kind:'list',next:'Touche une demande pour y répondre, ou ouvre un accès à un client.'},
 site:{title:'La page « Site internet »',about:'Ta page internet : ce qui est en ligne, ce qu’elle montre, et les avis de tes clients.',asks:['site.publish','site.preview','review.ask','away.open'],kind:'list',fix:'Un texte faux ? Ouvre la partie à corriger, enregistre, puis publie de nouveau.',next:'Complète ce qui manque, regarde l’aperçu, puis publie.'},
 card:{title:'La page « Carte de visite »',about:'Ton QR code, et la page qu’il ouvre.',asks:['card.publish','card.code','card.print'],kind:'list',next:'Mets ta carte en ligne, puis scanne-la avec ton propre téléphone.'},
 network:{title:'La page « Entraide »',about:'Les travaux que tu confies et les chantiers que tu passes à tes confrères, puis la liste de ceux à qui tu fais confiance.',asks:['errand.new','relay.new','ask.subcontract'],kind:'list',fix:'Ouvre la fiche à corriger. Un chantier pas encore pris peut te revenir.',next:'Ajoute un confrère, ou passe-lui un chantier.'},
 papers:{title:'La page « Documents »',about:'Les papiers de ton entreprise avec leur échéance, puis les documents de tes clients.',asks:['doc.new','papers.missing','doc.renew','docs.box'],kind:'list',fix:'Ouvre le document à corriger, modifie-le, puis enregistre.',next:'Ajoute tes attestations avec leur date de fin, ou touche un document pour l’ouvrir.'},
 cover:{title:'Ta garantie',about:'Combien de temps tu garantis ton travail. Arwetowa l’affiche, sans rien promettre d’autre à ta place.',asks:['cover.months','cover.state'],acts:['rate.save'],kind:'form',next:'Choisis la durée écrite sur tes devis, puis enregistre.'},
 estates:{title:'La page « Syndics et mairies »',about:'Les clients qui paient pour d’autres adresses : leurs lieux, leurs bons de commande, et les factures à déposer sur Chorus Pro.',asks:['estate.new','chorus.open','client.ordered'],kind:'list',fix:'Ouvre la fiche du lieu ou du travail à corriger.',next:'Ajoute un lieu, ou touche une facture à déposer.'},
 disputes:{title:'La page « Litiges »',about:'Les litiges en cours, les factures en retard, et à qui t’adresser. Arwetowa réunit tes preuves, sans donner d’avis.',asks:['dispute.new','dispute.notice','counsel.directory','counsel.new'],kind:'list',fix:'Ouvre le litige à corriger, modifie-le, puis enregistre.',next:'Touche une facture en retard pour ouvrir un dossier, ou un litige pour le reprendre.'},
 notice:{title:'La mise en demeure',about:'Un courrier type, à relire et à corriger avant de l’imprimer.',asks:['notice.body','notice.sent','dispute.due'],acts:['notice.make','notice.sent'],kind:'form',next:'Relis le texte, prépare la lettre, puis envoie-la en recommandé.'},
 dossier:{title:'Le dossier de litige',about:'Toutes les preuves de ce travail dans un seul PDF, à garder ou à transmettre.',asks:['dossier.make','dispute.file','dispute.facts'],acts:['dossier.make','dossier.send','dossier.passed'],kind:'record',next:'Prépare le dossier, vérifie-le, puis télécharge-le ou transmets-le.'},
 spots:{title:'Le lieu des photos',about:'Un choix pour toute ton entreprise : noter où est l’appareil quand une photo est ajoutée.',asks:['spots.on','spots.open','photo.proof'],kind:'form',next:'Coche ou décoche la case, puis enregistre.'},
 addon:{title:'Faire accepter des travaux en plus',about:'Un lien à envoyer par SMS. Ton client lit le détail et accepte d’un geste.',asks:['extra.make','extra.link'],acts:['extra.make'],kind:'form',next:'Prépare le lien, relis le message, puis envoie-le.'},
 tag:{title:'Une étiquette à coller',about:'Un QR code pour ce matériel : la garantie et ton numéro pour qui le scanne, sa fiche pour toi.',asks:['tag.make','tag.open'],acts:['tag.make'],kind:'form',next:'Prépare l’étiquette, puis imprime-la tout de suite.'},
 sitepart:{title:'Une partie de ton site',about:'Ce que tu changes ici s’enregistre. Ton site en ligne ne bouge pas avant « Publier ».',asks:['site.publish','site.preview'],acts:['site.save'],kind:'form',next:'Remplis ce que tu veux montrer, puis enregistre.'},
 sitepreview:{title:'L’aperçu de ton site',about:'Ta page, telle qu’elle sera en ligne si tu publies maintenant.',asks:['site.publish','site.text'],kind:'record',next:'Lis tout jusqu’en bas, mentions légales comprises, puis reviens.'},
 cardpreview:{title:'L’aperçu de ta carte',about:'Ce que voit quelqu’un qui scanne ton code.',asks:['card.publish','card.code'],kind:'record',next:'Vérifie ton nom et ton numéro, puis reviens.'},
 cardprint:{title:'Tes cartes à imprimer',about:'Dix cartes par feuille, au format habituel.',asks:['card.print','card.code'],acts:['card.printout'],kind:'record',next:'Imprime d’abord une feuille ordinaire, et scanne-la avant d’acheter du beau papier.'},
 away:{title:'Ton absence',about:'Tes dates, annoncées à tes visiteurs et à tes clients. Les demandes continuent d’arriver.',asks:['away.open','site.booking'],acts:['away.save'],kind:'form',next:'Choisis le dernier jour, puis annonce ton absence.'},
 askreview:{title:'Demander un avis',about:'Un lien personnel pour un client dont le travail est terminé.',asks:['review.ask','review.make','review.hide'],acts:['review.make'],kind:'form',next:({panel})=>panel?.type==='askreview'&&panel.id?'Prépare le lien, relis le message, puis envoie-le.':'Choisis le travail dont tu veux l’avis.'},
 missed:{title:'Répondre à un appel raté',about:'Un message prêt pour celui qui t’a appelé. Tu l’envoies depuis ton téléphone.',asks:['new.missed','missed.phone','message.body'],acts:['message.sms'],kind:'choice',fix:'Rien ne part tant que tu n’as pas envoyé le SMS depuis ta messagerie. Tu peux encore tout y changer.',next:'Copie le numéro depuis tes appels récents, puis ouvre le SMS.'},
 rush:{title:'Dépannage urgent',about:'Écris la panne et le prix. Ton client les accepte sur son téléphone, puis tu pars.',asks:['new.rush','rush.add','rush.save'],acts:['rush.save'],kind:'form',next:'Choisis le client, écris la panne et le prix, puis prépare le SMS.'},
 surcharge:{title:'Tes majorations',about:'Ce que tu ajoutes le soir, le week-end et les jours fériés, sur un dépannage urgent.',asks:['surcharge.open','surcharge.sunday','rush.add'],acts:['rate.save'],kind:'form',fix:unchanged,next:'Écris tes pourcentages, puis enregistre.'},
 paylink:{title:'Faire payer en ligne',about:'Un lien vers une page de paiement, pour l’acompte, la facture ou l’empreinte d’une urgence.',asks:['online.new','online.make'],acts:['online.make'],kind:'form',next:'Prépare le lien, relis le message, puis envoie-le.'},
 onlines:{title:'Tes paiements en ligne',about:'Ce que tes clients ont payé ou bloqué par carte, le plus récent en premier.',asks:['online.line','online.capture','online.release'],kind:'list',next:'Touche une ligne pour voir ce qu’il reste à faire.'},
 chorus:{title:'Déposer sur Chorus Pro',about:'Les trois numéros à recopier et le fichier à donner, puis la note que c’est fait. Arwetowa n’envoie rien à ta place.',asks:['chorus.site','chorus.copy','client.desk'],acts:['chorus.done'],kind:'record',next:'Recopie les numéros, dépose le fichier sur le site, puis note ici que c’est fait.'},
 arrival:{title:'En route',about:'L’heure de ton arrivée, envoyée à ton client avec un lien à suivre.',asks:['arrival.open','arrival.share','arrival.late'],acts:['arrival.make'],kind:'form',next:scene=>{const v=jobIn(scene);return v&&canLeave(v,scene.work!.day)?'Choisis la durée, puis touche le bouton juste en dessous.':'Ferme cette fenêtre : il n’y a plus rien à suivre.'}},
 tongues:{title:'Tes langues',about:'Celles que tu proposes à tes clients en plus du français : devis, messages et espace client.',asks:['tongues.pick','tongue.turn','client.lang'],acts:['rate.save'],kind:'form',next:'Coche les langues de tes clients, puis enregistre.'},
 tongue:{title:'La traduction du devis',about:'Chaque texte en français, avec sa traduction dessous. Les prix, les dates et les mentions se traduisent tout seuls.',asks:['tongue.text','tongue.paper','message.tongue'],acts:['tongue.save'],kind:'form',next:'Complète les cases vides si tu peux, puis enregistre.'},
 live:{title:'Arrivée en direct',about:'Ce que voit ton client quand tu es en route : l’heure seule, ou aussi ta position.',asks:['live.on','arrival.share'],acts:['rate.save'],kind:'form',next:'Coche ou non, puis enregistre.'},
 errand:{title:'Confier {a}',about:'Un lien pour un confrère : de quoi faire le travail à ta place, sans aucun de tes prix.',asks:['errand.new','errand.contact','ask.subcontract'],acts:['errand.make'],kind:'form',next:({panel,work})=>panel?.type==='errand'&&work?.rows.visits.some(v=>v.id===panel.id&&(v.state==='plan'||v.state==='actif'))?'Écris ce qu’il doit faire, choisis ce qui part, puis prépare le lien.':'Ferme cette fenêtre, puis actualise tes données.'},
 relay:{title:'Passer un chantier',about:'Un lien pour un confrère : il lit le besoin, puis dit oui ou non.',asks:['relay.new','relay.agreed','relay.mate'],acts:['relay.make'],kind:'form',next:({panel,work})=>panel?.type==='relay'&&work?.getPerson(panel.id)?'Écris ce qu’il faut, coche l’accord de ton client, puis prépare le lien.':'Choisis le client qui en a besoin.'},
 promo:{title:'Le montage avant et après',about:'Deux photos côte à côte, avec ton nom. Tout se prépare sur ton appareil.',asks:['promo.open','promo.blur','promo.sure','promo.pick'],acts:['promo.share'],kind:'form',next:'Choisis les deux photos, cache ce qui doit l’être, puis partage.'},
 team:{title:'La page « Équipe »',about:'Les personnes qui travaillent avec toi, leurs absences, leurs heures et les messages.',asks:['team.invite','leave.ask','hours.line','talk.text'],kind:'list',fix:'Touche un nom pour corriger son rôle, ou l’absence à changer.',next:'Choisis une partie en haut, puis touche la ligne à ouvrir.'},
 door:{title:'L’accès d’un client',about:'De quoi lui préparer un lien, voir ce qu’il voit, ou couper son accès. Rien ne part tout seul.',asks:['door.make','door.preview','door.cut'],acts:['door.make'],kind:'record',next:'Prépare le lien, puis envoie-le avec ton téléphone ou ta messagerie.'},
 thread:{title:'Les messages d’un client',about:'Ce qu’il a écrit ou signé depuis son espace, et tes réponses.',asks:['thread.text','thread.done','thread.plan'],acts:['thread.send'],kind:'form',next:({panel,work})=>panel?.type==='thread'&&work?.getPerson(panel.id)?'Écris ta réponse, puis touche « Envoyer ». Ou marque la demande comme traitée.':'Ferme cette fenêtre, puis actualise tes données.'},
 preview:{title:'Ce que voit ton client',about:'Son espace, tel qu’il s’affiche chez lui. Rien ne part d’ici.',asks:['door.preview','look.open'],kind:'record',next:'Parcours son espace, puis reviens.'},
 feed:{title:'Donner des nouvelles du chantier',about:'Un mot que ton client lira dans son espace, avec des photos si tu en montres.',asks:['feed.text','feed.mail'],acts:['feed.save'],kind:'form',next:'Écris deux phrases, puis publie.'},
 look:{title:'Ta couleur',about:'La couleur que voient tes clients, avec ton nom et ton logo.',asks:['look.open','door.preview'],acts:['look.save'],kind:'form',next:'Choisis une couleur, puis enregistre.'},
 invite:{title:'Inviter une personne',about:'Son adresse ouvre l’accès, et son rôle décide de ce qu’elle voit. Rien ne part tout seul : tu lui envoies le message.',asks:['team.role','team.mail','team.rights'],acts:['team.send'],kind:'form',fix:'Mauvaise adresse ? Ferme cette fenêtre, annule l’invitation dans la liste, puis recommence.',next:'Écris son nom et son adresse, choisis son rôle, puis touche le bouton du bas.'},
 member:{title:'Une personne de l’équipe',about:'Son nom, son rôle, ce qu’elle peut faire en plus, et de quoi retirer son accès.',asks:['team.role','team.rights','team.remove','team.cost'],acts:['team.save','team.remove'],kind:'form',next:'Corrige ce qu’il faut, puis touche le bouton du bas.'},
 branches:{title:'Tes agences',about:'Les lieux où travaille ton équipe, pour trier le planning.',asks:['branches.open','team.role'],acts:['branches.save'],kind:'form',next:'Écris un nom par agence, puis enregistre.'},
 history:{title:'L’historique d’une fiche',about:'Qui a changé cette fiche, quel jour, et quelles cases.',asks:['history.open','team.role'],kind:'record',fix:'L’historique ne se corrige pas. Ouvre la fiche pour changer ce qu’elle contient.',next:'Lis les changements, puis ferme cette fenêtre.'},
 widgets:{title:'Ton accueil',about:'Les cartes que montre ton accueil. Ton choix ne change rien pour les autres.',asks:['widgets.open','settings.modules'],acts:['widgets.save'],kind:'form',next:'Coche ce que tu veux voir, puis enregistre.'},
 forecast:{title:'La prévision sur trois mois',about:'Ce qui doit entrer et sortir, d’après tes fiches. Rien n’est deviné.',asks:['forecast.open','charge.list'],kind:'list',next:'Écris ce que tu as sur ton compte pour voir le jour le plus bas.'},
 bank:{title:'Ta banque et tes fiches',about:'Le relevé de ta banque, comparé à ce que tu as noté. Il ne s’enregistre nulle part.',asks:['bank.open','bank.missing'],kind:'list',fix:'Un mauvais fichier ? Choisis-en un autre : il remplace le premier.',next:'Choisis ton relevé, puis regarde chaque ligne pas encore notée.'},
 accounts:{title:'Le dossier du comptable',about:'Recettes, achats, factures et TVA d’une période, dans un seul dossier.',asks:['accounts.open','bank.open'],acts:['accounts.make'],kind:'form',next:'Choisis la période, puis prépare le dossier.'},
 list:{title:({panel})=>panel?.type==='list'?'Tes '+kindOfRow(panel.kind).many:'Tes fiches',about:'Toutes les fiches de ce genre. Touche une ligne pour l’ouvrir.',asks:['record.edit','record.save'],kind:'list',next:'Touche une fiche, ou le bouton du haut pour en ajouter une.'},
 orders:{title:'Tes commandes',about:'Ce que tu as demandé à tes fournisseurs, avec ce qui est arrivé et ce qui est en route.',asks:['order.new','orders.fill'],kind:'list',next:'Touche une commande pour l’envoyer ou la recevoir.'},
 count:{title:'Ton inventaire',about:'Tu comptes un lieu à la fois. Seuls les écarts s’enregistrent.',asks:['count.open','stock.level'],kind:'form',next:'Écris les quantités que tu vois, s’il y a des articles, puis enregistre.'},
 stocklist:{title:'Importer des articles',about:'Ajoute d’un coup les articles d’un tableau. Tu vois la liste avant d’ajouter quoi que ce soit.',asks:['stocklist.file','stocklist.tabs','stocklist.spot'],acts:['stocklist.add'],kind:'form',next:'Choisis ton fichier CSV, vérifie la liste, puis ajoute.'},
 labels:{title:'Tes étiquettes',about:'Une planche à imprimer et à coller sur tes bacs.',asks:['stock.scan','item.new'],kind:'final',fix:'Un nom ou une référence à corriger ? Change la fiche de l’article, puis reviens ici.',next:'Vérifie l’aperçu, puis imprime s’il y a des étiquettes.'},
 receive:{title:'Recevoir une commande',about:'Ce qui devait arriver, à corriger avec ce qui est vraiment dans le colis.',asks:['orders.open','count.open'],acts:['receive.save'],kind:'form',next:'Corrige les quantités, choisis où ranger, puis enregistre.'},
 place:{title:'Les pièces posées',about:'Ce qui était prévu pour ce travail, à corriger avec ce qui a servi.',asks:['kit.place','count.open'],acts:['place.save'],kind:'form',next:'Corrige les quantités, choisis d’où viennent les pièces, puis enregistre.'},
 transfer:{title:'Changer un article de lieu',about:'Une pièce qui passe d’un endroit à un autre. Le total ne change pas.',asks:['stock.spots','count.open'],acts:['transfer.save'],kind:'form',next:'Choisis les deux lieux et la quantité, puis enregistre.'},
 stages:{title:'Tes étapes',about:'Le chemin d’une demande, avec tes mots, de la première à la dernière étape avant la réponse.',asks:['stages.open','deal.new'],acts:['stages.save'],kind:'form',next:'Corrige les noms, puis touche « Enregistrer ».'},
 plan:{title:'Ton abonnement',about:'Ce que tu utilises, ce que ta formule ouvre, et de quoi la changer ou l’arrêter quand les formules se vendent.',asks:['plan.used','plan.choose','plan.stop'],acts:['plan.stop'],kind:'choice',
  next:'Rien à faire ici tant que tout va bien. Ferme cette fenêtre pour continuer.'},
 security:{title:'La sécurité de ton compte',about:'Qui s’est connecté, et comment demander un second code à chaque connexion.',asks:['security.start','security.log','security.spares'],acts:['security.start'],kind:'choice',
  fix:'Rien ne change tant que tu n’as pas tapé un premier bon code.',next:({work})=>work?'Vérifie que tu reconnais chaque ligne de l’activité.':'Lis l’activité de ton compte.'},

 // Avant d'entrer dans son espace, ou quand il est fermé.
 login:{title:'La connexion',about:'Écris ton adresse e-mail : tu reçois un code à 8 chiffres. Il n’y a aucun mot de passe à retenir.',asks:['login.send','ask.phone','ask.session'],acts:['login.send'],kind:'form',next:'Écris ton adresse e-mail, puis touche « Recevoir mon code ».'},
 code:{title:({facts})=>facts.second?'Ton second code':'Ton code de connexion',
  about:'Si ton adresse est invitée, le code est dans ta boîte e-mail. Il vaut 10 minutes, là où tu l’as demandé. Avec la double vérification, ton téléphone en donne un second.',
  asks:['login.code','login.again','login.second','ask.phone'],kind:'form',
  fix:({facts})=>facts.second?'Téléphone perdu ? Tape un de tes codes de secours.':'Mauvaise adresse ? Touche « Demander un nouveau code », puis écris la bonne.',
  next:({facts})=>facts.second?'Ouvre ton application de codes, recopie les 6 chiffres, puis touche « Se connecter ».':'Ouvre ton e-mail, recopie les 8 chiffres, puis touche « Se connecter ».'},
 welcome:{title:'Tes premiers réglages',about:'Trois étapes : ton métier, les parties à montrer dans ton menu, puis ton entreprise. Tout se change plus tard.',asks:['trade.search','modules.pick','company.name','agreement.box'],acts:['welcome.open'],kind:'form',
  fix:'« Revenir à l’étape précédente » garde ce que tu as déjà choisi.',next:'Réponds à la question affichée, puis touche le bouton du bas.'},
 offline:{title:'Un espace qui ne s’ouvre pas',about:'Arwetowa n’arrive pas à lire tes fiches. Ce qui était enregistré n’est pas perdu.',asks:['offline.retry','ask.offline','ask.session'],kind:'choice',next:'Vérifie ton réseau, puis touche « Réessayer ».'},
 pocket:{title:({facts})=>facts.report?'Un compte rendu sans réseau':facts.photos?'Des photos sans réseau':'Ta journée sans réseau',about:'Arwetowa n’arrive pas à joindre tes fiches. Ton appareil garde ta journée, et tu peux y terminer {a}. Le compte rendu partira au retour du réseau.',
  asks:['pocket.finish','pocket.day','pocket.photos','offline.retry','report.work','report.sign'],acts:['pocket.save'],kind:({facts})=>facts.report?'form':'choice',
  fix:({facts})=>facts.report?'Une fois terminé, il part comme il est. Sans signature, tu pourras le compléter depuis la fiche.':'Une erreur dans un compte rendu gardé ? Sans signature, tu pourras le compléter depuis la fiche, une fois le réseau revenu. Signé, il ne se modifie plus.',
  next:({facts})=>facts.photos?'Prends tes photos, puis touche « Retour ».':facts.report?'Écris ce que tu as fait, puis touche « Terminer {the} ».':facts.open?'Le travail est fait ? Touche « '+facts.open+' » pour écrire le compte rendu. Tes autres fiches reviennent avec le réseau.':'Retrouve du réseau : tes autres fiches reviennent toutes seules.'},
 closed:{title:'Ton compte fermé',about:'Tu peux encore emporter tes fiches ou rouvrir ton compte, jusqu’à la date affichée.',asks:['closing.reopen','handover.open'],kind:'choice',fix:'Fermé par erreur ? Touche « Rouvrir mon compte » : tes fiches sont encore là.',next:'Emporte tes fiches, ou rouvre ton compte.'},
 asked:{title:'Deux textes à accepter',about:'Arwetowa a besoin de ton accord sur deux textes. Lis-les avant de choisir : ils s’ouvrent à part.',asks:['agreement.box','agreement.later','handover.open'],kind:'choice',
  fix:'Rien n’est accepté tant que tu n’as pas touché « J’accepte les deux textes ».',next:'Lis les deux textes, puis choisis.'}
};

// Un module masqué : ses fiches sont gardées, et l'artisan le réactive lui-même.
export const moduleOff:Record<ModuleId,string>={
 estimates:'Les devis sont désactivés dans ton espace. Tes devis enregistrés sont conservés.',
 rates:'Le catalogue est désactivé dans ton espace. Tes prestations enregistrées sont conservées.',
 tasks:'Les rappels sont désactivés dans ton espace. Tes rappels enregistrés sont conservés.',
 devices:'Le module « {things} » est désactivé dans ton espace. Tes fiches enregistrées sont conservées.',
 finance:'Les finances sont désactivées dans ton espace. Tes dépenses et tes règlements enregistrés sont conservés.',
 billing:'La facturation est désactivée dans ton espace. Tes factures enregistrées sont conservées.',
 pipeline:'Le suivi commercial est désactivé dans ton espace. Tes affaires et tes échanges enregistrés sont conservés.',
 loading:'Le chargement est désactivé dans ton espace. Tes listes à emporter enregistrées sont conservées.',
 stock:'Le stock est désactivé dans ton espace. Tes articles et tes commandes enregistrés sont conservés.',
 templates:'Les modèles sont désactivés dans ton espace. Tes fiches à remplir, tes vérifications et tes pièces enregistrées sont conservées, mais plus aucune consigne ne s’affiche.',
 tools:'L’outillage est désactivé dans ton espace. Tes outils et tes déclarations enregistrés sont conservés.',
 vehicles:'Le carnet de bord est désactivé dans ton espace. Tes véhicules et leurs tickets enregistrés sont conservés.',
 profit:'La rentabilité est désactivée dans ton espace. Tes pointages enregistrés sont conservés.',
 contracts:'Les contrats sont désactivés dans ton espace. Tes contrats enregistrés sont conservés.',
 support:'Le SAV est désactivé dans ton espace. Tes tickets enregistrés sont conservés.',
 portal:'L’espace client est désactivé dans ton espace. Les accès déjà donnés, les messages et les nouvelles enregistrés sont conservés.',
 card:'La carte de visite est désactivée dans ton espace. Ton QR code ne mène à rien tant que ce module est éteint.',
 site:'Le site internet est désactivé dans ton espace. Ta page n’est plus en ligne tant que ce module est éteint. Tes réglages et tes avis sont conservés.',
 network:'L’entraide est désactivée dans ton espace. Tes confrères, les travaux confiés et les chantiers transmis enregistrés sont conservés.',
 disputes:'Les litiges sont désactivés dans ton espace. Tes dossiers enregistrés sont conservés.',
 estates:'« Syndics et mairies » est désactivé dans ton espace. Tes lieux et tes dépôts enregistrés sont conservés.',
 papers:'Les documents sont désactivés dans ton espace. Tes fiches enregistrées sont conservées, mais plus rien ne te prévient d’une échéance.',
 team:'L’équipe est désactivée dans ton espace. Les accès, les absences et les messages enregistrés sont conservés.'
};
// Un envoi coupé a peut-être réussi. L'aide mène d'abord là où cela se vérifie.
export const doubts:Record<'journal'|'ledger'|'rows',{text:string;label:string;move:Move}>={
 journal:{text:'La connexion a été coupée. Je ne peux pas encore confirmer si le paiement a été enregistré. Vérifie d’abord le journal pour éviter de le noter deux fois.',label:'Vérifier le journal',move:{panel:'journal'}},
 ledger:{text:'La connexion a été coupée. Je ne peux pas encore confirmer si le document a été créé. Vérifie d’abord le registre pour éviter d’en faire deux.',label:'Vérifier le registre',move:{page:'billing'}},
 rows:{text:'La connexion a été coupée. Je ne peux pas encore confirmer si ta fiche a été enregistrée. Actualise, puis regarde si elle est là avant de recommencer.',label:'Actualiser les données',move:{}}
};
