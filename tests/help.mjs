import {test} from 'node:test';
import assert from 'node:assert/strict';
import {begin,fill,mistakes,moduleState,onward,previous,progress,resume,screenOf,searcher,settle,targetsOf} from '../app/help.ts';
import {library,topics} from '../app/helpTexts.ts';
import {guides} from '../app/guides.ts';
import {localVoice,reader,sentences} from '../app/speech.ts';
import {readFileSync} from 'node:fs';
import {slots} from '../app/agenda.ts';
import {endingWarranty,needsService} from '../app/activity.ts';
import {fileLimit,minPass} from '../app/backup.ts';
import {keptDays} from '../app/closing.ts';
import {companySchema} from '../app/company.ts';
import {billTotal,buyerProblem,issueProblem,makeInvoice,newDraft,reference} from '../app/invoicing.ts';
import {amounts,rates} from '../app/lines.ts';
import {euros,recordSchema,shift} from '../app/model.ts';
import {balance} from '../app/payments.ts';
import {chaseReason,depositOf,firstPayment,lastWithdrawal,newQuote,quoteTotal} from '../app/quotes.ts';
import {lowered,makeRebate} from '../app/rebate.ts';
import {backupDays} from '../app/retention.ts';
import {sellerSchema} from '../app/seller.ts';
import {serviceIds} from '../app/services.ts';
import {client,company,day,offers,planned} from './support/everything.mjs';

