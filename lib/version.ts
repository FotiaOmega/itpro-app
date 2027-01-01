// Le repère de l'entreprise (table « versions »), changé par la base à chaque écriture. Le même que celui de l'appareil : il n'a rien à relire.
export type Step={was:string;version:string};
export const mark=(db:Pick<D1Database,'prepare'>,owner:string)=>db.prepare('SELECT mark FROM versions WHERE company=?').bind(owner);
// Écrit, et lit le repère juste avant et juste après, dans la même transaction. L'appareil qui avait celui d'avant pose lui-même ce qu'il
// vient d'écrire : il prend celui d'après, et ne relit pas toutes ses fiches la minute suivante.
export const stepped=<T>(db:Pick<D1Database,'prepare'|'batch'>,owner:string,...writes:D1PreparedStatement[])=>steppedAfter<T>(db,owner,[],...writes);
// « before » : ce qui doit s'écrire juste avant le changement lui-même. Le résultat rendu est celui du changement, et « next » celui de l'écriture qui le suit.
export async function steppedAfter<T>(db:Pick<D1Database,'prepare'|'batch'>,owner:string,before:D1PreparedStatement[],...writes:D1PreparedStatement[]):Promise<{change:D1Result<T>;next?:D1Result<T>;step:Step}>{
  const results=await db.batch<T>([mark(db,owner),...before,...writes,mark(db,owner)]);
  const read=(result?:D1Result<T>)=>(result?.results[0] as {mark?:string}|undefined)?.mark??'';
  return {change:results[1+before.length],next:results[2+before.length],step:{was:read(results[0]),version:read(results.at(-1))}};
}
