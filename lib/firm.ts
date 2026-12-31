import {newCompany,type Company} from '../app/company';
import {lockOf,rightsOf,type Offers} from '../app/plans';
import {isTongue,type Tongue} from '../app/tongues';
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
// Les langues qu'une page sans compte peut prendre, et celle du client. Rien quand l'entreprise n'en propose pas, ou que sa formule ne les a pas.
// « client » : sa fiche, pour la langue qui y est notée. Absent : la page suit le navigateur.
export async function speaksOf(db:Pick<D1Database,'prepare'>,{company,sub}:Pick<Firm,'company'|'sub'>,owner:string,{now,offers}:{now:number;offers:Offers},client=''):Promise<{speaks?:{lang:Tongue|'';tongues:Tongue[]}}>{
  const {tongues}=company;
  if(!tongues.length||lockOf(rightsOf(sub,now,offers),'languages'))return {};
  const row=client?await db.prepare("SELECT json_extract(payload,'$.lang') AS lang FROM records WHERE owner=? AND id=? AND kind='person'").bind(owner,client).first<{lang:string|null}>():null,lang=row?.lang;
  return {speaks:{tongues,lang:isTongue(lang)&&tongues.includes(lang)?lang:''}};
}
