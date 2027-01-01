import {z} from 'zod';
import {duesFor,holdDays,payDays,splits,type Online,type PayView} from '../app/checkout';
import {nextSeq,quoteOperation} from '../app/invoicing';
import {newRow} from '../app/kinds';
import {shift,today,type Visit} from '../app/model';
import {balance} from '../app/payments';
import {lockOf,offers as usual,rightsOf,type Offers} from '../app/plans';
import {may} from '../app/roles';
import {digest} from '../app/seal';
import {stillOpen} from '../db/queries';
import type {Cashier,CashNews} from './cashier';
import {rowsOf} from './client-rows';
import {writeDeposit} from './deposit-service';
import {firmOf,logoOf,speaksOf,type Firm} from './firm';
import {guarded,moved,sameSpace,type Identity} from './gate';
import {newsLetters} from './guest-letters';
import {failed} from './journal';
import {placeOf,tooFast,type Account} from './login';
import type {Letter,Post} from './mail';
import {countUp,fewPasses,makePass,newToken,passOf} from './pass';
import {writePayment,type Tied} from './payment-service';
import {closedAccount,error,fromApp,notAllowed,readBody,readBytes,reply,spaceFor} from './requests';

// Le paiement en ligne. Le client paie chez un prestataire, et le journal des règlements reçoit la ligne en même temps que la fiche change d'état :
// les deux, ou rien. De l'argent que le journal ne peut pas noter tout seul est mis « à part », et l'artisan le voit.
type Db=Pick<D1Database,'prepare'|'batch'>;
type User=Pick<Account,'account'|'company'|'closed'|'role'|'sub'>;
const id=z.string().guid(),token=z.string().max(64),oneDay=86_400_000,linksPerDay=100,pagesPerDay=200;
const orders=z.discriminatedUnion('action',[
  z.object({action:z.literal('link'),target:id}).strict(),z.object({action:z.literal('capture'),id,amount:z.number().int().min(1).max(99999999)}).strict(),z.object({action:z.literal('release'),id}).strict(),
  z.object({action:z.literal('open'),token}).strict(),z.object({action:z.literal('start'),token,about:z.enum(['acompte','devis','facture','urgence']),times:z.literal(splits)}).strict(),
  z.object({action:z.literal('test'),token,id,ok:z.boolean()}).strict()
]);
const gone=()=>error('Ce lien n’est plus valable. Demandez-en un nouveau à votre artisan.',404);
type Options={cashier:Cashier|null;post:Post|null;background:(work:Promise<unknown>)=>void;pace?:Pick<RateLimit,'limit'>;offers?:Offers;now?:number};

