import {readdirSync,readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';

// Vraie base SQLite en mémoire, construite avec les vraies migrations.
// « companies » : identifiants d'entreprises à créer, car toute fiche doit appartenir à une entreprise.
export function openBase(...companies){
  const sqlite=new DatabaseSync(':memory:');
  for(const file of readdirSync('drizzle').filter(name=>name.endsWith('.sql')).sort())
    sqlite.exec(readFileSync('drizzle/'+file,'utf8'));
  for(const id of companies)sqlite.prepare("INSERT INTO companies (id,revision,payload,created) VALUES (?,1,'{}',0)").run(id);
  return sqlite;
}

// Même contrat que D1 : lecture, écriture, et « batch » qui annule tout si une requête échoue.
export function asD1(sqlite){
  const execute=(sql,params)=>{
    const results=sqlite.prepare(sql).all(...params);
    const changed=/^\s*SELECT/i.test(sql)?0:sqlite.prepare('SELECT changes() AS n').get().n;
    return {success:true,results,meta:{changes:changed}};
  };
  const statement=(sql,params=[])=>({
    bind:(...values)=>statement(sql,values),
    all:async()=>execute(sql,params),
    run:async()=>execute(sql,params),
    first:async()=>execute(sql,params).results[0]??null,
    now:()=>execute(sql,params)
  });
  return {
    prepare:sql=>statement(sql),
    async batch(statements){
      sqlite.exec('BEGIN');
      try{const results=statements.map(s=>s.now());sqlite.exec('COMMIT');return results}
      catch(error){sqlite.exec('ROLLBACK');throw error}
    }
  };
}
