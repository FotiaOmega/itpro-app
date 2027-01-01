import {z} from 'zod';
import {today} from '../app/model';
import {shareDays,stored,type Doc} from '../app/papers';
import {lockOf,offers as usual,rightsOf,type Offers} from '../app/plans';
import {mayWrite} from '../app/roles';
import {digest} from '../app/seal';
import {fileReply} from './file-service';
import {firmOf,logoOf,speaksOf} from './firm';
import {guarded,moved,sameSpace,type Identity} from './gate';
import {placeOf,tooFast,type Account} from './login';
import {countUp,cutPasses,fewPasses,makePass,newToken,passOf} from './pass';
import type {Album} from './photo-service';
import {closedAccount,error,fromApp,notAllowed,readBody,reply,spaceFor} from './requests';

// Transmettre un document à quelqu'un qui n'a pas de compte, comme un dossier de litige à un avocat. Le lien ne donne que ce document, trente jours au plus.
// L'artisan voit quand le fichier a été ouvert, et coupe le lien quand il veut. Rien ne dit qui l'a ouvert.
type Db=Pick<D1Database,'prepare'|'batch'>;
type User=Pick<Account,'account'|'company'|'closed'|'role'|'sub'>;
const perDay=50,oneDay=86_400_000,doc=z.string().guid(),token=z.string().max(64);
const orders=z.discriminatedUnion('action',[
  z.object({action:z.enum(['make','cut','state']),doc}).strict(),z.object({action:z.enum(['open','file']),token}).strict()
]);
const gone=()=>error('Ce lien n’est plus valable. Demandez-en un nouveau à l’entreprise.',404);
const readDoc=async(db:Db,owner:string,id:string)=>{const row=await db.prepare("SELECT payload FROM records WHERE owner=? AND id=? AND kind='doc'").bind(owner,id).first<{payload:string}>(),found=row&&JSON.parse(row.payload) as Doc;return found&&stored(found)?found:null};
export function shareRequest(request:Request,identity:Identity<User>,db:Db,{store,pace,offers=usual,now=Date.now()}:{store?:Album|null;pace?:Pick<RateLimit,'limit'>;offers?:Offers;now?:number}={}){
  return guarded('share_failed','Le service est momentanément indisponible. Réessayez dans un instant.',async()=>{
    if(!fromApp(request))return error('Requête refusée.',403);
    const data=await readBody(request,500,'Demande trop longue.');
    if(data instanceof Response)return data;
    const parsed=orders.safeParse(data.value);
    if(!parsed.success)return gone();
    const order=parsed.data;
    if('doc' in order)return manage(request,db,order,{user:await identity(),offers,now});
    if(await tooFast(pace,await placeOf(request)))return error('Trop de demandes. Attendez une minute, puis réessayez.',429);
    const pass=await passOf(db,'file',order.token,now),shop=pass&&await firmOf(db,pass.company),paper=pass&&await readDoc(db,pass.company,pass.target);
    if(!store||!pass||!shop||!paper||shop.closed||lockOf(rightsOf(shop.sub,now,offers),'papers'))return gone();
    if(order.action==='file'){
      const file=await fileReply(store,pass.company,paper,null);
      if(!file)return gone();
      await db.prepare("UPDATE passes SET payload=json_object('seen',?) WHERE id=?").bind(new Date(now).toISOString(),pass.id).run();
      return file;
    }
    const {company}=shop,{label,type,size}=paper;
    return reply({...await speaksOf(db,shop,pass.company,{now,offers}),firm:{name:company.name,phone:company.phone,tint:company.tint,logo:await logoOf(db,pass.company,company.logo)},paper:{label,type,size},until:today(new Date(pass.expires))});
  });
}
async function manage(request:Request,db:Db,{action,doc}:{action:'make'|'cut'|'state';doc:string},{user,offers,now}:{user:User|null;offers:Offers;now:number}){
  const owner=user?.company;
  if(!user)return error('Connexion requise.',401);
  if(!owner||!await sameSpace(request,owner))return moved();
  if(!mayWrite(user.role,'doc'))return notAllowed();
  const state=async()=>{
    const row=await db.prepare("SELECT COUNT(*) AS links,MAX(json_extract(payload,'$.seen')) AS seen FROM passes WHERE company=? AND kind='file' AND target=? AND expires>?").bind(owner,doc,now).first<{links:number;seen:string|null}>();
    return reply({links:row?.links??0,seen:row?.seen??''});
  };
  if(action==='state')return state();
  // Couper reste possible sur un compte fermé ou une formule finie : c'est une protection.
  if(action==='cut'){await cutPasses(db,owner,'file',doc).run();return state()}
  if(user.closed)return closedAccount();
  const lock=lockOf(rightsOf(user.sub,now,offers),'papers');
  if(lock)return error(lock,402);
  if(!await readDoc(db,owner,doc))return error('Ce document n’a pas de fichier, ou n’existe plus. Actualise les données.',404);
  if(await countUp(db,'partages:'+await spaceFor(owner),oneDay,now)>perDay)return error('Tu as déjà préparé '+perDay+' liens aujourd’hui. Réessaie demain.',429);
  const secret=newToken(),[made]=await db.batch([makePass(db,{id:await digest(secret),company:owner,kind:'file',target:doc,parent:'doc',days:shareDays,now}),fewPasses(db,owner,'file',doc)]);
  return made.meta.changes?reply({token:secret}):error('Ce document n’existe plus. Actualise les données.',404);
}
