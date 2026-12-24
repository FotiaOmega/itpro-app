import {z} from 'zod';
import {newCompany} from '../app/company';
import {recordSchema, today, withPlace} from '../app/model';
import {isMark,marksOf} from '../app/retention';
import {change,markBackup} from '../db/queries';
import {isBilling,bookOf} from '../app/invoicing';
import {writeBill} from './bill-service';
import {awaitingCode,type Account} from './login';
import {sealQuote} from './quote-proof';
import {error,readBody,reply,sameApp,spaceFor} from './requests';

const maxBytes = 48_000;
const mutation = z.object({row:recordSchema,remove:z.boolean()}).strict();

export async function recordsRequest(
  request:Request,
  identity:()=>Promise<Pick<Account,'company'>|null>,
  db:Pick<D1Database,'prepare'|'batch'>
) {
  try {
    const account=await identity();
    // « code » : un code est attendu dans ce navigateur, l'écran peut reprendre sa saisie après un rechargement.
    if(!account) return reply({message:'Connexion requise.',code:awaitingCode(request)},401);
    if(!sameApp(request)) return error('Requête refusée.',403);
    const owner=account.company;
    if(!owner) return reply({message:'Crée d’abord ton entreprise.',setup:true},409);
    const space=await spaceFor(owner);
    if(request.method==='GET'){
      if(new URL(request.url).searchParams.get('session')==='1') return reply({space});
      const [records,companies]=await db.batch<{payload:string}>([
        db.prepare('SELECT payload FROM records WHERE owner=?').bind(owner),
        db.prepare('SELECT payload FROM companies WHERE id=?').bind(owner)
      ]);
      const all=records.results.map(r=>JSON.parse(r.payload));
      // Un champ ajouté après la création de l'entreprise prend sa valeur de départ.
      const company={...newCompany(),...JSON.parse(companies.results[0].payload)};
      return reply({space,company:{...company,services:company.services.map(withPlace)},rows:all.filter(r=>!isBilling(r)&&!isMark(r)).map(withPlace),book:bookOf(all.filter(isBilling)),marks:marksOf(all)});
    }
    if(request.method!=='POST') return error('Méthode refusée.',405);
    if(request.headers.get('x-itpro-request')!=='manager') return error('Requête refusée.',403);
    if(request.headers.get('x-itpro-space')!==space) return error('Espace modifié. Rouvre l’application.',412);

    const data=await readBody(request,maxBytes,'La fiche dépasse 48 ko. Raccourcis le texte ou le tracé.');
    if(data instanceof Response) return data;
    if(data.value && typeof data.value==='object' && 'billing' in data.value && Object.keys(data.value).length===1){
      const outcome=await writeBill(db,owner,data.value.billing);
      return 'item' in outcome?reply(outcome):error(outcome.message,outcome.status);
    }
    const at=new Date().toISOString();
    if(data.value && typeof data.value==='object' && 'backup' in data.value && data.value.backup===true && Object.keys(data.value).length===1){
      const mark=markBackup(owner,at);
      await db.prepare(mark.sql).bind(...mark.params).run();
      return reply({at});
    }
    const parsed=mutation.safeParse(data.value);
    if(!parsed.success) return error('Vérifie les champs du formulaire.',422);
    const {row,remove}=parsed.data;
    if(remove && row.rev===0) return error('Fiche non enregistrée.',422);
    if(!remove && row.kind==='visit' && row.paid && row.paid>today()) {
      return error('La date du règlement est dans le futur.',422);
    }
    if(!remove && row.kind==='quote' && [row.accepted,row.refused].some(answered=>answered>today())) {
      return error('La réponse du client est datée dans le futur.',422);
    }
    const kept=!remove && row.kind==='quote' ? await sealQuote(request,row,at) : row;
    if(!kept) return error('Ce devis signé ne correspond plus à l’accord du client.',422);
    const {sql,params}=change(owner,row,remove,at,kept);
    const result=await db.prepare(sql).bind(...params).run<{payload:string}>();
    if(!result.meta.changes) return error('Fiche modifiée, protégée ou liée à un autre dossier. Actualise les données avant de réessayer.',409);
    // Un nouveau devis revient de la base avec son numéro. Les autres fiches sont enregistrées telles quelles.
    const [saved]=result.results??[];
    return reply({row:saved?JSON.parse(saved.payload):{...kept,rev:row.rev+1},...(remove&&row.kind==='person'?{erasedAt:at}:{})});
  } catch {
    return error(request.method==='GET'?'La lecture des données a échoué.':'Enregistrement non confirmé. Actualise les données.',503);
  }
}
