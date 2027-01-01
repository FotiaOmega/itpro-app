import {run,ok,eq,hostile} from './outils.mjs';
import {amounts,sums,lineSchema,rates,parseQty,measures} from '../../app/lines.ts';
import {parseMoney,today,shift,week,csvCell,conflict,normalized,recordSchema,newVisit} from '../../app/model.ts';
import {monthGrid,shiftMonth,daysApart,csv,phoneKey,findClients,eventFile} from '../../app/activity.ts';
import {parisStart,parisTime} from '../../app/paris.ts';
import {depositLines} from '../../app/deposits.ts';
import {depositOf,chaseReason} from '../../app/quotes.ts';
import {makeInvoice,makeCredit,billTotal,prepaid} from '../../app/invoicing.ts';
import {rest,rebateProblem,makeRebate,lowered} from '../../app/rebate.ts';
import {validSiren} from '../../app/seller.ts';
import {slots,overlaps} from '../../app/agenda.ts';
import {readAvailability} from '../../app/readAgenda.ts';
import {readContacts,FileError} from '../../app/importing.ts';
import {typedLine,readLine} from '../../app/drafting.ts';
import {zip} from '../../app/zip.ts';
import {unzip,cells} from '../support/zip.mjs';
import {findTrades} from '../../app/findTrades.ts';
import {seal,brokenAt,archiveCsv,readArchive,closures} from '../../app/payments.ts';

import {newPerson} from '../../app/model.ts';
import {answersText,answerWide,asksOf,asksProblem,habits} from '../../app/templates.ts';
import {spanOf} from '../../app/fixings.ts';
import {Worker} from 'node:worker_threads';

