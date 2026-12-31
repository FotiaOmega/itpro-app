import {z} from 'zod';
import type {Company} from '../app/company';
import {bookOf,isBilling,type Book} from '../app/invoicing';
import {newRow,type Row} from '../app/kinds';
import {logoId} from '../app/logo';
import {arrange,renewed,today,type Entry,type Person,type Quote} from '../app/model';
import type {Payment} from '../app/payments';
import {photoId} from '../app/photos';
import {giga,lockOf,offers as usual,rightsOf,type Offers} from '../app/plans';
import {catOf} from '../app/papers';
import {guestView,masked,papersFor,spelled,visitDays,withdrawable,type About} from '../app/portal';
import {accept,jobOf} from '../app/quotes';
import {branded} from '../app/seller';
import {inkProblem} from '../app/ink';
import {parisTime} from '../app/paris';
import {digest} from '../app/seal';
import {change,noted,stillOpen} from '../db/queries';
import {guarded} from './gate';
import {codeLetter,copyLetter,newsLetters,receiptLetter} from './guest-letters';
import {failed} from './journal';
import {cookie,newCode,placeOf,readCookie,same,secretToken,tooFast,validEmail} from './login';
import type {Letter,Post} from './mail';
import {countUp,passOf,type Pass} from './pass';
import {firmOf,type Firm} from './firm';
import {fileReply,sentFile,storeFile,troubled} from './file-service';
import {imageReply,type Album} from './photo-service';
import {sealQuote} from './quote-proof';
import {error,fromApp,readBody,reply,sameApp,spaceFor} from './requests';
import {giveReview,words} from './review-service';

// L'espace d'un client, sans compte : un lien secret, puis un code. Tout ce qui se lit ou s'écrit ici est borné à une entreprise et à un client,
// qui viennent du lien ou du navigateur reconnu, jamais de la demande. Les phrases vouvoient : c'est le client qui les lit.
type Db=Pick<D1Database,'prepare'|'batch'>;
type Guest={id:string;company:string;client:string;mail:string;checked:number};
type Order=z.infer<typeof orders>;
const visitCookie='__Host-client',codeCookie='__Host-client-code',minute=60_000,oneDay=86_400_000;
const codeLife=10*minute,window=15*minute,tries=5,perWindow=4,codesPerDay=150,writesPerDay=30,newsPerDay=10;
// Un code tapé depuis moins d'une demi-heure prouve que c'est encore lui. Ensuite, signer en demande un nouveau.
const fresh=30*minute;
const id=z.string().guid(),token=z.string().max(64).optional();
const orders=z.discriminatedUnion('action',[
  z.object({action:z.literal('open'),token}).strict(),z.object({action:z.literal('code'),token}).strict(),
  z.object({action:z.literal('enter'),token,code:z.string().regex(/^\d{8}$/)}).strict(),z.object({action:z.literal('leave'),token}).strict(),
  z.object({action:z.literal('sign'),token,quote:id,rev:z.number().int().min(1),signer:z.string().trim().min(1).max(120),signature:z.string().max(22000).regex(/^[ML0-9 ,]+$/),early:z.boolean()}).strict(),
  z.object({action:z.literal('refuse'),token,quote:id,rev:z.number().int().min(1),why:z.string().trim().max(500).default('')}).strict(),
  z.object({action:z.literal('withdraw'),token,quote:id,name:z.string().trim().min(1).max(120),mail:z.string().trim().max(254)}).strict(),
  words.extend({action:z.literal('review'),token,visit:id}).strict(),
  z.object({action:z.literal('write'),token,about:z.enum(['message','rdv']),text:z.string().trim().max(2000),wish:z.union([z.literal(''),z.string().date()]).default(''),part:z.enum(['','am','pm']).default('')}).strict()
    .refine(o=>o.about==='rdv'||!!o.text)
]);
const gone=()=>error('Ce lien n’est plus valable. Demandez-en un nouveau à votre artisan.',404);
const lost=()=>error('Votre espace s’est fermé. Ouvrez de nouveau le lien reçu.',404);

