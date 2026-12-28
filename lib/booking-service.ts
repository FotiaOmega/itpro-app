import {z} from 'zod';
import {askSchema,deskSchema,freeTimes,newDesk,spot,type Desk} from '../app/booking';
import type {Company} from '../app/company';
import {digest} from '../app/seal';
import {stillOpen} from '../db/queries';
import {allow} from './limits';
import {invited,placeOf,tooFast,type Account,type Pace} from './login';
import type {Post} from './mail';
import {closedAccount,error,fromApp,readBody,reply,spaceFor} from './requests';
import type {Guard} from './turnstile';
import {countVolume} from './volume';

// La page de rendez-vous d'une entreprise. Son adresse est publique : elle ne donne que des heures libres, et ne reçoit que des demandes.
type Db=Pick<D1Database,'prepare'|'batch'>;
const tooLong='Demande trop longue.',day=86_400_000;
const perPlace=5,perDesk=30,mostWaiting=40;
export type DeskRow={id:string;open:number;desk:string;line:number};
export const deskOf=(db:Pick<D1Database,'prepare'>,owner:string)=>db.prepare('SELECT id,open,payload AS desk,EXISTS (SELECT 1 FROM lines WHERE company=desks.company) AS line FROM desks WHERE company=?').bind(owner);
export const readDesk=(row?:DeskRow):Desk|null=>row?{id:row.id,open:!!row.open,line:!!row.line,settings:{...newDesk(),...JSON.parse(row.desk)}}:null;
// Dix signes sans ceux qui se confondent : assez courts pour un SMS, trop nombreux pour être devinés.
const letters='abcdefghjkmnpqrstuvwxyz23456789';
const address=()=>{
  let id='';
  while(id.length<10){const [n]=crypto.getRandomValues(new Uint8Array(1));if(n<248)id+=letters[n%letters.length]}
  return id;
};

const asked=z.discriminatedUnion('action',[
  z.object({action:z.literal('save'),open:z.boolean(),value:deskSchema}).strict(),
  z.object({action:z.literal('drop'),id:z.string().regex(/^(ask|call):[0-9a-f-]{36}$/)}).strict()
]);
// L'artisan règle sa page, ou classe une demande et un appel.
export async function deskRequest(request:Request,identity:()=>Promise<Pick<Account,'company'|'closed'>|null>,db:Db,now=Date.now()){
  try{
    const user=await identity();
    if(!user)return error('Connexion requise.',401);
    if(!fromApp(request))return error('Requête refusée.',403);
    const data=await readBody(request,4_000,tooLong);
    if(data instanceof Response)return data;
    const parsed=asked.safeParse(data.value),owner=user.company;
    if(!parsed.success)return error(parsed.error.issues.find(i=>i.code==='custom')?.message||'Vérifie les jours, les heures et le message.',422);
    if(!owner||request.headers.get('x-app-space')!==await spaceFor(owner))return error('Espace modifié. Rouvre l’application.',412);
    if(user.closed)return closedAccount();
    const cmd=parsed.data;
    if(cmd.action==='drop'){
      await db.prepare("DELETE FROM records WHERE owner=? AND id=? AND kind IN ('ask','call')").bind(owner,cmd.id).run();
      return reply({dropped:cmd.id});
    }
    if(!await countVolume(db,owner,1,now))return error('Tu as enregistré trop de données en une journée. Réessaie demain.',429);
    // L'adresse ne change jamais : elle est peut-être déjà imprimée ou envoyée.
    const [saved,read]=await db.batch<DeskRow>([
      db.prepare('INSERT INTO desks (company,id,open,payload) SELECT ?,?,?,? WHERE '+stillOpen+' ON CONFLICT(company) DO UPDATE SET open=excluded.open,payload=excluded.payload').bind(owner,address(),Number(cmd.open),JSON.stringify(cmd.value),owner),
      deskOf(db,owner)
    ]);
    return saved.meta.changes?reply({desk:readDesk(read.results[0])}):closedAccount();
  }catch{return error('Réglage non confirmé. Vérifie ta connexion et réessaie.',503)}
}

