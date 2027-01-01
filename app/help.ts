import {activeModules,type Company} from './company';
import {cap} from './model';
import {device,trades,type ModuleId,type Trade} from './trades';
import {jobFor,spaced} from './words';
import {may,mayOpen,mayWrite} from './roles';
import {alone} from './scope';
import type {KindScreen} from './helpKinds';
import type {Confirmed,Page,Panel,Plain,Work} from './ui';
import type {ServiceId} from './services';

// Les règles de l'aide, sans aucun affichage. Les textes sont dans « helpTexts », les guides dans « guides ».
// L'aide regarde l'application et ne fait rien à sa place : elle n'enregistre, n'envoie et ne supprime rien.

type Access='unavailable'|'email'|'code'|'company'|'ready';
// Ce qu'un formulaire dit de lui-même pendant qu'il se remplit. L'aide ne refait aucun calcul.
export type Facts=Record<string,string|number|boolean>;
// L'écran ouvert. « work » est vide tant que l'artisan n'est pas entré dans son espace. « trade » : le métier de la journée gardée sur l'appareil, quand elle s'affiche faute de réseau.
export type Scene={access:Access;panel:Panel|null;work:Work|null;asked:boolean;facts:Facts;trade?:Trade};
export type ScreenId=Page|Exclude<Panel['type'],'record'|'card'>|KindScreen|'login'|'code'|'welcome'|'offline'|'pocket'|'closed'|'asked'|'extra';
export function screenOf({access,panel,work,asked,trade}:Pick<Scene,'access'|'panel'|'work'|'asked'|'trade'>):ScreenId{
 if(access==='unavailable'&&trade)return 'pocket';
 if(access!=='ready'||!work)return ({unavailable:'offline',email:'login',code:'code',company:'welcome',ready:'offline'} as const)[access];
 if(panel?.type==='record')return `form.${panel.row.kind}`;
 if(panel?.type==='card')return `card.${panel.kind}`;
 // Un devis qui ajoute à un travail en cours : ni client à choisir, ni acompte.
 if(panel?.type==='estimate'&&panel.row.job)return 'extra';
 return panel?.type??(work.closed?'closed':asked?'asked':work.page);
}
// Où aller : une page du menu, avec son onglet, ou une fenêtre qui s'ouvre sans fiche.
export type Move={page?:Page;tab?:number;panel?:Plain|'issuer'|'diary'|'handover'};
// Une explication. Son identifiant est aussi la marque « data-help » de ce qu'elle explique.
export type Topic={
 title:string;
 // La question de l'artisan, quand elle dit mieux que le titre ce qu'il va lire.
 ask?:string;
 // Les mots avec lesquels il la cherche.
 says?:string[];
 // La première réponse, en quelques lignes.
 short:string;
 // La suite, dans l'ordre des questions : que faire maintenant, un exemple, ce qui va se passer, ce qui reste modifiable.
 how?:string;example?:string;then?:string;later?:string;
 // Si ça bloque : ce qui manque ou ce que la case accepte. « lack » : la phrase courte quand la case est vide.
 fix?:string;lack?:string;
 // Quand la commande ne se voit pas toujours : dans quel cas elle est là.
 when?:string;
 // Ce que l'état du dossier change, dit en premier.
 now?:(scene:Scene)=>string;
 module?:ModuleId;
 // Vrai : seulement quand les photos existent dans cet espace. Faux : seulement tant qu'elles n'y sont pas.
 photos?:boolean;
 // De même pour la caisse des artisans : le paiement en ligne ne s'explique que là où il existe.
 cashier?:boolean;
 // Un service extérieur (« app/services.ts ») : l'aide n'en parle que s'il est branché.
 service?:ServiceId;
 // Vrai : seulement quand au moins un service extérieur est branché.
 serviced?:true;
 // « Montre-moi » : quel élément entourer s'il ne porte pas le même nom (aucun s'il est vide), et la phrase à côté.
 // Ailleurs, « at » ouvre la page, ou la première de la liste que l'entreprise n'a pas masquée. « trail » nomme les gestes qui mènent à la commande, du plus près au plus loin.
 target?:string;point?:string;at?:Move|Move[];trail?:string[];
 guide?:string;
 // Les sujets voisins, ou les réponses d'une question à préciser.
 see?:string[];choices?:{label:string;topic:string}[];
};
// Ce que l'aide dit d'un écran : sa tâche, ses questions, ses gestes importants et comment corriger une erreur.
type Kind='form'|'record'|'final'|'list'|'choice';
// « staff » : la même phrase pour une personne qui ne voit pas l'argent.
export type ScreenHelp={title:Said;about:string;staff?:string;asks:string[];guide?:string;acts?:string[];kind:Kind|((scene:Scene)=>Kind);fix?:Said;fixes?:string[];next?:Said};
// Un texte, ou celui que l'état du dossier demande.
export type Said=string|((scene:Scene)=>string);
export const told=(text:Said,scene:Scene)=>typeof text==='string'?text:text(scene);
export const kindOf=({kind}:ScreenHelp,scene:Scene)=>typeof kind==='string'?kind:kind(scene);

