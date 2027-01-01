import {z} from 'zod';
import {required} from '../app/lines';
import {featureOf,mostKeys,scopeIds,serviceOf,type KeyLine} from '../app/keys';
import {lockOf,offers as usual,rightsOf,type Offers} from '../app/plans';
import {may} from '../app/roles';
import {digest} from '../app/seal';
import {admit,guarded,moved,sameSpace,type Identity} from './gate';
import type {Account} from './login';
import {newToken} from './pass';
import {closedAccount,error,notAllowed,reply} from './requests';
import type {Services} from './services';
import {trace} from './trace';

// Les accès donnés à d'autres logiciels : les voir, en créer un, le couper. Un accès ouvre les fiches de toute l'entreprise :
// seule la personne qui peut déjà les emporter toutes en donne un. La base n'en garde que l'empreinte.
type Db=Pick<D1Database,'prepare'|'batch'>;
const orders=z.discriminatedUnion('action',[
  z.object({action:z.literal('see')}).strict(),
  z.object({action:z.literal('make'),label:required(60),scope:z.enum(scopeIds),who:z.union([z.literal(''),z.string().guid()]),full:z.boolean()}).strict(),
  z.object({action:z.literal('cut'),id:z.string().regex(/^[0-9a-f]{64}$/)}).strict()
]);
export function keysRequest(request:Request,identity:Identity<Account>,db:Db,{offers=usual,now=Date.now(),services={}}:{offers?:Offers;now?:number;services?:Services}={}){
  return guarded('keys_failed','Rien n’a changé. Réessaie dans un instant.',async()=>{
    const asked=await admit(request,identity);
    if(asked instanceof Response)return asked;
    const {user,value}=asked,parsed=orders.safeParse(value),company=user.company;
    if(!parsed.success)return error('Vérifie les champs du formulaire.',422);
    if(!company||!await sameSpace(request,company))return moved();
    if(!may(user.role,'backup'))return notAllowed();
    const order=parsed.data,see=async(key?:string)=>{
      const {results}=await db.prepare('SELECT id,label,scope,who,whole AS full,hint,made,used FROM keys WHERE company=? ORDER BY made DESC,rowid DESC').bind(company).all<Omit<KeyLine,'full'>&{full:number}>();
      return reply({list:results.map(row=>({...row,full:!!row.full})) satisfies KeyLine[],...(key&&{key})});
    };
    if(order.action==='see')return see();
    if(order.action==='cut'){
      await db.batch([db.prepare('DELETE FROM keys WHERE id=? AND company=?').bind(order.id,company),trace(db,request,user,'keyCut',now)]);
      return see();
    }
    if(user.closed)return closedAccount();
    const need=serviceOf[order.scope],rights=rightsOf(user.sub,now,offers),lock=lockOf(rights,featureOf(order.scope));
    if(need&&!services[need])return error('Cette fonction n’est pas ouverte.',404);
    if(lock)return error(lock,402);
    if(order.scope==='calls'&&!rights.limits.phone)return error('Cette fonction n’a pas encore de quota\u00a0: elle reste fermée.',402);
    const agenda=order.scope==='agenda',who=agenda?order.who:'';
    if(who&&!await db.prepare('SELECT 1 FROM members WHERE company=? AND account=?').bind(company,who).first())return error('Cette personne n’est plus dans ton équipe.',422);
    const key='arw_'+newToken();
    const [made]=await db.batch([
      db.prepare('INSERT INTO keys (id,company,label,scope,who,whole,hint,made) SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM keys WHERE company=?)<?').bind(await digest(key),company,order.label,order.scope,who,+(agenda&&order.full),key.slice(-4),now,company,mostKeys),
      trace(db,request,user,'keyMade',now)
    ]);
    return made.meta.changes?see(key):error('Dix accès suffisent. Coupe ceux qui ne servent plus.',409);
  });
}
