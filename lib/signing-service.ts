import {z} from 'zod';
import {newCompany,type Company} from '../app/company';
import {inkProblem} from '../app/ink';
import {required} from '../app/lines';
import type {LogoRow} from '../app/logo';
import {pretty,quoteNumber,recordSchema,shift,today,type Person,type Quote,type Visit} from '../app/model';
import {parisStart,parisTime} from '../app/paris';
import {accept,parties,placeText,quoteState,signedText} from '../app/quotes';
import {digest} from '../app/seal';
import {branded,type Seller} from '../app/seller';
import {contractText,forClient,lastRead,seenText,senderName,signingLink,withdrawable,type Shown} from '../app/signing';
import {change,stillOpen,withdraw} from '../db/queries';
import {cookie,newCode,placeOf,readCookie,same,secretToken,tooFast,type Account,type Pace} from './login';
import type {Letter,Post} from './mail';
import {prove} from './quote-proof';
import {closedAccount,error,fromApp,readBody,reply,spaceFor} from './requests';
import {countVolume} from './volume';

// La signature d'un devis à distance. L'artisan crée un lien et l'envoie lui-même. Son client l'ouvre, tape le code reçu par e-mail, lit et répond.
// Le lien désigne un seul devis d'une seule entreprise. Il n'ouvre rien d'autre, et la base n'en garde que l'empreinte.
const minute=60_000,quarter=15*minute,day=24*60*minute;
const codeLife=10*minute,readLife=2*60*minute,attempts=5;
const perLink=4,perPlace=12,perCompany=100;
const browserCookie='__Host-devis';
type Db=Pick<D1Database,'prepare'|'batch'>;
const tooLong='Demande trop longue.';

export const invited=(db:Pick<D1Database,'prepare'>,owner:string)=>db.prepare('SELECT quote,created,expires FROM signings WHERE owner=? ORDER BY created').bind(owner);
const endOf=(date:string)=>parisStart({date:shift(date,1),time:'00:00'});

// Le devis, son client, l'entreprise et le travail en cours, lus ensemble.
type File={quote:Quote;person?:Person;company:Company;issuer:Seller|null;job?:Visit;logo:string;closed:boolean};
async function openFile(db:Db,owner:string,id:string):Promise<File|null>{
  const [rows,own]=await db.batch<{payload:string;closed:number|null}>([
    db.prepare("SELECT payload FROM records WHERE owner=? AND (id=? OR id='issuer' OR id=(SELECT client FROM records WHERE owner=? AND id=?) OR (kind='visit' AND json_extract(payload,'$.quote')=? AND json_extract(payload,'$.state')!='annule'))").bind(owner,id,owner,id,id),
    db.prepare('SELECT payload,closed FROM companies WHERE id=?').bind(owner)
  ]);
  if(!own.results.length)return null;
  const all=rows.results.map(row=>JSON.parse(row.payload)),found=recordSchema.safeParse(all.find(row=>row.kind==='quote'&&row.id===id));
  if(!found.success||found.data.kind!=='quote')return null;
  const quote=found.data,company:Company={...newCompany(),...JSON.parse(own.results[0].payload)};
  const issuer=all.find(row=>row.kind==='issuer'),shown=parties(quote,issuer?branded(issuer,company):null).issuer;
  const image=shown?.logo?await db.prepare("SELECT payload FROM records WHERE owner=? AND id=? AND kind='logo'").bind(owner,'logo:'+shown.logo).first<{payload:string}>():null;
  return {quote,company,issuer:shown,person:all.find(row=>row.kind==='person'),job:all.find(row=>row.kind==='visit'),
    logo:image?(JSON.parse(image.payload) as LogoRow).data:'',closed:own.results[0].closed!==null};
}
// L'adresse qui reçoit les codes et l'accusé de réception. Une fois le devis signé en ligne, c'est celle de la preuve :
// changer la fiche du client ne donne pas la page à un autre, et ne la ferme pas au client.
const reach=({quote:q,person}:File)=>q.online?q.proof?.mail??'':person?.email??'';
// Ce qui empêche de proposer ce devis à la signature, dit à l'artisan.
function notReady({quote:q,person,issuer}:File,now:string){
  if(quoteState(q,now)!=='waiting')return q.accepted||q.refused?'Ce devis a déjà une réponse.':'Ce devis n’est plus valable. Change sa date, puis recommence.';
  if(!issuer)return 'Remplis d’abord tes informations légales\u00a0: ton client doit savoir avec qui il s’engage.';
  if(!person?.email)return 'Il manque l’adresse e-mail de ton client. Elle reçoit le code qui ouvre le devis.';
  if(q.lines.some(l=>(issuer.tax==='franchise')!==(l.rate===0)))return 'Ton régime de TVA a changé depuis ce devis. Vérifie les prix et les taux avant de le faire signer.';
  return '';
}

