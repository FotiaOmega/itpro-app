import {createHash} from 'node:crypto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCompany,newService} from '../app/company.ts';
import {arrange,newPerson,newVisit,recordSchema,shift,today} from '../app/model.ts';
import {newDraft} from '../app/invoicing.ts';
import {depositOpen} from '../app/deposits.ts';
import {detail} from '../app/payments.ts';
import {offers} from '../app/plans.ts';
import {extraLines} from '../app/extras.ts';
import {withdrawalNotice} from '../app/withdrawal.ts';
import {accept,agreementText,extrasOf,jobFrom,jobOf,moreWork,newQuote,quotedFor,signedText} from '../app/quotes.ts';
import {restorePlan} from '../app/backup.ts';
import {digest} from '../app/seal.ts';
import {newRow} from '../app/kinds.ts';
import {bucket,openSite,post} from './support/site.mjs';
import {seller as issuer} from './support/shop.mjs';

// Les travaux en plus : un devis pour un travail déjà prévu. Accepté, son prix s'ajoute à celui du travail, une seule fois, et il se retrouve sur la facture.
const day=today(),ink='M10,10L60,40L120,20L180,60L220,30',firm={...newCompany(),name:'Martin Plomberie',contact:'Paul Martin',phone:'0600000000',email:'contact@martin.fr',trade:'plombier',modules:[...newCompany().modules,'team'],services:[{...newService(),label:'Fuite',price:9000}]};
async function shop(){
  const site=openSite('patron@exemple.fr voisin@exemple.fr'),boss=await site.enter('patron@exemple.fr');await boss.company(firm);const {space}=await boss.read();
  assert.equal((await boss.send({billing:{action:'seller',value:issuer}},space)).status,200);const seller=(await boss.read()).book.issuer;
  const write=async(row,remove=false,who=boss,at=space)=>{const r=await who.write(row,at,remove);return {status:r.status,...await r.json()}},save=async(row,remove)=>{const r=await write(row,remove);assert.equal(r.status,200,r.message);return r.row};
  const alice=await save({...newPerson(),name:'Alice Muller',street:'2 rue du Port',city:'68300 Saint-Louis',phone:'0611111111',email:'alice@client.fr'});
  const yes=(q,more={})=>accept(q,{accepted:day,signer:'Alice Muller',signature:ink,...more},seller,alice),line=(label,unit)=>({label,qty:1,unit,rate:0});
  const main=await save({...newQuote(firm,day,alice.id,seller),label:'Salle de bain',lines:[line('Pose',100000)]}),signed=await save(yes(main)),job=await save({...jobFrom(signed,day),label:'Salle de bain'});
  const extra=async(more={})=>save({...moreWork(firm,day,job,seller,signed),label:'Tuyau percé',lines:[line('Tuyau percé',20000)],...more}),raw=id=>JSON.parse(site.sqlite.prepare('SELECT payload FROM records WHERE id=?').get(id).payload);
  const ask=async(body,{call=boss.call,at=''}={})=>{const r=await call('/api/addon',post(body,at?{'X-App-Space':at}:{}));return {status:r.status,...await r.json()}};
  return {site,boss,space,seller,write,save,alice,yes,line,main:signed,job,extra,raw,ask,open:q=>save({...q,shared:day}),link:async q=>{const r=await ask({action:'make',quote:q.id},{at:space});assert.equal(r.status,200,r.message);return r.token}};
}

