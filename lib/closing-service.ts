import {z} from 'zod';
import {keptAsk} from '../app/booking';
import {keptDays,lastDay} from '../app/closing';
import {pretty,shift,today} from '../app/model';
import {parisStart} from '../app/paris';
import {publisher} from '../app/publisher';
import type {Account} from './login';
import type {Letter,Post} from './mail';
import {error,fromApp,readBody,reply,spaceFor} from './requests';

const oneDay=86_400_000,perDay=3;
const envelope=z.object({close:z.boolean()}).strict();
type Db=Pick<D1Database,'prepare'|'batch'>;

const closedLetter=(last:string):Letter=>({subject:'Ton compte Burodepoche est fermé',text:[
  'Ton compte Burodepoche est fermé depuis aujourd’hui.',
  'Jusqu’au '+pretty(last)+' inclus, tu peux encore te connecter avec cette adresse, pour emporter tes fiches ou pour rouvrir ton compte. La nuit suivante, tout est effacé.',
  'Garde tes factures 10 ans et l’archive de tes règlements 6 ans : la loi le demande.',
  'Si ce n’est pas toi qui l’as fermé : connecte-toi, rouvre ton compte, puis choisis « Déconnecter tous mes appareils » dans les réglages.'
].join('\n\n')});
// L'adresse de l'artisan reste sur la liste des invités, que Guillaume tient à la main. Ce message ne dit pas de qui il s'agit.
const noticeLetter=(last:string):Letter=>({subject:'Un compte Burodepoche vient d’être fermé',text:[
  'Sauf s’il est rouvert, tout sera effacé dans la nuit qui suit le '+pretty(last)+'.',
  'L’adresse reste sur la liste des invités : retire-la à partir du '+pretty(shift(last,1))+'. La commande qui la retrouve est dans le README, partie « Fermer un compte ». Note-la avant cette date : ensuite, la base ne la connaît plus.'
].join('\n\n')});
const erasedLetter:Letter={subject:'Ton compte Burodepoche est effacé',text:[
  'Comme prévu, ton compte Burodepoche et toutes ses fiches ont été effacés cette nuit. Garde ce message : il le confirme.',
  'Une trace peut rester 30 jours au plus dans les copies automatiques de l’hébergeur, et 90 jours au plus dans les copies de secours chiffrées. Elles servent seulement à réparer une panne.',
  'C’est notre dernier message. Si tu reviens un jour, tu commenceras avec un espace vide.'
].join('\n\n')};
// Un envoi raté se note sans l'adresse. Il ne garde jamais un compte ouvert.
const send=(post:Post|null,to:string,letter:Letter)=>(post?post(to,letter):Promise.resolve(false)).catch(()=>false).then(sent=>{
  if(!sent)console.error(JSON.stringify({event:'closing_mail_failed'}));
});

// Le journal des règlements est vide, ou sa dernière ligne est l'archive de tout ce qui précède (voir « archivedAll »).
const archived="COALESCE((SELECT COALESCE(json_extract(payload,'$.action')='archive' AND json_extract(payload,'$.reason')='' AND json_extract(payload,'$.original')=revision-1,0) FROM records WHERE owner=? AND kind='payment' ORDER BY revision DESC LIMIT 1),1)";

