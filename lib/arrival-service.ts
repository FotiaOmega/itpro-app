import {z} from 'zod';
import {arrivalHours,canLeave,freshMinutes,givenName,maxWait,minWait,type ArrivalView} from '../app/arrival';
import {today,type Visit} from '../app/model';
import {parisTime} from '../app/paris';
import {lockOf,offers as usual,rightsOf,type Offers} from '../app/plans';
import {may,mayWrite} from '../app/roles';
import {digest} from '../app/seal';
import {spotOf} from '../app/spot';
import {firmOf,logoOf,speaksOf} from './firm';
import {guarded,moved,sameSpace,type Identity} from './gate';
import {placeOf,tooFast,type Account} from './login';
import {cutPasses,makePass,newToken,passOf} from './pass';
import {closedAccount,error,fromApp,notAllowed,readBody,reply} from './requests';

// Le suivi d'une arrivée. Tout tient dans le lien (table « passes ») : l'heure prévue, et la dernière position si elle est partagée.
// Rien n'entre dans les fiches, ni dans l'historique. Dans l'entreprise, personne ne lit cette position : seul le client la voit, tant qu'elle est fraîche.
type Db=Pick<D1Database,'prepare'|'batch'>;
type User=Pick<Account,'account'|'company'|'closed'|'role'|'sub'>;
type Trip={who:string;by:string;start:number;eta:number;spot?:string;at?:number};
const id=z.string().guid(),minutes=z.number().int().min(minWait).max(maxWait),aMinute=60_000;
const orders=z.discriminatedUnion('action',[
  z.object({action:z.enum(['go','late']),visit:id,minutes}).strict(),z.object({action:z.literal('stop'),visit:id}).strict(),z.object({action:z.literal('hide'),visit:id}).strict(),z.object({action:z.literal('state'),visit:id}).strict(),
  z.object({action:z.literal('here'),visit:id,spot:z.string().max(60)}).strict(),z.object({action:z.literal('open'),token:z.string().max(64)}).strict()
]);
// Un travail pas encore commencé, que cette personne peut ouvrir. « who » vide : elle les voit tous.
const ahead="EXISTS (SELECT 1 FROM records v WHERE v.owner=? AND v.id=? AND v.kind='visit' AND json_extract(v.payload,'$.state')='plan' AND (?='' OR EXISTS (SELECT 1 FROM json_each(v.payload,'$.who') w WHERE w.value=?)))";
const clock=(at:number)=>parisTime(new Date(at).toISOString()),left=(from:number,to:number)=>Math.max(0,Math.ceil((to-from)/aMinute));
const gone=()=>error('Ce suivi est terminé.',404);

