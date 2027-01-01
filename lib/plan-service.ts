import {z} from 'zod';
import {cycleIds,extraIds,extras,offers as usual,planIds,plans,priceOf,rightsOf,shortage,soldWith,tidy,type Counter,type Cycle,type Extras,type Offers,type PlanId,type Subscription,type Used} from '../app/plans';
import {pretty,today} from '../app/model';
import {may} from '../app/roles';
import {weight} from '../db/queries';
import type {Account} from './login';
import {admit,guarded,moved,sameSpace,type Identity} from './gate';
import {closedAccount,error,notAllowed,readBytes,reply} from './requests';
import type {Promo,Till} from './till';

type Db=Pick<D1Database,'prepare'|'batch'>;
// La ligne de la base, telle quelle. La session la lit avec le compte (« lib/login.ts »).
export type PlanRow={plan:string;cycle:string;status:string;until:number;ending:number;next:string;promo:string;extras:string;fewer:string};
export const planColumns=['plan','cycle','status','until','ending','next','promo','extras','fewer'] as const;
// Une formule que cette version ne connaît plus n'ouvre rien : mieux vaut fermer que deviner.
export const planOf=(row:Partial<PlanRow>|null):Subscription|null=>row?.plan&&planIds.includes(row.plan as PlanId)
 ?{plan:row.plan as PlanId,cycle:row.cycle==='year'?'year':'month',status:row.status as Subscription['status'],until:row.until!,ending:!!row.ending,next:planIds.includes(row.next as PlanId)?row.next as PlanId:'',promo:row.promo??'',extras:JSON.parse(row.extras||'{}'),fewer:row.fewer?JSON.parse(row.fewer):null}:null;

// Le même jour, un mois ou un an plus tard. Le 31 janvier donne le dernier jour de février.
export function after(from:number,cycle:Cycle){
 const date=new Date(from),day=date.getUTCDate();
 date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+(cycle==='year'?12:1));
 date.setUTCDate(Math.min(day,new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate()));
 return date.getTime();
}
const oneDay=86_400_000;
// L'essai d'une entreprise neuve, écrit avec elle. Tant que les abonnements sont fermés, il n'y en a pas.
export const trial=(db:Pick<Db,'prepare'>,company:string,offers:Offers,now:number)=>
 db.prepare("INSERT INTO subscriptions (company,plan,cycle,status,since,until) SELECT id,?,'month','trial',?,? FROM companies WHERE id=? ON CONFLICT DO NOTHING").bind(offers.trialPlan,now,now+offers.trialDays*oneDay,company);

// Prend sur le quota du mois, avant de dépenser quoi que ce soit chez un prestataire. Faux : il n'en reste pas assez, et rien n'est compté.
// Une seule écriture : deux demandes au même instant ne peuvent pas passer sur la dernière unité.
export async function spend(db:Pick<Db,'prepare'>,company:string,kind:Counter,count:number,most:number,month=today().slice(0,7)){
 if(count>most)return false;
 const {meta}=await db.prepare('INSERT INTO usage (company,kind,month,count) VALUES (?,?,?,?) ON CONFLICT(company,kind,month) DO UPDATE SET count=count+excluded.count WHERE count+excluded.count<=?').bind(company,kind,month,count,most).run();
 return !!meta.changes;
}
// Compte ce qui a déjà eu lieu, même au-delà du quota : une conversation commencée va au bout. Renvoie le total du mois.
export const tally=async(db:Pick<Db,'prepare'>,company:string,kind:Counter,count:number,month:string)=>(await db.prepare('INSERT INTO usage (company,kind,month,count) VALUES (?,?,?,?) ON CONFLICT(company,kind,month) DO UPDATE SET count=count+excluded.count RETURNING count').bind(company,kind,month,count).first<{count:number}>())?.count??count;
// Rend ce qui n'a pas servi : le prestataire a refusé, et rien n'est parti.
export const unspend=(db:Pick<Db,'prepare'>,company:string,kind:Counter,count:number,month:string)=>db.prepare('UPDATE usage SET count=MAX(0,count-?) WHERE company=? AND kind=? AND month=?').bind(count,company,kind,month).run();
// Ce que l'entreprise utilise : ses personnes, le poids de ses fichiers, ses compteurs du mois.
export async function usageOf(db:Pick<Db,'batch'|'prepare'>,company:string,month=today().slice(0,7)):Promise<Used&{month:Partial<Record<Counter,number>>}>{
 const [people,files,counts]=await db.batch<{n:number;kind:Counter}>([
  db.prepare('SELECT COUNT(*) AS n FROM members WHERE company=?').bind(company),
  db.prepare('SELECT '+weight+' AS n').bind(company),
  db.prepare('SELECT kind,count AS n FROM usage WHERE company=? AND month=?').bind(company,month)
 ]);
 return {users:people.results[0].n,storage:files.results[0].n,month:Object.fromEntries(counts.results.map(({kind,n})=>[kind,n]))};
}

