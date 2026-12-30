import {z} from 'zod';
import type {TraceLine} from '../app/traces';
import type {Account} from './login';
import {admit,guarded,type Identity} from './gate';
import {error,reply} from './requests';
import {counterOf,factorOf,proves,tooMany} from './second';
import {base32,lock,newSpares,spareHash,vaultKey} from './totp';
import {trace} from './trace';

type Db=Pick<D1Database,'prepare'|'batch'>;
const code=z.string().max(40);
const envelope=z.union([z.object({read:z.literal(true)}).strict(),z.object({start:z.literal(true)}).strict(),z.object({confirm:code}).strict(),z.object({stop:code}).strict()]);

// La sécurité du compte connecté : son activité, et sa double vérification. Tout porte sur la personne de la session.
export function securityRequest(request:Request,identity:Identity<Account>,db:Db,{key,now=Date.now()}:{key?:string;now?:number}){
  return guarded('security_failed','Demande non confirmée. Réessaie dans un instant.',async()=>{
    const asked=await admit(request,identity);
    if(asked instanceof Response)return asked;
    const {user}=asked,{account}=user,parsed=envelope.safeParse(asked.value);
    if(!parsed.success)return error('Demande incomprise. Actualise la page.',422);
    const command=parsed.data,factor=await factorOf(db,account);
    if('read' in command){
      const {results}=await db.prepare('SELECT at,action,device FROM events WHERE company=? AND account=? ORDER BY at DESC LIMIT 60').bind(user.company,account).all<TraceLine>();
      return reply({events:results,available:!!key||!!factor?.since,since:factor?.since??null,spares:factor?.since?factor.spares.split(' ').filter(Boolean).length:0});
    }
    const vault=await vaultKey(key);
    if(!vault)return error('La double vérification n’est pas encore disponible.',422);
    if('start' in command){
      const secret=crypto.getRandomValues(new Uint8Array(20));
      // Une double vérification déjà active ne se remplace pas : il faut d'abord l'arrêter, avec un code.
      const {meta}=await db.prepare('INSERT INTO factors (account,secret,step,spares) VALUES (?,?,0,?) ON CONFLICT(account) DO UPDATE SET secret=excluded.secret,step=0,spares=excluded.spares WHERE since IS NULL')
        .bind(account,await lock(vault,account,secret),'').run();
      if(!meta.changes)return error('La double vérification est déjà active.',409);
      const text=base32(secret);
      return reply({secret:text,link:'otpauth://totp/Arwetowa:'+encodeURIComponent(user.email)+'?secret='+text+'&issuer=Arwetowa'});
    }
    const stopping='stop' in command;
    if(!factor||!!factor.since!==stopping)return error('Demande dépassée. Ferme cette fenêtre et recommence.',409);
    const answer=await proves(db,key,account,factor,stopping?command.stop:command.confirm,now);
    if(answer==='locked')return error(tooMany,429);
    if(answer==='wrong')return error('Code refusé. Vérifie que l’heure de ton téléphone est réglée automatiquement, puis tape le code affiché maintenant.',422);
    if(stopping){
      await db.batch([db.prepare('DELETE FROM factors WHERE account=? AND since IS NOT NULL').bind(account),trace(db,request,user,'doubleOff',now),db.prepare('DELETE FROM limits WHERE id=?').bind(counterOf(account))]);
      return reply({since:null});
    }
    const spares=newSpares(),kept=(await Promise.all(spares.map(spare=>spareHash(account,spare)))).map(hash=>hash+' ').join('');
    const [done]=await db.batch([db.prepare('UPDATE factors SET since=?,spares=? WHERE account=? AND since IS NULL AND secret=?').bind(now,kept,account,factor.secret),trace(db,request,user,'doubleOn',now)]);
    // Les codes de secours ne s'affichent qu'ici : la base n'en garde que l'empreinte.
    return done.meta.changes?reply({since:now,spares}):error('Demande dépassée. Ferme cette fenêtre et recommence.',409);
  });
}
