import {shotText,type DisputeShot} from './disputePdf';
import {intakeLines,type Intake} from './intake';
import {pretty,today} from './model';
import {parisTime} from './paris';
import {openPaper,written,type Letters} from './pdfKit';
import type {Trade} from './trades';

// Le papier que le client signe en laissant sa voiture ou son appareil : daté, à l'en-tête de l'entreprise, avec les photos d'avant si l'artisan les ajoute.
type Side={name:string;lines:string[];logo?:string};
type Content={row:Intake;title:string;trade:Trade;owner:Side;client:Side;shots:DisputeShot[]};
export async function makeIntakePDF(content:Content){
 let lost:string[]=[];
 const bytes=await written(async letters=>{const made=await draw(content,letters);lost=made.lost;return made.bytes});
 return {bytes,lost};
}
async function draw({row,title,trade,owner,client,shots}:Content,letters:Letters){
 const page=await openPaper({letters,title:title.toLocaleUpperCase('fr-FR'),author:owner.name,logo:owner.logo,dated:'Le '+pretty(row.date)+' à '+row.time});
 page.parties(['ENTREPRISE',[owner.name,...owner.lines]],['CLIENT',[client.name,...client.lines]]);
 page.chapter(row.object);
 for(const {title,text} of intakeLines(row,trade)){
  // Une phrase courte reste sur la ligne de son titre. Un texte de plusieurs lignes vient en dessous.
  if(text.includes('\n')||text.length>90){page.paragraph(title,true);page.paragraph(text)}else page.paragraph(title+'\u00a0: '+text);
 }
 page.gap(6);
 page.agreement(row.signature?['Signé par '+row.signer,...(row.at?['Enregistré par Arwetowa le '+pretty(today(new Date(row.at)))+' à '+parisTime(row.at)+'.']:[])]:['Sans signature du client.'],row.signature);
 if(row.receipt)page.agreement(['Restitution signée par '+(row.taken||'le client')],row.receipt);
 let lost:string[]=[];
 if(shots.length){page.chapter('Photos à l’arrivée');lost=(await page.gallery(shots.map(s=>({bytes:s.bytes,caption:shotText({when:s.when,at:s.at})})))).map(caption=>'photo du '+caption.replace(/^[^,]+, /,''))}
 return {bytes:await page.save(),lost};
}
