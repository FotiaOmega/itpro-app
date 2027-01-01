import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCompany,newService} from '../app/company.ts';
import {indexOf} from '../app/site.ts';
import {newRow} from '../app/kinds.ts';
import {newPerson,newVisit,shift,today} from '../app/model.ts';
import {offers} from '../app/plans.ts';
import {isHoliday} from '../app/dates.ts';
import {bucket,openSite,post} from './support/site.mjs';
import {jpeg} from './support/image.mjs';
import {seller as issuer} from './support/shop.mjs';

// Ce que tout le monde peut ouvrir ou envoyer sans compte : le site, la carte, une demande, un avis, un chantier transmis.
const day=today(),firm={...newCompany(),name:'Martin Plomberie',contact:'Paul Martin',phone:'06 11 22 33 44',email:'contact@martin.fr',address:'1 rue de l’Essai\n68000 Colmar',trade:'plombier',
  modules:[...newCompany().modules,'site','card','network'],services:[{...newService(),label:'Fuite',price:9000}]};
const withSite=(more={},rest={})=>({...firm,...rest,site:{...firm.site,slug:'martin',...more}});
async function shop(profile=withSite(),{legal=true}={}){
  const site=openSite('patron@exemple.fr voisin@exemple.fr'),boss=await site.enter('patron@exemple.fr');
  await boss.company(profile);const {space}=await boss.read();
  if(legal)assert.equal((await boss.send({billing:{action:'seller',value:issuer}},space)).status,200);
  const save=async(row,remove=false)=>{const r=await boss.write(row,space,remove),data=await r.json();assert.equal(r.status,200,data.message);return data.row};
  const ask=async(path,body,who=boss,at=space)=>{const r=await who.call(path,post(body,{'X-App-Space':at}));return {status:r.status,...await r.json()}};
  const web=body=>ask('/api/site',body),publish=(more={})=>web({action:'publish',site:true,card:true,...more});
  const profileTo=async change=>{const {company}=await boss.read(),r=await boss.company(change(company),space);assert.equal(r.status,200,(await r.json()).message)};
  // Un visiteur n'a ni compte, ni session.
  const visitor=(headers={})=>{const call=site.browser();return {call,see:async path=>{const r=await call('/api/public?'+new URLSearchParams(path));return {status:r.status,...await r.json()}},
    ask:async(more={})=>{const r=await call('/api/public',post({a:'martin',name:'Zoé Klein',phone:'0622334455',email:'',city:'Colmar',text:'Fuite sous l’évier',wish:'',part:'',hour:'',urgent:false,via:'site',p:'',check:'ok',...more},headers));return {status:r.status,...await r.json()}}}};
  const rows=kind=>site.sqlite.prepare('SELECT payload FROM records WHERE kind=? ORDER BY rowid').all(kind).map(r=>JSON.parse(r.payload));
  return {site,boss:{...boss,space,save},web,publish,profileTo,visitor,rows,ask,page:(path,more)=>site.page(path,more)};
}

