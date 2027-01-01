import type {Choice,Status} from '../app/plans';

// L'encaissement d'un abonnement. La page de paiement est celle du prestataire : aucun numéro de carte ne passe par Arwetowa.
// Rien n'encaisse vraiment aujourd'hui : une clé de production est refusée ici, et sans clé rien ne se vend.
export type Promo={code:string;percent:number;months:number};
export type Order=Choice&{company:string;email:string;price:number;trial:number|null;promo:Promo|null;back:string};
// Ce que le prestataire annonce, une fois sa signature vérifiée.
export type News={id:string;at:number;company:string;plan:string;cycle:string;extras:string;promo:string;status:Status;until:number;ending:boolean;customer:string;reference:string};
export type Till={
 name:'simulation'|'stripe';
 // Une page de paiement à ouvrir. Sans page, l'abonnement commence tout de suite.
 checkout:(order:Order)=>Promise<{url?:string}>;
 // « now » : le nouveau prix se paie tout de suite. Sinon, il commence à la prochaine échéance.
 change:(reference:string,order:Order,now:boolean)=>Promise<void>;
 ending:(reference:string,ending:boolean)=>Promise<void>;
 // Un message du prestataire. « null » : il est vrai, mais il ne nous concerne pas. « refused » : il ne vient pas de lui.
 news?:(body:string,signature:string|null,now:number)=>Promise<News|null|'refused'>;
};

// Pour les tests et les essais : tout répond oui, et aucun argent ne bouge.
export const simulated:Till={name:'simulation',checkout:async()=>({}),change:async()=>{},ending:async()=>{}};

const version='2026-12-16.endive',late=5*60_000;
const hex=(bytes:ArrayBuffer)=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
// Comparés jusqu'au bout : le temps de réponse ne dit pas combien de signes étaient justes.
function same(a:string,b:string){
 let gap=a.length^b.length;
 for(let i=0;i<a.length;i++)gap|=a.charCodeAt(i)^b.charCodeAt(i%Math.max(1,b.length));
 return !gap;
}
export async function genuine(body:string,header:string|null,secret:string,now:number){
 const parts=(header??'').split(',').map(part=>part.trim().split('=')),at=Number(parts.find(([key])=>key==='t')?.[1]);
 // Un message intercepté ne se rejoue pas plus tard.
 if(!Number.isFinite(at)||Math.abs(now-at*1000)>late)return false;
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const expected=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(at+'.'+body)));
 return parts.some(([key,value])=>key==='v1'&&same(value??'',expected));
}
type Remote={id?:string;type?:string;created?:number;livemode?:boolean;data?:{object?:{id?:string;customer?:string;status?:string;cancel_at?:number|null;cancel_at_period_end?:boolean;metadata?:Record<string,string>;items?:{data?:{id?:string;current_period_end?:number;price?:{product?:string}}[]}}}};
const states:Record<string,Status>={trialing:'active',active:'active',past_due:'late',unpaid:'late',incomplete:'late',canceled:'ended',incomplete_expired:'ended',paused:'ended'};