const asked=z.object({action:z.enum(['open','cancel']),quote:z.string().guid()}).strict();
// L'artisan crée ou annule un lien. Un nouveau lien remplace l'ancien, qui ne s'ouvre plus.
export async function linkRequest(request:Request,identity:()=>Promise<Pick<Account,'company'|'closed'>|null>,db:Db,{mail,now=Date.now()}:{mail:boolean;now?:number}){
  try{
    const user=await identity();
    if(!user)return error('Connexion requise.',401);
    if(!fromApp(request))return error('Requête refusée.',403);
    const data=await readBody(request,2_000,tooLong);
    if(data instanceof Response)return data;
    const parsed=asked.safeParse(data.value),owner=user.company;
    if(!parsed.success)return error('Demande incomprise. Actualise la page.',422);
    if(!owner||request.headers.get('x-app-space')!==await spaceFor(owner))return error('Espace modifié. Rouvre l’application.',412);
    if(user.closed)return closedAccount();
    const {action,quote}=parsed.data;
    if(action==='cancel'){
      // Un devis signé en ligne garde son lien : le client y relit son exemplaire et s'y rétracte. La condition est dans l'effacement.
      const signed="EXISTS (SELECT 1 FROM records WHERE owner=? AND id=? AND kind='quote' AND json_extract(payload,'$.online')=1)";
      const [,kept]=await db.batch<{kept:number}>([db.prepare('DELETE FROM signings WHERE owner=? AND quote=? AND NOT '+signed).bind(owner,quote,owner,quote),db.prepare('SELECT '+signed+' AS kept').bind(owner,quote)]);
      if(kept.results[0]?.kept)return error('Ton client a déjà signé avec ce lien. Il en a besoin pour relire son devis ou se rétracter. Actualise les données.',409);
      return reply({invites:(await invited(db,owner).all()).results});
    }
    if(!mail)return error('L’envoi des e-mails n’est pas disponible. Réessaie plus tard, ou fais signer sur ton écran.',503);
    const file=await openFile(db,owner,quote);
    if(!file)return error('Devis introuvable. Actualise les données.',422);
    const problem=notReady(file,today(new Date(now)));
    if(problem)return error(problem,422);
    if(!await countVolume(db,owner,1,now))return error('Tu as enregistré trop de données en une journée. Réessaie demain.',429);
    const token=secretToken(),expires=endOf(lastRead(file.quote));
    // Le devis peut être signé ou effacé au même instant : la condition est dans l'écriture.
    const made=await db.prepare("INSERT INTO signings (id,owner,quote,created,expires,browser,proof,tries,until,open) SELECT ?,?,?,?,?,'','',0,0,0 WHERE "+stillOpen+
      " AND EXISTS (SELECT 1 FROM records WHERE owner=? AND id=? AND kind='quote' AND json_extract(payload,'$.accepted')='' AND json_extract(payload,'$.refused')='')"+
      " ON CONFLICT(owner,quote) DO UPDATE SET id=excluded.id,created=excluded.created,expires=excluded.expires,browser='',proof='',tries=0,until=0,open=0")
      .bind(await digest(token),owner,quote,now,expires,owner,owner,quote).run();
    if(!made.meta.changes)return error('Ce devis vient de changer. Actualise les données.',409);
    return reply({token,invites:(await invited(db,owner).all()).results});
  }catch{return error('Lien non confirmé. Vérifie ta connexion et réessaie.',503)}
}

