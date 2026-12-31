import {z} from 'zod';
import {today,type Device} from '../app/model';
import {lockOf,offers as usual,rightsOf,type Offers} from '../app/plans';
import {may,mayRead,mayWrite} from '../app/roles';
import {digest} from '../app/seal';
import {tagDays} from '../app/warranty';
import {firmOf,logoOf,speaksOf} from './firm';
import {guarded,moved,sameSpace,type Identity} from './gate';
import {placeOf,tooFast,type Account} from './login';
import {fewPasses,makePass,newToken,passOf} from './pass';
import {closedAccount,error,fromApp,notAllowed,readBody,reply} from './requests';

// L'étiquette d'un matériel : un QR code collé dessus. Qui le scanne lit la garantie et de quoi appeler l'entreprise, sans rien du client.
// L'entreprise qui l'a collée, elle, y retrouve la fiche. Une étiquette vaut dix ans : on ne la recolle pas chaque année.
type Db=Pick<D1Database,'prepare'|'batch'>;
type User=Pick<Account,'account'|'company'|'closed'|'role'|'sub'>;
const perDevice=20,orders=z.discriminatedUnion('action',[z.object({action:z.literal('make'),device:z.string().guid()}).strict(),z.object({action:z.literal('see'),token:z.string().max(64)}).strict()]);
const gone=()=>error('Cette étiquette ne mène plus à rien. Demandez-en une nouvelle à votre artisan.',404);
const known="SELECT payload FROM records WHERE owner=? AND id=? AND kind='device'";
export function tagRequest(request:Request,identity:Identity<User>,db:Db,{pace,offers=usual,now=Date.now()}:{pace?:Pick<RateLimit,'limit'>;offers?:Offers;now?:number}={}){
  return guarded('tag_failed','Le service est momentanément indisponible. Réessayez dans un instant.',async()=>{
    if(!fromApp(request))return error('Requête refusée.',403);
    const data=await readBody(request,500,'Demande trop longue.');
    if(data instanceof Response)return data;
    const parsed=orders.safeParse(data.value);
    if(!parsed.success)return error('Cette étiquette ne se lit pas. Scannez-la de nouveau.',422);
    const order=parsed.data;
    if(order.action==='make'){
      const user=await identity(),owner=user?.company;
      if(!user)return error('Connexion requise.',401);
      if(!owner||!await sameSpace(request,owner))return moved();
      if(user.closed)return closedAccount();
      const lock=lockOf(rightsOf(user.sub,now,offers),'warranty');
      if(lock)return error(lock,402);
      if(!mayWrite(user.role,'device'))return notAllowed();
      const token=newToken();
      const [made]=await db.batch([makePass(db,{id:await digest(token),company:owner,kind:'tag',target:order.device,parent:'device',days:tagDays,now}),fewPasses(db,owner,'tag',order.device,perDevice)]);
      return made.meta.changes?reply({token}):error('Ce matériel n’existe plus. Actualise les données.',404);
    }
    if(await tooFast(pace,await placeOf(request)))return error('Trop de demandes. Attendez une minute, puis réessayez.',429);
    const pass=await passOf(db,'tag',order.token,now),shop=pass&&await firmOf(db,pass.company);
    if(!pass||!shop||shop.closed||lockOf(rightsOf(shop.sub,now,offers),'warranty'))return gone();
    const row=await db.prepare(known).bind(pass.company,pass.target).first<{payload:string}>(),device=row&&JSON.parse(row.payload) as Device;
    if(!device)return gone();
    // La fiche ne s'ouvre que pour l'entreprise, et pour un technicien seulement chez les clients de ses travaux.
    const user=await identity(),own=user?.company===pass.company&&mayRead(user.role,'device')&&(may(user.role,'everything')||
      !!await db.prepare("SELECT 1 FROM records v,json_each(v.payload,'$.who') w WHERE v.owner=? AND v.client=? AND v.kind='visit' AND w.value=?").bind(pass.company,device.clientId,user.account).first());
    const {company}=shop;
    return reply({...await speaksOf(db,shop,pass.company,{now,offers},device.clientId),firm:{name:company.name,phone:company.phone,tint:company.tint,logo:await logoOf(db,pass.company,company.logo)},item:{label:device.label,until:device.warranty},day:today(new Date(now)),mine:own?{device:device.id,client:device.clientId}:null});
  });
}
