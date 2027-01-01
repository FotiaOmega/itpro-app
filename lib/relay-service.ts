import {z} from 'zod';
import {stagesOf} from '../app/deals';
import {newRow,type Row} from '../app/kinds';
import {newPerson,today,type Person} from '../app/model';
import {parisTime} from '../app/paris';
import {photoId} from '../app/photos';
import {lockOf,offers as usual,rightsOf,type Offers} from '../app/plans';
import {mayWrite} from '../app/roles';
import {required} from '../app/lines';
import {digest} from '../app/seal';
import {relayLinkDays} from '../app/site';
import {stillOpen} from '../db/queries';
import {firmOf,logoOf,speaksOf} from './firm';
import {guarded,moved,sameSpace,type Identity} from './gate';
import {failed} from './journal';
import {placeOf,tooFast,type Account} from './login';
import type {Post} from './mail';
import {imageReply,type Album} from './photo-service';
import {countUp,cutPasses,makePass,newToken,passOf} from './pass';
import {relayNews} from './public-letters';
import {closedAccount,error,fromApp,notAllowed,readBody,reply,spaceFor} from './requests';
import {trace} from './trace';

// Passer un chantier à un confrère. Il ouvre un lien personnel, lit le besoin et la commune, puis dit oui ou non.
// Le nom et le téléphone du client ne se montrent qu'à celui qui prend le chantier, et seulement parce que le client a donné son accord.
type Db=Pick<D1Database,'prepare'|'batch'>;
const id=z.string().guid(),token=z.string().max(64),oneDay=86_400_000,perDay=20;
const inside=z.discriminatedUnion('action',[
  z.object({action:z.literal('make'),client:id,mate:z.union([z.literal(''),id]),need:required(1000),agreed:z.literal(true),shots:z.array(id).max(4)}).strict(),
  z.object({action:z.literal('back'),relay:id}).strict(),
  // Le confrère a Arwetowa : il range le chantier dans ses propres fiches.
  z.object({action:z.literal('keep'),token}).strict()
]);
const outside=z.discriminatedUnion('action',[z.object({action:z.enum(['open','take','refuse']),token}).strict(),z.object({action:z.literal('photo'),token,n:z.number().int().min(0).max(3)}).strict()]);
type Relay=Row<'relay'>;
// Seules les photos jointes par ce client à une de ses demandes peuvent partir : jamais celles d'un chantier, ni d'un autre client.
const theirShots="(SELECT COUNT(DISTINCT s.value) FROM json_each(?) s JOIN records f ON f.id=s.value AND f.kind='photo' JOIN records a ON a.owner=f.owner AND a.id=json_extract(f.payload,'$.visit') AND a.kind='ask' WHERE f.owner=? AND a.client=?)=?";
const setState="UPDATE records SET payload=json_set(payload,'$.state',?,'$.answered',?,'$.rev',revision+1),revision=revision+1 WHERE owner=? AND id=? AND kind='relay' AND json_extract(payload,'$.state')";

export function relayRequest(request:Request,identity:Identity<Account>,db:Db,{post=null,background=()=>{},store=null,pace,offers=usual,now=Date.now()}:{post?:Post|null;background?:(work:Promise<unknown>)=>void;store?:Album|null;pace?:Pick<RateLimit,'limit'>;offers?:Offers;now?:number}={}){
  return guarded('relay_failed','Le service est momentanément indisponible. Réessaie dans un instant.',async()=>{
    if(!fromApp(request))return error('Requête refusée.',403);
    const data=await readBody(request,5_000,'Demande trop longue.');
    if(data instanceof Response)return data;
    const open=outside.safeParse(data.value),day=today(new Date(now)),at=new Date(now).toISOString();
    if(open.success){
      // Une photo ne compte pas dans la limite de débit : la page en ouvre quatre d'un coup, et le lien est déjà le bon.
      if(open.data.action!=='photo'&&await tooFast(pace,await placeOf(request)))return error('Trop de demandes. Attendez une minute, puis réessayez.',429);
      return door(db,open.data,{post,background,store,offers,now,day});
    }
    const user=await identity(),parsed=inside.safeParse(data.value),company=user?.company;
    if(!user)return error('Connexion requise.',401);
    if(!parsed.success)return error('Vérifie les champs du formulaire. Sans l’accord de ton client, rien ne part.',422);
    if(!company||!await sameSpace(request,company))return moved();
    if(user.closed)return closedAccount();
    const order=parsed.data;
    if(order.action==='keep')return mayWrite(user.role,'person')?keep(db,order.token,{company,now,at,day}):notAllowed();
    if(!mayWrite(user.role,'relay'))return notAllowed();
    if(order.action==='back'){
      const [done]=await db.batch([db.prepare(setState+" IN ('envoye','refuse')").bind('repris',day,company,order.relay),cutPasses(db,company,'relay',order.relay)]);
      return done.meta.changes?reply({}):error('Ton confrère a déjà pris ce chantier. Appelle-le.',409);
    }
    const lock=lockOf(rightsOf(user.sub,now,offers),'network');
    if(lock)return error(lock,402);
    if(await countUp(db,'relais:'+await spaceFor(company),oneDay,now)>perDay)return error('Tu as déjà transmis '+perDay+' chantiers aujourd’hui. Réessaie demain.',429);
    const secret=newToken(),row:Relay={...newRow('relay',{clientId:order.client,mateId:order.mate,need:order.need,date:day,agreed:day,shots:order.shots}),rev:1};
    const [made]=await db.batch([
      db.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'relay',?,1,? WHERE "+stillOpen+" AND EXISTS (SELECT 1 FROM records p WHERE p.owner=? AND p.id=? AND p.kind='person') AND "+theirShots).bind(company,row.id,order.client,JSON.stringify(row),company,company,order.client,JSON.stringify(order.shots.map(photoId)),company,order.client,order.shots.length),
      trace(db,request,user,'relay',now),
      makePass(db,{id:await digest(secret),company,kind:'relay',target:row.id,parent:'relay',days:relayLinkDays,now})
    ]);
    return made.meta.changes?reply({token:secret,id:row.id}):error('Cette fiche client n’existe plus. Actualise les données.',422);
  });
}

