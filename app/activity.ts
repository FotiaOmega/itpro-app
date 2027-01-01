import {cap,categories,csvCell,euros,monthStats,newVisit,normalized,pretty,quoteNumber,readable,shift,slide,total,week,type Device,type Person,type Quote,type Store,type Visit} from './model';
import {outgoings} from './spending';
import {parisStart} from './paris';
import {live} from './payments';
import {signature,type Company} from './company';
import {specsText} from './followed';
import {device,trades,type Trade} from './trades';
import {jobFor,placeName} from './words';

export const daysApart=(a:string,b:string)=>Math.round((Date.parse(a+'T12:00Z')-Date.parse(b+'T12:00Z'))/86400000);
export function relative(date:string,day:string) {
 const n=daysApart(date,day);
 if(n===0)return 'Aujourd’hui';
 if(n===1)return 'Demain';
 if(n===-1)return 'Hier';
 return n<0?'Il y a '+Math.abs(n)+' j':pretty(date,{day:'numeric',month:'short',...(date.slice(0,4)!==day.slice(0,4)?{year:'numeric'}:{})});
}
export function monthGrid(date:string) {
 const m=date.slice(0,7);
 const start=week(m+'-01')[0],end=week(shift(slide(m,1)+'-01',-1))[6];
 return Array.from({length:daysApart(end,start)+1},(_,i)=>shift(start,i));
}
// Mois affiché par le graphique : aperçu au survol ou au focus, sinon mois choisi, sinon le dernier.
export function chartPick(months:string[],preview:string,chosen:string){
 return [preview,chosen].map(m=>months.indexOf(m)).find(i=>i>=0)??months.length-1;
}
export function shiftMonth(date:string,step:number){
 const m=slide(date.slice(0,7),step);
 const last=shift(slide(m,1)+'-01',-1);
 const candidate=m+'-'+date.slice(8);
 return candidate>last?last:candidate;
}
export function openVisit(v:Visit){return v.state==='plan'||v.state==='actif'}
// Le travail à montrer en tête de l'accueil : celui en cours, sinon le prochain de la journée, sinon celui d'un autre jour.
// Un rendez-vous dont l'heure est passée laisse la place au suivant, sauf s'il est le dernier du jour. « visits » est rangé par date.
export function nextVisit(visits:Visit[],day:string,now=Date.now()){
 const open=visits.filter(openVisit),today=open.filter(v=>v.date===day);
 const running=(v:Visit)=>v.state==='actif',ahead=(v:Visit)=>parisStart(v)+v.minutes*60000>now;
 return open.findLast(v=>running(v)&&(v.date===day||v.date<day&&ahead(v)))
  ??today.find(ahead)??today.at(-1)??open.findLast(v=>v.date<day&&running(v))??open.find(v=>v.date>day);
}
// Les rappels du jour et ceux en retard. L'accueil montre les trois premiers dans « À traiter ».
export const dueTasks=(rows:Pick<Store,'tasks'>,day:string)=>rows.tasks.filter(t=>!t.completed&&t.date<=day);
// Où se rendre, ligne par ligne : le chantier écrit sur le devis, sinon chez le client. Rien quand le client vient, ou à distance.
export const siteOf=(v:Visit,quotes:Quote[],p?:Person)=>v.place!=='onsite'?[]:
 (v.site||v.quote&&quotes.find(q=>q.id===v.quote)?.address||[p?.street,p?.city].join('\n')).split('\n').map(line=>line.trim()).filter(Boolean);
