import {test} from 'node:test';
import assert from 'node:assert/strict';
import {client,day,firm,seller,shop,vat,work} from './support/shop.mjs';
import {post} from './support/site.mjs';
import {agreementText,newQuote,quoteState,signedText} from '../app/quotes.ts';
import {digest} from '../app/seal.ts';
import {newPerson,shift} from '../app/model.ts';
import {letterSender} from '../lib/mail.ts';
import {withdrawalNotice} from '../app/withdrawal.ts';

// La signature à distance, sur le vrai code du serveur. L'artisan crée un lien, son client l'ouvre dans un autre navigateur.
const ink='M10,10L30,30L50,20',one=60_000;
const offer=(more={})=>({...newQuote(firm,day,client.id,seller),label:'Salle de bain',lines:[{label:'Pose',qty:1,unit:90000,rate:0}],withdrawal:'services',note:'À bientôt',...more});
async function ready(more,{issuer=seller,person}={}){
  const me=await shop(issuer);
  if(person)assert.equal((await me.write(person)).status,200);
  const {row,status,message}=await me.write(offer(more));
  assert.equal(status,200,message);
  const {space}=await me.read(),ask=body=>me.user.call('/api/signing',post(body,{'X-App-Space':space})),link=async(action='open',quote=row.id)=>{const r=await ask({action,quote});return {status:r.status,...await r.json()}};
  return {me,row,link,space,site:me.site,quote:async()=>(await me.read()).rows.find(r=>r.id===row.id)};
}
// Le navigateur du client. « now » avance l'heure du serveur.
function visitor(site,token){
  const call=site.browser(),at={now:Date.now()};
  const go=async(action,more={},headers={})=>{site.now=at.now;const r=await call('/api/sign',post({token,action,...more},headers));site.now=undefined;return {status:r.status,...await r.json()}};
  const code=()=>site.letters.findLast(l=>/^\d{8}$/m.test(l.text))?.text.match(/^\d{8}$/m)[0];
  return {at,go,code,async enter(){assert.equal((await go('code')).status,202);const seen=await go('open',{code:code()});assert.equal(seen.status,200,seen.message);return seen}};
}
const signature=(seen,more={})=>({seen:seen.seen,signer:'Cliente de contrôle',signature:ink,early:false,...more});

test('Le client lit son devis avec un code reçu par e-mail, le signe, et l’artisan le retrouve accepté',async()=>{
  const {me,link,site,quote}=await ready(),{status,token}=await link();
  assert.equal(status,200);assert.match(token,/^[0-9a-f]{64}$/);
  const him=visitor(site,token),seen=await him.enter();
  assert.equal(seen.quote.label,'Salle de bain');assert.equal(seen.issuer.legal,'Martin Plomberie');assert.equal(seen.buyer,client.name);
  const done=await him.go('sign',signature(seen,{early:true}));
  assert.equal(done.status,200,done.message);
  const q=await quote();
  assert.deepEqual([q.accepted,q.signer,q.signature,q.early,q.online,quoteState(q,day)],[day,'Cliente de contrôle',ink,true,true,'agreed']);
  assert.equal(q.proof.mail,client.email);assert.equal(q.proof.hash,await digest(signedText(q)));
  // Il part ensuite au planning comme un devis signé sur l'écran, et l'artisan peut noter un abandon.
  assert.equal((await me.write({...q,refused:day})).status,200);
});

test('Sans le code, rien ne se lit et rien ne se signe',async()=>{
  const {link,site,quote}=await ready(),{token}=await link(),him=visitor(site,token);
  for(const [action,more] of [['read'],['sign',signature({seen:'0'.repeat(64)})],['refuse'],['withdraw',{name:'X'}],['open',{code:'00000000'}]]){
    const answer=await him.go(action,more);
    assert.equal(answer.status,401,action);assert.doesNotMatch(JSON.stringify(answer),/Salle|Martin|Cliente/,action);
  }
  assert.equal((await him.go('code')).status,202);
  assert.equal((await him.go('read')).status,401);
  // Le code reçu ne sert que dans le navigateur qui l'a demandé.
  const other=visitor(site,token);
  assert.equal((await other.go('open',{code:him.code()})).status,401);
  assert.equal((await him.go('open',{code:him.code()})).status,200);
  assert.equal((await other.go('read')).status,401);
  assert.equal((await quote()).accepted,'');
});

