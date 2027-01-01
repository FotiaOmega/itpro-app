import {z} from 'zod';
import {newCompany} from '../app/company';
import {recordSchema, renewed, today, withPlace, type Entry} from '../app/model';
import {isMark,marksOf} from '../app/retention';
import {isKind,kindOf} from '../app/kinds';
import {change,markBackup,noted,raise,sweep,type Reach} from '../db/queries';
import {isBilling,bookOf} from '../app/invoicing';
import {logosIn} from '../app/logo';
import {photosOf} from '../app/photos';
import type {Given} from '../app/agreement';
import {given} from './agreement-service';
import {canLeave} from '../app/arrival';
import {writeBill} from './bill-service';
import {cashingOf,type Cashier} from './cashier';
import {openServices} from './outside-service';
import type {Services} from './services';
import {writePayment} from './payment-service';
import {writeDeposit} from './deposit-service';
import {addedBy} from './extra';
import {guarded,moved,type Identity} from './gate';
import {failed} from './journal';
import {keepLogo} from './logo-service';
import {awaitingCode,type Account} from './login';
import type {Refusal} from './outcome';
import {sealQuote} from './quote-proof';
import {lockOf,offers as usual,rightsOf,type Offers} from '../app/plans';
import {may,mayRead,mayWrite} from '../app/roles';
import {keptFields,signed,veil,veilCompany,veiled,within} from '../app/scope';
import {closedAccount,error,hasty,heavyDay,notAllowed,readBody,reply,rushed,sameApp,spaceFor} from './requests';
import {trace} from './trace';
import {teamNews,watched} from './team-news';
import {invitesFor,teamOf,type Seat} from './team-service';
import {mark,stepped,steppedAfter} from './version';
import {countVolume} from './volume';

type Db=Pick<D1Database,'prepare'|'batch'>;
const maxBytes = 48_000;
const mutation = z.object({row:recordSchema,remove:z.boolean()}).strict();
// Plusieurs fiches écrites ensemble : une réception et ses entrées en stock. Un devis attend son numéro, il passe donc seul.
const together=z.array(recordSchema.refine(row=>row.kind!=='quote')).min(1).max(80);
// Une demande qui n'a qu'un seul champ : { billing: … }, { payment: … }, { deposit: … }, { logo: … } ou { backup: true }.
const only=<K extends string>(value:unknown,key:K):value is Record<K,unknown> => !!value && typeof value==='object' && key in value && Object.keys(value).length===1;
type Write=(db:Db,owner:string,command:unknown,note:()=>D1PreparedStatement)=>Promise<object|Refusal>;
const commands:Record<string,Write>={
  billing:writeBill,logo:keepLogo,
  payment:(db,owner,command)=>writePayment(db,owner,command),deposit:(db,owner,command)=>writeDeposit(db,owner,command)
};

// Ces fiches-là se lisent avant de partir. Les autres passent telles quelles : les relire une par une prendrait du temps au serveur pour rien.
const read=new Set(['issuer','billDraft','invoice','credit','payment','logo','photo','erased','backup']),old=/"(?:remote|paid)":/;

