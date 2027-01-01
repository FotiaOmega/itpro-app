import {z} from 'zod';
import {newCompany,type Company} from '../app/company';
import {offers as usual,lockOf,rightsOf,type Offers} from '../app/plans';
import {may,mayWrite} from '../app/roles';
import type {Seller} from '../app/seller';
import {faceOf,markOf,missing,reserved,type Published} from '../app/site';
import {today} from '../app/model';
import {stillOpen} from '../db/queries';
import {logoOf} from './firm';
import {admit,guarded,moved,sameSpace,type Identity} from './gate';
import type {Account} from './login';
import {closedAccount,error,notAllowed,reply} from './requests';
import {trace} from './trace';

// Publier le site et la carte d'une entreprise, ou les fermer. Le navigateur dit seulement « publie » : le serveur compose lui-même la page,
// à partir du profil enregistré. Ce que l'artisan n'a pas enregistré ne se publie donc jamais.
type Db=Pick<D1Database,'prepare'|'batch'>;
const orders=z.discriminatedUnion('action',[z.object({action:z.literal('see')}).strict(),z.object({action:z.literal('publish'),site:z.boolean(),card:z.boolean()}).strict()]);

export function siteRequest(request:Request,identity:Identity<Account>,db:Db,{offers=usual,now=Date.now()}:{offers?:Offers;now?:number}={}){
  return guarded('site_failed','Publication non confirmée. Réessaie dans un instant.',async()=>{
    const asked=await admit(request,identity);
    if(asked instanceof Response)return asked;
    const {user}=asked,parsed=orders.safeParse(asked.value),company=user.company;
    if(!parsed.success)return error('Vérifie les champs du formulaire.',422);
    if(!company||!await sameSpace(request,company))return moved();
    // Celle qui répond au téléphone donne la page en ligne à qui a raté l'entreprise : elle lit où elle est. Publier et fermer restent à qui tient le profil.
    if(!may(user.role,'profile')&&!(parsed.data.action==='see'&&mayWrite(user.role,'person')))return notAllowed();
    const see=async()=>{
      const row=await db.prepare('SELECT slug,site,card,published,payload,domain FROM sites WHERE company=?').bind(company).first<{slug:string;site:number;card:number;published:number;payload:string;domain:string|null}>();
      return reply((row?{slug:row.slug,site:!!row.site,card:!!row.card,published:row.published,mark:await markOf(JSON.parse(row.payload)),...(row.domain&&{domain:row.domain})}:{slug:'',site:false,card:false,published:0,mark:''}) satisfies Published);
    };
    const order=parsed.data;
    if(order.action==='see')return see();
    if(user.closed)return closedAccount();
    if(!order.site&&!order.card){
      await db.batch([db.prepare('DELETE FROM sites WHERE company=?').bind(company),trace(db,request,user,'siteOff',now)]);
      return see();
    }
    const rights=rightsOf(user.sub,now,offers),lock=order.site&&lockOf(rights,'site')||order.card&&lockOf(rights,'card');
    if(lock)return error(lock,402);
    const [firms,sellers]=await db.batch<{payload:string}>([db.prepare('SELECT payload FROM companies WHERE id=?').bind(company),db.prepare("SELECT payload FROM records WHERE owner=? AND id='issuer'").bind(company)]);
    const firm:Company={...newCompany(),...JSON.parse(firms.results[0].payload)},issuer=sellers.results[0]?JSON.parse(sellers.results[0].payload) as Seller:null,{slug}=firm.site;
    // La carte n'a pas besoin des mentions légales : elle ne montre qu'un nom et de quoi appeler.
    const need=missing(firm,issuer).find(m=>m.must&&(order.site||m.id!=='legal'));
    if(need)return error(need.text,422);
    if(reserved(slug))return error('Cette adresse n’est pas disponible. Choisis-en une autre.',422);
    const face=faceOf({company:firm,issuer,logo:await logoOf(db,company,firm.logo),day:today(new Date(now))});
    const [made]=await db.batch([
      db.prepare('INSERT INTO sites (company,slug,site,card,payload,published) SELECT ?,?,?,?,?,? WHERE '+stillOpen+' AND NOT EXISTS (SELECT 1 FROM sites WHERE slug=? AND company!=?) ON CONFLICT(company) DO UPDATE SET slug=excluded.slug,site=excluded.site,card=excluded.card,payload=excluded.payload,published=excluded.published')
        .bind(company,slug,+order.site,+order.card,JSON.stringify(face),now,company,slug,company),
      trace(db,request,user,'siteOn',now)
    ]);
    return made.meta.changes?see():error('Cette adresse est déjà prise. Choisis-en une autre.',409);
  });
}