test('Cinq codes faux ferment le code, et un code périme en dix minutes',async()=>{
  const {link,site}=await ready(),{token}=await link(),him=visitor(site,token);
  await him.go('code');
  const good=him.code(),wrong=good==='11111111'?'22222222':'11111111';
  for(let i=0;i<5;i++)assert.equal((await him.go('open',{code:wrong})).status,401);
  assert.equal((await him.go('open',{code:good})).status,401);
  him.at.now+=2*one;assert.equal((await him.go('code')).status,202);
  const next=him.code();him.at.now+=11*one;
  assert.equal((await him.go('open',{code:next})).status,401);
  // La lecture se referme deux heures après le code.
  await him.go('code');assert.equal((await him.go('open',{code:him.code()})).status,200);
  him.at.now+=119*one;assert.equal((await him.go('read')).status,200);
  him.at.now+=2*one;assert.equal((await him.go('read')).status,401);
});

test('Les demandes de code sont comptées : une par minute, quatre par quart d’heure',async()=>{
  const {link,site}=await ready(),{token}=await link(),him=visitor(site,token),count=()=>site.letters.length;
  await him.go('code');const before=count();
  // Un double clic garde le code déjà parti.
  assert.equal((await him.go('code')).status,202);assert.equal(count(),before);
  assert.equal((await him.go('open',{code:him.code()})).status,200);
  for(let i=0;i<5;i++){him.at.now+=one+1;await him.go('code')}
  assert.equal(count(),4);
});

test('Un lien faux, périmé, annulé ou remplacé répond toujours la même chose',async()=>{
  const {link,site,row}=await ready({until:shift(day,3)}),{token}=await link();
  const refused=async token=>{const {status,message}=await visitor(site,token).go('code');return status+' '+message};
  const said=await refused('f'.repeat(64));
  assert.match(said,/^404 Ce lien n’est plus valable/);
  const {token:next}=await link();
  assert.notEqual(next,token);assert.equal(await refused(token),said);
  const late=visitor(site,next);late.at.now+=5*86_400_000;assert.equal((await late.go('code')).message,said.slice(4));
  assert.equal((await link('cancel')).status,200);assert.equal(await refused(next),said);
  assert.equal(site.count('signings'),0);
  for(const token of ['','abc',null,{},'F'.repeat(64)])assert.equal((await visitor(site,token).go('code')).status,404);
  assert.equal(row.accepted,'');
});

test('Le client signe ce qu’il a lu : un devis changé entre-temps doit être relu',async()=>{
  const {me,link,site,row,quote}=await ready(),{token}=await link(),him=visitor(site,token),seen=await him.enter();
  assert.equal((await me.write({...row,lines:[{label:'Pose',qty:1,unit:99000,rate:0}]})).status,200);
  const answer=await him.go('sign',signature(seen));
  assert.equal(answer.status,409);assert.match(answer.message,/a changé/);assert.equal((await quote()).accepted,'');
  const again=await him.go('read');
  assert.equal(again.quote.lines[0].unit,99000);assert.equal((await him.go('sign',signature(again))).status,200);
  // Une relance ne change rien pour le client : il n'a rien à relire.
  const two=await ready(),{token:other}=await two.link(),her=visitor(two.site,other),read=await her.enter();
  assert.equal((await two.me.write({...two.row,chased:day})).status,200);
  assert.equal((await her.go('sign',signature(read))).status,200);
  const kept=await two.quote();assert.equal(kept.chased,day);
  assert.equal((await two.me.write({...kept,refused:day})).status,200,'un devis relancé, signé puis abandonné');
});

test('Un devis se signe une seule fois, avec un nom et une vraie signature',async()=>{
  const {link,site}=await ready(),{token}=await link(),him=visitor(site,token),seen=await him.enter();
  for(const wrong of [{signer:' '},{signature:''},{signature:'M1,1'},{signature:'<svg>'},{signer:'x'.repeat(200)},{early:'oui'},{accepted:'2020-01-01'}])
    assert.equal((await him.go('sign',signature(seen,wrong))).status,422,JSON.stringify(wrong));
  const both=await Promise.all([him.go('sign',signature(seen)),him.go('sign',signature(seen))]);
  assert.deepEqual(both.map(a=>a.status).sort(),[200,409]);
  assert.equal((await him.go('refuse')).status,409);
});

test('Le client peut répondre non, et l’artisan peut rouvrir le devis',async()=>{
  const {me,link,site,quote}=await ready(),{token}=await link(),him=visitor(site,token);await him.enter();
  assert.equal((await him.go('refuse')).status,200);
  const q=await quote();assert.equal(quoteState(q,day),'refused');
  assert.equal((await me.write({...q,refused:''})).status,200);
  assert.equal((await him.go('read')).status,200);
});