// Ferme ou rouvre le compte de l'entreprise connectée. Rien n'est effacé ici : c'est le travail de la nuit, trente jours plus tard.
export async function closingRequest(request:Request,identity:()=>Promise<Account|null>,db:Db,{post,background,now=Date.now()}:{
  post:Post|null;background:(work:Promise<unknown>)=>void;now?:number
}){
  try{
    const user=await identity();
    if(!user)return error('Connexion requise.',401);
    if(!fromApp(request))return error('Requête refusée.',403);
    const data=await readBody(request,2_000,'Demande trop longue.');
    if(data instanceof Response)return data;
    const asked=envelope.safeParse(data.value);
    if(!asked.success)return error('Demande incomprise. Actualise la page.',422);
    const {company,email}=user,moved=()=>error('Espace modifié. Rouvre l’application.',412);
    if(!company)return moved();
    const space=await spaceFor(company);
    if(request.headers.get('x-app-space')!==space)return moved();
    if(!asked.data.close){
      const opened=await db.prepare('UPDATE companies SET closed=NULL WHERE id=?').bind(company).run();
      return opened.meta.changes?reply({closed:null}):moved();
    }
    // Trois fermetures par jour au plus : chacune envoie des e-mails, et leur nombre est compté chez Brevo.
    const counter='fermetures:'+space,used='COALESCE((SELECT count FROM limits WHERE id=?),0)';
    const [,shut,,state]=await db.batch<{closed:number|null;archived:number}>([
      db.prepare('DELETE FROM limits WHERE expires<=?').bind(now),
      db.prepare('UPDATE companies SET closed=? WHERE id=? AND closed IS NULL AND '+archived+' AND '+used+'<?').bind(now,company,company,counter,perDay),
      db.prepare('INSERT INTO limits (id,count,expires) SELECT ?,1,? WHERE EXISTS (SELECT 1 FROM companies WHERE id=? AND closed=?) ON CONFLICT(id) DO UPDATE SET count=count+1').bind(counter,now+oneDay,company,now),
      db.prepare('SELECT closed,'+archived+' AS archived FROM companies WHERE id=?').bind(company,company)
    ]);
    const [row]=state.results;
    if(!row)return moved();
    if(!row.closed)return row.archived
      ?error('Tu as déjà fermé ce compte trois fois aujourd’hui. Réessaie demain.',429)
      :error('Prépare d’abord ton dossier avec « Emporter mes fiches » : la loi demande de garder tes règlements 6 ans.',422);
    // Un double clic trouve le compte déjà fermé : même date, aucun e-mail de plus.
    if(shut.meta.changes){
      const last=lastDay(row.closed);
      background(Promise.all([send(post,email,closedLetter(last)),send(post,publisher.email,noticeLetter(last))]));
    }
    return reply({closed:row.closed});
  }catch{return error('Demande non confirmée. Réessaie dans un instant.',503)}
}

// La tâche de nuit : une entreprise fermée depuis plus de trente jours disparaît de toutes les tables, en une seule fois.
export async function eraseClosed({db,post,now=Date.now()}:{db:Db;post:Post|null;now?:number}){
  // Le dernier jour annoncé est fini à Paris, et trente jours pleins sont passés : le verrou de la base compte en jours pleins.
  const limit=Math.min(parisStart({date:shift(today(new Date(now)),-keptDays),time:'00:00'}),now-keptDays*oneDay);
  const gone='(SELECT id FROM companies WHERE closed<?)',theirs='(SELECT account FROM members WHERE company IN '+gone+')';
  const run=(sql:string,...values:number[])=>db.prepare(sql).bind(...values);
  let erased:string[];
  try{
    const [found]=await db.batch<{email:string}>([
      run('SELECT email FROM accounts WHERE id IN '+theirs,limit),
      run('DELETE FROM login_codes WHERE expires<=? OR email IN (SELECT email FROM accounts WHERE id IN '+theirs+')',now,limit),
      run('DELETE FROM sessions WHERE expires<=? OR account IN '+theirs,now,limit),
      run('DELETE FROM limits WHERE expires<=?',now),
      run("DELETE FROM records WHERE kind IN ('ask','call') AND json_extract(payload,'$.at')<strftime('%Y-%m-%dT%H:%M:%SZ',?/1000,'unixepoch')",now-keptAsk*oneDay),
      run('DELETE FROM desks WHERE company IN '+gone,limit),
      run('DELETE FROM lines WHERE company IN '+gone,limit),
      run('DELETE FROM signings WHERE expires<=? OR owner IN '+gone,now,limit),
      run('DELETE FROM records WHERE owner IN '+gone,limit),
      run('DELETE FROM members WHERE company IN '+gone,limit),
      run('DELETE FROM agreements WHERE company IN '+gone,limit),
      run('DELETE FROM companies WHERE closed<?',limit),
      // Un compte sans entreprise ni connexion : il vient de tout perdre, ou il n'a jamais rien créé.
      run('DELETE FROM accounts WHERE id NOT IN (SELECT account FROM members) AND id NOT IN (SELECT account FROM sessions)')
    ]);
    erased=found.results.map(row=>row.email);
  }catch(cause){
    console.error(JSON.stringify({event:'erase_failed',code:/SQLITE_[A-Z_]+/.exec(String(cause))?.[0]??'Unknown'}));
    // Cloudflare marque alors cette nuit en échec. Rien n'a été effacé : la nuit suivante recommence.
    throw Error('erase_failed');
  }
  await Promise.all(erased.map(to=>send(post,to,erasedLetter)));
}
