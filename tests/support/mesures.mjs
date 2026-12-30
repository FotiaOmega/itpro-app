// Mesure ce que coûte le serveur, avec la base D1 locale de Cloudflare et une entreprise bien remplie.
//   node --import tsx tests/support/mesures.mjs
// Cloudflare compte les lignes lues : 5 millions par jour sont comprises dans l'offre gratuite.
import {randomUUID} from 'node:crypto';
import {readdirSync,readFileSync} from 'node:fs';
import {getPlatformProxy} from 'wrangler';
import {newCompany} from '../../app/company.ts';
import {newPerson,newTask} from '../../app/model.ts';
import {recordsRequest} from '../../lib/records-service.ts';
import {spaceFor} from '../../lib/requests.ts';

const counts={person:600,visit:1500,expense:500,device:150,task:250},day='2026-12-30';
// Une base neuve, en mémoire : ta base locale n'est ni lue ni changée.
const {env:{DB:real},dispose}=await getPlatformProxy({persist:false});
try{
  for(const file of readdirSync('drizzle').filter(name=>name.endsWith('.sql')).sort())
    for(const sql of readFileSync('drizzle/'+file,'utf8').split('--> statement-breakpoint'))if(sql.trim())await real.prepare(sql).run();
  const own=randomUUID(),other=randomUUID(),people=Array.from({length:counts.person},()=>randomUUID()),at=i=>'2026-'+String(i%12+1).padStart(2,'0')+'-'+String(i%28+1).padStart(2,'0');
  const visit=(id,i)=>({id,rev:1,kind:'visit',clientId:people[i%people.length],service:'custom',label:'Recherche et réparation de fuite '+i,date:at(i),time:'10:00',minutes:60,state:'fini',place:'onsite',price:98700,travel:0,parts:0,work:'Joint remplacé, essai sous pression concluant.',signature:'',signer:''});
  const make={
    person:(id,i)=>({...newPerson(),id,rev:1,name:'Client '+i,phone:'0600000000',street:i+' rue des Lilas',city:'68100 Mulhouse'}),visit,
    expense:(id,i)=>({id,rev:1,kind:'expense',label:'Fournitures '+i,date:at(i),category:'Fournitures',amount:4200,notes:''}),
    device:(id,i)=>({id,rev:1,kind:'device',clientId:people[i%people.length],label:'Chaudière '+i,family:'Chaudière',serial:'',status:'Chez le client',warranty:'',maintenance:'',notes:''}),
    task:(id,i)=>({...newTask(at(i)),id,rev:1,label:'Rappel '+i})
  };
  for(const owner of [own,other]){
    await real.prepare('INSERT INTO companies (id,revision,payload,created) VALUES (?,1,?,0)').bind(owner,JSON.stringify({...newCompany(),name:'Martin',contact:'Léa'})).run();
    const rows=Object.entries(counts).flatMap(([kind,n])=>Array.from({length:n},(_,i)=>{const row=make[kind](kind==='person'?(owner===own?people[i]:randomUUID()):randomUUID(),i);return [owner,row.id,kind,row.clientId||null,1,JSON.stringify(row)]}));
    for(let i=0;i<rows.length;i+=100)await real.batch(rows.slice(i,i+100).map(values=>real.prepare('INSERT INTO records (owner,id,kind,client,revision,payload) VALUES (?,?,?,?,?,?)').bind(...values)));
  }
  // Compte les lignes lues et écrites par chaque demande.
  let read=0,written=0;
  const note=result=>{for(const {meta} of [result].flat()){read+=meta.rows_read;written+=meta.rows_written}return result};
  const wrap=statement=>({inner:statement,bind:(...values)=>wrap(statement.bind(...values)),all:async()=>note(await statement.all()),run:async()=>note(await statement.run()),first:async()=>note(await statement.all()).results[0]??null});
  const db={prepare:sql=>wrap(real.prepare(sql)),batch:async list=>note(await real.batch(list.map(({inner})=>inner)))};
  const space=await spaceFor(own),who={account:'a',email:'',company:own,closed:null,role:'gerant'};
  const ask=(body,headers={})=>recordsRequest(new Request('https://arwetova.test/api/records',{method:body?'POST':'GET',body:body&&JSON.stringify(body),headers:{'Content-Type':'application/json','X-App-Request':'manager','X-App-Space':space,'Sec-Fetch-Site':'same-origin',...headers}}),async()=>who,db);
  async function measure(label,run,times=12){
    let bytes=0,status=0;const spent=[];
    await run();
    for(let i=0;i<times;i++){read=written=0;const start=performance.now(),answer=await run();bytes=(await answer.arrayBuffer()).byteLength;status=answer.status;spent.push(performance.now()-start)}
    console.log([label.padEnd(38),String(status).padStart(4),(spent.sort((a,b)=>a-b)[times>>1].toFixed(1)+' ms').padStart(10),(read+' lues').padStart(12),(written+' écrites').padStart(12),(bytes/1024).toFixed(1).padStart(8)+' Ko'].join(' '));
  }
  console.log(Object.values(counts).reduce((a,b)=>a+b)+' fiches par entreprise, deux entreprises.');
  await measure('Tout lire',()=>ask());
  const version=(await (await ask()).json()).version;
  await measure('Relire sans changement',()=>ask(null,version?{'X-App-Version':version}:{}));
  await measure('Ajouter un client',()=>ask({row:{...newPerson(),name:'Nouveau'},remove:false}));
  let seq=1;const target=(await real.prepare("SELECT id FROM records WHERE owner=? AND kind='visit' LIMIT 1").bind(own).first()).id;
  await measure('Noter un règlement',()=>ask({payment:{action:'take',seq:seq++,rev:1,target,day,method:'Carte',amount:100,rate:2000}}));
}finally{await dispose()}
