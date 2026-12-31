import type {Scene,ScreenHelp,Topic} from './help';
import {kindIds,kindOf,type KindId,type kinds} from './kinds';
import {cap} from './model';

// L'aide des fiches simples des modules. Chaque case a sa phrase ici, le reste se compose avec les mots de la fiche (« kinds.ts »).
// « page » : le bouton qui en ajoute une est sur la page du module. « says » : les mots avec lesquels l'artisan la cherche.
type Help<K extends KindId>={about:string;page?:true;says?:string[];fields:Partial<Record<keyof typeof kinds[K]['fields'],string>>};
export const kindHelp:{[K in KindId]:Help<K>}={
 deal:{about:'Une demande qui n’est pas encore signée. Tu notes ce que le client veut, combien cela peut rapporter et quand le relancer.',page:true,says:['prospect','opportunité','demande de travaux','nouveau contact'],fields:{
  label:'Dis en quelques mots ce que le client veut. Ce texte sera repris dans son devis.',
  amount:'Une estimation, pour savoir ce que tes demandes en cours peuvent rapporter. Laisse vide si tu ne sais pas encore.',
  next:'Le jour où tu veux rappeler ce client. L’accueil te le montre ce jour-là.',
  date:'Le jour où le client t’a contacté.',
  notes:'Ce qu’il faut savoir avant de le rappeler : son budget, ses contraintes, ce que tu as vu sur place.'}},
 exchange:{about:'Un appel, un message ou une visite, gardé sur la fiche du client. Tu retrouves ce qui s’est dit, même un an plus tard.',says:['noter un appel','conversation'],fields:{
  way:'Par quel moyen cet échange a eu lieu.',date:'Le jour de cet échange.',time:'L’heure, si elle compte. Tu peux laisser vide.',
  notes:'L’essentiel, avec ses mots. Écris seulement ce qui sert au travail : le client peut demander à lire ce que tu notes sur lui.'}},
 supplier:{about:'Un magasin ou un grossiste chez qui tu achètes. Ses coordonnées servent à préparer tes commandes.',says:['grossiste','négoce'],fields:{
  label:'Le nom sous lequel tu le connais.',contact:'La personne que tu appelles d’habitude.',phone:'Pour lui envoyer une commande par SMS.',mail:'Pour lui envoyer une commande par e-mail.',
  account:'Il est écrit sur ses factures. Arwetowa l’ajoute à tes commandes.',notes:'Ses horaires, tes conditions, ce qu’il livre ou non.'}},
 spot:{about:'Un endroit où tu ranges des pièces, en plus du dépôt : un camion, un garage, un second local.',fields:{label:'Un nom que toute l’équipe comprend.',notes:'L’adresse, ou ce qui s’y range.'}},
 item:{about:'Une pièce ou une fourniture que tu gardes en réserve. Sa fiche dit ce qu’il t’en reste et combien elle te coûte.',page:true,says:['ajouter une pièce','fourniture','créer un article'],fields:{
  label:'Le nom que tu reconnais dans une liste.',ref:'La référence du fabricant ou du fournisseur. Elle part avec tes commandes et sert à retrouver l’article.',
  code:'Les chiffres sous le code-barres. Un lecteur branché à l’ordinateur peut les écrire à ta place.',supplierId:'Celui à qui tu l’achètes d’habitude. Ses articles manquants vont dans la même commande.',
  unit:'Comment tu le comptes : à la pièce, au mètre, au litre.',buy:'Ce que tu le paies à l’unité. Il sert tant que tu n’as noté aucun achat.',sell:'Ce que tu le factures à l’unité. Il donne ta marge.',
  low:'En dessous de cette quantité, l’accueil te prévient. Mets 0 pour ne jamais être prévenu.',target:'Ce que tu veux avoir après une commande. Il donne la quantité à commander.',notes:'Ce qui aide à ne pas se tromper : la taille, la couleur, le modèle compatible.'}},
 move:{about:'Une entrée ou une sortie de stock. Le total se calcule tout seul à partir de ces lignes.',says:['sortir une pièce','entrée de stock','retour'],fields:{
  itemId:'L’article qui entre ou qui sort.',why:'Le motif dit si la quantité s’ajoute ou s’enlève.',qty:'Toujours un nombre positif. Le motif lui donne son sens.',date:'Le jour où la pièce a bougé.',
  spotId:'Le lieu où elle entre, ou d’où elle sort. « Aucun » veut dire le dépôt.',visitId:'Pour retrouver dans quel travail la pièce est partie.',cost:'Pour un achat, le prix payé. Il compte dans le prix moyen.',notes:'Un détail à garder, comme un numéro de ticket.'}},
 order:{about:'Ce que tu demandes à un fournisseur. À la réception, les pièces entrent dans ton stock au prix de la commande.',says:['commander des pièces','bon de commande fournisseur'],fields:{
  supplierId:'Celui à qui tu passes la commande.',date:'Le jour où tu la prépares.',due:'La date annoncée par le fournisseur, si tu la connais.',
  lines:'Une ligne par article. Choisis-le dans ton stock, ou écris son nom : dans ce cas, il ne sera pas compté.',notes:'Elles restent chez toi. Le fournisseur ne les voit pas.'}},
 kit:{about:'« Prévoir ce qu’il faut emporter » ouvre une liste pour ce travail. Tu la retrouves le matin dans « Chargement ».',says:['préparer les pièces','réserver des pièces'],fields:{
  visitId:'Le travail pour lequel tu prépares cette liste.',lines:'Une ligne par chose à prendre. Un article de ton stock est alors réservé pour ce travail.'}},
 load:{about:'Ce qui a été coché dans le camion pour un jour donné.',fields:{date:'Le jour de ce chargement.'}}
};
const shownIn=(id:KindId)=>Object.entries(kindOf(id).fields).filter(([name,f])=>!f.silent&&name!=='clientId');
const fresh=(id:KindId)=>{const {one,e}=kindOf(id);return (e?'Nouvelle ':/^[aeéiouyh]/i.test(one)?'Nouvel ':'Nouveau ')+one};
const a=(id:KindId)=>{const {one,e}=kindOf(id);return (e?'une ':'un ')+one};
export const kindTopics:Record<string,Topic>=Object.fromEntries(kindIds.flatMap(id=>{
 const {module,of}=kindOf(id),{about,page,says,fields}=kindHelp[id] as Help<KindId>&{fields:Record<string,string>},own=module?{module}:{};
 return [
  [id+'.new',{title:fresh(id),ask:'Comment ajouter '+a(id)+' ?',short:about,...(says&&{says}),...own,...(page&&module?{at:{page:module}}:{target:''})}],
  ...shownIn(id).map(([name,{label,must}])=>[id+'.'+name,{title:label.replace(/ \(€\)$/,'')+' '+of,ask:'Que mettre dans « '+label+' », pour '+a(id)+' ?',short:fields[name]??'',...(must&&{lack:'Il manque « '+label+' ».'}),...own,target:id+'.'+name}])
 ] as [string,Topic][];
}));
export type KindScreen=`form.${KindId}`|`card.${KindId}`;
const edited=({panel}:Scene)=>panel?.type==='record'&&panel.row.rev>0;
export const kindScreens=Object.fromEntries(kindIds.flatMap(id=>{
 const {one,the}=kindOf(id),{about}=kindHelp[id],asks=shownIn(id).slice(0,3).map(([name])=>id+'.'+name);
 return [
  ['form.'+id,{title:scene=>edited(scene)?'Modifier '+the:fresh(id),about,asks:asks.length>1?asks:[...asks,'record.save'],acts:['record.save'],kind:'form',next:'Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard.'}],
  ['card.'+id,{title:cap(one),about,asks:['record.edit','entry.remove'],kind:'record',next:({panel,work})=>panel?.type==='card'&&!(work?.rows.more[panel.kind] as {id:string}[]|undefined)?.some(r=>r.id===panel.id)?'Ferme cette fenêtre, puis actualise tes données.':kindOf(id).fixed?'Lis la fiche, puis ferme-la.':'Lis la fiche, ou touche « Modifier » pour la corriger.'}]
 ] as [KindScreen,ScreenHelp][];
})) as Record<KindScreen,ScreenHelp>;