async function find(db:Db,secret:string,now:number){
  const pass=await passOf(db,'relay',secret,now),row=pass&&await db.prepare("SELECT r.payload AS relay,p.payload AS person,m.payload AS mate FROM records r JOIN records p ON p.owner=r.owner AND p.id=r.client AND p.kind='person' LEFT JOIN records m ON m.owner=r.owner AND m.kind='mate' AND m.id=json_extract(r.payload,'$.mateId') WHERE r.owner=? AND r.id=? AND r.kind='relay'").bind(pass.company,pass.target).first<{relay:string;person:string;mate:string|null}>();
  return pass&&row?{pass,relay:JSON.parse(row.relay) as Relay,person:JSON.parse(row.person) as Person,mate:row.mate?(JSON.parse(row.mate) as Row<'mate'>).label:'Ton confrère'}:null;
}
const gone=()=>error('Ce lien ne sert plus. Demandez à votre confrère de vous en envoyer un autre.',404);
const contactOf=({name,phone,email,street,city}:Person)=>({name,phone,email,street,city});
async function door(db:Db,order:z.infer<typeof outside>,{post,background,store,offers,now,day}:{post:Post|null;background:(work:Promise<unknown>)=>void;store:Album|null;offers:Offers;now:number;day:string}){
  const {action,token:secret}=order,found=await find(db,secret,now),shop=found&&await firmOf(db,found.pass.company);
  if(!found||!shop||shop.closed||lockOf(rightsOf(shop.sub,now,offers),'network')||found.relay.state==='repris')return gone();
  const {pass,relay,person,mate}=found,{company}=shop;let {state}=relay;
  if(order.action==='photo'){
    const id=state==='refuse'?'':relay.shots[order.n]??'',kept=id&&await db.prepare("SELECT 1 FROM records WHERE owner=? AND id=? AND kind='photo'").bind(pass.company,photoId(id)).first();
    return kept&&store&&await imageReply(store,pass.company+'/'+id)||error('Photo introuvable.',404);
  }
  if(action!=='open'&&!(action==='take'&&state==='pris')){
    if(state!=='envoye')return error('Vous avez déjà répondu à cette demande.',409);
    const next=action==='take'?'pris':'refuse',done=await db.prepare(setState+"='envoye'").bind(next,day,pass.company,relay.id).run();
    if(!done.meta.changes)return error('Cette demande a changé. Rouvrez le lien.',409);
    state=next;
    if(post)background(Promise.all(shop.bosses.map(to=>post(to,relayNews(mate,next,relay.need)).catch(()=>false).then(sent=>{if(!sent)failed('guest_mail_failed')}))));
  }
  return reply({...await speaksOf(db,shop,pass.company,{now,offers}),from:{name:company.name,contact:company.contact,phone:company.phone,tint:company.tint,logo:await logoOf(db,pass.company,company.logo)},need:relay.need,date:relay.date,city:person.city,photos:store&&state!=='refuse'?relay.shots.length:0,state,contact:state==='pris'?contactOf(person):null});
}
async function keep(db:Db,secret:string,{company,now,at,day}:{company:string;now:number;at:string;day:string}){
  const found=await find(db,secret,now),shop=found&&await firmOf(db,found.pass.company),mine=await firmOf(db,company);
  if(!found||!shop||!mine||found.relay.state!=='pris'||found.pass.company===company)return gone();
  const {relay,person}=found,row:Person={...newPerson(),...contactOf(person),rev:1,prospect:true,origin:'Confrère',plan:person.plan};
  // La demande garde l'identifiant du chantier transmis : le ranger deux fois ne crée rien de plus.
  const ask:Row<'ask'>={...newRow('ask',{clientId:row.id,about:'besoin',from:'client',text:relay.need,date:day,time:parisTime(at),at,via:'confrere',contact:'De la part de '+shop.company.name+(shop.company.phone?', '+shop.company.phone:'')}),id:relay.id,rev:1};
  const deal=mine.company.modules.includes('pipeline')?{...newRow('deal',{clientId:row.id,label:relay.need.split('\n')[0].slice(0,120),stage:stagesOf(mine.company)[0].id,date:day,notes:relay.need}),rev:1}:null;
  const insert='INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,?,?,1,? WHERE '+stillOpen,first=' AND NOT EXISTS (SELECT 1 FROM records a WHERE a.owner=? AND a.id=?)';
  const [made]=await db.batch([
    db.prepare(insert+first).bind(company,row.id,'person',null,JSON.stringify(row),company,company,ask.id),
    ...(deal?[db.prepare(insert+first).bind(company,deal.id,'deal',row.id,JSON.stringify(deal),company,company,ask.id)]:[]),
    db.prepare(insert+first).bind(company,ask.id,'ask',row.id,JSON.stringify(ask),company,company,ask.id)
  ]);
  return made.meta.changes?reply({client:row.id}):error('Ce chantier est déjà dans vos fiches.',409);
}
