import {z} from 'zod';
import {freeSlots,isFree,type FreeDay,type Slot} from '../app/booking';
import {alsatian} from '../app/dates';
import type {Row} from '../app/kinds';
import {shift,today,type Visit} from '../app/model';
import {parisTime} from '../app/paris';
import {photoId} from '../app/photos';
import {offers as usual,type Offers} from '../app/plans';
import {digest} from '../app/seal';
import {asksPerDay,asksPerPerson,awayOn,backOn} from '../app/site';
import {tongueIds} from '../app/tongues';
import {required,text} from '../app/lines';
import {stillOpen} from '../db/queries';
import {guarded} from './gate';
import {digits,sent,tellBosses,writeLead} from './lead-writer';
import {placeOf,tooFast} from './login';
import type {Post} from './mail';
import {countUp,makePass,newToken,passOf} from './pass';
import {guestPicture,type Album} from './photo-service';
import {privacyHeaders} from './private-response';
import {thanksLetter} from './public-letters';
import {shownAt,type Shown} from './public-page';
import {error,fromApp,readBody,reply,sameApp,spaceFor} from './requests';
import type {Guard} from './turnstile';

// Une demande laissée par quelqu'un qui n'a pas de compte : depuis le site, la carte de visite, ou le lien d'un parrain.
// L'adresse du site désigne l'entreprise, et une entreprise non publiée n'existe pas ici. Rien de ce qu'elle sait déjà n'en ressort.
type Db=Pick<D1Database,'prepare'|'batch'>;
const minute=60_000,oneDay=86_400_000,mailsPerDay=60,mostPhotos=4;
const slug=z.string().regex(/^[a-z0-9-]{3,40}$/),token=z.string().max(64);
const order=z.object({a:slug,name:required(120),phone:z.string().trim().max(35).regex(/^[0-9+ ().-]*$/).refine(p=>!p||digits(p).length>=8),email:z.union([z.literal(''),z.string().trim().email().max(254)]),city:text(100),text:text(2000),
  wish:z.union([z.literal(''),z.string().date()]),part:z.enum(['','am','pm']),hour:z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d)?$/),urgent:z.boolean(),via:z.enum(['site','carte']),p:token,check:z.string().max(2048),lang:z.enum(tongueIds).optional()}).strict()
  .refine(o=>!!o.phone||!!o.email).refine(o=>!!o.hour===false||!!o.wish).refine(o=>!!o.text||!!o.hour);
const gone=()=>error('Cette page n’est pas en ligne. Demandez la bonne adresse à l’entreprise.',404);

// Les créneaux libres, calculés sur le planning du moment. Seul « libre » en sort.
async function slotsOf(db:Db,{company,face,firm}:Shown,now:number):Promise<{days:FreeDay[];people:number}|null>{
  if(!face.booking)return null;
  const rule=firm.site.booking,day=today(new Date(now)),last=shift(day,rule.days+15);
  const [team,...lists]=await db.batch<{n:number;payload:string}>([
    db.prepare("SELECT COUNT(*) AS n FROM members WHERE company=? AND role IN ('gerant','responsable','terrain')").bind(company),
    db.prepare("SELECT payload FROM records WHERE owner=? AND kind='visit' AND json_extract(payload,'$.date') BETWEEN ? AND ?").bind(company,day,last),
    db.prepare("SELECT payload FROM records WHERE owner=? AND kind='ask' AND json_extract(payload,'$.hour')!='' AND json_extract(payload,'$.done')='' AND json_extract(payload,'$.wish')>=?").bind(company,day),
    db.prepare("SELECT payload FROM records WHERE owner=? AND kind='leave' AND json_extract(payload,'$.state')='ok' AND json_extract(payload,'$.to')>=?").bind(company,day)
  ]),[visits,asks,leaves]=lists.map(l=>l.results.map(r=>JSON.parse(r.payload) as Omit<Visit,'kind'>&Pick<Row<'ask'>,'wish'|'hour'>&Pick<Row<'leave'>,'from'|'to'>&{who:string})),people=Math.max(1,team.results[0].n);
  const held:Slot[]=asks.map(a=>({date:a.wish,time:a.hour,minutes:a.minutes||rule.minutes})),off=(date:string)=>new Set(leaves.filter(l=>l.from<=date&&date<=l.to).map(l=>l.who)).size;
  return {people,days:freeSlots({week:firm.site.week,rule,visits,held,people,off,away:firm.away,alsace:alsatian(firm.address),now:{day,time:parisTime(new Date(now).toISOString())}})};
}

