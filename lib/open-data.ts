import {z} from 'zod';
import {newCompany,type Company} from '../app/company';
import {addsPerDay,featureOf,feedFile,feedSpan,isListing,mostRows,outline,type Listing,type Scope} from '../app/keys';
import {required,text} from '../app/lines';
import type {Bill} from '../app/invoicing';
import {today,type Person,type Quote,type Visit} from '../app/model';
import {lockOf,offers as usual,rightsOf,type Offers,type Rights} from '../app/plans';
import {digest} from '../app/seal';
import {awayOn} from '../app/site';
import {answerCall} from './call-service';
import {guarded} from './gate';
import {digits,once,sameId,tellBosses,writeLead} from './lead-writer';
import {placeOf,tooFast} from './login';
import type {Post} from './mail';
import {countUp} from './pass';
import {planColumns,planOf,type PlanRow} from './plan-service';
import {privacyHeaders} from './private-response';
import {error,readBody,reply,rushed,slowly,spaceFor} from './requests';
import type {Services} from './services';
import {mark} from './version';

// Ce qu'un autre logiciel lit ou dépose, avec un accès donné par l'artisan (« app/keys.ts »). Ni cookie, ni session : la page d'un autre site n'en a donc jamais l'usage.
// L'accès désigne l'entreprise et la seule chose permise. Rien dans la demande ne peut en désigner une autre.
type Db=Pick<D1Database,'prepare'|'batch'>;
type Options={services?:Services;offers?:Offers;now?:number;pace?:Pick<RateLimit,'limit'>;post?:Post|null;background?:(work:Promise<unknown>)=>void};
export type Opened={id:string;company:string;scope:Scope;who:string;whole:number;firm:Company;rights:Rights};
const shape=/^arw_[A-Za-z0-9_-]{32}$/,oneDay=86_400_000;

async function openWith(request:Request,db:Db,key:string,scope:Scope,{offers=usual,now=Date.now(),pace}:Options):Promise<Opened|Response>{
  const unknown=async()=>{
    if(await tooFast(pace,await placeOf(request)))return slowly('Trop de demandes. Attends une minute, puis réessaie.');
    const refused=error('Accès inconnu. Vérifie-le, ou demande-en un nouveau à l’entreprise.',401);refused.headers.set('WWW-Authenticate','Bearer realm="Arwetowa"');return refused;
  };
  if(!shape.test(key))return unknown();
  const id=await digest(key),row=await db.prepare('SELECT k.id AS id,k.company AS company,k.scope AS scope,k.who AS who,k.whole AS whole,k.used AS used,c.closed AS closed,c.payload AS payload,'+planColumns.map(name=>'p.'+name+' AS '+name).join()+' FROM keys k JOIN companies c ON c.id=k.company LEFT JOIN subscriptions p ON p.company=c.id WHERE k.id=?').bind(id).first<Omit<Opened,'firm'|'rights'>&PlanRow&{used:number;closed:number|null;payload:string}>();
  if(!row)return unknown();
  if(await rushed(pace,'key:'+id))return slowly('Trop de demandes. Soixante par minute au plus\u00a0: attends une minute, puis réessaie.');
  if(row.closed)return error('Le compte de cette entreprise est fermé.',403);
  const rights=rightsOf(planOf(row),now,offers),lock=lockOf(rights,featureOf(scope));
  if(lock)return error(lock,402);
  if(row.scope!==scope)return error('Cet accès ne permet pas ce geste. Chaque accès ne fait qu’une chose.',403);
  if(now-row.used>=oneDay)await db.prepare('UPDATE keys SET used=? WHERE id=?').bind(now,id).run();
  return {id,company:row.company,scope,who:row.who,whole:row.whole,firm:{...newCompany(),...JSON.parse(row.payload)},rights};
}

const from=z.object({after:z.string().max(200).optional(),limit:z.coerce.number().int().min(1).max(mostRows).default(mostRows),since:z.string().date().optional()}).strict();
const where:Record<Listing,{kinds:string;day:string}>={clients:{kinds:"('person')",day:''},visits:{kinds:"('visit')",day:'$.date'},quotes:{kinds:"('quote')",day:'$.date'},invoices:{kinds:"('invoice','credit')",day:'$.day'}};
async function list(request:Request,db:Db,{company}:Opened,name:Listing,now:number){
  const {searchParams,search}=new URL(request.url),entries=[...searchParams],parsed=from.safeParse(Object.fromEntries(entries)),day=today(new Date(now)),{kinds,day:dated}=where[name];
  if(!parsed.success||new Set(entries.map(([key])=>key)).size<entries.length||parsed.data.since&&!dated)return error('Vérifie les paramètres\u00a0: «\u00a0after\u00a0», «\u00a0limit\u00a0» de 1 à '+mostRows+', et «\u00a0since\u00a0» comme 2027-01-31.',422);
  const {after='',limit,since}=parsed.data;
  // Le repère de l'entreprise n'a pas bougé : aucune fiche n'est relue.
  const tag='"'+(await digest([(await mark(db,company).first<{mark:string}>())?.mark,day,name,search].join('|'))).slice(0,32)+'"';
  if(request.headers.get('if-none-match')?.includes(tag)){const headers=privacyHeaders(true);headers.set('ETag',tag);return new Response(null,{status:304,headers})}
  const {results}=await db.prepare("SELECT r.id AS id,r.payload AS payload"+(name==='visits'?",p.payload AS person,q.payload AS quote FROM records r LEFT JOIN records p ON p.owner=r.owner AND p.id=r.client AND p.kind='person' LEFT JOIN records q ON q.owner=r.owner AND q.id=json_extract(r.payload,'$.quote') AND q.kind='quote'":' FROM records r')
    +' WHERE r.owner=? AND r.kind IN '+kinds+' AND r.id>?'+(since?" AND json_extract(r.payload,'"+dated+"')>=?":'')+' ORDER BY r.id LIMIT ?').bind(company,after,...(since?[since]:[]),limit+1).all<{id:string;payload:string;person?:string|null;quote?:string|null}>();
  const page=results.slice(0,limit),rows=page.map(r=>{
    const row=JSON.parse(r.payload) as unknown,around={day,quotes:r.quote?[JSON.parse(r.quote) as Quote]:[],...(r.person&&{person:JSON.parse(r.person) as Person})};
    return name==='clients'?outline.clients(row as Person):name==='visits'?outline.visits(row as Visit,around):name==='quotes'?outline.quotes(row as Quote,around):outline.invoices(row as Bill);
  }),answer=reply({rows,next:results.length>limit?page.at(-1)!.id:null});
  answer.headers.set('ETag',tag);return answer;
}

