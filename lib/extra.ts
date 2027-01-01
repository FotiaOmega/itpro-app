import type {Quote} from '../app/model';
import {addsTo} from '../app/quotes';

// Ce qu'un ajout change au prix de son travail : la différence entre le devis que la base garde et celui qui s'écrit.
// La révision lue est celle que l'écriture exige ensuite : un autre appareil ne peut pas passer entre les deux.
export async function addedBy(db:Pick<D1Database,'prepare'>,owner:string,next:Quote):Promise<number>{
  if(!next.job||!next.rev||!next.accepted)return 0;
  const row=await db.prepare("SELECT payload FROM records WHERE owner=? AND id=? AND kind='quote' AND revision=?").bind(owner,next.id,next.rev).first<{payload:string}>();
  return row?addsTo(next)-addsTo(JSON.parse(row.payload) as Quote):0;
}
