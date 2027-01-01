import type {Company} from './company';
import {hourText,isHoliday} from './dates';
import {required,text} from './lines';
import {euros,pretty,shift} from './model';
import {host,publisher} from './publisher';
import {digest} from './seal';
import {legalName,type Seller} from './seller';
import {rushPrices} from './surcharge';
import type {Tint} from './tints';
import {appointments,desk,trades,type Trade} from './trades';
import {jobFor,spaced} from './words';
import {z} from './zod';

// Le site internet d'une entreprise, et sa carte de visite. L'artisan prépare, regarde l'aperçu, puis publie : la page en ligne lit alors « Face »,
// une photo de ce qu'il a choisi ce jour-là. Chaque champ y est nommé : une note, un prix d'achat ou un taux n'y entrent donc jamais.
export const sitePath='/s/',cardPath='/c/',askPath='/demande';
// Les durées et les limites que les textes juridiques annoncent : combien vit chaque lien, combien de temps un avis paraît, et combien de demandes passent en un jour.
export const reviewLinkDays=60,sponsorLinkDays=365,relayLinkDays=30,reviewYears=3,asksPerPerson=3,asksPerDay=40;
const clock=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const span=z.object({from:clock,to:clock}).strict().refine(s=>s.from<s.to);
// Du lundi au dimanche, deux plages par jour au plus. Un jour vide est fermé.
export const weekSchema=z.array(z.array(span).max(2).refine(l=>l.length<2||l[0].to<=l[1].from)).length(7);
export type Week=z.infer<typeof weekSchema>;
export const usualWeek=():Week=>Array.from({length:7},(_,i)=>i<5?[{from:'08:00',to:'12:00'},{from:'14:00',to:'18:00'}]:[]);

// Trois façons de se présenter. Celle de départ suit le métier (« lookOf »).
export const looks={
 enseigne:{name:'Enseigne',text:'Ton numéro en très grand, comme sur le camion. Pour qui se déplace.'},
 devanture:{name:'Devanture',text:'Tes horaires à côté de ton nom, comme sur la porte. Pour qui reçoit.'},
 carnet:{name:'Carnet',text:'Ta présentation d’abord. Pour qui vend son savoir-faire.'}
} as const;
export type Look=keyof typeof looks;
export const lookIds=Object.keys(looks) as [Look,...Look[]];
// Ce que le site montre. Rien d'autre du profil n'en sort.
export const shown={services:'Mes prestations',prices:'Mes prix',hours:'Mes horaires',zone:'Les communes où je travaille',address:'Mon adresse, pour qui vient me voir',reviews:'Les avis de mes clients',gallery:'Mes photos avant et après',quote:'Le bouton pour demander un devis',booking:'La réservation d’un créneau'} as const;
export type Part=keyof typeof shown;
const partIds=Object.keys(shown) as [Part,...Part[]];
const slugShape=/^[a-z0-9]+(-[a-z0-9]+)*$/;
const cents=z.number().int().min(0).max(99_999_999),guid=z.string().guid(),unique=(list:unknown[])=>new Set(list).size===list.length;
export const siteSchema=z.object({
 // Le mot qui finit l'adresse du site. Vide tant qu'il n'est pas choisi.
 slug:z.union([z.literal(''),z.string().min(3).max(40).regex(slugShape)]),
 look:z.enum(['',...lookIds]),hook:text(90),about:text(1500),zone:z.array(required(60)).max(40),week:weekSchema,
 shows:z.array(z.enum(partIds)).refine(unique),
 // Ce qu'un dépanneur affiche : l'heure, le déplacement et le devis. « null » : pas encore écrit.
 rates:z.object({hour:cents.nullable(),trip:text(160),quote:z.enum(['','free','paid']),price:cents,more:text(300)}).strict(),
 booking:z.object({minutes:z.number().int().min(15).max(480),notice:z.number().int().min(0).max(336),days:z.number().int().min(1).max(60)}).strict(),
 // Des photos rangées avec les travaux : un montage avant et après, sans visage ni plaque.
 gallery:z.array(z.object({photo:guid,label:text(90)}).strict()).max(12)
}).strict();
export type Site=z.infer<typeof siteSchema>;
export const newSite=():Site=>({slug:'',look:'',hook:'',about:'',zone:[],week:usualWeek(),shows:['services','prices','hours','zone','reviews','gallery','quote'],
 rates:{hour:null,trip:'',quote:'',price:0,more:''},booking:{minutes:60,notice:24,days:30},gallery:[]});
