import data from './pricing.json';
import towns from './towns.json';
import {normalized,type Person} from './model';

export const catalog=data.services;
export const {travel,club}=data;
export const prices=[0,club.monthlyPrice,0,data.subscriptions.essentielMensuel,data.subscriptions.serenitMensuel];
export const short=(s:string)=>s.replace(/^Pack /,'').replace(/^Option : /,'');
export const communes=(towns as [string,string,string,number,number][]).map(([name,cp,dept,lon,lat])=>{
  const label=name+' ('+cp+')';
  return {name,label,dept,lon,lat,cp,key:normalized(name),full:normalized(label)};
});
export const cityName=(s:string)=>s.replace(/ \(\d{5}\)$/,'');
export function townFor(text:string){
 const key=normalized(text);
 return communes.find(c=>c.full===key||c.key===key||c.key+c.cp===key||c.cp+c.key===key)
}
export function localPrice(sid:string,p?:Person,urgent=false,remote?:boolean){
 const item=catalog.find(c=>c.id===sid);
 const member=p?.plan==='Club ITPRO'&&!item?.pro;
 const base=item?.price??0;
 const price=member?Math.round(base*(1-club.memberDiscount)):base;
 const town=townFor(p?.city||'');
 const distance=remote??item?.remote??false;
 if(distance||!town)return {price,fee:0,km:0,tour:false,known:distance};
 const o=travel.origin,rad=Math.PI/180;
 const a=Math.sin((town.lat-o.lat)*rad/2)**2+Math.cos(o.lat*rad)*Math.cos(town.lat*rad)*Math.sin((town.lon-o.lon)*rad/2)**2;
 const km=Math.round(6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a))*travel.factor);
 const tour=travel.tours[town.dept as '67'|'90'];
 const band=travel.bands.find(b=>b.maxKm===null||km<=b.maxKm)!;
 const fee=tour?(urgent?tour.urgent:tour.tour):member&&km<=club.freeTravelKm?0:band.fee;
 return {price,fee,km,tour:!!tour,known:true};
}