const F='Argent';
const line=(r,rate)=>{for(;;){const l={label:'Pose',qty:r.pick([1,r.int(1,999999)/100,r.int(1,40)]),unit:r.pick([r.int(1,300),r.int(1,100000),r.int(1,9999999)]),rate:rate??r.pick(rates)};if(lineSchema.safeParse(l).success)return l}};
const lines=(r,taxed=true)=>Array.from({length:r.int(1,30)},()=>line(r,taxed?r.pick([550,1000,2000]):0));
// Référence indépendante, en entiers exacts.
const half=(a,b)=>(2n*a+b)/(2n*b);
await run(F,'montant d’une ligne, comparé à un calcul exact en grands entiers',4000,r=>{
  const l=line(r),a=amounts(l),gross=half(BigInt(Math.round(l.qty*100))*BigInt(l.unit),100n),net=half(gross*10000n,10000n+BigInt(l.rate));
  eq(BigInt(a.gross),gross,'TTC '+JSON.stringify(l));eq(BigInt(a.net),net,'HT '+JSON.stringify(l));eq(a.net+a.tax,a.gross,'HT+TVA');ok(a.tax>=0,'TVA négative');
});
await run(F,'totaux d’un document : HT + TVA = TTC, et la somme des taux tombe juste',2000,r=>{
  const ls=lines(r),t=sums(ls),by=[...t.byRate.values()];
  eq(t.net+t.tax,t.gross);for(const k of ['net','tax','gross'])eq(by.reduce((n,x)=>n+x[k],0),t[k],k);
  const rev=sums([...ls].reverse());eq(rev.net,t.net,'ordre');
});
await run(F,'acompte réparti par taux : la somme est exacte au centime, aucune part négative ou trop grande',3000,r=>{
  const ls=lines(r,r.chance(.8)),t=sums(ls),amount=r.int(1,t.gross),parts=depositLines(ls,amount,'Acompte');
  eq(sums(parts).gross,amount,'somme');ok(parts.every(p=>p.unit>0),'part négative');
  for(const p of parts)ok(p.unit<=t.byRate.get(p.rate).gross,'part de '+p.unit+' > '+t.byRate.get(p.rate).gross+' au taux '+p.rate);
});
const day=today(),issuer={kind:'issuer',rev:1,legal:'A',form:'EI',companyType:'',capital:'',siren:'123456782',address:'x',email:'',tax:'tva',vatId:'FR00123456782',debits:false,instructions:'V',mentions:'',prefix:'F-',initial:1,delay:30};
const bill=(r,ls,deposits=[])=>makeInvoice(issuer,{kind:'billDraft',rev:1,visitId:r.guid(),clientId:r.guid(),buyer:'B',address:'x',business:false,buyerSiren:'',buyerVat:'',delivery:'',purchase:'',operation:'Prestations de services',due:day,note:'',lines:ls},day,day,1,deposits);
await run(F,'facture finale moins acomptes : aucun taux ne dépasse son prix, et la TVA du reste tombe juste à l’arrondi des lignes près',2000,r=>{
  const ls=lines(r),t=sums(ls);let left=t.gross;const deposits=[],before=new Map();
  for(let i=r.int(1,5);i--&&left>0;){const a=r.int(1,left);left-=a;const part=depositLines(ls,a,'Acompte',before);for(const l of part)before.set(l.rate,(before.get(l.rate)??0)+l.unit);deposits.push({number:'F-'+i,day,lines:part})}
  const b=bill(r,ls,deposits),p=prepaid(b);eq(billTotal(b),left,'reste');
  for(const [rate,part] of t.byRate){const d=p.byRate.get(rate);if(d){ok(part.gross-d.gross>=0,'taux '+rate+' : acomptes TTC '+d.gross+' > '+part.gross);ok(part.tax-d.tax>=-Math.ceil((ls.length+deposits.length)/2),'taux '+rate+' : TVA du reste '+(part.tax-d.tax)+' centimes, lignes '+ls.length)}}
});
await run(F,'suite d’avoirs partiels : le reste suit au centime, HT et TVA restants jamais négatifs',2000,r=>{
  const ls=lines(r),b=bill(r,ls),docs=[b];let due=sums(ls).gross;
  for(let i=0;i<r.int(1,6);i++){
    const free=rest(b,docs);if(!free.length)break;
    const shares=free.filter(()=>r.chance(.7)).map(s=>({rate:s.rate,amount:r.chance(.3)?s.amount:r.int(1,s.amount)}));
    if(!shares.length||rebateProblem(b,docs,shares))continue;
    const c=makeRebate(b,docs,shares,{day,seq:docs.length+1,after:0,reason:'x'}),cut=shares.reduce((n,s)=>n+s.amount,0);
    due-=cut;docs.unshift(c);eq(billTotal(c),cut,'avoir');eq(c.left.net+c.left.tax,due,'reste');
    ok(c.left.net>=0,'HT restant '+c.left.net);ok(c.left.tax>=0,'TVA restante '+c.left.tax+' centimes ('+ls.length+' lignes)');
  }
  const full=makeCredit(lowered(b,docs),day,99,'x');eq(billTotal(full),due,'avoir intégral du reste');
});
await run(F,'avoir partiel trop grand, nul ou en double : toujours refusé',1000,r=>{
  const b=bill(r,lines(r)),free=rest(b,[b]),s=r.pick(free);
  ok(rebateProblem(b,[b],[{rate:s.rate,amount:s.amount+r.int(1,1000)}]),'trop grand');ok(rebateProblem(b,[b],[]),'vide');
  ok(rebateProblem(b,[b],[{rate:s.rate,amount:1},{rate:s.rate,amount:1}]),'double');ok(rebateProblem(b,[b],free),'tout');
});
await run(F,'prix tapé, relu puis réécrit : même montant',2000,r=>{
  const n=r.int(0,99999999),s=(n/100).toFixed(2);eq(parseMoney(r.chance(.5)?s.replace('.',','):s),n);
});
await run(F,'prix ou quantité illisible : jamais pris pour un nombre',[...hostile,'','-5','1 00','1,234','1e3','٣','1.2.3',' ','+5','12345678','Infinity'],s=>{ok(Number.isNaN(parseMoney(s)),s);ok(Number.isNaN(parseQty(s)),s)});
await run(F,'ligne enregistrée, rouverte dans le formulaire puis relue : rien ne change',2000,r=>{
  const l={...line(r,2000),unit:r.int(1,99999999),...(r.chance(.5)?{measure:r.pick(measures)}:{})},back=readLine(typedLine(l,true));
  eq(back.unit,l.unit,'prix');eq(back.qty,l.qty,'quantité');eq(back.rate,l.rate);eq(back.measure,l.measure);
});
await run(F,'acompte demandé en pourcentage : entre zéro et le total',1000,r=>{const q={lines:lines(r),deposit:r.int(0,100)},d=depositOf(q);ok(d>=0&&d<=sums(q.lines).gross,String(d));if(q.deposit===100)eq(d,sums(q.lines).gross)});
await run(F,'numéro SIREN : un chiffre changé est refusé',1000,r=>{
  let s;do s=Array.from({length:9},()=>r.int(0,9)).join('');while(!validSiren(s));
  const i=r.int(0,8),bad=s.slice(0,i)+(Number(s[i])+r.int(1,9))%10+s.slice(i+1);ok(!validSiren(bad),s+' et '+bad);
});

