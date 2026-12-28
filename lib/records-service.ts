import {z} from 'zod';
import {newCompany} from '../app/company';
import {recordSchema, renewed, today, withPlace} from '../app/model';
import {isMark,marksOf} from '../app/retention';
import {change,markBackup,sweep} from '../db/queries';
import {isBilling,bookOf} from '../app/invoicing';
import {logosIn} from '../app/logo';
import {photosOf} from '../app/photos';
import type {Given} from '../app/agreement';
import {given} from './agreement-service';
import {writeBill} from './bill-service';
import {writePayment} from './payment-service';
import {writeDeposit} from './deposit-service';
import {keepLogo} from './logo-service';
import {awaitingCode,type Account} from './login';
import {sealQuote} from './quote-proof';
import {deskOf,readDesk,type DeskRow} from './booking-service';
import {waitingOf} from '../app/booking';
import {invited} from './signing-service';
import type {Invite} from '../app/signing';
import {countVolume} from './volume';
import {closedAccount,error,readBody,reply,sameApp,spaceFor} from './requests';

const maxBytes = 48_000;
const mutation = z.object({row:recordSchema,remove:z.boolean()}).strict();
// Une demande qui n'a qu'un seul champ : { billing: … }, { payment: … }, { deposit: … }, { logo: … } ou { backup: true }.
const only=<K extends string>(value:unknown,key:K):value is Record<K,unknown> => !!value && typeof value==='object' && key in value && Object.keys(value).length===1;

export async function recordsRequest(
  request:Request,
  identity:()=>Promise<Pick<Account,'company'|'closed'>|null>,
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
      const [records,companies,agreements,invites,desks]=await db.batch<{payload:string;closed:number|null}&Given&Invite&DeskRow>([
        db.prepare('SELECT payload FROM records WHERE owner=?').bind(owner),
        db.prepare('SELECT payload,closed FROM companies WHERE id=?').bind(owner),
        given(db,owner),
        invited(db,owner),
        deskOf(db,owner)
      ]);
      const all=records.results.map(r=>JSON.parse(r.payload));
      // Un champ ajouté après la création de l'entreprise prend sa valeur de départ.
      const [own]=companies.results,company={...newCompany(),...JSON.parse(own.payload)};
      return reply({space,closed:own.closed,agreements:agreements.results,invites:invites.results,company:{...company,services:company.services.map(withPlace)},rows:all.filter(r=>!isBilling(r)&&!isMark(r)&&r.kind!=='payment'&&r.kind!=='logo'&&r.kind!=='photo'&&r.kind!=='ask'&&r.kind!=='call').map(renewed),
        book:bookOf(all.filter(isBilling)),payments:all.filter(r=>r.kind==='payment').sort((a,b)=>a.seq-b.seq),marks:marksOf(all),logos:logosIn(all,company.logo),photos:photosOf(all),desk:readDesk(desks.results[0]),...waitingOf(all)});
    }
    if(request.method!=='POST') return error('Méthode refusée.',405);
    if(request.headers.get('x-app-request')!=='manager') return error('Requête refusée.',403);
    if(request.headers.get('x-app-space')!==space) return error('Espace modifié. Rouvre l’application.',412);

    const data=await readBody(request,maxBytes,'La fiche dépasse 48 ko. Raccourcis le texte ou le tracé.');
    if(data instanceof Response) return data;
    // Compte fermé : seule la trace d'une archive entre encore, car emporter ses fiches reste possible.
    if(account.closed && !(only(data.value,'payment') && (data.value.payment as {action?:unknown}|null)?.action==='archive')) return closedAccount();
    // Effacer reste toujours possible : cela fait de la place.
    const erasing=!!data.value && typeof data.value==='object' && 'remove' in data.value && data.value.remove===true;
    if(!erasing && !await countVolume(db,owner,JSON.stringify(data.value).length)) return error('Tu as enregistré trop de données en une journée. Réessaie demain.',429);
    if(only(data.value,'billing')){
      const outcome=await writeBill(db,owner,data.value.billing);
      return 'item' in outcome?reply(outcome):error(outcome.message,outcome.status);
    }
    if(only(data.value,'payment')){
      const outcome=await writePayment(db,owner,data.value.payment);
      return 'entry' in outcome?reply(outcome):error(outcome.message,outcome.status);
    }
    // L'acompte d'un devis rend sa ligne du journal et sa facture, écrites ensemble.
    if(only(data.value,'deposit')){
      const outcome=await writeDeposit(db,owner,data.value.deposit);
      return 'entry' in outcome?reply(outcome):error(outcome.message,outcome.status);
    }
    if(only(data.value,'logo')){
      const outcome=await keepLogo(db,owner,data.value.logo);
      return 'logo' in outcome?reply(outcome):error(outcome.message,outcome.status);
    }
    const at=new Date().toISOString();
    if(only(data.value,'backup') && data.value.backup===true){
      const mark=markBackup(owner,at);
      await db.prepare(mark.sql).bind(...mark.params).run();
      return reply({at});
    }
    const parsed=mutation.safeParse(data.value);
    if(!parsed.success) return error('Vérifie les champs du formulaire.',422);
    const {row,remove}=parsed.data;
    if(remove && row.rev===0) return error('Fiche non enregistrée.',422);
    if(!remove && row.kind==='quote' && [row.accepted,row.refused].some(answered=>answered>today())) {
      return error('La réponse du client est datée dans le futur.',422);
    }
    const kept=!remove && row.kind==='quote' ? await sealQuote(request,row,at) : row;
    if(!kept) return error('Ce devis signé ne correspond plus à l’accord du client.',422);
    const steps=[change(owner,row,remove,at,kept),...(remove?sweep(owner,row):[])];
    const [result]=await db.batch<{payload:string}>(steps.map(({sql,params})=>db.prepare(sql).bind(...params)));
    if(!result.meta.changes) return error('Fiche modifiée, protégée ou liée à un autre dossier. Actualise les données avant de réessayer.',409);
    // Un nouveau devis revient de la base avec son numéro. Les autres fiches sont enregistrées telles quelles.
    const [saved]=result.results??[];
    return reply({row:saved?JSON.parse(saved.payload):{...kept,rev:row.rev+1},...(remove&&row.kind==='person'?{erasedAt:at}:{})});
  } catch {
    return error(request.method==='GET'?'La lecture des données a échoué.':'Enregistrement non confirmé. Actualise les données.',503);
  }
}
