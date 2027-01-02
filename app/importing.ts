import {nameWords,phoneKey} from './activity';
import {newPerson,personSchema,type Person} from './model';
import {excludedText} from './retention';

// Reprendre ses clients d'un fichier. Tout se lit sur l'appareil : rien ici n'enregistre, ni n'envoie.
export const fileLimit=32_000_000,contactLimit=5000;
// Son message dit à l'artisan quoi faire.
export class FileError extends Error {}
// « twin » : la raison de croire à un doublon, vide pour un nouveau client.
type Found={person:Person;twin:string};
// « unsure » : les contacts dont le fichier ne dit pas s'ils sont professionnels. « ignored » : ce que le fichier contient et que la fiche client n'a pas.
export type Reading={kind:'csv'|'vcard';found:Found[];unnamed:number;erased:number;unsure:number;ignored:string[]};
type Place={street:string;city:string};
// Un contact tel que le fichier le donne : ses noms, puis ses sociétés, le principal d'abord. « pro » est à null quand le fichier ne le dit pas.
type Raw={names:string[];firms:string[];pro:boolean|null;phones:string[];emails:string[];places:Place[];notes:string[];extra:string[];id:string};

// --- Du fichier au texte ---

export function decode(bytes:Uint8Array){
 const begins=(...signs:number[])=>signs.every((n,i)=>bytes[i]===n);
 // Un classeur récent est un dossier compressé. Un ancien classeur Excel a sa propre marque.
 if(begins(0x50,0x4b,3,4)||begins(0xd0,0xcf,0x11,0xe0))throw new FileError('C’est un classeur ou un dossier compressé. Ouvre-le, enregistre le tableau au format CSV, puis choisis ce nouveau fichier.');
 if(begins(0xff,0xfe))return new TextDecoder('utf-16le').decode(bytes);
 if(begins(0xfe,0xff))return new TextDecoder('utf-16be').decode(bytes);
 try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
 catch{
  // Excel écrit parfois les accents à l'ancienne, et pas de la même façon sous Windows et sur Mac : é, è, à, ê et ç le trahissent.
  const count=(signs:number[])=>bytes.reduce((n,b)=>n+Number(signs.includes(b)),0);
  return new TextDecoder(count([0x8e,0x8f,0x88,0x90,0x8d])>count([0xe9,0xe8,0xe0,0xea,0xe7])?'macintosh':'windows-1252').decode(bytes);
 }
}
// Sans signe invisible ni espaces en trop. Les retours à la ligne restent.
const tidy=(s:string)=>s.replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'').replace(/[^\S\n]+/g,' ').replace(/ ?\n ?/g,'\n').trim();
const oneLine=(s:string)=>tidy(s).replace(/,?\n+/g,', ');
// Un texte trop long pour la fiche se coupe, et ça se voit.
const cut=(s:string,max:number)=>s.length>max?s.slice(0,max-1).replace(/[\ud800-\udbff]$/,'').trimEnd()+'…':s;

// --- D'un contact à une fiche ---

