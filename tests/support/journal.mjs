import {seal} from '../../app/payments.ts';
import {visitLines} from '../../app/invoicing.ts';
import {total} from '../../app/model.ts';

// Un journal de contrôle, sans serveur. Chaque règlement suit le précédent, comme dans la vraie base.
// « at » : l'heure de l'enregistrement. Par défaut, tout le montant de la fiche « v » est reçu ce jour-là par carte.
export async function journal(...items){
  const list=[];
  for(const {v,at,...more} of items)
    list.push(await seal({kind:'payment',action:'take',target:v?.id??'',doc:'',day:at.slice(0,10),method:'Carte',
      amount:v?total(v):0,total:v?total(v):0,lines:v?visitLines(v,0):[],original:0,reason:'',...more},list.at(-1),at));
  return list;
}
