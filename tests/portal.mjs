import {createHash} from 'node:crypto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCompany,newService} from '../app/company.ts';
import {newRow} from '../app/kinds.ts';
import {arrange,newDevice,newExpense,newPerson,newTask,newVisit,quoteNumber,shift,today} from '../app/model.ts';
import {newDraft} from '../app/invoicing.ts';
import {makePass,newToken} from '../lib/pass.ts';
import {accept,newQuote,signedText} from '../app/quotes.ts';
import {digest} from '../app/seal.ts';
import {offers} from '../app/plans.ts';
import {asksNow,guestView,openAsks,withdrawable} from '../app/portal.ts';
import {withdrawalNotice} from '../app/withdrawal.ts';
import {recordSchema} from '../app/model.ts';
import {bucket,openSite,post} from './support/site.mjs';
import {jpeg} from './support/image.mjs';
import {seller as issuer} from './support/shop.mjs';

// L'espace client : ce qu'un client voit de l'entreprise, sans compte, avec un lien et un code reçu par e-mail.
const day=today(),ink='M10,10L60,40L120,20L180,60L220,30';
const firm={...newCompany(),name:'Martin Plomberie',contact:'Paul Martin',phone:'0600000000',email:'contact@martin.fr',address:'1 rue de l’Essai',trade:'plombier',modules:[...newCompany().modules,'portal'],services:[{...newService(),label:'Fuite',price:9000}]};
async function shop({email='alice@client.fr'}={}){
  const site=openSite('patron@exemple.fr'),boss=await site.enter('patron@exemple.fr');
  await boss.company(firm);const {space}=await boss.read();
  assert.equal((await boss.send({billing:{action:'seller',value:issuer}},space)).status,200);
  const save=async(row,remove=false)=>{const r=await boss.write(row,space,remove),data=await r.json();assert.equal(r.status,200,data.message);return data.row};
  const alice=await save({...newPerson(),name:'Alice Muller',email,phone:'0611111111',street:'2 rue du Port',city:'68300 Saint-Louis',notes:'SECRET-NOTE'});
  const portal=async body=>{const r=await boss.call('/api/portal',post(body,{'X-App-Space':space}));return {status:r.status,...await r.json()}};
  const quote=async(more={})=>save({...newQuote(firm,day,alice.id,issuer),label:'Chauffe-eau',lines:[{label:'Chauffe-eau 200 L',qty:1,unit:120000,rate:0}],withdrawal:'services',deposit:30,shared:day,...more});
  // Un client ouvre son lien dans son navigateur.
  const guest=(token,headers={})=>{const call=site.browser(),ask=async body=>{const r=await call('/api/client',post(token&&!('token' in body)?{...body,token}:body,headers));return {status:r.status,...await r.json()}};return Object.assign(ask,{call})};
  const link=async(more={})=>{const made=await portal({action:'link',client:alice.id,...more});assert.equal(made.status,200,made.message);return made};
  const codeOf=letter=>letter.text.match(/\b(\d{4}) (\d{4})\b/).slice(1).join('');
  // Le parcours entier : le lien, le code reçu par e-mail, puis l'espace ouvert.
  const enter=async(token,headers)=>{const me=guest(token,headers);assert.equal((await me({action:'code'})).status,202);const seen=await me({action:'enter',code:codeOf(site.letters.at(-1))});assert.equal(seen.status,200,seen.message);return Object.assign(me,{view:seen.view})};
  return {site,boss:{...boss,space,save},alice,portal,quote,guest,link,enter,codeOf,row:id=>JSON.parse(site.sqlite.prepare('SELECT payload FROM records WHERE id=?').get(id).payload),asks:()=>site.sqlite.prepare("SELECT payload FROM records WHERE kind='ask' ORDER BY rowid").all().map(r=>JSON.parse(r.payload))};
}