// Un écran inventé, pour suivre un guide sans navigateur.
const scene=({panel=null,facts={},rows={},page='home',issuer=null,confirmed=null}={})=>({access:'ready',asked:false,facts,panel,work:{page,day:'2026-12-24',company:company('plombier'),book:{issuer,docs:[]},rows:{quotes:[],visits:[],payments:[],...rows},confirmed}});
const eye=({touched=false,busy=false,shown=[],filled=[]}={})=>({touched,busy:()=>busy,shown:id=>shown.includes(id),filled:id=>filled.includes(id)});
// Le devis d'essai de l'exercice : 4 à 250 €, 30 % à l'avance.
const trial={id:'q1',lines:[{qty:4,unit:25000,rate:0}],deposit:30};
const {training}=guides,paper={type:'estimate',row:{rev:0}},stepOf=(guide,target)=>guide.steps.findIndex(s=>[s.target].flat().includes(target)),at=target=>stepOf(training,target);
// Un guide en cours, posé à une étape.
const running=(id,target,from=scene())=>({...begin(id,guides[id],from,eye()),panel:from.panel,seen:from.work.confirmed,at:typeof target==='number'?target:stepOf(guides[id],target)});
test('Le guide avance quand le geste a réussi, jamais sur un simple appui ou une erreur',()=>{
  let run=begin('training',training,scene(),eye());
  assert.deepEqual(progress(training,run),{step:1,total:7,part:'Retrouver la création d’un devis'});
  assert.equal(settle(training,run,scene(),eye({touched:true})).at,0,'un appui sans effet');
  run=settle(training,run,scene({panel:{type:'new'}}),eye());
  assert.equal(run.at,at('new.quote'));
  run=settle(training,run,scene({panel:paper}),eye());
  assert.equal(run.at,at('client.list'));
  assert.equal(settle(training,run,scene({panel:paper,facts:{client:'new'}}),eye({touched:true})).at,run.at,'un autre nom écrit');
  run=settle(training,run,scene({panel:paper,facts:{client:'known'}}),eye());
  assert.equal(run.at,at('line.label'));
  const named={client:'known',named:true};
  assert.equal(settle(training,run,scene({panel:paper,facts:named}),eye({touched:true,busy:true})).at,run.at,'encore dans la case');
  run=settle(training,run,scene({panel:paper,facts:named}),eye({touched:true}));
  assert.equal(run.at,at('line.price'));
  assert.equal(settle(training,run,scene({panel:paper,facts:{...named,unit:2500}}),eye({touched:true})).at,run.at,'un autre prix');
  // L'enregistrement échoue : la fenêtre reste ouverte, le guide aussi.
  const save=at('quote.save'),ready={...named,unit:25000,qty:4,deposit:30};
  assert.equal(settle(training,{...run,at:save},scene({panel:paper,facts:ready}),eye({touched:true})).at,save);
  const kept={panel:{type:'quote',id:'q1'},rows:{quotes:[trial]}};
  // Enregistré trop tôt, le devis n'a pas le bon total : l'exercice le rouvre au lieu de passer.
  const early={panel:{type:'quote',id:'q1'},rows:{quotes:[{...trial,deposit:0}]}},wait=settle(training,{...run,at:save},scene(early),eye());
  assert.deepEqual([!!wait.over,wait.at<=save],[false,true],'un devis sans acompte');
  run=settle(training,{...run,at:save},scene(kept),eye());
  assert.equal(run.at,at('quote.paper'));
  assert.equal(settle(training,{...run,at:training.steps.length-1},scene(kept),eye()).over,true);
});
test('« Retour » attend un nouveau geste, et une fenêtre fermée se rouvre là où l’exercice en était',()=>{
  const facts={client:'known',named:true,unit:25000,qty:4},run=running('training','line.qty',scene({panel:paper}));
  const back=previous(training,run,scene({panel:paper,facts}),eye());
  assert.equal(back,at('line.price'));
  const held={...run,at:back,held:true};
  assert.equal(settle(training,held,scene({panel:paper,facts}),eye()).at,back,'il reste sur l’étape relue');
  assert.equal(settle(training,held,scene({panel:paper,facts}),eye({touched:true})).at>back,true);
  assert.equal(previous(training,{...run,at:0},scene(),eye()),-1);
  // La fiche est fermée au milieu : le guide montre de nouveau « Ajouter », puis reprend où la fiche rouverte en est.
  const shut=settle(training,run,scene(),eye());
  assert.deepEqual([!!shut.lost,training.steps[shut.at].target],[false,'nav.add']);
  assert.equal(settle(training,shut,scene({panel:paper,facts}),eye()).at,at('line.total'));
  // Après l'enregistrement, « Reprendre » rouvre le devis d'essai, puis demande de nouveau « Modifier ».
  const five=training.steps.findLastIndex(s=>s.target==='line.total'),quotes=[trial],step=training.steps[five];
  assert.equal(settle(training,{...run,at:five},scene({rows:{quotes}}),eye()).lost,true);
  assert.deepEqual(step.open(scene({rows:{quotes}})),{type:'quote',id:'q1'});
  const again=settle(training,{...run,at:five},scene({panel:{type:'quote',id:'q1'},rows:{quotes}}),eye());
  assert.deepEqual([again.lost,training.steps[again.at].target],[false,'quote.edit']);
});
test('Un guide commence là où en est l’artisan et saute ce qui est déjà rempli',()=>{
  const {quote}=guides,seller={legal:'Léa Martin'},first=begin('quote',quote,scene({issuer:seller}),eye());
  assert.equal(progress(quote,first).total,5,'sans les informations légales');
  assert.equal(progress(quote,begin('quote',quote,scene(),eye())).total,6);
  const half=settle(quote,first,scene({issuer:seller,panel:paper,facts:{client:'known',named:true,priced:true}}),eye());
  assert.equal(quote.steps[half.at].target,'line.total');
  // Une case facultative vide se propose, puis se passe avec le bouton.
  assert.equal(quote.steps[half.at+1].optional,true);
  // Une signature se finit quand l'artisan le dit, pas au premier trait.
  const {agree}=guides,sign=agree.steps.findIndex(s=>s.wait),inked=scene({panel:{type:'agreement',id:'q1'},facts:{signed:true},rows:{quotes:[{id:'q1'}]}});
  assert.equal(settle(agree,running('agree',sign,inked),inked,eye({touched:true})).at,sign);
});
test('Un guide ne se dit fini que si l’application confirme l’enregistrement',()=>{
  const seller={legal:'Léa Martin'},open=scene({issuer:seller,panel:paper,facts:{client:'new'}}),sheet={type:'quote',id:'q1'},quote={kind:'quote',id:'q1'},rows={quotes:[quote]};
  const late=running('quote','quote.timing',open);
  // Il enregistre sans attendre la consigne : le client d'abord, le devis ensuite, puis la fenêtre change.
  const person=settle(guides.quote,late,{...open,work:{...open.work,confirmed:{kind:'person'}}},eye());
  assert.deepEqual([person.at,!!person.over],[late.at,false],'la fiche du client ne termine pas le devis');
  assert.equal(settle(guides.quote,person,scene({issuer:seller,panel:sheet,rows,confirmed:quote}),eye()).over,true);
  // Il ferme la fiche sans enregistrer, ou il regarde un ancien devis : rien n'est fini.
  assert.notEqual(settle(guides.quote,late,scene({issuer:seller}),eye()).over,true);
  const away=settle(guides.quote,late,scene({issuer:seller,panel:sheet,rows}),eye());
  assert.deepEqual([away.lost,!!away.over],[true,false]);
  // Au milieu d'une case obligatoire aussi : le devis confirmé suffit, même si la fiche n'est plus là pour le dire.
  const soon=running('quote','line.price',open);
  assert.equal(settle(guides.quote,soon,scene({issuer:seller,panel:sheet,rows,confirmed:quote}),eye()).over,true);
  // Un appui ne prouve rien. L'enregistrement compte une fois la fenêtre refermée : avant, l'application écrit peut-être la suite.
  const panel={type:'expense'},{expense}=guides,last=running('expense','expense.save',scene({panel})),paid={kind:'expense'};
  assert.deepEqual([settle(expense,last,scene({panel}),eye({touched:true})),settle(expense,last,scene({panel,confirmed:paid}),eye())].map(run=>[run.at,!!run.over]),[[last.at,false],[last.at,false]]);
  assert.equal(settle(expense,last,scene({confirmed:paid}),eye()).over,true);
  // Un guide repris après une pause ne compte pas la dépense notée sans lui.
  assert.notEqual(settle(expense,resume(last),scene({confirmed:paid}),eye()).over,true);
  // Ce qui s'enregistre pendant que le guide attend ailleurs n'est pas le sien.
  assert.notEqual(settle(guides.quote,away,scene({issuer:seller,panel:{...sheet},rows,confirmed:quote}),eye()).over,true);
});
test('Un guide qui enregistre attend la réponse de l’application, jamais le seul appui',()=>{
  const sends=/\.(save|send)$|^(import\.add|backup\.download)$/,found=[];
  for(const [id,{steps}] of Object.entries(guides))for(const step of steps)for(const target of targetsOf(step))if(sends.test(target)){
    found.push(target);
    // L'entraînement n'enregistre rien, « Envoyer » ouvre un message, et les informations légales se relisent dans le registre.
    assert.ok(step.saves||id==='training'||target==='quote.send'||target==='issuer.save'&&id!=='issuer',id+' : « '+target+' » n’attend aucune confirmation');
  }
  assert.ok(found.length>=18,found.length+' enregistrements suivis');
});
test('Un guide suit celui qui va plus vite, et finit quand il ferme la dernière fenêtre',()=>{
  const {send}=guides,rows={quotes:[{id:'q1'}]},sheet=scene({rows,panel:{type:'quote',id:'q1'}}),letter=scene({rows,panel:{type:'message',id:'q1'}});
  const next=settle(send,running('send','pdf.share',sheet),letter,eye());
  assert.deepEqual([!!next.lost,send.steps[next.at].at(letter)],[false,true],'il a touché « Envoyer » avant « Suite »');
  assert.equal(settle(send,next,scene({rows}),eye()).over,true,'le message est parti, la fenêtre est fermée');
  const back=settle(send,running('send','pdf.share',sheet),scene({rows}),eye());
  assert.deepEqual([!!back.over,back.at],[false,0],'une fenêtre fermée trop tôt ramène au bon geste');
});
test('« Suite » mène toujours à une étape ou à la fin, jamais dans le vide',()=>{
  for(const [id,guide] of Object.entries(guides))guide.steps.forEach((_,at)=>{
    const run=onward(guide,running(id,at),scene(),eye());
    assert.ok(run.over||guide.steps[run.at],id+', après l’étape '+(at+1));
    if(at===guide.steps.length-1)assert.equal(run.over,true,id+' : la dernière étape termine le guide');
  });
  // Une case déjà juste ne se redemande pas, et le premier numéro ne se demande plus quand une facture existe : il est verrouillé.
  const {issuer}=guides,open=(docs=[])=>{const s=scene({issuer:{legal:'Léa Martin'},panel:{type:'issuer'}});return {...s,work:{...s.work,book:{...s.work.book,docs}}}},pass=(from,filled,shown=open())=>onward(issuer,running('issuer',from,shown),shown,eye({filled})).at;
  assert.equal(pass('issuer.contact',['issuer.tax']),stepOf(issuer,'issuer.insurance'));
  assert.equal(pass('issuer.mediator',[]),stepOf(issuer,'issuer.initial'));
  assert.equal(pass('issuer.mediator',[],open([{number:'F-000001'}])),stepOf(issuer,'issuer.instructions'));
});
test('Le guide de l’agenda mène à un mois où il reste quelque chose à copier',()=>{
  const {diary}=guides,later={id:'v1',state:'plan',date:'2027-01-04'},month=(date,{panel=null,visits=[later]}={})=>{const s=scene({page:'calendar',panel,rows:{visits}});return {...s,work:{...s.work,date}}};
  const go=(run,shown,...sight)=>settle(diary,run,shown,eye(...sight)),begun=(shown,...sight)=>go(begin('diary',diary,shown,eye(...sight)),shown,...sight),says=({at},shown)=>{const {say}=diary.steps[at];return fill(typeof say==='string'?say:say(shown),'plombier')};
  const empty=month('2026-12-24'),lost=begun(empty);
  assert.equal(lost.at,stepOf(diary,'calendar.move'));
  assert.match(says(lost,empty),/seules les interventions à venir/);
  assert.equal(go(lost,month('2027-01-11')).at,stepOf(diary,'diary.open'),'le mois suivant a une intervention');
  // Un travail fini ne part pas dans l'agenda.
  const over=month('2027-01-04',{visits:[{...later,state:'fini'}]});
  assert.match(says(begun(over),over),/^Aucune intervention à venir/);
  // La fenêtre déjà ouverte sur un mois vide n'a pas le bouton : le guide la fait fermer, puis reprend au mois.
  const open=begun(month('2026-12-24',{panel:{type:'diary'}}));
  assert.equal(open.at,stepOf(diary,'sheet.close'));
  assert.equal(go(open,empty).at,stepOf(diary,'calendar.move'));
  assert.equal(begun(month('2027-01-04',{panel:{type:'diary'}}),{shown:['diary.file','diary.lead','diary.details']}).at,stepOf(diary,'diary.lead'));
});
test('Clavier ouvert, la première phrase d’une consigne à écrire dit déjà le geste',()=>{
  for(const [id,g] of Object.entries(guides))for(const s of g.steps)if(s.write&&typeof s.say==='string')
    assert.match(s.say,/^(Écris|Choisis|Ajoute|Remplace|Remets|Vérifie|Dis|Change|Colle|Note)(?!\p{L})/u,id+' : '+s.say);
});