const personOf=async(db:Db,owner:string,client:string)=>{const row=await db.prepare("SELECT payload FROM records WHERE owner=? AND id=? AND kind='person'").bind(owner,client).first<{payload:string}>();return row?JSON.parse(row.payload) as Person:null};
// Tout ce dont l'espace a besoin, et rien d'autre : le client, ses fiches, puis ce qui dépend d'elles.
async function rowsOf(db:Db,owner:string,client:string){
  const {results}=await db.prepare("SELECT kind,payload FROM records WHERE owner=?1 AND id=?2 AND kind='person' UNION ALL SELECT kind,payload FROM records WHERE owner=?1 AND id='issuer'"+
    " UNION ALL SELECT kind,payload FROM records WHERE owner=?1 AND client=?2 AND kind IN ('visit','quote','device','ask','review','doc')"+
    // Les papiers de l'entreprise : « guestView » ne garde que ceux qui partent avec un devis.
    " UNION ALL SELECT kind,payload FROM records WHERE owner=?1 AND kind='doc' AND client IS NULL"+
    " UNION ALL SELECT c.kind,c.payload FROM records p JOIN records c ON c.owner=p.owner AND c.client=p.id WHERE p.owner=?1 AND p.client=?2 AND p.kind IN ('visit','quote') AND c.kind IN ('feed','invoice','credit','payment')").bind(owner,client).all<{kind:string;payload:string}>();
  const all=results.map(r=>renewed(JSON.parse(r.payload)) as {kind:string});
  return {rows:arrange(all.filter(r=>!isBilling(r)&&r.kind!=='payment') as Entry[],(all.filter(r=>r.kind==='payment') as Payment[]).sort((a,b)=>a.seq-b.seq)),book:bookOf(all.filter(isBilling) as never)};
}
type Found=Awaited<ReturnType<typeof rowsOf>>;
async function logosFor(db:Db,owner:string,{company}:Firm,{rows,book}:Found):Promise<Record<string,string>>{
  const wanted=[...new Set([company.logo,...rows.quotes.map(q=>q.issuer?.logo),...book.docs.map(b=>b.issuer.logo)])].filter((hash):hash is string=>!!hash);
  if(!wanted.length)return {};
  const {results}=await db.prepare("SELECT id,json_extract(payload,'$.data') AS data FROM records WHERE owner=? AND kind='logo' AND id IN (SELECT value FROM json_each(?))").bind(owner,JSON.stringify(wanted.map(logoId))).all<{id:string;data:string}>();
  return Object.fromEntries(results.map(r=>[r.id.slice(logoId('').length),r.data]));
}