test('Rien n’est public avant d’appuyer sur « Publier », puis la page montre ce qui a été choisi',async()=>{
  const me=await shop();assert.equal((await me.page('/s/martin')).status,404);assert.equal((await me.visitor().see({a:'martin'})).status,404);
  assert.deepEqual(await me.web({action:'see'}),{status:200,slug:'',site:false,card:false,published:0,mark:''});
  const done=await me.publish({card:false});assert.deepEqual([done.status,done.slug,done.site,done.card],[200,'martin',true,false]);assert.match(done.mark,/^[0-9a-f]{64}$/);
  const page=await me.page('/s/martin'),text=await page.text();
  assert.equal(page.status,200);assert.match(page.headers.get('Content-Type'),/^text\/html/);assert.match(text,/<h1>Plombier à Colmar<\/h1>/);assert.ok(text.includes('tel:0611223344'));
  assert.ok(!/<script(?! type="application\/ld)/.test(text));assert.match(page.headers.get('Content-Security-Policy'),/default-src 'none'/);assert.ok(!/script-src/.test(page.headers.get('Content-Security-Policy')));
  assert.equal((await me.page('/c/martin')).status,404,'la carte est fermée');
  // Le profil change : la page en ligne attend une nouvelle publication.
  await me.profileTo(c=>({...c,name:'Autre nom'}));assert.ok(!(await (await me.page('/s/martin')).text()).includes('Autre nom'));
  await me.publish();assert.ok((await (await me.page('/s/martin')).text()).includes('Autre nom'));
  assert.deepEqual(me.site.sqlite.prepare("SELECT action FROM events WHERE action LIKE 'site%'").all().map(e=>e.action),['siteOn','siteOn']);
  const off=await me.web({action:'publish',site:false,card:false});assert.deepEqual([off.site,off.card,off.slug],[false,false,'']);assert.equal((await me.page('/s/martin')).status,404);assert.equal(me.site.count('sites'),0);
});
test('Un site sans mentions légales ne se publie pas. La carte, si',async()=>{
  const me=await shop(withSite(),{legal:false}),no=await me.publish();assert.equal(no.status,422);assert.match(no.message,/informations légales/);
  assert.equal((await me.publish({site:false})).status,200);const card=await me.page('/c/martin'),text=await card.text();
  assert.equal(card.status,200);assert.ok(text.includes('Martin Plomberie')&&text.includes('/demande?a=martin&amp;de=carte')&&text.includes('/c/martin.vcf'));assert.match(card.headers.get('X-Robots-Tag'),/noindex/);
  const file=await me.page('/c/martin.vcf');assert.match(file.headers.get('Content-Type'),/text\/vcard/);assert.match(await file.text(),/TEL;TYPE=WORK,VOICE:0611223344/);
  const empty=await shop(withSite({slug:''}));assert.match((await empty.publish()).message,/adresse/);
});
test('Une adresse déjà prise, réservée ou volée se refuse',async()=>{
  const me=await shop();await me.publish();
  const other=await me.site.enter('voisin@exemple.fr');await other.company(withSite());const {space}=await other.read();await other.send({billing:{action:'seller',value:issuer}},space);
  const taken=await me.ask('/api/site',{action:'publish',site:true,card:true},other,space);assert.equal(taken.status,409);assert.match(taken.message,/déjà prise/);
  const {company}=await other.read();await other.company({...company,site:{...company.site,slug:'demande'}},space);assert.equal((await me.ask('/api/site',{action:'publish',site:true,card:true},other,space)).status,422);
  // Chacun ne publie que sa propre entreprise.
  assert.equal((await me.ask('/api/site',{action:'publish',site:true,card:true},other,me.boss.space)).status,412);
});
test('Un technicien ne publie pas, une petite formule n’a que la carte, et un compte fermé n’a plus de page',async()=>{
  const me=await shop();await me.publish();
  await me.ask('/api/team',{action:'invite',email:'lea@exemple.fr',name:'Léa',role:'terrain',rights:''});const lea=await me.site.enter('lea@exemple.fr'),{invites}=await lea.read();await lea.call('/api/team',post({action:'join',id:invites[0].id}));
  assert.equal((await me.ask('/api/site',{action:'publish',site:true,card:true},lea)).status,422);
  me.site.offers={...offers,open:true};me.site.sqlite.prepare("INSERT INTO subscriptions (company,plan,cycle,status,since,until) SELECT id,'essentiel','month','active',0,9999999999999 FROM companies").run();
  assert.equal((await me.page('/s/martin')).status,404,'la formule ne contient plus le site');assert.equal((await me.page('/c/martin')).status,200);
  assert.equal((await me.publish()).status,402);assert.equal((await me.publish({site:false})).status,200);
  me.site.offers=undefined;await me.publish();await me.boss.closing(true,me.boss.space);assert.equal((await me.page('/s/martin')).status,404);assert.equal((await me.page('/c/martin')).status,404);
  assert.equal((await me.visitor().ask()).status,404);
});
test('Les moteurs de recherche ne voient que les sites publiés, et seulement si l’adresse est ouverte au référencement',async()=>{
  const me=await shop();await me.publish();
  const open=await me.page('/sitemap.xml',{index:true}),text=await open.text();assert.match(text,/<loc>https:\/\/arwetowa\.test\/s\/martin<\/loc>/);
  assert.match(await (await me.page('/robots.txt',{index:true})).text(),/Sitemap: https:\/\/arwetowa\.test\/sitemap\.xml/);
  assert.equal((await me.page('/s/martin',{index:true})).headers.get('X-Robots-Tag'),null);
  // Une version d'essai ne se montre nulle part.
  assert.match((await me.page('/s/martin')).headers.get('X-Robots-Tag'),/noindex/);assert.equal((await me.page('/sitemap.xml')).status,404);assert.match(await (await me.page('/robots.txt')).text(),/Disallow: \/\n/);
  assert.equal(await me.page('/autre'),null);assert.equal((await me.page('/s/Martin%22%3E')).status,404);
});
test('Une demande crée le prospect et la ligne à traiter, et prévient l’artisan',async()=>{
  const me=await shop();await me.publish();const seen=await me.visitor().see({a:'martin'});
  assert.deepEqual([seen.status,seen.name,seen.quote,seen.slots,seen.photos,seen.away,seen.sponsor],[200,'Martin Plomberie',true,null,false,null,false]);assert.ok(!('email' in seen));
  const sent=await me.visitor().ask({email:'zoe@client.fr',wish:shift(day,3),part:'am'});assert.deepEqual([sent.status,sent.wait,sent.drop],[200,false,'']);
  const [who]=me.rows('person'),[ask]=me.rows('ask');
  assert.deepEqual([who.name,who.phone,who.email,who.city,who.prospect,who.origin,who.plan],['Zoé Klein','0622334455','zoe@client.fr','Colmar',true,'Site internet','Particulier']);
  assert.deepEqual([ask.clientId,ask.about,ask.from,ask.via,ask.text,ask.wish,ask.part,ask.done,ask.restored],[who.id,'besoin','client','site','Fuite sous l’évier',shift(day,3),'am','','']);assert.ok(ask.contact.includes('Zoé Klein')&&ask.contact.includes('0622334455'));
  assert.equal(me.rows('deal').length,0,'le module Prospects est éteint');
  const [boss,thanks]=['patron@exemple.fr','zoe@client.fr'].map(to=>me.site.letters.find(l=>l.to===to));
  assert.ok(boss.text.includes('Fuite sous l’évier')&&boss.text.includes('0622334455'));
  // L'accusé ne recopie rien de ce qui a été tapé : le formulaire ne sert pas à écrire à quelqu'un d'autre.
  assert.ok(thanks.text.includes('Martin Plomberie')&&!thanks.text.includes('évier'));assert.equal(thanks.reply,'contact@martin.fr');
  // La fiche écrite passe les règles de l'application, et se traite comme une autre.
  assert.equal((await me.boss.save({...ask,done:day})).done,day);
});
test('Avec le module Prospects, la demande devient aussi une affaire',async()=>{
  const me=await shop({...withSite(),modules:[...firm.modules,'pipeline'],stages:[{id:'premier',label:'À rappeler'}]});await me.publish();await me.visitor().ask();
  const [deal]=me.rows('deal');assert.deepEqual([deal.label,deal.stage,deal.date,deal.clientId],['Fuite sous l’évier','premier',day,me.rows('person')[0].id]);assert.ok((await me.boss.save({...deal,amount:5000})).rev,2);
});
test('Un client déjà connu garde sa fiche, et n’apprend rien de ce qu’elle contient',async()=>{
  const me=await shop(),known=await me.boss.save({...newPerson(),name:'Zoé Klein-Muller',phone:'06.22.33.44.55',notes:'SECRET'});await me.publish();
  const sent=await me.visitor().ask({phone:'+33 6 22 33 44 55',name:'Zoé'});assert.deepEqual([me.rows('person').length,me.rows('ask')[0].clientId],[1,known.id]);assert.ok(!/SECRET|Muller/.test(JSON.stringify(sent)));
  assert.deepEqual([me.rows('person')[0].name,me.rows('person')[0].prospect],['Zoé Klein-Muller',undefined]);
  // Rien ne prouve que c'est bien elle : sa demande ne s'affiche pas dans l'espace du vrai client.
  const {guestView}=await import('../app/portal.ts'),{arrange}=await import('../app/model.ts'),data=await me.boss.read();
  assert.equal(guestView({rows:arrange(data.rows,data.payments),book:data.book,company:data.company,logo:'',client:known.id,day,remote:false}).talks.length,0);
});
test('Une demande incomplète, piégée ou trop fréquente se refuse',async()=>{
  const me=await shop();await me.publish();const v=me.visitor();
  for(const more of [{phone:'',email:''},{name:''},{text:'  '},{email:'pas une adresse'},{phone:'<b>'},{text:'x'.repeat(2001)},{via:'parrain'},{a:'inconnu'},{extra:1},{hour:'09:00'}])assert.ok([404,422].includes((await v.ask(more)).status),JSON.stringify(more).slice(0,60));
  assert.equal(me.rows('ask').length,0);
  me.site.human=async()=>false;assert.equal((await v.ask()).status,403);me.site.human=undefined;
  assert.equal((await me.visitor({'X-App-Request':''}).ask()).status,403,'un autre site ne remplit pas le formulaire');
  for(let i=0;i<3;i++)assert.equal((await v.ask({text:'Demande '+i})).status,200);assert.equal((await v.ask()).status,429,'trois par jour et par personne');
  assert.equal((await v.ask({phone:'0699999999'})).status,200);me.site.sqlite.prepare("UPDATE limits SET count=40 WHERE id LIKE 'demandes:%'").run();
  const full=await v.ask({phone:'0688888888'});assert.equal(full.status,429);assert.match(full.message,/06 11 22 33 44/);
  me.site.pace={limit:async()=>({success:false})};assert.equal((await v.ask({phone:'0677777777'})).status,429);
});
test('Pendant une absence, la demande va sur la liste d’attente et la personne sait quand elle aura une réponse',async()=>{
  const me=await shop();await me.publish();await me.profileTo(c=>({...c,away:{from:shift(day,-1),until:shift(day,4),text:'Congés'}}));
  // L'absence se voit tout de suite, sans republier.
  const page=await (await me.page('/s/martin')).text();assert.ok(page.includes('De retour le')&&page.includes('Congés'));assert.ok((await (await me.page('/c/martin')).text()).includes('De retour le'));
  const v=me.visitor(),seen=await v.see({a:'martin'});assert.equal(seen.away.text,'Congés');assert.match(seen.away.back,/^\d{4}-/);
  const sent=await v.ask({email:'zoe@client.fr',urgent:true});assert.deepEqual([sent.wait,sent.back],[true,seen.away.back]);
  assert.deepEqual([me.rows('ask')[0].wait,me.rows('ask')[0].urgent],[true,true]);const {pretty}=await import('../app/model.ts');
  assert.ok(me.site.letters.find(l=>l.to==='zoe@client.fr').text.includes(pretty(seen.away.back)));
});
test('Réserver un créneau : libre seulement, retenu une seule fois, et à confirmer par l’artisan',async()=>{
  const me=await shop(withSite({shows:['services','hours','booking'],booking:{minutes:60,notice:0,days:14}}));await me.publish();
  const v=me.visitor(),{slots}=await v.see({a:'martin'}),{date,times}=slots.find(s=>s.date>day);assert.ok(!isHoliday(date)&&indexOf(date)<5);
  const first=await v.ask({wish:date,hour:times[0]});assert.deepEqual([first.status,first.booked],[200,true]);
  const [ask]=me.rows('ask');assert.deepEqual([ask.wish,ask.hour,ask.minutes],[date,times[0],60]);assert.equal(me.rows('visit').length,0,'l’artisan confirme lui-même');
  const again=await v.ask({wish:date,hour:times[0],phone:'0633445566'});assert.equal(again.status,409);assert.match(again.message,/créneau/);assert.equal(me.rows('person').length,1,'rien n’est créé à moitié');
  assert.ok(!(await v.see({a:'martin'})).slots.find(s=>s.date===date)?.times.includes(times[0]));
  assert.equal((await v.ask({wish:date,hour:'03:00',phone:'0633445566'})).status,409);
  // Un travail déjà prévu prend aussi sa place, et la réponse ne dit pas pourquoi.
  const job=await me.boss.save({...newVisit(date),clientId:me.rows('person')[0].id,label:'SECRET-CHANTIER',time:'14:00',minutes:120});
  const next=await v.see({a:'martin'}),afternoon=next.slots.find(s=>s.date===date).times.filter(t=>t>='13:00');assert.deepEqual(afternoon,['16:00','16:30','17:00']);assert.ok(!JSON.stringify(next).includes('SECRET')&&job.rev);
});
test('Joindre des photos à sa demande, quand leur rangement est ouvert',async()=>{
  const me=await shop();await me.publish();const v=me.visitor();
  const push=(t,id=crypto.randomUUID(),bytes=[jpeg,jpeg])=>v.call('/api/public?'+new URLSearchParams({t,id,mini:String(jpeg.length)}),{method:'POST',body:new Blob(bytes),headers:{'Content-Type':'image/jpeg','X-App-Request':'manager'}}).then(r=>r.status);
  assert.equal((await v.ask()).drop,'','fermé');Object.assign(me.site,bucket());
  assert.equal((await v.see({a:'martin'})).photos,true);const {drop}=await v.ask({phone:'0633445566'});assert.match(drop,/^[A-Za-z0-9_-]{32}$/);
  assert.equal(await push('x'.repeat(32)),404);assert.equal(await push(drop,crypto.randomUUID(),[new Uint8Array([1,2,3]),jpeg]),422,'ce n’est pas une photo');
  for(let i=0;i<2;i++)assert.equal(await push(drop),200);
  // L'identifiant vient de la demande, et celui d'une photo publiée se lit dans la page du site : elle ne se remplace pas pour autant.
  const [known]=me.site.photos.keys(),mine=known.replace('.mini','').split('/')[1],puts=me.site.store.puts;assert.equal(await push(drop,mine),409);assert.equal(me.site.store.puts,puts,'rien ne s’écrit par-dessus');
  assert.equal(await push(drop),404,'quatre essais');
  const ask=me.rows('ask').at(-1);assert.equal(ask.shots.length,2);assert.equal(ask.rev,3);
  // L'artisan la voit, un technicien et un autre visiteur non.
  const see=who=>who.call('/api/photos?id='+ask.shots[0]).then(r=>r.status);assert.equal(await see(me.boss),200);assert.equal(await see(v),401);
  assert.equal((await me.boss.save({...ask,done:day})).done,day);
  // Le prospect effacé emporte sa demande, ses photos, puis leurs images la nuit suivante.
  await me.boss.save(me.rows('person').at(-1),true);assert.equal(me.rows('photo').length,0);await me.site.nightPhotos(Date.now()+7_200_000);assert.equal(me.site.photos.size,0);
});
test('Donner son avis : un seul par travail, par le vrai client, publié tel quel et daté',async()=>{
  const me=await shop(),alice=await me.boss.save({...newPerson(),name:'Alice Muller',email:'alice@client.fr'}),job=await me.boss.save({...newVisit(day,alice.id),label:'Chauffe-eau',state:'fini',work:'Remplacé.'}),plan=await me.boss.save({...newVisit(shift(day,2),alice.id),label:'Suite'});
  await me.publish();const invite=visit=>me.ask('/api/portal',{action:'review',visit});
  assert.equal((await invite(plan.id)).status,422,'pas avant la fin du travail');const {token,status}=await invite(job.id);assert.equal(status,200);
  const give=async(body,t=token)=>{const r=await me.site.browser()('/api/review',post({token:t,...body}));return {status:r.status,...await r.json()}};
  const seen=await give({action:'open'});assert.deepEqual([seen.firm.name,seen.job.label,seen.review],['Martin Plomberie','Chauffe-eau',null]);assert.ok(!JSON.stringify(seen).includes('alice@'));
  assert.equal((await give({action:'open'},'x'.repeat(32))).status,404);
  for(const bad of [{stars:0},{stars:6},{stars:4.5},{name:''},{text:'x'.repeat(1501)}])assert.equal((await give({action:'give',stars:2,text:'Travail bâclé',name:'Alice M.',...bad})).status,422);
  assert.equal((await give({action:'give',stars:2,text:'Travail bâclé',name:'Alice M.'})).status,200);
  let [review]=me.rows('review');assert.deepEqual([review.stars,review.clientId,review.visitId,review.date,review.motive,review.restored],[2,alice.id,job.id,day,'','']);
  const page=async()=>(await (await me.page('/s/martin')).text()).replace(/\u00a0/g,' ');assert.ok((await page()).includes('Travail bâclé'),'un mauvais avis paraît aussi');
  // Le client peut corriger le sien. L'artisan répond, sans toucher à l'avis.
  assert.equal((await give({action:'give',stars:4,text:'Repris, tout va bien',name:'Alice M.'})).status,200);[review]=me.rows('review');assert.deepEqual([me.rows('review').length,review.stars,review.edited],[1,4,day]);
  const answered=await me.boss.save({...review,reply:'Merci Alice'});assert.ok((await page()).includes('Merci Alice'));
  assert.equal((await me.boss.write({...answered,stars:5},me.boss.space)).status,409);assert.equal((await me.boss.write({...answered,text:'Parfait'},me.boss.space)).status,409);
  // Un avis fabriqué par l'artisan, ou revenu d'une sauvegarde, ne paraît pas.
  const fake=await me.boss.save(newRow('review',{clientId:alice.id,stars:5,text:'FAUX-AVIS',name:'Moi',date:day,at:new Date().toISOString()}));assert.ok(fake.restored);assert.ok(!(await page()).includes('FAUX-AVIS'));
});
test('Retirer un avis demande un motif, et son auteur le reçoit',async()=>{
  const me=await shop(),alice=await me.boss.save({...newPerson(),name:'Alice',email:'alice@client.fr'}),job=await me.boss.save({...newVisit(day,alice.id),label:'Fuite',state:'fini'});await me.publish();
  const {token}=await me.ask('/api/portal',{action:'review',visit:job.id});await me.site.browser()('/api/review',post({token,action:'give',stars:1,text:'INJURE',name:'A.'}));
  const [review]=me.rows('review');assert.equal((await me.boss.write({...review,motive:'injure'},me.boss.space)).status,409,'le motif passe par le geste qui prévient');
  const before=me.site.letters.length,done=await me.ask('/api/portal',{action:'hide',review:review.id,motive:'injure'});assert.deepEqual([done.status,done.sent],[200,true]);
  assert.deepEqual([me.rows('review')[0].motive,me.rows('review')[0].removed],['injure',day]);const [letter]=me.site.letters.slice(before);assert.equal(letter.to,'alice@client.fr');assert.match(letter.text,/injurieux/);
  const page=await (await me.page('/s/martin')).text();assert.ok(!page.includes('INJURE'));assert.ok(page.includes('1 avis retiré'));
  assert.equal((await me.ask('/api/portal',{action:'hide',review:review.id,motive:'mauvais'})).status,422,'une mauvaise note n’est pas un motif');
});
test('Un vrai avis ne s’efface pas d’une fiche. Si son auteur le demande, ses mots partent et il en est prévenu',async()=>{
  const me=await shop(),alice=await me.boss.save({...newPerson(),name:'Alice',email:'alice@client.fr'}),job=await me.boss.save({...newVisit(day,alice.id),label:'Fuite',state:'fini'});await me.publish();
  const {token}=await me.ask('/api/portal',{action:'review',visit:job.id});await me.site.browser()('/api/review',post({token,action:'give',stars:1,text:'Travail bâclé',name:'Alice M.'}));
  const [review]=me.rows('review');assert.equal((await me.boss.write(review,me.boss.space,true)).status,409);assert.equal(me.rows('review').length,1);
  // Celui qui vient d'une sauvegarde ne prouve rien et ne paraît nulle part : il s'efface.
  const old=await me.boss.save(newRow('review',{clientId:alice.id,stars:5,text:'Ancien',name:'A.',date:day,at:new Date().toISOString()}));assert.equal((await me.boss.write(old,me.boss.space,true)).status,200);
  const before=me.site.letters.length;assert.equal((await me.ask('/api/portal',{action:'hide',review:review.id,motive:'auteur'})).status,200);
  const [gone]=me.rows('review');assert.deepEqual([gone.motive,gone.text,gone.name,gone.stars],['auteur','','',1]);const [letter]=me.site.letters.slice(before);assert.match(letter.text,/Vous aviez demandé/);
  assert.ok((await (await me.page('/s/martin')).text()).includes('1 avis retiré'));
});
test('Le parrainage : un lien personnel après quatre ou cinq étoiles, jamais avant, et le filleul est suivi',async()=>{
  const me=await shop({...withSite(),referral:{on:true,gift:'20 € sur votre prochain entretien'}});await me.publish();
  const invite=async(name,stars,more={})=>{const p=await me.boss.save({...newPerson(),name,email:name.toLowerCase()+'@client.fr',...more}),v=await me.boss.save({...newVisit(day,p.id),label:'Fuite',state:'fini'}),{token}=await me.ask('/api/portal',{action:'review',visit:v.id});
    const open=await (await me.site.browser()('/api/review',post({token,action:'open'}))).text();assert.ok(!/20 €|parrain/i.test(open),'rien n’est promis avant l’avis');
    await me.site.browser()('/api/review',post({token,action:'give',stars,text:'',name}));return p};
  await invite('Bob',3);await invite('Carl',5,{quiet:true});assert.ok(!me.site.letters.some(l=>/recommand/i.test(l.subject)));
  const alice=await invite('Alice',5),letter=me.site.letters.at(-1);assert.equal(letter.to,'alice@client.fr');assert.ok(letter.text.includes('20 € sur votre prochain entretien')&&/ne plus recevoir/i.test(letter.text));
  const token=letter.text.match(/[?&]p=([A-Za-z0-9_-]{32})/)[1],v=me.visitor(),seen=await v.see({a:'martin',p:token});assert.equal(seen.sponsor,true);assert.ok(!JSON.stringify(seen).includes('Alice'));
  assert.equal((await v.ask({p:token})).status,200);const ask=me.rows('ask').at(-1),friend=me.rows('person').at(-1);assert.deepEqual([ask.via,ask.sponsorId,friend.origin],['parrain',alice.id,'Parrainage']);
  assert.equal((await v.ask({p:'x'.repeat(32),phone:'0644556677'})).status,200,'un lien inconnu n’empêche pas la demande');assert.equal(me.rows('ask').at(-1).via,'site');
});
test('Passer un chantier à un confrère : l’accord du client, puis ses coordonnées seulement à qui le prend',async()=>{
  const me=await shop(),alice=await me.boss.save({...newPerson(),name:'Alice Muller',phone:'0611111111',street:'2 rue du Port',city:'68300 Saint-Louis',notes:'SECRET'}),mate=await me.boss.save(newRow('mate',{label:'Élec Horizon',job:'Électricien',mail:'elec@horizon.fr'}));
  const make=(more={})=>me.ask('/api/relay',{action:'make',client:alice.id,mate:mate.id,need:'Tableau à refaire',agreed:true,shots:[],...more});
  assert.equal((await make({agreed:false})).status,422);const {status,token}=await make();assert.equal(status,200);
  const door=async(body,who=me.site.browser())=>{const r=await who('/api/relay',post({token,...body}));return {status:r.status,...await r.json()}};
  const seen=await door({action:'open'});assert.deepEqual([seen.from.name,seen.need,seen.city,seen.contact,seen.state],['Martin Plomberie','Tableau à refaire','68300 Saint-Louis',null,'envoye']);assert.ok(!/Alice|0611111111|rue du Port|SECRET/.test(JSON.stringify(seen)));
  const taken=await door({action:'take'});assert.deepEqual([taken.contact.name,taken.contact.phone,taken.contact.street,taken.state],['Alice Muller','0611111111','2 rue du Port','pris']);assert.ok(!JSON.stringify(taken).includes('SECRET'));
  assert.deepEqual([me.rows('relay')[0].state,me.rows('relay')[0].answered],['pris',day]);assert.ok(me.site.letters.at(-1).to==='patron@exemple.fr'&&/Élec Horizon/.test(me.site.letters.at(-1).text));
  // Le confrère a Arwetowa : il range le chantier chez lui, une seule fois.
  const other=await me.site.enter('voisin@exemple.fr');await other.company({...firm,name:'Élec Horizon',trade:'electricien'});const {space}=await other.read();
  assert.equal((await me.ask('/api/relay',{action:'keep',token},other,space)).status,200);assert.equal((await me.ask('/api/relay',{action:'keep',token},other,space)).status,409);
  const mine=(await other.read()).rows;assert.deepEqual(mine.map(r=>r.kind).sort(),['ask','person']);assert.deepEqual([mine.find(r=>r.kind==='person').name,mine.find(r=>r.kind==='person').origin,mine.find(r=>r.kind==='ask').via],['Alice Muller','Confrère','confrere']);
  // Refuser ferme le lien. Reprendre le chantier aussi.
  const second=await make({need:'Autre'}),no=await door({token:second.token,action:'refuse'});assert.deepEqual([no.state,no.contact],['refuse',null]);assert.equal((await door({token:second.token,action:'take'})).status,409);
  const third=await make({need:'Encore'}),row=me.rows('relay').at(-1);assert.equal((await me.ask('/api/relay',{action:'back',relay:row.id})).status,200);assert.equal((await door({token:third.token,action:'open'})).status,404);
});
test('Le confrère voit les photos du besoin, celles-là seulement, et plus après un refus',async()=>{
  const me=await shop();Object.assign(me.site,bucket());await me.publish();const v=me.visitor(),{drop}=await v.ask(),push=id=>v.call('/api/public?'+new URLSearchParams({t:drop,id,mini:String(jpeg.length)}),{method:'POST',body:new Blob([jpeg,jpeg]),headers:{'Content-Type':'image/jpeg','X-App-Request':'manager'}});
  for(let i=0;i<2;i++)assert.equal((await push(crypto.randomUUID())).status,200);
  const [ask]=me.rows('ask'),make=(more={})=>me.ask('/api/relay',{action:'make',client:ask.clientId,mate:'',need:'Fuite',agreed:true,shots:[ask.shots[0]],...more}),door=async body=>me.site.browser()('/api/relay',post(body));
  const {token}=await make(),seen=await (await door({action:'open',token})).json();assert.equal(seen.photos,1);assert.ok(!JSON.stringify(seen).includes(ask.shots[0]),'l’identifiant reste chez l’artisan');
  const photo=await door({action:'photo',token,n:0});assert.equal(photo.status,200);assert.equal(photo.headers.get('Content-Type'),'image/jpeg');assert.match(photo.headers.get('Cache-Control'),/no-store/);assert.deepEqual(new Uint8Array(await photo.arrayBuffer()),new Uint8Array(jpeg));
  assert.equal((await door({action:'photo',token,n:1})).status,404,'la seconde photo n’a pas été transmise');assert.equal((await door({action:'photo',token:'x'.repeat(32),n:0})).status,404);assert.equal((await door({action:'photo',token,n:-1})).status,401,'une demande mal formée ne dit rien du lien');
  await door({action:'refuse',token});assert.equal((await door({action:'photo',token,n:0})).status,404);
  // Une photo d'un autre client ne part pas avec ce chantier.
  const {drop:second}=await v.ask({phone:'0699999999',name:'Yves'}),theirs=crypto.randomUUID();await v.call('/api/public?'+new URLSearchParams({t:second,id:theirs,mini:String(jpeg.length)}),{method:'POST',body:new Blob([jpeg,jpeg]),headers:{'Content-Type':'image/jpeg','X-App-Request':'manager'}});
  assert.equal((await make({shots:[theirs]})).status,422);assert.equal(me.rows('relay').length,1);
});
test('Sans contrôle anti-robot réglé, le formulaire reste fermé et le dit',async()=>{
  const me=await shop();await me.publish();me.site.robot=null;assert.equal((await me.visitor().see({a:'martin'})).open,false);assert.equal((await me.visitor().ask()).status,503);assert.equal(me.rows('ask').length,0);
});
test('Deux fiches au même téléphone : aucune n’est choisie au hasard, une nouvelle s’ouvre',async()=>{
  const me=await shop();for(const name of ['Zoé Klein','Paul Klein'])await me.boss.save({...newPerson(),name,phone:'0622334455'});await me.publish();
  assert.equal((await me.visitor().ask()).status,200);assert.equal(me.rows('person').length,3);assert.equal(me.rows('ask')[0].clientId,me.rows('person')[2].id);
});
test('Les e-mails du formulaire ne se multiplient pas : dix par jour à l’artisan, trois fois plus en urgence, un seul accusé par adresse',async()=>{
  const me=await shop();await me.publish();const v=me.visitor(),to=who=>me.site.letters.filter(l=>l.to===who).length;
  await v.ask({email:'zoe@client.fr'});await v.ask({email:'ZOE@client.fr',phone:'0633445566'});assert.deepEqual([to('zoe@client.fr')+to('ZOE@client.fr'),to('patron@exemple.fr')],[1,2]);
  me.site.sqlite.prepare("UPDATE limits SET count=10 WHERE id LIKE 'nouvelles:%'").run();await v.ask({phone:'0644556677'});assert.equal(to('patron@exemple.fr'),2,'la demande l’attend sur son accueil');assert.equal(me.rows('ask').length,3);
  await v.ask({phone:'0655667788',urgent:true});assert.equal(to('patron@exemple.fr'),3);me.site.sqlite.prepare("UPDATE limits SET count=30 WHERE id LIKE 'nouvelles:%'").run();await v.ask({phone:'0666778899',urgent:true});assert.equal(to('patron@exemple.fr'),3);
});
test('Deux visiteurs prennent le même créneau au même instant : le second lit qu’il est pris, et rien ne s’écrit à moitié',async()=>{
  const me=await shop(withSite({shows:['services','hours','booking'],booking:{minutes:60,notice:0,days:14}}));await me.publish();const v=me.visitor(),{slots}=await v.see({a:'martin'}),{date,times}=slots.find(s=>s.date>day),{prepare}=me.site.db;let once=true;
  // L'autre demande arrive après le calcul des créneaux, juste avant l'écriture.
  me.site.db.prepare=sql=>{if(once&&/^INSERT INTO records .*AND \(SELECT COUNT/.test(sql)){once=false;const {results:[{id}]}={results:me.site.sqlite.prepare("SELECT id FROM companies").all()},other=newRow('ask',{clientId:'',about:'besoin',from:'client',wish:date,hour:times[0],minutes:60,text:'x',date:day});me.site.sqlite.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) VALUES (?,?,'ask',NULL,1,?)").run(id,other.id,JSON.stringify(other))}return prepare(sql)};
  const sent=await v.ask({wish:date,hour:times[0]});assert.equal(sent.status,409);assert.match(sent.message,/vient d’être pris/);assert.equal(me.rows('person').length,0);assert.equal(me.rows('ask').length,1);
});
test('Un avis retiré ne revient pas par une correction, et celui que l’artisan a écrit ne prend pas la place du vrai',async()=>{
  const me=await shop(),alice=await me.boss.save({...newPerson(),name:'Alice'}),job=await me.boss.save({...newVisit(day,alice.id),label:'Fuite',state:'fini'});await me.publish();
  await me.boss.save(newRow('review',{clientId:alice.id,visitId:job.id,stars:5,text:'FAUX',name:'Moi',date:day,at:new Date().toISOString()}));
  const {token}=await me.ask('/api/portal',{action:'review',visit:job.id}),give=async body=>{const r=await me.site.browser()('/api/review',post({token,...body}));return {status:r.status,...await r.json()}};
  assert.equal((await give({action:'open'})).review,null);assert.equal((await give({action:'give',stars:2,text:'Vrai',name:'A.'})).status,200);const real=me.rows('review').find(r=>r.text==='Vrai');
  assert.equal((await me.ask('/api/portal',{action:'hide',review:real.id,motive:'hors'})).status,200);const again=await give({action:'give',stars:1,text:'Encore',name:'A.'});assert.equal(again.status,409);assert.equal((await give({action:'open'})).review.hidden,true);
  assert.deepEqual(me.rows('review').map(r=>r.text).sort(),['FAUX','Vrai']);
});
test('Un avis ne se donne plus quand la formule n’a plus de site, et disparaît du site au bout de trois ans',async()=>{
  const me=await shop(),alice=await me.boss.save({...newPerson(),name:'Alice'}),job=await me.boss.save({...newVisit(day,alice.id),label:'Fuite',state:'fini'});await me.publish();const {token}=await me.ask('/api/portal',{action:'review',visit:job.id});
  const give=async body=>(await me.site.browser()('/api/review',post({token,...body}))).status;assert.equal(await give({action:'give',stars:4,text:'BON-TRAVAIL',name:'A.'}),200);const page=async()=>(await (await me.page('/s/martin')).text()).includes('BON-TRAVAIL');assert.equal(await page(),true);
  const [review]=me.rows('review'),dated=days=>me.site.sqlite.prepare('UPDATE records SET payload=? WHERE id=?').run(JSON.stringify({...review,at:new Date(Date.now()-days*864e5).toISOString()}),review.id);dated(1090);assert.equal(await page(),true);dated(1100);assert.equal(await page(),false);
  me.site.offers={...offers,open:true};me.site.sqlite.prepare("INSERT INTO subscriptions (company,plan,cycle,status,since,until) SELECT id,'essentiel','month','active',0,9999999999999 FROM companies").run();assert.equal(await give({action:'open'}),404);
});
test('Un module éteint ferme la page qui va avec',async()=>{
  const me=await shop();await me.publish();const status=async path=>(await me.page(path)).status;assert.deepEqual([await status('/s/martin'),await status('/c/martin')],[200,200]);
  await me.profileTo(c=>({...c,modules:c.modules.filter(m=>m!=='site')}));assert.deepEqual([await status('/s/martin'),await status('/c/martin')],[404,200]);
  await me.profileTo(c=>({...c,modules:c.modules.filter(m=>m!=='card')}));assert.deepEqual([await status('/s/martin'),await status('/c/martin')],[404,404]);
});
test('Un seul lien de parrainage par client, et celui d’une autre entreprise ne compte pas ici',async()=>{
  const me=await shop({...withSite(),referral:{on:true,gift:''}});await me.publish();const alice=await me.boss.save({...newPerson(),name:'Alice',email:'alice@client.fr'}),sent=()=>me.site.letters.filter(l=>/Recommander/.test(l.subject));
  for(const label of ['Fuite','Chauffe-eau']){const v=await me.boss.save({...newVisit(day,alice.id),label,state:'fini'}),{token}=await me.ask('/api/portal',{action:'review',visit:v.id});await me.site.browser()('/api/review',post({token,action:'give',stars:5,text:'',name:'A.'}))}
  assert.equal(sent().length,1);const token=sent()[0].text.match(/[?&]p=([A-Za-z0-9_-]{32})/)[1];
  // Le même lien, présenté à une autre entreprise.
  const other=await me.site.enter('voisin@exemple.fr');await other.company({...withSite({slug:'durand'}),name:'Durand'});const {space}=await other.read();await other.send({billing:{action:'seller',value:issuer}},space);await me.ask('/api/site',{action:'publish',site:true,card:true},other,space);
  const v=me.visitor();assert.equal((await v.see({a:'durand',p:token})).sponsor,false);assert.equal((await v.ask({a:'durand',p:token})).status,200);assert.deepEqual([me.rows('ask').at(-1).via,me.rows('ask').at(-1).sponsorId,me.rows('person').at(-1).origin],['site','','Site internet']);
});
test('Un chantier transmis : chaque geste une seule fois, dans l’ordre, et jamais par un technicien',async()=>{
  const me=await shop(),alice=await me.boss.save({...newPerson(),name:'Alice',phone:'0611111111'}),make=(who,space)=>me.ask('/api/relay',{action:'make',client:alice.id,mate:'',need:'Tableau',agreed:true,shots:[]},who,space),door=async body=>{const r=await me.site.browser()('/api/relay',post(body));return {status:r.status,...await r.json()}};
  const other=await me.site.enter('voisin@exemple.fr');await other.company({...firm,name:'Élec Horizon'});const {space}=await other.read(),keep=token=>me.ask('/api/relay',{action:'keep',token},other,space);
  const {token}=await make();assert.equal((await keep(token)).status,404,'pas encore pris');await door({action:'refuse',token});const twice=await door({action:'take',token});assert.equal(twice.status,409);assert.match(twice.message,/déjà répondu/);assert.equal((await keep(token)).status,404);
  // Même si le lien vivait encore, un chantier repris ne se montre plus.
  const again=await make();me.site.sqlite.prepare("UPDATE records SET payload=json_set(payload,'$.state','repris') WHERE kind='relay'").run();assert.equal((await door({action:'open',token:again.token})).status,404);
  await me.ask('/api/team',{action:'invite',email:'lea@exemple.fr',name:'Léa',role:'terrain',rights:''});const lea=await me.site.enter('lea@exemple.fr'),{invites}=await lea.read();await lea.call('/api/team',post({action:'join',id:invites[0].id}));const count=me.rows('relay').length;
  assert.equal((await make(lea,me.boss.space)).status,422);assert.equal(me.rows('relay').length,count);
  // Un technicien ne range pas non plus un client dans les fiches de son entreprise.
  const taken=await make();await door({action:'take',token:taken.token});const tom=await (async()=>{await me.ask('/api/team',{action:'invite',email:'tom@exemple.fr',name:'Tom',role:'terrain',rights:''},other,space);const t=await me.site.enter('tom@exemple.fr'),{invites}=await t.read();await t.call('/api/team',post({action:'join',id:invites[0].id}));return t})();
  assert.equal((await me.ask('/api/relay',{action:'keep',token:taken.token},tom,space)).status,422);assert.equal((await keep(taken.token)).status,200);
});


test('Une demande faite en allemand garde la langue de la personne, si l’entreprise la propose',async()=>{
  const me=await shop({...withSite(),tongues:['de']});await me.publish();
  const seen=await me.visitor().see({a:'martin'});assert.deepEqual(seen.speaks,{tongues:['de'],lang:''});
  assert.equal((await me.visitor().ask({name:'Anna Vogel',email:'anna@exemple.de',lang:'de'})).status,200);
  const [person]=me.site.sqlite.prepare("SELECT payload FROM records WHERE kind='person'").all().map(r=>JSON.parse(r.payload)).filter(p=>p.name==='Anna Vogel');assert.equal(person.lang,'de');
  const thanks=me.site.letters.find(l=>l.to==='anna@exemple.de');assert.match(thanks.subject,/hat Ihre Anfrage erhalten/);assert.match(thanks.text,/Vielen Dank für Ihre Anfrage/);assert.match(thanks.text,/Merci pour votre demande/);
  // Une langue que l'entreprise ne propose pas ne se garde pas, et ne bloque pas la demande.
  assert.equal((await me.visitor().ask({name:'John Smith',phone:'0700000001',email:'john@exemple.com',lang:'en'})).status,200);
  assert.equal(me.site.sqlite.prepare("SELECT payload FROM records WHERE kind='person'").all().map(r=>JSON.parse(r.payload)).find(p=>p.name==='John Smith').lang,undefined);assert.doesNotMatch(me.site.letters.find(l=>l.to==='john@exemple.com').text,/Thank you/);
  assert.equal((await me.visitor().ask({name:'X Y',email:'x@exemple.com',lang:'es'})).status,422);
});
