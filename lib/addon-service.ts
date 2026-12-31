import {z} from 'zod';
import {addonDays,addonKept} from '../app/extras';
import {arrange,today,type Person,type Quote,type Visit} from '../app/model';
import type {Seller} from '../app/seller';
import {attached} from '../app/papers';
import {lockOf,offers as usual,rightsOf,type Offers} from '../app/plans';
import {withdrawable} from '../app/portal';
import {accept,placeText,quoteState,quoteTotal} from '../app/quotes';
import {mayWrite} from '../app/roles';
import {digest} from '../app/seal';
import {branded} from '../app/seller';
import {change,noted,raise} from '../db/queries';
import type {Cashier} from './cashier';
import {payPass} from './checkout-service';
import {addedBy} from './extra';
import {fileReply} from './file-service';
import {firmOf,logoOf,speaksOf} from './firm';
import {guarded,moved,sameSpace,type Identity} from './gate';
import {copyLetter,newsLetters} from './guest-letters';
import {failed} from './journal';
import {placeOf,tooFast,validEmail,type Account} from './login';
import type {Letter,Post} from './mail';
import {countUp,fewPasses,keepPass,makePass,newToken,passOf} from './pass';
import {hasQuit,onceKept,quit,tellBoss} from './quit';
import type {Album} from './photo-service';
import {sealQuote} from './quote-proof';
import {closedAccount,error,fromApp,notAllowed,readBody,reply,spaceFor} from './requests';

// Des travaux en plus, acceptés d'un geste. L'artisan envoie le lien par SMS à son client, qui lit le devis et l'accepte sans compte ni code.
// Le secret du lien, l'heure du serveur, l'appareil et l'adresse internet font la preuve. Un devis ordinaire, lui, se signe dans l'espace client.
type Db=Pick<D1Database,'prepare'|'batch'>;
type User=Pick<Account,'account'|'company'|'closed'|'role'|'sub'>;
const oneDay=86_400_000,perDay=100,newsPerDay=10,token=z.string().max(64),rev=z.number().int().min(1);
const orders=z.discriminatedUnion('action',[
  z.object({action:z.literal('make'),quote:z.string().guid()}).strict(),z.object({action:z.literal('open'),token}).strict(),
  z.object({action:z.literal('accept'),token,rev,signer:z.string().trim().min(1).max(120),early:z.boolean()}).strict(),
  z.object({action:z.literal('refuse'),token,rev,why:z.string().trim().max(500).default('')}).strict(),
  z.object({action:z.literal('paper'),token,id:z.string().guid()}).strict(),z.object({action:z.literal('pay'),token}).strict(),
  z.object({action:z.literal('withdraw'),token,name:z.string().trim().min(1).max(120),mail:z.string().trim().max(254)}).strict()
]);
const gone=()=>error('Ce lien n’est plus valable. Demandez-en un nouveau à votre artisan.',404);
const readRow=async<T>(db:Db,owner:string,id:string,kind:string)=>{const row=await db.prepare('SELECT payload FROM records WHERE owner=? AND id=? AND kind=?').bind(owner,id,kind).first<{payload:string}>();return row?JSON.parse(row.payload) as T:null};