const visit=z.discriminatedUnion('action',[
  z.object({action:z.literal('see')}).strict(),
  z.object({action:z.literal('ask'),human:z.unknown().optional(),...askSchema.shape}).strict()
]);
// Ce que demande la page publique. Ce qui se lit ici est vouvoyé.
export async function bookingRequest(request:Request,{db,post,guard,background,pace,allowed,now=Date.now()}:Pace&{db:Db;allowed:string|null|undefined;post:Post|null;guard:Guard|null;background:(work:Promise<unknown>)=>void;now?:number}){
  if(!fromApp(request))return error('Requête refusée.',403);
  try{
    const place=await placeOf(request);
    if(await tooFast(pace,place))return error('Trop de demandes. Attendez une minute, puis réessayez.',429);
    const data=await readBody(request,6_000,tooLong);
    if(data instanceof Response)return data;
    const {desk:id,...rest}=(data.value&&typeof data.value==='object'?data.value:{}) as Record<string,unknown>;
    const closed=()=>error('Cette page n’est pas ouverte. Appelez directement l’entreprise.',404);
    if(typeof id!=='string'||!/^[a-z2-9]{10}$/.test(id))return closed();
    const found=await db.prepare('SELECT d.company AS owner,d.payload AS desk,c.payload AS company FROM desks d JOIN companies c ON c.id=d.company WHERE d.id=? AND d.open=1 AND c.closed IS NULL').bind(id).first<{owner:string;desk:string;company:string}>();
    if(!found)return closed();
    // Un artisan qui n'est plus invité ne lirait pas ces demandes : sa page ne reçoit plus le nom ni le téléphone de personne.
    const mine=await db.prepare('SELECT a.email AS email FROM members m JOIN accounts a ON a.id=m.account WHERE m.company=?').bind(found.owner).all<{email:string}>();
    if(!mine.results.some(row=>invited(allowed,row.email)))return closed();
    const {owner}=found,company=JSON.parse(found.company) as Company,settings={...newDesk(),...JSON.parse(found.desk)};
    // L'heure et la durée suffisent : les notes, les prix et les signatures ne quittent pas la base.
    const {results}=await db.prepare("SELECT json_object('kind',kind,'date',json_extract(payload,'$.date'),'time',json_extract(payload,'$.time'),'minutes',json_extract(payload,'$.minutes')) AS payload FROM records WHERE owner=? AND (kind='ask' OR (kind='visit' AND json_extract(payload,'$.state') IN ('plan','actif')))").bind(owner).all<{payload:string}>();
    const rows=results.map(row=>JSON.parse(row.payload) as {kind:string;date:string;time:string;minutes:number}),busy=rows.map(r=>spot(r.date,r.time,r.minutes)),waiting=rows.filter(r=>r.kind==='ask').length;
    const days=freeTimes(settings,busy,now),parsed=visit.safeParse(rest);
    if(!parsed.success)return error('Vérifiez votre nom, votre téléphone et votre demande.',422);
    if(parsed.data.action==='see')return reply({name:company.name,phone:company.phone,minutes:settings.minutes,days,human:guard?.site??''});
    const {human,date,time,name,phone,city,need}=parsed.data;
    if(!guard)return error('La demande en ligne n’est pas disponible. Appelez directement l’entreprise.',503);
    if(!await guard.human(human,request))return error('La vérification de sécurité n’a pas abouti. Réessayez.',403);
    const taken=()=>error('Cette heure vient d’être prise. Choisissez-en une autre.',409);
    if(!days.some(d=>d.date===date&&d.times.includes(time)))return taken();
    if(!await allow(db,[{id:'rdv-poste:'+place,life:day,max:perPlace},{id:'rdv-page:'+await digest('rdv/v1/'+owner),life:day,max:perDesk}],now))return error('Trop de demandes pour aujourd’hui. Appelez directement l’entreprise.',429);
    const row={kind:'ask',id:'ask:'+crypto.randomUUID(),name,phone,city,need,date,time,minutes:settings.minutes,at:new Date(now).toISOString(),...spot(date,time,settings.minutes)},gap=settings.gap*60_000,payload=JSON.stringify(row);
    if(!await countVolume(db,owner,payload.length,now))return error('La demande en ligne n’est pas disponible. Appelez directement l’entreprise.',429);
    // Deux demandes au même instant ne prennent pas la même heure : la condition est dans l'écriture.
    const saved=await db.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'ask',NULL,1,? WHERE "+stillOpen+" AND (SELECT COUNT(*) FROM records a WHERE a.owner=? AND a.kind='ask')<? AND NOT EXISTS (SELECT 1 FROM records a WHERE a.owner=? AND a.kind='ask' AND json_extract(a.payload,'$.start')<? AND json_extract(a.payload,'$.end')>?)")
      .bind(owner,row.id,payload,owner,owner,mostWaiting,owner,row.end+gap,row.start-gap).run();
    if(!saved.meta.changes)return waiting>=mostWaiting?error('Trop de demandes sont en attente. Appelez directement l’entreprise.',429):taken();
    background(Promise.all(mine.results.map(({email})=>(post?post(email,{subject:'Nouvelle demande de rendez-vous',text:'Quelqu’un demande un rendez-vous sur ta page.\n\nOuvre Burodepoche pour voir la demande, puis confirme ou rappelle.'}):Promise.resolve(false)).catch(()=>false).then(sent=>{
      if(!sent)console.error(JSON.stringify({event:'booking_mail_failed'}));
    }))));
    return reply({},201);
  }catch{return error('Demande non confirmée. Vérifiez votre connexion et réessayez.',503)}
}
