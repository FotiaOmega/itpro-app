import {logoRow,logoSchema} from '../app/logo';
import {digest} from '../app/seal';
import {stillOpen} from '../db/queries';
import {reject,stale,type Refusal} from './outcome';

// Un logo ne s'efface qu'avec le compte : leur nombre est limité, sinon ils rempliraient la base.
export const maxLogos=30;
const known="EXISTS (SELECT 1 FROM records l WHERE l.owner=? AND l.id=?)",used="(SELECT COUNT(*) FROM records l WHERE l.owner=? AND l.kind='logo')";
// Range l'image d'un logo pour l'entreprise connectée, sous l'empreinte calculée ici. La même image envoyée deux fois ne prend qu'une place.
// Elle ne change jamais, et ne s'efface qu'avec le compte : un devis signé ou une facture peut la montrer.
export async function keepLogo(db:Pick<D1Database,'prepare'>,owner:string,image:unknown):Promise<{logo:string}|Refusal>{
 const parsed=logoSchema.safeParse(image);
 if(!parsed.success)return reject('Ce logo ne convient pas. Choisis une petite image PNG ou JPEG.');
 const logo=await digest(parsed.data),row=logoRow(logo,parsed.data);
 const change=await db.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'logo',NULL,1,? WHERE "+stillOpen+" AND ("+known+" OR "+used+"<?) ON CONFLICT(owner,id) DO UPDATE SET payload=excluded.payload WHERE records.kind='logo'")
   .bind(owner,row.id,JSON.stringify(row),owner,owner,row.id,owner,maxLogos).run();
 if(change.meta.changes)return {logo};
 const full=await db.prepare('SELECT '+used+' AS count').bind(owner).first<{count:number}>();
 return full&&full.count>=maxLogos?reject('Tu as déjà enregistré '+maxLogos+' logos différents. Reprends l’un d’eux.'):stale;
}