test('Un ajout part du travail : même client, même lieu, sans acompte, valable une semaine',()=>{
  const seller={...issuer,rev:1},client={...newPerson(),rev:1,name:'Alice'},main={...newQuote(firm,day,client.id,seller),rev:1,seq:4,address:'Chantier\n68100 Mulhouse',withdrawal:'services',deposit:30},job={...jobFrom(main,day),rev:1},q=moreWork(firm,day,job,seller,main);
  assert.deepEqual([q.job,q.clientId,q.address,q.withdrawal,q.deposit,q.until,q.seq,q.rev],[job.id,client.id,'Chantier\n68100 Mulhouse','services',0,shift(day,7),0,0]);
  const saved={...q,rev:1,seq:5,label:'Tuyau',lines:[{label:'Tuyau',qty:1,unit:5000,rate:0}]};assert.ok(recordSchema.safeParse(saved).success);assert.ok(!recordSchema.safeParse({...saved,deposit:30}).success,'pas d’acompte sur un ajout');
  const agreed=accept(saved,{accepted:day,signer:'Alice',signature:ink},seller,client),rows=arrange([client,main,job,agreed]);
  assert.equal(jobOf(rows,agreed).id,job.id);assert.equal(depositOpen(rows,agreed),false);assert.deepEqual(extrasOf(rows,job.id).map(x=>x.id),[q.id]);assert.deepEqual(extrasOf(arrange([client,job,{...agreed,refused:day}]),job.id),[]);
});
test('L’accord ajoute le prix au travail, une seule fois. L’abandon l’enlève, le rouvrir le remet',async()=>{
  const me=await shop(),q=await me.extra();assert.equal(me.raw(me.job.id).price,100000,'rien avant l’accord');
  const done=await me.write(me.yes(q));assert.equal(done.status,200,done.message);assert.deepEqual(done.also.map(v=>[v.id,v.price,v.rev]),[[me.job.id,120000,2]]);assert.deepEqual([me.raw(me.job.id).price,me.raw(me.job.id).rev],[120000,2]);
  assert.ok(!/"price":\d+\.0/.test(JSON.stringify(me.raw(me.job.id))));assert.ok(!/\d\.0[,}]/.test(me.site.sqlite.prepare('SELECT payload FROM records WHERE id=?').get(me.job.id).payload));
  // Le même accord envoyé deux fois, ou une ancienne révision : rien ne s'ajoute.
  assert.equal((await me.write(me.yes(q))).status,409);assert.equal(me.raw(me.job.id).price,120000);
  const gone=await me.write({...done.row,refused:day});assert.equal(gone.status,200,gone.message);assert.equal(me.raw(me.job.id).price,100000);
  const same=await me.write({...gone.row,refused:shift(day,0)});assert.equal(same.status,200);assert.equal(me.raw(me.job.id).price,100000,'un abandon répété ne l’enlève pas deux fois');
  const back=await me.write({...same.row,refused:''});assert.equal(back.status,200);assert.equal(me.raw(me.job.id).price,120000);
});
test('Un ajout refusé, ou en attente, ne change pas le prix',async()=>{
  const me=await shop(),q=await me.extra();const no=await me.save({...q,refused:day});assert.equal(me.raw(me.job.id).price,100000);
  const again=await me.save({...no,refused:''});await me.save({...again,lines:[me.line('Tuyau',30000)]});assert.equal(me.raw(me.job.id).price,100000);
});
test('Un travail signé, facturé, réglé, annulé ou d’un autre client ne reçoit plus d’ajout',async()=>{
  for(const [name,close] of Object.entries({
    signe:async(me,v)=>me.save({...v,state:'fini',work:'Fait.',signature:ink,signer:'Alice'}),
    annule:async(me,v)=>me.save({...v,state:'annule'}),
    regle:async(me,v)=>{const done=await me.save({...v,state:'fini',work:'Fait.'});const r=await me.boss.send({payment:{action:'take',seq:1,target:done.id,rev:done.rev,day,method:'Espèces',amount:1000}},me.space);assert.equal(r.status,200,await r.text())}
  })){
    const me=await shop(),q=await me.extra();await close(me,me.raw(me.job.id));const r=await me.write(me.yes(q));assert.equal(r.status,409,name);assert.equal(me.raw(q.id).accepted,'',name);assert.equal(me.raw(me.job.id).price,100000,name);
  }
  const me=await shop(),bruno=await me.save({...newPerson(),name:'Bruno'});
  assert.equal((await me.write({...moreWork(firm,day,me.job,me.seller,me.main),clientId:bruno.id,label:'X',lines:[me.line('X',100)]})).status,409,'le client d’un autre');
  assert.equal((await me.write({...moreWork(firm,day,{...me.job,id:crypto.randomUUID()},me.seller,me.main),label:'X',lines:[me.line('X',100)]})).status,409,'un travail inconnu');
});
test('Un ajout accepté ne devient pas un second travail, et son travail ne s’efface plus',async()=>{
  const me=await shop(),q=await me.save(me.yes(await me.extra()));
  assert.equal((await me.write({...jobFrom(q,day)})).status,409);assert.equal((await me.write(me.raw(me.job.id),true)).status,409);
  // Un ajout en attente n'empêche rien.
  const other=await shop();await other.extra();assert.equal((await other.write(other.raw(other.job.id),true)).status,200);
});
test('La facture et le journal reprennent les lignes du devis, puis celles de chaque ajout',async()=>{
  const me=await shop(),q=await me.save(me.yes(await me.extra())),v=await me.save({...me.raw(me.job.id),state:'fini',work:'Fait.'}),rows=arrange([me.alice,me.main,q,v]);
  assert.deepEqual(quotedFor(rows,v).lines.map(l=>[l.label,l.unit]),[['Pose',100000],['Tuyau percé',20000]]);
  const draft=newDraft(v,me.alice,me.seller,day,me.main,undefined,extrasOf(rows,v.id));assert.deepEqual(draft.lines.map(l=>l.label),['Pose','Tuyau percé']);assert.match(draft.note,/Travaux ajoutés.*D-/);
  assert.deepEqual(detail(v,me.seller,{quote:quotedFor(rows,v),paid:[]}).map(l=>l.unit),[100000,20000]);
  const paid=await me.boss.send({payment:{action:'take',seq:1,target:v.id,rev:v.rev,day,method:'Espèces',amount:120000}},me.space),{entry}=await paid.json();assert.deepEqual(entry.lines.map(l=>l.label),['Pose','Tuyau percé'],'le serveur lit aussi les ajouts');
  // Un travail sans devis : son prix d'origine, puis l'ajout.
  const alone={...newVisit(day,me.alice.id),rev:1,label:'Dépannage',state:'fini',price:29000},more={...q,job:alone.id};
  assert.deepEqual(newDraft(alone,me.alice,me.seller,day,undefined,undefined,[more]).lines.map(l=>[l.label,l.unit]),[['Dépannage',9000],['Tuyau percé',20000]]);
});
test('Une facture n’a que trente lignes : au-delà, chaque ajout tient sur une ligne par taux',()=>{
  const line=(i,rate=0)=>({label:'L'+i,qty:1,unit:100,rate}),main=Array.from({length:28},(_,i)=>line(i)),extra=(seq,rates)=>({seq,label:'Ajout',lines:rates.map((r,i)=>line('x'+i,r))});
  assert.equal(extraLines(main,[extra(7,[0,0])]).length,30);const packed=extraLines(main,[extra(7,[0,0,0])]);assert.deepEqual([packed.length,packed.at(-1)],[29,{label:'Travaux en plus, devis D-000007',qty:1,unit:300,rate:0}]);
  // Trop d'ajouts encore : ils se réunissent par taux, et le total reste juste.
  const many=extraLines(main,Array.from({length:6},(_,i)=>extra(i+1,[2000,1000]))),sum=list=>list.reduce((n,l)=>n+l.unit*l.qty,0);assert.ok(many.length<=30);assert.equal(sum(many),28*100+1200);
});
test('Une sauvegarde remet les ajouts après leur travail, sans changer son prix',async()=>{
  const me=await shop(),q=await me.save(me.yes(await me.extra())),{rows}=await me.boss.read(),other=await me.site.enter('voisin@exemple.fr');await other.company(firm);const {space}=await other.read();
  const plan=restorePlan({space:me.space,rows:arrange(rows)},{space,rows:arrange([])});assert.ok(plan.pending.findIndex(r=>r.id===q.id)>plan.pending.findIndex(r=>r.id===me.job.id));
  for(const row of plan.pending){const r=await me.write(row,false,other,space);assert.equal(r.status,200,row.kind+' '+r.message)}
  const back=(await other.read()).rows;assert.equal(back.find(r=>r.id===me.job.id).price,120000);assert.ok(back.find(r=>r.id===q.id).proof.restored);
});

