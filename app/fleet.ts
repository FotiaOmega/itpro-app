import {addMonths} from './dates';
import type {Row} from './kinds';
import {shift,type Store} from './model';

// Les véhicules de l'entreprise : ce qui arrive à échéance, et ce qu'un kilomètre coûte vraiment.
export type Vehicle=Row<'vehicle'>;
export type Drive=Row<'drive'>;
// « soon » : dans les trente jours. « late » : la date est passée.
export type Due={what:string;date:string;soon:boolean;late:boolean};
const road=(v:Vehicle)=>v.type==='voiture'||v.type==='utilitaire';
// Un véhicule de plus de quatre ans a déjà passé un contrôle : sans sa date, l'application la demande, au lieu d'annoncer un retard qu'elle ne connaît pas.
export const unknownCheck=(v:Vehicle,day:string)=>road(v)&&!v.checked&&!!v.first&&addMonths(v.first,48)<day;
// Voitures et camionnettes : un premier contrôle dans les six mois qui précèdent les quatre ans, puis tous les deux ans. Une camionnette a en plus
// un contrôle pollution, dans les deux mois qui précèdent un an après chaque contrôle technique (code de la route, articles R323-6 et R323-22 ;
// service-public.gouv.fr, fiche F33353, relus le 31 décembre 2026). Une remorque et les autres véhicules ont leurs propres règles : rien ne s'annonce pour eux.
export function nextDates(v:Vehicle,day:string):Due[]{
 const list:[string,string][]=[];
 if(road(v)&&(v.checked||v.first)&&!unknownCheck(v,day))list.push(['Contrôle technique',v.checked?addMonths(v.checked,24):addMonths(v.first,48)]);
 if(v.type==='utilitaire'&&v.checked&&v.air<v.checked)list.push(['Contrôle pollution',addMonths(v.checked,12)]);
 if(v.insured)list.push(['Assurance',v.insured]);
 if(v.service)list.push(['Entretien',v.service]);
 return list.map(([what,date])=>({what,date,soon:date<=shift(day,30),late:date<day})).sort((a,b)=>a.date.localeCompare(b.date));
}
export const active=(rows:Store,day:string)=>rows.more.vehicle.filter(v=>!v.sold||v.sold>day);
export const dueIn=(rows:Store,day:string)=>active(rows,day).flatMap(vehicle=>nextDates(vehicle,day).filter(d=>d.soon).map(d=>({vehicle,...d}))).sort((a,b)=>a.date.localeCompare(b.date));

// Les douze derniers mois. Le coût au kilomètre demande deux relevés du compteur : sans eux, il reste vide.
export function costs(rows:Store,v:Pick<Vehicle,'id'>,day:string){
 const list=rows.more.drive.filter(d=>d.vehicleId===v.id&&d.date>addMonths(day,-12)&&d.date<=day),total=list.reduce((n,d)=>n+d.amount,0);
 const read=list.filter(d=>d.km).map(d=>d.km),km=read.length>1?Math.max(...read)-Math.min(...read):0,low=Math.min(...read);
 // Le premier plein remplit le réservoir : il ne dit pas ce qui a été brûlé depuis.
 const liters=list.filter(d=>d.liters&&d.km>low).reduce((n,d)=>n+d.liters,0),types=new Map<Drive['type'],number>();
 for(const d of list)if(d.amount)types.set(d.type,(types.get(d.type)??0)+d.amount);
 // « road » : le même coût sans les tickets déjà rattachés à un travail, qui comptent pour lui seul.
 const shared=list.filter(d=>!d.visitId).reduce((n,d)=>n+d.amount,0);
 return {total,km,perKm:km?Math.round(total/km):null,road:km?shared/km:null,per100:km&&liters?Math.round(liters*1000/km)/10:null,byType:[...types].map(([type,sum])=>({type,sum})).sort((a,b)=>b.sum-a.sum)};
}
// Ce qu'il reste à rouler avant l'entretien, d'après le plus grand relevé du compteur. Négatif : il est dépassé.
export function kmLeft(rows:Store,v:Vehicle){
 const read=Math.max(0,...rows.more.drive.filter(d=>d.vehicleId===v.id).map(d=>d.km));
 return v.serviceKm&&read?v.serviceKm-read:null;
}