export function arrivalRequest(request:Request,identity:Identity<User>,db:Db,{pace,offers=usual,now=Date.now()}:{pace?:Pick<RateLimit,'limit'>;offers?:Offers;now?:number}={}){
  return guarded('arrival_failed','Le service est momentanément indisponible. Réessayez dans un instant.',async()=>{
    if(!fromApp(request))return error('Requête refusée.',403);
    const data=await readBody(request,500,'Demande trop longue.');
    if(data instanceof Response)return data;
    const parsed=orders.safeParse(data.value);
    if(!parsed.success)return error('Vérifie les champs du formulaire.',422);
    const order=parsed.data;
    if(order.action==='open')return await tooFast(pace,await placeOf(request))?error('Trop de demandes. Attendez une minute, puis réessayez.',429):door(db,order.token,{offers,now});
    const user=await identity(),company=user?.company;
    if(!user)return error('Connexion requise.',401);
    if(!company||!await sameSpace(request,company))return moved();
    if(!mayWrite(user.role,'visit'))return notAllowed();
    const {visit}=order,who=may(user.role,'everything')?'':user.account,reach=[company,visit,who,who];
    const trip=async()=>{const row=await db.prepare("SELECT id,payload FROM passes WHERE company=? AND kind='arrival' AND target=? AND expires>? AND "+ahead).bind(company,visit,now,...reach).first<{id:string;payload:string}>();return row&&{id:row.id,...JSON.parse(row.payload) as Trip}};
    if(order.action==='state'){const t=await trip();return reply(t?{live:true,eta:clock(t.eta),by:t.by,mine:t.who===user.account,shared:!!t.at&&now-t.at<=freshMinutes*aMinute}:{live:false})}
    // Couper ou cacher reste possible sur un compte fermé ou une formule finie : c'est une protection.
    if(order.action==='stop'){await db.prepare("DELETE FROM passes WHERE company=? AND kind='arrival' AND target=? AND (?='' OR json_extract(payload,'$.who')=?)").bind(company,visit,who,user.account).run();return reply({live:false})}
    if(order.action==='hide'){await db.prepare("UPDATE passes SET payload=json_remove(payload,'$.spot','$.at') WHERE company=? AND kind='arrival' AND target=? AND (?='' OR json_extract(payload,'$.who')=?)").bind(company,visit,who,user.account).run();return reply({})}
    if(user.closed)return closedAccount();
    const lock=lockOf(rightsOf(user.sub,now,offers),'arrival');
    if(lock)return error(lock,402);
    if(order.action==='here'){
      const spot=spotOf(order.spot);
      if(!spot)return error('Position illisible.',422);
      const firm=await db.prepare("SELECT json_extract(payload,'$.live') AS live FROM companies WHERE id=?").bind(company).first<{live:number}>();
      if(firm?.live!==1)return error('Ton entreprise n’a pas ouvert le partage de position.',403);
      // La position ne vient que de la personne qui est en route. Travail commencé ou lien coupé : son téléphone apprend qu'il peut s'arrêter.
      const done=await db.prepare("UPDATE passes SET payload=json_set(payload,'$.spot',?,'$.at',CAST(? AS INTEGER)) WHERE company=? AND kind='arrival' AND target=? AND expires>? AND json_extract(payload,'$.who')=? AND "+ahead).bind(spot,String(now),company,visit,now,user.account,...reach).run();
      return reply({live:done.meta.changes>0});
    }
    const eta=now+order.minutes*aMinute;
    if(order.action==='late'){
      const done=await db.prepare("UPDATE passes SET payload=json_set(payload,'$.eta',CAST(? AS INTEGER)) WHERE company=? AND kind='arrival' AND target=? AND expires>? AND "+ahead).bind(String(eta),company,visit,now,...reach).run();
      return done.meta.changes?reply({live:true,eta:clock(eta)}):error('Ce suivi est terminé. Prépare un autre message.',409);
    }
    const job=await db.prepare("SELECT json_extract(payload,'$.state') AS state,json_extract(payload,'$.date') AS date,json_extract(payload,'$.place') AS place FROM records WHERE owner=? AND id=? AND "+ahead).bind(company,visit,...reach).first<Pick<Visit,'state'|'date'|'place'>>();
    if(!job||!canLeave(job,today(new Date(now))))return error('Ce travail a déjà commencé, ou n’est plus prévu aujourd’hui. Actualise les données.',422);
    const me=await db.prepare("SELECT m.name AS name,m.role AS role,json_extract(c.payload,'$.contact') AS contact FROM members m JOIN companies c ON c.id=m.company WHERE m.company=? AND m.account=?").bind(company,user.account).first<{name:string|null;role:string;contact:string|null}>();
    const secret=newToken(),payload:Trip={who:user.account,by:givenName(me?.name||(user.role==='gerant'?me?.contact:'')||''),start:now,eta};
    await db.batch([cutPasses(db,company,'arrival',visit),makePass(db,{id:await digest(secret),company,kind:'arrival',target:visit,parent:'visit',payload,days:arrivalHours/24,now})]);
    return reply({token:secret,eta:clock(eta),by:payload.by,live:true});
  });
}

// Ce que voit le client. Le travail a commencé, le lien est coupé ou trop vieux : plus rien, et la position s'efface.
async function door(db:Db,token:string,{offers,now}:{offers:Offers;now:number}){
  const pass=await passOf(db,'arrival',token,now);
  if(!pass)return gone();
  const there=await db.prepare('SELECT 1 WHERE '+ahead).bind(pass.company,pass.target,'','').first();
  if(!there){await cutPasses(db,pass.company,'arrival',pass.target).run();return gone()}
  const shop=await firmOf(db,pass.company);
  if(!shop||shop.closed||lockOf(rightsOf(shop.sub,now,offers),'arrival'))return gone();
  const {company}=shop,{by,start,eta,spot='',at=0}=JSON.parse(pass.payload) as Trip,fresh=!!spot&&now-at<=freshMinutes*aMinute;
  const view:ArrivalView={from:{name:company.name,phone:company.phone,tint:company.tint,logo:await logoOf(db,pass.company,company.logo)},by,eta:clock(eta),left:left(now,eta),total:left(start,eta),spot:fresh?spot:'',ago:fresh?Math.floor((now-at)/aMinute):0};
  const client=(await db.prepare("SELECT client FROM records WHERE owner=? AND id=? AND kind='visit'").bind(pass.company,pass.target).first<{client:string}>())?.client;
  return reply({...view,...await speaksOf(db,shop,pass.company,{now,offers},client)});
}
