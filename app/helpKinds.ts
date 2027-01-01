import type {Scene,ScreenHelp,Topic} from './help';
import {kindIds,kindOf,type KindId,type kinds} from './kinds';
import {cap} from './model';

// L'aide des fiches simples des modules. Chaque case a sa phrase ici, le reste se compose avec les mots de la fiche (« kinds.ts »).
// « page » : le bouton qui en ajoute une est sur la page du module. « ask » : la question, quand « Comment ajouter… » en est déjà une autre. « says » : les mots avec lesquels l'artisan la cherche.
// « filed » : les cases qui demandent que le dépôt de fichiers soit ouvert.
type Help<K extends KindId>={about:string;ask?:string;page?:true;says?:string[];filed?:string[];fields:Partial<Record<keyof typeof kinds[K]['fields'],string>>};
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
 load:{about:'Ce qui a été coché dans le camion pour un jour donné.',fields:{date:'Le jour de ce chargement.'}},
 template:{about:'Ta propre fiche à remplir : ce que tu notes à chaque fois, une ligne par case. Remplie, elle s’imprime ou passe dans le compte rendu d’un travail.',page:true,says:['créer une fiche','questionnaire','fiche de réception'],fields:{
  label:'Le nom que tu chercheras dans la liste. Il devient l’intitulé du travail préparé avec ce modèle.',asks:'Une chose par ligne. « Cocher : » donne une case à cocher, « Photo : » une photo. Une simple phrase avec des virgules marche aussi.',
  minutes:'Elle est reprise quand tu prépares un travail avec ce modèle.',place:'Il est repris quand tu prépares un travail avec ce modèle.'}},
 precheck:{about:'Ce que tu ne veux plus oublier. La consigne s’affiche sur l’accueil et sur la fiche des travaux concernés, jusqu’à ce qu’ils soient terminés.',ask:'Comment ne plus oublier quelque chose avant de partir ?',page:true,says:['éviter un oubli','pense-bête','consigne'],fields:{
  label:'Ce que tu liras avant de commencer. Reste court.',topic:'La consigne ne s’affiche que pour les travaux dont l’intitulé contient ce mot. Laisse vide pour tous.',place:'Par exemple, seulement quand tu te déplaces.'}},
 fixing:{about:'Une pièce que tu retrouves par l’écart entre ses deux fixations : une poignée, une charnière, un support.',page:true,says:['noter un entraxe','référence de poignée'],fields:{
  label:'Son nom, sa référence, ou l’endroit où elle est rangée.',gap:'En millimètres, du centre d’une fixation au centre de l’autre. Les fabricants parlent d’entraxe.',notes:'Le diamètre, la profondeur, le fournisseur.'}},
 tool:{about:'Un outil de ton entreprise, avec de quoi prouver qu’il est à toi : numéro de série, facture et prix payé.',page:true,says:['matériel de chantier','perceuse','ajouter un outil'],fields:{
  label:'Le nom que tu reconnais dans une liste.',brand:'Ce qui est écrit dessus. L’assureur s’en sert pour estimer sa valeur.',serial:'Il est gravé ou collé sur l’outil. C’est la meilleure preuve après un vol.',
  bought:'La date de la facture. Elle sert à calculer l’âge de l’outil.',price:'Ce que tu as payé, taxes comprises. Seuls ceux qui voient l’argent le lisent.',shop:'Là où tu peux redemander une facture perdue.',bill:'Le numéro écrit sur la facture d’achat.',
  holder:'La personne qui l’utilise, ou l’endroit où il se range.',state:'« Prêté » ou « En panne » te le rappelle dans la liste. « Volé » se met tout seul avec une déclaration.',warranty:'Le dernier jour de la garantie du fabricant.',
  revision:'Pour un harnais, une échelle ou un appareil électrique. L’accueil te prévient trente jours avant.',notes:'Les accessoires, la couleur, un signe qui le rend reconnaissable.'}},
 theft:{about:'« Déclarer un vol » rassemble ce que la police et ton assureur vont te demander, puis en fait un dossier PDF.',page:true,says:['on m’a volé mes outils','camion fracturé','dossier sinistre','assurance vol'],fields:{
  date:'Le jour où tu t’en es rendu compte. Le délai pour prévenir l’assureur part de là.',time:'L’heure de la découverte, si tu la connais.',place:'L’adresse exacte, ou le parking.',
  story:'Les faits, dans l’ordre : où était le véhicule, à quelle heure tu l’as fermé, ce que tu as trouvé. N’écris pas le nom de quelqu’un que tu soupçonnes : dis-le à la police.',
  forced:'Une serrure forcée, une vitre cassée. Beaucoup de contrats le demandent.',complaint:'Il est écrit sur le récépissé que la police ou la gendarmerie te remet.',police:'Là où tu as déposé plainte.',
  insurer:'Le nom de ta compagnie d’assurance.',contract:'Il est sur ton attestation d’assurance.'}},
 vehicle:{about:'Un véhicule de ton entreprise. Arwetowa calcule ses prochains contrôles et ce qu’il te coûte.',ask:'Comment suivre le véhicule de mon entreprise ?',page:true,says:['camionnette','camion','voiture','utilitaire','contrôle technique'],fields:{
  label:'Le nom que toute l’équipe utilise.',plate:'Celle de la carte grise.',type:'Une camionnette passe un contrôle pollution en plus, un an après chaque contrôle technique.',first:'Elle est en case B de la carte grise. Le premier contrôle technique se passe avant ses quatre ans.',
  checked:'Le prochain se calcule tout seul, deux ans plus tard.',air:'Pour une camionnette, entre deux contrôles techniques.',service:'La date conseillée par ton garage, pour la vidange par exemple.',serviceKm:'Le kilométrage du prochain entretien. Il se compare à tes relevés du compteur.',
  insured:'La date de fin écrite sur ton attestation.',insurer:'Le nom de ta compagnie d’assurance.',contract:'Pour l’avoir sous la main en cas d’accident.',sold:'Le véhicule quitte la liste et ne te prévient plus. Ses tickets restent dans tes comptes.',notes:'La taille des pneus, le code de l’autoradio, le garage habituel.'}},
 drive:{about:'Un plein, un péage ou une réparation. Le montant s’ajoute à tes dépenses, sans le noter une seconde fois.',page:true,says:['essence','gazole','péage','ticket de caisse','plein'],fields:{
  vehicleId:'Celui qui a roulé.',type:'Un « Relevé du compteur » n’a pas de montant.',date:'Le jour écrit sur le ticket.',amount:'Ce que tu as payé, taxes comprises.',liters:'Pour connaître ta consommation. Laisse vide pour autre chose que du carburant.',
  km:'Les kilomètres affichés au tableau de bord. Avec deux relevés, le coût au kilomètre s’affiche.',distance:'Pour un trajet : l’aller et le retour. Il compte dans le coût de ce travail, au prix de ton kilomètre.',
  visitId:'Un péage ou un trajet fait pour un seul travail. Laisse « Aucun » pour les frais de tous les jours.',notes:'Un détail à garder, comme le nom de la station.'}},
 stint:{about:'Le temps passé sur un travail. Le chrono l’écrit pour toi. « Écrire un temps » en ajoute un à la main.',ask:'Comment noter le temps passé sur un travail ?',says:['heures passées','feuille de temps'],fields:{
  visitId:'Le travail auquel ce pointage appartient.',date:'Le jour où tu as commencé.',start:'L’heure à laquelle tu as commencé.',end:'Laisse vide tant que tu travailles encore. Une heure plus petite que le début veut dire après minuit.',notes:'Un détail, comme une attente ou une pièce manquante.'}},
 contract:{about:'Un travail qui revient chez le même client : un entretien, un nettoyage, une surveillance. Arwetowa t’annonce chaque passage.',page:true,says:['contrat d’entretien','abonnement client','maintenance','facturation récurrente'],fields:{
  label:'Ce que tu fais à chaque passage. Ce texte sera repris dans la fiche et sur la facture.',every:'La prochaine date avance d’autant à chaque passage planifié.',next:'Le jour prévu pour la prochaine visite. L’accueil te prévient trente jours avant.',
  amount:'Le prix d’un passage, taxes comprises.',minutes:'Le temps à réserver dans ton planning.',start:'Le jour où le contrat a commencé.',term:'Le dernier jour de la période en cours. Il sert à annoncer le renouvellement à temps.',
  renew:'Coche si le contrat continue sans nouvelle signature. Un client particulier doit alors être prévenu par écrit.',notice:'Combien de jours avant la fin ton client peut encore refuser. Mets 0 si le contrat ne dit rien.',
  closed:'Le contrat ne rappelle plus rien à partir de ce jour.',notes:'Ce que le contrat comprend, et ce qu’il ne comprend pas.'}},
 charge:{about:'Une dépense qui revient : un loyer, une assurance, un logiciel. Tu la notes en un geste à chaque échéance.',says:['loyer','abonnement logiciel','frais fixes'],fields:{
  label:'Le nom qui apparaîtra dans tes dépenses.',amount:'Ce que tu paies à chaque échéance, taxes comprises.',every:'La prochaine échéance avance d’autant à chaque paiement noté.',next:'Le jour du prochain paiement.',category:'Celle de la dépense qui sera créée.',closed:'Plus rien ne se rappelle après ce jour.'}},
 leave:{about:'Les jours où une personne ne travaille pas. Un collègue la demande, le bureau répond, et le planning la montre.',says:['congé','vacances','poser des jours','jour de repos'],fields:{
  from:'Le premier jour sans travailler.',to:'Le dernier jour sans travailler. Pour une seule journée, mets la même date.',why:'Seuls la personne et le bureau le lisent. N’écris jamais de motif médical.'}},
 post:{about:'Un mot pour toute l’équipe, ou à propos d’un travail. Tes clients ne le voient jamais.',says:['écrire à un collègue','prévenir mon équipe','messagerie'],fields:{text:'Ce que ton équipe doit savoir. Il ne se corrige pas : si tu te trompes, écris un autre message.'}},
 ask:{about:'Ce qu’un client t’a écrit depuis son espace, ou ce que tu lui as répondu. Son texte ne se change pas.',says:['demande d’un client'],fields:{
  text:'Ses mots, tels qu’il les a écrits.',date:'Le jour où il a écrit.',time:'L’heure notée par le serveur.',wish:'Le jour qu’il préfère. Rien n’est encore planifié.',part:'Le moment de la journée qui l’arrange.',done:'Le jour où tu l’as marquée comme traitée.'}},
 feed:{about:'Un mot sur l’avancement d’un chantier, que ton client lit dans son espace.',says:['nouvelle du chantier'],fields:{
  visitId:'Le travail dont tu parles. Son client est le seul à la lire.',date:'Le jour de cette nouvelle.',text:'Ce qui est fait, et ce qui vient. Ton client lit exactement ces mots.'}},
 review:{about:'Ce qu’un client pense d’un travail terminé, tel qu’il l’a écrit. Tu peux y répondre, pas le changer.',says:['avis d’un client'],fields:{reply:'Ce que tu lui réponds. Elle se lit sous son avis, sur ton site.'}},
 mate:{about:'Un artisan à qui tu fais confiance, à qui passer un chantier quand tu n’as pas le temps ou pas le métier.',page:true,says:['ajouter un confrère','partenaire'],fields:{
  label:'Son nom, ou celui de son entreprise.',job:'Son métier, pour le retrouver vite.',city:'Là où il travaille.',phone:'Pour lui envoyer un chantier par SMS.',mail:'Pour lui envoyer un chantier par e-mail.',notes:'Ce qu’il fait bien, ses délais, ses jours. Toi seul les lis.'}},
 errand:{about:'Un travail confié à un confrère. La fiche garde sa réponse, ses photos et son compte rendu.',says:['sous-traitant'],fields:{visitId:'Le travail qu’il fait pour toi.',what:'Ce que ton confrère a lu, avec tes mots.',date:'Le jour où tu lui as préparé le lien.'}},
 intake:{about:'Le papier que ton client signe quand il te laisse sa voiture, son appareil ou son animal : ce qu’il demande, dans quel état il le laisse, et pour quand.',says:['ordre de réparation','bon de prise en charge','fiche d’accueil','état des lieux du véhicule','bon de dépôt'],fields:{
  asked:'Ce que ton client te demande, avec ses mots. Un travail en plus demandera un nouvel accord.',state:'Ce que tu vois en le recevant, et qui ne vient pas de toi. Vide, le papier dit « non noté ».',left:'Tout ce qui reste chez toi avec lui, pour ne rien chercher au retour.',
  price:'Ce que tu penses facturer, taxes comprises. Laisse vide si tu dois d’abord faire un devis.',ready:'Le jour où ton client peut revenir le chercher.',
  used:'Pour une voiture, un deux-roues, un appareil ménager, un ordinateur ou un téléphone, la loi te demande de noter ce choix avant l’accord.',old:'Les pièces changées appartiennent à ton client, sauf sous garantie ou en échange standard.'}},
 ticket:{about:'Un problème que ton client te signale, suivi jusqu’à ce qu’il soit réglé. Note-le pendant l’appel : le jour et l’heure sont déjà écrits.',ask:'Comment noter une panne signalée par un client ?',page:true,says:['ticket support','sav','réclamation','service après-vente','mon client m’appelle pour une panne'],fields:{
  deviceId:'Ce sur quoi porte le problème. Tu retrouveras ce ticket sur sa fiche.',label:'En quelques mots, comme ton client te le dit.',details:'Ce qui t’aidera au moment de t’en occuper. Ton client ne lit jamais cette case.',urgency:'« Bloque ton client » passe devant les autres dans la liste.',from:'Pour savoir comment tes clients te joignent.',
  date:'Le jour où tu l’as appris.',time:'L’heure de l’appel ou du message.',due:'Le jour que tu as annoncé à ton client. Passé cette date, le ticket remonte en tête.',solution:'De quoi le retrouver la prochaine fois. Le message à ton client la reprend, et tu peux la corriger.'}},
 online:{about:'Ce qu’un client a payé ou bloqué par carte, sur la page de paiement. Personne ne peut l’écrire à la main.',fields:{about:'Ce que ton client a réglé.',label:'Le travail ou le devis payé.',amount:'La somme affichée sur la page de paiement.',date:'Le jour où ton client a ouvert la page.'}},
 relay:{about:'Un chantier passé à un confrère, avec l’accord du client. La fiche dit s’il l’a pris.',says:['chantier transmis'],fields:{clientId:'Le client qui en a besoin.',need:'Ce que ton confrère a lu.',date:'Le jour où tu as préparé le lien.'}},
 doc:{about:'Un papier de ton entreprise, ou celui d’un client ou d’un travail : attestation, contrat, plan, rapport.',ask:'Comment noter l’échéance d’une attestation ?',page:true,says:['ajouter un document','attestation d’assurance'],filed:['joined','shown'],fields:{
  label:'Le nom sous lequel tu le cherches. Vide, il prend celui du rangement.',cat:'Il décide de sa place dans la liste. Pour une attestation, le plus récent remplace l’ancien.',
  number:'Le numéro du contrat ou du dossier, pour le retrouver au téléphone.',until:'La date de fin écrite sur le papier. Tu es prévenu trente jours avant. Laisse vide s’il n’en a pas.',
  joined:'Ses pages s’ajoutent à la fin de chaque PDF de devis, tant qu’il est valable.',shown:'Ton client peut le lire dans son espace.',notes:'Ce qu’il faut savoir : qui appeler, ce que le contrat couvre.'}},
 estate:{about:'Une résidence, un logement ou une école dont ton client paie les travaux. L’adresse se remplit ensuite toute seule.',ask:'Comment ajouter une résidence ?',page:true,says:['copropriété','immeuble','logement loué','lot'],fields:{
  clientId:'Celui qui reçoit la facture : le syndic, l’agence ou la mairie.',label:'Le nom que tout le monde utilise.',lot:'De quoi trouver la bonne porte. Il s’écrit aussi sur le devis et la facture.',street:'Le numéro et la rue du lieu, pas ceux du client.',city:'Les deux ensemble, comme sur une enveloppe.',
  contact:'Celui qui t’ouvre : un gardien, un locataire, un enseignant.',phone:'Le message « En route » partira vers lui.',notes:'Où prendre la clé, où te garer. N’écris pas un code d’entrée que tu n’as plus le droit de garder.'}},
 filing:{about:'Une facture que tu as déposée sur Chorus Pro, et ce que le site en a dit.',fields:{
  clientId:'Le service public qui paie.',bill:'Le numéro de la facture déposée.',date:'Le jour où tu l’as déposée.',state:'« Suspendue » veut dire qu’il manque quelque chose. « Rejetée » veut dire qu’il faut la corriger et recommencer.',notes:'Recopie le motif affiché par Chorus Pro.'}},
 counsel:{about:'Un avocat, un commissaire de justice ou un conciliateur que tu connais. Le plus proche s’affiche en premier.',ask:'Où noter mon avocat ?',page:true,says:['ajouter un avocat','ajouter un huissier'],fields:{
  label:'Le nom de la personne ou de son cabinet.',job:'Un commissaire de justice est l’ancien huissier.',dept:'Le numéro de son département : il range la liste du plus proche au plus loin.',city:'La commune de son cabinet.',phone:'Pour lui écrire un SMS ou l’appeler.',mail:'Pour lui transmettre un dossier.',notes:'Son domaine, le prix d’un premier rendez-vous. Toi seul les lis.'}},
 dispute:{about:'Le dossier d’un travail que ton client conteste ou ne paie pas : ce qui est dû, la suite des faits et la lettre.',ask:'Comment ouvrir un dossier de litige ?',says:['client qui conteste','ouvrir un litige'],fields:{
  state:'Il change tout seul quand tu notes la lettre ou la transmission.',story:'Les faits, dans l’ordre, avec les dates. Ce texte est en tête du dossier.',sent:'Le jour où tu as posté la lettre.',tracking:'Le numéro écrit sur le reçu de la poste.',received:'La date écrite sur l’avis de réception. Pour un particulier, l’intérêt légal part du lendemain.',
  counselId:'La personne à qui tu confies ce litige.',passed:'Le jour où tu lui as donné le dossier.'}}
};
const shownIn=(id:KindId)=>Object.entries(kindOf(id).fields).filter(([name,f])=>!f.silent&&name!=='clientId');
const fresh=(id:KindId)=>{const {one,e}=kindOf(id);return (e?'Nouvelle ':/^[aeéiouyh]/i.test(one)?'Nouvel ':'Nouveau ')+one};
const a=(id:KindId)=>{const {one,e}=kindOf(id);return (e?'une ':'un ')+one};
export const kindTopics:Record<string,Topic>=Object.fromEntries(kindIds.flatMap(id=>{
 const {module,of}=kindOf(id),{about,ask,page,says,filed=[],fields}=kindHelp[id] as Help<KindId>&{fields:Record<string,string>},own={...(module&&{module}),...(id==='online'&&{cashier:true})};
 return [
  [id+'.new',{title:fresh(id),ask:ask??'Comment ajouter '+a(id)+' ?',short:about,...(says&&{says}),...own,...(page&&module?{at:{page:module}}:{target:''})}],
  ...shownIn(id).map(([name,{label,must,to}])=>[id+'.'+name,{title:(to==='device'?'{Thing}':label.replace(/ \(€\)$/,''))+' '+of,ask:'Que mettre dans « '+(to==='device'?'{Thing}':label)+' », pour '+a(id)+' ?',short:fields[name]??'',...(must&&{lack:'Il manque « '+label+' ».'}),...own,...(filed.includes(name)&&{photos:true}),target:id+'.'+name}])
 ] as [string,Topic][];
}));
// Les questions d'une fiche qui a ses propres gestes.
const own:Partial<Record<KindId,string[]>>={review:['review.hide','review.ask'],relay:['relay.back','entry.remove'],errand:['errand.finish','errand.link','errand.cut'],intake:['intake.give','intake.left'],ticket:['ticket.done','ticket.plan','ticket.tell','ticket.state'],online:['online.capture','online.release','online.line'],doc:['doc.renew','record.edit'],dispute:['dispute.due','dispute.notice','dispute.file','dispute.facts']};
export type KindScreen=`form.${KindId}`|`card.${KindId}`;
const edited=({panel}:Scene)=>panel?.type==='record'&&panel.row.rev>0;
export const kindScreens=Object.fromEntries(kindIds.flatMap(id=>{
 const {one,the}=kindOf(id),{about}=kindHelp[id],asks=shownIn(id).slice(0,3).map(([name])=>id+'.'+name);
 return [
  ['form.'+id,{title:scene=>edited(scene)?'Modifier '+the:fresh(id),about,asks:asks.length>1?asks:[...asks,'record.save',id+'.new'].slice(0,2),acts:['record.save'],kind:'form',next:'Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard.'}],
  ['card.'+id,{title:cap(one),about,asks:own[id]??['record.edit','entry.remove'],kind:'record',next:({panel,work})=>panel?.type==='card'&&!(work?.rows.more[panel.kind] as {id:string}[]|undefined)?.some(r=>r.id===panel.id)?'Ferme cette fenêtre, puis actualise tes données.':kindOf(id).fixed||kindOf(id).settles?'Lis la fiche, puis ferme-la.':'Lis la fiche, ou touche « Modifier » pour la corriger.'}]
 ] as [KindScreen,ScreenHelp][];
})) as Record<KindScreen,ScreenHelp>;