// Un nom et un tracé que le PDF sait écrire : un devis signé ne change plus, et doit toujours pouvoir s'imprimer.
const fullName=required(120).refine(name=>!/[\t\r\n\p{Extended_Pictographic}]/u.test(name)),drawn=/^(M\d{1,4}[ ,]\d{1,4}(L\d{1,4}[ ,]\d{1,4})*)+$/;
const answer=z.discriminatedUnion('action',[
  z.object({action:z.literal('code')}).strict(),z.object({action:z.literal('open'),code:z.string().regex(/^\d{8}$/)}).strict(),
  z.object({action:z.literal('read')}).strict(),z.object({action:z.literal('refuse')}).strict(),
  z.object({action:z.literal('sign'),seen:z.string().regex(/^[0-9a-f]{64}$/),signer:fullName,signature:z.string().min(1).max(22000),early:z.boolean()}).strict(),
  z.object({action:z.literal('withdraw'),name:fullName}).strict()
]);
type Row={id:string;owner:string;quote:string;expires:number;browser:string;open:number};

// Ce que la page du client demande. Ce qui se lit ici est vouvoyé.
export async function signRequest(request:Request,{db,post,background,pace,now=Date.now()}:Pace&{db:Db;post:Post|null;background:(work:Promise<unknown>)=>void;now?:number}){
  if(!fromApp(request))return error('Requête refusée.',403);
  try{
    const place=await placeOf(request);
    if(await tooFast(pace,place))return error('Trop de demandes. Attendez une minute, puis réessayez.',429);
    const data=await readBody(request,30_000,tooLong);
    if(data instanceof Response)return data;
    const {token,...rest}=(data.value&&typeof data.value==='object'?data.value:{}) as Record<string,unknown>;
    // Un lien inconnu, périmé, annulé ou remplacé répond pareil : rien ne dit s'il a existé.
    const lost=()=>error('Ce lien n’est plus valable. Demandez-en un nouveau à l’entreprise qui vous l’a envoyé.',404);
    if(typeof token!=='string'||!/^[0-9a-f]{64}$/.test(token))return lost();
    const link=await db.prepare('SELECT id,owner,quote,expires,browser,open FROM signings WHERE id=? AND expires>?').bind(await digest(token),now).first<Row>();
    if(!link)return lost();
    const file=await openFile(db,link.owner,link.quote);
    if(!file||file.closed||!file.issuer||!reach(file))return lost();
    const parsed=answer.safeParse(rest);
    if(!parsed.success){
      if(rest.action==='open')return error('Le code contient 8 chiffres.',422);
      // Sans code, même une réponse mal remplie ne dit rien de plus.
      return (await reader(request,link,file,now))?error('Vérifiez votre nom et votre signature.',422):locked();
    }
    const cmd=parsed.data;
    if(cmd.action==='code')return askReadCode(request,{db,post,background,link,file,place,now});
    if(cmd.action==='open'){
      if(!await openWith(request,db,link,file,cmd.code,now))return error('Code incorrect ou périmé. Vérifiez-le ou demandez-en un nouveau.',401);
      return reply(await shownTo(file,now));
    }
    if(!await reader(request,link,file,now))return locked();
    if(cmd.action==='read')return reply(await shownTo(file,now));
    const context={request,db,post,background,link,file,now,origin:new URL(request.url).origin,token};
    return cmd.action==='sign'?sign(context,cmd):cmd.action==='refuse'?refuse(context):giveUp(context,cmd.name);
  }catch{return error('Demande non confirmée. Vérifiez votre connexion, puis rouvrez le lien.',503)}
}
const locked=()=>error('Demandez un code pour ouvrir ce devis.',401);
const secretOf=(request:Request)=>readCookie(request,browserCookie);
// Le navigateur et l'adresse qui reçoit le code, tenus ensemble : si l'artisan change l'adresse, il faut un nouveau code.
const badge=(secret:string,file:File)=>digest(secret+':'+reach(file));
// Le navigateur qui a donné le bon code, pendant deux heures.
async function reader(request:Request,link:Row,file:File,now:number){
  const secret=secretOf(request);
  return !!secret&&link.open>now&&same(link.browser,await badge(secret,file));
}