test('Une explication se lit avec une voix française de l’appareil, phrase par phrase',()=>{
  const local={lang:'fr-CA',localService:true,name:'a'},best={lang:'fr-FR',localService:true,name:'b'},far={lang:'fr-FR',localService:false,name:'c'},english={lang:'en-US',localService:true,name:'d'};
  assert.equal(localVoice([english,far,local,best]),best);
  assert.equal(localVoice([english,far]),undefined,'une voix distante enverrait le texte ailleurs');
  assert.deepEqual(sentences('Écris 30 si tu veux 300\u00a0€. « Merci\u00a0! » Quand\u00a0? Bientôt'),['Écris 30 si tu veux 300 €.','« Merci ! »','Quand ?','Bientôt']);
  const said=[],states=[],synth={voices:[best],now:null,getVoices(){return this.voices},speak(u){said.push(u.text);this.now=u},cancel(){this.now=null},addEventListener(){},removeEventListener(){}};
  const voice=reader(synth,text=>({text}),state=>states.push(state));
  voice.read('Un. Deux. Trois.');synth.now.onend();
  voice.pause();assert.equal(states.at(-1),'paused');assert.equal(synth.now,null);
  voice.resume();
  assert.deepEqual(said,['Un.','Deux.','Deux.'],'la pause reprend au début de la phrase');
  voice.stop();assert.deepEqual([states.at(-1),synth.now],['idle',null]);
  synth.voices=[far];voice.read('Un.');
  assert.deepEqual([states.at(-1),said.length],['mute',3],'aucune voix locale : rien ne se lit');
  const none=[];reader(undefined,text=>({text}),state=>none.push(state)).read('Un.');
  assert.deepEqual(none,['mute']);
});
test('Une liste de voix en retard est attendue, et une lecture arrêtée ne reprend pas toute seule',()=>{
  const voices=[],said=[],heard={};let ready;
  const synth={getVoices:()=>voices,speak:u=>{said.push(u);},cancel(){},addEventListener:(_,run)=>{ready=run},removeEventListener(){}};
  const voice=reader(synth,text=>({text}),state=>{heard.state=state});
  voice.read('Un. Deux.');assert.equal(said.length,0);
  voices.push({lang:'fr-FR',localService:true});ready();
  assert.deepEqual([said.length,heard.state],[1,'reading']);
  voice.stop();said[0].onend();said[0].onerror?.();
  assert.deepEqual([said.length,heard.state],[1,'idle']);
});