const D='Dates et agenda';
await run(D,'tous les jours de 2020 à 2040 : décalage, semaine et mois',Array.from({length:7670},(_,i)=>i),(i,_,r)=>{
  const d=shift('2020-01-01',i),n=r.int(-800,800);eq(shift(shift(d,n),-n),d,'aller-retour');eq(daysApart(shift(d,n),d),n);
  const w=week(d);ok(w.length===7&&w.includes(d)&&new Date(w[0]+'T12:00Z').getUTCDay()===1,'semaine '+d);
  const g=monthGrid(d);ok(g.length%7===0&&g.includes(d),'mois '+d);const m=shiftMonth(d,r.int(-30,30));ok(/^\d{4}-\d\d-\d\d$/.test(m)&&!Number.isNaN(Date.parse(m)),'mois décalé '+m);
});
await run(D,'heure de Paris : chaque quart d’heure des jours de changement d’heure, 2024 à 2034',2112,(r,i)=>{
  const year=2024+Math.floor(i/192)%11,march=i%192<96,q=i%96;
  let d=year+(march?'-03-31':'-10-31');while(new Date(d+'T12:00Z').getUTCDay())d=shift(d,-1);
  const time=String(q>>2).padStart(2,'0')+':'+String(q%4*15).padStart(2,'0'),t=parisStart({date:d,time});
  if(march&&q>=8&&q<12)ok(Number.isNaN(t),d+' '+time+' n’existe pas');else{ok(Number.isFinite(t),d+' '+time);eq(parisTime(new Date(t).toISOString()),time);eq(today(new Date(t)),d)}
});
await run(D,'chevauchement de rendez-vous : même réponse dans les deux sens, comparée à une référence',2000,r=>{
  const v=()=>({...newVisit(shift('2026-10-24',r.int(0,2)),r.guid()),id:r.guid(),time:String(r.int(0,23)).padStart(2,'0')+':'+r.pick(['00','30']),minutes:r.int(5,1440)}),a=v(),b=v(),s=x=>parisStart(x),e=x=>s(x)+x.minutes*60000;
  if(!Number.isFinite(s(a)+s(b)))return;const real=s(a)<e(b)&&s(b)<e(a);eq(conflict(a,b),real);eq(conflict(b,a),real);
});
await run(D,'créneaux proposés : aucun ne touche un rendez-vous ou sa marge',1000,r=>{
  const date=shift('2027-01-01',r.int(0,364)),visits=Array.from({length:r.int(0,6)},()=>({...newVisit(date,r.guid()),id:r.guid(),time:String(r.int(7,18)).padStart(2,'0')+':'+r.pick(['00','15','30']),minutes:r.int(15,240)})),duration=r.int(15,240),buffer=r.pick([0,15,30,60]);
  for(const time of slots(date,duration,buffer,visits,{apple:[],google:[]},0)){const s=parisStart({date,time});for(const v of visits){const a=parisStart(v);ok(!overlaps({start:s-buffer*60000,end:s+(duration+buffer)*60000},{start:a,end:a+v.minutes*60000}),date+' '+time)}}
});
await run(D,'relance de devis : jamais sur un devis signé, refusé ou du jour',3000,r=>{
  const date=shift('2026-06-01',r.int(0,300)),q={date,until:shift(date,r.int(0,90)),accepted:'',refused:'',chased:r.chance(.4)?shift(date,r.int(-5,90)):undefined},d=shift(date,r.int(0,130)),why=chaseReason(q,d);
  ok(!/undefined|NaN/.test(why),why);ok(!chaseReason({...q,accepted:date},d)&&!chaseReason({...q,refused:date},d));if(d===date)eq(why,'');if(d>shift(q.until,30))eq(why,'');
});
await run(D,'année mal tapée (0026, 9999…) : un message clair, jamais un fichier d’agenda faux',['0001-01-01','0026-12-27','0206-01-01','1900-01-01','1910-06-01','1940-06-14','2206-12-27','9999-12-31'],date=>{
  const v={...newVisit(date,crypto.randomUUID()),label:'x'};let file='';try{file=eventFile([v],[],'plombier',Date.now())}catch(e){ok(/Heure inexistante/.test(e.message),e.message);return}
  ok(!/NaN|Invalid|[+]\d{6}/.test(file),file);
});
await run(D,'fichier d’agenda exporté puis relu : mêmes horaires',500,r=>{
  const list=Array.from({length:r.int(1,8)},()=>({...newVisit(shift('2027-01-05',r.int(0,300)),r.guid()),id:r.guid(),label:r.text(100)+r.pick(hostile),time:String(r.int(4,23)).padStart(2,'0')+':00',minutes:r.int(5,600)}));
  const file=eventFile(list,[],'plombier',Date.now());ok(file.split('\r\n').every(l=>new TextEncoder().encode(l).length<=75),'ligne trop longue');
  const {blocks,skipped}=readAvailability(file.replaceAll('@burodepoche','@ailleurs'),'2027-02-01');eq(skipped,0,'ignorés');
  const want=list.map(v=>parisStart(v)+'/'+v.minutes).sort().join();eq(blocks.map(b=>b.start+'/'+(b.end-b.start)/60000).sort().join(),want);
});
// Un fichier qui tourne sans fin bloque tout : il est lu dans un autre fil, arrêté au bout de 3 secondes.
let worker;const readApart=text=>new Promise((done,failed)=>{
  worker??=new Worker(new URL('fil-agenda.mjs',import.meta.url));
  const end=setTimeout(()=>{void worker.terminate();worker=undefined;failed(Error('page bloquée plus de 3 secondes : '+/RRULE:.*/.exec(text)?.[0]))},3000);
  worker.once('message',m=>{clearTimeout(end);if(m.bad)failed(Error(m.bad));else done()});worker.postMessage(text);
});
await run(D,'le fil de lecture démarre',1,()=>readApart('x').catch(()=>{}));
const ics=(rule,start='20270110')=>'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:1\r\nDTSTART:'+start+'T090000Z\r\nDTEND:'+start+'T100000Z\r\nRRULE:'+rule+'\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n';
await run(D,'agenda reçu abîmé au hasard : jamais de blocage',600,async r=>{
  const chars=[...ics('FREQ='+r.pick(['DAILY','WEEKLY','SECONDLY','YEARLY'])+';COUNT='+r.int(0,99999)+';INTERVAL='+r.int(0,9999)+r.pick(['',';BYDAY=MO,TU',';UNTIL=99991231T000000Z']))];
  for(let i=r.int(0,12);i--;)chars[r.int(0,chars.length-1)]=r.pick([...':;=\r\n\0é9ZT']);await readApart(chars.join(''));
});
await run(D,'séries « tous les N jours, tel jour de la semaine » : jamais de blocage',[2,3,7,14,21,28].flatMap(n=>['MO','TU','SU','SA,SU'].map(d=>[n,d])),([n,d])=>readApart(ics('FREQ=DAILY;INTERVAL='+n+';BYDAY='+d)));
await worker?.terminate();