const digits=(s:string)=>s.replace(/\D/g,'');
// Au-delà, une case de téléphone ou d'e-mail est abîmée : la lire en entier figerait la page.
const limit=1000;
// Un numéro que la fiche accepte, ou un texte vide s'il ne se lit pas.
function telephone(text:string){
 // « 6,12E+08 » : le tableur a remplacé le numéro par un calcul, ses chiffres sont perdus.
 if(/\de\+?\d/i.test(text))return '';
 const run=text.match(/[0-9+(][0-9+ ().-]*/g)?.find(part=>digits(part).length>=6)??'';
 const value=run.replace(/^((?:\+|00)33)[ .]*\(0\) */,'$1 ').replace(/[ (.-]+$/,'');
 if(!value||value.length>35||digits(value).length>15)return '';
 // Un tableur enlève aussi le zéro du début, ou le « + ».
 return /^[1-9]\d{8}$/.test(value)?'0'+value:/^33[1-9]\d{8}$/.test(value)?'+'+value:value;
}
// Deux numéros dans une case se séparent. « 06/12/34/56/78 » n'en est qu'un.
function numbers(cell:string){
 const text=cell.slice(0,limit),parts=text.split(/:::|[;,/\n]| - |\bou\b|\bet\b/i).filter(part=>/\d/.test(part));
 return parts.filter(part=>digits(part).length>=8).length>1?parts:[text.replace(/\//g,' ')];
}
const validEmail=(s:string)=>s.includes('@')&&personSchema.shape.email.safeParse(s).success;
// Beaucoup de tableaux et de téléphones gardent toute l'adresse dans une case : la ville se retrouve grâce au code postal.
const french=/^(fr|fra|france)$/i;
function place(street:string,city:string,country=''):Place{
 const abroad=french.test(country)?'':country;
 let line=cut(oneLine(street),400),town=oneLine(city);
 const whole=town?null:/^(?:(.+)[ ,]+)?(\d{5} [^\d ].*)$/.exec(line.replace(/[ ,]+france$/i,''));
 if(whole){line=whole[1]??'';town=whole[2]}
 // « 12 rue des Lilas 68100 Mulhouse » à côté d'une colonne « Ville » : la ville ne s'écrit qu'une fois.
 else if(town&&line.toLowerCase().endsWith(town.toLowerCase()))line=line.slice(0,-town.length);
 return {street:line.replace(/[ ,]+$/,''),city:[town,abroad].filter(Boolean).join(', ')};
}
const unique=<T>(list:T[],key:(item:T)=>string)=>list.filter((item,i)=>list.findIndex(other=>key(other)===key(item))===i);
// Une ligne des notes, au singulier ou au pluriel. Rien quand il n'y a rien à dire.
const note=(single:string,many:string,list:string[],sign=', ')=>list.length?[(list.length>1?many:single)+'\u00a0: '+list.join(sign)]:[];
// « DURAND Camille » et « Mme Camille Durand » portent le même nom.
const titles=new Set(['m','mr','mme','mlle','monsieur','madame','mademoiselle','et']);
const sameName=(name:string)=>nameWords(name).filter(word=>!titles.has(word)).sort().join(' ');
// Ce qui fait reconnaître un client déjà là : la même règle que l'avertissement de sa fiche, « similarClient ».
const keysOf=(phones:string[],emails:string[])=>[...phones.map(phoneKey).filter(key=>key.length>=8),...emails.map(mail=>mail.trim().toLowerCase()).filter(mail=>mail.includes('@'))];
// Une société à côté d'un nom peut n'être que son employeur : sans autre indice, le client est un particulier, et son devis garde les mentions qui le protègent.
const isFirm=({names:[own],firms:[firm],pro}:Raw)=>pro??((!!firm&&sameName(own??'')===sameName(firm))||/(^|\s)(sarl|eurl|sasu?|snc|scop|gmbh)(\s|$)/i.test(own??firm)||null);
function personOf(raw:Raw,pro:boolean):{person:Person;keys:string[]}{
 const name=(pro&&raw.firms[0])||raw.names[0]||raw.firms[0],others=(list:string[])=>list.filter(other=>sameName(other)!==sameName(name));
 // Le portable d'abord : c'est le numéro qu'on appelle en route.
 const read=raw.phones.flatMap(numbers).map(text=>[text,telephone(text)]),mobile=(s:string)=>Number(/^0[67]/.test(phoneKey(s)));
 const phones=unique(read.map(([,value])=>value).filter(Boolean),phoneKey).sort((a,b)=>mobile(b)-mobile(a));
 const mails=raw.emails.map(cell=>cell.slice(0,limit)).map(text=>[text,text.split(/:::|[\s,;]+/).map(part=>part.replace(/^mailto:|[<>]/gi,'')).filter(validEmail)] as const);
 const emails=unique(mails.flatMap(([,valid])=>valid),s=>s.toLowerCase());
 const places=unique(raw.places.filter(p=>p.street||p.city),p=>nameWords(p.street+' '+p.city).join(' ')),main=places.find(p=>p.street&&p.city)??places[0];
 // Ce que la fiche n'a pas de case pour garder va dans les notes : rien ne se perd en silence.
 const notes=[...raw.notes.map(tidy),
  ...note('Contact','Contacts',others(raw.names)),...note('Société','Sociétés',others(raw.firms)),...raw.extra,
  ...note('Autre téléphone','Autres téléphones',phones.slice(1)),
  ...note('Téléphone à vérifier','Téléphones à vérifier',read.filter(([text,value])=>!value&&text.trim()).map(([text])=>oneLine(text))),
  ...note('Autre e-mail','Autres e-mails',emails.slice(1)),
  ...note('E-mail à vérifier','E-mails à vérifier',mails.filter(([text,valid])=>!valid.length&&text.trim()).map(([text])=>oneLine(text))),
  ...note('Autre adresse','Autres adresses',places.filter(p=>p!==main).map(p=>[p.street,p.city].filter(Boolean).join(', ')),' / ')].filter(Boolean).join('\n');
 return {keys:keysOf(phones,emails),person:{...newPerson(),name:cut(name,120),plan:pro?'Professionnel':'Particulier',phone:phones[0]??'',email:emails[0]??'',street:cut(main?.street??'',180),city:cut(main?.city??'',100),notes:cut(notes,1500)}};
}

// --- Un tableau CSV ---

export function cells(text:string,sign:string){
 const rows:string[][]=[];
 let row:string[]=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){
   if(c!=='"')cell+=c;
   else if(text[i+1]==='"'){cell+='"';i++}
   else quoted=false;
  }
  // Un guillemet n'ouvre une case qu'à son début. Ailleurs, c'est un signe comme un autre.
  else if(c==='"'&&!cell.trim()){quoted=true;cell=''}
  else if(c===sign){row.push(cell);cell=''}
  else if(c==='\n'||c==='\r'){
   if(c==='\r'&&text[i+1]==='\n')i++;
   rows.push([...row,cell]);row=[];cell='';
  }
  else cell+=c;
 }
 if(cell||row.length)rows.push([...row,cell]);
 return {rows,open:quoted};
}
type Kind='id'|'skip'|'email'|'phone'|'siret'|'vat'|'street'|'more'|'full'|'zip'|'city'|'country'|'civil'|'name'|'first'|'last'|'legal'|'company'|'type'|'note'|'';
// « CodePostal », « code_postal » et « Tel1 » se lisent comme « code postal » et « tel 1 ».
export const plain=(s:string)=>s.slice(0,80).replace(/(\p{Ll})(\p{Lu})/gu,'$1 $2').replace(/(\p{L})(\d)/gu,'$1 $2').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
// Les titres de colonnes d'un tableur français, de Google Contacts et d'Outlook. L'ordre compte : « Adresse e-mail » est un e-mail.
// Vide : une colonne que la fiche n'a pas, et que l'aperçu nomme. « skip » : un titre technique, qui n'apprend rien.
const columns:[Kind,RegExp][]=[
 ['id',/^(identifiant|id)$/],['skip',/(\d|mail|phone|telephone|address).* (label|type|display name)$|^(type|nom complet) de .*(messagerie|telephone)|\bphonetic\b|^(photo|file as)$/],
 ['',/\b(fax|telecopie|pager|site|website|web|internet)\b/],
 ['email',/\b(e ?mail|mail|courriel|messagerie)\b/],['phone',/\b(tel|telephone|phone|mobile|portable|gsm|fixe)\b/],
 ['siret',/\bsire[nt]\b/],['vat',/\b(n|numero|num|intra\w*)\b.*\btva\b|\btva\b.*\bintra/],
 ['city',/\b(code postal|cp|postal code|zip)\b.*\b(ville|city|commune)\b/],['zip',/\b(code postal|cp|postal code|zip|postcode)\b/],['country',/\b(pays|country)\b/],
 ['',/\b(region|departement|state|province|po box|boite postale)\b/],['city',/\b(ville|city|commune|localite|town)\b/],
 ['more',/\b(complement|extended)\b/],['full',/\bformatted\b/],['street',/\b(adresse|address|rue|street|voie)\b/],
 ['civil',/^(civilite|salutation)$/],
 ['name',/\bnom\b.*\b(prenoms?|raison sociale)\b|\b(prenoms?|raison sociale)\b.*\bnom\b/],['first',/\b(prenoms?|first name|given name)\b/],['last',/\b(nom de famille|last name|family name|surname)\b/],
 ['legal',/\braison sociale\b/],['',/\b(title|titre|fonction|poste|department|service)\b/],['company',/\b(societe|entreprise|organisation|organization|organisme|company|nom commercial|enseigne)\b/],
 ['type',/^(type|categorie)( (de |du )?(client|contact))?$/],['name',/^(nom|name|full name|display name|nom complet|nom affiche|(nom (du |de la |des )?)?(clients?|cliente|contact|tiers)|destinataire|intitule|interlocuteur)$/],
 ['note',/\b(notes?|commentaires?|remarques?|observations?|memo|description|infos?|informations?)\b/]
];
const own:Kind[]=['name','first','last'],naming:Kind[]=[...own,'legal','company'];
function kindsOf(titles:string[]):Kind[]{
 const kinds=titles.map(title=>{const p=plain(title);return p?columns.find(([,rule])=>rule.test(p))?.[0]??'':''});
 // « Nom » ou « Nom du contact », à côté de « Prénom », est un nom de famille.
 return kinds.includes('first')&&!kinds.includes('last')?kinds.map((k,i)=>k==='name'&&/^nom\b(?!.*(complet|affiche|prenom|raison))/.test(plain(titles[i]))?'last':k):kinds;
}
// Les colonnes d'une adresse se suivent. Une rue ou une ville de plus après une adresse complète en commence une autre.
type Columns=Partial<Record<Kind,number[]>>;
function addresses(kinds:Kind[]){
 const list:Columns[]=[];
 let ended=false;
 kinds.forEach((kind,i)=>{
  if(!['street','more','full','zip','city','country'].includes(kind))return;
  const last=list.at(-1),full=kind==='full'&&(last?.street||last?.city||last?.zip);
  if(!last||full||(kind==='street'?last.street&&ended:kind!=='more'&&last[kind])){list.push({});ended=false}
  const current=list.at(-1)!;
  (current[kind]??=[]).push(i);
  if(current.street&&(kind==='zip'||kind==='city'))ended=true;
 });
 return list;
}
const isPro=(text:string)=>{const p=plain(text);return /\b(particuliers?|physique|prive|b2c|individual)\b/.test(p)?false:/\b(pros?|professionnel(le)?s?|entreprise|societe|morale|b2b|business|company)\b/.test(p)?true:null};
// Un numéro, un code postal, une date ou une adresse e-mail : cette ligne est déjà un client, pas les titres du tableau.
const filled=(cell:string)=>cell.includes('@')||/^[\d\s+()./-]+$/.test(cell)&&digits(cell).length>4;
function table(text:string){
 // Le bon séparateur et la bonne ligne de titres sont ceux qui font reconnaître le plus de colonnes. Un titre peut les précéder.
 let best={sign:';',at:-1,score:0};
 for(const sign of [';','\t',',','|'])cells(text.slice(0,20_000),sign).rows.slice(0,10).forEach((row,at)=>{
  if(row.some(filled))return;
  const kinds=kindsOf(row),score=kinds.filter(k=>k&&k!=='skip').length;
  if(score>best.score&&kinds.some(k=>naming.includes(k)))best={sign,at,score};
 });
 if(!text.trim())return {raws:[],ignored:[]};
 if(best.at<0)throw new FileError('La première ligne du tableau nomme les colonnes\u00a0: Nom, Téléphone, E-mail, Adresse, Code postal, Ville. Ajoute-la dans ton tableur, puis choisis de nouveau ce fichier.');
 const {rows,open}=cells(text,best.sign);
 if(open)throw new FileError('Ce tableau est abîmé\u00a0: un guillemet ouvert n’est jamais refermé. Ouvre-le dans ton tableur, enregistre-le de nouveau au format CSV, puis choisis ce nouveau fichier.');
 const names=rows[best.at],lines=rows.slice(best.at+1).filter(row=>row.some(cell=>cell.trim()));
 // Une colonne « Type » qui ne dit jamais « particulier » ni « professionnel » parle d'autre chose.
 const kinds=kindsOf(names).map((kind,i)=>kind==='type'&&!lines.some(row=>isPro(row[i]??'')!==null)?'':kind),groups=addresses(kinds);
 // Beaucoup de logiciels écrivent tous leurs clients sous « Société » ou « Raison sociale » : sans une autre colonne de nom, elle ne dit rien du client.
 const telling=kinds.some(kind=>own.includes(kind));
 // Un tableur enlève le zéro de « 06000 ». Une majorité de codes à quatre chiffres le trahit : ailleurs, « 4001 » peut être un code suisse ou belge.
 const cropped=(zip:string)=>/^\d{4}$/.test(zip),zips=lines.flatMap(row=>kinds.flatMap((kind,i)=>kind==='zip'&&row[i]?.trim()?[row[i].trim()]:[])),short=zips.filter(cropped).length*2>zips.length;
 const raws=lines.map((row):Raw=>{
  // Une apostrophe protège un « + » ou un « = » dans les tableaux qu'Arwetowa exporte.
  const cell=(i:number)=>tidy(row[i]??'').replace(/^'(?=\s*[=+@-])/,''),at=(list:number[]=[])=>list.map(cell).filter(Boolean);
  const all=(kind:Kind)=>at(kinds.flatMap((k,i)=>k===kind?[i]:[])),first=all('first').join(' '),last=all('last').join(' '),civil=all('civil').find(text=>/^\p{L}/u.test(text))??'';
  // « Mme Durand » se lit mieux que « Durand » sur un devis. Avec un prénom, le nom suffit.
  const [main='',...more]=all('name'),person=[first||(last&&civil),last].filter(Boolean).join(' '),polite=main&&civil&&!person&&!main.toLowerCase().startsWith(civil.toLowerCase()+' ');
  const names=[polite?civil+' '+main:main,...more,person].filter(Boolean),legal=all('legal'),firms=[...legal,...all('company')];
  return {names,firms,pro:isPro(all('type')[0]??'')??(telling&&(legal.length||firms.length&&!names.length)?true:null),
   phones:all('phone'),emails:all('email'),notes:all('note'),id:all('id')[0]??'',
   extra:[...all('siret').map(s=>(digits(s).length===9?'SIREN':'SIRET')+'\u00a0: '+oneLine(s)),...all('vat').map(s=>'TVA\u00a0: '+oneLine(s))],
   places:groups.map(g=>{
    const country=at(g.country)[0]??'',street=[...at(g.street),...at(g.more)].join(', ');
    const zip=at(g.zip).map(code=>cropped(code)&&(country?french.test(country):short)?'0'+code:code),city=[...zip,...at(g.city)].join(' ');
    return place(street||(city?'':at(g.full).join(', ')),city,country);
   })};
 });
 return {raws,ignored:names.map(oneLine).filter((name,i)=>name&&!kinds[i]&&lines.some(row=>row[i]?.trim()))};
}

// --- Un fichier de contacts (vCard 2.1, 3.0 ou 4.0) ---

const heavy=/^(?:[\w-]+\.)?(?:photo|logo|sound|key)\b/i,printable=/^[^:]*quoted-printable[^:]*:/i;
// Les lignes de chaque fiche, une par information. Une fiche coupée par la fin du fichier est laissée de côté.
// Une information tient parfois sur des milliers de lignes : ses morceaux se recollent une seule fois, à la fin. Recollés à chaque ligne,
// tout le texte serait recopié à chaque fois. « head » : son début, jusqu'à ses deux-points. Lui seul dit ce qu'elle contient.
type Piece={head:string;parts:string[]};
const headMost=2000;
function add(p:Piece,more:string){
 if(!more)return;
 if(p.head.length<headMost&&!p.head.includes(':'))p.head=(p.head+more).slice(0,headMost);
 p.parts.push(more);
}
function cards(text:string){
 const list:string[][]=[];
 let current:Piece[]|null=null;
 for(const line of text.replace(/\r\n?/g,'\n').split('\n')){
  const last=current?.at(-1),end=last?.parts.at(-1)??'';
  if(/^begin:vcard\s*$/i.test(line))current=[];
  else if(/^end:vcard\s*$/i.test(line)){if(current)list.push(current.map(p=>p.parts.join('')));current=null}
  else if(!current)continue;
  else if(last&&end.endsWith('=')&&printable.test(last.head)){last.parts.pop();add(last,end.slice(0,-1));add(last,line)}
  // La photo est le plus gros du fichier, et ne sert à rien ici : ses lignes ne sont pas gardées.
  else if(last&&/^[ \t]/.test(line)){if(!heavy.test(last.head))add(last,line.slice(1))}
  else current.push({head:line.slice(0,headMost),parts:[line]});
 }
 return list;
}
// Les parties d'une valeur, séparées par des points-virgules. « \n », « \, » et « \; » reprennent leur sens.
function parts(value:string){
 const list=[''];
 for(let i=0;i<value.length;i++){
  const c=value[i];
  if(c==='\\'&&i+1<value.length){const next=value[++i];list[list.length-1]+=/n/i.test(next)?'\n':next}
  else if(c===';')list.push('');
  else list[list.length-1]+=c;
 }
 return list;
}
// Les vieux téléphones écrivent les accents « =C3=A9 ».
function readable(value:string,params:string){
 if(!/quoted-printable/i.test(params))return value;
 let decoder=new TextDecoder();
 try{decoder=new TextDecoder(/charset="?([\w-]+)/i.exec(params)?.[1]??'utf-8')}catch{/* jeu de caractères inconnu : l'UTF-8 reste le plus probable */}
 return value.replace(/(?:=[0-9a-f]{2})+/gi,run=>decoder.decode(Uint8Array.from(run.slice(1).split('='),hex=>parseInt(hex,16))));
}
// Ce qu'une fiche du téléphone contient, et que la fiche client n'a pas.
const absent:Record<string,string>={PHOTO:'photo',NICKNAME:'surnom',TITLE:'fonction',ROLE:'fonction',URL:'site',BDAY:'anniversaire',ANNIVERSARY:'anniversaire','X-ABDATE':'anniversaire',
 RELATED:'proches','X-ABRELATEDNAMES':'proches','X-SOCIALPROFILE':'réseaux sociaux',IMPP:'messagerie'};
const isFax=(params:string)=>/\b(fax|pager)\b/i.test(params);
function contacts(text:string){
 const ignored=new Set<string>();
 const raws=cards(text).flatMap((lines):Raw[]=>{
  const fields=lines.flatMap(line=>{
   const found=/^(?:[\w-]+\.)?([\w-]+)((?:;(?:"[^"]*"|[^":;])*)*):([\s\S]*)$/.exec(line),name=found?.[1].toUpperCase()??'';
   if(found?.[3]&&(absent[name]||name==='TEL'&&isFax(found[2])))ignored.add(absent[name]??'fax');
   return found&&!heavy.test(line)?[{name,params:found[2],values:parts(found[3]).map(part=>tidy(readable(part,found[2])))}]:[];
  });
  const all=(name:string)=>fields.filter(f=>f.name===name),whole=(name:string)=>all(name).map(f=>f.values.join(';')).filter(Boolean);
  const [family='',given='']=all('N')[0]?.values??[],kind=[...whole('KIND'),...whole('X-ADDRESSBOOKSERVER-KIND'),...whole('X-ABSHOWAS')].join(' ');
  // « Famille » ou « Clients » : un groupe du carnet n'est pas une personne.
  if(/\bgroup\b/i.test(kind))return [];
  return [{names:[whole('FN')[0]||[given,family].filter(Boolean).join(' ')],firms:[all('ORG')[0]?.values[0]??''],pro:/\b(org|company)\b/i.test(kind)?true:null,
   phones:all('TEL').filter(f=>!isFax(f.params)).map(f=>f.values.join(';').replace(/^tel:/i,'')),emails:whole('EMAIL'),notes:whole('NOTE'),extra:[],id:'',
   places:all('ADR').map(({values:[box='',more='',street='',city='',,zip='',country='']})=>place([street,more,box].filter(Boolean).join(', '),[zip,city].filter(Boolean).join(' '),country))}];
 });
 return {raws,ignored:[...ignored]};
}

// --- L'aperçu ---

// « business » : l'artisan dit que ses clients sont professionnels, quand le fichier n'en dit rien.
export function readContacts(bytes:Uint8Array,people:Person[],gone:string[]=[],business=false):Reading{
 const text=decode(bytes);
 if(text.includes('\0'))throw new FileError('Ce fichier n’est ni un tableau CSV, ni un fichier de contacts. Choisis un fichier .csv ou .vcf.');
 const kind=/^begin:vcard/im.test(text)?'vcard':'csv',{raws,ignored}=kind==='csv'?table(text):contacts(text);
 if(raws.length>contactLimit)throw new FileError('Ce fichier contient plus de 5\u202f000 contacts. Coupe-le en plusieurs fichiers.');
 // Même téléphone ou même e-mail : sans doute la même personne. Même nom : peut-être. L'artisan décide.
 const byContact=new Map<string,string>(),byName=new Map<string,string>();
 const learn=(map:Map<string,string>,keys:string[],reason:string)=>{for(const key of keys)if(key&&!map.has(key))map.set(key,reason)};
 function know(keys:string[],names:string[],contact:string,same:string){learn(byContact,keys,contact);learn(byName,names,same)}
 for(const p of people)know(keysOf([p.phone],[p.email]),[sameName(p.name)],'Déjà sur la fiche «\u00a0'+p.name+'\u00a0»','Même nom que la fiche «\u00a0'+p.name+'\u00a0»');
 const left=new Set(gone),found:Found[]=[];
 let unnamed=0,erased=0,unsure=0;
 const cards=raws.map(raw=>({...raw,names:raw.names.map(oneLine).filter(Boolean),firms:raw.firms.map(oneLine).filter(Boolean)}));
 // Un carnet d'adresses se lit par ordre alphabétique, comme sur le téléphone. Un tableau garde l'ordre de l'artisan.
 if(kind==='vcard')cards.sort((a,b)=>(a.names[0]??a.firms[0]??'').localeCompare(b.names[0]??b.firms[0]??'','fr'));
 for(const raw of cards){
  // Un client effacé ne revient pas, même par le tableau d'un ancien dossier.
  if(raw.id&&left.has(raw.id)){erased++;continue}
  if(!raw.names.length&&!raw.firms.length){unnamed++;continue}
  const pro=isFirm(raw);
  if(pro===null)unsure++;
  const {person,keys}=personOf(raw,pro??business);
  // Une fiche au nom de la société garde aussi le nom de son contact, qui peut avoir la sienne.
  const names=[person.name,...raw.names].map(sameName),twin=keys.map(key=>byContact.get(key)).find(Boolean)??names.map(name=>byName.get(name)).find(Boolean)??'',above='\u00a0», plus haut dans ce fichier';
  know(keys,names,'Même contact que «\u00a0'+person.name+above,'Même nom que «\u00a0'+person.name+above);
  found.push({person,twin});
 }
 if(!found.length)throw new FileError(erased?excludedText(erased):unnamed?'Aucun contact n’a de nom dans ce fichier.':'Aucun contact dans ce fichier.');
 return {kind,found,unnamed,erased,unsure,ignored};
}