test('Un module masqué, ou que le métier n’a pas, se reconnaît',()=>{
  const firm=company('plombier');
  assert.equal(moduleState({module:'estimates'},firm),'on');
  assert.equal(moduleState({module:'estimates'},{...firm,modules:[]}),'off');
  assert.equal(moduleState({module:'devices'},{...firm,trade:'graphiste'}),'gone');
  assert.equal(moduleState({},firm),'on');
  assert.equal(moduleState({module:'estimates'}),'on','hors de l’espace, rien n’est masqué');
  assert.deepEqual(['email','code','company','unavailable'].map(access=>screenOf({access,panel:null,work:null,asked:false})),['login','code','welcome','offline']);
  // Sans réseau, la journée gardée a sa propre aide, avec les mots de son métier. À la connexion, elle ne compte plus.
  assert.deepEqual(['unavailable','email'].map(access=>screenOf({access,panel:null,work:null,asked:false,trade:'coiffeur'})),['pocket','login']);
});
test('L’aide parle de la fenêtre ouverte, sinon de la page, avec les mots du métier',()=>{
  const work={page:'clients',closed:null},on=(panel,more={},asked=false)=>screenOf({access:'ready',panel,work:{...work,...more},asked});
  assert.deepEqual([on({type:'person'}),on(null),on(null,{closed:1}),on(null,{},true)],['person','clients','closed','asked']);
  assert.equal(fill('{The} est prêt{e}. Ouvre {the}.','plombier'),'L’intervention est prête. Ouvre l’intervention.');
  assert.equal(fill('{The} est prêt{e}. Ouvre {the}.','coiffeur'),'Le rendez-vous est prêt. Ouvre le rendez-vous.');
});