type Asking={db:Db;post:Post|null;background:(work:Promise<unknown>)=>void;link:Row;file:File;now:number};
async function askReadCode(request:Request,{db,post,background,link,file,place,now}:Asking&{place:string}){
  if(!post)return error('L’envoi des codes n’est pas disponible pour le moment. Réessayez plus tard.',503);
  const secret=secretToken(),code=newCode(),[browser,proof,company]=await Promise.all([badge(secret,file),digest(secret+':'+code),digest('devis/v1/'+link.owner)]);
  const steps=[{id:'devis-poste:'+place,life:quarter,max:perPlace},{id:'devis-minute:'+link.id,life:minute,max:1},{id:'devis-lien:'+link.id,life:quarter,max:perLink},{id:'devis-entreprise:'+company,life:day,max:perCompany}];
  // Un compteur n'avance que si les précédents ont laissé passer la demande, comme à la connexion.
  const passed=(n:number)=>steps.slice(0,n).map(()=>'(SELECT count FROM limits WHERE id=?)<=?').join(' AND ')||'1',values=(n:number)=>steps.slice(0,n).flatMap(step=>[step.id,step.max]);
  const results=await db.batch<{count:number}>([
    db.prepare('DELETE FROM limits WHERE expires<=?').bind(now),
    ...steps.map((step,i)=>db.prepare('INSERT INTO limits (id,count,expires) SELECT ?,1,? WHERE '+passed(i)+' ON CONFLICT(id) DO UPDATE SET count=count+1').bind(step.id,now+step.life,...values(i))),
    db.prepare('UPDATE signings SET browser=?,proof=?,tries=?,until=?,open=0 WHERE id=? AND '+passed(steps.length)).bind(browser,proof,attempts,now+codeLife,link.id,...values(steps.length)),
    db.prepare('SELECT count FROM limits WHERE id=?').bind(steps[1].id)
  ]);
  const [saved,used]=results.slice(-2);
  // Un double clic garde le code déjà parti et le cookie déjà reçu.
  if(!saved.meta.changes)return (used.results[0]?.count??0)>1?reply({},202):error('Trop de demandes. Réessayez dans 15 minutes.',429);
  background(send(post,reach(file),codeLetter(file,code)));
  return reply({},202,[cookie(browserCookie,secret,readLife)]);
}
async function openWith(request:Request,db:Db,link:Row,file:File,code:string,now:number){
  const secret=secretOf(request);
  if(!secret)return false;
  const [browser,proof]=await Promise.all([badge(secret,file),digest(secret+':'+code)]);
  // L'essai est décompté avant la comparaison : des demandes simultanées ne donnent pas d'essais en plus.
  const pending=await db.prepare("UPDATE signings SET tries=tries-1 WHERE id=? AND browser=? AND proof!='' AND tries>0 AND until>? RETURNING proof").bind(link.id,browser,now).first<{proof:string}>();
  if(!pending||!same(pending.proof,proof))return false;
  const opened=await db.prepare("UPDATE signings SET open=?,proof='',tries=0,until=0 WHERE id=? AND browser=? AND proof=?").bind(now+readLife,link.id,browser,proof).run();
  return !!opened.meta.changes;
}

async function shownTo({quote,person,issuer,company,job,logo}:File,now:number):Promise<Shown>{
  const q=forClient(quote),sides=parties(quote,issuer,person),date=today(new Date(now));
  return {...sides,issuer:issuer!,quote:q,place:placeText(quote,company.trade),logo,seen:await digest(seenText(q,sides)),state:quoteState(quote,date),withdrawable:withdrawable(quote,date,job)};
}

