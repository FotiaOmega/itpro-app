import {addMonths} from './dates';
import {pretty,type Device,type Store,type Visit} from './model';
import {boxes,boxIds,fits,isBox,sheetOf,sheets,type Box,type BoxId,type Specs} from './specs';
import {trades,type device as follow,type Trade} from './trades';

// Ce que l'on suit pour un client, un véhicule, une chaudière ou un chien : ses caractéristiques, ses relevés, son historique et son prochain passage.
// Un nombre tapé à la française : « 84 000 » ou « 7,2 ». Une case vide ne s'enregistre pas. Rend « null » quand une valeur ne se lit pas.
export function cleaned(raw:Record<string,string|boolean>):Specs|undefined|null{
 const kept:Record<string,string|number|true>={};
 for(const [id,given] of Object.entries(raw)){
  if(!isBox(id)||given===false||typeof given==='string'&&!given.trim())continue;
  const value=typeof given==='string'?boxes[id].is==='number'?Number(given.replace(/[\s\u00a0\u202f]/g,'').replace(',','.')):given.trim():given;
  if(!fits(id,value))return null;
  kept[id]=value;
 }
 return Object.keys(kept).length?kept as Specs:undefined;
}
export const specText=(id:BoxId,value:string|number|true)=>{
 const {is,unit,bare}:Box=boxes[id];
 if(value===true)return 'Oui';
 if(is==='date')return pretty(String(value));
 return typeof value==='number'?(bare?String(value):value.toLocaleString('fr-FR',{maximumFractionDigits:2}))+(unit?'\u00a0'+unit:''):value;
};
// Dans l'ordre où les cases sont décrites, même celles qu'un ancien métier a remplies.
export const notedOn=(specs:Specs={})=>boxIds.flatMap(id=>specs[id]===undefined?[]:[{id,label:boxes[id].label,text:specText(id,specs[id]!)}]);
export const specsText=(specs?:Specs)=>notedOn(specs).map(({label,text})=>label+'\u00a0: '+text);
// De quoi parle un devis, un rapport ou une facture : « Véhicule : Renault Clio, AB-123-CD, 84 000 km au compteur ».
// Pour un véhicule, le décret 78-993 demande le kilométrage du jour sur chacun de ces papiers : celui d'un ancien passage ne s'y met pas à sa place.
type Words=Pick<typeof follow,'name'|'mark'>;
export function objectText(d:Pick<Device,'label'|'serial'>,words:Words,specs:Specs={}){
 const rest=[d.serial&&words.mark.toLowerCase()+d.serial,typeof specs.km==='number'&&specText('km',specs.km)+' au compteur'].filter(Boolean).map(part=>', '+part).join(''),head=words.name+'\u00a0: ';
 return (head+d.label.slice(0,Math.max(20,200-head.length-rest.length))+rest).slice(0,200);
}
export const kmIn=(text='')=>{const [,found]=text.match(/, (\d[\d\s]*)\skm au compteur$/)??[];return found?Number(found.replace(/\s/g,'')):undefined};
// Ce que la facture d'un travail en dit : le relevé du jour, sinon ce que le devis disait déjà, sinon la fiche.
export function objectOf(rows:Pick<Store,'devices'>,v:Pick<Visit,'device'|'clientId'|'specs'>,words:Words,quote?:{object?:string}){
 const d=rows.devices.find(x=>x.id===v.device&&x.clientId===v.clientId);
 return !d||quote?.object&&typeof v.specs?.km!=='number'?quote?.object??'':objectText(d,words,v.specs);
}
// Mécanique et tôlerie : le kilométrage s'écrit sur le devis, l'ordre de réparation et la facture (décret 78-993 du 4 octobre 1978).
export const needsKm=(trade:Trade)=>['mecanicien','moto','carrossier','pneus','preparateur','vitrageauto'].includes(trade);
// Les métiers où chaque travail porte sur une chose précise : elle se choisit, ou s'ajoute, en même temps que le client. Ailleurs, elle ne se propose que si le client en a déjà une.
const aside=['plombier','electricien','antenniste','domotique','arrosage'];
export const atHeart=(trade:Trade)=>!!trades[trade].follow?.unique&&!aside.includes(trade);
export const readingsOf=(trade:Trade,d:Pick<Device,'family'>)=>sheetOf(trade,d.family).reads;
// Les relevés du jour vont sur le travail. Ceux qui décrivent aussi la chose, comme un kilométrage, mettent sa fiche à jour, sauf si un relevé plus récent y est déjà.
export function withReadings(v:Visit,d:Device,specs?:Specs):[Visit,Device]{
 const visit:Visit={...v};if(specs)visit.specs=specs;else delete visit.specs;
 const own=new Set<string>([...sheets[d.family]?.has??[],...Object.keys(d.specs??{})]),news=Object.fromEntries(Object.entries(specs??{}).filter(([id])=>own.has(id)));
 if(!Object.keys(news).length||d.seen&&d.seen>v.date)return [visit,d];
 return [visit,{...d,specs:{...d.specs,...news},seen:v.date}];
}
// Ce qu'un relevé doit faire remarquer tout de suite. Les seuils du monoxyde de carbone sont ceux de l'arrêté du 15 septembre 2009, article 3.
export function alertsOf(specs:Specs={},d:Pick<Device,'specs'>):string[]{
 const {co,km}=specs,known=d.specs?.km,said:string[]=[];
 if(typeof km==='number'&&typeof known==='number'&&km<known)said.push('Le dernier relevé était de '+specText('km',known)+'\u00a0: vérifie le compteur.');
 if(typeof co==='number'&&co>=50)said.push('Danger grave et immédiat\u00a0: à 50\u00a0ppm ou plus, une chaudière reste à l’arrêt jusqu’à sa remise en état. Dis-le à ton client tout de suite.');
 else if(typeof co==='number'&&co>=10)said.push('Situation anormale\u00a0: à partir de 10\u00a0ppm, il faut chercher du côté du tirage et de la ventilation, et prévenir ton client.');
 return said;
}
// Le passage suivant, d'après le rythme noté sur la fiche. Une date plus lointaine déjà choisie reste.
export function nextCare(v:Pick<Visit,'state'|'date'>,d:Pick<Device,'every'|'maintenance'>){
 if(v.state!=='fini'||!d.every)return '';
 const next=addMonths(v.date,d.every);
 return d.maintenance>=next?'':next;
}
// Ce que la loi demande, quand elle demande quelque chose. L'artisan choisit le rythme lui-même.
const boiler='L’entretien d’une chaudière de 4 à 400\u00a0kW est obligatoire tous les ans.',sweep='Un conduit de fumée se ramone au moins une fois par an, parfois deux selon la commune.',heat='L’entretien est obligatoire tous les deux ans entre 4 et 70\u00a0kW.';
const rules:Record<string,string>={'Chaudière gaz':boiler,'Chaudière fioul':boiler,Chaudière:boiler,Poêle:sweep,Insert:sweep,'Poêle à bois':sweep,'Poêle à granulés':sweep,'Cheminée ouverte':sweep,'Pompe à chaleur':heat,'Climatisation monosplit':heat,'Climatisation multisplit':heat,'Climatisation gainable':heat};
export const careText=(trade:Trade,family:string)=>trade==='pisciniste'?'':Object.hasOwn(rules,family)?rules[family]:'';
export const bookName=({object,unique}:Pick<typeof follow,'object'|'unique'>)=>!object?'Carnet de suivi':unique?'Carnet d’entretien':'Historique';
// Tout ce qui a été fait dessus, le plus récent d'abord.
export const historyOf=(rows:Pick<Store,'visits'>,d:Pick<Device,'id'>)=>rows.visits.filter(v=>v.device===d.id&&v.state!=='annule'&&v.state!=='devis').sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