test('Le client reçoit le contrat complet par e-mail, l’artisan un message sans nom',async()=>{
  const {link,site}=await ready({deposit:30}),{token}=await link(),him=visitor(site,token),seen=await him.enter();
  site.letters.length=0;
  await him.go('sign',signature(seen));
  const [to,own]=[site.letters.find(l=>l.to===client.email),site.letters.find(l=>l.to==='artisan@exemple.fr')];
  for(const part of ['Salle de bain','900','Martin Plomberie','123456782','Pose','Bon pour accord','Formulaire de rétractation','quatorze jours','/devis#'+token])assert.ok(to.text.replaceAll('\u00a0',' ').includes(part),part);
  assert.match(own.text,/D-000001/);assert.doesNotMatch(own.subject+own.text,/Cliente|Salle|900/);
  assert.equal(site.letters.length,2);
});

test('Le droit de rétractation dit où il s’exerce en ligne, avec le texte officiel',async()=>{
  const {link,site}=await ready(),{token}=await link(),seen=await visitor(site,token).enter();
  const said=withdrawalNotice(seen.quote,seen.issuer).join('\n');
  assert.match(said,/Vous pouvez également exercer votre droit de rétractation en ligne sur .*Si vous utilisez cette fonctionnalité en ligne, nous vous enverrons, dans les meilleurs délais, un accusé de réception de la rétractation sur un support durable \(par exemple, par courriel\), y compris son contenu ainsi que la date et l’heure de sa soumission\./);
  // Un devis signé sur l'écran de l'artisan garde son texte : son empreinte et sa copie ne changent pas.
  assert.doesNotMatch(withdrawalNotice(offer(),seller).join('\n'),/en ligne/);
});

test('Le client renonce en ligne : l’artisan le voit, et chacun reçoit son e-mail',async()=>{
  const {me,link,site,quote}=await ready(),{token}=await link(),him=visitor(site,token),seen=await him.enter();
  assert.equal((await him.go('withdraw',{name:'Cliente'})).status,409,'pas encore signé');
  const signed=await him.go('sign',signature(seen));
  assert.equal(signed.withdrawable,true);site.letters.length=0;
  assert.equal((await him.go('withdraw',{name:''})).status,422);
  const done=await him.go('withdraw',{name:'Cliente de contrôle'});
  assert.equal(done.status,200,done.message);assert.equal(done.withdrawable,false);
  const q=await quote();
  assert.equal(q.withdrawn.name,'Cliente de contrôle');assert.equal(quoteState(q,day),'dropped');assert.equal(q.refused,day);
  assert.equal(q.proof.hash,await digest(signedText(q)),'la preuve de l’accord reste vraie');
  const ack=site.letters.find(l=>l.to===client.email);
  assert.match(ack.text,/rétractation/);assert.match(ack.text,/D-000001/);assert.match(ack.text,/\d{1,2}:\d{2}|\d{1,2} h \d{2}/);
  assert.ok(site.letters.some(l=>l.to==='artisan@exemple.fr'));
  assert.equal((await him.go('withdraw',{name:'Cliente'})).status,409);
  // Personne ne peut l'effacer : un nouvel accord demande un nouveau devis.
  const bare={...q};delete bare.withdrawn;
  assert.equal((await me.write(bare)).status,409);
  assert.equal((await me.write({...work({quote:q.id,price:90000,travel:0,state:'plan'})})).status,409);
});

test('Un client qui renonce après la prise de rendez-vous est entendu : le travail reste à annuler',async()=>{
  const {me,link,site,quote}=await ready(),{token}=await link(),him=visitor(site,token);
  await him.go('sign',signature(await him.enter()));
  const job=await me.write(work({quote:(await quote()).id,price:90000,travel:0,state:'plan'}));assert.equal(job.status,200,job.message);
  assert.equal((await him.go('withdraw',{name:'Cliente'})).status,200);
  const q=await quote();assert.equal(q.refused,'');assert.equal(quoteState(q,day),'dropped');
  // Aucun acompte ne se note plus sur ce devis.
  const advance=await me.advance({action:'take',quote:q.id,day,method:'Carte',amount:1000});assert.equal(advance.status,422);
});

test('Passé le délai, la page ne propose plus de renoncer',async()=>{
  const {link,site}=await ready(),{token}=await link(),him=visitor(site,token);
  await him.go('sign',signature(await him.enter()));
  him.at.now+=20*86_400_000;await him.go('code');
  const seen=await him.go('open',{code:him.code()});
  assert.equal(seen.status,200);assert.equal(seen.withdrawable,false);assert.equal((await him.go('withdraw',{name:'Cliente'})).status,409);
});

