import type {Company} from './company';
import {claimOf,timeline,type Dispute} from './dispute';
import type {DisputeShot} from './disputePdf';
import {billName,type Book} from './invoicing';
import type {Piece} from './joinPdf';
import {ownerOf,type Seller} from './seller';
import {quoteNumber,type Person,type Store,type Visit} from './model';
import {parties,placeText} from './quotes';
import type {Photo} from './photos';
import {readFile,readPhoto} from './session';

// Réunit le dossier d'un litige sur l'appareil : le récit, puis chaque pièce entière. Ce qui manque se nomme, et n'arrête pas le reste.
type Facts={rows:Store;book:Book;photos:Photo[];company:Company;dispute:Dispute;visit:Visit;person:Person;issuer:Seller|null;logos:Record<string,string>;day:string;tell:(step:string)=>void};
export const dossierName=(v:Pick<Visit,'label'>)=>('Dossier de litige, '+v.label).slice(0,120);
export async function gather({rows,book,photos,company,dispute,visit:v,person,issuer,logos,day,tell}:Facts){
 const lost:string[]=[],pieces:Omit<Piece,'mark'>[]=[],shots:DisputeShot[]=[],image=(hash='')=>logos[hash]||undefined;
 const [{makeDisputePDF},{makeQuotePDF},{makePDF}]=await Promise.all([import('./disputePdf'),import('./quotePdf'),import('./billPdf')]);
 const add=async(label:string,make:()=>Promise<Uint8Array>,type:'pdf'|'jpg'='pdf')=>{tell(label+'…');try{pieces.push({label,type,bytes:await make()})}catch{lost.push(label)}};
 for(const q of rows.quotes)if((q.id===v.quote||q.job===v.id)&&q.accepted){
  const {issuer:own,...sides}=parties(q,issuer,person),label=(q.job?'Travaux en plus, devis ':'Devis ')+quoteNumber(q)+' accepté';
  if(own)await add(label,()=>makeQuotePDF(q,{...sides,issuer:own,place:placeText(q,company.trade),logo:image(own.logo)}));else lost.push(label);
 }
 for(const b of [...book.docs].reverse())if(b.draft.visitId===v.id)await add(billName(b)+' '+b.number,()=>makePDF(b,image(b.issuer.logo)));
 // Un ancien dossier n'entre pas dans le nouveau. Une vidéo ne tient pas dans un PDF.
 for(const d of rows.more.doc)if(d.visitId===v.id&&d.hash&&d.cat!=='dossier'){const {type}=d;if(type==='pdf'||type==='jpg')await add(d.label,()=>readFile(d.id),type);else lost.push(d.label+', vidéo à envoyer à part')}
 const chosen=photos.filter(p=>p.visit===v.id&&!dispute.skip.includes(p.id));
 for(const [i,p] of chosen.entries()){tell('Photo '+(i+1)+' sur '+chosen.length+'…');try{shots.push({...p,bytes:await readPhoto(p.id)})}catch{lost.push('photo '+(i+1))}}
 tell('Mise en page…');
 const made=await makeDisputePDF({dispute,facts:timeline({rows,book,photos,company,dispute}),claim:claimOf(rows,book,dispute,day),owner:{...ownerOf(company,issuer),logo:image(company.logo)},client:{name:person.name,lines:[person.street,person.city,person.phone,person.email].filter(Boolean)},day,shots,pieces});
 return {bytes:made.bytes,lost:[...lost,...made.lost]};
}
