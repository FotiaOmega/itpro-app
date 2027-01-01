import {z} from 'zod';
import {bellSchema,knownBell,type Bell} from '../app/bells';
import {digest} from '../app/seal';
import {admit,guarded,moved,sameSpace,type Identity} from './gate';
import {failed} from './journal';
import {sessionOf,type Account} from './login';
import type {Post} from './mail';
import {countUp} from './pass';
import type {Ringer} from './push';
import {closedAccount,error,hasty,reply,rushed,spaceFor} from './requests';

// Les appareils qu'une personne veut entendre sonner, et ce qui les fait sonner.
// Un appareil est lié à sa connexion : il se tait dès qu'elle finit, sans rien à effacer ailleurs.
type Db=Pick<D1Database,'prepare'|'batch'>;
const oneDay=86_400_000,mostDevices=10,ringsPerDay=300,ringsAtOnce=40;
const orders=z.discriminatedUnion('do',[
 z.object({do:z.literal('voir'),endpoint:z.string().max(800)}).strict(),
 z.object({do:z.literal('on'),bell:bellSchema}).strict(),
 z.object({do:z.literal('off'),endpoint:z.string().max(800)}).strict(),
 z.object({do:z.literal('essai')}).strict()
]);
const idOf=(endpoint:string)=>digest('bell/v1/'+endpoint);

// Sonne sur chaque appareil trouvé. Celui qui n'existe plus sort de la liste, une panne passagère ne l'enlève pas.
type Found={id:string;payload:string};
async function deliver(db:Db,bell:Ringer,rows:Found[],text:string){
  const gone=(await Promise.all(rows.map(async({id,payload})=>{try{return await bell.ring(JSON.parse(payload) as Bell,text)?[]:[id]}catch(cause){failed('push_failed',cause);return []}}))).flat();
  if(gone.length)await db.prepare('DELETE FROM bells WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(gone)).run();
}
const live='SELECT b.id AS id,b.payload AS payload FROM bells b JOIN sessions s ON s.id=b.session JOIN members m ON m.account=b.account ';
// Ces personnes, si elles sont bien de l'entreprise : l'identifiant écrit dans une fiche ne fait jamais sonner quelqu'un d'ailleurs.
export async function ringPeople(db:Db,bell:Ringer,company:string,people:readonly string[],text:string,now=Date.now()){
  if(!people.length||await countUp(db,'sonneries:'+await spaceFor(company),oneDay,now)>ringsPerDay)return;
  const {results}=await db.prepare(live+'WHERE s.expires>? AND m.company=? AND b.account IN (SELECT value FROM json_each(?)) LIMIT '+ringsAtOnce).bind(now,company,JSON.stringify(people)).all<Found>();
  await deliver(db,bell,results,text);
}
// Une nouvelle qui part par e-mail à l'artisan sonne aussi chez lui. Seules les nouvelles portent « bell » : un message à un client n'en a jamais.
export function ringing(post:Post|null,db:Db,bell:Ringer|undefined,now=Date.now):Post|null{
  if(!post||!bell)return post;
  const ring=async(email:string,text:string)=>{
    const {results}=await db.prepare(live+'JOIN accounts a ON a.id=b.account WHERE s.expires>? AND a.email=? LIMIT '+ringsAtOnce).bind(now(),email).all<Found>();
    await deliver(db,bell,results,text);
  };
  return async(to,letter)=>{
    const rung=letter.bell?ring(to,letter.bell).catch(cause=>failed('push_failed',cause)):null,done=await post(to,letter);
    await rung;
    return done;
  };
}

// Inscrire cet appareil, l'enlever, ou l'essayer.
export function bellRequest(request:Request,identity:Identity<Pick<Account,'account'|'company'|'closed'>>,db:Db,{bell,pace,now=Date.now()}:{bell?:Ringer;pace?:Pick<RateLimit,'limit'>;now?:number}){
  return guarded('push_failed','Cet appareil n’a pas répondu. Réessaie dans un moment.',async()=>{
    const found=await admit(request,identity);
    if(found instanceof Response)return found;
    const {user,value}=found,{data:order}=orders.safeParse(value);
    if(!bell)return error('Les notifications ne sont pas encore ouvertes.',404);
    if(!await sameSpace(request,user.company))return moved();
    if(!order)return error('Cet appareil ne peut pas être inscrit.',422);
    if(user.closed)return closedAccount();
    if(await rushed(pace,user.account))return hasty();
    if(order.do==='voir'){
      const on=!!await db.prepare('SELECT 1 FROM bells WHERE id=? AND account=?').bind(await idOf(order.endpoint),user.account).first();
      return reply({key:bell.key,on});
    }
    if(order.do==='off'){
      await db.prepare('DELETE FROM bells WHERE id=? AND account=?').bind(await idOf(order.endpoint),user.account).run();
      return reply({on:false});
    }
    if(order.do==='essai'){
      const {results}=await db.prepare(live+'WHERE s.expires>? AND b.account=? LIMIT '+mostDevices).bind(now,user.account).all<Found>();
      await deliver(db,bell,results,'Ça marche\u00a0: cet appareil te préviendra.');
      return reply({on:true});
    }
    if(!knownBell(order.bell.endpoint)&&!bell.local?.(order.bell.endpoint))return error('Ce navigateur ne permet pas les notifications.',422);
    // Le compte se vérifie dans la même requête que l'écriture. Un téléphone qui change de mains suit celui qui vient de l'activer.
    const id=await idOf(order.bell.endpoint),{meta}=await db.prepare('INSERT INTO bells (id,session,account,payload,at) SELECT ?1,s.id,s.account,?2,?3 FROM sessions s WHERE s.id=?4 AND s.account=?5 AND s.expires>?3 AND (SELECT COUNT(*) FROM bells b WHERE b.account=?5 AND b.id<>?1)<'+mostDevices+' ON CONFLICT(id) DO UPDATE SET session=excluded.session,account=excluded.account,payload=excluded.payload,at=excluded.at')
      .bind(id,JSON.stringify(order.bell),now,await sessionOf(request),user.account).run();
    return meta.changes?reply({on:true}):error('Dix appareils au plus. Enlèves-en un, ou déconnecte tous tes appareils dans les réglages.',409);
  });
}