type Options={background?:(work:Promise<unknown>)=>void;pace?:Pick<RateLimit,'limit'>;album?:boolean;offers?:Offers;now?:number;cashier?:Cashier|null;services?:Services};
type User=Pick<Account,'account'|'email'|'company'|'closed'|'role'|'sub'|'crew'>;
async function readAll(db:Db,owner:string,space:string,known:string|null,{account,role,sub}:User,album:boolean,offers:Offers,cashier:Cashier|null,services:Services,now:number){
  const {open}=offers,outside=openServices(services,rightsOf(sub,now,offers));
  if(known&&(await mark(db,owner).first<{mark:string}>())?.mark===known)return reply({space,same:true});
  const [records,companies,agreements,versions,seats,gone]=await db.batch<{kind:string;payload:string;closed:number|null;mark:string}&Given&Seat>([
    db.prepare('SELECT kind,payload FROM records WHERE owner=?').bind(owner),
    db.prepare('SELECT payload,closed FROM companies WHERE id=?').bind(owner),
    given(db,owner),mark(db,owner),...teamOf(db,owner)
  ]);
  // Sans « voir l'argent », ni facture, ni règlement, ni identité bancaire ne sort de la base. Le logo reste, et les photos suivent les travaux.
  const books=may(role,'books'),whole=may(role,'everything');
  let all=records.results.filter(r=>read.has(r.kind)&&(r.kind==='photo'?album&&mayRead(role,'visit'):books||r.kind==='logo')).map(r=>JSON.parse(r.payload)),rows:string[];
  const mine=records.results.filter(r=>!read.has(r.kind)&&mayRead(role,r.kind)),me={id:account,role};
  if(whole)rows=mine.map(({kind,payload})=>old.test(payload)?JSON.stringify(renewed(JSON.parse(payload))):veiled(kind,role)?JSON.stringify(veil(JSON.parse(payload),me)):payload);
  else{
    // Cette personne ne reçoit que ses travaux, et l'argent de ceux-là si elle peut le voir.
    const seen=within(mine.map(r=>renewed(JSON.parse(r.payload)) as Entry),account),jobs=new Set(seen.map(r=>r.id));
    rows=seen.map(r=>JSON.stringify(veil(r,me)));
    all=all.filter(r=>r.kind==='logo'||r.kind==='issuer'&&books||jobs.has(r.visit??r.target??r.visitId??r.draft?.visitId));
  }
  // Un champ ajouté après la création de l'entreprise prend sa valeur de départ.
  const [own]=companies.results,company=veilCompany({...newCompany(),...JSON.parse(own.payload)},role),team=seats.results,self=team.find(s=>s.id===account);
  const named=({id,name,role:base,rights,branch,hourly}:Seat)=>({id,name:name||(base==='gerant'?company.contact:''),role:base+rights,branch,...(books&&{hourly})});
  const rest=JSON.stringify({space,version:versions.results[0]?.mark,closed:own.closed,plan:sub,open,...(cashier&&{cashier:cashingOf(cashier)}),...(outside&&{services:outside}),
    me:{id:account,name:self?named(self).name:'',role,prefs:{hidden:[],seen:0,...JSON.parse(self?.prefs||'{}')}},team:team.map(named),former:gone.results.map(({id,name})=>({id,name})),agreements:agreements.results,company:{...company,services:company.services.map(withPlace)},
    book:bookOf(all.filter(isBilling)),payments:all.filter(r=>r.kind==='payment').sort((a,b)=>a.seq-b.seq),marks:marksOf(all.filter(isMark)),logos:logosIn(all,company.logo),...(album&&{photos:photosOf(all),stored:records.results.reduce((n,r)=>n+(r.kind==='photo'||r.kind==='doc'?Number(/"size":(\d+)/.exec(r.payload)?.[1]??0):0),0)})});
  return reply(rest.slice(0,-1)+',"rows":['+rows.join()+']}');
}

// Le travail, ou le devis, dont parle une demande d'argent est confié à cette personne.
async function ownsTarget(db:Db,owner:string,who:string,command:unknown){
  const ask=(command??{}) as Record<string,unknown>,id=[ask.target,ask.visitId,(ask.value as {visitId?:unknown}|undefined)?.visitId].find(x=>typeof x==='string');
  return typeof id==='string'&&!!await db.prepare("SELECT 1 FROM records r,json_each(r.payload,'$.who') w WHERE r.owner=?1 AND r.kind='visit' AND (r.id=?2 OR json_extract(r.payload,'$.quote')=?2) AND w.value=?3").bind(owner,id,who).first();
}

