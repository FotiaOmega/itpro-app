import type {Cashing} from '../app/checkout';
import {genuine,pretending} from './till';

// La caisse des artisans : ce qu'un client leur paie en ligne. Ce n'est pas celle des abonnements (« till.ts »), et l'argent n'y passe jamais par ITPRO68 :
// chaque artisan aurait son propre compte chez le prestataire (« account »). Aujourd'hui rien n'est branché, et une clé de production est refusée ici.
export type Order={company:string;account:string;id:string;label:string;amount:number;times:number;hold:boolean;back:string};
export type Held={key:string;account:string;id:string};
export type CashNews={company:string;id:string;account:string;what:'paye'|'bloque'|'refuse'|'libere'|'perime';amount:number;key:string};
export type Cashier=Omit<Cashing,'test'>&{
 name:'simulation'|'stripe';
 // La page où le client paie. Vide : la caisse simulée, dont les réponses se choisissent sur la page d'Arwetowa.
 open:(order:Order)=>Promise<{url:string;key:string}>;
 // Encaisser une somme bloquée, en entier ou en partie, ou la libérer.
 capture:(held:Held&{amount:number})=>Promise<void>;
 release:(held:Held)=>Promise<void>;
 // Un message du prestataire. « null » : il est vrai, mais il ne nous concerne pas. « refused » : il ne vient pas de lui.
 news?:(body:string,signature:string|null,now:number)=>Promise<CashNews|null|'refused'>;
};
export const cashingOf=({name,times,hold}:Cashier):Cashing=>({test:name==='simulation',times,hold});

// Pour les tests et les essais sur un ordinateur : la page montre deux boutons, « accepté » et « refusé », et aucun argent ne bouge.
// Elle sait aussi « payer en trois ou quatre fois », comme le ferait un prêteur : lui paie l'artisan en entier, et le client le rembourse.
export const simulatedCashier:Cashier={name:'simulation',times:true,hold:true,open:async({id})=>({url:'',key:'essai-'+id}),capture:async()=>{},release:async()=>{}};

const version='2026-12-16.endive';
type Remote={id?:string;type?:string;livemode?:boolean;account?:string;data?:{object?:{id?:string;amount_received?:number;amount_capturable?:number;metadata?:Record<string,string>}}};
const whats:Record<string,CashNews['what']>={'payment_intent.succeeded':'paye','payment_intent.amount_capturable_updated':'bloque','payment_intent.payment_failed':'refuse','payment_intent.canceled':'libere','checkout.session.expired':'perime'};
// Stripe, avec une clé de test seulement : « sk_live_ » n'ouvre rien. Il ne sait pas payer en plusieurs fois : c'est le métier d'un prêteur.
export function stripeCashier(key:string,secret:string,call:typeof fetch=fetch):Cashier|null{
 if(!key.startsWith('sk_test_')||!secret)return null;
 // « once » : la même demande envoyée deux fois ne compte qu'une fois.
 async function ask(path:string,account:string,once:string,form:Record<string,string>={}){
  const response=await call('https://api.stripe.com/v1/'+path,{method:'POST',headers:{Authorization:'Bearer '+key,'Stripe-Version':version,'Content-Type':'application/x-www-form-urlencoded','Idempotency-Key':once,...(account&&{'Stripe-Account':account})},body:new URLSearchParams(form).toString()});
  // Le détail de Stripe peut nommer le client : il ne va ni dans le journal, ni à l'écran.
  if(!response.ok)throw Error('stripe_'+response.status);
  return await response.json() as {id?:unknown;url?:unknown};
 }
 return {
  name:'stripe',times:false,hold:true,
  async open({company,account,id,label,amount,hold,back}){
   const line='line_items[0]',notes={company,id},on=(start:string)=>Object.fromEntries(Object.entries(notes).map(([name,value])=>[start+'[metadata]['+name+']',value]));
   const {id:session,url}=await ask('checkout/sessions',account,'open:'+id,{mode:'payment',locale:'fr',client_reference_id:id,'payment_method_types[0]':'card',
    [line+'[price_data][currency]']:'eur',[line+'[price_data][unit_amount]']:String(amount),[line+'[price_data][product_data][name]']:label,[line+'[quantity]']:'1',
    ...on('payment_intent_data'),'metadata[company]':company,'metadata[id]':id,...(hold&&{'payment_intent_data[capture_method]':'manual'}),
    // Le lien secret ne part pas chez Stripe : la page le garde le temps du paiement.
    success_url:back+'/payer',cancel_url:back+'/payer'});
   if(typeof url!=='string'||!url.startsWith('https://checkout.stripe.com/')||typeof session!=='string')throw Error('stripe_page');
   return {url,key:session};
  },
  async capture({key,account,id,amount}){await ask('payment_intents/'+encodeURIComponent(key)+'/capture',account,'capture:'+id,{amount_to_capture:String(amount)})},
  async release({key,account,id}){await ask('payment_intents/'+encodeURIComponent(key)+'/cancel',account,'release:'+id)},
  async news(body,signature,now){
   if(!await genuine(body,signature,secret,now))return 'refused';
   const event=JSON.parse(body) as Remote,object=event.data?.object,{company,id}=object?.metadata??{},what=whats[event.type??''];
   // « livemode » : de l'argent vrai. Cette version ne sait pas le traiter, elle ne fait donc rien.
   if(event.livemode||!what||!company||!id)return null;
   return {company,id,account:event.account??'',what,amount:what==='paye'?object?.amount_received??0:what==='bloque'?object?.amount_capturable??0:0,key:object?.id??''};
  }
 };
}
export const cashierFor=(env:{CAISSE?:string;CAISSE_STRIPE_CLE?:string;CAISSE_STRIPE_SIGNATURE?:string},url:string,call?:typeof fetch):Cashier|null=>
 env.CAISSE==='simulation'?pretending(url)?simulatedCashier:null:stripeCashier(env.CAISSE_STRIPE_CLE??'',env.CAISSE_STRIPE_SIGNATURE??'',call);
