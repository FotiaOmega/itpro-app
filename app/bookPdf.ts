import {historyOf,specsText} from './followed';
import {pretty,type Device,type Store} from './model';
import {openPaper,written,type Letters} from './pdfKit';

// Le carnet d'un véhicule, d'une chaudière ou d'un chien : ce que c'est, puis chaque passage terminé avec ses relevés. Aucun prix : il se donne au client, ou à celui qui rachète.
type Side={name:string;lines:string[];logo?:string};
export type BookContent={title:string;owner:Side;client:Side;object:string;about:string[];entries:{date:string;label:string;work:string;readings:string[]}[];next:string;day:string};
// Ce que le carnet raconte, à l'écran comme dans le PDF.
export const entriesOf=(rows:Pick<Store,'visits'>,d:Device)=>historyOf(rows,d).filter(v=>v.state==='fini').map(v=>({date:v.date,label:v.label,work:v.work,readings:specsText(v.specs)}));
export const makeBookPDF=(content:BookContent)=>written(letters=>draw(content,letters));
async function draw({title,owner,client,object,about,entries,next,day}:BookContent,letters:Letters){
 const page=await openPaper({letters,title:title.toLocaleUpperCase('fr-FR'),author:owner.name,logo:owner.logo,dated:'Au '+pretty(day)});
 page.parties(['ENTREPRISE',[owner.name,...owner.lines]],['CLIENT',[client.name,...client.lines]]);
 page.chapter(object);
 for(const line of about)page.paragraph(line);
 page.gap(6);
 for(const {date,label,work,readings} of entries){page.paragraph(pretty(date)+' · '+label,true);if(work)page.paragraph(work);if(readings.length)page.paragraph(readings.join(' · '));page.gap(4)}
 if(!entries.length)page.paragraph('Aucun passage terminé pour l’instant.');
 if(next)page.paragraph('Prochain passage conseillé\u00a0: '+pretty(next)+'.',true);
 return page.save();
}
