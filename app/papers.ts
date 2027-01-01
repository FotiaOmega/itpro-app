import {newRow,type Row} from './kinds';
import {shift,type Store} from './model';
import {giga} from './plans';
import {worksite,type Trade} from './trades';

// Les documents : ceux de l'entreprise, avec leur échéance, puis ceux d'un client ou d'un travail. Le fichier est rangé à part (« lib/file-service.ts »).
// Sans rangement ouvert, une fiche garde quand même son numéro et sa date : le rappel marche.
export type Doc=Row<'doc'>;
// Les papiers que l'on demande à un artisan. Un seul de chaque est valable : le plus récent remplace celui d'avant.
export const official=['decennale','rcpro','kbis','rib','vigilance'] as const;
export type Official=typeof official[number];
export type Cat=Doc['cat'];
export const companyCats=[...official,'label','contrat','courrier','autre'] as const,clientCats=['plan','photo','rapport','contrat','facture','courrier','dossier','autre'] as const;
// Ce qu'il manque, pour ce métier. La décennale ne concerne que les travaux du bâtiment.
export const wanted=(rows:Pick<Store,'more'>,trade:Trade)=>(['decennale','rcpro','kbis','rib'] as const).filter(cat=>(cat!=='decennale'||worksite(trade))&&!newest(rows,cat));
// Ceux-là partent avec les devis, sauf si l'artisan décoche la case.
export const joins=(cat:Cat)=>['decennale','rcpro','kbis','rib'].includes(cat);
// Le rangement deviné d'après le nom du fichier. L'artisan le voit, et le change s'il est faux.
const clues:[RegExp,Cat,boolean|null][]=[[/decennale/,'decennale',true],[/rc ?pro|responsabilite/,'rcpro',true],[/kbis|extrait|rne/,'kbis',true],[/\brib\b|iban/,'rib',true],[/urssaf|vigilance/,'vigilance',true],[/\brge\b|quali|label/,'label',true],
 [/plan\b|schema/,'plan',false],[/facture|ticket/,'facture',false],[/rapport|compte rendu/,'rapport',false],[/contrat/,'contrat',null],[/courrier|lettre/,'courrier',null],[/\.(jpe?g|png|webp|heic|mp4|mov)$/,'photo',false]];
export function catOf(name:string,own:boolean):Cat{
 const words=name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[_-]+/g,' ');
 return clues.find(([clue,,where])=>(where===null||where===own)&&clue.test(words))?.[1]??'autre';
}
export const files={pdf:{mime:'application/pdf',name:'PDF',end:'.pdf'},jpg:{mime:'image/jpeg',name:'Photo',end:'.jpg'},mp4:{mime:'video/mp4',name:'Vidéo',end:'.mp4'}} as const;
export type FileType=keyof typeof files;
// Une attestation tient dans dix mégaoctets, une vidéo d'une demi-minute dans quarante. Au-dessus de « lightFrom », l'appareil allège la vidéo avant de l'envoyer (« lighten.ts »).
export const maxFile={pdf:10_000_000,jpg:2_000_000,mp4:40_000_000} as const satisfies Record<FileType,number>;
export const lightFrom=12_000_000;
export const filePath=(id:string)=>'/api/files?id='+id;
export const stored=(d:Pick<Doc,'hash'>)=>!!d.hash;
export const fileName=(d:Pick<Doc,'label'|'type'>)=>d.label.replace(/[\\/:*?"<>|\u0000-\u001f]+/g,' ').trim()+(d.type?files[d.type].end:'');

// Les durées et les limites que les textes juridiques annoncent (« app/legal.ts ») : un lien pour transmettre un document, et ce qu'un client dépose par jour.
export const shareDays=30,dropsPerDay=10;
export const warnDays=30;
export const healthOf=({until}:Pick<Doc,'until'>,day:string)=>!until?'':until<day?'over':until<=shift(day,warnDays)?'soon':'ok';
const company=(rows:Pick<Store,'more'>)=>rows.more.doc.filter(d=>!d.clientId);
const later=(a:Doc,b:Doc)=>(b.until||'0').localeCompare(a.until||'0')||b.at.localeCompare(a.at);
// Le papier en cours de chaque sorte : le plus loin dans le temps. Celui d'avant reste dans la liste, et ne prévient plus.
export const newest=(rows:Pick<Store,'more'>,cat:string):Doc|undefined=>company(rows).filter(d=>d.cat===cat).sort(later)[0];
export const replaced=(rows:Pick<Store,'more'>,d:Doc)=>!d.clientId&&official.some(cat=>cat===d.cat)&&newest(rows,d.cat)?.id!==d.id;
const current=(rows:Pick<Store,'more'>)=>company(rows).filter(d=>!replaced(rows,d));
export const papersDue=(rows:Pick<Store,'more'>,day:string)=>current(rows).filter(d=>['soon','over'].includes(healthOf(d,day)));
// Ce qui part avec un devis : les papiers cochés, déposés et encore valables.
export const attached=(rows:Pick<Store,'more'>,day:string)=>current(rows).filter(d=>d.joined&&stored(d)&&d.type!=='mp4'&&healthOf(d,day)!=='over');
// Ceux qui devraient partir, et qui ne le peuvent pas : périmés, ou sans fichier. L'artisan le voit avant d'envoyer.
export const left=(rows:Pick<Store,'more'>,day:string)=>current(rows).filter(d=>d.joined&&(!stored(d)||healthOf(d,day)==='over'));
export const renewed=({label,cat,number,joined,notes}:Doc):Doc=>newRow('doc',{label,cat,number,joined,notes});

export const sizeText=(bytes:number)=>bytes>=giga?String(Math.round(bytes/giga*10)/10).replace('.',',')+'\u00a0Go':bytes>=1_000_000?String(Math.round(bytes/100_000)/10).replace('.',',')+'\u00a0Mo':Math.max(1,Math.round(bytes/1000))+'\u00a0Ko';
// Avant d'être refusé, l'artisan est prévenu : à huit dixièmes de sa place, puis quand elle est pleine.
export const spaceNotice=(used:number,most:number)=>used>=most*giga?'Ta place est pleine\u00a0: aucun fichier ne peut plus entrer. Efface ceux qui ne servent plus.':used>=most*giga*.8?'Tes fichiers prennent '+sizeText(used)+' sur '+most+'\u00a0Go. Fais de la place avant d’être bloqué.':'';