// Les textes prennent les mots du métier : « {the} » donne l'intervention, le rendez-vous ou la mission. « {The} » y met une majuscule.
export function wordsOf(trade:Trade):Record<string,string>{
 const job=jobFor(trade),{follow,services}=trades[trade],kept=follow??device,thing=kept.name.toLocaleLowerCase('fr-FR'),vowel=/^[aeéiouh]/i;
 return {...job,this:(job.e?'cette ':'ce ')+job.name,your:(job.e&&!vowel.test(job.name)?'ta ':'ton ')+job.name,
  thing,things:kept.module,athing:'un '+thing,thething:(vowel.test(thing)?'l’':'le ')+thing,follow:kept.care,due:kept.due,mark:kept.label,serial:kept.serial,history:kept.history,service:services[0].label};
}
export const holes=/\{(\w+)\}/g;
export function fill(text:string,trade:Trade){
 const list=wordsOf(trade);
 return spaced(text.replace(holes,(whole,key:string)=>{
  const low=key[0].toLowerCase()+key.slice(1),word=list[low];
  return word===undefined?whole:low===key?word:cap(word);
 }));
}
// Le module d'une explication, quand l'entreprise l'a masqué ou que son métier ne l'a pas. « gone » : ce métier ne l'a jamais.
// « photos » : cet espace a des photos. L'aide n'en promet pas tant que leur rangement n'est pas ouvert.
// « closed » : le module est là, mais pas pour ce rôle.
// Ce qui dépend d'un service branché ou non. Vrai tout seul veut dire « avec des photos ».
export type Opened=boolean|{photos?:boolean;cashier?:boolean;services?:readonly string[]};
export function moduleState(topic:Pick<Topic,'module'|'photos'|'cashier'|'service'|'serviced'>,company?:Company,opened:Opened=false,role=alone.role):'on'|'off'|'gone'|'closed'{
 const {photos=false,cashier=false,services=[]}=typeof opened==='object'?opened:{photos:opened};
 if(topic.service&&!services.includes(topic.service)||topic.serviced&&!services.length)return 'gone';
 if(topic.photos!==undefined&&topic.photos!==photos||topic.cashier!==undefined&&topic.cashier!==cashier)return 'gone';
 if(!topic.module||!company)return 'on';
 if(topic.module==='devices'&&!trades[company.trade].follow)return 'gone';
 return !activeModules(company).includes(topic.module)?'off':mayOpen(role,topic.module)?'on':'closed';
}
// Les gestes qu'un rôle ne fait pas, d'après le nom de leur explication ou de leur guide. L'aide ne les propose pas, et dit pourquoi à qui les cherche.
const locks:[RegExp,(role:string)=>boolean][]=[
 [/^(settings\.(company|modules)|company\.|logo\.|modules\.|trade\.|rate\.(new|prices|save|remove|suggested|label|price|minutes|place)|prices|travel\.|stages\.|take\.|branches\.)/,role=>may(role,'profile')],
 [/^(issuer|draft\.|issue\.|bill(\.(prepare|rebate|credit|chase|copy|reason|check|reverse))?$|buyer\.|rebate|pay(\.|$)|collect|deposit\.|correct|undo\.|archive\.save|entry\.correct|quote\.collect)/,role=>may(role,'money')],
 [/^(backup|restore\.|handover\.|closing\.)/,role=>may(role,'backup')],[/^plan\./,role=>may(role,'plan')],[/^team\.(invite|line|cancel|role|rights|name|mail|branch|cost|save|send|remove)/,role=>may(role,'team')],
 [/^(leave\.(who|yes|no)|job\.(who|branch)|task\.who|history\.)/,role=>may(role,'everything')],
 [/^(new\.person|person|import|clients\.import|client\.(new|save|follow|prospect|origin|tags|quiet)|contact\.edit)/,role=>mayWrite(role,'person')],
 [/^(new\.quote|quote$|send$|agree|quote\.(new|edit|agree|send|copy|refused|dropped|remove|reopen|plan)|line\.|training)/,role=>mayWrite(role,'quote')],
 [/^(new\.expense|expense$)/,role=>mayWrite(role,'expense')],[/^(new\.visit|visit|finish|job\.(plan|start|finish|edit|copy))/,role=>mayWrite(role,'visit')],[/^(new\.task|task$)/,role=>mayWrite(role,'task')]
];
export const shut=(id:string,role=alone.role)=>locks.some(([name,open])=>name.test(id)&&!open(role));

