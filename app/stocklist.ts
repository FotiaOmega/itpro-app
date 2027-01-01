import {cells,decode,FileError,plain} from './importing';
import {newRow} from './kinds';
import type {Entry,Store} from './model';
import type {Article} from './stock';

// Un tableau d'articles, lu sur l'appareil. Il ne fait que proposer : rien ne s'enregistre avant « Ajouter ».
// Ce qui ne se lit pas ne se devine pas : la case reste vide, et le texte du tableau va dans les notes de l'article.
export const articleLimit=2000;
type Col='label'|'ref'|'code'|'supplier'|'unit'|'buy'|'sell'|'low'|'target'|'qty'|'notes';
// Les titres d'un tableur français, d'un fournisseur ou d'un autre logiciel, sans accents ni majuscules. L'ordre compte : « Code article » est une référence, « Code-barres » n'en est pas une.
// « Prix » tout court n'y est pas : achat ou vente, le fichier ne le dit pas.
const titles:[Col,RegExp][]=[
 ['code',/^(code (a )?barres?|codebarres?|ean( 13| 8)?|gencod|gtin|barcode|upc)\b/],
 ['ref',/^(ref|reference|sku|code|code (article|produit|interne)|n article|numero d article)( (fournisseur|article|produit|interne))?$/],
 ['supplier',/^(fournisseur|supplier|vendor)( habituel)?$/],
 ['unit',/^(unite|unites|unit|u)( de (mesure|vente))?$/],
 ['buy',/^(prix (d )?achat|prix de revient|p ?a|pu achat|achat|cout|tarif (d )?achat|prix net|purchase price|cost)( (ht|unitaire|unitaire ht|eur|ht eur))?$/],
 ['sell',/^(prix (de )?vente|p ?v|pu vente|vente|prix (public|client)|tarif (de )?vente|sale price)( (ht|ttc|unitaire|eur|ttc eur|ht eur))?$/],
 ['target',/^(stock (maxi?|maximum|ideal|souhaite)|quantite souhaitee|qte souhaitee|maxi?|maximum)$/],
 ['low',/^(stock (mini?|minimum|d alerte|de securite)|seuil( d alerte| mini)?|mini?|minimum|alerte|prevenir a moins de)$/],
 ['qty',/^(quantite|qte|qt|stock|qty|quantity)( (en stock|actuelle?|reelle?|disponible|physique|depot))?$|^(en stock|disponible)$/],
 ['label',/^(nom|designation|libelle|article|produit|intitule|name|item)( (de l )?(article|produit))?$|^description( article)?$/],
 ['notes',/^(notes?|commentaires?|remarques?|observations?)$/]
];
const colOf=(title:string):Col|''=>{const t=plain(title);return titles.find(([,words])=>words.test(t))?.[0]??''};
// « 12,50 € », « 1 234,5 », « 1.234,56 » et « 0.99 ». Le dernier signe sépare les décimales. Vide, négatif ou trop précis : NaN.
function decimal(text:string){
 const s=text.replace(/[\s\u00a0\u202f€]|eur(os?)?$/gi,''),at=Math.max(s.lastIndexOf(','),s.lastIndexOf('.'));
 const n=at<0?s:s.slice(0,at).replace(/[.,]/g,'')+'.'+s.slice(at+1);
 return /^\d+(\.\d{0,2}0*)?$/.test(n)?Number(n):NaN;
}
const names:Record<string,Article['unit']>={u:'u',un:'u',unite:'u',unites:'u',piece:'u',pieces:'u',pce:'u',pcs:'u',pc:'u',p:'u',m:'m',ml:'m',metre:'m',metres:'m','metre lineaire':'m',m2:'m2','m 2':'m2','metre carre':'m2',m3:'m3','m 3':'m3','metre cube':'m3',
 kg:'kg',kilo:'kg',kilos:'kg',l:'l',litre:'l',litres:'l',boite:'boite',boites:'boite',bte:'boite',lot:'lot',lots:'lot'};
const unitOf=(text:string)=>names[plain(text.replace(/²/g,'2').replace(/³/g,'3'))];
// « supplier » : le nom écrit dans le tableau. « twin » : pourquoi c'est sans doute un article déjà connu. « odd » : une case n'a pas pu se lire.
export type Found={item:Article;qty:number;supplier:string;twin:string;odd:boolean};
export type Reading={found:Found[];unnamed:number;ignored:string[]};
const same=(s:string)=>plain(s.slice(0,80)),most=(s:string,max:number)=>s.replace(/\s+/g,' ').trim().slice(0,max);

// Un tableur enlève les zéros du début d'un code-barres : deux codes se comparent sans eux. Il peut aussi l'écrire « 3,24506E+12 », et ses chiffres sont alors perdus.
const codeKey=(s:string)=>{const key=s.trim().toLowerCase();return /^\d{8,}$/.test(key)?key.replace(/^0+/,''):key},shortened=/^\d([.,]\d+)?e\+?\d+$/i;