// Son espace, tel qu'il s'affiche : composé à l'ouverture, puis après chaque geste.
async function spaceOf(db:Db,shop:Firm,at:At,{store,offers,now,mail,found}:{store:boolean;offers:Offers;now:number;mail:string;found?:Found}){
  const {company}=shop,all=found??await rowsOf(db,at.company,at.client),logos=await logosFor(db,at.company,shop,all);
  const view=guestView({...all,company,logo:logos[company.logo]??'',client:at.client,day:today(new Date(now)),remote:!!all.rows.people[0]?.email,pictures:store,reviews:company.modules.includes('site')&&!lockOf(rightsOf(shop.sub,now,offers),'site'),papers:store&&files(shop,offers,now)});
  return view&&{view,logos,mail:masked(mail)};
}
export function guestRequest(request:Request,db:Db,{post,background,store,pace,offers=usual,now=Date.now()}:{post:Post|null;background:(work:Promise<unknown>)=>void;store?:Album|null;pace?:Pick<RateLimit,'limit'>;offers?:Offers;now?:number}){
  return guarded('guest_failed','Votre espace est momentanément indisponible. Réessayez dans un instant.',async()=>{
    const known=async():Promise<Guest|null>=>{
      const secret=readCookie(request,visitCookie);
      return secret?db.prepare('SELECT id,company,client,mail,checked FROM guests WHERE id=? AND checked IS NOT NULL AND expires>?').bind(await digest(secret),now).first<Guest>():null;
    };
    const filed=new URL(request.url).searchParams.has('file');
    if(request.method==='GET')return !sameApp(request)?error('Requête refusée.',403):filed?paper(request,db,store,await known(),offers,now):picture(request,db,store,await known());
    if(!fromApp(request))return error('Requête refusée.',403);
    if(filed)return deposit(request,db,store,await known(),{post,background,offers,now});
    const data=await readBody(request,30_000,'Demande trop longue.');
    if(data instanceof Response)return data;
    const parsed=orders.safeParse(data.value);
    if(!parsed.success)return error('Vérifiez ce que vous avez écrit, puis réessayez.',422);
    const order=parsed.data,guest=await known();
    if(order.action==='leave'){
      if(guest)await db.prepare('DELETE FROM guests WHERE id=?').bind(guest.id).run();
      return reply({},200,[cookie(visitCookie,'',0),cookie(codeCookie,'',0)]);
    }
    // La limite de débit freine qui essaie des liens ou des codes. Un client déjà entré relit son espace autant qu'il veut.
    if((order.action==='code'||order.action==='enter'||order.action==='open'&&!guest)&&await tooFast(pace,await placeOf(request)))return error('Trop de demandes. Attendez une minute, puis réessayez.',429);
    const pass=await passOf(db,'client',order.token,now);
    // Le lien d'un autre client, ou d'une autre entreprise, ouvre sa propre porte : l'espace déjà ouvert ne répond pas à sa place.
    const mine=guest&&(!order.token||pass?.company===guest.company&&pass.target===guest.client)?guest:null;
    if(order.token&&!pass&&order.action!=='open')return gone();
    const at=mine?{company:mine.company,client:mine.client}:pass?{company:pass.company,client:pass.target}:null;
    if(!at)return order.token||order.action==='open'||order.action==='code'||order.action==='enter'?gone():lost();
    const shop=await firmOf(db,at.company);
    if(!shop)return gone();
    const {company}=shop,send=(to:string,letter:Letter)=>(post?post(to,letter):Promise.resolve(false)).catch(()=>false).then(sent=>{if(!sent)failed('guest_mail_failed');return sent});
    const view=(mail:string,found?:Found)=>spaceOf(db,shop,at,{store:!!store,offers,now,mail,found});

    if(order.action==='open'){
      if(mine){
        const seen=await view(mine.mail);
        if(!seen)return lost();
        await db.prepare('UPDATE guests SET seen=? WHERE id=?').bind(now,mine.id).run();
        return reply(seen);
      }
      const person=await personOf(db,at.company,at.client);
      if(!person)return gone();
      const logos=await logosFor(db,at.company,shop,{rows:arrange([]),book:{issuer:null,drafts:[],docs:[]} satisfies Book});
      return reply({door:{name:company.name,phone:company.phone,logo:logos[company.logo]??'',tint:company.tint,mail:masked(person.email),spoken:spokenUntil(pass!)>now,waiting:!!readCookie(request,codeCookie)}});
    }
    if(order.action==='code')return askGuestCode(db,{company,at,ready:!!post,now,background,send});
    if(order.action==='enter')return enterGuest(request,db,{at,pass,token:order.token??'',mine,code:order.code,now,view});
    if(!mine)return lost();
    return act(request,db,{order,guest:mine,shop,offers,post,now,send,background,view:found=>view(mine.mail,found)});
  });
}
// Les documents se montrent et se déposent tant que leur module est allumé et que la formule les contient.
const files=({company,sub}:Firm,offers:Offers,now:number)=>company.modules.includes('papers')&&!lockOf(rightsOf(sub,now,offers),'papers');
const spokenUntil=(pass:Pass)=>pass.proof&&pass.tries>0?Number((JSON.parse(pass.payload) as {spoken?:number}).spoken??0):0;

