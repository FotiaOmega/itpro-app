const zone=new Intl.DateTimeFormat('fr-FR',{
 timeZone:'Europe/Paris', year:'numeric', month:'2-digit', day:'2-digit',
 hour:'2-digit', minute:'2-digit', hourCycle:'h23'
});
const parts=(t:number)=>Object.fromEntries(zone.formatToParts(t).map(part=>[part.type,part.value]));
// L'heure de Paris d'un instant gardé par le serveur.
export const parisTime=(at:string)=>{const p=parts(Date.parse(at));return p.hour+':'+p.minute};
// La première occurrence est retenue pour une heure répétée le dernier dimanche d’octobre.
export function parisStart(v:{date:string,time:string}) {
 const ms=Date.parse(v.date+'T'+v.time+':00Z');
 if(!Number.isFinite(ms))return NaN;
 for(const offset of [2,1,0]){
  const t=ms-offset*3600000;
  const p=parts(t);
  if(p.year+'-'+p.month+'-'+p.day===v.date&&p.hour+':'+p.minute===v.time)return t;
 }
 return NaN;
}