type Options={guard:Guard|null;pace?:Pick<RateLimit,'limit'>;post:Post|null;background:(work:Promise<unknown>)=>void;store?:Album|null;offers?:Offers;now?:number};
export function leadRequest(request:Request,db:Db,options:Options){
  return guarded('lead_failed','Le service est momentanément indisponible. Réessayez dans un instant.',async()=>{
    const {pace,store,guard,offers=usual,now=Date.now()}=options,{searchParams}=new URL(request.url);
    if(request.method==='GET'){
      if(searchParams.has('photo'))return gallery(db,store,searchParams,{offers,now});
      if(!sameApp(request))return error('Requête refusée.',403);
      if(await tooFast(pace,await placeOf(request)))return error('Trop de demandes. Attendez une minute, puis réessayez.',429);
      const at=await published(db,searchParams.get('a')??'',{offers,now});
      if(!at)return gone();
      const {face,firm}=at,day=today(new Date(now)),away=awayOn(firm.away,day)?{back:backOn(firm.away,face.week??firm.site.week),text:firm.away.text}:null,from=await passOf(db,'sponsor',searchParams.get('p'),now);
      return reply({name:face.name,job:face.job,words:face.words,logo:face.logo,tint:face.tint,phone:face.phone,quote:face.quote,site:at.site,slots:(await slotsOf(db,at,now))?.days??null,minutes:firm.site.booking.minutes,photos:!!store,away,sponsor:from?.company===at.company,robot:guard?.site??'',open:!!guard,...(at.tongues.length&&{speaks:{tongues:at.tongues,lang:''}})});
    }
    if(!fromApp(request))return error('Requête refusée.',403);
    if(searchParams.has('t'))return picture(request,db,store,searchParams,now);
    const data=await readBody(request,20_000,'Votre message est trop long.');
    if(data instanceof Response)return data;
    const parsed=order.safeParse(data.value);
    if(!parsed.success)return error('Vérifiez votre nom, un moyen de vous répondre et votre besoin, puis réessayez.',422);
    if(await tooFast(pace,await placeOf(request)))return error('Trop de demandes. Attendez une minute, puis réessayez.',429);
    const at=await published(db,parsed.data.a,{offers,now});
    if(!at)return gone();
    if(!guard)return error('Ce formulaire est fermé pour le moment. Appelez l’entreprise.',503);
    if(!await guard.human(parsed.data.check,request))return error('La vérification anti-robot n’a pas abouti. Réessayez.',403);
    return receive(db,parsed.data,at,{...options,now});
  });
}
const published=async(db:Db,name:string,options:{offers:Offers;now:number})=>{const at=slug.safeParse(name).success?await shownAt(db,{slug:name},options):null;return at&&(at.site||at.card)?at:null};