const T='Fichiers et textes';
await run(T,'cellule de tableau : aucune formule ne passe (injection Excel)',3000,r=>{
  const s=r.pick(['','=','+','-','@','\t=',' +','\r=','\n@'])+r.text(12)+r.pick(hostile),c=csvCell(s),inner=c.slice(1,-1);
  ok(!/^\s*[=+@-]/.test(inner)||/^-\d+(,\d+)?$/.test(s),inner);eq(inner.replaceAll('""','"').replace(/^'(?=\s*[=+@-])/,''),s.replace(/^'(?=\s*[=+@-])/,''));
});
await run(T,'tableau exporté puis relu : même contenu',800,r=>{
  const rows=Array.from({length:r.int(1,8)},()=>Array.from({length:3},()=>'x'+r.text(30))),back=cells(Buffer.from(csv(rows)));eq(JSON.stringify(back),JSON.stringify(rows));
});
await run(T,'import de clients : un tableau fabriqué rend tous les clients, sans rien inventer',800,r=>{
  const sep=r.pick([';',',','\t']),q=s=>'"'+s.replaceAll('"','""')+'"',list=Array.from({length:r.int(1,25)},(_,i)=>({name:'Client '+String.fromCharCode(65+i%26)+'x'+i,phone:'06'+String(r.int(0,99999999)).padStart(8,'0'),mail:'c'+i+'@exemple.fr'}));
  const file=['Nom','Téléphone','E-mail'].join(sep)+'\r\n'+list.map(c=>[c.name,c.phone,c.mail].map(q).join(sep)).join('\r\n'),{found}=readContacts(new TextEncoder().encode(file),[]);
  eq(found.length,list.length);found.forEach(({person},i)=>{eq(person.name,list[i].name);eq(person.phone,list[i].phone);eq(person.email,list[i].mail)});
});
await run(T,'import d’un fichier au hasard ou abîmé : un refus clair ou des fiches valides, jamais une panne',4000,r=>{
  const kind=r.int(0,3),noise=()=>r.text(60)+r.pick(hostile);let data;
  if(kind===0)data=Uint8Array.from({length:r.int(0,400)},()=>r.int(0,255));
  else if(kind===1)data=new TextEncoder().encode('Nom;Prénom;Tel;Email;Adresse;CP;Ville;Notes\n'+Array.from({length:r.int(0,6)},()=>Array.from({length:r.int(1,9)},noise).join(';')).join('\n'));
  else if(kind===2)data=new TextEncoder().encode(Array.from({length:r.int(1,4)},()=>'BEGIN:VCARD\nVERSION:'+r.pick(['2.1','3.0','4.0'])+'\nFN:'+noise()+'\nTEL;TYPE='+noise()+':'+noise()+'\nEMAIL:'+noise()+'\nADR:;;'+noise()+'\nNOTE;ENCODING=QUOTED-PRINTABLE;CHARSET='+r.pick(['utf-8','x','latin1'])+':=C3=A9='+noise()+'\nEND:VCARD').join('\n'));
  else data=new TextEncoder().encode(noise()+'\n'+noise()+'\n'+noise());
  const t=performance.now();let out;try{out=readContacts(data,[])}catch(e){if(!(e instanceof FileError))throw Error('panne : '+e.stack.slice(0,200))}
  ok(performance.now()-t<2000,'lent');for(const {person} of out?.found??[]){const p=recordSchema.safeParse(person);ok(p.success,'fiche invalide : '+JSON.stringify(p.error?.issues[0])+JSON.stringify(person))}
});
await run(T,'gros fichiers piégés pour bloquer la page (ReDoS) : moins de 4 secondes',[
  ['guillemets','Nom;Tel\n'+'"'.repeat(200000)],['espaces','Nom;Tel\n'+' '.repeat(300000)+'x;1'],['virgules','Nom;Tel\nA;'+'06,'.repeat(100000)],['retours','Nom;Notes\nA;"'+',\n'.repeat(150000)+'"'],['espaces et retours','Nom;Notes\nA;"'+' \n'.repeat(150000)+'x"'],
  ['adresse','Nom;Adresse\nA;'+'68100 a '.repeat(40000)],['vcard ;','BEGIN:VCARD\nFN:A\nTEL'+';"'.repeat(100000)+':06\nEND:VCARD'],['vcard params','BEGIN:VCARD\nFN:A\nTEL'+';a=b'.repeat(80000)+'\nEND:VCARD'],['vcard = suite','BEGIN:VCARD\nFN:A\nNOTE;ENCODING=QUOTED-PRINTABLE:'+'=\nabc'.repeat(60000)+'\nEND:VCARD'],
  ['plis','BEGIN:VCARD\nFN:A\nNOTE:x\n'+' abc\n'.repeat(100000)+'END:VCARD'],['5000 téléphones','BEGIN:VCARD\nFN:A\n'+Array.from({length:5000},(_,i)=>'TEL:06'+String(i).padStart(8,'0')).join('\n')+'\nEND:VCARD'],['5000 clients','Nom;Tel\n'+Array.from({length:5000},(_,i)=>'C'+i+';06'+String(i).padStart(8,'0')).join('\n')],
  ['colonnes',Array.from({length:3000},(_,i)=>'Nom'+i).join(';')+'\n'+'a;'.repeat(3000)]
],([name,text])=>{const t=performance.now();try{readContacts(new TextEncoder().encode(text),[])}catch(e){if(!(e instanceof FileError))throw e}const ms=performance.now()-t;ok(ms<4000,name+' : '+Math.round(ms)+' ms')});
await run(T,'dossier ZIP fabriqué puis rouvert octet par octet',400,r=>{
  const files=Array.from({length:r.int(1,12)},(_,i)=>({name:i+'-é'+r.int(0,999)+'.txt',data:Uint8Array.from({length:r.int(0,3000)},()=>r.int(0,255))})),out=unzip(Buffer.concat(zip(files,new Date(1.8e12+r.int(0,1e10)).toISOString())));
  eq(out.size,files.length);for(const f of files)ok(Buffer.from(f.data).equals(Buffer.from(out.get(f.name))),f.name);
});
await run(T,'recherche de métier et de client : jamais de panne, quel que soit le texte',2000,r=>{const s=r.chance(.5)?r.text(30):r.pick(hostile)+r.text(5);ok(Array.isArray(findTrades(s)));ok(Array.isArray(findClients([{...newPerson(),name:'Éric Łukasz',phone:'0612345678'}],s)));normalized(s);phoneKey(s)});

