import {digest} from '../app/seal';
import {stillOpen} from '../db/queries';

// Un compte invité ne peut pas remplir la base : ses écritures d'une journée sont comptées, en kilo-octets commencés.
// Le plus gros import, cinq mille clients, en prend environ cinq mille. Un effacement ne compte pas.
export const perDay=50_000;
// Les fichiers pèsent plus, et n'entrent pas dans la base : leur journée se compte à part.
export const filesPerDay=300_000;
const oneDay=86_400_000;
// Compte et lit dans la même écriture : deux appareils ne prennent pas la même place. Un refus ne repousse pas la fin de la journée.
export async function countVolume(db:Pick<D1Database,'prepare'>,company:string,bytes:number,now=Date.now(),most=perDay){
  const row=await db.prepare('INSERT INTO limits (id,count,expires) SELECT ?,?,? WHERE '+stillOpen+' ON CONFLICT(id) DO UPDATE SET '+
    'count=CASE WHEN limits.expires<=? THEN excluded.count ELSE limits.count+excluded.count END,expires=CASE WHEN limits.expires<=? THEN excluded.expires ELSE limits.expires END RETURNING count')
    .bind('ecritures:'+await digest((most===filesPerDay?'fichiers/v1/':'ecritures/v1/')+company),Math.ceil(bytes/1024),now+oneDay,company,now,now).first<{count:number}>();
  // Compte fermé : rien ne s'écrit, pas même ce compteur. L'écriture qui suit se refuse elle-même.
  return !row||row.count<=most;
}