// Une absence : des congés, ou un carnet plein. Vide, l'entreprise répond comme d'habitude.
const day=z.union([z.literal(''),z.string().date()]);
export const awaySchema=z.object({from:day,until:day,text:text(300)}).strict().refine(a=>!!a.from===!!a.until&&a.from<=a.until);
export type Away=z.infer<typeof awaySchema>;
export const noAway=():Away=>({from:'',until:'',text:''});
// Le parrainage : une invitation part après un avis de quatre ou cinq étoiles. « gift » : ce que reçoit celui qui recommande.
export const referralSchema=z.object({on:z.boolean(),gift:text(200)}).strict();
export type Referral=z.infer<typeof referralSchema>;

// « Élec'Azur & Fils » devient « elec-azur-fils ». Trop court ou illisible : rien n'est proposé.
export function slugFrom(name:string){
 let slug='';
 for(const word of name.toLowerCase().replaceAll('œ','oe').replaceAll('æ','ae').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim().split(' ')){if((slug+'-'+word).length>31)break;slug+=(slug&&'-')+word}
 return slug.length<3?'':slug;
}
const taken=['accord','admin','aide','api','app','arwetowa','avis','carte','client','compte','confie','confidentialite','conditions','connexion','contact','demande','document','entraide','essai','materiel','mentions-legales','mission','paiement','payer','site','sous-traitance','support','suivi','video','www'];
export const reserved=(slug:string)=>taken.includes(slug);

const lookFor:Partial<Record<string,Look>>={[appointments]:'devanture',[desk]:'carnet','Automobile, Moto & Mobilité':'devanture'};
export const lookOf=({trade,site}:Pick<Company,'trade'|'site'>):Look=>site.look||(lookFor[trades[trade].family]??'enseigne');
// « Charpentier / Zingueur » : le premier mot suffit à une phrase.
export const jobName=(trade:Trade)=>trades[trade].name.split(' / ')[0];
export const cityOf=(address:string)=>address.match(/\b\d{5}\s+([^\n,]+)/)?.[1].trim()??'';
const low=(word:string)=>/^[^ ]?[A-Z]{2}/.test(word)?word:word[0].toLowerCase()+word.slice(1);

export type Face={
 name:string;contact:string;job:string;trade:Trade;words:{a:string;e:string};logo:string;tint:Tint;look:Look;slug:string;
 phone:string;email:string;city:string;address:string;hook:string;about:string;zone:string[];week:Week|null;
 services:{label:string;price:number|null}[];rates:Site['rates']|null;
 // Les majorations d'un dépannage urgent, en clair. Absentes d'une page publiée avant elles.
 rush?:[string,string][];gallery:Site['gallery'];quote:boolean;booking:boolean;reviews:boolean;
 legal:{name:string;address:string;siren:string;vat:string;tax:string;email:string;phone:string;mediator:string}|null;published:string;
};
export function faceOf({company,issuer,logo,day}:{company:Company;issuer:Seller|null;logo:string;day:string}):Face{
 const {name,contact,phone,email,tint,trade,site}=company,has=(part:Part)=>site.shows.includes(part),{a,e}=jobFor(trade),{hour,trip,quote,more}=site.rates;
 return {name,contact,job:jobName(trade),trade,words:{a,e},logo,tint,look:lookOf(company),slug:site.slug,phone,email,city:cityOf(company.address)||site.zone[0]||'',address:has('address')?company.address:'',hook:site.hook,about:site.about,
  zone:has('zone')?site.zone:[],week:has('hours')&&site.week.some(d=>d.length)?site.week:null,
  services:has('services')?company.services.map(s=>({label:s.label,price:has('prices')?s.price:null})):[],
  rates:has('prices')&&(hour!==null||trip||quote||more)?site.rates:null,rush:has('prices')?rushPrices(company.rush):[],gallery:has('gallery')?site.gallery:[],
  quote:has('quote'),booking:has('booking')&&site.week.some(d=>d.length),reviews:has('reviews'),
  legal:issuer&&{name:legalName(issuer),address:issuer.address,siren:issuer.siren,vat:issuer.vatId,tax:issuer.tax,email:issuer.email||email,phone:issuer.phone||phone,mediator:issuer.mediator??''},published:day};
}

