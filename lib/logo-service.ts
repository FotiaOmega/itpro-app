import {logoRow,logoSchema} from '../app/logo';
import {digest} from '../app/seal';
import {stillOpen} from '../db/queries';
import {reject,stale,type Refusal} from './outcome';

// Range l'image d'un logo pour l'entreprise connectée, sous l'empreinte calculée ici. La même image envoyée deux fois ne prend qu'une place.
// Elle ne change jamais, et ne s'efface qu'avec le compte : un devis signé ou une facture peut la montrer.
export async function keepLogo(db:Pick<D1Database,'prepare'>,owner:string,image:unknown):Promise<{logo:string}|Refusal>{
 const parsed=logoSchema.safeParse(image);
 if(!parsed.success)return reject('Ce logo ne convient pas. Choisis une petite image PNG ou JPEG.');
 const logo=await digest(parsed.data),row=logoRow(logo,parsed.data);
 const change=await db.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'logo',NULL,1,? WHERE "+stillOpen+" ON CONFLICT(owner,id) DO UPDATE SET payload=excluded.payload WHERE records.kind='logo'")
   .bind(owner,row.id,JSON.stringify(row),owner).run();
 return change.meta.changes?{logo}:stale;
}