type Options={cashier?:Cashier|null;store?:Album|null;post:Post|null;background:(work:Promise<unknown>)=>void;pace?:Pick<RateLimit,'limit'>;offers?:Offers;now?:number};
export function addonRequest(request:Request,identity:Identity<User>,db:Db,{store,post,background,pace,offers=usual,now=Date.now(),cashier=null}:Options){
  return guarded('addon_failed','Le service est momentanément indisponible. Réessayez dans un instant.',async()=>{
    if(!fromApp(request))return error('Requête refusée.',403);
    const data=await readBody(request,3_000,'Demande trop longue.');
    if(data instanceof Response)return data;
    const parsed=orders.safeParse(data.value);
    if(!parsed.success)return error('Écrivez votre prénom et votre nom, puis réessayez.',422);
    const order=parsed.data;
    if(order.action==='make')return make(request,db,order.quote,{user:await identity(),offers,now});
    if(await tooFast(pace,await placeOf(request)))return error('Trop de demandes. Attendez une minute, puis réessayez.',429);
    const pass=await passOf(db,'addon',order.token,now),shop=pass&&await firmOf(db,pass.company);
    if(!pass||!shop||shop.closed||lockOf(rightsOf(shop.sub,now,offers)))return gone();
    const {company}=shop,owner=pass.company,at=new Date(now).toISOString(),day=today(new Date(now));
    const q=await readRow<Quote>(db,owner,pass.target,'quote'),job=q?.job?await readRow<Visit>(db,owner,q.job,'visit'):null,person=q&&await readRow<Person>(db,owner,q.clientId,'person'),known=await readRow<Seller>(db,owner,'issuer','issuer');
    if(!q||!job||!person)return gone();
    // Les attestations de l'entreprise, jointes à ses devis : la loi demande la décennale avec chacun d'eux.
    const papers=async()=>store&&company.modules.includes('papers')&&!lockOf(rightsOf(shop.sub,now,offers),'papers')?attached(arrange((await db.prepare("SELECT payload FROM records WHERE owner=? AND kind='doc' AND client IS NULL").bind(owner).all<{payload:string}>()).results.map(r=>JSON.parse(r.payload))),day):[];
    if(order.action==='paper'){
      const doc=(await papers()).find(d=>d.id===order.id);
      return doc&&await fileReply(store!,owner,doc,null)||error('Document introuvable.',404);
    }
    // Une urgence acceptée dont la somme se bloque sur la carte : la page propose l'étape suivante, une seule fois.
    const holds=async(q:Quote)=>!!cashier?.hold&&!!q.hold&&!!q.accepted&&!q.refused&&!lockOf(rightsOf(shop.sub,now,offers),'online')&&!await db.prepare("SELECT 1 FROM records WHERE owner=? AND kind='online' AND client=? AND json_extract(payload,'$.target')=? AND json_extract(payload,'$.state') IN ('bloque','paye')").bind(owner,q.clientId,q.id).first();
    // Ce que montre la page : le devis et son travail. Ni l'adresse, ni le téléphone du client : un SMS peut arriver chez quelqu'un d'autre.
    const show=async(q:Quote)=>{
      const {issuer,buyerAddress,buyerContact,signature,proof,chased,...rest}=q;void [issuer,buyerAddress,buyerContact,signature,chased];
      const front=q.issuer??(known&&branded(known,company));
      return reply({...await speaksOf(db,shop,owner,{now,offers},q.clientId),firm:{name:company.name,phone:company.phone,tint:company.tint,logo:await logoOf(db,owner,company.logo)},issuer:front,image:await logoOf(db,owner,front?.logo??''),
        quote:{...rest,address:'',buyerAddress:'',buyerContact:'',signature:'',issuer:null,...(proof&&{proof:{...proof,ip:'',device:''}}),total:quoteTotal(q),where:placeText({...q,address:''},company.trade)},buyer:q.accepted?q.buyer:person.name,job:{label:job.label,date:job.date,time:job.time},state:quoteState(q,day),quit:q.accepted&&await hasQuit(db,owner,q)?'sent':withdrawable(q,day,job)?'open':'',mail:validEmail(person.email),pay:await holds(q),papers:(await papers()).map(({id,label,type})=>({id,label,type})),day});
    };
    if(order.action==='open')return show(q);
    if(order.action==='pay'){
      const card=await holds(q)&&await payPass(db,owner,q.id,'quote',now);
      return card?reply({token:card}):error('Il n’y a rien à bloquer pour ce dépannage.',422);
    }
    const send=(to:string,letter:Letter)=>background((post?post(to,letter):Promise.resolve(false)).catch(()=>false).then(sent=>{if(!sent)failed('guest_mail_failed')}));
    const warn=async(letter:Letter,always=false)=>{if(always||await countUp(db,'nouvelles:'+await spaceFor(owner),oneDay,now)<=newsPerDay)for(const to of shop.bosses)send(to,letter)};
    if(order.action==='withdraw')return await quit(db,{shop:{...shop,owner},q,job,person,name:order.name,mail:order.mail,at,day,send,warn:letter=>warn(letter,true)})??show(q);
    if(q.accepted||q.refused)return error(q.accepted?'Ces travaux sont déjà acceptés.':'Ce devis a été refusé. Appelez '+company.name+'.',409);
    if(q.rev!==order.rev)return error('Ce devis a changé depuis que vous l’avez ouvert. Relisez-le.',409);
    let next:Quote|null={...q,refused:day},text=order.action==='refuse'?order.why:'';
    if(order.action==='accept'){
      if(q.until<day)return error('Ce devis n’est plus valable. Appelez '+company.name+'.',422);
      if(!known||q.lines.some(l=>(known.tax==='franchise')!==(l.rate===0)))return error('Ce devis ne peut pas encore s’accepter en ligne. Appelez '+company.name+'.',422);
      next=await sealQuote(request,accept(q,{accepted:day,signer:order.signer,signature:'',early:order.early&&!!q.withdrawal},branded(known,company),person),at,'link');
      text=(q.urgent?'Dépannage urgent accepté':'Travaux en plus acceptés')+' en ligne par '+order.signer+'.';
    }
    if(!next)return gone();
    const run=({sql,params}:{sql:string;params:(string|number|null)[]})=>db.prepare(sql).bind(...params),adds=await addedBy(db,owner,next);
    const kept={...next,rev:q.rev+1},{before,undone}=noted(owner,q,false,next,'client',now),many=shop.crew>1;
    const results=await db.batch([...(many?[run(before)]:[]),run(change(owner,{...next,proof:undefined},false,at,next,undefined,adds)),...(adds?[run(raise(owner,q.job!,adds))]:[]),...(many?[run(undone)]:[]),
      tellBoss(db,owner,q.clientId,at,day,{about:order.action==='accept'?'accord':'refus',text,quoteId:q.id},onceKept(owner,kept)),...(order.action==='accept'?[keepPass(db,pass.id,addonKept,now)]:[])]);
    // Le travail a été signé, facturé ou réglé entre-temps : son prix ne bouge plus.
    if(!results[many?1:0].meta.changes)return error('Ces travaux ne peuvent plus s’accepter ici. Appelez '+company.name+'.',409);
    if(order.action==='accept'){
      if(validEmail(person.email))send(person.email,copyLetter(company,kept,kept.issuer!));
      await warn(newsLetters.accord(person.name,kept),true);
    }else await warn(newsLetters.refus(person.name,kept));
    return show(kept);
  });
}
async function make(request:Request,db:Db,quote:string,{user,offers,now}:{user:User|null;offers:Offers;now:number}){
  const owner=user?.company;
  if(!user)return error('Connexion requise.',401);
  if(!owner||!await sameSpace(request,owner))return moved();
  if(user.closed)return closedAccount();
  const lock=lockOf(rightsOf(user.sub,now,offers));
  if(lock)return error(lock,402);
  if(!mayWrite(user.role,'quote'))return notAllowed();
  const q=await readRow<Quote>(db,owner,quote,'quote');
  if(!q)return error('Ce devis n’existe plus. Actualise les données.',404);
  if(!q.job||q.accepted||q.refused)return error('Ce lien ne sert qu’à faire accepter des travaux en plus, pas encore acceptés.',422);
  // « shared » ajoute au devis la phrase officielle qui dit où renoncer en ligne.
  if(!q.shared)return error('Ce devis n’est pas encore ouvert à l’accord en ligne. Actualise les données, puis recommence.',422);
  if(await countUp(db,'liens:'+await spaceFor(owner),oneDay,now)>perDay)return error('Tu as déjà fait '+perDay+' liens aujourd’hui. Réessaie demain.',429);
  const secret=newToken(),[made]=await db.batch([makePass(db,{id:await digest(secret),company:owner,kind:'addon',target:quote,parent:'quote',days:addonDays,now}),fewPasses(db,owner,'addon',quote)]);
  return made.meta.changes?reply({token:secret}):error('Ce devis n’existe plus. Actualise les données.',404);
}
