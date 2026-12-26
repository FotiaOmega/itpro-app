import {z} from 'zod';
import {current} from '../app/agreement';
import {companySchema} from '../app/company';
import {logoId} from '../app/logo';
import {agree,notAgreed} from './agreement-service';
import type {Account} from './login';
import {closedAccount,error,fromApp,readBody,reply,spaceFor} from './requests';

// Le logo choisi est rangé dans cette entreprise, et dans aucune autre.
const ownLogo="(?='' OR EXISTS (SELECT 1 FROM records WHERE owner=? AND id=? AND kind='logo'))";
const envelope=z.object({company:companySchema,agreed:z.string().optional()}).strict();

// Crée l'entreprise d'un nouveau compte, avec l'accord de l'artisan, ou modifie la sienne. L'identifiant ne vient jamais du navigateur.
export async function companyRequest(request:Request,identity:()=>Promise<Pick<Account,'account'|'company'|'closed'>|null>,db:Pick<D1Database,'prepare'|'batch'>){
  try{
    const user=await identity();
    if(!user)return error('Connexion requise.',401);
    if(!fromApp(request))return error('Requête refusée.',403);
    const data=await readBody(request,48_000,'Le profil est trop long.');
    if(data instanceof Response)return data;
    const parsed=envelope.safeParse(data.value);
    if(!parsed.success)return error('Vérifie les champs du formulaire.',422);
    const {rev}=parsed.data.company,company={...parsed.data.company,rev:rev+1},payload=JSON.stringify(company);
    if(rev){
      if(!user.company||request.headers.get('x-app-space')!==await spaceFor(user.company))return error('Espace modifié. Rouvre l’application.',412);
      if(user.closed)return closedAccount();
      const saved=await db.prepare('UPDATE companies SET payload=?,revision=revision+1 WHERE id=? AND revision=? AND closed IS NULL AND '+ownLogo).bind(payload,user.company,rev,company.logo,user.company,logoId(company.logo)).run();
      return saved.meta.changes?reply({company}):error('Profil modifié ailleurs. Ferme cette fenêtre et actualise avant de continuer.',409);
    }
    // Un logo est rangé dans l'entreprise avant d'être choisi : une entreprise neuve n'en a pas encore.
    if(company.logo)return error('Vérifie les champs du formulaire.',422);
    if(parsed.data.agreed!==current.version)return notAgreed();
    // Double clic ou second onglet : l'entreprise déjà créée reste intacte.
    const id=crypto.randomUUID();
    const [made]=await db.batch([
      db.prepare('INSERT INTO companies (id,revision,payload,created) SELECT ?,1,?,? WHERE NOT EXISTS (SELECT 1 FROM members WHERE account=?)').bind(id,payload,Date.now(),user.account),
      db.prepare('INSERT INTO members (account,company) SELECT ?,id FROM companies WHERE id=?').bind(user.account,id),
      agree(db,id)
    ]);
    return made.meta.changes?reply({company}):error('Ton entreprise existe déjà. Actualise la page.',409);
  }catch{return error('Enregistrement non confirmé. Réessaie dans un instant.',503)}
}