const onlineRow=async(db:Db,owner:string,id:string)=>{const row=await db.prepare("SELECT payload FROM records WHERE owner=? AND id=? AND kind='online'").bind(owner,id).first<{payload:string}>();return row?JSON.parse(row.payload) as Online:null};
// Une fiche qui n'a pas encore reçu d'argent. « bloque » : la banque le garde, l'artisan ne l'a pas.
const pending="json_extract(payload,'$.restored')='' AND json_extract(payload,'$.state') IN ('ouvert','perime','refuse','bloque')";
type Change=Partial<Pick<Online,'state'|'until'|'key'>>&{got?:number;entry?:number};
// Change l'état, et seulement si la fiche attend encore. « where » : une condition de plus, vraie dans la base au même instant.
// Un nombre passe par un texte : SQLite l'écrirait « 30000.0 » dans la fiche.
function move(db:Db,owner:string,id:string,{got,entry,...words}:Change,where=pending){
  const sets=[...Object.entries(words).map(([name,value])=>({sql:",'$."+name+"',?",value})),...Object.entries({got,entry}).filter(([,n])=>n!==undefined).map(([name,n])=>({sql:",'$."+name+"',CAST(? AS INTEGER)",value:String(n)}))];
  return db.prepare("UPDATE records SET payload=json_set(payload,'$.rev',revision+1"+sets.map(s=>s.sql).join('')+"),revision=revision+1 WHERE owner=? AND id=? AND kind='online' AND "+where).bind(...sets.map(s=>s.value),owner,id);
}
// L'argent est arrivé. La ligne du journal suit les mêmes règles que celle qu'un artisan tape : travail terminé, somme due, devis accepté.
async function settle(db:Db,owner:string,o:Online,{amount,key,now}:{amount:number;key?:string;now:number}){
  const at=new Date(now).toISOString(),day=today(new Date(now));
  // « capture » : une somme bloquée s'encaisse en partie si l'artisan le veut. Sinon, le montant reçu est celui de la page.
  const right=o.state==='bloque'?amount<=o.amount:amount===o.amount;
  for(let turn=0;right&&turn<4;turn++){
    const {rows,book}=await rowsOf(db,owner,o.clientId),q=rows.quotes.find(x=>x.id===o.target),v=rows.visits.find(x=>x.id===(q?.job??(q?'':o.target)));
    const top=await db.prepare("SELECT COALESCE((SELECT MAX(revision) FROM records WHERE owner=?1 AND kind='payment'),0) AS entry,COALESCE((SELECT MAX(revision) FROM records WHERE owner=?1 AND kind IN ('invoice','credit')),0) AS bill").bind(owner).first<{entry:number;bill:number}>();
    const tied:Tied={where:"EXISTS (SELECT 1 FROM records WHERE owner=? AND id=? AND kind='online' AND "+pending+')',params:[owner,o.id],after:entry=>move(db,owner,o.id,{state:'paye',got:amount,entry:entry.seq,...(key&&{key})},'changes()>0')};
    const line={action:'take' as const,seq:top!.entry+1,day,method:'Carte' as const,amount};
    // La facture d'acompte d'un particulier se fait toute seule, à l'adresse qu'il a signée. Sans adresse ou sans identité légale, l'acompte entre seul.
    const bill=q&&!q.job&&book.issuer&&q.buyerAddress?{bill:{seq:top!.bill?top!.bill+1:nextSeq(book),buyer:q.buyer,address:q.buyerAddress,business:false,buyerSiren:'',buyerVat:'',purchase:'',operation:quoteOperation(q)}}:{};
    const out=q&&!q.job?await writeDeposit(db,owner,{...line,quote:q.id,...bill},at,tied):v?await writePayment(db,owner,{...line,target:v.id,rev:v.rev},at,tied):null;
    if(out&&'entry' in out)return;
    // Une autre ligne vient d'entrer au même moment : on relit, puis on recommence. Tout autre refus est définitif.
    if(!out||out.status!==409)break;
  }
  await move(db,owner,o.id,{state:'apart',got:amount,...(key&&{key})}).run();
}
// Le lien d'un paiement : un secret pour une seule fiche. L'espace client et le dépannage urgent en font un aussi.
export async function payPass(db:Db,owner:string,target:string,parent:'quote'|'visit',now:number){
  const secret=newToken(),[made]=await db.batch([makePass(db,{id:await digest(secret),company:owner,kind:'pay',target,parent,days:payDays,now}),fewPasses(db,owner,'pay',target)]);
  return made.meta.changes?secret:'';
}