// Ce qui manque au site. « must » : sans cela, il ne se publie pas. Le reste est un conseil, ou une règle qui dépend de ses clients.
const home=['Métiers du bâtiment','Énergie, Domotique & Sécurité','Hygiène & Traitement','Tech & Maintenance spécialisée'];
export const priced=(trade:Trade)=>home.includes(trades[trade].family);
export type Missing={id:'slug'|'legal'|'reach'|'both'|'rates'|'mediator'|'services'|'about';must:boolean;text:string};
export function missing(company:Company,issuer:Seller|null):Missing[]{
 const {site,phone,email}=company,{hour,trip,quote}=site.rates,list:(Missing|false)[]=[
  !site.slug&&{id:'slug',must:true,text:'Choisis l’adresse de ton site.'},
  !issuer&&{id:'legal',must:true,text:'Remplis tes informations légales. La loi demande ton nom, ton adresse et ton numéro SIREN sur un site.'},
  !(phone||issuer?.phone)&&!(email||issuer?.email)&&{id:'reach',must:true,text:'Ajoute un téléphone ou une adresse e-mail à ton entreprise.'},
  (!!(phone||issuer?.phone)!==!!(email||issuer?.email))&&{id:'both',must:false,text:'Un site professionnel donne un téléphone et une adresse e-mail. Il t’en manque un.'},
  priced(company.trade)&&(hour===null||!trip||!quote||!site.shows.includes('prices'))&&{id:'rates',must:false,text:'Tu dépannes, répares ou entretiens chez des particuliers\u00a0? Ton site doit alors montrer tes principaux prix et tes tarifs (arrêté du 24 janvier 2017).'},
  !issuer?.mediator&&{id:'mediator',must:false,text:'Tu travailles pour des particuliers\u00a0? Ajoute ton médiateur de la consommation à tes informations légales\u00a0: ton site doit donner ses coordonnées.'},
  !company.services.length&&{id:'services',must:false,text:'Ton catalogue est vide\u00a0: ajoute tes prestations.'},
  !site.about&&{id:'about',must:false,text:'Écris quelques phrases sur toi\u00a0: c’est ce qu’on lit avant d’appeler.'}
 ];
 return list.filter((m):m is Missing=>!!m);
}

