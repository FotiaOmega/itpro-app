import type {Line,Measure} from './lines';
import type {Quote} from './model';

// Les langues d'un client de l'autre côté de la frontière. Le français est la langue de l'application et de chaque document : il n'est pas dans cette liste.
// La loi du 4 août 1994 demande le français, sans interdire une traduction à côté, pas mieux lisible que lui.
export const tongues={de:'Allemand',en:'Anglais'} as const;
export type Tongue=keyof typeof tongues;
export const tongueIds=Object.keys(tongues) as Tongue[];
export const isTongue=(value:unknown):value is Tongue=>typeof value==='string'&&Object.hasOwn(tongues,value);
// Comme ses lecteurs l'écrivent.
export const ownName:Record<Tongue|'fr',string>={fr:'Français',de:'Deutsch',en:'English'};
const place:Record<Tongue,string>={de:'de-DE',en:'en-GB'};
export const dated=(tongue:Tongue,day:string,options:Intl.DateTimeFormatOptions={day:'numeric',month:'long',year:'numeric'})=>new Date(day+'T12:00:00Z').toLocaleDateString(place[tongue],{...options,timeZone:'UTC'});
// « 14 h 30 » s'écrit « 14:30 Uhr » en allemand et « 14:30 » en anglais.
export const clock=(tongue:Tongue,time:string)=>time+(tongue==='de'?'\u00a0Uhr':'');
const units:Record<Tongue,Record<Measure|'unité',[string,string]>>={
 de:{unité:['Stück','Stück'],heure:['Stunde','Stunden'],jour:['Tag','Tage'],forfait:['Pauschale','Pauschalen'],m:['m','m'],'m²':['m²','m²'],'m³':['m³','m³'],kg:['kg','kg'],litre:['Liter','Liter'],km:['km','km'],lot:['Posten','Posten'],page:['Seite','Seiten'],mot:['Wort','Wörter']},
 en:{unité:['unit','units'],heure:['hour','hours'],jour:['day','days'],forfait:['flat rate','flat rates'],m:['m','m'],'m²':['m²','m²'],'m³':['m³','m³'],kg:['kg','kg'],litre:['litre','litres'],km:['km','km'],lot:['lot','lots'],page:['page','pages'],mot:['word','words']}
};
export const counted=(tongue:Tongue,line:Pick<Line,'qty'|'measure'>)=>{const [one,many]=units[tongue][line.measure??'unité'];return line.qty.toLocaleString(place[tongue],{maximumFractionDigits:2})+' '+(line.qty===1?one:many)};

// Ce qui se traduit sur un devis, en plus de ses lignes. Une case vide en français n'a pas de traduction.
export const quoteTexts=['label','timing','waste','note'] as const;
export type QuoteText=typeof quoteTexts[number];
export type Also=Record<QuoteText,string>;
type Known=(text:string,tongue:Tongue)=>string;
export const untranslated=(line:Line):Line=>{const plain={...line};delete plain.also;return plain};
type Source=Pick<Quote,QuoteText|'lines'|'tongue'|'also'>;
// Les lignes d'un devis ou d'une facture. Une ligne au nom inchangé garde sa traduction, même si sa place ou son prix a changé.
export function withLines(lines:Line[],tongue:Tongue|'',known:Known,before:Line[]=[]):Line[]{
 const said=new Map(before.map(l=>[l.label,l.also??'']));
 return lines.map(untranslated).map(line=>{const text=tongue&&(said.get(line.label)||known(line.label,tongue));return text?{...line,also:text}:line});
}
// Traduit un devis : ce que l'artisan a déjà écrit reste tant que le français n'a pas changé, le vocabulaire remplit le reste.
// « before » : le devis tel qu'il était avant la modification en cours.
export function withTongue<T extends Source>(q:T,tongue:Tongue|'',known:Known,before:Source=q):T{
 const kept=before.tongue===tongue?before:null,lines=withLines(q.lines,tongue,known,kept?.lines);
 if(!tongue){const rest={...q,lines};delete rest.tongue;delete rest.also;return rest}
 const also=Object.fromEntries(quoteTexts.map(name=>[name,q[name]?(kept&&kept[name]===q[name]&&kept.also?.[name])||known(q[name],tongue):''])) as Also;
 return {...q,tongue,also,lines};
}
// Ce qu'il reste à écrire : une ligne sans traduction s'affiche en français, avec un astérisque.
export const untold=(q:Source)=>q.tongue?[...quoteTexts.filter(name=>q[name]&&!q.also?.[name]).map(name=>q[name]),...q.lines.filter(l=>!l.also).map(l=>l.label)]:[];