// Ce que l'artisan écrit, avec ses fautes, et la première réponse attendue.
const asked={
  'on me doi de largent':'money.due','On me doit encore de l’argent':'money.due','qui ma pas payé':'money.due','solde a payer':'money.due',
  'Il m’a payé la moitié':'pay.new','il ma paye la moitier':'pay.new','paiement par carte':'pay.method',
  'Je veux la même chose que la dernière fois':'quote.copy','meme chose que la derniere foi':'quote.copy',
  'Je veux enlever 50 euros':'ask.less','faire une remise':'ask.less','Je trouve plus mes devis':'quote.tabs','ou sont mes devi':'quote.tabs',
  'J’ai appuyé deux fois':'ask.twice','jai apuyer 2 fois':'ask.twice','J’ai changé de téléphone':'ask.phone','jai changer de telephone':'ask.phone',
  'comment je fait un devi':'new.quote','accompte':'quote.deposit','facture acompte':'quote.collect','facture fausse':'ask.credit','ma facture est fausse':'ask.credit','annuler une facture':'bill.credit','faire une facture':'bill.prepare','où sont mes factures':'page.billing','ajouter un client':'new.person','faire un devis':'new.quote','noter une dépense':'new.expense','envoyer mon devis':'quote.send','baisser une facture':'bill.rebate','changer mes prix':'rate.prices','mettre dans mon agenda':'diary.open','faire une sauvegarde':'backup.open','jai fini le travail':'job.finish','erreur dans un reglement':'entry.correct','ne pas oublier':'new.task',
  'devis':'new.quote','dveis':'new.quote','facture':'bill.prepare','client':'new.person','mon cleint':'new.person','rendez vous':'new.visit','cest quoi laccompte':'quote.deposit',
  'relance':'ask.chase','relancer un client':'ask.chase','il ma pas repondu':'ask.chase','relancer mon devis':'focus.chase',
  'le client a dit oui':'quote.agree','le client a refusé':'quote.refused','faire signer':'quote.agree','facture sans devis':'bill.prepare','prix horaire':'line.unit','main doeuvre':'line.unit',
  'rdv':'new.visit','deplacer un rdv':'job.edit','annuler un rdv':'job.state','client absent':'job.state','durée du chantier':'job.minutes','bon dintervention':'job.print',
  'rappel':'new.task','notification':'task.ring','mon téléphone doit sonner':'task.ring','me prévenir avant un rendez-vous':'diary.lead','appeler un client':'contact.call','gps':'contact.route','doublon':'client.same','importer mes contacts':'clients.import',
  'code expirer':'login.again','mot de passe oublié':'login.send','installer':'install.open','iphone':'install.open','pas de reseau':'nav.offline','supprimer mes données':'closing.open','qui voit mes fiches':'nav.private',
  'siret':'issuer.siren','kbis':'issuer.siren','rib':'issuer.instructions','retractation':'quote.withdrawal','mes charges':'new.expense','logo':'logo.pick','écrit trop petit':'ask.small',
  'autoliquidation':'quote.reverse','sous traitant btp':'quote.reverse','facture sous-traitant':'draft.reverse','retractation entreprise':'quote.small','tva réduite sans devis':'draft.housing',
  // Les cas rares, avec les mots de quelqu'un qui n'a pas l'habitude.
  'code reçu par e-mail':'login.code','je ne reçois pas le code':'login.code','message introuvable':'login.code','session expirée':'ask.session','je suis deconnecter':'ask.session','accès refusé':'ask.session','mon téléphone est en panne':'ask.phone',
  'raccourcis':'nav.more','graphique':'chart.value','montant du mois':'home.month','total du mois':'home.month','la liste est vide':'ask.empty','a traiter':'focus.all','qui peut voir mes données':'nav.private',
  'aperçu avant import':'clients.import','notes sur un client':'client.notes','historique du client':'client.line','où se passe le travail':'job.place','lieu du travail':'job.place','mètre carré':'line.unit','au metre carre':'line.unit',
  'facture émise':'bill.line','il m’a payé une partie':'pay.new','payer en partie':'pay.new','rembourser un client':'pay.refund','chèque refusé':'entry.correct','cheque sans provision':'entry.correct','justificatif':'new.expense','je garde les tickets':'new.expense','argent vraiment reçu':'ask.billed','différence entre facturé et reçu':'ask.billed',
  'masquer un module':'settings.modules','cacher un module':'settings.modules','emporter mes fiches':'handover.open','rouvrir mon compte':'closing.reopen','retrouver une fiche supprimée':'restore.open','jai supprimer par erreur':'restore.open',
  'travailler sans réseau':'ask.offline','ca marche sans internet':'ask.offline','mode hors ligne':'ask.offline','zone blanche':'ask.offline','je suis dans une cave':'ask.offline',
  'compte rendu pas envoyé':'pocket.kept','mon compte rendu est il parti':'pocket.kept','ou est passé mon compte rendu':'pocket.kept',
  'ça charge pas':'nav.offline','mauvais fichier':'ask.file','fiche modifiée ailleurs':'ask.changed','quelqu’un d’autre a modifié':'ask.changed',
  // Un moment de doute ouvre sa page.
  'impossible d’enregistrer':'stuck','ca enregistre pas':'stuck','le champ est rouge':'stuck','je me suis trompé de montant':'mistake','mauvais prix':'mistake',
  'je suis perdu':'lost','je comprend rien':'lost','ca marche pas':'stuck','ça bloque':'stuck','le bouton est gris':'stuck','message derreur':'stuck','je me suis tromper':'mistake','jai fait une erreur':'mistake',
  // Ce qui n'existe pas encore se dit, au lieu d'une réponse à côté.
  'photo du chantier':'ask.photos','urssaf':'take.open','facture électronique':'einvoice.open','appel manqué':'new.missed','jai rater un appel':'new.missed','sms automatique':'ask.absent','stock':'page.stock','ajouter un salarié':'team.invite',
  'photos avant après':'ask.photos','signer à distance':'quote.remote','assistant vocal':'ask.absent','commande vocale':'ask.absent','portefeuille de cartes':'ask.absent','travail en équipe':'page.team','cotisations':'take.open'
};
test('La recherche part des mots de l’artisan, avec ses fautes',()=>{
  const find=searcher(library,'plombier'),wrong=Object.entries(asked).filter(([query,id])=>find(query)[0]!==id);
  assert.deepEqual(wrong.map(([query,id])=>query+' : « '+id+' » attendu, trouvé '+find(query).join(', ')),[]);
  assert.equal(mistakes('acompte','accompte',2),1);
  assert.equal(mistakes('devis','xylophone',2)>2,true);
});
test('Le paiement en ligne ne s’explique que là où une caisse est branchée',()=>{
  const find=searcher(library,'plombier'),firm=company('plombier');
  for(const query of ['faire payer par carte','paiement en ligne','payer en trois fois']){
    assert.equal(find(query,firm)[0],'ask.card',query);assert.ok(!find(query,firm).some(id=>id.startsWith('online.')||id==='rush.card'),query);
    assert.ok(find(query,firm,{cashier:true})[0].startsWith('online.'),query);assert.ok(!find(query,firm,{cashier:true}).includes('ask.card'),query);
  }
});
test('Un service extérieur ne s’explique que là où il est branché',()=>{
  const find=searcher(library,'plombier'),firm=company('plombier'),told=(query,opened)=>find(query,firm,opened).filter(id=>topics[id]?.service||topics[id]?.serviced);
  for(const [query,service,first] of [['envoyer un texto','sms','message.post'],['intelligence artificielle','texte','suggest.box'],['recommandé électronique','lettre','lre.box'],['google business','google','google.post']]){
    assert.deepEqual(told(query),[],query);assert.equal(find(query,firm,{services:[service]})[0],first,query);
    assert.ok(told(query,{services:serviceIds.filter(id=>id!==service)}).every(id=>topics[id].service!==service),query);
  }
  assert.deepEqual([moduleState(topics['services.open'],firm),moduleState(topics['services.open'],firm,{services:['sms']})],['gone','on']);
});
test('Les photos ne se promettent que là où elles existent',()=>{
  const find=searcher(library,'plombier'),firm=company('plombier');
  for(const query of ['photo du chantier','mettre une photo','photos avant après','prendre une photo']){
    assert.equal(find(query,firm)[0],'ask.photos',query);assert.equal(find(query,firm,true)[0],'photo.box',query);
    assert.ok(!find(query,firm).some(id=>id.startsWith('photo.')),query);assert.ok(!find(query,firm,true).includes('ask.photos'),query);
  }
  assert.deepEqual([moduleState(topics['photo.box'],firm),moduleState(topics['photo.box'],firm,true),moduleState(topics['ask.photos'],firm,true)],['gone','on','gone']);
});
test('Ce qui est écrit à l’écran se trouve du premier coup, mot pour mot',()=>{
  for(const trade of ['plombier','coiffeur','graphiste']){
    const find=searcher(library,trade),lost=[];
    for(const {title,ask,photos,cashier,service,serviced} of Object.values(topics))for(const line of [title,ask].filter(Boolean)){
      const text=fill(line,trade),[first]=find(text,undefined,{photos,cashier,services:service||serviced?serviceIds:[]}),names=first?[library[first].title,library[first].ask??''].map(t=>fill(t,trade)):[];
      if(!names.includes(text))lost.push(text+' → '+(names[0]??'rien'));
    }
    assert.deepEqual(lost,[],trade);
  }
});
test('La recherche connaît les mots de chaque métier et le vocabulaire du compte',()=>{
  const answers=(trade,query)=>searcher(library,trade)(query,company(trade));
  assert.equal(answers('coiffeur','deplacer un rendez vous')[0],'job.edit');
  assert.equal(answers('graphiste','facturer ma mission')[0],'bill.prepare');
  assert.equal(answers('plombier','où sont mes interventions')[0],'page.calendar');
  // Le matériel suivi n'existe pas pour un graphiste : aucune réponse n'en parle.
  for(const query of ['numéro de série','garantie','entretien'])assert.deepEqual(answers('graphiste',query).filter(id=>topics[id]?.module==='devices'),[],query);
  assert.deepEqual(['garantie','fin de garantie'].map(q=>answers('plombier',q)[0]),['cover.state','device.warranty']);
});
test('Sans réponse sûre, la recherche se tait. En cas de doute, elle pose une question',()=>{
  const find=searcher(library,'plombier');
  for(const query of ['xylophone','bonjour','météo','','?','a'])assert.deepEqual(find(query),[],query);
  // Un mot commun aux deux ne fait pas une réponse.
  for(const query of ['quel temps fera-t-il demain à Colmar','réserver une table au restaurant ce soir','programmer une machine à laver','trouver un nouveau travail'])assert.deepEqual(find(query),[],query);
  for(const id of ['ask.less','ask.twice','ask.credit','ask.file','ask.chase'])assert.ok(topics[id].choices.length>=2&&topics[id].choices.length<=3,id);
  // Jamais plus de quatre réponses.
  for(const query of Object.keys(asked))assert.ok(find(query).length<=4,query);
});
test('Les durées et les limites que dit l’aide sont celles de l’application',()=>{
  const firm=company('plombier'),login=readFileSync('lib/login.ts','utf8'),agenda=readFileSync('app/readAgenda.ts','utf8');
  const says=(id,field,text)=>assert.ok(topics[id][field]?.includes(text),id+', « '+field+' » doit dire « '+text+' »');
  const between=(low,high,accepts)=>assert.deepEqual([low-1,low,high,high+1].map(accepts),[false,true,true,false],low+' à '+high);
  const limit=(source,rule)=>{const found=rule.exec(source);assert.ok(found,String(rule));return Number(found[1].replaceAll('_',''))};
  // La connexion.
  const minutes=limit(login,/codeLife=(\d+)\*minute/),days=limit(login,/sessionLife=(\d+)\*24\*60\*minute/),tries=limit(login,/attempts=(\d+)/);
  for(const [id,field] of [['login.code','fix'],['login.enter','fix'],['login.again','short']])says(id,field,minutes+' minutes');
  for(const [id,field] of [['login.enter','short'],['ask.session','short']])says(id,field,days+' jours');
  says('login.enter','fix',tries+' essais');says('login.again','fix',limit(login,/maxPerAddress=(\d+)/)+' demandes');
  assert.equal(limit(login,/window=(\d+)\*minute/),15);says('login.again','fix','un quart d’heure');
  assert.equal(limit(login,/id:'minute:'\+who,life:minute,max:(\d+)/),1);says('login.send','then','une minute');
  says('login.code','title',limit(login,/padStart\((8),'0'\)/)+' chiffres');
  // Les fichiers et le compte.
  for(const [id,field] of [['backup.pass','short'],['backup.pass','fix'],['backup.make','fix']])says(id,field,String(minPass));
  says('restore.file','fix',fileLimit/1e6+' Mo');says('diary.import','fix',limit(agenda,/source\.length>([\d_]+)/)/1e6+' Mo');
  for(const field of ['short','then','later'])says('closing.open',field,keptDays+' jours');
  assert.equal(backupDays,7);says('focus.backup','short','une semaine');
  // Les nombres acceptés par les cases.
  between(5,1440,minutes=>recordSchema.safeParse({...planned,minutes}).success);says('job.minutes','fix','entre 5 et 1 440');
  between(5,1440,minutes=>companySchema.safeParse({...firm,services:[{id:client.id,label:'Essai',price:null,minutes,place:'onsite'}]}).success);says('rate.minutes','fix','entre 5 et 1 440');
  between(0,100,deposit=>recordSchema.safeParse({...offers(firm)[0],id:client.id,deposit}).success);says('quote.deposit','fix','entre 0 et 100');
  between(0,60,delay=>sellerSchema.shape.delay.safeParse(delay).success);says('issuer.delay','fix','entre 0 et 60');
  // Les devis : validité, relance, rétractation.
  const fresh=newQuote(firm,day,'',null),apart=(from,to)=>Math.round((Date.parse(to)-Date.parse(from))/86400000);
  says('quote.until','short',apart(day,fresh.until)+' jours');
  const age=n=>chaseReason({...fresh,date:shift(day,-n),until:shift(day,30)},day);
  assert.deepEqual([!!age(6),!!age(7)],[false,true]);says('focus.chase','short','une semaine');
  const signed={...fresh,accepted:day,withdrawal:'services'};
  says('quote.withdrawal','short',apart(day,lastWithdrawal(signed))+' jours');says('agree.early','short',apart(day,lastWithdrawal(signed))+' jours');
  says('quote.withdrawal','then',apart(day,firstPayment(signed))-1+' premiers jours');
  // Les exemples en euros : ce que l'application calculerait.
  const sum=cents=>euros(cents).replace(/\s/g,' '),example=(id,field,...all)=>all.forEach(cents=>says(id,field,sum(cents))),worth=(qty,unit)=>amounts({label:'',qty,unit,rate:0}).gross;
  const thousand={...fresh,lines:[{label:'Essai',qty:4,unit:25000,rate:0}],deposit:30},asked=depositOf(thousand);
  example('quote.deposit','short',quoteTotal(thousand),asked);example('quote.deposit','example',asked,quoteTotal(thousand)-asked);
  example('line.qty','example',25000,worth(4,25000));example('line.unit','example',5000,worth(3,5000));
  const work={...planned,state:'fini',date:day,price:50000,parts:0,travel:0},{owed}=balance({payments:[{target:work.id,action:'take',amount:25000,seq:1}]},work,[]);
  for(const id of ['pay.new','pay.amount'])example(id,'example',50000,25000,owed);
  const issuer={tax:'franchise',prefix:'F-',delay:30},bill=makeInvoice(issuer,newDraft(work,client,issuer,day),day,day,1),less=makeRebate(bill,[],[{rate:0,amount:5000}],{day,seq:2,after:0,reason:'Essai'});
  for(const id of ['ask.credit','bill.rebate'])example(id,'example',billTotal(bill),5000,billTotal(lowered(bill,[less])));
  example('rebate.amount','example',billTotal(bill),billTotal(lowered(bill,[less])));
  // Le numéro de TVA du client, demandé au-delà de 150 € hors taxe.
  const taxed=net=>buyerProblem({tax:'tva'},{address:'Colmar',business:true,buyerSiren:'123456782',buyerVat:'',lines:[{label:'Essai',qty:1,unit:net*1.2,rate:2000}]});
  assert.deepEqual([taxed(15000),!!taxed(15010)],['',true]);says('buyer.vat','how','plus de 150 €');
  assert.deepEqual([30,31].map(n=>needsService({maintenance:shift(day,n)},day)),[true,false]);says('device.care','short','30 jours avant');says('device.save','then','30 jours avant');
  assert.deepEqual([30,31].map(n=>endingWarranty({warranty:shift(day,n)},day)),[true,false]);says('device.warranty','short','30 jours');
  const free=slots('2027-03-02',60,0,[],{apple:[],google:[]},0);
  assert.deepEqual([free[0],free.at(-1)],['08:00','17:00']);says('slots.duration','short','entre 8 h et 18 h');
  // Les factures.
  assert.equal(reference({prefix:'F-'},1),'F-000001');says('issuer.prefix','example','F-000001');
  assert.ok(rates.includes(2000));says('line.tax','short','20 %');
  const job={...planned,state:'fini',date:day,price:100,rev:1},late=n=>issueProblem({tax:'franchise'},{visitId:job.id,clientId:job.clientId,due:shift(day,n),lines:[],buyerName:'',buyerAddress:''},job,day);
  assert.match(late(61),/entre aujourd’hui et 60 jours/);assert.doesNotMatch(late(60),/60 jours/);says('draft.due','fix','60 jours');
});