const code=z.string().trim().toUpperCase().max(30).optional();
const many=z.partialRecord(z.enum(extraIds),z.number().int().min(0).max(50)).default({});
const choice={plan:z.enum(planIds),cycle:z.enum(cycleIds),extras:many};
const orders=z.discriminatedUnion('action',[
 z.object({action:z.literal('see')}).strict(),
 z.object({action:z.literal('price'),...choice,promo:code}).strict(),
 z.object({action:z.literal('start'),...choice,promo:code}).strict(),
 z.object({action:z.literal('change'),...choice}).strict(),
 z.object({action:z.literal('stop')}).strict(),
 z.object({action:z.literal('resume')}).strict()
]);
const failed=(message:string)=>error(message,422);
const noted=(sub:Subscription|null)=>({plan:sub});
type Options={till:Till|null;offers?:Offers;now?:number};

// « Mon abonnement » : voir, demander un prix, commencer, changer, arrêter, reprendre. Le prix est toujours celui du serveur.
export function planRequest(request:Request,identity:Identity<Pick<Account,'account'|'email'|'company'|'closed'|'role'|'sub'>>,db:Db,{till,offers=usual,now=Date.now()}:Options){
 return guarded('plan_failed','Abonnement non modifié. Réessaie dans un instant.',async()=>{
  const asked=await admit(request,identity);
  if(asked instanceof Response)return asked;
  const {company,email,role,closed,sub}=asked.user,parsed=orders.safeParse(asked.value);
  if(!company||!await sameSpace(request,company))return moved();
  if(!may(role,'plan'))return notAllowed();
  if(!parsed.success)return failed('Vérifie les champs du formulaire.');
  const order=parsed.data,read=async()=>planOf(await db.prepare('SELECT '+planColumns.join()+' FROM subscriptions WHERE company=?').bind(company).first<PlanRow>());
  if(order.action==='see')return reply({...noted(sub),used:await usageOf(db,company),prices:offers.prices,selling:offers.open&&!!till,simulated:till?.name==='simulation'});
  if(closed)return closedAccount();
  if(!offers.open)return failed('Arwetowa est en version d’essai\u00a0: tout est ouvert, et il n’y a rien à payer.');

  const state=rightsOf(sub,now,offers).state,running=!!sub&&(state==='active'||state==='late');
  if(order.action==='stop'||order.action==='resume'){
   if(!sub||!running)return failed('Aucun abonnement en cours.');
   if(!till)return failed('Les abonnements ne sont pas encore ouverts.');
   const ending=order.action==='stop',{reference}=(await db.prepare('SELECT reference FROM subscriptions WHERE company=?').bind(company).first<{reference:string}>())!;
   await till.ending(reference,ending);
   await db.prepare('UPDATE subscriptions SET ending=?,next=?,fewer=? WHERE company=? AND until>?').bind(+ending,ending?'':sub.next,!ending&&sub.fewer?JSON.stringify(sub.fewer):'',company,now).run();
   return reply(noted(await read()));
  }

  const chosen={plan:order.plan,cycle:order.cycle,extras:tidy(order.extras as Extras)},sold=soldWith(chosen.plan,offers),odd=extraIds.find(id=>chosen.extras[id]&&!(id in sold));
  if(odd)return failed('«\u00a0'+extras[odd].name+'\u00a0» ne se vend pas avec la formule '+plans[chosen.plan].name+'.');
  const wanted='promo' in order?order.promo:undefined;
  const promo=wanted?await db.prepare('SELECT code,percent,months FROM promos WHERE code=? AND until>? AND used<most').bind(wanted,now).first<Promo>():null;
  if(wanted&&!promo)return failed('Ce code n’existe pas, ou il n’est plus valable. Vérifie-le, ou continue sans code.');
  const price=priceOf(chosen,offers,promo?.percent)!,full=priceOf(chosen,offers)!;
  if(order.action==='price')return reply({price,full,months:promo?.months??0});
  if(!till)return failed('Les abonnements ne sont pas encore ouverts.');
  const small=shortage(chosen.plan,chosen.extras,await usageOf(db,company),offers);
  const ask={...chosen,company,email,price:full,promo,back:new URL(request.url).origin,trial:null as number|null};

  if(order.action==='start'){
   if(running)return failed('Tu as déjà un abonnement. Change de formule au lieu d’en prendre un second.');
   if(small)return failed(small);
   // Les jours d'essai restants ne se perdent pas. Stripe demande au moins deux jours d'avance.
   const from=sub?.status==='trial'&&sub.until>now+2*oneDay?sub.until:now;
   const page=await till.checkout({...ask,trial:from>now?from:null});
   // Avec une page de paiement, seul le message signé du prestataire ouvre l'abonnement. Le retour sur l'application ne prouve rien.
   if(page.url)return reply(page);
   const row=[chosen.plan,chosen.cycle,now,after(from,chosen.cycle),promo?.code??'',JSON.stringify(chosen.extras),till.name];
   await db.batch([
    db.prepare('UPDATE promos SET used=used+1 WHERE code=? AND used<most').bind(promo?.code??''),
    db.prepare("INSERT INTO subscriptions (plan,cycle,since,until,promo,extras,provider,company,status) SELECT ?,?,?,?,?,?,?,?,'active' WHERE ?='' OR changes()>0 ON CONFLICT(company) DO UPDATE SET plan=excluded.plan,cycle=excluded.cycle,status='active',until=excluded.until,ending=0,next='',fewer='',promo=excluded.promo,extras=excluded.extras,provider=excluded.provider").bind(...row,company,promo?.code??'')
   ]);
   return reply(noted(await read()));
  }

  if(!sub||!running)return failed('Aucun abonnement en cours. Choisis d’abord une formule.');
  if(sub.ending)return failed('Ton abonnement est arrêté. Reprends-le avant de changer de formule.');
  if(sub.cycle==='year'&&chosen.cycle==='month')return failed('Ton année est payée jusqu’au '+pretty(today(new Date(sub.until)))+'. Tu pourras passer au mois à cette date.');
  const more=full>=priceOf(sub,offers)!||chosen.cycle!==sub.cycle;
  if(small)return failed(small);
  const {reference}=(await db.prepare('SELECT reference FROM subscriptions WHERE company=?').bind(company).first<{reference:string}>())!;
  await till.change(reference,ask,more);
  const kept=JSON.stringify(chosen.extras);
  // Monter ouvre tout de suite. Descendre garde ce qui est payé jusqu'au bout.
  await (more?db.prepare("UPDATE subscriptions SET plan=?,cycle=?,extras=?,next='',fewer='' WHERE company=?").bind(chosen.plan,chosen.cycle,kept,company)
   :db.prepare('UPDATE subscriptions SET next=?,fewer=? WHERE company=?').bind(chosen.plan===sub.plan?'':chosen.plan,kept===JSON.stringify(tidy(sub.extras))?'':kept,company)).run();
  return reply(noted(await read()));
 });
}