// L'artisan peut annuler le lien pendant que son client répond : le lien est revérifié dans l'écriture même.
const stillLinked=' AND EXISTS (SELECT 1 FROM signings WHERE signings.id=? AND signings.expires>?)';
type Context=Asking&{request:Request;origin:string;token:string};
const answered=()=>error('Ce devis a déjà une réponse, ou il n’est plus valable. Rouvrez le lien pour le relire.',409);
async function sign({request,db,post,background,link,file,now,origin,token}:Context,{seen,signer,signature,early}:{seen:string;signer:string;signature:string;early:boolean}){
  const {quote,person,issuer}=file,problem=drawn.test(signature)?inkProblem(signature):'Il manque votre signature.';
  if(problem)return error(problem.replace('Trace ','Tracez ').replace('efface ','effacez ').replace('Efface-le et recommence','Effacez-le et recommencez'),422);
  const date=today(new Date(now));
  if(quoteState(quote,date)!=='waiting'||quote.accepted)return answered();
  if((await shownTo(file,now)).seen!==seen)return error('Ce devis a changé depuis que vous l’avez ouvert. Relisez-le, puis signez.',409);
  const agreed=recordSchema.safeParse({...accept(quote,{accepted:date,signer,signature,early:early&&!!quote.withdrawal},issuer!,person!),online:true});
  if(!agreed.success||agreed.data.kind!=='quote')return error('Ce devis ne peut pas être signé tel quel. Contactez l’entreprise.',422);
  const at=new Date(now).toISOString(),signed=agreed.data,sealed=prove(request,signed,at,await digest(signedText(signed)),person!.email);
  if(!await countVolume(db,link.owner,JSON.stringify(sealed).length,now))return error('Signature momentanément indisponible. Réessayez demain ou contactez l’entreprise.',429);
  const {sql,params}=change(link.owner,signed,false,at,sealed);
  // Le lien vit plus longtemps, seulement si la signature est entrée.
  const [written]=await db.batch([db.prepare(sql+stillLinked).bind(...params,link.id,now),
    db.prepare("UPDATE signings SET expires=? WHERE id=? AND EXISTS (SELECT 1 FROM records WHERE owner=? AND id=? AND json_extract(payload,'$.proof.at')=?)").bind(endOf(lastRead(sealed)),link.id,link.owner,quote.id,at)]);
  if(!written.meta.changes)return answered();
  const after={...file,quote:sealed},mine=await ownerMail(db,link.owner);
  background(Promise.all([send(post,person!.email,signedLetter(after,signingLink(origin,token))),...mine.map(to=>send(post,to,newsLetter(sealed,'signé')))]));
  return reply(await shownTo(after,now));
}
async function refuse({db,post,background,link,file,now}:Context){
  const {quote}=file,date=today(new Date(now));
  if(quote.accepted||quote.refused)return answered();
  const said={...quote,refused:date},{sql,params}=change(link.owner,said,false);
  const written=await db.prepare(sql+stillLinked).bind(...params,link.id,now).run();
  if(!written.meta.changes)return answered();
  background(Promise.all((await ownerMail(db,link.owner)).map(to=>send(post,to,newsLetter(quote,'refusé')))));
  return reply(await shownTo({...file,quote:said},now));
}
async function giveUp({db,post,background,link,file,now}:Context,name:string){
  const {quote,job}=file,date=today(new Date(now));
  if(!withdrawable(quote,date,job))return error('Ce devis ne peut plus être annulé ici. Écrivez directement à l’entreprise.',409);
  const said={at:new Date(now).toISOString(),name,mail:reach(file)},{sql,params}=withdraw(link.owner,quote.id,said,date);
  const written=await db.prepare(sql+stillLinked).bind(...params,link.id,now).run();
  if(!written.meta.changes)return answered();
  const after={...file,quote:{...quote,withdrawn:said}};
  background(Promise.all([send(post,said.mail,withdrawnLetter(after,said)),...(await ownerMail(db,link.owner)).map(to=>send(post,to,newsLetter(quote,'annulé')))]));
  return reply(await shownTo(after,now));
}