// Les horaires.
export const indexOf=(date:string)=>(new Date(date+'T12:00:00Z').getUTCDay()+6)%7;
export const dayNames=['lundi','mardi','mercredi','jeudi','vendredi','samedi','dimanche'] as const;
export const spanText=(list:Week[number])=>list.map(s=>'de '+hourText(s.from)+' à '+hourText(s.to)).join(' et ');
// La même plage dans un tableau étroit.
export const spanShort=(list:Week[number])=>list.map(s=>(hourText(s.from)+' à '+hourText(s.to)).replaceAll(' ','\u00a0')).join(', ');
export const awayOn=(away:Away|null|undefined,date:string)=>!!away?.from&&away.from<=date&&date<=away.until;
// Le premier jour ouvert après l'absence. Sans horaires, c'est le lendemain.
export function backOn(away:Away,week:Week|null){
 let at=shift(away.until,1);
 if(week?.some(d=>d.length))for(let i=0;i<30&&(!week[indexOf(at)].length||isHoliday(at));i++)at=shift(at,1);
 return at;
}
export function openToday(week:Week|null,date:string,away:Away|null){
 if(awayOn(away,date))return 'Absent jusqu’au '+pretty(away!.until,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 if(!week)return '';
 return isHoliday(date)?'Fermé aujourd’hui, jour férié':week[indexOf(date)].length?'Ouvert aujourd’hui '+spanText(week[indexOf(date)]):'Fermé aujourd’hui';
}

// Le référencement : un titre, un résumé et des données que les moteurs lisent. Uniquement ce que la page montre déjà.
// « Plombier à Colmar », mais « Coiffeur à domicile, Colmar ».
const there=(f:Face)=>f.city&&(f.job.includes(' à ')?', ':' à ')+f.city;
export const headline=(f:Face)=>f.hook||f.job+there(f);
export const titleOf=(f:Face)=>f.hook?f.hook+', '+f.name:f.name+', '+low(f.job)+there(f);
export function summaryOf(f:Face){
 const base=f.about||f.job+there(f)+(f.services.length?'\u00a0: '+f.services.slice(0,4).map(s=>low(s.label)).join(', ')+'.':'.');
 const line=base.replace(/\s+/g,' ').trim();
 return line.length<=155?line:line.slice(0,154).replace(/ [^ ]*$/,'')+'…';
}
// Le type que schema.org donne à ce métier. Un métier absent est une entreprise locale, sans plus.
const types:Partial<Record<Trade,string>>={plombier:'Plumber',electricien:'Electrician',chauffagiste:'HVACBusiness',climaticien:'HVACBusiness',couvreur:'RoofingContractor',serrurier:'Locksmith',peintre:'HousePainter',macon:'GeneralContractor'};
const byName:[RegExp,string][]=[[/mécanicien automobile/i,'AutoRepair'],[/carrossier/i,'AutoBodyShop'],[/pneus/i,'TireShop'],[/moto/i,'MotorcycleRepair'],[/coiffeur|barbier/i,'HairSalon'],[/esthéticienne/i,'BeautySalon'],[/ongulaire/i,'NailSalon'],[/déménage/i,'MovingCompany']];
const english=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
export function structured(f:Face,url:string){
 const type=types[f.trade]??byName.find(([test])=>test.test(trades[f.trade].name))?.[1]??(trades[f.trade].family==='Métiers du bâtiment'?'HomeAndConstructionBusiness':'LocalBusiness');
 const hours=new Map<string,string[]>();
 f.week?.forEach((list,i)=>list.forEach(s=>hours.set(s.from+'-'+s.to,[...hours.get(s.from+'-'+s.to)??[],english[i]])));
 return {'@context':'https://schema.org','@type':type,name:f.name,url,...(f.phone&&{telephone:f.phone}),...(f.email&&{email:f.email}),description:summaryOf(f),
  ...((f.city||f.address)&&{address:{'@type':'PostalAddress',...(f.address&&{streetAddress:f.address.split('\n')[0]}),addressLocality:f.city,addressCountry:'FR'}}),
  ...(f.zone.length&&{areaServed:f.zone}),
  ...(hours.size&&{openingHoursSpecification:[...hours].map(([key,dayOfWeek])=>({'@type':'OpeningHoursSpecification',dayOfWeek,opens:key.slice(0,5),closes:key.slice(6)}))})};
}
// Ce qui est en ligne, d'après le serveur. « mark » : l'empreinte de la page publiée. Celle du profil d'aujourd'hui en diffère dès qu'un mot a changé.
// « domain » : le nom de domaine qui mène au site, s'il y en a un.
export type Published={slug:string;site:boolean;card:boolean;published:number;mark:string;domain?:string};
export const markOf=(face:Face)=>digest(JSON.stringify({...face,published:''}));
// Le barème d'un dépanneur, en phrases.
export const rateLines=(r:NonNullable<Face['rates']>)=>[r.hour!==null&&['Heure de main-d’œuvre',euros(r.hour)+' TTC'],r.trip&&['Déplacement',spaced(r.trip)],r.quote&&['Devis',r.quote==='free'?'Gratuit':'Devis payant\u00a0: '+euros(r.price)+' TTC'],r.more&&['Autres conditions',spaced(r.more)]].filter((l):l is [string,string]=>!!l);
// Tout le barème d'une page : ses tarifs, puis ses majorations.
export const tariffs=({rates,rush=[]}:Pick<Face,'rates'|'rush'>)=>[...(rates?rateLines(rates):[]),...rush];
// Qui héberge la page : l'éditeur d'Arwetowa, puis les serveurs qu'il loue.
export const hostText=[publisher.brand,publisher.address,publisher.phone].join(', ')+', sur les serveurs de '+[host.name,host.address,host.phone].join(', ')+'.';
