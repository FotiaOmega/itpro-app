import {shotText,type DisputeShot} from './disputePdf';
import {pretty,readable,type Visit} from './model';
import {openPaper,written,type Letters} from './pdfKit';
import type {jobFor} from './words';

// Le compte rendu d'un travail terminé : ce qui a été fait, les photos et la signature du client. Aucun prix n'y est : ce n'est ni un devis, ni une facture.
type Side={name:string;lines:string[];logo?:string};
type Content={v:Visit;owner:Side;client:Side;job:ReturnType<typeof jobFor>;place:string;cover:string;shots:DisputeShot[]};
export async function makeReportPDF(content:Content){
 let lost:string[]=[];
 const bytes=await written(async letters=>{const made=await draw(content,letters);lost=made.lost;return made.bytes});
 return {bytes,lost};
}
async function draw({v,owner,client,job,place,cover,shots}:Content,letters:Letters){
 const page=await openPaper({letters,title:job.report.toUpperCase(),author:owner.name,logo:owner.logo,dated:'Le '+pretty(v.date)});
 page.parties(['ENTREPRISE',[owner.name,...owner.lines]],['CLIENT',[client.name,...client.lines]]);
 page.chapter(v.label);
 page.paragraph([pretty(v.date)+' à '+v.time,readable(v.minutes),place].filter(Boolean).join(' · '));
 if(v.po)page.paragraph('Bon de commande du client\u00a0: '+v.po,true);
 if(v.work)page.paragraph(v.work);
 if(cover)page.paragraph('Garantie sur ce travail jusqu’au '+pretty(cover)+'.',true);
 page.gap(6);
 page.agreement(v.signature?['Signé par '+v.signer]:['Sans signature du client.'],v.signature);
 let lost:string[]=[];
 if(shots.length){
  page.chapter('Photos');
  lost=(await page.gallery(shots.map(s=>({bytes:s.bytes,caption:shotText({when:s.when,at:s.at})})))).map(caption=>'photo du '+caption.replace(/^[^,]+, /,''));
 }
 return {bytes:await page.save(),lost};
}