// Cet espace a des photos. Sans réseau, c'est la journée gardée qui le dit.
const pictured=({work,facts}:Pick<Scene,'work'|'facts'>)=>!!work?.photos||facts.camera===true;
export const openedIn=(scene:Pick<Scene,'work'|'facts'>):Opened=>({photos:pictured(scene),cashier:!!scene.work?.cashier,services:Object.keys(scene.work?.services??{})});

// La recherche. Elle part des mots de l'artisan : sans accents, avec des fautes, l'apostrophe oubliée ou le pluriel de travers.
const plain=(text:string)=>text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,' ').trim();
const root=(word:string)=>{const one=word.length>3?word.replace(/[sx]$/,''):word;return one.length>3?one.replace(/(ement|ee|er|ez|e)$/,''):one};
// Trop courants pour choisir une réponse.
const common=new Set('je j ai as a on nous vous tu il elle ils me m moi te t se s le la les l un une des de du d au aux en et ou mon ma mes ton ta tes son sa ses ce cet cette ces c ca cela qu que qui quoi est es suis sont etait ete etre avoir avait faire fais fait veux veut voudrais voudrai peux peut peu dois pas ne n encore comment pour sur dans avec par y si quand alors bien tres tout toute tous toutes arwetowa burodepoche appli application'.split(' '));
export function rootsOf(text:string){
 const all=plain(text).split(' ').filter(Boolean);
 const kept=all.filter(word=>!common.has(word)&&!(/^(j|l|d|c|m|t|s|n|qu)[aeiouyh]/.test(word)&&common.has(word.replace(/^(qu|.)/,''))));
 return (kept.length?kept:all).map(root);
}
// Une faute compte dans un mot assez long : une lettre oubliée, ajoutée, changée ou inversée avec sa voisine.
export function mistakes(a:string,b:string,most:number){
 if(Math.abs(a.length-b.length)>most)return most+1;
 let before:number[]=[],row=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){
  const next=[i];
  for(let j=1;j<=b.length;j++){
   next[j]=Math.min(row[j]+1,next[j-1]+1,row[j-1]+Number(a[i-1]!==b[j-1]));
   if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])next[j]=Math.min(next[j],before[j-2]+1);
  }
  before=row;row=next;
 }
 return row[b.length];
}
function near(typed:string,known:string){
 if(typed===known)return 1;
 const short=Math.min(typed.length,known.length);
 if((short>3||short===3&&Math.abs(typed.length-known.length)===1)&&(typed.startsWith(known)||known.startsWith(typed)))return .8;
 const allowed=short<4?0:short<7?1:2;
 if(allowed&&mistakes(typed,known,allowed)<=allowed)return .75;
 // « largent » : l'apostrophe a sauté.
 const bare=typed.replace(/^(qu|[ldjmtsnc])(?=[aeiouyh])/,'');
 return bare!==typed&&bare.length>3?(bare===known?.95:bare.length>4&&mistakes(bare,known,1)<=1?.7:0):0;
}
// Ce qui se cherche : les explications, et les moments de doute.
export type Library=Record<string,Pick<Topic,'title'|'ask'|'says'|'module'|'photos'|'cashier'|'service'|'serviced'>>;
export function searcher(topics:Library,trade:Trade){
 const list=Object.entries(topics).map(([id,{title,ask,says=[]}])=>({id,lines:[title,ask??'',...says].map((line,i)=>{const text=fill(line,trade),whole=plain(text);return {own:i<2,whole,roots:[...new Set(rootsOf(text))],words:new Set(whole.split(' '))}}).filter(({whole})=>whole)}));
 const seen=new Map<string,number>();
 for(const {lines} of list)for(const word of new Set(lines.flatMap(line=>line.roots)))seen.set(word,(seen.get(word)??0)+1);
 const weight=(word:string)=>Math.log(1+list.length/(seen.get(word)??list.length));
 // Les réponses les plus proches d'abord. Aucune ne sort quand rien ne ressemble vraiment : l'aide n'invente pas.
 return (query:string,company?:Company,opened:Opened=false,most=4)=>{
  const typed=[...new Set(rootsOf(query))],said=plain(query),whole=said.split(' ');
  if(typed.join('').length<2)return [];
  const known=[...seen.keys()],best=typed.map(word=>{
   // Un mot connu garde son poids : une variante plus rare ne passe pas devant lui.
   const matches=new Map(known.map(k=>[k,near(word,k)] as const).filter(([,n])=>n>0));
   return {matches,worth:seen.has(word)?weight(word):matches.size?Math.max(...[...matches].map(([k,n])=>weight(k)*n)):1};
  });
  const asked=best.reduce((n,b)=>n+b.worth,0);
  return list.map(({id,lines})=>{
   const score=Math.max(...lines.map(({own,whole:name,roots:line,words},i)=>{
    const met=best.reduce((n,{matches,worth})=>n+Math.max(0,...line.map(word=>matches.get(word)??0))*worth,0);
    // À égalité, le nom exact, puis la phrase la plus proche mot pour mot, puis le titre : « faire une facture » n'est pas « mes factures ».
    return met/asked*.7+Math.min(1,met/line.reduce((n,word)=>n+weight(word),0))*.3+whole.filter(word=>words.has(word)).length/whole.length*.03+(name===said?own?.05:.04:i?0:.005);
   }));
   return {id,score};
  }).filter(({id,score})=>score>=.5&&moduleState(topics[id],company,opened)!=='gone')
   .sort((a,b)=>b.score-a.score).slice(0,most).map(({id})=>id);
 };
}