test('Un lien demande un devis prêt : en attente, avec l’e-mail du client et l’identité de l’entreprise',async()=>{
  const bare=await ready({},{issuer:null});assert.equal((await bare.link()).status,422);
  const {me,link}=await ready(),nobody={...newPerson(),name:'Sans adresse'};
  await me.write(nobody);const {row}=await me.write(offer({clientId:nobody.id}));
  const answer=await link('open',row.id);assert.equal(answer.status,422);assert.match(answer.message,/adresse e-mail/);
  const past=await ready({date:shift(day,-9),until:shift(day,-1)});assert.equal((await past.link()).status,422);
  const mixed=await ready();assert.equal((await mixed.me.bill({action:'seller',value:{...vat,rev:1}})).status,200);assert.equal((await mixed.link()).status,422);
  assert.equal((await link('open',crypto.randomUUID())).status,422);
});

test('Une entreprise ne crée ni n’annule un lien pour le devis d’une autre',async()=>{
  const {link,site,row}=await ready(),{token}=await link(),near=await shop(seller,site,'voisin@exemple.fr'),{space}=await near.read();
  for(const action of ['open','cancel'])await near.user.call('/api/signing',post({action,quote:row.id},{'X-App-Space':space}));
  assert.equal((await visitor(site,token).go('code')).status,202,'le lien marche toujours');
  assert.deepEqual((await near.read()).invites,[]);
  assert.equal((await site.browser()('/api/signing',post({action:'open',quote:row.id}))).status,401);
});

test('L’accord à distance ne peut pas être écrit par l’artisan',async()=>{
  const {me,row}=await ready();
  const forged={...row,accepted:day,signer:'Client',signature:ink,issuer:seller,buyer:client.name,online:true};
  assert.equal((await me.write(forged)).status,422);
  assert.equal((await me.write({...forged,online:undefined,withdrawn:{at:new Date().toISOString(),name:'Client',mail:client.email}})).status,422);
});

test('La base ne garde ni le lien ni le code, et l’artisan sait qu’un lien est ouvert',async()=>{
  const {me,link,site,row}=await ready(),{token}=await link(),him=visitor(site,token);await him.go('code');
  const all=JSON.stringify(site.sqlite.prepare('SELECT * FROM signings').all());
  assert.ok(!all.includes(token)&&!all.includes(him.code())&&!all.includes(client.email));
  const {invites}=await me.read();assert.equal(invites.length,1);assert.deepEqual(Object.keys(invites[0]).sort(),['created','expires','quote']);assert.equal(invites[0].quote,row.id);
});

test('Un devis effacé, un compte fermé ou une nuit passée ferment le lien',async()=>{
  const gone=await ready(),{token}=await gone.link();
  assert.equal((await gone.me.write(gone.row,true)).status,200);assert.equal(gone.site.count('signings'),0);
  assert.equal((await visitor(gone.site,token).go('code')).status,404);
  const shut=await ready(),{token:other}=await shut.link(),him=visitor(shut.site,other),seen=await him.enter();
  assert.equal((await shut.me.user.closing(true,shut.space)).status,200);
  assert.equal((await him.go('sign',signature(seen))).status,404);
  await shut.site.night(Date.now()+40*86_400_000);assert.equal(shut.site.count('signings'),0);assert.equal(shut.site.count('companies'),0);
});

test('Sans service d’envoi, aucun lien ne se crée',async()=>{
  const {link,site}=await ready();site.post=null;
  const answer=await link();assert.equal(answer.status,503);assert.equal(site.count('signings'),0);
});

test('Une adresse changée après le code ferme la lecture : la preuve garde celle qui a vraiment reçu le code',async()=>{
  const {me,link,site}=await ready(),{token}=await link(),him=visitor(site,token),seen=await him.enter();
  assert.equal((await me.write({...client,rev:1,email:'autre@exemple.fr'})).status,200);
  assert.equal((await him.go('read')).status,401);assert.equal((await him.go('sign',signature(seen))).status,401);
});

test('Un autre site ne peut rien demander à la place du client',async()=>{
  const {link,site}=await ready(),{token}=await link(),call=site.browser();
  for(const headers of [{'X-App-Request':''},{'Sec-Fetch-Site':'cross-site'}])assert.equal((await call('/api/sign',post({token,action:'code'},headers))).status,403);
  assert.equal(site.letters.length,0);
});

