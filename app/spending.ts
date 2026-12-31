import {driveTypes,type Row} from './kinds';
import type {Expense,Store} from './model';

// Tout ce que l'entreprise a dépensé, à un seul endroit : les dépenses notées, et les tickets des véhicules, qui ne se ressaisissent pas.
// Une commande reçue n'y est pas : la facture du fournisseur se note comme une dépense, sinon elle compterait deux fois.
export type Outgoing={id:string;date:string;label:string;category:Expense['category'];amount:number;row:Expense|Row<'drive'>};
const files:Record<Row<'drive'>['type'],Expense['category']>={carburant:'Déplacement',peage:'Déplacement',entretien:'Déplacement',pneus:'Déplacement',assurance:'Assurance',autre:'Déplacement',releve:'Déplacement',trajet:'Déplacement'};
export function outgoings(rows:Pick<Store,'expenses'|'more'>):Outgoing[]{
 const names=new Map(rows.more.vehicle.map(v=>[v.id,v.label]));
 return [...rows.expenses.map(row=>({id:row.id,date:row.date,label:row.label,category:row.category,amount:row.amount,row})),
  ...rows.more.drive.filter(d=>d.amount).map(row=>({id:row.id,date:row.date,label:[driveTypes[row.type],names.get(row.vehicleId)].filter(Boolean).join(' · '),category:files[row.type],amount:row.amount,row}))]
  .sort((a,b)=>b.date.localeCompare(a.date));
}