// Un guide avance quand l'application montre que le geste a réussi. Une erreur ne fait jamais avancer.
// « touched » : l'artisan a changé la case de cette étape. « busy » : il est encore dedans.
export type Sight={touched:boolean;filled:(id:string)=>boolean;shown:(id:string)=>boolean;busy:(ids:string[])=>boolean};
export type Step={
 // Plusieurs gestes d'une même partie comptent pour une seule étape.
 part?:string;
 at:(scene:Scene)=>boolean;target:string|string[];say:Said;
 // Le critère de réussite. Sans critère, c'est une étape à regarder : « Suite » la termine.
 done?:(scene:Scene,sight:Sight)=>boolean;
 // Un enregistrement ne compte que si le serveur l'a confirmé : la sorte de fiche, de facture ou de règlement attendue.
 // Il se voit quand la fenêtre se referme, sauf si elle reste ouverte : « stays ».
 saves?:Confirmed['kind']|Confirmed['kind'][];stays?:boolean;
 // Une case à écrire attend que l'artisan en sorte. Une case facultative se passe. « wait » : l'artisan dit lui-même qu'il a fini, comme pour une signature.
 write?:boolean;optional?:boolean;wait?:boolean;skip?:(scene:Scene,sight:Sight)=>boolean;
 // La fenêtre où cette étape se fait, quand le début du guide n'y mène plus.
 open?:(scene:Scene)=>Panel|null;
 missing?:string;topic?:string;
};
export type Next={label:string;guide?:string;topic?:string;run?:'again'|'own'|'quit';when?:(scene:Scene)=>boolean};
export type Guide={title:string;module?:ModuleId;start:Move|Move[];steps:Step[];end:{say:Said;next?:Next[]}};
// « panel » et « seen » : la fenêtre ouverte, et la dernière écriture confirmée quand elle s'est ouverte. Une écriture faite ailleurs ne prouve rien.
// « panel » est absent tant que le guide n'a pas encore regardé l'écran.
export type Running={id:string;at:number;kept:number[];panel?:Panel|null;seen?:Confirmed|null;held?:boolean;lost?:boolean;over?:boolean};
export const targetsOf=({target}:Step)=>Array.isArray(target)?target:[target];
export function settle({steps}:Pick<Guide,'steps'>,run:Running,scene:Scene,sight:Sight):Running{
 const {panel}=scene,now=scene.work?.confirmed??null,watched=run.panel!==undefined&&!run.lost,news=watched&&now!==run.seen?now?.kind:undefined;
 // La preuve compte une fois la fenêtre refermée : avant, l'application peut encore enregistrer la suite.
 const proved=(step:Step)=>!!news&&!!step.saves&&[step.saves].flat().includes(news)&&(!!step.stays||!step.at(scene));
 const met=(step:Step)=>step.saves?proved(step):step.done?.(scene,sight)??false,skipped=(step:Step)=>step.skip?.(scene,sight)??false;
 // Une étape à regarder, ou facultative, n'arrête pas celui qui va plus vite que le guide.
 const free=(step:Step)=>!!step.optional||!step.done&&!step.saves||skipped(step)||met(step);
 const rest=(more:Pick<Running,'at'>&Partial<Running>):Running=>({...run,held:false,lost:false,panel,seen:panel===run.panel&&!more.lost?run.seen:now,...more});
 for(let at=run.at;at<steps.length;at++){
  const step=steps[at],same=at===run.at,ok=met(step);
  if(skipped(step))continue;
  if(step.at(scene)){
   const left=!sight.busy(targetsOf(step));
   // Le geste vient d'être fait, ou l'était déjà avant d'arriver ici. Après « Retour », il faut le refaire ou toucher « Suite ».
   if(ok&&(!same||!step.wait&&(step.optional?sight.touched&&left:(!step.write||left)&&(!run.held||sight.touched))))continue;
   return rest({at,held:same&&run.held});
  }
  if(ok)continue;
  // Il a enregistré sans attendre la consigne, ou il est déjà plus loin.
  const kept=steps.findIndex((s,i)=>i>at&&proved(s));
  if(kept>0){at=kept;continue}
  const ahead=steps.findIndex((s,i)=>i>at&&s.at(scene)&&steps.slice(at,i).every(free));
  if(ahead>0){at=ahead-1;continue}
  // La dernière fenêtre du guide est refermée : tout y était à lire, rien n'y manque.
  if(same&&watched&&steps.slice(at).every(free))break;
  // L'écran n'est plus celui du guide : il reprend au dernier geste qui se fait encore ici, sinon il attend.
  const there=step.open?.(scene),back=there&&there.type!==scene.panel?.type?-1:steps.findLastIndex((s,i)=>i<at&&s.at(scene)&&!skipped(s)&&!met(s));
  return back<0?rest({at,lost:true}):rest({at:back});
 }
 return rest({at:steps.length,over:true});
}
// Un guide commence ici si son premier geste s'y voit, ou si cet écran est le sien : il dit alors ce qui manque. Sinon, sa page s'ouvre d'abord.
export const startsHere=({steps}:Pick<Guide,'steps'>,run:Running,sight:Sight,own=false)=>!run.lost&&(!!run.over||own||targetsOf(steps[run.at]).some(sight.shown));
// « kept » : les étapes utiles au départ. Leur nombre reste le même jusqu'à la fin.
export const begin=(id:string,{steps}:Pick<Guide,'steps'>,scene:Scene,sight:Sight):Running=>({id,at:0,kept:steps.flatMap((step,i)=>step.skip?.(scene,sight)?[]:[i])});
// « Suite » : la prochaine étape qui reste à faire. Après la dernière, le guide est fini.
export const onward=(guide:Pick<Guide,'steps'>,run:Running,scene:Scene,sight:Sight)=>settle(guide,{...run,at:run.at+1,held:false},scene,sight);
// Un guide repris après une pause ne compte pas ce qui s'est enregistré sans lui.
export const resume=(run:Running):Running=>({...run,held:false,panel:undefined});
export function progress({steps}:Pick<Guide,'steps'>,{at,kept}:Running){
 const list=[...new Set([...kept,at])].sort((a,b)=>a-b).filter(i=>i<steps.length),parts=[...new Set(list.map(i=>steps[i].part??i))],mine=steps[at]?.part??at;
 return {step:parts.indexOf(mine)+1,total:parts.length,part:steps[at]?.part??''};
}
// L'étape d'avant qui se fait sur le même écran, ou -1.
export const previous=({steps}:Pick<Guide,'steps'>,{at}:Running,scene:Scene,sight:Sight)=>steps.findLastIndex((step,i)=>i<at&&step.at(scene)&&!step.skip?.(scene,sight));

// Ce que montre la fenêtre d'aide. Chaque vue s'ajoute à la précédente : « Retour » y revient.
export type Look={view:'main'|'list'|'find'|'doubt'|'lost'|'stuck'|'mistake'|'after'}|{view:'topic',id:string}|{view:'leave',then:Aim};
// Une chose à montrer, un guide à suivre ou une fenêtre à rouvrir, une fois sur le bon écran.
export type Aim={show?:string;guide?:string;move?:Move;open?:Panel};
export type Mark={id:string};
