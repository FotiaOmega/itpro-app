import {z} from './zod';

// Les photos d'un travail, avant et après. L'image est rangée à part, hors de la base (« PHOTOS », dans lib/photo-service.ts).
// La fiche « photo:<id> » en garde le travail, le moment, l'heure, la taille et l'empreinte.
// Ce rangement n'est pas encore ouvert : c'est un service de plus, à la décision de Guillaume (D-092). Sans lui, le serveur ne parle pas de photos, et aucun écran non plus.
// « announced » : les textes juridiques en parlent. Il passe à vrai le jour où « PHOTOS » entre dans wrangler.jsonc, et tests/trial.mjs refuse l'un sans l'autre.
export const announced=false;
// La grande image, et la petite que montre la fiche : une liste de photos ne pèse pas sur un réseau de campagne.
export const maxPhoto=450_000,maxMini=40_000;
// Un rangement gratuit et un téléphone ont une fin : une photo de plus se refuse avant de les remplir.
export const perJob=12,perCompany=1000,perDevice=60;
export const moments={before:'Avant',during:'Pendant',after:'Après'} as const;
export type Moment=keyof typeof moments;

const guid=z.string().regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/),when=z.enum(['before','during','after']),at=z.string().datetime();
// « at » : l'heure de l'appareil, quand la photo a été ajoutée. « got » : l'heure où le serveur l'a reçue. « spot » : le lieu, si l'entreprise l'a choisi.
export const photoSchema=z.object({id:guid,visit:guid,when,at,got:at.optional(),spot:z.string().max(20).optional()});
export type Photo=z.infer<typeof photoSchema>;
// « need » : jointe à une demande par un visiteur, et « visit » est alors cette demande.
export type PhotoRow={kind:'photo';id:string;visit:string;when:Moment|'need';at:string;size:number;hash:string;got?:string;spot?:string};
// Une photo qui attend le réseau sur cet appareil. « mini » : la petite image, pour la montrer. « problem » : ce qui la retient, à l'artisan de décider.
export const shotSchema=photoSchema.extend({mini:z.string().startsWith('data:image/jpeg;base64,').max(maxMini*4/3+40),problem:z.string()});
export type Shot=z.infer<typeof shotSchema>;
// L'adresse d'un envoi porte sa fiche. Le corps porte les deux images à la suite : « mini » dit où finit la petite.
export const sentSchema=photoSchema.omit({got:true,spot:true}).extend({mini:z.string().regex(/^[1-9]\d{0,5}$/).transform(Number)}).strict();
export const removalSchema=z.object({remove:guid}).strict();

// Les octets d'une image écrite en texte.
export const bytesOf=(url:string)=>Uint8Array.from(atob(url.slice(url.indexOf(',')+1)),c=>c.charCodeAt(0));
const prefix='photo:';
export const photoId=(id:string)=>prefix+id;
const early=(a:Photo,b:Photo)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id);
export const plain=({id,visit,when,at,got,spot}:PhotoRow):Photo=>({id:id.slice(prefix.length),visit,when:when as Moment,at,...(got&&{got}),...(spot&&{spot})});
// Ce que l'application en lit, dans l'ordre où elles ont été prises.
export const photosOf=(rows:{kind:string}[])=>rows.filter((r):r is PhotoRow=>r.kind==='photo'&&(r as PhotoRow).when!=='need').map(plain).sort(early);
// Celles d'un travail, la dernière d'abord : ce qu'on vient de prendre est en tête.
export const photosFor=<P extends Photo>(photos:P[],visit:string)=>photos.filter(p=>p.visit===visit).sort((a,b)=>early(b,a));
export const photoPath=(id:string,mini=false)=>'/api/photos?id='+id+(mini?'&mini=1':'');
// Celles d'un travail, avant, pendant, puis après. Un moment sans photo n'y est pas.
export const albumOf=<P extends Photo>(photos:P[],visit:string)=>(['before','during','after'] as const).map(when=>({when,list:photos.filter(p=>p.visit===visit&&p.when===when).sort(early)})).filter(({list})=>list.length);