test('Après la signature, l’artisan ne peut ni se rétracter à la place de son client, ni lui fermer la page',async()=>{
  const {me,link,site,row,quote}=await ready(),{token}=await link(),her=visitor(site,token);
  assert.equal((await her.go('sign',signature(await her.enter()))).status,200);
  // L'artisan connaît le lien. Il met son adresse sur la fiche du client, puis demande un code.
  assert.equal((await me.write({...client,rev:1,email:'artisan@exemple.fr'})).status,200);
  assert.equal((await her.go('read')).status,200,'la cliente garde sa lecture');
  her.at.now+=2*one;site.letters.length=0;
  const him=visitor(site,token);him.at.now=her.at.now;
  assert.equal((await him.go('code')).status,202);
  assert.deepEqual(site.letters.map(l=>l.to),[client.email],'le code part à l’adresse qui a signé');
  // Une adresse vidée ou un lien annulé ne la privent pas de son droit.
  const now=(await me.read()).rows.find(r=>r.id===client.id);
  assert.equal((await me.write({...now,email:''})).status,200);
  const cancel=await link('cancel',row.id);
  assert.equal(cancel.status,409);assert.match(cancel.message,/signé/);
  her.at.now+=2*one;site.letters.length=0;
  assert.equal((await her.enter()).withdrawable,true);
  assert.equal((await her.go('withdraw',{name:'Cliente de contrôle'})).status,200);
  assert.equal((await quote()).withdrawn.mail,client.email);
  assert.ok(site.letters.some(l=>l.to===client.email&&/rétractation/.test(l.subject)),'l’accusé de réception part chez elle');
});

test('Un lien annulé pendant la réponse du client ne laisse rien passer',async()=>{
  for(const action of ['sign','refuse']){
    const {link,site,quote}=await ready(),{token}=await link(),him=visitor(site,token),seen=await him.enter();
    // L'annulation arrive entre la lecture du lien et l'écriture de la réponse.
    const prepare=site.db.prepare.bind(site.db);
    site.db.prepare=sql=>{if(sql.startsWith('UPDATE records'))site.sqlite.exec('DELETE FROM signings');return prepare(sql)};
    assert.equal((await him.go(action,action==='sign'?signature(seen):{})).status,409,action);
    const q=await quote();assert.deepEqual([q.accepted,q.refused],['',''],action);
  }
});

test('Un tracé ou un nom que le PDF ne sait pas écrire est refusé avant l’accord',async()=>{
  const {link,site,quote}=await ready(),{token}=await link(),him=visitor(site,token),seen=await him.enter();
  for(const more of [{signature:'MLMLMLMLMLMLMLMLMLML'},{signature:'M1L1L1L1L1L1L1L1L1L1'},{signature:'M,L,L,L,L,L,L,L,L,L,L'},{signer:'Paul\u0000 Durand'},{signer:'Paul 🙂'},{signer:'Paul\nDurand'}])
    assert.equal((await him.go('sign',signature(seen,more))).status,422,JSON.stringify(more));
  assert.equal((await quote()).accepted,'');
  assert.equal((await him.go('sign',signature(seen,{signer:'Zoë Łukasz-O’Brien',signature:'M10,10L30,30L50,20M5,5L9,9'}))).status,200);
  assert.equal((await him.go('withdraw',{name:'Paul\nDurand'})).status,422);
});

test('Un devis revenu d’une sauvegarde ne dit pas qu’un code a été envoyé : le serveur ne l’a pas vu',()=>{
  const q=offer({accepted:day,signer:'Client',signature:ink,online:true,proof:{at:new Date().toISOString(),hash:'0'.repeat(64),device:'',ip:'',restored:'',mail:client.email}});
  assert.match(agreementText(q).join(' '),/avec un code envoyé à/);
  assert.doesNotMatch(agreementText({...q,proof:{...q.proof,restored:q.proof.at}}).join(' '),/code envoyé/);
});

test('Le terminal de développement ne montre ni le client, ni le lien, ni le devis',async t=>{
  const log=t.mock.method(console,'log',()=>{}),{link,site}=await ready();
  const show=letterSender({},true);site.post=async(to,letter)=>{site.letters.push({to,...letter});return show(to,letter)};
  const {token}=await link(),him=visitor(site,token);
  await him.go('sign',signature(await him.enter()));await him.go('withdraw',{name:'Cliente de contrôle'});
  const shown=log.mock.calls.map(call=>call.arguments.join(' ')).join('\n');
  assert.ok(shown.includes(him.code()),'le code sert à essayer la page');
  assert.ok(site.letters.length>=5);
  for(const secret of [token,client.email,client.name,client.address,'Cliente','Martin','Salle de bain'])assert.ok(!shown.includes(secret),secret);
});