type At={company:string;client:string};
// Un code part à l'adresse écrite sur la fiche du client, jamais à une adresse tapée ici.
async function askGuestCode(db:Db,{company,at,ready,now,background,send}:{company:Company;at:At;ready:boolean;now:number;background:(work:Promise<unknown>)=>void;send:(to:string,letter:Letter)=>Promise<boolean>}){
  const person=await personOf(db,at.company,at.client);
  if(!person)return gone();
  if(!person.email)return error('Aucune adresse e-mail n’est enregistrée pour vous. Demandez un code à '+company.name+'.',422);
  if(!ready)return error('L’envoi des codes est momentanément indisponible. Réessayez plus tard.',503);
  const who=await digest('client:'+at.company+at.client);
  if(await countUp(db,'code-client-minute:'+who,minute,now)>1)return error('Un code vient de partir. Attendez une minute avant d’en demander un autre.',429);
  if(await countUp(db,'code-client:'+who,window,now)>perWindow)return error('Trop de codes demandés. Réessayez dans un quart d’heure.',429);
  // Les e-mails des clients et les codes de connexion des artisans partagent la même réserve d'envois.
  if(await countUp(db,'codes-client:'+await spaceFor(at.company),oneDay,now)>codesPerDay)return error('Trop de codes sont partis aujourd’hui. Réessayez demain, ou appelez '+company.name+'.',429);
  const secret=secretToken(),code=newCode();
  await db.batch([
    db.prepare('DELETE FROM guests WHERE expires<=?').bind(now),
    db.prepare('INSERT INTO guests (id,company,client,mail,proof,tries,checked,seen,expires) VALUES (?,?,?,?,?,?,NULL,?,?)').bind(await digest(secret),at.company,at.client,person.email,await digest(secret+':'+code),tries,now,now+codeLife)
  ]);
  background(send(person.email,codeLetter(company,spelled(code))));
  return reply({},202,[cookie(codeCookie,secret,codeLife)]);
}
async function enterGuest(request:Request,db:Db,{at,pass,token,mine,code,now,view}:{at:At;pass:Pass|null;token:string;mine:Guest|null;code:string;now:number;view:(mail:string)=>Promise<object|null>}){
  const refused=()=>error('Code incorrect ou périmé. Vérifiez-le, ou demandez-en un nouveau.',401),secret=readCookie(request,codeCookie);
  let mail='',open=false;
  if(secret){
    // L'essai est décompté avant la comparaison : des demandes simultanées ne donnent pas d'essais en plus.
    const row=await db.prepare('UPDATE guests SET tries=tries-1 WHERE id=? AND company=? AND client=? AND checked IS NULL AND tries>0 AND expires>? RETURNING mail,proof').bind(await digest(secret),at.company,at.client,now).first<{mail:string;proof:string}>();
    if(row&&same(row.proof,await digest(secret+':'+code))){mail=row.mail;open=true}
  }
  // Un code donné de vive voix vaut pour le lien, sur l'appareil que le client préfère.
  if(!open&&pass&&spokenUntil(pass)>now){
    const row=await db.prepare('UPDATE passes SET tries=tries-1 WHERE id=? AND tries>0 RETURNING proof').bind(pass.id).first<{proof:string}>();
    open=!!row&&same(row.proof,await digest(token+':'+code));
    // Le bon code rend l'essai : l'ouvrir sur trois appareils ne l'use pas.
    if(open)await db.prepare('UPDATE passes SET tries=? WHERE id=?').bind(tries,pass.id).run();
  }
  if(!open)return refused();
  const session=secretToken();
  await db.batch([
    db.prepare('INSERT INTO guests (id,company,client,mail,checked,seen,expires) VALUES (?,?,?,?,?,?,?)').bind(await digest(session),at.company,at.client,mail,now,now,now+visitDays*oneDay),
    ...(secret?[db.prepare('DELETE FROM guests WHERE id=?').bind(await digest(secret))]:[]),...(mine?[db.prepare('DELETE FROM guests WHERE id=?').bind(mine.id)]:[])
  ]);
  const seen=await view(mail);
  return seen?reply(seen,200,[cookie(visitCookie,session,visitDays*oneDay),cookie(codeCookie,'',0)]):gone();
}