const lead=z.object({name:required(120),phone:z.string().trim().max(35).regex(/^[0-9+ ().-]*$/).refine(p=>!p||digits(p).length>=8).default(''),email:z.union([z.literal(''),z.string().trim().email().max(254)]).default(''),city:text(100).default(''),text:required(2000),
  wish:z.union([z.literal(''),z.string().date()]).default(''),urgent:z.boolean().default(false),ref:text(120).default('')}).strict().refine(o=>!!o.phone||!!o.email);
async function add(request:Request,db:Db,{company,firm}:Opened,{post=null,background=()=>{},now=Date.now()}:Options){
  const data=await readBody(request,20_000,'Cette demande est trop longue.');
  if(data instanceof Response)return data;
  const parsed=lead.safeParse(data.value);
  if(!parsed.success)return error('Vérifie la demande\u00a0: «\u00a0name\u00a0» et «\u00a0text\u00a0» sont obligatoires, avec «\u00a0phone\u00a0» ou «\u00a0email\u00a0». Aucun autre champ que ceux du mode d’emploi.',422);
  const {ref,...o}=parsed.data,id=ref?await sameId('lead|'+company+'|'+ref):undefined,there=()=>id?db.prepare("SELECT 1 FROM records WHERE owner=? AND id=?").bind(company,id).first():null;
  if(await there())return reply({id});
  if(await countUp(db,'logiciel:'+await spaceFor(company),oneDay,now)>addsPerDay)return error('Trop de demandes aujourd’hui\u00a0: '+addsPerDay+' par jour au plus.',429);
  const row=await writeLead(db,company,firm,{...o,part:'',hour:'',minutes:0,wait:awayOn(firm.away,today(new Date(now))),sponsorId:'',via:'logiciel'},{now,id,...(id&&{room:once(company,id)})});
  if(!row)return await there()?reply({id}):error('Le compte de cette entreprise est fermé.',403);
  await tellBosses(db,company,row,{post,background,now});
  return reply({id:row.id},201);
}

export function openRequest(request:Request,db:Db,options:Options={}){
  return guarded('open_failed','Arwetowa ne répond pas. Réessaie dans un instant.',async()=>{
    const {now=Date.now()}=options,name=new URL(request.url).pathname.split('/').at(-1)??'',adds=request.method==='POST',calls=adds&&name==='calls',known=adds?calls||name==='leads':isListing(name);
    // Sans service branché, l'adresse des appels n'existe pas.
    if(calls&&!options.services?.appel)return error('Cette fonction n’est pas ouverte.',404);
    const opened=await openWith(request,db,/^Bearer (\S+)$/.exec(request.headers.get('authorization')??'')?.[1]??'',calls?'calls':adds?'add':'read',options);
    if(opened instanceof Response)return opened;
    if(!known)return error('Cette adresse n’existe pas. Relis le mode d’emploi.',404);
    if(calls)return answerCall(request,db,opened,{...options,now});
    return adds?add(request,db,opened,options):list(request,db,opened,name as Listing,now);
  });
}
// Le planning, pour l'agenda d'un téléphone. L'accès est dans l'adresse, car un agenda ne sait rien envoyer d'autre. Il n'ouvre que cela.
export function feedRequest(request:Request,db:Db,options:Options={}){
  return guarded('feed_failed','Arwetowa ne répond pas. Réessaie dans un instant.',async()=>{
    const {now=Date.now()}=options,key=/\/([^/]+)\.ics$/.exec(new URL(request.url).pathname)?.[1]??'',opened=await openWith(request,db,key,'agenda',options);
    if(opened instanceof Response)return opened.status===401||opened.status===403?error('Ce lien d’agenda n’existe plus.',404):opened;
    const {company,firm,who,whole}=opened,[start,end]=feedSpan(today(new Date(now)));
    const {results}=await db.prepare("SELECT r.payload AS payload,p.payload AS person,q.payload AS quote FROM records r LEFT JOIN records p ON p.owner=r.owner AND p.id=r.client AND p.kind='person' LEFT JOIN records q ON q.owner=r.owner AND q.id=json_extract(r.payload,'$.quote') AND q.kind='quote' WHERE r.owner=? AND r.kind='visit' AND json_extract(r.payload,'$.date') BETWEEN ? AND ?").bind(company,start,end).all<{payload:string;person:string|null;quote:string|null}>();
    const headers=privacyHeaders(true);headers.set('Content-Type','text/calendar; charset=utf-8');
    const read=<T>(list:(string|null)[])=>list.flatMap(text=>text?[JSON.parse(text) as T]:[]);
    return new Response(feedFile(read<Visit>(results.map(r=>r.payload)),read<Person>(results.map(r=>r.person)),firm.trade,{who,full:!!whole,quotes:read<Quote>(results.map(r=>r.quote)),now}),{headers});
  });
}