export function checkoutRequest(request:Request,identity:Identity<User>,db:Db,options:Options){
  const {cashier,pace,offers=usual,now=Date.now()}=options;
  return guarded('checkout_failed','Le paiement est momentanément indisponible. Réessayez dans un instant.',async()=>{
    if(!fromApp(request))return error('Requête refusée.',403);
    const data=await readBody(request,1_000,'Demande trop longue.');
    if(data instanceof Response)return data;
    const parsed=orders.safeParse(data.value);
    if(!parsed.success)return error('Vérifie le montant, puis réessaie.',422);
    const order=parsed.data;
    if(order.action==='link'||order.action==='capture'||order.action==='release'){
      const user=await identity(),owner=user?.company;
      if(!user)return error('Connexion requise.',401);
      if(!owner||!await sameSpace(request,owner))return moved();
      if(!may(user.role,'money'))return notAllowed();
      if(!cashier)return error('Le paiement en ligne n’est pas encore ouvert.',422);
      // Libérer la carte d'un client reste possible sur un compte fermé ou une formule finie : c'est son argent.
      if(order.action==='release')return release(db,owner,order.id,cashier);
      if(user.closed)return closedAccount();
      const lock=lockOf(rightsOf(user.sub,now,offers),'online');
      if(lock)return error(lock,402);
      return order.action==='link'?link(db,owner,order.target,now):capture(db,owner,order,{...options,cashier,now});
    }
    if(await tooFast(pace,await placeOf(request)))return error('Trop de demandes. Attendez une minute, puis réessayez.',429);
    const pass=await passOf(db,'pay',order.token,now),shop=pass&&await firmOf(db,pass.company);
    if(!pass||!shop||shop.closed||!cashier||lockOf(rightsOf(shop.sub,now,offers),'online'))return gone();
    const owner=pass.company,day=today(new Date(now)),target=pass.target;
    const client=(await db.prepare("SELECT client FROM records WHERE owner=? AND id=? AND kind IN ('quote','visit')").bind(owner,target).first<{client:string}>())?.client;
    if(!client)return gone();
    const show=async(url='')=>{
      const {rows,book}=await rowsOf(db,owner,client),found=duesFor(rows,book,target,day);
      if(!found)return gone();
      const {company}=shop,last=rows.more.online.find(o=>o.target===target&&o.state!=='perime'),view:PayView={from:{name:company.name,phone:company.phone,tint:company.tint,logo:await logoOf(db,owner,company.logo)},label:found.label,doc:found.doc,day,test:cashier.name==='simulation',
        dues:found.dues.filter(d=>d.about!=='urgence'||cashier.hold).map(d=>({...d,shares:splits.filter(n=>n===1||cashier.times&&d.about!=='urgence')})),
        last:last?{id:last.id,state:last.state,about:last.about,amount:last.amount,got:last.got,times:last.times,date:last.date,until:last.until}:null};
      return reply({...view,...await speaksOf(db,shop,owner,{now,offers},client),...(url&&{url})});
    };
    if(order.action==='open')return show();
    if(order.action==='test'){
      // Une fausse réponse ne vaut que pour une fausse caisse, et pour la fiche de ce lien.
      const o=cashier.name==='simulation'?await onlineRow(db,owner,order.id):null;
      if(!o||o.target!==target||o.by!=='simulation')return gone();
      if(o.state!=='ouvert')return error('Cette page de paiement a déjà servi.',409);
      await arrived(db,owner,o,{what:!order.ok?'refuse':o.about==='urgence'?'bloque':'paye',amount:o.amount,key:o.key},{...options,now,shop});
      return show();
    }
    const {rows,book}=await rowsOf(db,owner,client),found=duesFor(rows,book,target,day),due=found?.dues.find(d=>d.about===order.about);
    if(!found||!due)return error('Il n’y a plus rien à payer ici.',409);
    if(due.from>day)return error('Vous pourrez payer à partir du '+due.from.split('-').reverse().join('/')+'.',422);
    const hold=due.about==='urgence';
    if(hold?!cashier.hold||order.times!==1:order.times!==1&&!cashier.times)return error('Ce moyen de paiement n’est pas proposé ici.',422);
    if(await countUp(db,'caisse:'+await spaceFor(owner),oneDay,now)>pagesPerDay)return error('Trop de paiements ouverts aujourd’hui. Appelez '+shop.company.name+'.',429);
    const row={...newRow('online',{clientId:client,target,about:due.about,label:found.label,doc:found.doc,amount:due.amount,times:order.times,date:day,at:new Date(now).toISOString(),by:cashier.name}),rev:1};
    // Chaque artisan aura son compte chez le prestataire. Tant qu'il n'existe pas, « account » reste vide.
    const {url,key}=await cashier.open({company:owner,account:'',id:row.id,label:(due.about==='facture'?'Facture ':'Devis ')+found.doc,amount:due.amount,times:order.times,hold,back:new URL(request.url).origin});
    const [,made]=await db.batch([
      db.prepare("UPDATE records SET payload=json_set(payload,'$.state','perime','$.rev',revision+1),revision=revision+1 WHERE owner=? AND kind='online' AND client=? AND json_extract(payload,'$.target')=? AND json_extract(payload,'$.state')='ouvert'").bind(owner,client,target),
      db.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'online',?,1,? WHERE "+stillOpen+" AND EXISTS (SELECT 1 FROM records p WHERE p.owner=? AND p.id=? AND p.kind='person')").bind(owner,row.id,client,JSON.stringify({...row,key}),owner,owner,client)
    ]);
    return made.meta.changes?show(url):gone();
  });
}
async function link(db:Db,owner:string,target:string,now:number){
  const row=await db.prepare("SELECT kind,client FROM records WHERE owner=? AND id=? AND kind IN ('quote','visit')").bind(owner,target).first<{kind:'quote'|'visit';client:string}>();
  if(!row)return error('Cette fiche n’existe plus. Actualise les données.',404);
  const {rows,book}=await rowsOf(db,owner,row.client);
  if(!duesFor(rows,book,target,today(new Date(now)))?.dues.length)return error('Il n’y a rien à payer en ligne pour cette fiche.',422);
  if(await countUp(db,'liens:'+await spaceFor(owner),oneDay,now)>linksPerDay)return error('Tu as déjà fait '+linksPerDay+' liens aujourd’hui. Réessaie demain.',429);
  const token=await payPass(db,owner,target,row.kind,now);
  return token?reply({token}):error('Cette fiche n’existe plus. Actualise les données.',404);
}
const noHold=()=>error('Cette somme n’est plus bloquée. Actualise les données.',409);
async function release(db:Db,owner:string,id:string,cashier:Cashier){
  const o=await onlineRow(db,owner,id);
  if(!o)return error('Ce paiement n’existe pas. Actualise les données.',404);
  if(o.state!=='bloque'||o.restored)return noHold();
  await cashier.release({key:o.key,account:'',id});
  await move(db,owner,id,{state:'libere'},"json_extract(payload,'$.state')='bloque'").run();
  return reply({row:await onlineRow(db,owner,id)});
}
// Encaisser une somme bloquée, une fois le travail terminé. Le prestataire encaisse d'abord, puis le journal le note.
async function capture(db:Db,owner:string,{id,amount}:{id:string;amount:number},{cashier,now}:{cashier:Cashier;now:number}){
  const o=await onlineRow(db,owner,id);
  if(!o)return error('Ce paiement n’existe pas. Actualise les données.',404);
  if(o.state!=='bloque'||o.restored)return noHold();
  const {rows,book}=await rowsOf(db,owner,o.clientId),q=rows.quotes.find(x=>x.id===o.target),v=rows.visits.find((x):x is Visit=>x.id===q?.job);
  if(!v||v.state!=='fini')return error('Termine d’abord le travail.',422);
  const {payable}=balance(rows,v,book.docs);
  if(amount>o.amount||amount>payable)return error('Écris un montant qui ne dépasse ni la somme bloquée, ni ce que ton client doit.',422);
  // Une somme déjà libérée par la banque ne s'encaisse plus : rien n'est noté.
  try{await cashier.capture({key:o.key,account:'',id,amount})}catch{failed('capture_failed');return error('La banque n’a pas encaissé cette somme. Elle est peut-être libérée\u00a0: demande un autre paiement à ton client.',422)}
  await settle(db,owner,o,{amount,now});
  return reply({row:await onlineRow(db,owner,id)});
}
// Ce que le prestataire annonce, ou ce qu'un essai choisit : un seul chemin pour les deux.
async function arrived(db:Db,owner:string,o:Online,{what,amount,key}:Pick<CashNews,'what'|'amount'|'key'>,{post,background,now=Date.now(),shop}:Pick<Options,'post'|'background'|'now'>&{shop:Firm}){
  const waits=(...states:Online['state'][])=>!o.restored&&states.includes(o.state);
  if(what==='paye'&&waits('ouvert','perime','refuse','bloque'))await settle(db,owner,o,{amount,key,now});
  else if(what==='bloque'&&waits('ouvert','perime','refuse')){
    // Une somme bloquée pour autre chose qu'une urgence, ou pas la bonne : l'artisan regarde.
    const right=o.about==='urgence'&&amount===o.amount;
    await move(db,owner,o.id,{state:right?'bloque':'apart',key,until:shift(today(new Date(now)),holdDays)},"json_extract(payload,'$.state') IN ('ouvert','perime','refuse')").run();
  }else if(what==='libere'&&waits('bloque'))await move(db,owner,o.id,{state:'libere'},"json_extract(payload,'$.state')='bloque'").run();
  else if((what==='refuse'||what==='perime')&&waits('ouvert'))await move(db,owner,o.id,{state:what},"json_extract(payload,'$.state')='ouvert'").run();
  else return;
  const next=await onlineRow(db,owner,o.id);
  if(!next||next.state==='refuse'||next.state==='perime')return;
  const letter:Letter=newsLetters.argent(next);
  for(const to of shop.bosses)background((post?post(to,letter):Promise.resolve(false)).catch(()=>false).then(sent=>{if(!sent)failed('guest_mail_failed')}));
}
// Un message du prestataire. Il ne porte aucune session : sa signature est la seule preuve. Reçu deux fois ou dans le désordre, il ne compte qu'une fois,
// parce que la fiche ne change d'état que si elle attend encore.
export function checkoutNews(request:Request,db:Db,options:Options){
  const {cashier,now=Date.now()}=options;
  return guarded('checkout_news_failed','Message non traité.',async()=>{
    if(request.method!=='POST'||!cashier?.news)return error('Requête refusée.',404);
    const body=await readBytes(request,/./,200_000,'Message trop long.');
    if(body instanceof Response)return body;
    const news=await cashier.news(new TextDecoder().decode(body),request.headers.get('stripe-signature'),now);
    if(news==='refused')return error('Signature refusée.',400);
    // « account » : le compte d'un artisan chez le prestataire. Aucun n'est branché : un message qui en porte un n'est pas pour nous.
    const o=news&&!news.account?await onlineRow(db,news.company,news.id):null,shop=o&&await firmOf(db,news!.company);
    if(o&&shop)await arrived(db,news!.company,o,news!,{...options,now,shop});
    return reply({});
  });
}