// Ce que le client fait une fois entré : signer, refuser, renoncer, écrire.
type Doing={order:Extract<Order,{action:'sign'|'refuse'|'withdraw'|'review'|'write'}>;guest:Guest;shop:Firm;offers:Offers;post:Post|null;now:number;send:(to:string,letter:Letter)=>Promise<boolean>;background:(work:Promise<unknown>)=>void;view:(found?:Found)=>Promise<object|null>};
async function act(request:Request,db:Db,{order,guest,shop,offers,post,now,send,background,view}:Doing){
  const {company:owner,client}=guest,{company}=shop,at=new Date(now).toISOString(),day=today(new Date(now));
  const run=({sql,params}:{sql:string;params:(string|number|null)[]})=>db.prepare(sql).bind(...params);
  const found=await rowsOf(db,owner,client),person=found.rows.people[0];
  if(!person)return lost();
  const shown=async(status=200)=>{const seen=await view();return seen?reply(seen,status):lost()};
  const busy=()=>error('Rien n’a été enregistré. Actualisez la page, puis recommencez.',409);
  // Une ligne pour l'artisan, écrite seulement si « when » est vrai dans la base au même instant.
  const tell=(about:About,text:string,quoteId:string,when:{sql:string;params:(string|number)[]},more:Partial<Row<'ask'>>={})=>{
    const row:Row<'ask'>={...newRow('ask',{clientId:client,about,from:'client',text,date:day,time:parisTime(at),quoteId,at,...more}),rev:1};
    return db.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'ask',?,1,? WHERE "+stillOpen+" AND EXISTS (SELECT 1 FROM records p WHERE p.owner=? AND p.id=? AND p.kind='person') AND "+when.sql).bind(owner,row.id,client,JSON.stringify(row),owner,owner,client,...when.params);
  };
  // Un message ou une demande : dix e-mails par jour au plus. Une signature et une rétractation partent toujours.
  const warn=async(letter:Letter,always=false)=>{if(always||await countUp(db,'nouvelles:'+await spaceFor(owner),oneDay,now)<=newsPerDay)background(Promise.all(shop.bosses.map(to=>send(to,letter))))};
  const lock=order.action==='withdraw'?'':lockOf(rightsOf(shop.sub,now,offers),order.action==='review'?'site':'portal');
  if(lock||order.action==='review'&&!company.modules.includes('site'))return error(company.name+' ne propose plus ce service en ligne. Appelez, ou répondez à son dernier message.',402);
  if(await countUp(db,'gestes-client:'+await digest(owner+client),oneDay,now)>writesPerDay)return error('Trop de demandes aujourd’hui. Réessayez demain, ou appelez '+company.name+'.',429);

  if(order.action==='write'){
    const {meta}=await tell(order.about,order.text,'',{sql:'1',params:[]},{wish:order.about==='rdv'?order.wish:'',part:order.about==='rdv'?order.part:''}).run();
    if(!meta.changes)return busy();
    await warn(newsLetters[order.about](person.name,order.text));
    return shown();
  }
  if(order.action==='review'){
    const job=found.rows.visits.find(v=>v.id===order.visit);
    return job?await giveReview(request,db,{owner,shop,job,said:order,post,background,now})??shown():error('Ce travail n’est plus dans votre espace.',404);
  }
  const q=found.rows.quotes.find(x=>x.id===order.quote&&(x.accepted||x.shared));
  if(!q)return error('Ce devis n’est plus dans votre espace.',404);
  if(order.action==='withdraw'){
    if(!validEmail(order.mail.toLowerCase()))return error('Vérifiez l’adresse e-mail où envoyer l’accusé de réception.',422);
    const past=found.rows.more.ask.some(a=>a.about==='retractation'&&a.quoteId===q.id);
    if(past)return shown();
    if(!withdrawable(q,day,jobOf(found.rows,q)))return error(q.accepted?'Le délai pour renoncer en ligne est passé. Écrivez à '+company.name+'.':'Ce devis n’est pas signé.',422);
    // Rien n'est annulé à la place de l'artisan. La déclaration, elle, part toujours : même si la fiche ne peut plus s'écrire, les deux e-mails la portent.
    await tell('retractation',order.name+' renonce au contrat. Accusé de réception envoyé à '+order.mail+'.',q.id,{sql:"NOT EXISTS (SELECT 1 FROM records a WHERE a.owner=? AND a.client=? AND a.kind='ask' AND json_extract(a.payload,'$.about')='retractation' AND json_extract(a.payload,'$.quoteId')=?)",params:[owner,client,q.id]}).run();
    background(send(order.mail,receiptLetter(company,q,order.name,at)));
    await warn(newsLetters.retractation(person.name,q,order.name,at),true);
    return shown();
  }
  if(q.accepted)return error('Ce devis est déjà signé.',409);
  if(q.refused)return error('Ce devis a été refusé. Demandez à '+company.name+' de le rouvrir.',409);
  let next:Quote|null={...q,refused:day},said='',text='';
  if(order.action==='sign'){
    const {book:{issuer}}=found;
    if(q.until<day)return error('Ce devis n’est plus valable depuis le '+q.until.split('-').reverse().join('/')+'. Demandez-en un nouveau à '+company.name+'.',422);
    if(!guest.mail&&!person.email)return error('Pour signer à distance, il faut une adresse e-mail. Demandez à '+company.name+' d’ajouter la vôtre.',422);
    if(!guest.mail||now-guest.checked>fresh)return reply({message:'Pour signer, confirmez d’abord que c’est bien vous avec un nouveau code.',again:true},401);
    if(q.rev!==order.rev)return error('Ce devis a changé depuis que vous l’avez ouvert. Relisez-le avant de signer.',409);
    if(inkProblem(order.signature))return error('Tracez une signature complète.',422);
    if(!issuer||q.lines.some(l=>(issuer.tax==='franchise')!==(l.rate===0)))return error('Ce devis ne peut pas encore se signer en ligne. Prévenez '+company.name+'.',422);
    next=await sealQuote(request,accept(q,{accepted:day,signer:order.signer,signature:order.signature,early:order.early&&!!q.withdrawal},branded(issuer,company),person),at,{to:guest.mail,at:new Date(guest.checked).toISOString()});
    said='accord';text='Signé à distance par '+order.signer+'.';
  }else{
    if(q.rev!==order.rev)return error('Ce devis a changé depuis que vous l’avez ouvert. Relisez-le.',409);
    said='refus';text=order.why;
  }
  if(!next)return busy();
  // Le devis, puis la ligne pour l'artisan : elle n'entre que si le devis écrit est bien celui-ci.
  const saved=JSON.stringify({...next,rev:q.rev+1}),{before,undone}=noted(owner,q,false,next,'client',now);
  const results=await db.batch([...(shop.crew>1?[run(before)]:[]),run(change(owner,q,false,at,next)),...(shop.crew>1?[run(undone)]:[]),tell(said as About,text,q.id,{sql:'EXISTS (SELECT 1 FROM records d WHERE d.owner=? AND d.id=? AND d.payload=?)',params:[owner,q.id,saved]})]);
  if(!results[shop.crew>1?1:0].meta.changes)return busy();
  if(order.action==='sign'){
    background(send(guest.mail,copyLetter(company,{...next,rev:q.rev+1},next.issuer!)));
    await warn(newsLetters.accord(person.name,next),true);
  }else await warn(newsLetters.refus(person.name,next));
  return shown();
}