export function readArticles(bytes:Uint8Array,rows:Store):Reading{
 const text=decode(bytes);
 if(text.includes('\0'))throw new FileError('Ce fichier n’est pas un tableau CSV. Ouvre-le dans ton tableur, puis enregistre-le au format CSV.');
 // Le bon séparateur et la bonne ligne de titres font reconnaître le plus de colonnes. Un titre peut les précéder.
 let best={sign:';',at:-1,score:0};
 for(const sign of [';','\t',',','|'])cells(text.slice(0,20_000),sign).rows.slice(0,10).forEach((row,at)=>{
  const cols=row.map(colOf),score=new Set(cols.filter(Boolean)).size;
  if(cols.includes('label')&&score>best.score)best={sign,at,score};
 });
 if(best.at<0)throw new FileError('Aucune colonne «\u00a0Nom\u00a0» ou «\u00a0Désignation\u00a0» dans ce fichier. Ajoute ce titre en haut de la colonne des articles, puis choisis-le de nouveau.');
 const {rows:lines,open}=cells(text,best.sign),head=lines[best.at],seen=new Set<Col>();
 if(open)throw new FileError('Un guillemet n’est pas refermé dans ce fichier. Enregistre-le de nouveau au format CSV.');
 // Deux colonnes du même genre : la première compte, l'autre va dans les notes.
 const cols=head.map(title=>{const col=colOf(title);if(!col||seen.has(col))return '';seen.add(col);return col});
 const body=lines.slice(best.at+1).filter(row=>row.some(cell=>cell.trim()));
 if(body.length>articleLimit)throw new FileError('Ce fichier contient plus de 2\u202f000 articles. Coupe-le en plusieurs fichiers.');
 const byCode=new Map<string,string>(),byRef=new Map<string,string>(),byName=new Map<string,string>();
 const learn=(item:Pick<Article,'label'|'ref'|'code'>,reason:string)=>{for(const [map,key] of [[byCode,codeKey(item.code)],[byRef,codeKey(item.ref)],[byName,same(item.label)]] as const)if(key&&!map.has(key))map.set(key,reason)};
 for(const item of rows.more.item)learn(item,'Déjà sur la fiche «\u00a0'+item.label+'\u00a0»');
 const found:Found[]=[];let unnamed=0;
 for(const row of body){
  const cell=(col:Col)=>{const i=cols.indexOf(col);return i<0?'':(row[i]??'').trim()},label=most(cell('label'),120),left:string[]=[];
  if(!label){unnamed++;continue}
  let odd=false;
  const aside=(col:Col)=>{left.push(most(head[cols.indexOf(col)],60)+'\u00a0: '+most(cell(col),120))};
  // Un nombre qui ne se lit pas, ou que la fiche refuserait, reste écrit dans les notes.
  const count=(col:Col,max:number,scale=1)=>{const typed=cell(col);if(!typed)return 0;const n=decimal(typed);if(Number.isFinite(n)&&Math.round(n*scale)<=max)return scale===1?n:Math.round(n*scale);odd=true;aside(col);return 0};
  const unit=cell('unit')?unitOf(cell('unit')):'u';
  if(!unit){odd=true;aside('unit')}
  const lost=shortened.test(cell('code'));
  if(lost){odd=true;aside('code')}
  const qty=count('qty',99999),buy=count('buy',99999999,100),sell=count('sell',99999999,100),low=count('low',99999);
  let target=count('target',99999);
  // Une quantité souhaitée sous le seuil serait refusée : elle reste à relire.
  if(target&&target<low){odd=true;aside('target');target=0}
  head.forEach((title,i)=>{if(!cols[i]&&title.trim()&&row[i]?.trim())left.push(most(title,60)+'\u00a0: '+most(row[i],120))});
  const item=newRow('item',{label,ref:most(cell('ref'),60),code:lost?'':most(cell('code'),60),unit:unit??'u',buy,sell,low,target,notes:[cell('notes'),...left].filter(Boolean).join('\n').slice(0,1000)});
  const twin=byCode.get(codeKey(item.code))??byRef.get(codeKey(item.ref))??(item.ref||item.code?undefined:byName.get(same(label)))??'';
  found.push({item,qty,supplier:most(cell('supplier'),120),twin,odd});
  learn(item,twin||'Même article que «\u00a0'+label+'\u00a0», plus haut dans ce fichier');
 }
 if(!found.length)throw new FileError('Aucun article n’a de nom dans ce fichier.');
 return {found,unnamed,ignored:[]};
}
// Les envois : quatre-vingts fiches au plus chacun, entiers ou rien. Un article part avec sa quantité, et un fournisseur nouveau avant eux, une seule fois.
// La quantité de départ est une correction, pas un achat : elle ne change ni les dépenses, ni le prix moyen payé.
export function parcels(rows:Store,found:Found[],{day,spotId}:{day:string;spotId:string},most=80):Entry[][]{
 const firms=new Map(rows.more.supplier.map(s=>[same(s.label),s.id])),sent:Entry[][]=[[]];
 const add=(group:Entry[])=>{if(sent.at(-1)!.length+group.length>most)sent.push([]);sent.at(-1)!.push(...group)};
 for(const {supplier} of found)if(same(supplier)&&!firms.has(same(supplier))){const firm=newRow('supplier',{label:supplier});firms.set(same(supplier),firm.id);add([firm])}
 for(const {item,qty,supplier} of found)add([{...item,supplierId:firms.get(same(supplier))??''},...(qty?[newRow('move',{itemId:item.id,why:'plus',qty,date:day,spotId,notes:'Quantité de départ, reprise d’un tableau'})]:[])]);
 return sent.filter(group=>group.length);
}
