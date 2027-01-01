import {z} from 'zod';
import {required,text} from '../app/lines';
import {pretty,today} from '../app/model';
import {awayOn,backOn,jobName,type Face} from '../app/site';
import {digits,once,sameId,tellBosses,writeLead} from './lead-writer';
import type {Post} from './mail';
import type {Opened} from './open-data';
import {countUp} from './pass';
import {tally} from './plan-service';
import {error,readBody,reply} from './requests';

// La secrétaire téléphonique. Un service extérieur répond au téléphone à la place de l'artisan, avec l'accès qu'il lui a donné (« app/keys.ts »).
// Quand ça sonne, il demande s'il reste des minutes et quoi dire. Quand l'appel est fini, il le dépose. Il ne lit aucune fiche, et aucun son n'entre ici.
type Db=Pick<D1Database,'prepare'|'batch'>;
const oneDay=86_400_000,phone=z.string().trim().max(35).regex(/^[0-9+ ().-]*$/).default('');
const order=z.discriminatedUnion('event',[
  z.object({event:z.literal('ring'),from:phone}).strict(),
  z.object({event:z.literal('end'),ref:required(120),from:phone,seconds:z.number().int().min(0).max(7200),name:text(120).default(''),email:z.union([z.literal(''),z.string().trim().email().max(254)]).default(''),city:text(100).default(''),text:text(2000).default(''),wish:z.union([z.literal(''),z.string().date()]).default(''),urgent:z.boolean().default(false)}).strict()
]);
const spoken=(from:string)=>{const number=digits(from);return number?'Appel du '+(/^0\d{9}$/.test(number)?number.match(/../g)!.join(' '):from):'Appel, numéro masqué'};

export async function answerCall(request:Request,db:Db,{company,firm,rights}:Opened,{post=null,background=()=>{},now}:{post?:Post|null;background?:(work:Promise<unknown>)=>void;now:number}){
  const data=await readBody(request,20_000,'Cet appel est trop long à noter.');
  if(data instanceof Response)return data;
  const parsed=order.safeParse(data.value);
  if(!parsed.success)return error('Vérifie l’appel\u00a0: «\u00a0event\u00a0», «\u00a0ref\u00a0» et «\u00a0seconds\u00a0» sont obligatoires à la fin. Aucun enregistrement, et aucun autre champ que ceux du mode d’emploi.',422);
  const call=parsed.data,day=today(new Date(now)),month=day.slice(0,7),most=rights.limits.phone,used=async()=>(await db.prepare("SELECT count FROM usage WHERE company=? AND kind='phone' AND month=?").bind(company,month).first<{count:number}>())?.count??0,rest=(count:number)=>Math.max(0,most-count);
  if(call.event==='ring'){
    // Les horaires et la zone ne se disent que s'ils sont publiés : ceux de départ n'ont été choisis par personne.
    const left=rest(await used()),site=await db.prepare('SELECT payload FROM sites WHERE company=? AND site=1').bind(company).first<{payload:string}>(),face=site&&JSON.parse(site.payload) as Face,back=awayOn(firm.away,day)?backOn(firm.away,face?.week??null):'',hello='Bonjour, vous êtes chez '+firm.name+'. ';
    return reply({answer:left>0,left,
      say:left>0?hello+'Je suis un assistant automatique'+(back?', et l’entreprise est absente jusqu’au '+pretty(back):', et personne ne peut répondre pour le moment')+'. Dites-moi votre nom, votre commune et ce qu’il vous faut\u00a0: l’entreprise vous rappelle.':hello+'Personne ne peut répondre pour le moment. Rappelez un peu plus tard.',
      firm:{name:firm.name,job:jobName(firm.trade),city:face?.city??'',zone:face?.zone??[],hours:face?.week??null,away:back}});
  }
  // Une minute commencée compte. Elle se compte une seule fois, même si le service renvoie l'appel.
  const minutes=Math.max(1,Math.ceil(call.seconds/60)),key='appel|'+company+'|'+call.ref;
  if(!call.name&&!call.text){
    const first=await countUp(db,'appel:'+await sameId(key),2*oneDay,now)===1;
    return reply({left:rest(first?await tally(db,company,'phone',minutes,month):await used())});
  }
  const id=await sameId(key),there=()=>db.prepare('SELECT 1 FROM records WHERE owner=? AND id=?').bind(company,id).first();
  const row=await writeLead(db,company,firm,{name:call.name||spoken(call.from),phone:call.from,email:call.email,city:call.city,text:call.text,wish:call.wish,urgent:call.urgent,part:'',hour:'',minutes:0,wait:awayOn(firm.away,day),sponsorId:'',via:'appel'},{now,id,room:once(company,id)});
  if(!row)return await there()?reply({id,left:rest(await used())}):error('Le compte de cette entreprise est fermé.',403);
  const left=rest(await tally(db,company,'phone',minutes,month));
  await tellBosses(db,company,row,{post,background,now,more:left?left<=10||left*5<=most?'Il te reste '+left+' minute'+(left>1?'s':'')+' de téléphone ce mois-ci.':'':'Tes minutes du mois sont finies\u00a0: le service ne décroche plus jusqu’au mois prochain.'});
  return reply({id:row.id,left},201);
}
