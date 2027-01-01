import {type Claim,type Dispute,type Fact} from './dispute';
import {joinPdf,type Piece} from './joinPdf';
import {billTotal} from './invoicing';
import {euros,pretty,today} from './model';
import {parisTime} from './paris';
import {openPaper,written,type Letters} from './pdfKit';
import {checkedOn,fixedFee,semesterName} from './penalties';
import {moments,type Photo} from './photos';

// Le dossier d'un litige, en un seul PDF : les faits dans l'ordre, ce qui est dû, les photos, puis chaque pièce entière et numérotée. Il se fabrique sur l'appareil.
type Side={name:string;lines:string[];logo?:string};
export type DisputeShot=Photo&{bytes:Uint8Array;place?:string;got?:string};
type Content={dispute:Dispute;facts:Fact[];claim:Claim|null;owner:Side;client:Side;day:string;shots:DisputeShot[];pieces:Omit<Piece,'mark'>[]};
const short=(day:string)=>day.split('-').reverse().join('/'),percent=(rate:number)=>(rate/100).toFixed(2).replace('.',',')+'\u00a0%';
export const shotText=({when,at,got,place}:Pick<DisputeShot,'when'|'at'|'got'|'place'>)=>[moments[when]+', '+pretty(today(new Date(at)))+' à '+parisTime(at),got&&'Reçue par Arwetowa le '+pretty(today(new Date(got)))+' à '+parisTime(got),place&&'Lieu\u00a0: '+place].filter(Boolean).join('\n');

export async function makeDisputePDF({pieces,...content}:Content){
 let lost:string[]=[];
 const main=await written(async letters=>{const made=await draw({...content,pieces},letters);lost=made.lost;return made.bytes});
 if(!pieces.length)return {bytes:main,lost};
 const whole=await joinPdf(main,pieces.map((p,i)=>({...p,mark:'Pièce '+(i+1)})));
 return {bytes:whole.bytes,lost:[...lost,...whole.lost]};
}
async function draw({dispute,facts,claim,owner,client,day,shots,pieces}:Content,letters:Letters){
 const page=await openPaper({letters,title:'DOSSIER DE LITIGE',author:owner.name,logo:owner.logo,dated:'Établi le '+pretty(day)});
 page.parties(['ENTREPRISE',[owner.name,...owner.lines]],['CLIENT',[client.name,...client.lines]]);
 page.paragraph('Ce dossier rassemble des faits enregistrés dans Arwetowa par l’entreprise, dans l’ordre où ils ont eu lieu. Il ne contient aucun avis juridique.');
 if(dispute.story){page.chapter('Ce que dit l’entreprise');page.paragraph(dispute.story)}
 page.chapter('Ce qui est dû');
 if(!claim)page.paragraph('Aucune facture en cours pour ce travail.');
 else{
  const {bill,owed,late,business,all}=claim;
  page.paragraph('Facture '+bill.number+' du '+pretty(bill.day)+', '+euros(billTotal(bill))+', échue le '+pretty(bill.draft.due)+'. Reste à payer\u00a0: '+euros(owed)+'.');
  if(late.parts.length)page.table(196,[{name:'JOURS',right:300},{name:'TAUX',right:366},{name:'SUR',right:456},{name:'MONTANT',right:547,strong:true}],late.parts.map(p=>({label:'Du '+short(p.from)+' au '+short(p.to),cells:[String(p.days),percent(p.rate),euros(p.base),euros(p.amount)]})));
  page.totals(120,[{label:'Reste à payer',value:euros(owed)},...(late.interest?[{label:business?'Pénalités de retard':'Intérêts au taux légal',value:euros(late.interest)}]:[]),...(late.fixed?[{label:'Indemnité de recouvrement',value:euros(fixedFee)}]:[]),{label:'Total au '+short(day),value:euros(all),strong:true}]);
  page.paragraph(business?'Pénalités\u00a0: taux de refinancement de la BCE en vigueur au premier jour du semestre, majoré de dix points, sur 365 jours (code de commerce, article L. 441-10). Indemnité forfaitaire de 40\u00a0€ par facture impayée (article D. 441-5).'
   :dispute.received?'Intérêt légal des créanciers professionnels, sur 365 jours, à partir du lendemain de la mise en demeure reçue (code civil, articles 1231-6 et 1344-1).'
   :'Client particulier\u00a0: l’intérêt légal ne court qu’à partir de la mise en demeure reçue. Aucune date de réception n’est notée.');
  if(late.missing.length)page.paragraph('Non compté, faute de taux officiel connu au '+pretty(checkedOn)+'\u00a0: '+late.missing.map(semesterName).join(', ')+'.');
 }
 page.chapter('Ce qui s’est passé');
 page.history(facts.map(f=>({when:pretty(f.day)+(f.time?', '+f.time:''),title:f.title,text:[f.text,f.proof].filter(Boolean).join('\n')})));
 let lost:string[]=[];
 if(shots.length){
  page.start();page.chapter('Photos');
  page.paragraph('Le jour et l’heure sont ceux de la prise de vue, notés par l’appareil.');
  lost=(await page.gallery(shots.map(s=>({bytes:s.bytes,caption:shotText(s)})))).map(caption=>'photo du '+caption.split('\n')[0].toLowerCase());
 }
 if(pieces.length){page.chapter('Pièces jointes');pieces.forEach((p,i)=>page.paragraph('Pièce '+(i+1)+'\u00a0: '+p.label))}
 return {bytes:await page.save(),lost};
}
// La mise en demeure, à imprimer et à signer. Le texte est celui que l'artisan a relu.
export type Notice={subject:string;body:string;owner:Side;client:Side;day:string;city:string};
export const makeNoticePDF=(notice:Notice)=>written(letters=>drawNotice(notice,letters));
async function drawNotice({subject,body,owner,client,day,city}:Notice,letters:Letters){
 const page=await openPaper({letters,title:'MISE EN DEMEURE',author:owner.name,logo:owner.logo,dated:'Lettre recommandée avec avis de réception'});
 page.parties(['EXPÉDITEUR',[owner.name,...owner.lines]],['DESTINATAIRE',[client.name,...client.lines]]);
 page.gap(8);page.paragraph((city?city+', le ':'Le ')+pretty(day));page.gap(4);
 page.paragraph('Objet\u00a0: '+subject,true);page.gap(4);
 for(const part of body.split(/\n{2,}/))if(part.trim()){page.paragraph(part.trim());page.gap(4)}
 page.gap(10);page.paragraph('Signature\u00a0:',true);
 return page.save();
}