// « album » : le rangement des photos est ouvert. Sans lui, la réponse n'en parle pas.
export function recordsRequest(request:Request,identity:Identity<User>,db:Db,{pace,album=false,offers=usual,now=Date.now(),cashier=null,services={},background=()=>{}}:Options={}){
  return guarded('records_failed',request.method==='GET'?'La lecture des données a échoué.':'Enregistrement non confirmé. Actualise les données.',async()=>{
    const account=await identity();
    // « code » : un code est attendu dans ce navigateur, l'écran peut reprendre sa saisie après un rechargement.
    if(!account) return reply({message:'Connexion requise.',code:awaitingCode(request)},401);
    if(!sameApp(request)) return error('Requête refusée.',403);
    const owner=account.company,{role}=account;
    if(!owner) return reply({message:'Crée d’abord ton entreprise.',setup:true,invites:await invitesFor(db,account.email,now)},409);
    const space=await spaceFor(owner);
    if(request.method==='GET')return new URL(request.url).searchParams.get('session')==='1'?reply({space}):readAll(db,owner,space,request.headers.get('x-app-version'),account,album,offers,cashier,services,now);
    if(request.method!=='POST') return error('Méthode refusée.',405);
    if(request.headers.get('x-app-request')!=='manager') return error('Requête refusée.',403);
    if(request.headers.get('x-app-space')!==space) return moved();

    if(await rushed(pace,account.account))return hasty();
    const data=await readBody(request,maxBytes,'La fiche dépasse 48 ko. Raccourcis le texte ou le tracé.');
    if(data instanceof Response) return data;
    // Compte fermé : seules la trace d'une archive et celle d'un dossier emporté entrent encore, car emporter ses fiches reste possible.
    if(account.closed && !only(data.value,'taken') && !(only(data.value,'payment') && (data.value.payment as {action?:unknown}|null)?.action==='archive')) return closedAccount();
    // Effacer reste toujours possible : cela fait de la place.
    const erasing=!!data.value && typeof data.value==='object' && 'remove' in data.value && data.value.remove===true;
    // La formule se vérifie ici, à chaque écriture. Emporter ses fiches et les effacer reste toujours possible.
    const rights=rightsOf(account.sub,now,offers),leaving=erasing || only(data.value,'backup') || only(data.value,'taken') || only(data.value,'payment') && (data.value.payment as {action?:unknown}|null)?.action==='archive';
    if(!leaving && lockOf(rights))return error(lockOf(rights),402);
    if(!erasing && !await countVolume(db,owner,JSON.stringify(data.value).length)) return heavyDay();
    // Une facture, un règlement, un acompte ou un logo. L'acompte d'un devis rend sa ligne du journal et sa facture, écrites ensemble.
    for(const [name,write] of Object.entries(commands))if(only(data.value,name)){
      if(!may(role,name==='logo'?'profile':'money'))return notAllowed();
      // Encaisser ses propres travaux, et ceux-là seulement.
      if(name!=='logo'&&!may(role,'everything')&&!await ownsTarget(db,owner,account.account,data.value[name]))return notAllowed();
      const outcome=await write(db,owner,data.value[name],()=>trace(db,request,account,'issuer'));
      return 'message' in outcome?error(outcome.message,outcome.status):reply(outcome);
    }
    const at=new Date().toISOString();
    if(only(data.value,'backup') && data.value.backup===true){
      if(!may(role,'backup'))return notAllowed();
      const {sql,params}=markBackup(owner,at);
      await db.batch([db.prepare(sql).bind(...params),trace(db,request,account,'backup')]);
      return reply({at});
    }
    // Le dossier de toutes les fiches se prépare sur l'appareil. Il n'est pas chiffré : l'artisan voit dans l'activité de son compte que quelqu'un l'a emporté.
    if(only(data.value,'taken') && data.value.taken===true){
      if(!may(role,'backup'))return notAllowed();
      await trace(db,request,account,'taken',Date.now(),true).run();
      return reply({at});
    }
    // Ce que ce rôle et cette formule empêchent d'écrire. Une réponse, ou rien.
    const held=(row:z.infer<typeof recordSchema>,remove:boolean)=>{
      if(!mayWrite(role,row.kind,remove))return notAllowed();
      // Un dépannage urgent fait partie d'une formule. Déjà écrit, il se corrige et se signe quand même.
      if(row.kind==='quote'&&row.urgent&&!row.rev&&!remove&&lockOf(rights,'rush'))return error(lockOf(rights,'rush'),402);
      if(!isKind(row.kind)||remove)return null;
      // Une fiche d'un module que la formule n'a pas se lit et s'efface, mais ne s'écrit pas.
      const {feature,fixed}=kindOf(row.kind),lock=lockOf(rights,feature);
      return lock?error(lock,402):fixed&&row.rev?error('Cette ligne ne se corrige pas. Ajoute-en une autre.',422):null;
    };
    const run=({sql,params}:ReturnType<typeof change>)=>db.prepare(sql).bind(...params),me={id:account.account,role};
    const reachOf=(kind:string):Reach=>({who:account.account,own:!may(role,'everything'),keep:keptFields(kind,role)});
    // À plusieurs, chaque changement laisse une ligne : qui, quand, quelles cases. Un artisan seul n'en a pas besoin.
    const past=(row:Entry,remove:boolean,value:Entry)=>{if(account.crew<2)return {before:[],undone:[]};const {before,undone}=noted(owner,row,remove,value,account.account,Date.parse(at),keptFields(row.kind,role));return {before:[run(before)],undone:[run(undone)]}};
    if(only(data.value,'rows')){
      const {data:rows}=together.safeParse(data.value.rows);
      if(!rows)return error('Vérifie les champs du formulaire.',422);
      for(const row of rows){const no=held(row,false);if(no)return no}
      const safe=rows.map(row=>veil(signed(row,me,at),me));
      // Une écriture sans effet arrête tout : « json » refuse ce texte, et la base annule ce qui précède.
      const sure=db.prepare("SELECT CASE WHEN changes()=0 THEN json('refus') END AS sure");
      try{
        const {step}=await stepped(db,owner,...safe.flatMap(row=>[...past(row,false,row).before,run(change(owner,row,false,at,row,reachOf(row.kind))),sure]));
        return reply({rows:safe.map(row=>({...row,rev:row.rev+1})),...step});
      }catch(cause){
        if(!/malformed JSON/i.test(String(cause)))throw cause;
        return error('Une de ces fiches a changé ou n’existe plus. Rien n’a été enregistré. Actualise les données, puis recommence.',409);
      }
    }
    const parsed=mutation.safeParse(data.value);
    if(!parsed.success) return error('Vérifie les champs du formulaire.',422);
    const {remove}=parsed.data,row=remove?parsed.data.row:veil(signed(parsed.data.row,me,at),me),no=held(row,remove);
    if(no)return no;
    if(remove && row.rev===0) return error('Fiche non enregistrée.',422);
    if(!remove && row.kind==='quote' && [row.accepted,row.refused].some(answered=>answered>today())) {
      return error('La réponse du client est datée dans le futur.',422);
    }
    const kept=!remove && row.kind==='quote' ? await sealQuote(request,row,at) : row;
    if(!kept) return error('Ce devis signé ne correspond plus à l’accord du client.',422);
    // Une traduction fait partie d'une formule. Déjà écrite, elle se corrige et se signe : le client l'a peut-être lue.
    const told=!remove&&row.kind==='quote'?row.tongue:undefined,shut=told?lockOf(rights,'languages'):'';
    if(shut&&(await db.prepare("SELECT json_extract(payload,'$.tongue') AS tongue FROM records WHERE owner=? AND id=?").bind(owner,row.id).first<{tongue:string|null}>())?.tongue!==told)return error(shut,402);
    // Le brouillon part après la trace, qui regarde si l'effacement a changé quelque chose.
    const history=past(row,remove,kept);
    // Un ajout accepté, abandonné ou rouvert change le prix de son travail dans la même suite d'écritures.
    const adds=!remove&&kept.kind==='quote'?await addedBy(db,owner,kept):0,job=adds&&kept.kind==='quote'?kept.job!:'';
    // Le travail commence, se termine ou change de jour : le client n'a plus d'arrivée à suivre, et la position s'efface avec le lien.
    // Toujours après l'historique, qui compte ce que l'écriture vient de changer. Un travail supprimé perd ses liens avec « sweep ».
    const arrived=!remove&&row.kind==='visit'&&!canLeave(row,today())?[db.prepare("DELETE FROM passes WHERE company=?1 AND kind='arrival' AND target=?2 AND EXISTS (SELECT 1 FROM records v WHERE v.owner=?1 AND v.id=?2 AND json_extract(v.payload,'$.state')=?3 AND json_extract(v.payload,'$.date')=?4 AND json_extract(v.payload,'$.place')=?5)").bind(owner,row.id,row.state,row.date,row.place)]:[];
    // À plusieurs, un travail confié, un message ou une absence sonne chez les autres. L'état d'avant se lit avant d'écrire.
    const bell=account.crew>1&&watched(row.kind)?services.alerte:undefined,old=bell&&row.rev?await db.prepare('SELECT payload FROM records WHERE owner=? AND id=?').bind(owner,row.id).first<{payload:string}>():null;
    const {change:result,next,step}=await steppedAfter<{payload:string}>(db,owner,history.before,run(change(owner,row,remove,at,kept,reachOf(row.kind),adds)),...(job?[run(raise(owner,job,adds))]:[]),...(remove&&row.kind==='person'?[trace(db,request,account,'erased')]:[]),...history.undone,...arrived,...(remove?sweep(owner,row).map(run):[]));
    if(!result.meta.changes) return error('Fiche modifiée, protégée ou liée à un autre dossier. Actualise les données avant de réessayer.',409);
    if(bell)background(teamNews(db,bell,{owner,author:account.account,before:old?JSON.parse(old.payload) as Entry:null,after:remove?null:kept,day:today(),now}).catch(cause=>failed('push_failed',cause)));
    // Un nouveau devis revient de la base avec son numéro. Les autres fiches sont enregistrées telles quelles.
    const [saved]=result.results??[];
    return reply({row:saved?veil(JSON.parse(saved.payload),me):{...kept,rev:row.rev+1},...(job&&next?.results[0]&&{also:[veil(JSON.parse(next.results[0].payload),me)]}),...step,...(remove&&row.kind==='person'?{erasedAt:at}:{})});
  });
}