const J='Journal des règlements';
const chain=async r=>{const list=[];let at=1.7e12;for(let i=r.int(2,14);i--;){at+=r.int(0,4e9);const amount=r.int(1,50000);list.push(await seal({kind:'payment',action:'take',target:r.guid(),doc:'',day:today(new Date(at)),method:'Carte',amount,total:amount,lines:[{label:'x'+r.pick(hostile).replace(/[\u0000-\u001f]/g,' '),qty:1,unit:amount,rate:0}],original:0,reason:''},list.at(-1),new Date(at).toISOString()))}return list};
await run(J,'journal intact reconnu, archive exportée puis relue à l’identique',500,async r=>{
  const list=await chain(r);eq(await brokenAt(list),0,'intact');const back=readArchive(archiveCsv(list,{name:'x',siren:'',period:'',at:new Date().toISOString()}));eq(back.length,list.length,'lignes relues');eq(await brokenAt(back),0,'archive');
  eq(closures(list,'day').reduce((n,c)=>n+c.total,0),list.reduce((n,p)=>n+p.amount,0),'clôtures');
});
await run(J,'journal falsifié (montant, date, ligne enlevée, déplacée ou ajoutée) : toujours détecté',2000,async r=>{
  const list=structuredClone(await chain(r)),i=r.int(0,list.length-2),how=r.int(0,5);
  if(how===0){list[i].amount+=1}else if(how===1)list[i].day=shift(list[i].day,1);else if(how===2)list.splice(i,1);else if(how===3)[list[i],list[i+1]]=[list[i+1],list[i]];
  else if(how===4)list[i].totals.ever+=1;else list.splice(i,0,list[i]);
  ok(await brokenAt(list),'non détecté : '+how);
});

