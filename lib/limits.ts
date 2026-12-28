// Des compteurs qui avancent ensemble, dans une seule transaction. Un compteur n'avance que si les précédents ont laissé passer la demande.
export type Step={id:string;life:number;max:number};
export async function allow(db:Pick<D1Database,'prepare'|'batch'>,steps:Step[],now:number){
  const passed=(n:number)=>steps.slice(0,n).map(()=>'(SELECT count FROM limits WHERE id=?)<=?').join(' AND ')||'1',values=(n:number)=>steps.slice(0,n).flatMap(step=>[step.id,step.max]);
  const results=await db.batch<{ok:number}>([
    db.prepare('DELETE FROM limits WHERE expires<=?').bind(now),
    ...steps.map((step,i)=>db.prepare('INSERT INTO limits (id,count,expires) SELECT ?,1,? WHERE '+passed(i)+' ON CONFLICT(id) DO UPDATE SET count=count+1').bind(step.id,now+step.life,...values(i))),
    db.prepare('SELECT ('+passed(steps.length)+') AS ok').bind(...values(steps.length))
  ]);
  return results.at(-1)!.results[0]?.ok===1;
}
