import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCompany,newService} from '../app/company.ts';
import {newRow} from '../app/kinds.ts';
import {newDevice,newExpense,newPerson,newTask,newVisit,today} from '../app/model.ts';
import {may,mayRead,mayWrite,optionsOf,roleIds,roleNames} from '../app/roles.ts';
import {teamRequest} from '../lib/team-service.ts';
import {openSite,post} from './support/site.mjs';

const day='2027-03-10',firm={...newCompany(),name:'Martin Plomberie',contact:'Paul Martin',phone:'0600000000',email:'paul@exemple.fr',address:'1 rue de l’Essai',trade:'plombier',travel:2500,services:[{...newService(),label:'Fuite',price:9000}],pay:{basis:'takings',rate:22}};
// Un patron et ceux qu'il invite. La liste d'accès ne contient que lui : une invitation suffit aux autres.
async function crew(...people){
  const site=openSite('patron@exemple.fr'),boss=await site.enter('patron@exemple.fr');
  await boss.company(firm);const {space}=await boss.read(),team=(user,body)=>user.call('/api/team',post(body,{'X-App-Space':space})).then(async r=>({status:r.status,...await r.json()}));
  const members={};
  for(const [name,role,rights] of people){
    const email=name.toLowerCase()+'@exemple.fr',made=await team(boss,{action:'invite',email,name,role,rights:rights??''});assert.equal(made.status,200,made.message);
    const user=await site.enter(email),{invites}=await user.read();assert.equal((await user.call('/api/team',post({action:'join',id:invites[0].id}))).status,200);
    const seen=await user.read();members[name]={...user,id:seen.me.id,space,write:(row,remove=false)=>user.write(row,space,remove).then(async r=>({status:r.status,...await r.json()})),team:body=>team(user,body)};
  }
  const saved=async(row,remove=false)=>{const r=await boss.write(row,space,remove),data=await r.json();assert.equal(r.status,200,data.message);return data.row};
  return {site,space,boss:{...boss,id:(await boss.read()).me.id,saved,write:(row,remove=false)=>boss.write(row,space,remove).then(async r=>({status:r.status,...await r.json()})),team:body=>team(boss,body)},...members};
}
const client=name=>({...newPerson(),name}),job=(who,label,more={})=>({...newVisit(day,who.id),label,price:30000,travel:2500,parts:4000,...more});