const M='Modèles et pièces';
await run(M,'texte au hasard : chaque case a un nom, et la fiche remplie tient dans un compte rendu',3000,r=>{
  const text=Array.from({length:r.int(1,14)},()=>r.pick(['Photo : ','Cocher : ','Noter ','',''])+r.text(40)).join('\n').slice(0,900),asks=asksOf(text);
  ok(asks.every(a=>a.label.trim()),'case sans nom : '+JSON.stringify(text));if(asksProblem(text))return;
  const said=answersText({label:'',asks:text},asks.map(a=>a.is==='check'?r.chance(.5):'y'.repeat(answerWide)));ok(said.length<=3000,'trop long : '+said.length);
});
await run(M,'habitudes tirées de travaux au hasard : ni adresse, ni téléphone, ni e-mail, ni réponse',1500,r=>{
  const visits=Array.from({length:r.int(3,14)},()=>({...newVisit('2027-01-01'),id:r.guid(),state:'fini',label:r.pick(['Entretien','Entretien','Entretien','12 rue des Lilas 68100 Mulhouse','Rappeler 06 12 34 56 78','camille@exemple.fr']),work:'État : SECRET\nPression : SECRET '+r.int(1,99)})),found=JSON.stringify(habits(visits,[]));
  ok(!/SECRET|68100|06 12|@/.test(found),found);
});
await run(M,'quatre points au hasard sur une photo : l’écart est juste à l’arrondi près, ou rien ne s’affiche',3000,r=>{
  const at=()=>({x:r.int(0,4000),y:r.int(0,3000)}),points=[at(),at(),at(),at()],known=r.int(1,3000),got=spanOf(points,known),far=(a,b)=>Math.sqrt((a.x-b.x)**2+(a.y-b.y)**2),exact=known*far(points[2],points[3])/far(points[0],points[1]);
  if(got===null)ok(far(points[0],points[1])<10||far(points[2],points[3])<3||exact>=9999.9||exact<.05,'rien pour '+exact);else ok(Math.abs(got-exact)<=.0501,got+' au lieu de '+exact);
});