test('Le lien montre l’ajout seul, et un clic du client l’accepte avec une preuve',async()=>{
  const me=await shop(),q=await me.open(await me.extra({withdrawal:'services'})),token=await me.link(q),guest=me.site.browser();assert.ok(!JSON.stringify(me.site.sqlite.prepare('SELECT * FROM passes').all()).includes(token));
  const seen=await me.ask({action:'open',token},{call:guest});assert.equal(seen.status,200,seen.message);assert.deepEqual([seen.firm.name,seen.quote.label,seen.quote.total,seen.job.label,seen.state],['Martin Plomberie',q.label,20000,'Salle de bain','waiting']);
  assert.ok(!/0611111111|rue du Port|alice@/.test(JSON.stringify(seen)),'le lien peut s’égarer : ni adresse, ni téléphone');
  assert.equal((await me.ask({action:'accept',token,rev:q.rev,signer:'',early:false},{call:guest})).status,422);assert.equal((await me.ask({action:'accept',token,rev:q.rev+3,signer:'Alice',early:false},{call:guest})).status,409,'le devis a changé');
  const done=await me.ask({action:'accept',token,rev:q.rev,signer:'Alice Muller',early:true},{call:guest});assert.equal(done.status,200,done.message);assert.equal(done.state,'agreed');
  const kept=me.raw(q.id);assert.deepEqual([kept.accepted,kept.signer,kept.signature,kept.early,kept.proof.link,kept.buyer],[day,'Alice Muller','',true,true,'Alice Muller']);assert.equal(kept.proof.hash,await digest(signedText(kept)));assert.equal(me.raw(me.job.id).price,120000);
  assert.match(agreementText(kept).join(' '),/Accepté en ligne, avec le lien envoyé par l’entreprise/);assert.doesNotMatch(agreementText(kept).join(' '),/par écrit, gardé/);
  // Le client reçoit sa copie, l'artisan est prévenu, et la demande attend sur son accueil.
  assert.deepEqual(me.site.letters.map(l=>l.to).sort(),['alice@client.fr','patron@exemple.fr']);assert.deepEqual((await me.boss.read()).rows.filter(r=>r.kind==='ask').map(a=>[a.about,a.quoteId]),[['accord',q.id]]);
  const copy=me.site.letters.find(l=>l.to==='alice@client.fr'),told=me.site.letters.find(l=>l.to==='patron@exemple.fr');assert.match(copy.text,/travaux en plus/);assert.match(copy.text,/rouvrez le lien reçu/);assert.match(told.text,/Le prix du travail a augmenté d’autant/);assert.doesNotMatch(told.text,/planifier/);
  const again=await me.ask({action:'accept',token,rev:q.rev,signer:'Alice Muller',early:true},{call:guest});assert.equal(again.status,409);assert.match(again.message,/déjà acceptés/);assert.equal(me.raw(me.job.id).price,120000);
  assert.equal((await me.ask({action:'open',token},{call:guest})).state,'agreed','il relit ce qu’il a accepté');
});
test('Le client peut dire non, et un lien d’ailleurs, périmé ou fermé ne montre rien',async()=>{
  const me=await shop(),q=await me.open(await me.extra()),token=await me.link(q),guest=me.site.browser(),open=async(t=token)=>(await me.ask({action:'open',token:t},{call:guest})).status;
  assert.equal(await open('x'.repeat(32)),404);me.site.offers={...offers,open:true};me.site.sqlite.exec('DELETE FROM subscriptions');assert.equal(await open(),404);me.site.offers=undefined;
  const no=await me.ask({action:'refuse',token,rev:q.rev,why:'Trop cher'},{call:guest});assert.equal(no.status,200,no.message);assert.equal(me.raw(q.id).refused,day);assert.equal(me.raw(me.job.id).price,100000);assert.equal((await me.boss.read()).rows.find(r=>r.kind==='ask').text,'Trop cher');
  me.site.now=()=>Date.now()+31*864e5;assert.equal(await open(),404);me.site.now=undefined;
  // Un devis ordinaire se signe dans l'espace client, avec un code : pas de lien direct pour lui.
  const plain=await me.save({...newQuote(firm,day,me.alice.id,me.seller),label:'Autre',lines:[me.line('X',100)],shared:day});assert.equal((await me.ask({action:'make',quote:plain.id},{at:me.space})).status,422);
  const other=await me.site.enter('voisin@exemple.fr');await other.company(firm);assert.equal((await me.ask({action:'make',quote:q.id},{call:other.call,at:(await other.read()).space})).status,404);
});
test('Le lien n’accepte plus rien quand le travail est signé entre-temps',async()=>{
  const me=await shop(),q=await me.open(await me.extra()),token=await me.link(q);await me.save({...me.raw(me.job.id),state:'fini',work:'Fait.',signature:ink,signer:'Alice'});
  const r=await me.ask({action:'accept',token,rev:q.rev,signer:'Alice',early:false},{call:me.site.browser()});assert.equal(r.status,409);assert.match(r.message,/Martin Plomberie/);assert.equal(me.raw(q.id).accepted,'');
});
test('Un ajout périmé, ou une TVA qui a changé depuis, ne s’accepte pas en ligne',async()=>{
  const me=await shop(),q=await me.open(await me.extra()),token=await me.link(q),guest=me.site.browser(),yes=()=>me.ask({action:'accept',token,rev:q.rev,signer:'Alice',early:false},{call:guest});
  me.site.now=()=>Date.now()+8*864e5;const late=await yes();assert.equal(late.status,422);assert.match(late.message,/n’est plus valable/);me.site.now=undefined;
  // L'entreprise est passée à la TVA après avoir écrit ce devis sans taxe : elle doit le refaire.
  assert.equal((await me.boss.send({billing:{action:'seller',value:{...issuer,rev:1,tax:'tva',vatId:'FR32123456782'}}},me.space)).status,200);const odd=await yes();assert.equal(odd.status,422);assert.match(odd.message,/ne peut pas encore/);
  assert.deepEqual([me.raw(q.id).accepted,me.raw(me.job.id).price],['',100000]);
});
test('Le lien ne dit ni où se trouve le chantier, ni d’où l’accord est parti, et commencer tout de suite ne se note qu’avec un droit de renoncer',async()=>{
  const me=await shop(),q=await me.open(await me.extra({address:'14 impasse SECRET\n68100 Mulhouse'})),token=await me.link(q),guest=me.site.browser(),from={'CF-Connecting-IP':'203.0.113.7','User-Agent':'Téléphone SECRET'};
  assert.doesNotMatch(JSON.stringify(await me.ask({action:'open',token},{call:guest})),/SECRET/);
  const done=await (await guest('/api/addon',post({action:'accept',token,rev:q.rev,signer:'Alice',early:true},from))).json();assert.equal(done.state,'agreed');assert.doesNotMatch(JSON.stringify(done),/SECRET|203\.0\.113/);
  const kept=me.raw(q.id);assert.deepEqual([kept.proof.ip,kept.proof.device,kept.early],['203.0.113.7','Téléphone SECRET',false]);
});
test('Un technicien ne fait pas partir le lien d’un devis',async()=>{
  const me=await shop(),q=await me.open(await me.extra());await me.boss.call('/api/team',post({action:'invite',email:'voisin@exemple.fr',name:'Léa',role:'terrain',rights:''},{'X-App-Space':me.space}));
  const lea=await me.site.enter('voisin@exemple.fr'),{invites}=await lea.read();await lea.call('/api/team',post({action:'join',id:invites[0].id}));
  const r=await me.ask({action:'make',quote:q.id},{call:lea.call,at:(await lea.read()).space});assert.equal(r.status,422);assert.equal(me.site.count('passes'),0);
});
test('Un ajout accepté ne reçoit plus aucune case, même en l’abandonnant',async()=>{
  const me=await shop(),done=await me.save(me.yes(await me.extra()));
  assert.equal((await me.write({...done,refused:day,chased:day})).status,409,'une case de plus');assert.equal((await me.write({...done,refused:day,label:'Autre'})).status,409,'une case changée');
  assert.equal((await me.write({...done,refused:day})).status,200);
});
test('Le devis dit où renoncer en ligne, et il ne part pas sans cette phrase',async()=>{
  const me=await shop(),q=await me.extra({withdrawal:'services'}),said=q=>withdrawalNotice(q,me.seller).join(' ');
  assert.equal((await me.ask({action:'make',quote:q.id},{at:me.space})).status,422,'pas encore ouvert à l’accord en ligne');assert.doesNotMatch(said(q),/en ligne/);
  const open=await me.open(q);await me.link(open);assert.match(said(open),/en ligne avec le lien que nous vous avons envoyé, au bouton «\u00a0Renoncer au contrat ici\u00a0»/);assert.match(said({...open,job:undefined}),/sur votre espace client/);
});
test('Le client renonce en ligne avec le même lien, une seule fois, et le prix ne bouge pas tout seul',async()=>{
  const me=await shop(),q=await me.open(await me.extra({withdrawal:'services'})),token=await me.link(q),guest=me.site.browser(),say=body=>me.ask({token,...body},{call:guest}),mail='alice@ailleurs.fr';
  assert.equal((await say({action:'withdraw',name:'Alice Muller',mail})).status,422,'rien n’est encore accepté');
  const done=await say({action:'accept',rev:q.rev,signer:'Alice Muller',early:false});assert.equal(done.quit,'open');me.site.letters.length=0;
  assert.equal((await say({action:'withdraw',name:'Alice Muller',mail:'pas une adresse'})).status,422);
  const out=await say({action:'withdraw',name:'Alice Muller',mail});assert.equal(out.status,200,out.message);assert.equal(out.quit,'sent');
  assert.deepEqual(me.site.letters.map(l=>l.to).sort(),[mail,'patron@exemple.fr']);assert.match(me.site.letters.find(l=>l.to===mail).subject,/Accusé de réception/);
  assert.equal((await say({action:'withdraw',name:'Alice Muller',mail})).status,200);assert.equal(me.site.letters.length,2);
  const asks=(await me.boss.read()).rows.filter(r=>r.kind==='ask'&&r.about==='retractation');assert.deepEqual(asks.map(a=>[a.quoteId,a.clientId]),[[q.id,me.alice.id]]);
  assert.equal(me.raw(me.job.id).price,120000,'l’artisan décide de la suite');assert.equal(me.raw(q.id).refused,'');
});
test('Le lien reste ouvert un an après l’accord, et le droit de renoncer s’arrête après quatorze jours',async()=>{
  const me=await shop(),q=await me.open(await me.extra({withdrawal:'services'})),token=await me.link(q),guest=me.site.browser(),at=n=>{me.site.now=()=>Date.now()+n*864e5},say=body=>me.ask({token,...body},{call:guest});
  await say({action:'accept',rev:q.rev,signer:'Alice Muller',early:false});
  at(14);assert.equal((await say({action:'open'})).quit,'open');at(20);assert.equal((await say({action:'open'})).quit,'');assert.equal((await say({action:'withdraw',name:'Alice',mail:'alice@client.fr'})).status,422);
  at(300);assert.equal((await say({action:'open'})).state,'agreed');at(367);assert.equal((await say({action:'open'})).status,404);
});
test('L’attestation de l’entreprise part aussi avec un ajout, et aucun autre document',async()=>{
  const me=await shop(),q=await me.open(await me.extra()),token=await me.link(q),guest=me.site.browser(),hash=bytes=>createHash('sha256').update(bytes).digest('hex'),ask=body=>guest('/api/addon',post({token,...body}));
  const put=async(more,text)=>{const row=await me.save(newRow('doc',{label:text,...more})),bytes=new TextEncoder().encode('%PDF-1.4 '+text),r=await me.boss.call('/api/files?'+new URLSearchParams({id:row.id,hash:hash(bytes)}),{method:'POST',body:new Blob([bytes]),headers:{'Content-Type':'application/pdf','Content-Length':String(bytes.length),'X-App-Request':'manager','X-App-Space':me.space}});assert.equal(r.status,200);return row.id};
  me.site.sqlite.prepare("UPDATE companies SET payload=json_set(payload,'$.modules',json(?))").run(JSON.stringify([...firm.modules,'papers']));Object.assign(me.site,bucket());
  const mine=await put({cat:'decennale',joined:true},'Décennale'),his=await put({clientId:me.alice.id,shown:true},'Plan'),kept=await put({cat:'rib'},'RIB');
  assert.deepEqual((await (await ask({action:'open'})).json()).papers.map(p=>[p.id,p.label,p.type]),[[mine,'Décennale','pdf']]);
  const file=await ask({action:'paper',id:mine});assert.equal(file.status,200);assert.match(await file.text(),/^%PDF-1.4 Décennale/);
  for(const id of [his,kept,crypto.randomUUID()])assert.equal((await ask({action:'paper',id})).status,404);
  // Le module éteint, l'artisan ne voit plus ses papiers : ils ne partent plus non plus.
  const modules=list=>me.site.sqlite.prepare("UPDATE companies SET payload=json_set(payload,'$.modules',json(?))").run(JSON.stringify(list)),papers=async()=>(await (await ask({action:'open'})).json()).papers.length;
  modules(firm.modules);assert.equal(await papers(),0);assert.equal((await ask({action:'paper',id:mine})).status,404);modules([...firm.modules,'papers']);assert.equal(await papers(),1);
  me.site.store=null;assert.equal(await papers(),0);assert.equal((await ask({action:'paper',id:mine})).status,404);
});