// Stripe, avec une clé de test seulement : « sk_live_ » n'ouvre rien. Le jour venu, c'est cette ligne qu'il faudra changer, après l'accord de Guillaume (D-097).
export function stripeTill(key:string,secret:string,call:typeof fetch=fetch):Till|null{
 if(!key.startsWith('sk_test_')||!secret)return null;
 async function ask(path:string,form?:Record<string,string>,allowed:string[]=[]){
  const response=await call('https://api.stripe.com/v1/'+path,{method:form?'POST':'GET',headers:{Authorization:'Bearer '+key,'Stripe-Version':version,'Content-Type':'application/x-www-form-urlencoded'},...(form&&{body:new URLSearchParams(form).toString()})});
  const data=await response.json() as Record<string,unknown>&{error?:{code?:string}};
  // Le détail de Stripe peut nommer le client : il ne va ni dans le journal, ni à l'écran.
  if(!response.ok&&!allowed.includes(data.error?.code??''))throw Error('stripe_'+response.status);
  return data;
 }
 const notes=({company,plan,cycle,extras,promo}:Order)=>({company,plan,cycle,extras:JSON.stringify(extras),promo:promo?.code??''});
 const recurring=(start:string,order:Order)=>({[start+'[currency]']:'eur',[start+'[unit_amount]']:String(order.price),[start+'[recurring][interval]']:order.cycle});
 return {
  name:'stripe',
  async checkout(order){
   const {promo}=order,coupon=promo&&'arwetowa-'+promo.code;
   // Un code déjà créé chez Stripe sert encore.
   if(coupon)await ask('coupons',{id:coupon,percent_off:String(promo.percent),duration:'repeating',duration_in_months:String(promo.months)},['resource_already_exists']);
   const line='line_items[0]',extra=Object.fromEntries(Object.entries(notes(order)).map(([name,value])=>['subscription_data[metadata]['+name+']',value]));
   const {url}=await ask('checkout/sessions',{mode:'subscription',locale:'fr',customer_email:order.email,client_reference_id:order.company,
    ...recurring(line+'[price_data]',order),[line+'[price_data][product_data][name]']:'Arwetowa',[line+'[quantity]']:'1',...extra,
    ...(order.trial&&{'subscription_data[trial_end]':String(Math.floor(order.trial/1000))}),...(coupon&&{'discounts[0][coupon]':coupon}),
    success_url:order.back+'/?abonnement=merci',cancel_url:order.back+'/?abonnement=annule'});
   if(typeof url!=='string'||!url.startsWith('https://checkout.stripe.com/'))throw Error('stripe_page');
   return {url};
  },
  async change(reference,order,now){
   const found=await ask('subscriptions/'+encodeURIComponent(reference)) as Remote['data']&{items?:{data?:{id?:string;price?:{product?:string}}[]}},item=found.items?.data?.[0];
   if(!item?.id||!item.price?.product)throw Error('stripe_item');
   await ask('subscriptions/'+encodeURIComponent(reference),{'items[0][id]':item.id,...recurring('items[0][price_data]',order),'items[0][price_data][product]':item.price.product,
    proration_behavior:now?'always_invoice':'none',...Object.fromEntries(Object.entries(notes(order)).map(([name,value])=>['metadata['+name+']',value]))});
  },
  async ending(reference,ending){await ask('subscriptions/'+encodeURIComponent(reference),{cancel_at_period_end:String(ending)})},
  async news(body,signature,now){
   if(!await genuine(body,signature,secret,now))return 'refused';
   const event=JSON.parse(body) as Remote,object=event.data?.object,item=object?.items?.data?.[0],notes=object?.metadata??{};
   // « livemode » : de l'argent vrai. Cette version ne sait pas le traiter, elle ne fait donc rien.
   if(event.livemode||!event.id||!event.type?.startsWith('customer.subscription.')||!object?.id||!notes.company)return null;
   return {id:event.id,at:event.created??0,company:notes.company,plan:notes.plan??'',cycle:notes.cycle??'',extras:notes.extras??'{}',promo:notes.promo??'',
    status:event.type.endsWith('.deleted')?'ended':states[object.status??'']??'late',until:(item?.current_period_end??0)*1000,
    ending:!!object.cancel_at||!!object.cancel_at_period_end,customer:String(object.customer??''),reference:object.id};
  }
 };
}
// Une caisse simulée dit « payé » sans un centime : allumée par erreur en ligne, elle écrirait de faux règlements dans de vrais journaux.
// Elle ne répond donc que sur un ordinateur de développement et sur la version d'essai, faite pour de fausses fiches.
const pretend=['localhost','127.0.0.1','[::1]','essai.itpro68.com'];
export const pretending=(url:string)=>pretend.includes(new URL(url).hostname);
export const tillFor=(env:{PAIEMENT?:string;STRIPE_CLE?:string;STRIPE_SIGNATURE?:string},url:string,call?:typeof fetch):Till|null=>
 env.PAIEMENT==='simulation'?pretending(url)?simulated:null:stripeTill(env.STRIPE_CLE??'',env.STRIPE_SIGNATURE??'',call);
