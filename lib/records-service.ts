import {z} from 'zod';
import {newCompany} from '../app/company';
import {recordSchema, renewed, today, withPlace} from '../app/model';
import {isMark,marksOf} from '../app/retention';
import {isKind,kindIds,kindOf} from '../app/kinds';
import {change,markBackup,sweep} from '../db/queries';
import {isBilling,bookOf} from '../app/invoicing';
import {logosIn} from '../app/logo';
import {photosOf} from '../app/photos';
import type {Given} from '../app/agreement';
import {given} from './agreement-service';
import {writeBill} from './bill-service';
import {writePayment} from './payment-service';
import {writeDeposit} from './deposit-service';
import {guarded,moved,type Identity} from './gate';
import {keepLogo} from './logo-service';
import {awaitingCode,type Account} from './login';
import type {Refusal} from './outcome';
import {sealQuote} from './quote-proof';
import {lockOf,offers as usual,rightsOf,type Offers} from '../app/plans';
import {may,mayRead,mayWrite} from '../app/roles';
import {closedAccount,error,hasty,heavyDay,notAllowed,readBody,reply,rushed,sameApp,spaceFor} from './requests';
import {trace} from './trace';
import {mark,stepped} from './version';
import {countVolume} from './volume';

type Db=Pick<D1Database,'prepare'|'batch'>;
const maxBytes = 48_000;
const mutation = z.object({row:recordSchema,remove:z.boolean()}).strict();
// Plusieurs fiches écrites ensemble : une réception et ses entrées en stock. Un devis attend son numéro, il passe donc seul.
const together=z.array(recordSchema.refine(row=>row.kind!=='quote')).min(1).max(80);
// Les fiches qui portent un prix d'achat ou un salaire.
const secrets=Object.fromEntries(kindIds.map(id=>[id,Object.entries(kindOf(id).fields).filter(([,f])=>f.secret)]).filter(([,list])=>list.length)) as Record<string,[string,{start:unknown}][]>;
const veiled=<T extends {kind:string}>(row:T):T=>({...row,...Object.fromEntries((secrets[row.kind]??[]).map(([name,{start}])=>[name,start]))});
// Une demande qui n'a qu'un seul champ : { billing: … }, { payment: … }, { deposit: … }, { logo: … } ou { backup: true }.
const only=<K extends string>(value:unknown,key:K):value is Record<K,unknown> => !!value && typeof value==='object' && key in value && Object.keys(value).length===1;
type Write=(db:Db,owner:string,command:unknown,note:()=>D1PreparedStatement)=>Promise<object|Refusal>;
const commands:Record<string,Write>={
  billing:writeBill,logo:keepLogo,
  payment:(db,owner,command)=>writePayment(db,owner,command),deposit:(db,owner,command)=>writeDeposit(db,owner,command)
};

// Ces fiches-là se lisent avant de partir. Les autres passent telles quelles : les relire une par une prendrait du temps au serveur pour rien.
const read=new Set(['issuer','billDraft','invoice','credit','payment','logo','photo','erased','backup']),old=/"(?:remote|paid)":/;

type Options={pace?:Pick<RateLimit,'limit'>;album?:boolean;offers?:Offers;now?:number};
type User=Pick<Account,'account'|'company'|'closed'|'role'|'sub'>;
async function readAll(db:Db,owner:string,space:string,known:string|null,{role,sub}:User,album:boolean,{open}:Offers){
  if(known&&(await mark(db,owner).first<{mark:string}>())?.mark===known)return reply({space,same:true});
  const [records,companies,agreements,versions]=await db.batch<{kind:string;payload:string;closed:number|null;mark:string}&Given>([
    db.prepare('SELECT kind,payload FROM records WHERE owner=?').bind(owner),
    db.prepare('SELECT payload,closed FROM companies WHERE id=?').bind(owner),
    given(db,owner),mark(db,owner)
  ]);
  // Sans le droit « argent », ni facture, ni règlement, ni identité bancaire ne sort de la base. Le logo reste, et les photos suivent les travaux.
  const all=records.results.filter(r=>read.has(r.kind)&&(r.kind==='photo'?album&&mayRead(role,'visit'):may(role,'money')||r.kind==='logo')).map(r=>JSON.parse(r.payload));
  const rows=records.results.filter(r=>!read.has(r.kind)&&mayRead(role,r.kind)).map(({kind,payload})=>old.test(payload)?JSON.stringify(renewed(JSON.parse(payload))):secrets[kind]&&!may(role,'money')?JSON.stringify(veiled(JSON.parse(payload))):payload);
  // Un champ ajouté après la création de l'entreprise prend sa valeur de départ.
  const [own]=companies.results,company={...newCompany(),...JSON.parse(own.payload)};
  const rest=JSON.stringify({space,version:versions.results[0]?.mark,closed:own.closed,plan:sub,open,agreements:agreements.results,company:{...company,services:company.services.map(withPlace)},
    book:bookOf(all.filter(isBilling)),payments:all.filter(r=>r.kind==='payment').sort((a,b)=>a.seq-b.seq),marks:marksOf(all.filter(isMark)),logos:logosIn(all,company.logo),...(album&&{photos:photosOf(all)})});
  return reply(rest.slice(0,-1)+',"rows":['+rows.join()+']}');
}

