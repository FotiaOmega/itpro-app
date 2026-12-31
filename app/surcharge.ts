import {hourText,isHoliday,weekday} from './dates';
import {z} from './zod';

// Les majorations d'un dépannage urgent : celles que l'entreprise écrit dans ses réglages. Arwetowa n'en propose aucune, et zéro veut dire « aucune ».
const percent=z.number().int().min(0).max(300),hour=z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d)?$/);
export const rushSchema=z.object({from:hour,to:hour,night:percent,saturday:percent,sunday:percent,
 // Le pourcentage porte sur le travail. Coché, il porte aussi sur le déplacement.
 travel:z.boolean()}).strict().refine(r=>!r.night||!!r.from&&!!r.to&&r.from!==r.to,'Écris de quelle heure à quelle heure compte la majoration du soir.');
export type Rush=z.infer<typeof rushSchema>;
export const noRush=():Rush=>({from:'',to:'',night:0,saturday:0,sunday:0,travel:false});
export type Surcharge={percent:number;reason:string;travel:boolean};
// La plus forte des majorations du moment, jamais leur somme : un dimanche soir n'en compte qu'une.
export function surchargeAt(rush:Rush,{date,time}:{date:string;time:string},alsace:boolean):Surcharge|null{
 const {from,to,night,saturday,sunday,travel}=rush,on=weekday(date),dark=from<to?time>=from&&time<to:time>=from||time<to;
 const list=[isHoliday(date,alsace)&&{percent:sunday,reason:'jour férié'},on===0&&{percent:sunday,reason:'dimanche'},on===6&&{percent:saturday,reason:'samedi'},!!from&&!!to&&dark&&{percent:night,reason:'soir et nuit'}]
  .filter((s):s is {percent:number;reason:string}=>!!s&&s.percent>0);
 const top=list.reduce<{percent:number;reason:string}|null>((best,s)=>best&&best.percent>=s.percent?best:s,null);
 return top&&{...top,travel};
}
// Les mêmes, en clair, pour les réglages et pour le site.
export const rushPrices=({from,to,night,saturday,sunday}:Rush):[string,string][]=>{
 const more=(n:number)=>'+\u00a0'+n+'\u00a0%';
 return [night>0&&['Soir et nuit, de '+hourText(from)+' à '+hourText(to),more(night)],saturday>0&&['Samedi',more(saturday)],sunday>0&&['Dimanche et jours fériés',more(sunday)]].filter((l):l is [string,string]=>!!l);
};
export const surchargeLabel=({percent,reason,travel}:Surcharge)=>'Majoration '+reason+', '+percent+'\u00a0% du travail'+(travel?' et du déplacement':'');
export const surchargeAmount=({percent,travel}:Surcharge,price:number,trip:number)=>Math.round((price+(travel?trip:0))*percent/100);