// Une photo que l'artisan a montrée dans une nouvelle de ce chantier. Une autre photo du même travail n'existe pas ici.
async function picture(request:Request,db:Db,store:Album|null|undefined,guest:Guest|null){
  const {searchParams}=new URL(request.url),photo=searchParams.get('photo')??'',none=()=>error('Photo introuvable.',404);
  if(!guest||!store||!/^[0-9a-f-]{36}$/.test(photo))return none();
  const shown=await db.prepare("SELECT 1 FROM records v JOIN records f ON f.owner=v.owner AND f.client=v.id,json_each(f.payload,'$.shots') s JOIN records p ON p.owner=v.owner AND p.id=? WHERE v.owner=? AND v.client=? AND v.kind='visit' AND f.kind='feed' AND s.value=? AND p.kind='photo' AND json_extract(p.payload,'$.visit')=v.id").bind(photoId(photo),guest.company,guest.client,photo).first();
  return shown&&await imageReply(store,guest.company+'/'+photo,searchParams.has('mini'))||none();
}
// Un document que l'artisan lui montre, une attestation de l'entreprise, ou ce qu'il a déposé : la même liste que celle de son écran.
async function paper(request:Request,db:Db,store:Album|null|undefined,guest:Guest|null,offers:Offers,now:number){
  const id=new URL(request.url).searchParams.get('file')??'',none=()=>error('Document introuvable.',404);
  if(!guest||!store)return none();
  const shop=await firmOf(db,guest.company);
  if(!shop||!files(shop,offers,now))return none();
  const {rows}=await rowsOf(db,guest.company,guest.client),doc=papersFor(rows,guest.client,today(new Date(now))).find(d=>d.id===id);
  return doc&&await fileReply(store,guest.company,doc,request.headers.get('range'))||none();
}
// Le nom du fichier vient d'un inconnu : il perd son format et ce qui pourrait le faire passer pour autre chose.
const labelOf=(sent:string|null)=>{try{return decodeURIComponent(sent??'').normalize('NFC').replace(/[\u0000-\u001f\u007f<>\\/"]+/g,'').replace(/\.[a-z0-9]{2,4}\s*$/i,'').replace(/\s+/g,' ').trim().slice(0,120)}catch{return ''}};
const filesPerGuest=10;
// Le client dépose un document. Sa fiche s'écrit d'abord, puis son fichier : si l'un des deux manque, rien ne reste.
async function deposit(request:Request,db:Db,store:Album|null|undefined,guest:Guest|null,{post,background,offers,now}:{post:Post|null;background:(work:Promise<unknown>)=>void;offers:Offers;now:number}){
  const {searchParams}=new URL(request.url),asked=sentFile.safeParse({id:searchParams.get('file'),hash:searchParams.get('hash')});
  if(!guest)return lost();
  if(!asked.success)return error('Vérifiez ce que vous avez choisi, puis réessayez.',422);
  const {company:owner,client}=guest,{id,hash}=asked.data,shop=await firmOf(db,owner);
  if(!shop||!store||!files(shop,offers,now)||!shop.company.modules.includes('portal')||lockOf(rightsOf(shop.sub,now,offers),'portal'))return error((shop?.company.name??'Votre artisan')+' ne reçoit pas de documents ici. Appelez, ou répondez à son dernier message.',402);
  const at=new Date(now).toISOString(),day=today(new Date(now)),person=await personOf(db,owner,client);
  if(!person)return lost();
  const again=async()=>{const seen=await spaceOf(db,shop,{company:owner,client},{store:true,offers,now,mail:guest.mail});return seen?reply(seen):lost()};
  const known=await db.prepare('SELECT kind,payload FROM records WHERE owner=? AND id=?').bind(owner,id).first<{kind:string;payload:string}>(),old=known?.kind==='doc'?JSON.parse(known.payload) as Row<'doc'>:null;
  if(known&&(old?.from!=='client'||old.clientId!==client))return troubled('taken',true);
  // La réponse s'était perdue : le document est déjà là.
  if(old?.hash===hash)return again();
  if(!/^(application\/pdf|image\/jpeg)$/i.test(request.headers.get('content-type')??''))return troubled('type',true);
  if(await countUp(db,'depots-client:'+await digest(owner+client),oneDay,now)>filesPerGuest)return troubled('day',true);
  const label=labelOf(request.headers.get('x-file-name'))||'Document',row:Row<'doc'>={...newRow('doc',{clientId:client,label,cat:catOf(label,false),from:'client'}),id,rev:1};
  await db.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'doc',?,1,? WHERE "+stillOpen+" AND EXISTS (SELECT 1 FROM records p WHERE p.owner=? AND p.id=? AND p.kind='person') ON CONFLICT(owner,id) DO NOTHING").bind(owner,id,client,JSON.stringify(row),owner,owner,client).run();
  const bare=()=>db.prepare("DELETE FROM records WHERE owner=? AND id=? AND kind='doc' AND json_extract(payload,'$.hash')=''").bind(owner,id).run();
  const done=await storeFile(request,db,store,{owner,id,hash,most:rightsOf(shop.sub,now,offers).limits.storage*giga,now,from:'client',types:['pdf','jpg']}).catch(async cause=>{await bare();throw cause});
  if('trouble' in done){await bare();return troubled(done.trouble,true)}
  const note:Row<'ask'>={...newRow('ask',{clientId:client,about:'document',from:'client',text:label,date:day,time:parisTime(at),at}),rev:1};
  await db.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'ask',?,1,? WHERE "+stillOpen).bind(owner,note.id,client,JSON.stringify(note),owner).run();
  if(post&&await countUp(db,'nouvelles:'+await spaceFor(owner),oneDay,now)<=newsPerDay)background(Promise.all(shop.bosses.map(to=>post(to,newsLetters.document(person.name,label)).catch(()=>false))));
  return again();
}