export function duplicate(v:Visit,date:string):Visit{
 return {...newVisit(date,v.clientId),service:v.service,label:v.label,place:v.place,
  minutes:v.minutes,time:v.time,state:v.state==='devis'?'devis':'plan',price:v.price,travel:v.travel,parts:v.parts,...(v.who&&{who:v.who}),...(v.branch&&{branch:v.branch}),...(v.site&&{site:v.site}),...(v.estate&&{estate:v.estate})};
}
export function needsService(d:Device,day:string){return !!d.maintenance&&d.maintenance<=shift(day,30)}
export function endingWarranty(d:Device,day:string){return !!d.warranty&&d.warranty>=day&&d.warranty<=shift(day,30)}
export function phoneKey(text:string){
 const digits=text.replace(/\D/g,'').replace(/^0033/,'33');
 return /^33\d{9}$/.test(digits)?'0'+digits.slice(2):digits;
}
export function similarClient(people:Person[],id:string,telephone:string,email:string){
 const phone=phoneKey(telephone),mail=email.trim().toLowerCase();
 return people.find(p=>p.id!==id&&(
   (phone.length>=8&&phone===phoneKey(p.phone))||
   (mail.includes('@')&&mail===p.email.toLowerCase().trim())
 ));
}
// Quelques lettres suffisent pour retrouver un client : chaque mot tapé commence un mot de son nom. Des chiffres cherchent aussi son téléphone.
// Ni la ville, ni le type de client : un nom qui n'est pas là se reconnaît tout de suite comme nouveau.
export const nameWords=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
export function findClients(people:Person[],typed:string){
 const wanted=nameWords(typed),phone=/^[\d\s+().-]+$/.test(typed)?phoneKey(typed):'';
 if(!wanted.length)return [];
 return people.filter(p=>{
  const names=nameWords(p.name);
  return wanted.every(w=>names.some(n=>n.startsWith(w)))||!!phone&&phoneKey(p.phone).startsWith(phone);
 });
}
export function matchesDevice(d:Device,p:Person|undefined,q:string){
 return normalized([p?.name,p?.city,d.family,d.label,d.serial,d.status].join(' ')).includes(normalized(q));
}
// Lignes du fichier exporté. Un animal n'a ni situation, ni garantie.
export function deviceTable(devices:Device[],people:Person[],words:typeof device){
 const names=new Map(people.map(p=>[p.id,p.name]));
 return [['Client',words.name,'Catégorie',words.serial,...(words.object?['Situation','Fin de garantie']:[]),words.care,'Rythme en mois','Caractéristiques','Relevé le'],
  ...devices.map(d=>[names.get(d.clientId)||'',d.label,d.family,d.serial,...(words.object?[d.status,d.warranty]:[]),d.maintenance,d.every?String(d.every):'',specsText(d.specs).join('\n'),d.seen??''])];
}
// « left » : ce que le client doit encore pour ce travail.
export function messageFor(v:Visit,company:Company,left:number){
 const job=jobFor(company.trade),place=placeName(v.place,company.trade);
 const appointment='le '+pretty(v.date)+' à '+v.time.replace(':',' h ');
 // À l'atelier, le client a besoin de l'adresse.
 const address=v.place==='workshop'&&company.address.split('\n').map(line=>line.trim()).filter(Boolean).join(', ');
 const where=' '+place[0].toLowerCase()+place.slice(1)+(address?' ('+address+')':'');
 const action=left
  ? 'Sauf erreur de ma part, le règlement de '+euros(left)+' pour '+job.the+' du '+pretty(v.date)+' («\u00a0'+v.label+'\u00a0») reste en attente. Pouvez-vous me confirmer si le paiement a été effectué\u00a0? Si nos messages se sont croisés, merci de ne pas tenir compte de cette relance.'
  : v.state==='devis'
  ? 'Je reviens vers vous au sujet de l’estimation de '+euros(total(v))+' pour la prestation «\u00a0'+v.label+'\u00a0». Souhaitez-vous que nous convenions d’un rendez-vous\u00a0?'
  : v.state==='fini'
  ? 'Merci pour votre confiance lors '+job.of+' du '+pretty(v.date)+' («\u00a0'+v.label+'\u00a0»). '+(trades[company.trade].follow?.works?'Tout fonctionne-t-il comme prévu\u00a0?':'Le résultat vous convient-il\u00a0?')
  : 'Je vous confirme notre rendez-vous '+appointment+where+' pour «\u00a0'+v.label+'\u00a0». Prévoyez environ '+readable(v.minutes)+'. Merci de me prévenir en cas d’empêchement.';
 const subject=left?'Suivi de règlement':v.state==='devis'?'Suivi de votre devis':v.state==='fini'?'Suite à '+job.mine:'Confirmation du rendez-vous';
 return {subject:company.name+' · '+subject,body:'Bonjour,\n\n'+action+'\n\nBonne journée,\n'+signature(company)};
}
export function reportYear(db:Store,year:string) {
 const months=Array.from({length:12},(_,i)=>{
  const key=year+'-'+String(i+1).padStart(2,'0');
  return {key,label:cap(pretty(key+'-01',{month:'long'})),...monthStats(db,key)};
 });
 const summary=monthStats(db,year+'-'),spent=outgoings(db);
 const costs=categories.map(label=>({label,amount:spent.filter(e=>e.category===label&&e.date.startsWith(year+'-')).reduce((n,e)=>n+e.amount,0)})).filter(c=>c.amount>0).sort((a,b)=>b.amount-a.amount);
 return {summary,months,costs};
}
export function csv(rows:string[][]){
 return '\uFEFF'+rows.map(line=>line.map(csvCell).join(';')).join('\r\n');
}
export function movements(db:Store,period:string) {
 const people=new Map(db.people.map(p=>[p.id,p.name])),visits=new Map(db.visits.map(v=>[v.id,v])),quotes=new Map(db.quotes.map(q=>[q.id,q]));
 const amount=(n:number)=>(n/100).toFixed(2).replace('.',',');
 const data=[
  // Une saisie annulée n'est pas un mouvement d'argent. Le journal des règlements, lui, garde tout.
  ...live(db.payments).filter(p=>p.day.startsWith(period+'-')).map(p=>{
   const v=visits.get(p.target),q=quotes.get(p.target);
   return [p.day,p.amount>0?'Recette':'Remboursement',people.get((v??q)?.clientId??'')??'',q?'Acompte '+quoteNumber(q)+' · '+q.label:v?.label??p.lines[0].label,p.method,amount(p.amount)];
  }),
  ...outgoings(db).filter(e=>e.date.startsWith(period+'-')).map(e=>[e.date,'Dépense','',e.label,e.category,amount(e.amount)])
 ];
 return csv([['Date','Mouvement','Client','Libellé','Mode ou catégorie','Montant EUR'],...data.sort((a,b)=>a[0].localeCompare(b[0]))]);
}
export function download(name:string,data:string|Blob,type:string) {
 const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');
 a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),20000);
}
export const timestamp=(time:number)=>new Date(time).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
export const quoted=(s:string)=>s.replace(/\\/g,'\\\\').replace(/\r\n|\n|\r/g,'\\n').replace(/[,;]/g,'\\$&');
function fold(s:string){
 const result:string[]=[];let bytes=0,part='';
 const encoder=new TextEncoder();
 for(const c of s){
  const n=encoder.encode(c).length;
  if(bytes+n>75){result.push(part);part=' ';bytes=1}
  part+=c;bytes+=n;
 }
 result.push(part);return result.join('\r\n');
}
export const calendarOf=(events:string[])=>['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Arwetowa//Planning//FR','CALSCALE:GREGORIAN',...events,'END:VCALENDAR'].map(fold).join('\r\n')+'\r\n';
// Marque nos propres rendez-vous et nos rappels : ils sont ignorés quand l'agenda est réimporté.
export const calendarMark='@burodepoche';
export function eventFile(items:Visit[],people:Person[],trade:Trade,now=Date.now(),details=true,lead=30,quotes:Quote[]=[]){
 const title=cap(jobFor(trade).name);
 const clients=new Map(people.map(p=>[p.id,p]));
 const lines:string[]=[];
 const planned=items.filter(openVisit);
 if(!planned.length)throw Error('Aucun rendez-vous à exporter.');
 for(const v of planned){
  const start=parisStart(v),p=clients.get(v.clientId);
  if(!Number.isFinite(start))throw Error('Heure inexistante à cause du changement d’heure. Modifie le rendez-vous concerné.');
  const location=v.place==='onsite'?siteOf(v,quotes,p).join(', '):placeName(v.place,trade);
  lines.push('BEGIN:VEVENT','UID:'+v.id+calendarMark,'SEQUENCE:'+v.rev,'DTSTAMP:'+timestamp(now),
   'DTSTART:'+timestamp(start),'DTEND:'+timestamp(start+v.minutes*60000),'CLASS:PRIVATE',
   'SUMMARY:'+quoted(details?(p?.name||'Client')+' · '+v.label:title));
  if(details&&location)lines.push('LOCATION:'+quoted(location));
  if(lead>0)lines.push('BEGIN:VALARM','TRIGGER:-PT'+lead+'M','ACTION:DISPLAY','DESCRIPTION:'+title,'END:VALARM');
  lines.push('END:VEVENT');
 }
 return calendarOf(lines);
}

