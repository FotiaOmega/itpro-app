import {digest} from '../app/seal';

// Un lien secret, pour quelqu'un qui n'a pas de compte : l'espace d'un client, un ordre de mission, le suivi d'une arrivée.
// Le secret suit le « # » de l'adresse. La base n'en garde que l'empreinte : il ne se montre donc qu'une fois, à sa création.
type Db=Pick<D1Database,'prepare'>;
// « visio » : montrer un problème en vidéo. « addon » : accepter des travaux en plus. « file » : lire un document transmis. « tag » : l'étiquette d'un matériel. « client » : son espace. « drop » : joindre des photos à sa demande. « review » : donner son avis. « sponsor » : recommander l'entreprise. « relay » : un chantier transmis. « mission » : un travail confié. « arrival » : le suivi d'une arrivée. « pay » : payer en ligne.
export type PassKind='client'|'drop'|'review'|'sponsor'|'relay'|'mission'|'arrival'|'pay'|'tag'|'addon'|'file'|'visio';
export type Pass={id:string;company:string;target:string;payload:string;proof:string;tries:number;created:number;expires:number};
const oneDay=86_400_000;

// 192 bits au hasard, en 32 signes : assez court pour un SMS, impossible à deviner.
export const newToken=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replaceAll('+','-').replaceAll('/','_');
const shape=/^[A-Za-z0-9_-]{32}$/;
export const passOf=async(db:Db,kind:PassKind,token:unknown,now:number)=>typeof token==='string'&&shape.test(token)
  ?db.prepare('SELECT id,company,target,payload,proof,tries,created,expires FROM passes WHERE id=? AND kind=? AND expires>?').bind(await digest(token),kind,now).first<Pass>():null;
// « parent » : le genre de la fiche dont parle le lien. Elle doit être dans cette entreprise au moment où il s'écrit.
export function makePass(db:Db,{id,company,kind,target,parent,payload={},proof='',tries=0,days,now}:{id:string;company:string;kind:PassKind;target:string;parent:string;payload?:object;proof?:string;tries?:number;days:number;now:number}){
  return db.prepare('INSERT INTO passes (id,company,kind,target,payload,proof,tries,created,expires) SELECT ?,?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM records WHERE owner=? AND id=? AND kind=?)')
    .bind(id,company,kind,target,JSON.stringify(payload),proof,tries,now,now+days*oneDay,company,target,parent);
}
// Les plus anciens laissent la place : cinq liens par fiche suffisent, un par téléphone perdu.
export const fewPasses=(db:Db,company:string,kind:PassKind,target:string,most=5)=>db.prepare('DELETE FROM passes WHERE company=?1 AND kind=?2 AND target=?3 AND id NOT IN (SELECT id FROM passes WHERE company=?1 AND kind=?2 AND target=?3 ORDER BY created DESC,rowid DESC LIMIT ?4)').bind(company,kind,target,most);
// Un lien qui a servi reste ouvert plus longtemps, pour relire ce qui a été décidé.
export const keepPass=(db:Db,id:string,days:number,now:number)=>db.prepare('UPDATE passes SET expires=MAX(expires,?) WHERE id=?').bind(now+days*oneDay,id);
export const cutPasses=(db:Db,company:string,kind:PassKind,target:string)=>db.prepare('DELETE FROM passes WHERE company=? AND kind=? AND target=?').bind(company,kind,target);

// Un compteur qui avance d'un, puis dit où il en est. Il se remet à zéro au bout de « life ».
export async function countUp(db:Pick<D1Database,'prepare'|'batch'>,id:string,life:number,now:number){
  const [,row]=await db.batch<{count:number}>([db.prepare('DELETE FROM limits WHERE expires<=?').bind(now),db.prepare('INSERT INTO limits (id,count,expires) VALUES (?,1,?) ON CONFLICT(id) DO UPDATE SET count=count+1 RETURNING count').bind(id,now+life)]);
  return row.results[0]?.count??0;
}