const ownerMail=async(db:Db,owner:string)=>(await db.prepare('SELECT a.email AS email FROM members m JOIN accounts a ON a.id=m.account WHERE m.company=?').bind(owner).all<{email:string}>()).results.map(row=>row.email);
// Un envoi raté se note sans l'adresse. La réponse du client est déjà gardée.
const send=(post:Post|null,to:string,letter:Letter)=>(post?post(to,letter):Promise.resolve(false)).catch(()=>false).then(sent=>{
  if(!sent)console.error(JSON.stringify({event:'signing_mail_failed'}));
});
const replies=({issuer,company}:File)=>{const email=issuer?.email||company.email;return email?{reply:{email,name:company.name}}:{}};
const codeLetter=(file:File,code:string):Letter=>({subject:'Votre code pour lire le devis de '+senderName(file.issuer!),...replies(file),shown:'Code de lecture : '+code,text:[
  'Voici votre code pour lire le devis de '+senderName(file.issuer!)+'\u00a0:',code,
  'Il est valable 10 minutes, dans le navigateur où vous l’avez demandé.',
  'Ne le donnez à personne, même par téléphone. Si vous n’avez rien demandé, ignorez cet e-mail.','Message envoyé par Burodepoche, l’outil de gestion de cette entreprise.'
].join('\n\n')});
const signedLetter=(file:File,link:string):Letter=>{
  const {quote:q,person,issuer,company,job}=file,sides={...parties(q,issuer,person),issuer:issuer!};
  return {subject:'Votre devis signé '+quoteNumber(q)+' · '+senderName(issuer!),...replies(file),shown:'Devis signé envoyé au client.',text:[
    'Bonjour,','Vous avez signé ce devis le '+pretty(q.accepted)+' à '+parisTime(q.proof!.at)+'. Gardez ce message\u00a0: c’est votre exemplaire.',
    'Pour le relire ou le télécharger en PDF'+(withdrawable(q,q.accepted,job)?', ou pour renoncer au contrat':'')+', jusqu’au '+pretty(lastRead(q))+'\u00a0:\n'+link,
    contractText(q,sides,placeText(q,company.trade))
  ].join('\n\n')};
};
// L'accusé de réception que demande l'article D. 221-5 du code de la consommation : le contenu de la déclaration, sa date et son heure.
const withdrawnLetter=(file:File,{at,name}:NonNullable<Quote['withdrawn']>):Letter=>{
  const {quote:q,issuer}=file;
  return {subject:'Accusé de réception de votre rétractation · devis '+quoteNumber(q),...replies(file),shown:'Accusé de réception envoyé au client.',text:[
    'Bonjour,','Votre rétractation a été envoyée le '+pretty(today(new Date(at)))+' à '+parisTime(at)+'. '+senderName(issuer!)+' en est informé.',
    'Votre déclaration\u00a0:\nJe soussigné(e) '+name+' notifie ma rétractation du contrat portant sur le devis '+quoteNumber(q)+' du '+pretty(q.date)+', «\u00a0'+q.label+'\u00a0», signé le '+pretty(q.accepted)+'.',
    'L’entreprise vous rembourse ce que vous avez déjà payé, au plus tard 14 jours après cette date. Si le travail a commencé à votre demande, elle peut garder la part déjà faite.','Gardez ce message.'
  ].join('\n\n')};
};
// L'e-mail de l'artisan ne dit que le numéro : le nom et le prix restent dans Burodepoche.
const newsLetter=(q:Quote,what:'signé'|'refusé'|'annulé'):Letter=>({subject:'Devis '+quoteNumber(q)+' '+(what==='annulé'?': ton client se rétracte':what+' par ton client'),text:[
  what==='signé'?'Ton client vient de signer le devis '+quoteNumber(q)+' à distance.':what==='refusé'?'Ton client a refusé le devis '+quoteNumber(q)+'.':'Ton client vient de se rétracter du devis '+quoteNumber(q)+'. Il a reçu un accusé de réception.',
  what==='annulé'?'Ne commence pas le travail. S’il a versé un acompte, rends-lui dans les 14 jours, sauf la part déjà faite à sa demande.':'Ouvre Burodepoche pour voir la suite.'
].join('\n\n')});