// « album » : le rangement des photos est ouvert. Sans lui, la réponse n'en parle pas.
export function recordsRequest(request:Request,identity:Identity<User>,db:Db,{pace,album=false,offers=usual,now=Date.now()}:Options={}){
  return guarded('records_failed',request.method==='GET'?'La lecture des données a échoué.':'Enregistrement non confirmé. Actualise les données.',async()=>{
    const account=await identity();
    // « code » : un code est attendu dans ce navigateur, l'écran peut reprendre sa saisie après un rechargement.
    if(!account) return reply({message:'Connexion requise.',code:awaitingCode(request)},401);
    if(!sameApp(request)) return error('Requête refusée.',403);
    const owner=account.company,{role}=account;
    if(!owner) return reply({message:'Crée d’abord ton entreprise.',setup:true},409);
    const space=await spaceFor(owner);
    if(request.method==='GET')return new URL(request.url).searchParams.get('session')==='1'?reply({space}):readAll(db,owner,space,request.headers.get('x-app-version'),account,album,offers);
    if(request.method!=='POST') return error('Méthode refusée.',405);
    if(request.headers.get('x-app-request')!=='manager') return error('Requête refusée.',403);
    if(request.headers.get('x-app-space')!==space) return moved();

    if(await rushed(pace,account.account))return hasty();
    const data=await readBody(request,maxBytes,'La fiche dépasse 48 ko. Raccourcis le texte ou le tracé.');
    if(data instanceof Response) return data;
    // Compte fermé : seule la trace d'une archive entre encore, car emporter ses fiches reste possible.
    if(account.closed && !(only(data.value,'payment') && (data.value.payment as {action?:unknown}|null)?.action==='archive')) return closedAccount();
    // Effacer reste toujours possible : cela fait de la place.
    const erasing=!!data.value && typeof data.value==='object' && 'remove' in data.value && data.value.remove===true;
    // La formule se vérifie ici, à chaque écriture. Emporter ses fiches et les effacer reste toujours possible.
    const rights=rightsOf(account.sub,now,offers),leaving=erasing || only(data.value,'backup') || only(data.value,'payment') && (data.value.payment as {action?:unknown}|null)?.action==='archive';
    if(!leaving && lockOf(rights))return error(lockOf(rights),402);
    if(!erasing && !await countVolume(db,owner,JSON.stringify(data.value).length)) return heavyDay();
    // Une facture, un règlement, un acompte ou un logo. L'acompte d'un devis rend sa ligne du journal et sa facture, écrites ensemble.
    for(const [name,write] of Object.entries(commands))if(only(data.value,name)){
      if(!may(role,name==='logo'?'profile':'money'))return notAllowed();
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
    // Ce que ce rôle et cette formule empêchent d'écrire. Une réponse, ou rien.
    const held=(row:z.infer<typeof recordSchema>,remove:boolean)=>{
      if(!mayWrite(role,row.kind,remove))return notAllowed();
      if(!isKind(row.kind)||remove)return null;
      // Une fiche d'un module que la formule n'a pas se lit et s'efface, mais ne s'écrit pas.
      const {feature,fixed}=kindOf(row.kind),lock=lockOf(rights,feature);
      return lock?error(lock,402):fixed&&row.rev?error('Cette ligne ne se corrige pas. Ajoute-en une autre.',422):null;
    };
    const run=({sql,params}:ReturnType<typeof change>)=>db.prepare(sql).bind(...params);
    if(only(data.value,'rows')){
      const {data:rows}=together.safeParse(data.value.rows);
      if(!rows)return error('Vérifie les champs du formulaire.',422);
      for(const row of rows){const no=held(row,false);if(no)return no}
      const safe=may(role,'money')?rows:rows.map(veiled);
      // Une écriture sans effet arrête tout : « json » refuse ce texte, et la base annule ce qui précède.
      const sure=db.prepare("SELECT CASE WHEN changes()=0 THEN json('refus') END AS sure");
      try{
        const {step}=await stepped(db,owner,...safe.flatMap(row=>[run(change(owner,row,false,at)),sure]));
        return reply({rows:safe.map(row=>({...row,rev:row.rev+1})),...step});
      }catch(cause){
        if(!/malformed JSON/i.test(String(cause)))throw cause;
        return error('Une de ces fiches a changé ou n’existe plus. Rien n’a été enregistré. Actualise les données, puis recommence.',409);
      }
    }
    const parsed=mutation.safeParse(data.value);
    if(!parsed.success) return error('Vérifie les champs du formulaire.',422);
    const {remove}=parsed.data,row=may(role,'money')?parsed.data.row:veiled(parsed.data.row),no=held(row,remove);
    if(no)return no;
    if(remove && row.rev===0) return error('Fiche non enregistrée.',422);
    if(!remove && row.kind==='quote' && [row.accepted,row.refused].some(answered=>answered>today())) {
      return error('La réponse du client est datée dans le futur.',422);
    }
    const kept=!remove && row.kind==='quote' ? await sealQuote(request,row,at) : row;
    if(!kept) return error('Ce devis signé ne correspond plus à l’accord du client.',422);
    // Le brouillon part après la trace, qui regarde si l'effacement a changé quelque chose.
    const {change:result,step}=await stepped<{payload:string}>(db,owner,run(change(owner,row,remove,at,kept)),...(remove&&row.kind==='person'?[trace(db,request,account,'erased')]:[]),...(remove?sweep(owner,row).map(run):[]));
    if(!result.meta.changes) return error('Fiche modifiée, protégée ou liée à un autre dossier. Actualise les données avant de réessayer.',409);
    // Un nouveau devis revient de la base avec son numéro. Les autres fiches sont enregistrées telles quelles.
    const [saved]=result.results??[];
    return reply({row:saved?JSON.parse(saved.payload):{...kept,rev:row.rev+1},...step,...(remove&&row.kind==='person'?{erasedAt:at}:{})});
  });
}