// Un message de Stripe. Il ne porte aucune session : sa signature est la seule preuve. Le même message envoyé deux fois ne compte qu'une fois,
// et un message plus vieux que le dernier appliqué ne revient pas en arrière.
export function planNews(request:Request,db:Db,{till,now=Date.now()}:Options){
 return guarded('plan_news_failed','Message non traité.',async()=>{
  if(request.method!=='POST'||!till?.news)return error('Requête refusée.',404);
  const body=await readBytes(request,/./,200_000,'Message trop long.');
  if(body instanceof Response)return body;
  const news=await till.news(new TextDecoder().decode(body),request.headers.get('stripe-signature'),now);
  if(news==='refused')return error('Signature refusée.',400);
  if(!news||!planIds.includes(news.plan as PlanId))return reply({});
  const mine='EXISTS (SELECT 1 FROM limits WHERE id=? AND count=1)',id='stripe:'+news.id,waits='next=? AND until>=?',stays='fewer=? AND until>=?';
  await db.batch([
   db.prepare('INSERT INTO limits (id,count,expires) VALUES (?,1,?) ON CONFLICT(id) DO UPDATE SET count=count+1').bind(id,now+30*oneDay),
   db.prepare('UPDATE promos SET used=used+1 WHERE code=? AND '+mine+' AND EXISTS (SELECT 1 FROM subscriptions WHERE company=? AND promo!=?)').bind(news.promo,id,news.company,news.promo),
   // Une formule plus petite, ou une extension de moins, est déjà notée chez Stripe, mais elle attend ici la fin de la période payée.
   db.prepare("INSERT INTO subscriptions (company,plan,cycle,status,since,until,ending,next,promo,extras,provider,customer,reference,stamp) SELECT id,?,?,?,?,?,?,'',?,?,'stripe',?,?,? FROM companies WHERE id=? AND "+mine+
    " ON CONFLICT(company) DO UPDATE SET plan=CASE WHEN "+waits+" THEN plan ELSE excluded.plan END,next=CASE WHEN "+waits+" THEN next ELSE '' END,cycle=excluded.cycle,status=excluded.status,until=excluded.until,ending=excluded.ending,promo=excluded.promo,extras=CASE WHEN "+stays+" THEN extras ELSE excluded.extras END,fewer=CASE WHEN "+stays+" THEN fewer ELSE '' END,provider='stripe',customer=excluded.customer,reference=excluded.reference,stamp=excluded.stamp WHERE subscriptions.stamp<=excluded.stamp")
    .bind(news.plan,news.cycle,news.status,now,news.until,+news.ending,news.promo,news.extras,news.customer,news.reference,news.at,news.company,id,news.plan,news.until,news.plan,news.until,news.extras,news.until,news.extras,news.until)
  ]);
  return reply({});
 });
}

// Le renouvellement d'un abonnement simulé, chaque nuit. Stripe renouvelle les siens lui-même et l'annonce.
export async function renewPlans(db:Db,now=Date.now()){
 const {results}=await db.prepare("SELECT company,"+planColumns.join()+" FROM subscriptions WHERE provider='simulation' AND status='active' AND until<=?").bind(now).all<PlanRow&{company:string}>();
 if(results.length)await db.batch(results.map(({company,...row})=>{
  const sub=planOf(row);
  return !sub||sub.ending?db.prepare("UPDATE subscriptions SET status='ended' WHERE company=? AND until=?").bind(company,row.until)
   :db.prepare("UPDATE subscriptions SET plan=?,extras=?,next='',fewer='',until=? WHERE company=? AND until=?").bind(sub.next||sub.plan,JSON.stringify(sub.fewer??sub.extras),after(sub.until,sub.cycle),company,row.until);
 }));
}