test('Cinq rôles, et aucun droit de plus que ce que chacun annonce',()=>{
  assert.deepEqual(roleIds,['gerant','responsable','bureau','terrain','comptable']);assert.deepEqual(Object.values(roleNames),['Administrateur','Responsable','Secrétaire','Technicien','Comptable']);
  const rights=['money','books','profile','backup','agree','plan','close','team','everything'],given=role=>rights.filter(r=>may(role,r));
  assert.deepEqual(given('gerant'),rights);assert.deepEqual(given('responsable'),['money','books','profile','team','everything']);assert.deepEqual(given('bureau'),['money','books','everything']);assert.deepEqual(given('terrain'),[]);assert.deepEqual(given('comptable'),['books','everything']);
  for(const kind of ['person','quote','visit','expense','device','task','deal','item','stint'])assert.equal(mayWrite('comptable',kind),false,'le comptable ne modifie rien : '+kind);
  assert.deepEqual(['person','quote','visit','expense'].map(k=>mayRead('comptable',k)),[true,true,true,true]);
});
test('Une permission choisie s’ajoute ou s’enlève, sans jamais ouvrir le compte lui-même',()=>{
  assert.deepEqual([may('terrain+books','books'),may('terrain+books','money'),may('terrain+money','books'),may('bureau-money','money'),may('bureau-money','books'),may('bureau-books','money')],[true,false,true,false,true,false]);
  assert.deepEqual([mayWrite('bureau+erase','person',true),mayWrite('bureau','person',true),mayWrite('gerant-erase','person',true),mayWrite('comptable+erase','person',true)],[true,false,false,false]);
  for(const right of ['backup','agree','plan','close','team'])assert.equal(may('terrain+'+right,right),false,right+' ne se donne pas');
  assert.equal(may('gerant-close','close'),true);assert.equal(may('+money','money'),false);assert.equal(may('terrain+toString','toString'),false);
  assert.deepEqual(optionsOf('bureau').map(o=>[o.id,o.on]),[['books',true],['money',true],['everything',true],['profile',false],['erase',false]]);
});
test('Une personne invitée entre avec son adresse, une seule fois, et dans cette entreprise seulement',async()=>{
  const {site,boss,space}=await crew(),made=await boss.team({action:'invite',email:' Lea@Exemple.FR ',name:'Léa',role:'terrain',rights:''});
  assert.equal(made.status,200);assert.equal(made.invites[0].email,'lea@exemple.fr');
  // Un inconnu demande un code : la réponse est la même, et rien ne part.
  const other=site.browser();assert.equal((await other('/api/login/code',post({email:'inconnu@exemple.fr'}))).status,202);assert.ok(!site.mail.has('inconnu@exemple.fr'));
  const lea=await site.enter('lea@exemple.fr'),waiting=await lea.read();assert.deepEqual([waiting.setup,waiting.invites.map(i=>[i.company,i.role])],[true,[['Martin Plomberie','terrain']]]);
  assert.equal((await lea.call('/api/team',post({action:'join',id:crypto.randomUUID()}))).status,422,'un autre numéro n’ouvre rien');
  assert.equal((await lea.call('/api/team',post({action:'join',id:waiting.invites[0].id}))).status,200);
  const seen=await lea.read();assert.deepEqual([seen.me.name,seen.me.role,seen.company.name],['Léa','terrain','Martin Plomberie']);
  assert.equal((await lea.call('/api/team',post({action:'join',id:waiting.invites[0].id}))).status,422,'l’invitation a servi');
  assert.equal((await lea.company({...firm,rev:0})).status,409,'une personne n’a qu’une entreprise');
  assert.deepEqual((await boss.team({action:'see'})).members.map(m=>[m.name,m.role]),[['Paul Martin','gerant'],['Léa','terrain']]);
  assert.equal(space.length,64);
});
test('Une invitation expire, s’annule, se refuse, et ne dit rien de l’autre entreprise',async()=>{
  const {site,boss}=await crew();
  const {invites:[first]}=await boss.team({action:'invite',email:'lea@exemple.fr',name:'Léa',role:'terrain',rights:''});
  assert.equal((await boss.team({action:'invite',email:'lea@exemple.fr',name:'Léa B.',role:'bureau',rights:''})).invites.length,1,'une seule invitation par adresse : la dernière compte');
  assert.equal((await boss.team({action:'cancel',id:first.id})).status,200);
  const {invites}=await boss.team({action:'invite',email:'lea@exemple.fr',name:'Léa',role:'terrain',rights:''});site.now=()=>Date.now()+15*864e5;
  const late=site.browser();await late('/api/login/code',post({email:'lea@exemple.fr'}));assert.ok(!site.mail.has('lea@exemple.fr'),'quatorze jours plus tard, elle ne vaut plus rien');
  assert.deepEqual((await boss.team({action:'see'})).invites,[]);assert.ok(invites[0].id);
  // Deux minutes de plus : un code par minute et par adresse, même ici.
  site.now=()=>Date.now()+15*864e5+2*60_000;
  await boss.team({action:'invite',email:'lea@exemple.fr',name:'Léa',role:'terrain',rights:''});const lea=await site.enter('lea@exemple.fr'),{invites:[mine]}=await lea.read();
  assert.equal((await lea.call('/api/team',post({action:'refuse',id:mine.id}))).status,200);assert.deepEqual((await boss.team({action:'see'})).invites,[]);
  // Une adresse qui a déjà son entreprise : rien ne le dit à celui qui invite.
  const twin=openSite('patron@exemple.fr,voisin@exemple.fr'),a=await twin.enter('patron@exemple.fr'),b=await twin.enter('voisin@exemple.fr');await a.company(firm);await b.company({...firm,name:'Voisin'});
  const {space}=await a.read(),answer=await (await a.call('/api/team',post({action:'invite',email:'voisin@exemple.fr',name:'V',role:'bureau',rights:''},{'X-App-Space':space}))).json();
  assert.ok(answer.invites.length===1&&!/déjà/.test(JSON.stringify(answer)));assert.equal((await b.read()).company.name,'Voisin');
});
test('Un technicien ne reçoit que ses travaux, leurs clients, et jamais un prix',async()=>{
  const {boss,Lea}=await crew(['Lea','terrain']),mine=await boss.saved(client('Client de Léa')),other=await boss.saved(client('Autre client'));
  const [hers,free,his]=[await boss.saved(job(mine,'Le sien',{who:[Lea.id]})),await boss.saved(job(other,'À personne')),await boss.saved(job(other,'Au patron',{who:[boss.id]}))];
  await boss.saved({...newExpense(day),label:'Secret',amount:100});await boss.saved({...newDevice(mine.id),label:'Chaudière'});await boss.saved({...newDevice(other.id),label:'Pompe'});
  await boss.saved({...newTask(day,'','Pour Léa'),who:[Lea.id]});await boss.saved(newTask(day,'','Pour le bureau'));
  await boss.saved(newRow('stint',{visitId:hers.id,date:day,start:'08:00',end:'09:00',who:boss.id}));await boss.saved(newRow('stint',{visitId:hers.id,date:day,start:'08:00',end:'09:00',who:Lea.id}));
  const seen=await Lea.read(),names=kind=>seen.rows.filter(r=>r.kind===kind).map(r=>r.label??r.name);
  assert.deepEqual([names('visit'),names('person'),names('device'),names('task'),names('expense'),seen.rows.filter(r=>r.kind==='stint').map(r=>r.who)],[['Le sien'],['Client de Léa'],['Chaudière'],['Pour Léa'],[],[Lea.id]]);
  const visit=seen.rows.find(r=>r.kind==='visit');assert.deepEqual([visit.price,visit.travel,visit.parts],[0,0,0]);
  assert.deepEqual([seen.company.travel,seen.company.services[0].price,seen.company.pay],[0,null,{basis:'',rate:0}]);
  assert.deepEqual(seen.team.map(m=>[m.name,m.role,'hourly' in m,'email' in m]),[['Paul Martin','gerant',false,false],['Lea','terrain',false,false]]);
  assert.ok(!/Autre client|À personne|Secret|30000/.test(JSON.stringify(seen)),'rien du reste ne sort de la base');assert.ok(free.id&&his.id);
});
test('Un technicien termine son travail sans effacer le prix, et ne touche pas à celui d’un autre',async()=>{
  const {boss,Lea,site}=await crew(['Lea','terrain']),mine=await boss.saved(client('Client de Léa')),hers=await boss.saved(job(mine,'Le sien',{who:[Lea.id]})),his=await boss.saved(job(mine,'Au patron',{who:[boss.id]}));
  const visit=(await Lea.read()).rows.find(r=>r.kind==='visit'),done=await Lea.write({...visit,state:'fini',work:'Joint changé.',who:[]});assert.equal(done.status,200,done.message);
  const kept=JSON.parse(site.sqlite.prepare('SELECT payload FROM records WHERE id=?').get(hers.id).payload);assert.deepEqual([kept.price,kept.travel,kept.parts,kept.who,kept.work,Number.isInteger(kept.price)],[30000,2500,4000,[Lea.id],'Joint changé.',true]);
  // Ce que la base a gardé n'est pas un changement : l'historique n'en accuse personne.
  assert.deepEqual((await boss.team({action:'history',id:hers.id})).changes[0].what.split(',').sort(),['state','work']);
  assert.equal((await Lea.team({action:'history',id:his.id})).status,422,'l’historique se lit au bureau');
  // Le travail d'un autre se refuse, même avec son identifiant et sa révision.
  assert.equal((await Lea.write({...his,work:'Intrus'})).status,409);assert.equal((await Lea.write(newRow('stint',{visitId:his.id,date:day,start:'08:00',end:'09:00'}))).status,409);
  assert.equal((await Lea.write({...newDevice(crypto.randomUUID()),label:'x'})).status,409);assert.equal((await Lea.write(his,true)).status,422);
  // Ce qu'elle crée porte son nom, quoi que la page envoie.
  const own=await Lea.write(newRow('stint',{visitId:hers.id,date:day,start:'08:00',end:'09:00',who:boss.id}));assert.deepEqual([own.status,own.row.who],[200,Lea.id]);
  const made=await Lea.write({...job(mine,'Ajout sur place'),who:[boss.id]});assert.deepEqual([made.status,made.row.who],[200,[Lea.id]]);
});
test('Avec « Voir les prix », un technicien voit ceux de ses travaux, et seulement ceux-là',async()=>{
  const {boss,Lea}=await crew(['Lea','terrain','+books']),mine=await boss.saved(client('A')),hers=await boss.saved(job(mine,'Le sien',{who:[Lea.id]}));await boss.saved(job(mine,'Autre'));
  const seen=await Lea.read();assert.deepEqual(seen.rows.filter(r=>r.kind==='visit').map(r=>[r.label,r.price]),[['Le sien',30000]]);
  assert.equal((await Lea.send({payment:{action:'take',seq:1,target:hers.id,rev:hers.rev,day,method:'Carte',amount:100,rate:0}},Lea.space)).status,422,'voir n’est pas encaisser');
});
test('Avec « Supprimer des fiches », un technicien n’efface que ce qui lui est confié',async()=>{
  const {boss,Tom,Lea}=await crew(['Tom','terrain','+erase'],['Lea','terrain']),task=(who,label)=>({...newTask(day),label,who:[who]});
  const mine=await boss.saved(task(Tom.id,'La mienne')),hers=await boss.saved(task(Lea.id,'La sienne')),stranger=await boss.saved(client('Sans travail pour lui'));
  // Il connaît l'identifiant et la révision, par exemple d'un rappel confié ensuite à un autre.
  assert.equal((await Tom.write(hers,true)).status,409);assert.equal((await Tom.write(stranger,true)).status,409);
  assert.equal((await Tom.write(mine,true)).status,200);assert.deepEqual((await boss.read()).rows.map(r=>r.label??r.name).sort(),['La sienne','Sans travail pour lui']);
});
test('Avec « Facturer et encaisser », un technicien encaisse ses travaux, jamais ceux des autres',async()=>{
  const {boss,Lea}=await crew(['Lea','terrain','+money']),mine=await boss.saved(client('A')),take=visit=>Lea.send({payment:{action:'take',seq:1,target:visit.id,rev:visit.rev,day:today(),method:'Carte',amount:100,rate:0}},Lea.space);
  const hers=await boss.saved(job(mine,'Le sien',{who:[Lea.id],date:today(),state:'fini',work:'Fait.'})),his=await boss.saved(job(mine,'Au patron',{who:[boss.id],date:today(),state:'fini',work:'Fait.'}));
  assert.equal((await take(his)).status,422);assert.equal((await take(hers)).status,200);
});
test('Une personne qui ne voit pas tout ne corrige pas une dépense qu’on ne lui a pas montrée',async()=>{
  const {boss,Zoe}=await crew(['Zoe','bureau','-everything']),kept=await boss.saved({...newExpense(day),label:'Loyer',amount:80000});
  assert.equal((await Zoe.read()).rows.length,0);assert.equal((await Zoe.write({...kept,amount:1})).status,409);assert.equal((await Zoe.write({...newExpense(day),label:'Essence',amount:4000})).status,200);
});
test('Deux invitations acceptées au même instant n’ouvrent qu’une entreprise, et une vieille n’en ouvre aucune',async()=>{
  const site=openSite('a@exemple.fr,b@exemple.fr,lea@exemple.fr'),asks=[],bosses=[];
  const invite=async({user,space})=>(await (await user.call('/api/team',post({action:'invite',email:'lea@exemple.fr',name:'Léa',role:'terrain',rights:''},{'X-App-Space':space}))).json()).invites[0].id;
  for(const name of ['a','b']){
    const user=await site.enter(name+'@exemple.fr');await user.company({...firm,name});const {space}=await user.read();
    bosses.push({user,space});asks.push(await invite(bosses.at(-1)));
  }
  const lea=await site.enter('lea@exemple.fr'),join=id=>lea.call('/api/team',post({action:'join',id})).then(r=>r.status);
  site.now=()=>Date.now()+15*864e5;assert.equal(await join(asks[0]),422,'quinze jours plus tard, elle ne vaut plus rien');site.now=undefined;
  // Les deux demandes ont lu « aucune entreprise » avant que l'une n'écrive : la base tranche.
  const {id}=site.sqlite.prepare("SELECT id FROM accounts WHERE email='lea@exemple.fr'").get(),early=async()=>({account:id,email:'lea@exemple.fr',company:null,closed:null,role:'',sub:null,crew:0});
  const answers=[];for(const ask of [...asks,'encore'])answers.push((await teamRequest(new Request('https://arwetowa.test/api/team',post({action:'join',id:ask==='encore'?await invite(bosses[1]):ask},{'Sec-Fetch-Site':'same-origin'})),early,site.db)).status);
  assert.deepEqual(answers,[200,422,422],'une invitation venue ensuite n’y change rien');assert.equal(site.sqlite.prepare("SELECT COUNT(*) AS n FROM members m JOIN accounts a ON a.id=m.account WHERE a.email='lea@exemple.fr'").get().n,1);
});
test('Le comptable lit l’argent et n’écrit rien, la secrétaire gère sans fermer le compte',async()=>{
  const {boss,Ana,Zoe}=await crew(['Ana','comptable'],['Zoe','bureau']),mine=await boss.saved(client('A'));await boss.saved({...newExpense(day),label:'Achat',amount:100});
  const seen=await Ana.read();assert.ok(seen.rows.some(r=>r.kind==='expense')&&seen.rows.some(r=>r.kind==='person'));
  for(const row of [{...mine,name:'x'},{...newExpense(day),label:'x',amount:1},newRow('charge',{label:'x',amount:1,next:day})])assert.equal((await Ana.write(row)).status,422);
  assert.equal((await Zoe.write(client('B'))).status,200);assert.equal((await Zoe.write(mine,true)).status,422);
  for(const user of [Ana,Zoe])for(const action of [{action:'invite',email:'x@exemple.fr',name:'X',role:'gerant',rights:''},{action:'remove',id:boss.id},{action:'change',id:user.id,name:'X',role:'gerant',rights:'',hourly:0,branch:''}])assert.equal((await user.team(action)).status,422,action.action);
  assert.equal((await Zoe.team({action:'see'})).invites,undefined);
  // Même un rôle plus petit que le sien : gérer l'équipe ne fait pas partie de son travail.
  const {invites:[waiting]}=await boss.team({action:'invite',email:'y@exemple.fr',name:'Y',role:'terrain',rights:''});
  for(const action of [{action:'invite',email:'x@exemple.fr',name:'X',role:'terrain',rights:''},{action:'cancel',id:waiting.id}])assert.equal((await Zoe.team(action)).status,422,action.action);
  assert.equal((await boss.team({action:'see'})).invites.length,1);
});
test('Un responsable gère l’équipe, sans pouvoir se donner le compte ni toucher au patron',async()=>{
  const {boss,Max,Lea}=await crew(['Max','responsable'],['Lea','terrain']);
  assert.equal((await Max.team({action:'change',id:Lea.id,name:'Léa',role:'bureau',rights:'',hourly:2500,branch:''})).status,200);assert.equal((await Lea.read()).me.role,'bureau');
  for(const body of [{action:'change',id:Max.id,name:'Max',role:'gerant',rights:'',hourly:0,branch:''},{action:'change',id:boss.id,name:'Paul',role:'terrain',rights:'',hourly:0,branch:''},{action:'remove',id:boss.id},{action:'invite',email:'z@exemple.fr',name:'Z',role:'gerant',rights:''}])assert.equal((await Max.team(body)).status,422,body.action);
  const seen=await boss.team({action:'see'});assert.equal(seen.members.find(m=>m.id===Lea.id).hourly,2500);
});
test('Un responsable limité ne se rend pas ce qu’on lui a enlevé, et ne le donne à personne',async()=>{
  const {boss,Rene,Tom}=await crew(['Rene','responsable','-money'],['Tom','terrain']),change=(id,role,rights='')=>Rene.team({action:'change',id,name:'Nom',role,rights,hourly:0,branch:''});
  assert.equal((await change(Rene.id,'responsable')).status,422);assert.equal((await change(Tom.id,'bureau')).status,422);assert.equal((await change(Tom.id,'terrain','+money')).status,422);
  assert.equal((await Rene.team({action:'invite',email:'ami@exemple.fr',name:'Ami',role:'responsable',rights:''})).status,422);
  // Ce qu'il a lui-même, il peut le donner, et corriger son propre nom.
  assert.equal((await change(Tom.id,'terrain','+books')).status,200);assert.equal((await change(Rene.id,'responsable','-money')).status,200);
  const {team}=await boss.read();assert.deepEqual(team.map(m=>m.role),['gerant','responsable-money','terrain+books']);
  // « Supprimer des fiches » suit la même règle.
  await boss.team({action:'change',id:Rene.id,name:'René',role:'responsable',rights:'-erase',hourly:0,branch:''});assert.equal((await change(Tom.id,'terrain','+erase')).status,422);
});
test('Le dernier administrateur reste, et une personne retirée est déconnectée tout de suite',async()=>{
  const {site,boss,Lea}=await crew(['Lea','terrain']);
  assert.equal((await boss.team({action:'remove',id:boss.id})).status,409);assert.equal((await boss.team({action:'change',id:boss.id,name:'Paul',role:'bureau',rights:'',hourly:0,branch:''})).status,409);
  const mine=await boss.saved(client('A'));await boss.saved(job(mine,'Le sien',{who:[Lea.id]}));
  assert.equal((await boss.team({action:'remove',id:Lea.id})).status,200);assert.equal((await Lea.records()).status,401,'sa session est fermée');
  // Réinvitée plus tard, elle se connectera de nouveau : son ancien téléphone ne se rouvre pas tout seul.
  assert.equal(site.sqlite.prepare('SELECT COUNT(*) AS n FROM sessions WHERE account=?').get(Lea.id).n,0);
  const seen=await boss.read();assert.deepEqual([seen.team.map(m=>m.name),seen.former.map(m=>[m.id,m.name])],[['Paul Martin'],[[Lea.id,'Lea']]],'son nom reste sur ce qu’elle a fait');
  assert.equal(site.sqlite.prepare("SELECT COUNT(*) AS n FROM events WHERE action IN ('invited','joined','removed')").get().n,3);
  // Elle peut aussi partir d'elle-même.
  await boss.team({action:'invite',email:'lea@exemple.fr',name:'Lea',role:'terrain',rights:''});site.now=()=>Date.now()+2*60_000;const back=await site.enter('lea@exemple.fr'),{invites:[again]}=await back.read();await back.call('/api/team',post({action:'join',id:again.id}));
  assert.deepEqual((await boss.read()).former,[]);const {space,me}=await back.read();assert.equal((await back.call('/api/team',post({action:'remove',id:me.id},{'X-App-Space':space}))).status,200);
});
test('Un collègue qui a son propre accès ne garde pas la porte ouverte pour les autres',async()=>{
  const site=openSite('patron@exemple.fr,lea@exemple.fr'),boss=await site.enter('patron@exemple.fr');await boss.company(firm);const {space}=await boss.read(),users=[];
  for(const name of ['lea','tom']){
    await boss.call('/api/team',post({action:'invite',email:name+'@exemple.fr',name,role:'terrain',rights:''},{'X-App-Space':space}));
    const user=await site.enter(name+'@exemple.fr'),{invites}=await user.read();await user.call('/api/team',post({action:'join',id:invites[0].id}));users.push(user);
  }
  site.sqlite.prepare("UPDATE accounts SET email='autre@exemple.fr' WHERE email='patron@exemple.fr'").run();
  assert.deepEqual(await Promise.all(users.map(async u=>(await u.records()).status)),[200,401]);
});
test('Retirer l’accès au patron ferme aussi la porte à son équipe',async()=>{
  const {site,Lea}=await crew(['Lea','terrain']);assert.equal((await Lea.records()).status,200);
  site.sqlite.prepare("UPDATE accounts SET email='autre@exemple.fr' WHERE email='patron@exemple.fr'").run();assert.equal((await Lea.records()).status,401);
});
test('Une absence se demande, le bureau répond, et le demandeur ne répond pas à sa place',async()=>{
  const {boss,Lea,Tom}=await crew(['Lea','terrain'],['Tom','terrain']),ask=await Lea.write(newRow('leave',{from:day,to:'2027-03-12',why:'conges',who:Tom.id,state:'ok'}));
  assert.deepEqual([ask.status,ask.row.who,ask.row.state],[200,Lea.id,'demande']);assert.equal((await Lea.write({...ask.row,state:'ok'})).row.state,'demande','la réponse reste au bureau');
  const now=(await boss.read()).rows.find(r=>r.kind==='leave');assert.equal((await boss.write({...now,state:'ok'})).status,200);
  assert.equal((await Lea.write({...now,rev:now.rev+1,to:'2027-03-30'})).status,409,'une absence accordée ne se rallonge pas toute seule');
  assert.deepEqual((await Tom.read()).rows.filter(r=>r.kind==='leave').map(r=>[r.who,r.why,r.from]),[[Lea.id,'',day]],'un collègue voit l’absence, pas son motif');
});
test('Un message porte le nom et l’heure du serveur, et ne se corrige pas',async()=>{
  const {boss,Lea,Tom}=await crew(['Lea','terrain'],['Tom','terrain']),mine=await boss.saved(client('A')),hers=await boss.saved(job(mine,'Le sien',{who:[Lea.id]}));
  const said=await Lea.write(newRow('post',{text:'Je suis en retard',who:boss.id,at:'2020-01-01T00:00:00.000Z'}));assert.deepEqual([said.status,said.row.who],[200,Lea.id]);assert.ok(Math.abs(Date.parse(said.row.at)-Date.now())<60000);
  assert.equal((await Lea.write({...said.row,text:'Autre'})).status,422);await Lea.write(newRow('post',{visitId:hers.id,text:'Fuite sous l’évier'}));
  assert.deepEqual((await Tom.read()).rows.filter(r=>r.kind==='post').map(r=>r.text),['Je suis en retard'],'le message d’un travail ne va qu’à ceux qui le voient');assert.equal((await boss.read()).rows.filter(r=>r.kind==='post').length,2);
});
test('L’historique dit qui a changé quoi, sans garder l’ancienne valeur, et seulement en équipe',async()=>{
  const alone=openSite('seul@exemple.fr'),me=await alone.enter('seul@exemple.fr');await me.company(firm);await me.write(client('A'),(await me.read()).space);assert.equal(alone.count('changes'),0,'seul, rien ne s’écrit en plus');
  const {boss,Lea,site}=await crew(['Lea','bureau']),mine=await boss.saved(client('Avant')),next=(await Lea.write({...mine,name:'Après',phone:'0611111111'})).row;await boss.write({...mine,name:'Refusé'});
  const {changes}=await boss.team({action:'history',id:mine.id});assert.deepEqual(changes.map(c=>[c.who,c.what]),[[Lea.id,'name,phone'],[boss.id,'+']]);assert.ok(!/Avant|Après|0611111111/.test(JSON.stringify(changes)));
  assert.equal((await boss.write(next,true)).status,200);assert.equal((await boss.team({action:'history',id:mine.id})).changes[0].what,'-');
  site.sqlite.prepare('UPDATE changes SET at=0').run();await site.night();assert.equal(site.count('changes'),0,'douze mois, puis la nuit l’efface');
});
test('La formule limite le nombre de personnes, invitations comprises',async()=>{
  const {site,boss}=await crew(),invite=n=>boss.team({action:'invite',email:'p'+n+'@exemple.fr',name:'P'+n,role:'terrain',rights:''});
  for(let i=1;i<10;i++)assert.equal((await invite(i)).status,200);const full=await invite(10);assert.equal(full.status,402);assert.match(full.message,/10 personnes/);
  assert.equal((await boss.team({action:'invite',email:'p1@exemple.fr',name:'P1',role:'bureau',rights:''})).status,200,'changer une invitation n’en ajoute pas une');assert.ok(site);
});
test('Fermer l’entreprise efface aussi l’équipe, ses invitations et son historique',async()=>{
  const {site,boss,space,Lea}=await crew(['Lea','bureau']);await boss.saved(client('A'));await boss.team({action:'invite',email:'z@exemple.fr',name:'Z',role:'terrain',rights:''});await boss.team({action:'remove',id:Lea.id});
  assert.ok(site.count('changes')>0&&site.count('alumni')===1&&site.count('invites')===1);await boss.closing(true,space);await site.night(Date.now()+40*864e5);
  assert.deepEqual(['members','invites','alumni','changes','companies'].map(site.count),[0,0,0,0,0]);
});
test('Le nom d’une personne partie s’efface au bout de cinq ans, ce qu’elle a noté reste',async()=>{
  const {site,boss,Lea}=await crew(['Lea','bureau']),mine=(await Lea.write(newRow('post',{text:'Bonjour'}))).row;await boss.team({action:'remove',id:Lea.id});
  await site.night(Date.now()+4*365*864e5);assert.equal(site.count('alumni'),1);await site.night(Date.now()+6*365*864e5);
  assert.equal(site.count('alumni'),0);assert.equal(site.sqlite.prepare("SELECT COUNT(*) AS n FROM records WHERE id=?").get(mine.id).n,1);
});
test('Chacun lit dans son activité ses propres gestes, jamais ceux des autres',async()=>{
  const {boss,Lea}=await crew(['Lea','bureau']);await boss.team({action:'change',id:Lea.id,name:'Léa',role:'terrain',rights:'',hourly:0,branch:''});await boss.team({action:'invite',email:'z@exemple.fr',name:'Z',role:'terrain',rights:''});await boss.team({action:'remove',id:Lea.id});
  const lines=(await boss.security({read:true})).events.map(e=>e.action);for(const action of ['invited','role','removed'])assert.ok(lines.includes(action),action);
  assert.ok(!lines.includes('joined'));
});
test('Chacun règle son accueil, sans faire tout relire aux autres',async()=>{
  const {boss,Lea}=await crew(['Lea','bureau']),before=(await Lea.read()).version;assert.equal((await boss.team({action:'prefs',prefs:{hidden:['revenue'],seen:5}})).status,200);
  assert.deepEqual((await boss.read()).me.prefs,{hidden:['revenue'],seen:5});assert.equal((await Lea.read()).version,before);
  // Une personne qui arrive n'a pas cent vieux messages à lire.
  const {prefs}=(await Lea.read()).me;assert.deepEqual(prefs.hidden,[]);assert.ok(Date.now()-prefs.seen<60_000);
  assert.equal((await boss.team({action:'prefs',prefs:{hidden:['x'.repeat(100)],seen:5}})).status,422);
});
