import {z} from 'zod';
import {lockOf,offers as usual,rightsOf,type Offers} from '../app/plans';
import {may,mayWrite} from '../app/roles';
import {digest} from '../app/seal';
import {visioHours,visiosPerDay,type VisioDoor} from '../app/visio';
import {firmOf,logoOf,speaksOf} from './firm';
import {guarded,moved,sameSpace,type Identity} from './gate';
import {placeOf,tooFast,type Account} from './login';
import {countUp,cutPasses,makePass,newToken,passOf} from './pass';
import {closedAccount,error,fromApp,notAllowed,readBody,reply,spaceFor} from './requests';
import type {Services} from './services';

// Le diagnostic en vidéo (« app/visio.ts »). Tout tient dans le lien (table « passes ») : l'offre de l'appareil du client, puis la réponse de celui de l'artisan.
// Elles portent leurs adresses internet : elles s'effacent dès que l'autre les a lues. Aucune image ne passe ici.
type Db=Pick<D1Database,'prepare'|'batch'>;
type User=Pick<Account,'account'|'company'|'closed'|'role'|'sub'>;
type Talk={round:number;by:string;offer?:string;answer?:string};
const id=z.string().guid(),token=z.string().max(64),round=z.number().int().min(0).max(10_000);
// Une description d'appareil (SDP) : du texte simple, une ligne par réglage. Rien d'autre ne passe d'un navigateur à l'autre.
const sdp=z.string().max(30_000).regex(/^v=0\r?\n[\x20-\x7e\t\r\n]*$/);
const orders=z.discriminatedUnion('action',[
  z.object({action:z.literal('make'),client:id}).strict(),z.object({action:z.literal('wait'),client:id,seen:round}).strict(),z.object({action:z.literal('answer'),client:id,round,sdp}).strict(),z.object({action:z.literal('stop'),client:id}).strict(),
  z.object({action:z.literal('open'),token}).strict(),z.object({action:z.literal('offer'),token,sdp}).strict(),z.object({action:z.literal('listen'),token,round}).strict()
]);
const gone=()=>error('Ce lien ne sert plus. Demandez-en un nouveau à l’entreprise.',404);

export function visioRequest(request:Request,identity:Identity<User>,db:Db,{services={},pace,offers=usual,now=Date.now()}:{services?:Services;pace?:Pick<RateLimit,'limit'>;offers?:Offers;now?:number}={}){
  return guarded('visio_failed','La vidéo est momentanément indisponible. Réessayez dans un instant.',async()=>{
    if(!fromApp(request))return error('Requête refusée.',403);
    const relay=services.visio;
    if(!relay)return error('Cette fonction n’est pas ouverte.',404);
    // Une description d'appareil a beaucoup de fins de ligne, qui comptent double une fois écrites en JSON.
    const data=await readBody(request,70_000,'Demande trop longue.');
    if(data instanceof Response)return data;
    const parsed=orders.safeParse(data.value);
    if(!parsed.success)return error('Vérifie les champs du formulaire.',422);
    const order=parsed.data,servers=()=>relay.servers(visioHours*3600);
    if('token' in order){
      if(await tooFast(pace,await placeOf(request)))return error('Trop de demandes. Attendez une minute, puis réessayez.',429);
      const pass=await passOf(db,'visio',order.token,now);
      if(!pass)return gone();
      if(order.action==='listen'){
        const talk=JSON.parse(pass.payload) as Talk;
        if(talk.round!==order.round)return reply({answer:'',over:true});
        if(talk.answer)await db.prepare("UPDATE passes SET payload=json_remove(payload,'$.offer','$.answer') WHERE id=?").bind(pass.id).run();
        return reply({answer:talk.answer??''});
      }
      const shop=await firmOf(db,pass.company);
      if(!shop||shop.closed||lockOf(rightsOf(shop.sub,now,offers),'video'))return gone();
      if(order.action==='offer'){
        const made=await db.prepare("UPDATE passes SET payload=json_object('round',json_extract(payload,'$.round')+1,'by',json_extract(payload,'$.by'),'offer',?) WHERE id=? RETURNING json_extract(payload,'$.round') AS round").bind(order.sdp,pass.id).first<{round:number}>();
        return made?reply({round:made.round}):gone();
      }
      const {company}=shop,view:VisioDoor={from:{name:company.name,phone:company.phone,tint:company.tint,logo:await logoOf(db,pass.company,company.logo)},ice:await servers()};
      return reply({...view,...await speaksOf(db,shop,pass.company,{now,offers},pass.target)});
    }
    const user=await identity(),company=user?.company;
    if(!user)return error('Connexion requise.',401);
    if(!company||!await sameSpace(request,company))return moved();
    if(!mayWrite(user.role,'visit'))return notAllowed();
    // « who » vide : cette personne voit tous les clients. Sinon, seulement ceux de ses travaux, et ses propres liens.
    const {client}=order,who=may(user.role,'everything')?'':user.account,mine=" company=? AND kind='visio' AND target=? AND (?='' OR json_extract(payload,'$.by')=?)",reach=[company,client,who,who];
    // Couper reste possible sur un compte fermé ou une formule finie : c'est une protection.
    if(order.action==='stop'){await db.prepare('DELETE FROM passes WHERE'+mine).bind(...reach).run();return reply({live:false})}
    if(order.action==='wait'){
      const row=await db.prepare('SELECT payload FROM passes WHERE'+mine+' AND expires>?').bind(...reach,now).first<{payload:string}>();
      if(!row)return reply({live:false});
      const talk=JSON.parse(row.payload) as Talk;
      return reply({live:true,round:talk.round,...(talk.round>order.seen&&talk.offer&&{offer:talk.offer,ice:await servers()})});
    }
    if(order.action==='answer'){
      const done=await db.prepare("UPDATE passes SET payload=json_set(payload,'$.answer',?) WHERE"+mine+" AND expires>? AND json_extract(payload,'$.round')=? AND json_extract(payload,'$.offer') IS NOT NULL").bind(order.sdp,...reach,now,order.round).run();
      return done.meta.changes?reply({}):error('Ton client a rouvert sa page. La connexion recommence.',409);
    }
    if(user.closed)return closedAccount();
    const lock=lockOf(rightsOf(user.sub,now,offers),'video');
    if(lock)return error(lock,402);
    const known=await db.prepare("SELECT 1 FROM records p WHERE p.owner=?1 AND p.id=?2 AND p.kind='person' AND (?3='' OR EXISTS (SELECT 1 FROM records v JOIN json_each(v.payload,'$.who') w WHERE v.owner=?1 AND v.kind='visit' AND v.client=?2 AND w.value=?3))").bind(company,client,who).first();
    if(!known)return error('Ce client n’est pas dans tes fiches. Actualise les données.',404);
    if(await countUp(db,'visio:'+await spaceFor(company),86_400_000,now)>visiosPerDay)return error('Tu as préparé beaucoup de liens aujourd’hui. Réessaie demain.',429);
    const secret=newToken(),payload:Talk={round:0,by:user.account};
    await db.batch([cutPasses(db,company,'visio',client),makePass(db,{id:await digest(secret),company,kind:'visio',target:client,parent:'person',payload,days:visioHours/24,now})]);
    return reply({token:secret});
  });
}
