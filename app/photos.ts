import {z} from './validation';
import {hashSchema} from './logo';

// Les photos d'un travail, avant et après. L'image est rangée à part. La fiche en garde le travail, le moment, la taille et l'empreinte.
export const maxPhoto=450_000;
// Une base et un rangement gratuits ont une fin : une photo de plus se refuse avant de les remplir.
export const perJob=12,perCompany=1000;
export const moments={before:'Avant',after:'Après'} as const;
export type Moment=keyof typeof moments;
export const photoId=(id:string)=>'photo:'+id;
export type PhotoRow={kind:'photo';id:string;visit:string;when:Moment;at:string;size:number;hash:string};
export type Photo={id:string;visit:string;when:Moment;at:string};
export const photoRequest=z.object({visit:z.string().guid(),when:z.enum(['before','after']),
 image:z.string().max(Math.ceil(maxPhoto/3)*4+40).regex(/^data:image\/jpeg;base64,([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/)}).strict();
export const photoRowSchema=z.object({kind:z.literal('photo'),id:z.string(),visit:z.string().guid(),when:z.enum(['before','after']),at:z.string().datetime(),size:z.number(),hash:hashSchema}).strict();
// Ce que l'application en lit, dans l'ordre où elles ont été prises.
export const photosOf=(rows:{kind:string}[]):Photo[]=>rows.filter((r):r is PhotoRow=>r.kind==='photo').sort((a,b)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id))
 .map(({id,visit,when,at})=>({id:id.slice(photoId('').length),visit,when,at}));
export const photoPath=(id:string)=>'/api/photos?id='+id;
// Celles d'un travail, avant puis après.
export const albumOf=(photos:Photo[],visit:string)=>(['before','after'] as const).map(when=>({when,list:photos.filter(p=>p.visit===visit&&p.when===when)})).filter(({list})=>list.length);
