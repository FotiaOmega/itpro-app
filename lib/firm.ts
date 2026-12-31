import {newCompany,type Company} from '../app/company';
import {planColumns,planOf,type PlanRow} from './plan-service';

// L'entreprise vue par quelqu'un qui n'y a pas de compte : son profil, son abonnement, et les adresses à prévenir.
type Db=Pick<D1Database,'prepare'|'batch'>;
export type Firm={company:Company;closed:number|null;crew:number;bosses:string[];sub:ReturnType<typeof planOf>};
export async function firmOf(db:Db,owner:string):Promise<Firm|null>{
  const [firms,bosses]=await db.batch<{payload:string;closed:number|null;crew:number;email:string}&PlanRow>([
    db.prepare('SELECT c.payload AS payload,c.closed AS closed,(SELECT COUNT(*) FROM members m WHERE m.company=c.id) AS crew,'+planColumns.map(name=>'p.'+name+' AS '+name).join()+' FROM companies c LEFT JOIN subscriptions p ON p.company=c.id WHERE c.id=?').bind(owner),
    db.prepare("SELECT a.email AS email FROM members m JOIN accounts a ON a.id=m.account WHERE m.company=? AND m.role='gerant'").bind(owner)
  ]),[row]=firms.results;
  return row?{company:{...newCompany(),...JSON.parse(row.payload)},closed:row.closed,crew:row.crew,bosses:bosses.results.map(b=>b.email),sub:planOf(row)}:null;
}
// Une image du profil ou d'un document, en texte.
export async function logoOf(db:Pick<D1Database,'prepare'>,owner:string,hash:string){
  const row=hash?await db.prepare("SELECT json_extract(payload,'$.data') AS data FROM records WHERE owner=? AND id=? AND kind='logo'").bind(owner,'logo:'+hash).first<{data:string}>():null;
  return row?.data??'';
}
