import {bookOf,isBilling} from '../app/invoicing';
import {arrange,renewed,type Entry} from '../app/model';
import type {Payment} from '../app/payments';

// Tout ce qui concerne un client, et rien d'autre : sa fiche, les siennes, puis ce qui dépend d'elles. Son espace et le paiement en ligne le lisent.
export async function rowsOf(db:Pick<D1Database,'prepare'>,owner:string,client:string){
  const {results}=await db.prepare("SELECT kind,payload FROM records WHERE owner=?1 AND id=?2 AND kind='person' UNION ALL SELECT kind,payload FROM records WHERE owner=?1 AND id='issuer'"+
    " UNION ALL SELECT kind,payload FROM records WHERE owner=?1 AND client=?2 AND kind IN ('visit','quote','device','ask','review','doc','online')"+
    // Les papiers de l'entreprise : « guestView » ne garde que ceux qui partent avec un devis.
    " UNION ALL SELECT kind,payload FROM records WHERE owner=?1 AND kind='doc' AND client IS NULL"+
    " UNION ALL SELECT c.kind,c.payload FROM records p JOIN records c ON c.owner=p.owner AND c.client=p.id WHERE p.owner=?1 AND p.client=?2 AND p.kind IN ('visit','quote') AND c.kind IN ('feed','invoice','credit','payment')").bind(owner,client).all<{kind:string;payload:string}>();
  const all=results.map(r=>renewed(JSON.parse(r.payload)) as {kind:string});
  return {rows:arrange(all.filter(r=>!isBilling(r)&&r.kind!=='payment') as Entry[],(all.filter(r=>r.kind==='payment') as Payment[]).sort((a,b)=>a.seq-b.seq)),book:bookOf(all.filter(isBilling) as never)};
}