test('Un lien ne dit rien du client avant le code, et le code part à son adresse',async()=>{
  const {site,guest,link,quote,codeOf}=await shop();await quote();
  const {token}=await link();assert.match(token,/^[A-Za-z0-9_-]{32}$/);
  // La base ne garde que l'empreinte du lien : qui la lirait ne pourrait pas l'ouvrir.
  assert.ok(!JSON.stringify(site.sqlite.prepare('SELECT * FROM passes').all()).includes(token));
  const me=guest(token),seen=await me({action:'open'});
  assert.equal(seen.status,200);assert.equal(seen.view,undefined);assert.deepEqual([seen.door.name,seen.door.mail,seen.door.spoken],['Martin Plomberie','a…@client.fr',false]);
  assert.ok(!/Alice|Muller|Chauffe|alice@/.test(JSON.stringify(seen)),'ni nom, ni devis, ni adresse entière');
  assert.equal(site.letters.length,0,'ouvrir le lien n’envoie rien');
  assert.equal((await me({action:'code'})).status,202);
  const [letter]=site.letters;assert.deepEqual([letter.to,letter.from,letter.reply],['alice@client.fr','Martin Plomberie','contact@martin.fr']);assert.match(letter.subject,/Martin Plomberie/);
  const code=codeOf(letter);assert.ok(!JSON.stringify(site.sqlite.prepare('SELECT * FROM guests').all()).includes(code));
  const opened=await me({action:'enter',code});assert.equal(opened.status,200);assert.deepEqual([opened.view.person.name,opened.view.quotes.length],['Alice Muller',1]);
  // Le navigateur reconnu n'a plus besoin du lien.
  assert.equal((await me({action:'open',token:undefined})).view.person.name,'Alice Muller');
  assert.equal((await guest(token)({action:'open'})).view,undefined,'un autre navigateur recommence');
});
test('Un code faux, usé, périmé ou venu d’un autre navigateur n’ouvre rien',async()=>{
  const {site,guest,link,codeOf}=await shop(),{token}=await link(),me=guest(token);
  await me({action:'code'});const code=codeOf(site.letters[0]),wrong=code==='12345678'?'87654321':'12345678';
  assert.equal((await guest(token)({action:'enter',code})).status,401,'le code ne vaut que là où il a été demandé');
  for(let i=0;i<5;i++)assert.equal((await me({action:'enter',code:wrong})).status,401);
  assert.equal((await me({action:'enter',code})).status,401,'cinq essais, puis le code est mort');
  assert.equal((await me({action:'code'})).status,429,'un code par minute');
  let now=Date.now()+61_000;site.now=()=>now;assert.equal((await me({action:'code'})).status,202);
  now+=11*60_000;assert.equal((await me({action:'enter',code:codeOf(site.letters[1])})).status,401,'dix minutes');
  assert.equal((await me({action:'enter',code:'12'})).status,422);
  assert.equal((await me({action:'enter',code,extra:1})).status,422);
  assert.equal((await guest('x'.repeat(32))({action:'open'})).status,404);assert.equal((await guest('')({action:'open'})).status,404);
});
test('Un code ne sert qu’une fois, pour un seul client, et n’ouvre rien avant d’être tapé',async()=>{
  const {site,boss,guest,link,portal,codeOf}=await shop(),{token}=await link(),bob=await boss.save({...newPerson(),name:'Bob Autre',email:'bob@client.fr'}),his=(await portal({action:'link',client:bob.id})).token;
  const sent=await site.browser()('/api/client',post({action:'code',token})),secret=sent.headers.getSetCookie()[0].match(/^__Host-client-code=([^;]+)/)[1],code=codeOf(site.letters[0]);
  // Le navigateur garde le secret du code avant de l'avoir tapé : il ne vaut pas encore un espace ouvert.
  assert.equal((await guest(token,{Cookie:'__Host-client='+secret})({action:'open'})).view,undefined);
  const held=wanted=>guest(wanted,{Cookie:'__Host-client-code='+secret})({action:'enter',code});
  assert.equal((await held(his)).status,401,'le code d’Alice n’ouvre pas l’espace de Bob');
  assert.equal((await held(token)).status,200);assert.equal((await held(token)).status,401,'un code tapé est mort');
});
test('Un lien vaut six mois, un navigateur trente jours, et cinq liens au plus restent ouverts',async()=>{
  const {site,guest,link,enter,portal,alice}=await shop(),first=(await link()).token,me=await enter(first),start=Date.now(),days=n=>()=>start+n*86_400_000;
  site.now=days(29);assert.equal((await me({action:'open',token:undefined})).status,200);
  site.now=days(31);assert.equal((await me({action:'open',token:undefined})).status,404,'le navigateur n’est plus reconnu');
  site.now=days(179);assert.equal((await guest(first)({action:'open'})).status,200);
  site.now=days(181);assert.equal((await guest(first)({action:'open'})).status,404,'le lien est fini');
  site.now=undefined;const later=[];for(let i=0;i<5;i++)later.push((await link()).token);
  assert.equal(site.count('passes'),5);assert.deepEqual([(await guest(first)({action:'open'})).status,(await guest(later[0])({action:'open'})).status],[404,200],'le plus ancien laisse la place');
  site.sqlite.prepare("UPDATE limits SET count=100 WHERE id LIKE 'liens:%'").run();assert.equal((await portal({action:'link',client:alice.id})).status,429,'cent liens par jour');
  // La tâche de nuit efface ce qui ne vaut plus rien.
  site.now=()=>start+120_000;await enter(later[0]);assert.ok(site.count('guests'));await site.night(start+200*86_400_000);assert.deepEqual([site.count('passes'),site.count('guests')],[0,0]);
});
test('L’espace ouvert d’un client ne répond jamais à la place d’un autre lien',async()=>{
  const {site,boss,alice,portal,link,enter}=await shop(),me=await enter((await link()).token),bob=await boss.save({...newPerson(),name:'Bob Autre',email:'bob@client.fr'});
  const his=await me({action:'open',token:(await portal({action:'link',client:bob.id})).token});assert.deepEqual([his.view,his.door.mail],[undefined,'b…@client.fr']);
  // Une sauvegarde reprise ailleurs : la même fiche, dans une autre entreprise. Le lien reste celui de cette autre entreprise.
  site.sqlite.prepare("INSERT INTO companies (id,revision,payload,created) VALUES ('voisin',1,?,0)").run(JSON.stringify({...firm,name:'Le Voisin'}));
  site.sqlite.prepare("INSERT INTO records (owner,id,kind,revision,payload) VALUES ('voisin',?,'person',1,?)").run(alice.id,JSON.stringify(alice));
  const token=newToken();await makePass(site.db,{id:await digest(token),company:'voisin',kind:'client',target:alice.id,parent:'person',days:1,now:Date.now()}).run();
  const there=await me({action:'open',token});assert.deepEqual([there.view,there.door.name],[undefined,'Le Voisin']);
});
test('Les codes sont comptés par client et par entreprise',async()=>{
  const {site,guest,link}=await shop(),{token}=await link();let now=Date.now();site.now=()=>now;
  for(let i=0;i<4;i++){assert.equal((await guest(token)({action:'code'})).status,202);now+=61_000}
  assert.equal((await guest(token)({action:'code'})).status,429,'quatre codes par quart d’heure');
  now+=16*60_000;assert.equal((await guest(token)({action:'code'})).status,202);
  site.sqlite.prepare("UPDATE limits SET count=1000 WHERE id LIKE 'codes-client:%'").run();now+=61_000;
  const full=await guest(token)({action:'code'});assert.equal(full.status,429);assert.match(full.message,/demain/);
  site.post=null;assert.equal((await guest(token)({action:'code'})).status,503,'sans service d’envoi, l’écran le dit');
});
test('Un client sans e-mail entre avec un code donné de vive voix, sans pouvoir signer',async()=>{
  const {site,guest,link,quote,row}=await shop({email:''}),q=await quote(),{token,code}=await link({spoken:true});
  assert.match(code,/^\d{8}$/);const me=guest(token),{door}=await me({action:'open'});assert.deepEqual([door.mail,door.spoken],['',true]);
  assert.equal((await me({action:'code'})).status,422,'aucune adresse où l’envoyer');
  const seen=await me({action:'enter',code});assert.equal(seen.status,200);assert.equal(seen.view.quotes.length,1);assert.equal(seen.view.remote,false);
  const no=await me({action:'sign',quote:q.id,rev:q.rev,signer:'Alice Muller',signature:ink,early:false});assert.equal(no.status,422);assert.match(no.message,/e-mail/);assert.equal(row(q.id).accepted,'');
  assert.equal((await guest(token)({action:'enter',code})).status,200,'il peut l’ouvrir aussi sur son ordinateur');
  site.now=()=>Date.now()+3*864e5;assert.equal((await guest(token)({action:'enter',code})).status,401,'deux jours');
  const other=await link({spoken:true});site.now=()=>Date.now();const thief=guest(other.token);
  for(let i=0;i<5;i++)await thief({action:'enter',code:other.code==='00000000'?'11111111':'00000000'});
  assert.equal((await thief({action:'enter',code:other.code})).status,401,'cinq essais, puis ce code est mort');
});
test('Le client ne reçoit que ce qui le concerne, et jamais une note interne',async()=>{
  const {site,boss,alice,quote,link,enter}=await shop(),bob=await boss.save({...newPerson(),name:'Bob Autre',email:'bob@client.fr'});
  await quote();await quote({label:'BROUILLON-NON-ENVOYÉ',shared:undefined});await boss.save({...newQuote(firm,day,bob.id,issuer),label:'DEVIS-DE-BOB',lines:[{label:'x',qty:1,unit:100,rate:0}],shared:day});
  const job=await boss.save({...newVisit(day,alice.id),label:'Remplacement',price:77700,parts:3300,work:'SECRET-EN-COURS'});
  await boss.save({...newVisit(day,bob.id),label:'TRAVAIL-DE-BOB',price:100});await boss.save({...newVisit(day,alice.id),label:'ESTIMATION',state:'devis'});await boss.save({...newVisit(day,alice.id),label:'ANNULÉ',state:'annule'});
  await boss.save({...newDevice(alice.id),label:'Chaudière',family:'Chaudière',serial:'SN-1',warranty:shift(day,100),notes:'SECRET-MATÉRIEL'});
  await boss.save({...newTask(day,alice.id),label:'SECRET-RAPPEL'});await boss.save({...newExpense(day),label:'SECRET-DÉPENSE',amount:500,visitId:job.id});
  await boss.save(newRow('exchange',{clientId:alice.id,date:day,notes:'SECRET-ÉCHANGE'}));await boss.save(newRow('deal',{clientId:alice.id,label:'SECRET-AFFAIRE',date:day,stage:'new',amount:100}));
  await boss.save(newRow('feed',{visitId:job.id,date:day,text:'La dalle est coulée.'}));
  const {view}=await enter((await link()).token),text=JSON.stringify(view);
  assert.ok(!/SECRET|BROUILLON|BOB|Bob|ESTIMATION|ANNULÉ|77700|3300/.test(text),text.match(/.{40}(SECRET|BROUILLON|BOB|Bob|ESTIMATION|ANNULÉ|77700|3300).{20}/)?.[0]);
  assert.deepEqual(view.quotes.map(q=>q.label),['Chauffe-eau']);assert.deepEqual(view.jobs.map(j=>[j.label,j.state,j.work,j.feed.map(f=>f.text)]),[['Remplacement','plan','',['La dalle est coulée.']]]);
  assert.deepEqual(view.devices.map(d=>[d.label,d.serial,d.warranty]),[['Chaudière','SN-1',shift(day,100)]]);
  // Un compte rendu se lit une fois le travail terminé.
  await boss.save({...job,state:'fini',work:'Ballon remplacé.'});site.now=()=>Date.now()+1000;
  const again=await enter((await link()).token).catch(()=>null);assert.equal(again,null,'un code par minute');
});
test('Ses factures seulement, avec ce qui reste dû',async()=>{
  const {boss,alice,link,enter}=await shop(),bob=await boss.save({...newPerson(),name:'Bob Autre',email:'bob@client.fr',street:'3 rue du Four'});
  const send=async body=>{const r=await boss.send(body,boss.space),data=await r.json();assert.equal(r.status,200,data.message);return data};
  const bill=async who=>{
    const v=await boss.save({...newVisit(day,who.id),label:'Dépannage',state:'fini',price:9000}),{book}=await boss.read(),draft=newDraft(v,who,book.issuer,day);
    await send({billing:{action:'draft',value:draft,visitRev:v.rev,issuerRev:book.issuer.rev}});
    return [v,(await send({billing:{action:'issue',visitId:v.id,visitRev:v.rev,issuerRev:book.issuer.rev,draftRev:1,day,seq:(book.docs[0]?.seq??0)+1,confirmed:true,prepaid:0}})).item];
  };
  const [job,mine]=await bill(alice);await bill(bob);
  const me=await enter((await link()).token),read=async()=>(await me({action:'open'})).view.bills.map(b=>[b.bill.number,b.state,b.total,b.owed]);
  assert.deepEqual(await read(),[[mine.number,'due',9000,9000]]);
  await send({payment:{action:'take',target:job.id,rev:job.rev,day,method:'Carte',amount:4000,seq:1}});assert.deepEqual(await read(),[[mine.number,'due',9000,5000]]);
  await send({payment:{action:'take',target:job.id,rev:job.rev,day,method:'Carte',amount:5000,seq:2}});assert.deepEqual(await read(),[[mine.number,'paid',9000,0]]);
  // L'aperçu de l'artisan part de toutes ses fiches : il ne montre pas non plus la facture de Bob.
  const data=await boss.read();assert.equal(guestView({rows:arrange(data.rows,data.payments),book:data.book,company:data.company,logo:'',client:alice.id,day,remote:true}).bills.length,1);
});
test('Signer à distance : le devis relu, le code, l’heure du serveur et la copie par e-mail',async()=>{
  const {site,quote,link,enter,row,asks,boss}=await shop(),q=await quote();
  const me=await enter((await link()).token,{'User-Agent':'iPhone, Alice','CF-Connecting-IP':'203.0.113.7'});
  const sign=more=>me({action:'sign',quote:q.id,rev:q.rev,signer:'Alice Muller',signature:ink,early:true,...more});
  assert.equal((await sign({signature:''})).status,422);assert.equal((await sign({signature:'M1,1'})).status,422);assert.equal((await sign({signer:' '})).status,422);
  const before=site.letters.length,done=await sign();assert.equal(done.status,200,done.message);
  const kept=row(q.id);assert.deepEqual([kept.accepted,kept.signer,kept.early,kept.buyer,kept.issuer.brand,kept.rev],[day,'Alice Muller',true,'Alice Muller','Martin Plomberie',q.rev+1]);
  assert.equal(kept.proof.hash,await digest(signedText(kept)));assert.deepEqual([kept.proof.device,kept.proof.ip,kept.proof.remote.to],['iPhone, Alice','203.0.113.7','alice@client.fr']);assert.ok(Date.parse(kept.proof.remote.at)<=Date.parse(kept.proof.at));
  assert.ok(recordSchema.safeParse(kept).success);
  assert.equal(done.view.quotes[0].accepted,day);
  // Le client garde une copie complète, et l'artisan est prévenu.
  const sent=site.letters.slice(before),copy=sent.find(l=>l.to==='alice@client.fr'),news=sent.find(l=>l.to==='patron@exemple.fr');
  for(const part of [quoteNumber(kept),'Chauffe-eau 200 L','1 200,00','Bon pour accord','Empreinte','Formulaire de rétractation','quatorze jours','Renoncer au contrat ici'])assert.ok(copy.text.replace(/[\u00a0\u202f]/g,' ').includes(part),part);
  assert.match(news.subject,/signé/);assert.ok(news.text.includes('Alice Muller'));
  assert.deepEqual(asks().map(a=>[a.about,a.from,a.quoteId,a.clientId]),[['accord','client',q.id,kept.clientId]]);
  // Une deuxième fois : déjà signé. L'artisan ne peut plus le changer.
  assert.equal((await sign()).status,409);assert.equal((await boss.write({...kept,label:'Autre'},boss.space)).status,409);
  assert.equal(asks().length,1);
});
test('Un devis changé, périmé, jamais envoyé ou d’un autre client ne se signe pas',async()=>{
  const {site,quote,link,enter,row,boss}=await shop(),q=await quote(),hidden=await quote({shared:undefined}),old=await quote({date:shift(day,-40),until:shift(day,-10)});
  const bob=await boss.save({...newPerson(),name:'Bob',email:'bob@client.fr'}),his=await boss.save({...newQuote(firm,day,bob.id,issuer),label:'Bob',lines:[{label:'x',qty:1,unit:100,rate:0}],shared:day});
  const me=await enter((await link()).token),sign=(id,rev)=>me({action:'sign',quote:id,rev,signer:'A',signature:ink,early:false});
  await boss.save({...q,lines:[{...q.lines[0],unit:990000}]});
  const changed=await sign(q.id,q.rev);assert.equal(changed.status,409);assert.match(changed.message,/changé/);
  for(const x of [hidden,his])assert.equal((await sign(x.id,x.rev)).status,404);
  const late=await sign(old.id,old.rev);assert.equal(late.status,422);assert.match(late.message,/valable/);
  assert.deepEqual([q,hidden,old,his].map(x=>row(x.id).accepted),['','','','']);
  // Une demi-heure après le code, il en faut un nouveau pour signer.
  site.now=()=>Date.now()+31*60_000;const slow=await sign(q.id,q.rev+1);assert.deepEqual([slow.status,slow.again],[401,true]);
  assert.equal((await me({action:'code'})).status,202);const code=site.letters.at(-1).text.match(/\b(\d{4}) (\d{4})\b/).slice(1).join('');
  assert.equal((await me({action:'enter',code})).status,200);assert.equal((await sign(q.id,q.rev+1)).status,200);
});
test('Un devis changé pendant la signature : rien ne s’écrit, et personne n’est prévenu',async()=>{
  const {site,quote,link,enter,row,asks}=await shop(),q=await quote(),me=await enter((await link()).token),before=site.letters.length,{prepare}=site.db;
  // Un autre appareil de l'artisan enregistre le devis juste avant l'écriture du serveur.
  site.db.prepare=sql=>{if(/INSERT INTO records .*'ask'/.test(sql))site.sqlite.prepare('UPDATE records SET revision=revision+1 WHERE id=?').run(q.id);return prepare(sql)};
  assert.equal((await me({action:'sign',quote:q.id,rev:q.rev,signer:'Alice Muller',signature:ink,early:false})).status,409);
  assert.deepEqual([row(q.id).accepted,asks().length,site.letters.length-before],['',0,0]);
});
test('Refuser un devis, avec un mot pour l’artisan',async()=>{
  const {quote,link,enter,row,asks}=await shop(),q=await quote(),me=await enter((await link()).token);
  assert.equal((await me({action:'refuse',quote:q.id,rev:q.rev,why:'Trop cher pour moi'})).status,200);
  assert.equal(row(q.id).refused,day);assert.deepEqual(asks().map(a=>[a.about,a.text]),[['refus','Trop cher pour moi']]);
  assert.equal((await me({action:'sign',quote:q.id,rev:q.rev+1,signer:'A',signature:ink,early:false})).status,409);
});
test('Renoncer au contrat en ligne : reçu daté au client, l’artisan prévenu, rien n’est annulé à sa place',async()=>{
  const {site,quote,link,enter,row,asks,boss}=await shop(),q=await quote(),me=await enter((await link()).token);
  const quit=more=>me({action:'withdraw',quote:q.id,name:'Alice Muller',mail:'autre@client.fr',...more});
  assert.equal((await quit()).status,422,'rien à quitter avant la signature');
  await me({action:'sign',quote:q.id,rev:q.rev,signer:'Alice Muller',signature:ink,early:false});
  const job=await boss.save({...newVisit(shift(day,20),q.clientId),label:'Pose',quote:q.id});
  assert.equal((await quit({mail:'pas une adresse'})).status,422);const before=site.letters.length,done=await quit();assert.equal(done.status,200,done.message);
  const [receipt,news]=site.letters.slice(before);assert.deepEqual([receipt.to,news.to],['autre@client.fr','patron@exemple.fr']);
  for(const part of ['Alice Muller',quoteNumber(row(q.id)),'rétractation'])assert.ok(receipt.text.includes(part),part);assert.match(receipt.text,/le \d+ .* à \d\d:\d\d/);
  assert.equal(row(q.id).refused,'');assert.equal(row(job.id).state,'plan');
  const told=asks().at(-1);assert.deepEqual([told.about,told.quoteId,told.done],['retractation',q.id,'']);
  const mails=site.letters.length;assert.equal((await quit()).status,200);assert.deepEqual([asks().filter(a=>a.about==='retractation').length,site.letters.length],[1,mails],'une deuxième demande ne recommence rien');
  assert.equal(done.view.quotes[0].quit,'sent');
});
test('Renoncer reste possible avec une formule plus petite, et s’arrête à la fin du délai',async()=>{
  const {site,quote,link,enter}=await shop(),[q,late]=[await quote(),await quote()],me=await enter((await link()).token),start=Date.now();
  for(const x of [q,late])assert.equal((await me({action:'sign',quote:x.id,rev:x.rev,signer:'Alice Muller',signature:ink,early:false})).status,200);
  site.offers={...offers,open:true};site.sqlite.prepare("INSERT INTO subscriptions (company,plan,cycle,status,since,until) SELECT id,'essentiel','month','active',0,9999999999999 FROM companies").run();
  const quit=x=>me({action:'withdraw',quote:x.id,name:'Alice Muller',mail:'alice@client.fr'});assert.equal((await quit(q)).status,200);
  site.now=()=>start+20*86_400_000;const over=await quit(late);assert.equal(over.status,422);assert.match(over.message,/délai/);
  assert.deepEqual((await me({action:'open'})).view.quotes.map(x=>x.quit).sort(),['','sent']);
});
test('Le délai de rétractation finit un jour ouvré, et suit la livraison quand du matériel est fourni',()=>{
  const q={...newQuote(firm,'2027-04-01','c',issuer),accepted:'2027-04-23',withdrawal:'services'};
  // Le 7 mai 2027 est un vendredi. Un délai qui finit le 1er mai, un samedi férié, va jusqu'au lundi 3.
  assert.deepEqual(['2027-05-07','2027-05-08'].map(d=>withdrawable(q,d)),[true,false]);
  assert.deepEqual(['2027-05-03','2027-05-04'].map(d=>withdrawable({...q,accepted:'2027-04-17'},d)),[true,false]);
  assert.equal(withdrawable({...q,withdrawal:''},'2027-04-24'),false);assert.equal(withdrawable({...q,accepted:''},'2027-04-24'),false);assert.equal(withdrawable({...q,refused:'2027-04-24'},'2027-04-24'),false);
  const goods={...q,withdrawal:'goods'};assert.equal(withdrawable(goods,'2027-08-01'),true,'rien n’est encore livré');
  assert.deepEqual(['2027-06-24','2027-06-25'].map(d=>withdrawable(goods,d,{state:'fini',date:'2027-06-10'})),[true,false]);
  assert.ok(withdrawalNotice({...q,shared:'2027-04-20'},issuer).some(l=>l.includes('exercer votre droit de rétractation en ligne')));
  assert.ok(!withdrawalNotice(q,issuer).some(l=>l.includes('en ligne sur')),'un devis signé sur place garde son texte');
});
test('Écrire et demander un rendez-vous, avec une limite par jour, et la réponse de l’artisan',async()=>{
  const {site,boss,alice,link,enter,asks}=await shop(),me=await enter((await link()).token);
  assert.equal((await me({action:'write',about:'rdv',text:'La fuite est revenue',wish:shift(day,3),part:'am'})).status,200);
  assert.equal((await me({action:'write',about:'accord',text:'x'})).status,422,'il ne choisit pas un autre objet');assert.equal((await me({action:'write',about:'message',text:'  '})).status,422);
  const [ask]=asks();assert.deepEqual([ask.about,ask.from,ask.text,ask.wish,ask.part,ask.done,ask.date],['rdv','client','La fuite est revenue',shift(day,3),'am','',day]);
  const answer=await boss.save(newRow('ask',{clientId:alice.id,from:'nous',about:'message',text:'Je passe jeudi à 9 h.',date:day,done:day}));
  const seen=await me({action:'open'});assert.deepEqual(seen.view.talks.map(t=>[t.from,t.text]),[['client','La fuite est revenue'],['nous','Je passe jeudi à 9 h.']]);
  // Traiter une demande ne change pas ce que le client a écrit.
  const done=await boss.save({...ask,done:day});assert.equal(done.done,day);
  assert.equal((await boss.write({...done,text:'Autre chose',done:''},boss.space)).status,409);assert.equal((await boss.write({...answer,text:'Je ne passe pas.'},boss.space)).status,409);
  // Une demande « du client » qui passe par l'artisan ne peut venir que d'une sauvegarde : elle le dit, et la réponse garde l'heure du serveur.
  const fake=await boss.save(newRow('ask',{clientId:alice.id,from:'client',about:'accord',text:'Faux accord',date:day}));assert.ok(fake.restored);assert.equal(ask.restored,'');
  const said=await boss.save(newRow('ask',{clientId:alice.id,from:'nous',about:'accord',text:'x',date:day,at:'2020-01-01T00:00:00.000Z'}));assert.deepEqual([said.about,said.at.slice(0,4)!=='2020',!!said.who],['message',true,true]);
  let last;for(let i=0;i<40&&last!==429;i++)last=(await me({action:'write',about:'message',text:'Encore '+i})).status;assert.equal(last,429);
  assert.ok(site.letters.filter(l=>l.to==='patron@exemple.fr').length<=10,'les e-mails à l’artisan sont comptés');
});
test('Couper l’accès, effacer le client ou fermer le compte',async()=>{
  const {site,boss,alice,portal,quote,link,enter,guest}=await shop(),q=await quote(),{token}=await link(),me=await enter(token);
  assert.equal((await boss.call('/api/portal',post({action:'cut',client:alice.id},{'X-App-Space':'0'.repeat(boss.space.length)}))).status,412,'un autre compte s’est ouvert dans ce navigateur');
  const seen=await portal({action:'see'});assert.deepEqual(seen.doors.map(d=>[d.client,d.links,d.seen>0]),[[alice.id,1,true]]);
  assert.deepEqual((await portal({action:'cut',client:alice.id})).doors,[]);
  assert.equal((await me({action:'open'})).status,404);assert.equal((await guest(token)({action:'open'})).status,404);
  assert.deepEqual(site.sqlite.prepare("SELECT action FROM events WHERE action LIKE 'portal%'").all().map(e=>e.action),['portalLink','portalCut']);
  site.now=()=>Date.now()+2*60_000;const next=await enter((await link()).token);
  // Compte fermé : le client relit encore ses documents, mais rien ne s'écrit.
  const {space}=boss;await boss.closing(true,space);assert.equal((await next({action:'open'})).status,200);
  const shut=await portal({action:'link',client:alice.id});assert.match(shut.message,/fermé/);assert.equal(site.count('passes'),1,'aucun nouvel accès');
  assert.equal((await next({action:'sign',quote:q.id,rev:q.rev,signer:'A',signature:ink,early:false})).status,409);await boss.closing(false,space);
  await boss.save(q,true);await boss.save({...alice},true);
  assert.equal(site.count('passes'),0);assert.equal(site.count('guests'),0);assert.equal((await next({action:'open'})).status,404);
});
test('Un technicien ne donne pas d’accès, et une formule plus petite n’en ouvre pas de nouveaux',async()=>{
  const {site,boss,alice,portal,quote,link,enter}=await shop(),q=await quote(),me=await enter((await link()).token);
  const asked=await boss.call('/api/team',post({action:'invite',email:'lea@exemple.fr',name:'Léa',role:'terrain',rights:''},{'X-App-Space':boss.space}));assert.equal(asked.status,200);
  const lea=await site.enter('lea@exemple.fr'),{invites}=await lea.read();await lea.call('/api/team',post({action:'join',id:invites[0].id}));
  for(const body of [{action:'link',client:alice.id},{action:'cut',client:alice.id},{action:'see'}])assert.equal((await lea.call('/api/portal',post(body,{'X-App-Space':boss.space}))).status,422,body.action);
  assert.equal((await portal({action:'link',client:crypto.randomUUID()})).status,422,'un client inconnu');
  // Une nouvelle s'annonce par qui travaille sur ce chantier.
  const crew=site.sqlite.prepare("SELECT account FROM members WHERE role='terrain'").get().account,tell=async who=>{const job=await boss.save({...newVisit(day,alice.id),label:'Pose',who}),news=await boss.save(newRow('feed',{visitId:job.id,date:day,text:'Posé.'}));return (await lea.call('/api/portal',post({action:'tell',feed:news.id},{'X-App-Space':boss.space}))).status};
  assert.deepEqual([await tell([]),await tell([crew])],[422,200]);
  // Abonnement ouvert, formule Essentiel : l'espace client n'en fait pas partie.
  site.offers={...offers,open:true};
  site.sqlite.prepare("INSERT INTO subscriptions (company,plan,cycle,status,since,until) SELECT id,'essentiel','month','active',0,9999999999999 FROM companies").run();
  assert.equal((await portal({action:'link',client:alice.id})).status,402);
  assert.equal((await me({action:'open'})).status,200,'il relit ses documents');assert.equal((await me({action:'sign',quote:q.id,rev:q.rev,signer:'A',signature:ink,early:false})).status,402);
});
test('Une photo du fil se voit, une autre photo du chantier non',async()=>{
  const {site,boss,alice,link,enter}=await shop();Object.assign(site,bucket());
  const job=await boss.save({...newVisit(day,alice.id),label:'Salle de bain'}),send=async(at=job)=>{const id=crypto.randomUUID();
    const r=await boss.call('/api/photos?'+new URLSearchParams({id,visit:at.id,when:'during',at:new Date().toISOString(),mini:String(jpeg.length)}),{method:'POST',body:new Blob([jpeg,jpeg]),headers:{'Content-Type':'image/jpeg','X-App-Request':'manager','X-App-Space':boss.space}});assert.equal(r.status,200,(await r.clone().json()).message);return id};
  const shown=await send(),kept=await send(),me=await enter((await link()).token),see=id=>me.call('/api/client?photo='+id).then(r=>r.status);
  assert.deepEqual([await see(shown),await see(kept)],[404,404],'rien tant que l’artisan ne montre rien');
  await boss.save(newRow('feed',{visitId:job.id,date:day,text:'Carrelage posé.',shots:[shown]}));
  assert.deepEqual([await see(shown),await see(kept),await see('x')],[200,404,404]);
  assert.deepEqual((await me({action:'open'})).view.jobs[0].feed[0].shots,[shown]);
  assert.equal(await site.browser()('/api/client?photo='+shown).then(r=>r.status),404,'sans espace ouvert');
  // La photo d'un autre client, même montrée chez lui, et même glissée dans une nouvelle d'Alice.
  const bob=await boss.save({...newPerson(),name:'Bob Autre'}),his=await boss.save({...newVisit(day,bob.id),label:'Chez Bob'}),other=await send(his);
  await boss.save(newRow('feed',{visitId:his.id,date:day,text:'Chez Bob.',shots:[other]}));assert.equal(await see(other),404);
  await boss.write(newRow('feed',{visitId:job.id,date:day,text:'Mauvaise photo.',shots:[other]}),boss.space);assert.equal(await see(other),404);
});
test('Ce que l’artisan voit en aperçu est ce que son client reçoit',async()=>{
  const {boss,alice,quote,link,enter}=await shop();await quote();await boss.save({...newVisit(day,alice.id),label:'Pose',price:5000});
  const {view}=await enter((await link()).token),data=await boss.read();
  const own=guestView({rows:arrange(data.rows,data.payments),book:data.book,company:data.company,logo:'',client:alice.id,day,remote:true});
  assert.deepEqual(JSON.parse(JSON.stringify(own)),view);
});
test('Ce qui attend l’artisan : les demandes de ses clients, la plus grave d’abord',()=>{
  const ask=(about,more={})=>newRow('ask',{clientId:crypto.randomUUID(),from:'client',about,text:'x',date:day,time:'10:00',...more});
  const rows={more:{ask:[ask('message'),ask('retractation'),ask('rdv',{done:day}),ask('message',{from:'nous'}),ask('accord')]}};
  assert.deepEqual(openAsks(rows).map(a=>a.about),['retractation','message','accord']);
});
test('Une réponse signée ne se fabrique pas : la preuve « à distance » vient du serveur seul',async()=>{
  const {boss,alice,quote,row}=await shop(),q=await quote();
  const made=accept(q,{accepted:day,signer:'Alice',signature:ink},issuer,alice);
  await boss.write({...made,proof:{at:new Date().toISOString(),hash:'0'.repeat(64),device:'x',ip:'',restored:'',remote:{to:'alice@client.fr',at:new Date().toISOString()}}},boss.space);
  assert.ok(!row(q.id).proof?.remote);
});
test('L’artisan répond : son mot part par e-mail, se lit dans l’espace, et traite les messages en attente',async()=>{
  const {site,boss,alice,portal,link,enter,asks}=await shop(),me=await enter((await link()).token);
  await me({action:'write',about:'message',text:'À quelle heure venez-vous ?'});await me({action:'write',about:'rdv',text:'Et pour la terrasse',wish:''});
  const before=site.letters.length,done=await portal({action:'answer',client:alice.id,text:'Vers 9 h.'});assert.deepEqual([done.status,done.sent],[200,true]);
  const [mail]=site.letters.slice(before);assert.deepEqual([mail.to,mail.from,mail.reply],['alice@client.fr','Martin Plomberie','contact@martin.fr']);assert.ok(mail.text.includes('Vers 9 h.'));
  assert.deepEqual(asks().map(a=>[a.from,a.about,a.done]),[['client','message',day],['client','rdv',''],['nous','message',day]],'un rendez-vous attend encore sa date');
  assert.deepEqual((await me({action:'open'})).view.talks.map(t=>t.text),['À quelle heure venez-vous ?','Et pour la terrasse','Vers 9 h.']);
  assert.equal((await portal({action:'answer',client:alice.id,text:' '})).status,422);assert.equal((await portal({action:'answer',client:crypto.randomUUID(),text:'x'})).status,422);
  await boss.save({...alice,email:''});const quiet=await portal({action:'answer',client:alice.id,text:'Sans adresse'});assert.deepEqual([quiet.status,quiet.sent,asks().length],[200,false,4]);
});
test('Prévenir le client d’une nouvelle du chantier, soixante e-mails par jour au plus',async()=>{
  const {site,boss,alice,portal}=await shop(),job=await boss.save({...newVisit(day,alice.id),label:'Salle de bain'}),news=await boss.save(newRow('feed',{visitId:job.id,date:day,text:'Carrelage posé.'}));
  const told=await portal({action:'tell',feed:news.id});assert.deepEqual([told.status,told.sent],[200,true]);assert.ok(site.letters.at(-1).text.includes('Carrelage posé.'));assert.equal(site.letters.at(-1).to,'alice@client.fr');
  assert.equal((await portal({action:'tell',feed:job.id})).status,422);
  site.sqlite.prepare("UPDATE limits SET count=60 WHERE id LIKE 'mots-client:%'").run();assert.equal((await portal({action:'tell',feed:news.id})).status,429);
  const answered=await portal({action:'answer',client:alice.id,text:'Encore un mot'});assert.deepEqual([answered.status,answered.sent],[200,false],'le mot reste dans l’espace, l’e-mail attend demain');
});
test('La limite de débit freine les essais de liens et de codes, pas la lecture de son espace',async()=>{
  const {site,quote,link,enter,guest}=await shop();await quote();const {token}=await link(),me=await enter(token);
  site.pace={limit:async()=>({success:false})};
  for(const action of ['open','code'])assert.equal((await guest(token)({action})).status,429,action);
  assert.equal((await guest(token)({action:'enter',code:'12345678'})).status,429);
  assert.equal((await me({action:'open'})).status,200,'un client déjà entré relit son espace');
});
test('Pendant une absence, seules les urgences et les rétractations se montrent. Le reste attend le retour',()=>{
  const ask=(more={})=>({...newRow('ask'),from:'client',about:'besoin',date:day,...more}),calm=ask({wait:true}),hurry=ask({wait:true,urgent:true}),quit=ask({about:'retractation'}),before=ask({about:'message'}),mine=ask({from:'nous'}),done=ask({wait:true,done:day}),rows=arrange([calm,hurry,quit,before,mine,done]);
  const away={from:shift(day,-1),until:shift(day,3),text:''},ids=list=>list.map(a=>a.id);
  const gone=asksNow(rows,away,day);assert.deepEqual(ids(gone.asks),ids([quit,hurry]));assert.deepEqual(ids(gone.waiting),ids([calm,before]));
  // Au retour, ceux qui ont patienté passent devant les autres.
  for(const back of [null,{...away,until:shift(day,-1)},{from:'',until:'',text:''}]){const {asks,waiting}=asksNow(rows,back,day);assert.deepEqual([ids(asks),waiting],[ids([quit,hurry,calm,before]),[]])}
});
test('Le client lit une absence dans son espace',async()=>{
  const {boss,link,enter}=await shop(),{company}=await boss.read(),me=await enter((await link()).token);assert.equal(me.view.away,null);
  const later=shift(day,4);assert.equal((await boss.company({...company,away:{from:shift(day,-1),until:later,text:'Congés'}},boss.space)).status,200);
  const {view}=await me({action:'open'});assert.equal(view.away.text,'Congés');assert.ok(view.away.back>later);
});
test('Le client donne son avis depuis son espace : un seul par travail terminé, et seulement si l’entreprise a un site',async()=>{
  const {site,boss,alice,link,enter}=await shop(),{company}=await boss.read(),done=await boss.save({...newVisit(day,alice.id),label:'Chauffe-eau',state:'fini',work:'Remplacé.'}),plan=await boss.save({...newVisit(shift(day,2),alice.id),label:'Suite'});
  const other=await boss.save({...newPerson(),name:'Bob'}),his=await boss.save({...newVisit(day,other.id),label:'Fuite',state:'fini'}),me=await enter((await link()).token),reviews=()=>site.sqlite.prepare("SELECT payload FROM records WHERE kind='review'").all().map(r=>JSON.parse(r.payload));
  const give=(more={})=>me({action:'review',visit:done.id,stars:5,text:'Travail soigné',name:'Alice M.',...more}),job=(view,id)=>view.jobs.find(j=>j.id===id);
  // Sans le module, rien n'est proposé ni accepté.
  assert.equal(job(me.view,done.id).review,null);assert.equal((await give()).status,402);
  assert.equal((await boss.company({...company,modules:[...company.modules,'site']},boss.space)).status,200);
  const {view}=await me({action:'open'});assert.deepEqual(job(view,done.id).review,{stars:0,text:'',name:'',hidden:false});assert.equal(job(view,plan.id).review,null,'pas avant la fin du travail');
  assert.equal((await give({stars:0})).status,422);assert.equal((await give({visit:plan.id})).status,422);assert.equal((await give({visit:his.id})).status,404,'le travail d’un autre client');
  const said=await give();assert.equal(said.status,200);assert.deepEqual(job(said.view,done.id).review,{stars:5,text:'Travail soigné',name:'Alice M.',hidden:false});
  assert.equal((await give({stars:3})).status,200);assert.deepEqual(reviews().map(r=>[r.stars,r.clientId,r.visitId,r.edited]),[[3,alice.id,done.id,day]]);
  // Un avis fabriqué par l'artisan ne passe pas pour celui du client.
  await boss.save(newRow('review',{clientId:alice.id,visitId:done.id,stars:1,text:'FAUX',name:'Moi',date:day,at:new Date().toISOString()}));assert.ok(!JSON.stringify((await me({action:'open'})).view).includes('FAUX'));
});
// Les documents dans l'espace du client : ce qu'on lui montre, ce qui part avec les devis, et ce qu'il dépose lui-même.
const pdf=new TextEncoder().encode('%PDF-1.7 attestation'),sum=bytes=>createHash('sha256').update(bytes).digest('hex');
async function filed(options){
  const me=await shop(options);Object.assign(me.site,bucket());me.site.sqlite.prepare("UPDATE companies SET payload=json_set(payload,'$.modules',json(?))").run(JSON.stringify([...firm.modules,'papers']));
  const send=(call,path,bytes,headers)=>call(path,{method:'POST',body:new Blob([bytes]),headers:{'Content-Type':'application/pdf','Content-Length':String(bytes.length),'X-App-Request':'manager',...headers}}).then(async r=>({status:r.status,...await r.json()}));
  const doc=async(more={},bytes=pdf)=>{const row=await me.boss.save({...newRow('doc',{label:'Plan',cat:'plan',...more})});if(bytes){const r=await send(me.boss.call,'/api/files?'+new URLSearchParams({id:row.id,hash:sum(bytes)}),bytes,{'X-App-Space':me.boss.space});assert.equal(r.status,200,r.message);return r.row}return row};
  // Le client dépose : le nom du fichier est dans l'en-tête, jamais dans l'adresse.
  const drop=(guest,name='devis assurance.pdf',bytes=pdf,more={})=>send(guest.call,'/api/client?'+new URLSearchParams({file:more.id??crypto.randomUUID(),hash:sum(bytes)}),bytes,{'X-File-Name':encodeURIComponent(name),...more.headers});
  return {...me,doc,drop,docs:()=>me.site.sqlite.prepare("SELECT payload FROM records WHERE kind='doc' ORDER BY rowid").all().map(r=>JSON.parse(r.payload))};
}
test('Le client lit ses documents montrés et les attestations jointes à ses devis, rien d’autre',async()=>{
  const {alice,doc,link,enter,boss,quote,site}=await filed(),other=await boss.save({...newPerson(),name:'Bruno',email:'bruno@client.fr'});
  const all={montre:await doc({label:'Plan',clientId:alice.id,shown:true}),cache:await doc({label:'SECRET-DOC',clientId:alice.id,notes:'SECRET-NOTE'}),autre:await doc({label:'SECRET-AUTRE',clientId:other.id,shown:true}),
    decennale:await doc({label:'Décennale',cat:'decennale',joined:true,until:shift(day,60)}),perimee:await doc({label:'SECRET-PERIMEE',cat:'rcpro',joined:true,until:shift(day,-1)}),rib:await doc({label:'SECRET-RIB',cat:'rib'}),vide:await doc({label:'SECRET-VIDE',clientId:alice.id,shown:true},null)};
  const me=await enter((await link()).token);
  // Sans devis à lire, les attestations de l'entreprise n'ont rien à faire ici.
  assert.deepEqual(me.view.papers.map(p=>p.label),['Plan']);await quote();
  const {view}=await me({action:'open'});assert.deepEqual(view.papers.map(p=>[p.label,p.own]),[['Décennale',false],['Plan',true]]);
  assert.ok(!/SECRET|"hash"/.test(JSON.stringify(view)));
  const get=async(id,call=me.call)=>(await call('/api/client?file='+id)).status;
  assert.deepEqual(await Promise.all(['montre','decennale','cache','autre','perimee','rib','vide'].map(name=>get(all[name].id))),[200,200,404,404,404,404,404]);
  assert.equal(await get(all.montre.id,site.browser()),404,'sans être entré');
  const seen=await me.call('/api/client?file='+all.montre.id,{headers:{Range:'bytes=0-3'}});assert.deepEqual([seen.status,await seen.text()],[206,'%PDF']);
  // Module éteint : plus rien ne se montre.
  site.sqlite.prepare("UPDATE companies SET payload=json_set(payload,'$.modules',json(?))").run(JSON.stringify(firm.modules));
  assert.deepEqual((await me({action:'open'})).view.papers,[]);assert.equal(await get(all.montre.id),404);
});
test('Le client dépose un document : il est rangé avec sa fiche, l’artisan est prévenu, et les abus s’arrêtent',async()=>{
  const {alice,link,enter,drop,docs,asks,site,boss}=await filed(),me=await enter((await link()).token),id=crypto.randomUUID();
  const sent=await drop(me,'Carte grise <b>.pdf',pdf,{id});assert.equal(sent.status,200,sent.message);
  const [row]=docs();assert.deepEqual([row.id,row.label,row.cat,row.clientId,row.from,row.shown,row.size,row.rev],[id,'Carte grise b','autre',alice.id,'client',false,pdf.length,2]);
  assert.deepEqual(sent.view.papers.map(p=>[p.label,p.mine]),[['Carte grise b',true]]);
  assert.deepEqual(asks().map(a=>[a.about,a.text,a.done]),[['document','Carte grise b','']]);
  assert.match(site.letters.at(-1).subject,/document/i);assert.ok(!site.letters.at(-1).text.includes('<b>'));
  // Le même envoi, refait après une coupure : une seule fiche, une seule ligne.
  assert.equal((await drop(me,'Carte grise.pdf',pdf,{id})).status,200);assert.deepEqual([docs().length,asks().length],[1,1]);
  assert.equal((await me.call('/api/client?file='+id)).status,200,'il relit ce qu’il a déposé');
  // Ni vidéo, ni page piégée, ni fichier d'un autre : la fiche commencée ne reste pas.
  const bad=new TextEncoder().encode('<html>');assert.equal((await drop(me,'x.pdf',bad)).status,422);
  assert.equal((await drop(me,'x.mp4',pdf,{headers:{'Content-Type':'video/mp4'}})).status,415);assert.equal(docs().length,1);
  const mine=await boss.save(newRow('doc',{label:'À moi'}));assert.equal((await drop(me,'x.pdf',pdf,{id:mine.id})).status,409);assert.equal(docs()[1].hash,'');
  assert.equal((await drop(Object.assign(()=>{},{call:site.browser()}))).status,404,'sans être entré');
  let last;for(let i=0;i<10;i++)last=await drop(me,'n'+i+'.pdf',new TextEncoder().encode('%PDF-1.7 '+i));
  assert.equal(last.status,429);assert.equal(docs().filter(d=>d.from==='client').length,9,'dix envois par jour au plus, un refus compris');
});
