// Des calculs de dates, sur des journées « AAAA-MM-JJ ».
const pad=(n:number)=>String(n).padStart(2,'0');
// Le même jour, des mois plus tard ou plus tôt. Le 31 donne le dernier jour d'un mois plus court.
export function addMonths(day:string,months:number){
 const [y,m,d]=day.split('-').map(Number),first=new Date(Date.UTC(y,m-1+months,1)),last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
 return first.toISOString().slice(0,8)+pad(Math.min(d,last));
}
// Le même calcul, calé sur un jour du mois d'origine : après février, le 31 redevient le 31.
export function stepMonths(day:string,months:number,on:number){
 const near=addMonths(day.slice(0,8)+'01',months),last=Number(addMonths(near.slice(0,8)+'31',0).slice(8));
 return near.slice(0,8)+pad(Math.min(on,last));
}
// Le dimanche de Pâques (calcul de Meeus, calendrier grégorien) : quatre jours fériés en dépendent.
function easter(year:number){
 const a=year%19,b=Math.floor(year/100),c=year%100,h=(19*a+b-Math.floor(b/4)-Math.floor((b-Math.floor((b+8)/25)+1)/3)+15)%30,l=(32+2*(b%4)+2*Math.floor(c/4)-h-c%4)%7,m=Math.floor((a+11*h+22*l)/451),n=h+l-7*m+114;
 return Date.UTC(year,Math.floor(n/31)-1,n%31+1);
}
// Les jours fériés légaux (code du travail, article L3133-1). « alsace » ajoute le Vendredi saint et le 26 décembre, fériés dans le Bas-Rhin, le Haut-Rhin et la Moselle.
export function holidays(year:number,alsace=false){
 const from=easter(year),after=(n:number)=>new Date(from+n*86_400_000).toISOString().slice(0,10);
 return new Set([...['01-01','05-01','05-08','07-14','08-15','11-01','11-11','12-25',...(alsace?['12-26']:[])].map(d=>year+'-'+d),after(1),after(39),after(50),...(alsace?[after(-2)]:[])]);
}
export const isHoliday=(day:string,alsace=false)=>holidays(Number(day.slice(0,4)),alsace).has(day);
// Une adresse du Bas-Rhin, du Haut-Rhin ou de la Moselle, d'après son code postal.
export const alsatian=(address:string)=>/\b(57|67|68)\d{3}\b/.test(address);
export const weekday=(day:string)=>new Date(day+'T12:00:00Z').getUTCDay();
export const isWeekend=(day:string)=>[0,6].includes(weekday(day));
const next=(day:string)=>new Date(Date.parse(day+'T12:00:00Z')+86_400_000).toISOString().slice(0,10);
// Des jours ouvrés, du lundi au vendredi, sans les jours fériés.
export function workingDays(day:string,count:number){
 let at=day;
 for(let left=count;left;){at=next(at);if(!isWeekend(at)&&!isHoliday(at))left--}
 return at;
}
// Une heure « 19:30 » comme elle se dit : 19 h 30.
export const hourText=(t:string)=>Number(t.slice(0,2))+'\u00a0h'+(t.slice(3)==='00'?'':'\u00a0'+t.slice(3));
