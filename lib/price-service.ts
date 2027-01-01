import {keyOf,summary,zonesOf,type Given,type Seen} from '../app/prices';
import {shift,today} from '../app/model';
import {reply} from './requests';

// L'indice des prix d'achat, calculé la nuit, une fois par mois. Les prix d'une entreprise ne restent que le temps du calcul :
// la table « prices » ne dit ni qui a participé, ni combien ils étaient. Une entreprise qui se retire n'y est donc plus dès le mois suivant.
type Db=Pick<D1Database,'prepare'|'batch'>;
const joins="json_extract(payload,'$.compare')=1 AND closed IS NULL";
export async function refreshPrices(db:Db,now=Date.now()){
 const day=today(new Date(now)),month=day.slice(0,7);
 if(await db.prepare('SELECT 1 FROM prices WHERE month=? LIMIT 1').bind(month).first())return;
 const {results:firms}=await db.prepare("SELECT id,json_extract(payload,'$.address') AS address FROM companies WHERE "+joins).all<{id:string;address:string}>(),given:Given[]=[];
 for(const {id,address} of firms){
  const zones=zonesOf(address??'').map(z=>z.id);
  if(!zones.length)continue;
  const {results}=await db.prepare("SELECT json_extract(i.payload,'$.code') AS code,json_extract(i.payload,'$.ref') AS ref,json_extract(i.payload,'$.unit') AS unit,SUM(json_extract(m.payload,'$.qty')*json_extract(m.payload,'$.cost'))/SUM(json_extract(m.payload,'$.qty')) AS price FROM records m JOIN records i ON i.owner=m.owner AND i.id=m.client AND i.kind='item' WHERE m.owner=? AND m.kind='move' AND json_extract(m.payload,'$.why')='achat' AND json_extract(m.payload,'$.cost')>0 AND json_extract(m.payload,'$.date') BETWEEN ? AND ? GROUP BY i.id").bind(id,shift(day,-365),day).all<{code:string;ref:string;unit:Given['unit'];price:number}>();
  for(const {code,ref,unit,price} of results){const key=keyOf({code,ref,unit} as Parameters<typeof keyOf>[0]);if(key&&price>0)given.push({firm:id,zones,key,unit,price})}
 }
 const list=summary(given);
 // Le mois d'avant ne s'efface qu'avec l'écriture du nouveau, par paquets que la base accepte.
 for(let i=0;i<list.length;i+=200){
  const part=list.slice(i,i+200);
  await db.prepare("INSERT INTO prices (zone,key,unit,price,month) SELECT json_extract(value,'$.zone'),json_extract(value,'$.key'),json_extract(value,'$.unit'),json_extract(value,'$.price'),?1 FROM json_each(?2) WHERE true ON CONFLICT(zone,key,unit) DO UPDATE SET price=excluded.price,month=excluded.month").bind(month,JSON.stringify(part)).run();
 }
 await db.prepare('DELETE FROM prices WHERE month<>?').bind(month).run();
}
// Le prix habituel des articles de cette entreprise, dans la zone la plus proche qui en a un. Qui ne participe pas ne voit rien.
export async function readPrices(db:Db,owner:string){
 const firm=await db.prepare("SELECT json_extract(payload,'$.address') AS address FROM companies WHERE id=? AND "+joins).bind(owner).first<{address:string|null}>();
 if(!firm)return reply({joined:false,list:[]});
 const zones=zonesOf(firm.address??'').map(z=>z.id),{results:items}=await db.prepare("SELECT id,json_extract(payload,'$.code') AS code,json_extract(payload,'$.ref') AS ref,json_extract(payload,'$.unit') AS unit FROM records WHERE owner=? AND kind='item'").bind(owner).all<{id:string;code:string;ref:string;unit:string}>();
 const mine=items.flatMap(({id,code,ref,unit})=>{const key=keyOf({code,ref,unit} as Parameters<typeof keyOf>[0]);return key?[{id,key,unit}]:[]}),{results}=mine.length&&zones.length?await db.prepare('SELECT zone,key,unit,price FROM prices WHERE zone IN (SELECT value FROM json_each(?)) AND key IN (SELECT value FROM json_each(?))').bind(JSON.stringify(zones),JSON.stringify([...new Set(mine.map(m=>m.key))])).all<{zone:string;key:string;unit:string;price:number}>():{results:[]};
 const near=(key:string,unit:string)=>results.filter(r=>r.key===key&&r.unit===unit).sort((a,b)=>zones.indexOf(a.zone)-zones.indexOf(b.zone))[0];
 return reply({joined:true,list:mine.flatMap(({id,key,unit}):Seen[]=>{const found=near(key,unit);return found?[{item:id,price:found.price,zone:found.zone}]:[]})});
}