async function receive(db:Db,o:z.infer<typeof order>,at:Shown,{post,background,store,now=Date.now()}:Options){
  const {company:owner,firm}=at,space=await spaceFor(owner),call=firm.phone?' Appelez le '+firm.phone+'.':' Réessayez demain.';
  const who=await digest(owner+'|'+(digits(o.phone)||o.email.toLowerCase()));
  if(await countUp(db,'demande-de:'+who,oneDay,now)>asksPerPerson)return error('Vous avez déjà envoyé plusieurs demandes aujourd’hui.'+call,429);
  if(await countUp(db,'demandes:'+space,oneDay,now)>asksPerDay)return error('Trop de demandes sont arrivées aujourd’hui.'+call,429);
  // La langue de la page au moment d'écrire, gardée sur sa fiche : l'artisan saura dans quelle langue répondre.
  const lang=o.lang&&at.tongues.includes(o.lang)?o.lang:undefined;
  const day=today(new Date(now)),wait=awayOn(firm.away,day),back=wait?backOn(firm.away,at.face.week??firm.site.week):'';
  const free=o.hour?await slotsOf(db,at,now):null,taken=()=>error('Ce créneau vient d’être pris. Choisissez-en un autre.',409);
  if(o.hour&&(!free||!isFree(free.days,{date:o.wish,time:o.hour})))return taken();
  const from=await passOf(db,'sponsor',o.p,now),sponsor=from?.company===owner?from.target:'';
  // Deux visiteurs peuvent choisir le même créneau au même instant : la base recompte pendant l'écriture. Sans place, rien ne s'écrit, ni la fiche ni la demande.
  const room=o.hour?{sql:" AND (SELECT COUNT(*) FROM records h WHERE h.owner=? AND h.kind='ask' AND json_extract(h.payload,'$.done')='' AND json_extract(h.payload,'$.wish')=? AND json_extract(h.payload,'$.hour')=?)<?",params:[owner,o.wish,o.hour,free!.people]}:{sql:'',params:[]};
  const row=await writeLead(db,owner,firm,{name:o.name,phone:o.phone,email:o.email,city:o.city,text:o.text,wish:o.wish,part:o.hour?'':o.part,hour:o.hour,minutes:o.hour?firm.site.booking.minutes:0,urgent:o.urgent,wait,sponsorId:sponsor,via:sponsor?'parrain':o.via,lang},{now,room});
  if(!row)return o.hour?taken():gone();
  await tellBosses(db,owner,row,{post,background,now});
  if(o.email&&await countUp(db,'merci:'+await digest(o.email.toLowerCase()),oneDay,now)<=1&&await countUp(db,'mots-client:'+space,oneDay,now)<=mailsPerDay)background(sent(post,o.email,thanksLetter(firm,{back,date:o.hour?o.wish:'',hour:o.hour},lang)));
  let drop='';
  if(store){
    drop=newToken();
    await makePass(db,{id:await digest(drop),company:owner,kind:'drop',target:row.id,parent:'ask',tries:mostPhotos,days:minute*60/oneDay,now}).run();
  }
  return reply({wait,back,booked:!!o.hour,drop});
}

// Une photo du besoin, juste après la demande. Le jeton ne vaut qu'une heure, pour cette demande, et quatre fois.
async function picture(request:Request,db:Db,store:Album|null|undefined,params:URLSearchParams,now:number){
  const id=params.get('id')??'',cut=Number(params.get('mini')),none=()=>error('Cette photo ne peut plus être ajoutée.',404);
  if(!store||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)||!Number.isInteger(cut)||cut<1)return none();
  const pass=await passOf(db,'drop',params.get('t'),now);
  if(!pass||!(await db.prepare('UPDATE passes SET tries=tries-1 WHERE id=? AND tries>0').bind(pass.id).run()).meta.changes)return none();
  const put=await guestPicture(request,db,store,{owner:pass.company,id,cut,now,late:'Trop de photos sont arrivées aujourd’hui. Votre demande, elle, est bien partie.'});
  if(put instanceof Response)return put;
  const [made]=await db.batch([
    db.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'photo',NULL,1,? WHERE "+stillOpen+" AND EXISTS (SELECT 1 FROM records a WHERE a.owner=? AND a.id=? AND a.kind='ask') ON CONFLICT(owner,id) DO NOTHING")
      .bind(pass.company,photoId(id),JSON.stringify({kind:'photo',id:photoId(id),visit:pass.target,when:'need',at:new Date(now).toISOString(),...put}),pass.company,pass.company,pass.target),
    db.prepare("UPDATE records SET payload=json_set(json_insert(payload,'$.shots[#]',?),'$.rev',revision+1),revision=revision+1 WHERE owner=? AND id=? AND kind='ask' AND json_array_length(payload,'$.shots')<? AND changes()>0").bind(id,pass.company,pass.target,mostPhotos)
  ]);
  return made.meta.changes?reply({}):none();
}
// Une photo de la galerie publiée. Une autre photo de l'entreprise n'existe pas ici.
async function gallery(db:Db,store:Album|null|undefined,params:URLSearchParams,options:{offers:Offers;now:number}){
  const photo=params.get('photo')??'',at=store?await published(db,params.get('a')??'',options):null,none=()=>error('Photo introuvable.',404);
  if(!at?.site||!at.face.gallery.some(g=>g.photo===photo))return none();
  const found=await store!.get(at.company+'/'+photo);
  if(!found)return none();
  const headers=privacyHeaders(true);headers.set('Content-Type','image/jpeg');headers.set('Cache-Control','public, max-age=3600');headers.delete('X-Robots-Tag');
  return new Response(found.body,{headers});
}
