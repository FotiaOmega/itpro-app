import type {Scene,Topic} from './help';
import {fieldTopics} from './helpField';
import {estateTopics} from './helpEstates';
import {templateTopics} from './helpTemplates';
import {followedTopics} from './helpFollowed';
import {ticketTopics} from './helpTicket';
import {outsideTopics} from './helpOutside';
import {invoiceTopics} from './helpInvoice';
import {tongueTopics} from './helpTongues';
import {kindTopics} from './helpKinds';
import {moneyTopics} from './helpMoney';
import {recordTopics,salesTopics} from './helpSales';
import {settingsTopics} from './helpSettings';
import {portalTopics} from './helpPortal';
import {paperTopics} from './helpPapers';
import {proofTopics} from './helpProof';
import {siteTopics} from './helpSite';
import {teamTopics} from './helpTeam';
import {workTopics} from './helpWork';
import {quoteState} from './quotes';

// Les explications, dans les mots des vrais boutons. Pour en ajouter une, voir « docs/aide.md ».
// Ici, l'accueil, les clients et les devis. Le planning et le travail sont dans « helpWork », l'argent dans « helpMoney », les réglages et les cas rares dans « helpSettings ».
// « {the} » prend le mot du métier : l'intervention, le rendez-vous, la mission. Les espaces devant « : » se tapent normalement.
const quoteIn=({panel,work}:Scene)=>panel&&'id' in panel?work?.rows.quotes.find(q=>q.id===panel.id):undefined;
const stateIn=(scene:Scene)=>{const q=quoteIn(scene);return q&&quoteState(q,scene.work!.day)};

const everywhere={
 'help.open':{title:'Aide',ask:'Comment marche l’aide ?',says:['au secours','j’ai besoin d’aide','comment ça marche'],
  short:'Ce bouton t’explique l’écran où tu es. Il ne change rien à tes fiches.',
  how:'Touche une question, ou écris la tienne dans « Chercher autre chose ».'},
 'nav.home':{title:'Retour à l’accueil',says:['revenir au début','page principale','tableau de bord'],
  short:'Le nom Arwetowa te ramène à l’accueil, avec ton prochain travail et ce qui t’attend.'},
 'nav.add':{title:'Ajouter',ask:'Comment créer une nouvelle fiche ?',says:['créer une fiche','le bouton plus','par où commencer','ajouter quelque chose'],
  short:'Ce bouton ouvre la liste de tout ce que tu peux créer, comme {a} ou la fiche d’un client.',
  how:'Touche « Ajouter », puis choisis.',then:'Rien n’est créé tant que tu n’as pas enregistré la fiche.',
  at:{page:'home'},point:'Touche ce bouton, puis choisis ce que tu veux créer.'},
 'nav.search':{title:'Rechercher',ask:'Comment retrouver une fiche ?',says:['retrouver un client','je ne trouve plus une fiche','j’ai perdu une fiche','où est passé mon client','chercher un nom'],
  short:'Écris un nom, une ville, un numéro ou un mot. Arwetowa cherche dans toutes tes fiches et tes factures à la fois.',
  example:'« Muller » montre la fiche de Mme Muller, ses devis, ses {many} et ses factures.',
  at:{page:'home'},point:'Touche la loupe, puis écris un nom.'},
 'nav.more':{title:'Menu',says:['où sont les autres pages','plus d’options','les trois traits','raccourcis'],
  short:'Les pages qui ne tiennent pas en bas de l’écran sont ici, avec tes réglages. Un point rouge signale un rappel à faire.',
  at:{page:'home'},point:'Touche ici pour voir les autres pages.'},
 'nav.private':{title:'Privé ou hors ligne',says:['que veut dire privé','qui voit mes fiches','qui peut voir mes données','mes clients sont-ils visibles','sécurité de mes données','rgpd'],
  short:'« Privé » : tes fiches ne s’ouvrent qu’après une connexion avec ton adresse e-mail. « Hors ligne » : ton appareil n’arrive plus à joindre Arwetowa.',
  how:'Hors ligne, tu peux lire ce qui est affiché et terminer {a} du jour. Le reste ne s’enregistre pas : retrouve du réseau, puis actualise.',see:['ask.offline']},
 'nav.sync':{title:'Actualiser les données',ask:'Comment voir ce que j’ai changé ailleurs ?',says:['mettre à jour mes fiches','mes fiches ne sont pas à jour','synchroniser','recharger'],
  short:'Ce bouton relit toutes tes fiches. Il sert quand tu viens de les changer sur un autre appareil.',
  how:'Tu n’as pas besoin d’y penser : Arwetowa relit tes fiches tout seul, environ chaque minute. « Synchronisé » veut dire que ton appareil est bien connecté. « Hors connexion » : il n’a plus de réseau.'},
 'nav.profile':{title:'Ton nom et ton entreprise',short:'Ce bouton ouvre tes réglages : ton entreprise, tes modules, tes sauvegardes et la déconnexion.'},
 'nav.offline':{title:'Connexion interrompue',ask:'Je n’ai plus de réseau. Que faire ?',says:['pas de réseau','plus de connexion','hors ligne','la page ne charge pas','ça charge pas','internet coupé','ça ne capte pas'],
  short:'Ton appareil n’arrive plus à joindre Arwetowa. Ce qui est affiché reste lisible. Un compte rendu est gardé sur cet appareil, mais rien d’autre ne s’enregistre.',
  how:'Retrouve du réseau, puis touche ce message pour actualiser. Quand il disparaît, tes fiches sont à jour.',
  later:'Si tu enregistrais au moment de la coupure, vérifie d’abord si c’est passé avant de recommencer.',target:'nav.sync',see:['ask.offline','ask.twice']},
 'sheet.close':{title:'Fermer',says:['quitter la fenêtre','revenir à la page'],
  short:'Ferme cette fenêtre et te ramène à la page. Si tu as écrit quelque chose, Arwetowa te demande avant de l’effacer.'},
 'sheet.back':{title:'Retour',says:['revenir en arrière'],short:'Revient à la fenêtre d’avant. Si tu as écrit quelque chose, Arwetowa te demande avant de l’effacer.'},
 'sheet.unsaved':{title:'Quitter sans garder',says:['j’ai peur de perdre ce que j’ai écrit','abandonner ou continuer'],
  short:'Tu as écrit quelque chose qui n’est pas enregistré. « Continuer » te laisse sur la fiche. « Abandonner » efface ce que tu viens d’écrire.',
  later:'Ce qui était enregistré avant ne change pas.',target:'sheet.close'},
 'doubt.journal':{title:'Vérifier le journal',ask:'Mon règlement est-il enregistré ?',says:['le paiement est-il passé','la connexion a coupé pendant le paiement','je ne sais pas si c’est enregistré'],
  short:'La connexion a été coupée. Je ne peux pas encore confirmer si le paiement a été enregistré. Vérifie d’abord le journal pour éviter de le noter deux fois.',
  how:'Ouvre le journal : le dernier règlement noté est tout en haut. Si c’est le bon, c’est fait. Sinon, recommence.',
  fix:'Si le journal ne s’actualise pas, attends de retrouver du réseau avant de conclure.',at:{panel:'journal'},target:'journal.lines',point:'Le dernier noté est tout en haut.'},
 'doubt.ledger':{title:'Vérifier le registre',ask:'Ma facture est-elle créée ?',says:['la facture est-elle émise','la connexion a coupé pendant la facture'],module:'billing',
  short:'La connexion a été coupée. Je ne peux pas encore confirmer si le document a été créé. Vérifie d’abord le registre pour ne pas en faire deux.',
  how:'Ouvre « Facturation » : le dernier document est tout en haut du registre. Si c’est le bon, c’est fait. Sinon, recommence.',at:{page:'billing'},target:'billing.ledger',point:'Le dernier document est tout en haut.'},
 'doubt.rows':{title:'Actualiser les données',ask:'Ma fiche est-elle enregistrée ?',says:['est-ce que c’est enregistré','enregistrement non confirmé'],
  short:'La connexion a été coupée. Je ne peux pas confirmer que ta fiche est enregistrée. Actualise, puis regarde si elle est là avant de recommencer.',target:'nav.sync'},
 'training.quit':{title:'Quitter l’entraînement',short:'Tu retrouves ton espace. Tout ce que tu as fait ici disparaît : la cliente inventée, le devis d’essai et ses montants.'},
 'list.search':{title:'Chercher dans la liste',says:['trier la liste','filtrer'],short:'Écris les premières lettres d’un nom, une ville ou un mot : la liste ne garde que ce qui correspond.',
  how:'La liste te paraît vide ? Efface ce que tu as écrit ici : tout revient.',point:'Écris ici ce que tu cherches.'},
 'list.more':{title:'Voir la suite',short:'La liste est longue : ce bouton montre les lignes suivantes, sous celles que tu vois déjà.',target:''}
} satisfies Record<string,Topic>;

const home={
 'home.try':{title:'Découvrir avec un exemple',ask:'Je peux essayer sans risque ?',says:['m’entraîner','essayer','faire un essai','devis d’essai','j’ai peur de me tromper','premier pas'],module:'estimates',
  short:'Tu fais un devis d’essai de 1 000 € pour Mme Muller, une cliente inventée. L’aide te dit chaque geste.',then:'Rien n’est envoyé, enregistré ni compté. Tout disparaît quand tu quittes.',
  how:'L’essai se lance depuis l’accueil : touche « Aide », puis « Faire un devis d’essai ».',target:''},
 'home.direct':{title:'Commencer directement',short:'Cache cette proposition. Tu la retrouves quand tu veux dans « Aide ».',target:''}
} satisfies Record<string,Topic>;

const adding={
 'new.visit':{title:'{Name}',ask:'Comment noter {a} ?',says:['planifier un travail','prendre un rendez-vous','rendez-vous','un rdv','noter une visite'],guide:'visit',
  short:'Planifie {a} : le client, la date, l’heure, la durée et le prix.',trail:['nav.add'],at:{page:'home'},point:'Touche ici pour remplir la fiche.'},
 'new.person':{title:'Client',ask:'Comment ajouter un client ?',says:['nouveau client','créer un client','enregistrer un client','ajouter un contact'],guide:'person',
  short:'Crée la fiche d’un client : son nom, son téléphone, son adresse et tes notes.',
  how:'Seul le nom est obligatoire. Tu peux aussi créer un client en faisant son devis : écris son nom, sa fiche se remplit sur place.',trail:['nav.add'],at:{page:'home'},point:'Touche ici pour remplir la fiche.'},
 'new.quote':{title:'Devis',ask:'Comment faire un devis ?',says:['faire un devis','créer un devis','préparer un devis','premier devis','donner un prix à un client','faire une estimation'],module:'estimates',guide:'quote',
  short:'Un devis dit à ton client ce que tu vas faire et à quel prix. Tu choisis le client, tu écris le travail et son prix, puis tu enregistres.',
  example:'Pour Mme Muller : « {service} », 250 €. Le devis est prêt.',
  then:'Le devis reste dans ton espace. Ton client ne reçoit rien tant que tu ne l’envoies pas toi-même.',
  later:'Oui. Tu peux le modifier tant que ton client ne l’a pas accepté.',trail:['quote.new','nav.add'],at:{page:'home'},point:'Touche ici pour commencer le devis.'},
 'new.task':{title:'Rappel',ask:'Comment noter une chose à ne pas oublier ?',says:['mettre un rappel','ne pas oublier','penser à rappeler un client','pense-bête'],module:'tasks',guide:'task',
  short:'Note une chose à faire et le jour. Ce jour-là, elle apparaît sur l’accueil, dans « À traiter ».',
  fix:'Arwetowa ne fait pas sonner ton téléphone. Ton agenda le peut : une fois le rappel ouvert, regarde « Faire sonner mon téléphone ».',trail:['nav.add'],at:{page:'home'},point:'Touche ici pour écrire le rappel.'},
 'new.device':{title:'{Thing}',ask:'Comment ajouter {athing} ?',says:['ajouter du matériel','suivre un appareil','noter un véhicule'],module:'devices',
  short:'Crée une fiche pour {athing} d’un client, avec son historique et la prochaine date à retenir.',trail:['nav.add'],at:{page:'home'},point:'Touche ici pour remplir la fiche.'},
 'new.missed':{title:'Appel raté',ask:'J’ai raté un appel. Que faire ?',says:['appel manqué','je n’ai pas pu décrocher','envoyer un sms à celui qui a appelé'],
  short:'Prépare un SMS pour celui qui t’a appelé : tu n’as pas pu répondre, et tu le rappelles.',how:'Copie son numéro depuis les appels récents de ton téléphone. Si ton site ou ta carte est en ligne, le message donne aussi la page où laisser une demande.',
  then:'Le SMS s’ouvre dans ta messagerie, et c’est toi qui l’envoies.',trail:['nav.add'],at:{page:'home'},point:'Touche « Appel raté ».'},
 'missed.phone':{title:'Numéro qui t’a appelé',ask:'Où trouver le numéro qui m’a appelé ?',short:'Le numéro à qui répondre. Arwetowa ne lit pas ton journal d’appels : copie-le depuis ton téléphone.',example:'« 06 12 34 56 78 »',
  fix:'Le message s’affiche quand le numéro est entier. Un numéro masqué ou un téléphone fixe ne reçoit pas de SMS.',lack:'Il manque le numéro.',target:'new.missed',trail:['nav.add'],at:{page:'home'}},
 'new.expense':{title:'Dépense',ask:'Comment noter une dépense ?',says:['noter un achat','j’ai payé des fournitures','ticket de caisse','frais','mes charges','justificatif','garder les tickets'],module:'finance',guide:'expense',
  short:'Note ce que tu as payé pour ton travail : le montant, le jour et la catégorie.',
  fix:'Arwetowa ne range pas la photo du ticket ni la facture du fournisseur. Garde-les de ton côté.',trail:['nav.add'],at:{page:'home'},point:'Touche ici pour noter la dépense.'}
} satisfies Record<string,Topic>;

const clients={
 'client.name':{title:'Client',ask:'Comment choisir le client ?',says:['choisir un client','client déjà enregistré','mettre le nom du client','le client n’est pas dans la liste'],
  short:'C’est la personne ou l’entreprise pour qui tu travailles. Écris les premières lettres de son nom. Si sa fiche existe, touche-la dans la liste.',
  how:'Si c’est un nouveau client, écris son nom en entier : sa fiche se remplit juste en dessous.',
  example:'« Mul » montre Mme Muller. Tu touches son nom, et c’est fait.',
  then:'Un nouveau client est ajouté à ta liste « Clients » quand tu enregistres.',
  lack:'Il manque le nom du client.',fix:'Si la liste montre des noms, touche le bon. Si aucun ne va, touche « Nouveau client ».',trail:['quote.edit','quote.new'],at:{page:'estimates'},point:'Écris les premières lettres du nom.'},
 'client.list':{title:'Clients trouvés',short:'Ces fiches ressemblent à ce que tu écris. Touche la bonne personne.',
  how:'Elle n’y est pas ? Écris la suite du nom, ou touche « Nouveau client ».',target:'client.name'},
 'client.new':{title:'Nouveau client',says:['le client n’existe pas encore','remplir la fiche du client'],
  short:'Remplis ce que tu connais. Seul le nom est obligatoire. L’adresse sera écrite sur le devis et sur la facture.',
  then:'La fiche est ajoutée à ta liste « Clients » quand tu enregistres.',later:'Oui. Tu peux compléter la fiche du client quand tu veux.',target:'client.name',point:'Écris un nouveau nom : la fiche s’ouvre dessous.'},
 'client.change':{title:'Changer de client',says:['je me suis trompé de client'],short:'Revient à la recherche pour choisir quelqu’un d’autre. Le reste de la fiche ne bouge pas.',target:'client.name'},
 'client.reopen':{title:'Modifier ses coordonnées',short:'Rouvre la fiche du nouveau client pour corriger son nom, son téléphone ou son adresse.',target:'client.name'},
 'client.same':{title:'Fiche déjà connue',says:['client en double','doublon','deux fiches pour le même client'],
  short:'Ce téléphone ou cet e-mail est déjà sur une autre fiche. C’est peut-être la même personne.',
  how:'Si c’est elle, sers-toi de la fiche déjà là. Sinon, continue.',target:'client.name'},
 'client.plan':{title:'Type de client',ask:'Mon client est-il un particulier ou un professionnel ?',says:['particulier ou professionnel'],
  short:'« Particulier » pour quelqu’un qui te fait travailler chez lui. « Professionnel » pour une entreprise, un commerce ou une association.',
  then:'Le devis d’un particulier dit ses droits, comme celui de changer d’avis. Une entreprise de 5 salariés au plus peut parfois les avoir aussi.',trail:['contact.edit','client.line'],at:{page:'clients'}},
 'client.phone':{title:'Téléphone',ask:'À quoi sert le téléphone de mon client ?',says:['numéro du client'],short:'Il te sert à appeler ton client d’une touche, depuis l’accueil ou sa fiche. Tu peux laisser la case vide.',
  fix:'La case accepte des chiffres, des espaces, des points, des tirets, des parenthèses et le signe +.',trail:['contact.edit','client.line'],at:{page:'clients'}},
 'client.mail':{title:'E-mail',ask:'À quoi sert l’e-mail de mon client ?',says:['adresse mail du client'],short:'Il te sert à lui écrire, par exemple pour envoyer un devis. Tu peux laisser la case vide.',
  example:'« marie.muller@exemple.fr »',fix:'Il faut une adresse entière, avec un @ au milieu et sans espace.',trail:['contact.edit','client.line'],at:{page:'clients'}},
 'client.street':{title:'Adresse',ask:'À quoi sert l’adresse du client ?',says:['adresse du client','où habite le client'],short:'Le numéro et la rue. Elle est écrite sur tes devis et tes factures, et elle sert au bouton « Itinéraire ».',
  example:'« 12 rue des Lilas »',later:'Si le travail se fait ailleurs, garde ici l’adresse du client. Le devis a sa propre case pour le lieu.',trail:['contact.edit','client.line'],at:{page:'clients'}},
 'client.city':{title:'Code postal et ville',short:'Les deux ensemble, comme sur une enveloppe. La recherche retrouve aussi un client par sa ville.',example:'« 68000 Colmar »',trail:['contact.edit','client.line'],at:{page:'clients'}}
} satisfies Record<string,Topic>;

const lines={
 'line.label':{title:'Désignation',ask:'Comment écrire ce que je vais faire ?',says:['ajouter une ligne','ajouter une prestation','écrire le travail','décrire le travail','mettre une pièce'],
  short:'C’est le nom du travail ou de la pièce, tel que ton client va le lire. Une ligne par chose à payer.',
  how:'Écris avec tes mots. Dès que la ligne a un prix, elle est comptée, et une case vide t’attend pour la suivante.',example:'« {service} »',
  lack:'Il manque le nom du travail.',trail:['quote.edit','quote.new'],at:{page:'estimates'},point:'Écris ici ce que tu vas faire.'},
 'line.catalogue':{title:'Catalogue',ask:'Comment reprendre une prestation déjà faite ?',says:['prendre dans le catalogue','mes prestations habituelles','ne pas tout retaper'],module:'rates',
  short:'La liste de tes prestations habituelles. Choisis-en une : son nom et son prix se placent tout seuls.',
  how:'Si elle n’a pas encore de prix, écris-le dans la ligne. Pour le garder, règle tes prix dans la page « Catalogue ».',when:'La liste apparaît quand ton catalogue a au moins une prestation.',trail:['quote.edit','quote.new'],at:{page:'estimates'},point:'Choisis ici une prestation.'},
 'line.qty':{title:'Quantité',says:['combien','nombre d’heures','corriger une quantité','changer la quantité'],
  short:'Combien tu en comptes. Arwetowa multiplie la quantité par le prix.',example:'4 à 250 € donne 1 000 €.',
  lack:'Il manque une quantité.',fix:'Écris un nombre plus grand que zéro, avec deux chiffres au plus après la virgule : 2 ou 1,5.',trail:['line.row','line.label','quote.edit','quote.new'],at:{page:'estimates'},point:'Écris ici le nombre.'},
 'line.unit':{title:'Unité',says:['prix à l’heure','prix horaire','main d’œuvre','prix au mètre','mètre carré','forfait'],short:'Ce que compte la quantité : des heures, des jours, des mètres, un forfait. Ton client voit alors comment ton prix est fait.',
  example:'3 heures à 50 € donne 150 €.',later:'Laisse « unité » si tu comptes à la pièce.',trail:['line.row','line.label','quote.edit','quote.new'],at:{page:'estimates'}},
 'line.price':{title:'Prix',ask:'Quel prix je dois écrire ?',says:['mettre un prix','prix unitaire','hors taxe ou ttc','changer le prix'],
  short:'Le prix d’une seule unité, en euros. Le total se calcule tout seul.',
  how:'Si la case dit « Prix TTC », écris le prix que ton client paie, taxe comprise. La TVA est comptée dedans.',example:'250 pour 250 €, ou 49,90 pour 49 euros et 90 centimes.',
  lack:'Il manque un prix.',fix:'Écris un prix plus grand que zéro, avec deux chiffres au plus après la virgule.',trail:['line.row','line.label','quote.edit','quote.new'],at:{page:'estimates'},point:'Écris ici le prix d’une unité.'},
 'line.remove':{title:'Supprimer la ligne',says:['enlever une ligne','effacer une ligne'],short:'Enlève cette ligne du document. Les autres ne bougent pas.',
  then:'La ligne disparaît tout de suite de l’écran. Le document enregistré ne change que lorsque tu enregistres.',
  fix:'Il faut garder au moins une ligne. Pour changer la seule qui reste, écris par-dessus.',trail:['line.row','quote.edit','quote.line'],at:{page:'estimates'}},
 'line.row':{title:'Ligne terminée',ask:'Comment corriger une ligne ?',says:['modifier une ligne','rouvrir une ligne'],short:'Cette ligne est complète. Touche-la pour changer son nom, sa quantité ou son prix.',
  when:'Une ligne se replie quand elle a son nom, sa quantité et son prix.',trail:['quote.edit','quote.line'],at:{page:'estimates'},point:'Touche la ligne pour la rouvrir.'},
 'line.rate':{title:'TVA de la ligne',short:'Le taux de TVA de cette ligne seulement. Il sert quand un même document a plusieurs taux.',when:'Cette case apparaît quand tu choisis « Un taux par ligne », sous les lignes.',target:'line.tax',trail:['quote.edit','quote.new'],at:{page:'estimates'}},
 'line.tax':{title:'Taux de TVA',ask:'Quel taux de TVA choisir ?',says:['tva 10 ou 20','tva réduite','taxe'],
  short:'La taxe comprise dans tes prix. Ce choix vaut pour toutes les lignes. Le taux normal est de 20 %.',
  how:'Un taux réduit a des conditions, par exemple l’âge du logement. En cas de doute, demande à ton comptable ou aux impôts.',
  later:'« Un taux par ligne » ouvre une case de TVA sur chaque ligne.',when:'Cette case n’apparaît que si tes informations légales disent « TVA facturée ».',trail:['quote.edit','quote.new'],at:{page:'estimates'}},
 'line.total':{title:'Total',says:['le montant du devis','combien ça fait'],short:'La somme de toutes les lignes complètes. C’est ce que ton client paiera.',
  fix:'Le total ne bouge pas ? Une ligne n’a pas encore son prix ou sa quantité.',trail:['quote.edit','quote.new'],at:{page:'estimates'}}
} satisfies Record<string,Topic>;

const quotes={
 'quote.new':{title:'Nouveau devis',module:'estimates',guide:'quote',short:'Commence un devis vide. Tu choisis le client, tu écris le travail et son prix, puis tu enregistres.',
  then:'Ton client ne reçoit rien tant que tu ne l’envoies pas toi-même.',at:{page:'estimates'},point:'Touche « Devis » pour en commencer un.'},
 'quote.tabs':{title:'En attente, Acceptés, Refusés',ask:'Je ne trouve plus un devis',says:['je trouve plus mes devis','mon devis a disparu','où sont mes devis','retrouver un devis'],module:'estimates',
  short:'Tes devis sont rangés selon la réponse de ton client. Un devis qui manque est souvent dans un autre onglet.',
  how:'Regarde les trois onglets, et vide la case de recherche. « Refusés » garde aussi les devis abandonnés.',at:{page:'estimates'},point:'Touche un autre onglet.'},
 'quote.line':{title:'Un devis de la liste',says:['ouvrir un devis','voir un devis'],module:'estimates',short:'Touche la ligne pour ouvrir le devis. À droite, sous le prix, tu lis ce qui reste à faire.',
  example:'« À relancer » : ton client n’a pas répondu. « À planifier » : il a dit oui, il reste à fixer une date.',at:{page:'estimates'},point:'Touche ton devis pour l’ouvrir.'},
 'quote.reverse':{title:'Sous-traitance du bâtiment',ask:'Quand faire un devis sans TVA à une autre entreprise ?',says:['autoliquidation','sous-traitant','sous-traitance btp','c’est mon client qui paie la tva'],
  short:'Une entreprise du bâtiment te confie une partie de son chantier, et elle est à la TVA, comme toi. Ton devis est alors hors taxes, et c’est elle qui déclare la TVA. Coche la case : la mention « Autoliquidation » s’écrit toute seule.',
  how:'Vérifie que ton client est bien l’entreprise qui a le contrat avec le propriétaire. Une étude, une location de matériel ou une livraison, sans travaux, ne suivent pas cette règle.',
  example:'Une ligne à 120 € TTC, avec 20 % de TVA, devient 100 € hors taxes.',then:'La facture reprend la mention, et demande le numéro de TVA de ton client.',later:'Tu peux décocher la case tant que le devis n’est pas accepté. Tes prix reprennent leur TVA. En cas de doute, demande à ton comptable.',
  when:'Avec un métier du bâtiment, si tu factures la TVA et si ton client est un professionnel.',trail:['quote.edit']},
 'quote.housing':{title:'Logement de plus de deux ans',says:['attestation tva','tva travaux logement'],short:'Avec un taux de TVA réduit, ton client doit certifier l’âge de son logement. Coche la case : le devis porte alors le texte qu’il signe.',
  later:'Laisse la case vide si le logement est plus récent. Le taux réduit ne convient alors sans doute pas.',trail:['quote.edit']},
 'quote.label':{title:'Objet du devis',says:['titre du devis','nom du devis'],short:'Le titre du devis, pour toi et pour ton client. Tu peux laisser la case vide : elle prend le nom de la première ligne.',
  trail:['quote.edit','quote.new'],at:{page:'estimates'}},
 'quote.timing':{title:'Délai ou date de réalisation',says:['quand je vais faire le travail','date des travaux','combien de temps'],short:'Quand tu comptes faire le travail, ou combien de temps il te faut. Ton client le lit sur le devis avant de dire oui.',
  example:'« 3 jours, à partir du 12 janvier »',how:'Pas de date sûre ? Écris au moins un délai : un particulier y a droit.',trail:['quote.edit','quote.new'],at:{page:'estimates'}},
 'quote.waste':{title:'Déchets du chantier',says:['gravats','évacuer les déchets','déchetterie'],short:'Pour des travaux du bâtiment ou de jardinage, la loi demande d’écrire ce que deviennent les déchets.',
  how:'Écris la quantité que tu prévois, qui les enlève, où ils vont et combien cela coûte.',example:'« Environ 200 kg de gravats, enlevés par mes soins, déchetterie de Colmar, coût compris. »',
  later:'Arwetowa reprend ton texte sur le devis suivant. Vérifie-le à chaque fois.',trail:['quote.edit','quote.new'],at:{page:'estimates'}},
 'quote.small':{title:'Petite entreprise cliente',ask:'Un client professionnel peut-il changer d’avis ?',says:['rétractation entreprise','client professionnel rétractation'],short:'Oui, s’il signe chez lui, s’il a cinq salariés au plus, et si ces travaux ne sont pas son métier. Coche la case : le devis porte alors le formulaire, comme pour un particulier.',
  example:'Un salon de coiffure fait réparer son évier.',how:'Tu ne sais pas ? Demande-lui son nombre de salariés.',then:'Arwetowa te donne les dates après la signature : jusqu’à quand il peut renoncer, et quand tu peux encaisser.',when:'Pour un client professionnel, quand tu travailles chez lui.',see:['quote.withdrawal'],trail:['quote.edit']},
 'quote.withdrawal':{title:'Droit de rétractation',ask:'C’est quoi le droit de rétractation ?',says:['rétractation','changer d’avis','14 jours','le client annule après avoir signé','formulaire de rétractation'],
  short:'Un particulier qui signe chez lui ou à distance a 14 jours pour changer d’avis. Le devis doit alors porter un formulaire. Arwetowa le joint tout seul.',
  how:'Il signe dans tes locaux, ou il t’a demandé une réparation urgente : choisis « Pas de formulaire ». Tu fournis du matériel : choisis « avec du matériel fourni ». Sinon, ne change rien.',
  then:'Pendant les 7 premiers jours, tu ne peux rien encaisser. Arwetowa te donne les dates après la signature.',
  later:'Tu peux changer ce choix tant que le devis n’est pas accepté. Un client professionnel n’a pas ce choix, sauf une petite entreprise dont tu coches la case.',trail:['quote.edit','quote.new'],at:{page:'estimates'}},
 'quote.fold':{title:'Lieu, dates, acompte, note',ask:'Où sont l’acompte et la date de validité ?',says:['partie cachée du devis','je ne trouve pas l’acompte'],short:'Touche cette ligne pour ouvrir la suite du devis. Tout y est facultatif ou déjà rempli.',
  how:'Sous le titre, tu lis ce qui est déjà choisi : le lieu et la date de fin.',trail:['quote.edit','quote.new'],at:{page:'estimates'},point:'Touche cette ligne pour l’ouvrir.'},
 'quote.place':{title:'Lieu',ask:'Où se fera le travail de ce devis ?',says:['travail chez le client','à l’atelier','à distance'],short:'Où se fait le travail : chez ton client, dans tes locaux ou à distance.',
  then:'Sur place, ton déplacement s’ajoute s’il a un prix dans le catalogue. Ailleurs, sa ligne s’enlève.',trail:['quote.edit','quote.new'],at:{page:'estimates'}},
 'quote.address':{title:'Adresse {of}',says:['adresse du chantier','le chantier est ailleurs'],short:'À remplir seulement si le travail ne se fait pas à l’adresse du client. Elle sert aussi au bouton « Itinéraire ».',
  example:'La maison de vacances de Mme Muller.',trail:['quote.edit','quote.new'],at:{page:'estimates'}},
 'quote.date':{title:'Date du devis',short:'Le jour où tu fais ce devis. C’est aujourd’hui, sauf si tu recopies un devis déjà donné.',lack:'Il manque la date du devis.',
  fix:'La date ne peut pas être dans le futur.',trail:['quote.edit','quote.new'],at:{page:'estimates'}},
 'quote.until':{title:'Valable jusqu’au',ask:'Combien de temps mon devis est-il valable ?',says:['durée de validité','devis expiré','date limite du devis'],
  short:'Jusqu’à ce jour, tu tiens les prix de ce devis. Arwetowa propose 30 jours.',
  then:'Après cette date, le devis est marqué « Expiré ». Tu peux encore le faire signer, ou en faire un nouveau.',lack:'Il manque la date de fin de validité.',fix:'Cette date doit être après la date du devis.',trail:['quote.edit','quote.new'],at:{page:'estimates'}},
 'quote.deposit':{title:'Acompte demandé (%)',ask:'C’est quoi un acompte ?',says:['demander de l’argent avant','demander une avance','arrhes','30 pour cent','acompte de 30 %','payer une partie à la commande'],
  short:'C’est la part du prix que tu demandes à l’avance. Pour un devis de 1 000 €, écris 30 si tu veux demander 300 €.',
  how:'Écris un pourcentage, sans le signe %. Le montant s’affiche juste en dessous. Laisse la case vide si tu ne demandes rien.',
  example:'Quand ces 300 € auront été versés et enregistrés, il restera 700 € à payer.',
  then:'Le devis demande cette somme à ton client. Écrire 30 ne le marque pas comme ayant payé.',
  later:'Tu peux changer ce chiffre tant que le devis n’est pas accepté. Quand l’argent arrive, note-le avec « Encaisser l’acompte ».',
  fix:'Écris un nombre entier entre 0 et 100.',trail:['quote.edit','quote.new'],at:{page:'estimates'},point:'Écris ici le pourcentage que tu veux demander.',see:['quote.collect']},
 'quote.fee':{title:'Prix de ce devis',says:['devis payant','faire payer le devis'],short:'Un devis est gratuit, sauf si tu l’as dit avant à ton client. Laisse la case vide si le tien est gratuit.',
  fix:'Écris un prix en euros, ou vide la case.',trail:['quote.edit','quote.new'],at:{page:'estimates'}},
 'quote.note':{title:'Note pour ton client',says:['ajouter un mot sur le devis','commentaire pour le client'],short:'Un message écrit en bas du devis. Ton client le lit.',example:'« Merci de libérer l’accès avant mon arrivée. »',
  later:'Pour une note que toi seul dois voir, écris-la plutôt sur la fiche du client, dans « Notes internes ».',trail:['quote.edit','quote.new'],at:{page:'estimates'}},
 'quote.save':{title:'Enregistrer le devis',says:['valider le devis','finir le devis'],short:'Garde le devis dans ton espace et lui donne un numéro.',
  then:'Ton client ne reçoit rien. Tu vois le devis tel qu’il le lira, puis tu choisis : l’envoyer, le faire signer ou le corriger.',later:'Oui. Tu peux le modifier tant qu’il n’est pas accepté.',
  fix:'Il faut un client, et au moins une ligne avec son nom, sa quantité et son prix.',point:'Touche ici quand tout est bon.',trail:['quote.edit','quote.new'],at:{page:'estimates'}},
 'quote.state':{title:'État du devis',ask:'Que veut dire « En attente » ou « Expiré » ?',says:['où en est ce devis','devis accepté','devis refusé'],short:'« En attente » : ton client n’a pas répondu. « Accepté » : il a dit oui. « Expiré » : la date de validité est passée.',
  how:'« Refusé » : il a dit non. « Abandonné » : il avait dit oui, puis il a renoncé.',trail:['quote.line'],at:{page:'estimates'}},
 'quote.client':{title:'Voir le client',short:'Ouvre la fiche de ton client, avec son téléphone, son adresse et son historique.',trail:['quote.line'],at:{page:'estimates'}},
 'quote.collect':{title:'Encaisser l’acompte',ask:'Mon client m’a versé l’acompte. Que faire ?',says:['j’ai reçu l’acompte','le client a payé l’acompte','noter un acompte','avance reçue','facture d’acompte'],guide:'collect',module:'estimates',
  short:'Quand ton client t’a vraiment versé l’acompte, note ici le montant, le jour et le moyen de paiement.',
  how:'Ouvre le devis accepté, puis touche « Encaisser l’acompte », ou « Noter un acompte » tout en bas.',when:'Fais d’abord accepter le devis. Le bouton apparaît ensuite sur sa fiche.',
  then:'La somme entre dans ton journal. Avec le module Facturation, la facture d’acompte se crée aussi. Sans lui, fais-la ailleurs. Aucune carte n’est débitée.',
  later:'Un acompte noté ne se modifie plus. Tu peux l’annuler ou le rendre en entier depuis sa ligne.',trail:['quote.agree','quote.line'],at:{page:'estimates',tab:1},see:['quote.deposit']},
 'quote.job':{title:'Voir {the}',short:'Ouvre {the} qui vient de ce devis : la date, le lieu et ce qu’il reste à faire.',when:'Le bouton apparaît quand {the} est dans ton planning.',trail:['quote.line'],at:{page:'estimates',tab:1}},
 'quote.plan':{title:'Planifier {the}',ask:'Le devis est accepté. Que faire ?',says:['fixer une date après le devis','planifier un devis accepté'],module:'estimates',
  short:'Choisis le jour et l’heure du travail. Le client et le prix accepté sont repris du devis.',
  then:'Le travail entre dans ton planning. Ton client n’est pas prévenu : c’est à toi de le faire.',
  when:'Le bouton apparaît quand le devis est accepté, tant que le travail n’est pas dans ton planning.',trail:['quote.agree','quote.line'],at:{page:'estimates',tab:1}},
 'quote.agree':{title:'Accord du client',ask:'Comment faire signer un devis ?',says:['faire signer','faire signer le devis','signature du client','le client accepte','le client a dit oui','bon pour accord'],module:'estimates',guide:'agree',
  short:'Quand ton client dit oui, garde sa réponse ici. Il signe au doigt sur ton écran, ou tu notes un devis déjà signé sur papier.',
  then:'Le devis ne change plus. Arwetowa garde en preuve l’heure, l’appareil, sa connexion internet et un code propre à ce devis.',
  later:'Un devis accepté ne se modifie pas. Si ton client renonce, tu peux l’abandonner et en faire un nouveau.',when:'Le bouton apparaît tant que le devis attend une réponse.',trail:['quote.line'],at:{page:'estimates'},point:'Touche ici quand ton client est d’accord.'},
 'quote.send':{title:'Envoyer le devis',ask:'Comment envoyer un devis ?',says:['envoyer le devis au client','envoyer par mail','envoyer par sms','whatsapp'],module:'estimates',guide:'send',
  short:'Arwetowa écrit le message et prépare le PDF. C’est toi qui l’envoies, avec ton e-mail ou ta messagerie.',
  how:'Télécharge ou partage d’abord le PDF, plus bas sur cette fiche. Le message ne le joint pas tout seul.',
  then:'Le bouton ouvre le message prêt à partir. Rien n’est envoyé tant que tu ne l’as pas fait toi-même.',when:'Un devis refusé ou abandonné n’a pas ce bouton. Le bouton s’appelle « Relancer » quand il est temps de relancer ton client.',trail:['quote.line'],at:{page:'estimates'},point:'Touche ici pour voir le message.'},
 'quote.edit':{title:'Modifier le devis',ask:'Comment corriger un devis ?',says:['changer un devis','corriger un devis','me suis trompé sur le devis','enlever 50 euros sur un devis'],module:'estimates',
  short:'Rouvre le devis pour changer le client, les lignes, les prix ou les dates.',
  now:scene=>stateIn(scene)==='agreed'?'Ce devis est accepté : il ne change plus. Fais-en un nouveau avec « Dupliquer », puis fais-le signer.':['refused','dropped'].includes(stateIn(scene)??'')?'Ce devis est classé. Touche « Rouvrir » pour pouvoir le modifier.':'',
  how:'Si tu as déjà envoyé le PDF, renvoie le nouveau.',when:'Le bouton apparaît tant que le devis attend une réponse.',
  later:'Une fois accepté, un devis ne change plus. Pour un autre prix, duplique-le et fais signer le nouveau.',trail:['quote.line'],at:{page:'estimates'},point:'Touche « Modifier ».',see:['quote.copy']},
 'quote.reopen':{title:'Rouvrir le devis',says:['le client a changé d’avis finalement oui'],module:'estimates',short:'Remet ce devis en attente, comme avant la réponse de ton client. Son numéro ne change pas.',
  then:'Un devis refusé peut de nouveau être modifié ou signé. Un devis accepté puis abandonné redevient accepté.',when:'Le bouton apparaît sur un devis refusé ou abandonné.',trail:['quote.line'],at:{page:'estimates',tab:2}},
 'quote.copy':{title:'Dupliquer le devis',ask:'Comment refaire le même devis ?',says:['je veux la même chose que la dernière fois','refaire le même devis','copier un devis','repartir d’un ancien devis','même devis pour un autre client'],module:'estimates',guide:'again',
  short:'Crée un nouveau devis avec les mêmes lignes et les mêmes prix. L’ancien ne change pas.',
  how:'Vérifie les prix et la date de validité. Tu peux aussi changer le client.',then:'Rien n’est créé tant que tu n’as pas enregistré. Le nouveau devis aura son propre numéro.',trail:['quote.line'],at:{page:'estimates'},point:'Touche « Dupliquer ».'},
 'quote.refused':{title:'Refusé par le client',says:['le client a dit non','classer un devis'],module:'estimates',short:'Range ce devis dans « Refusés ». Il ne sera plus à relancer.',then:'Ton client ne reçoit rien. Le devis et ses prix restent gardés.',later:'Si ton client revient, touche « Rouvrir ».',when:'Le lien apparaît tant que le devis attend une réponse.',trail:['quote.line'],at:{page:'estimates'}},
 'quote.dropped':{title:'Le client renonce',says:['le client annule le devis signé','le client se rétracte'],module:'estimates',short:'Ton client avait accepté, puis il ne veut plus. Le devis passe dans « Refusés », avec la mention « Abandonné ».',
  then:'L’accord et sa preuve restent gardés. S’il change d’avis dans son délai, rends-lui tout l’acompte dans les 14 jours.',later:'Tu peux rouvrir le devis : il redevient accepté.',when:'Le lien apparaît sur un devis accepté, tant que le travail n’est pas planifié.',trail:['quote.line'],at:{page:'estimates',tab:1}},
 'quote.remove':{title:'Supprimer le devis',says:['effacer un devis'],module:'estimates',short:'Efface ce devis pour de bon. Une fenêtre te demande de confirmer.',then:'Une fois confirmé, il disparaît de tes devis. Ton client n’est pas prévenu.',
  later:'Il ne revient qu’avec une sauvegarde faite avant. Ton client a dit non ? « Refusé par le client » le garde.',when:'Le lien n’est plus là quand le devis est accepté.',trail:['quote.line'],at:{page:'estimates'}},
 'quote.issuer':{title:'Informations légales manquantes',short:'Un devis doit dire qui tu es : ton nom, ton adresse et ton numéro SIREN. Remplis-les une fois, ils servent pour tous tes documents.',at:{panel:'issuer'},target:'issuer.form'},
 'quote.paper':{title:'Le devis de ton client',ask:'Que voit mon client ?',says:['voir le devis','aperçu du devis','relire le devis'],module:'estimates',short:'Le devis exactement comme ton client le lira, avec tes informations et les textes demandés par la loi.',
  how:'Relis le nom, les lignes et le total avant de l’envoyer.',trail:['quote.line'],at:{page:'estimates'}},
 'quote.rights':{title:'Droit de rétractation et formulaire',short:'Le texte officiel et le formulaire que ton client peut te renvoyer pour changer d’avis. Ils font partie du devis.',target:'quote.paper',trail:['quote.line'],at:{page:'estimates'}},
 'pdf.download':{title:'Télécharger le PDF',ask:'Comment avoir le PDF ?',says:['enregistrer en pdf','fichier du devis','pdf de la facture'],short:'Garde le document sur ton appareil, dans un fichier que tu peux envoyer ou imprimer.',
  how:'Cherche-le ensuite dans l’application « Fichiers » ou dans tes téléchargements.',trail:['quote.line'],at:{page:'estimates'},point:'Touche ici pour garder le PDF.'},
 'pdf.share':{title:'Partager le PDF',says:['envoyer le pdf','joindre le pdf'],short:'Ouvre les applications de ton téléphone : messages, e-mail, WhatsApp. Choisis la tienne, et le PDF est déjà joint.',
  then:'C’est ton application qui envoie. Arwetowa ne sait pas si ton client a reçu le document.',when:'Ce bouton n’existe pas sur tous les appareils. S’il manque, télécharge le PDF, puis joins-le à ton message.',target:'pdf.download',trail:['quote.line'],at:{page:'estimates'}},
 'pdf.print':{title:'Imprimer ou enregistrer',says:['imprimer','imprimante','version papier'],short:'Ouvre la fenêtre d’impression de ton appareil. Elle sait aussi enregistrer en PDF.',target:'pdf.download'},
 'agree.signer':{title:'Nom du signataire',short:'La personne qui signe, en toutes lettres. C’est souvent ton client, parfois son conjoint ou un responsable.',lack:'Il manque le nom de la personne qui signe.',trail:['quote.agree','quote.line'],at:{page:'estimates'}},
 'agree.written':{title:'Devis déjà signé sur papier',ask:'Mon client a déjà signé un papier. Que faire ?',says:['le client a signé le papier','accord par mail'],short:'Coche cette case si ton client a signé une feuille, ou t’a dit oui par écrit. Il n’a alors pas besoin de signer sur ton écran.',
  later:'Garde le papier ou le message : c’est lui la preuve.',trail:['quote.agree','quote.line'],at:{page:'estimates'}},
 'agree.date':{title:'Date de l’accord',short:'Le jour où ton client a signé ou répondu.',fix:'Elle ne peut être ni avant la date du devis, ni dans le futur.',lack:'Il manque la date de l’accord.',target:'agree.written',trail:['quote.agree','quote.line'],at:{page:'estimates'}},
 'agree.sign':{title:'Signature du client',ask:'Comment signer sur l’écran ?',says:['signer au doigt','la signature ne marche pas'],short:'Tends ton appareil à ton client. Il signe dans le cadre, avec son doigt.',
  how:'La signature est ratée ? « Effacer » vide le cadre, et il recommence.',fix:'Il faut un tracé, pas un simple point. S’il est trop long, efface-le et recommence.',trail:['quote.agree','quote.line'],at:{page:'estimates'},point:'Ton client signe ici, avec son doigt.'},
 'agree.clear':{title:'Effacer la signature',short:'Vide le cadre pour recommencer. Rien n’est gardé tant que tu n’as pas enregistré.',target:'agree.sign'},
 'agree.early':{title:'Commencer avant la fin du délai',ask:'Puis-je commencer tout de suite ?',says:['commencer tout de suite','ne pas attendre 14 jours'],short:'Un particulier a 14 jours pour changer d’avis. S’il veut que tu commences avant, il doit le demander : c’est lui qui coche.',
  later:'Sans cette case, attends la fin du délai, sauf pour une réparation urgente qu’il t’a demandée.',target:'agree.sign',trail:['quote.agree','quote.line'],at:{page:'estimates'}},
 'agree.save':{title:'Enregistrer l’accord',short:'Garde l’accord de ton client, avec sa preuve.',then:'Le devis passe en « Accepté » et ne change plus. Aucun message ne part. Tu peux ensuite fixer la date du travail.',
  later:'Il ne se modifie plus. Si ton client renonce, tu pourras l’abandonner.',trail:['quote.agree','quote.line'],at:{page:'estimates'}}
} satisfies Record<string,Topic>;

const saves={
 'entry.remove':{title:'Supprimer',ask:'Que se passe-t-il si je supprime ?',says:['effacer une fiche','supprimer un client','supprimer une dépense','corbeille'],short:'Ouvre une fenêtre qui te demande de confirmer. Rien n’est effacé avant.',
  then:'Si tu confirmes, la fiche disparaît pour de bon. Seule une sauvegarde faite avant peut la remettre, sauf pour un client.',fix:'Une fiche liée à une autre ne s’efface pas : un client qui a des devis ou des {many}, par exemple.',target:''},
 'client.save':{title:'Enregistrer le client',short:'Garde la fiche dans ta liste « Clients ».',then:'Ton client ne reçoit rien. Tu le retrouves ensuite dans la liste quand tu fais un devis ou une fiche.',later:'Oui. Tu peux la modifier quand tu veux. Un devis déjà accepté et une facture déjà émise gardent le nom et l’adresse de leur jour.',
  fix:'Il faut au moins un nom. L’e-mail et le téléphone sont vérifiés s’ils sont remplis.',target:'client.full',trail:['new.person','nav.add'],at:{page:'home'}},
 'visit.save':{title:'Enregistrer {the}',short:'Garde {the} dans ton planning.',then:'Ton client n’est pas prévenu : c’est à toi de le faire.',later:'Oui, tant que rien n’est signé, réglé ou facturé.',target:'new.visit',trail:['nav.add'],at:{page:'home'}},
 'report.save':{title:'Terminer {the}',short:'Garde ce que tu as fait, avec la signature si ton client a signé.',then:'La fiche passe en « Terminé{e} ». Aucun message ne part.',later:'Un compte rendu signé ne se modifie plus. Sans signature, tu peux le compléter tant que rien n’est payé ni facturé.',fix:'Sans réseau, le compte rendu est gardé sur cet appareil. Il part tout seul quand Arwetowa est ouvert avec du réseau.',when:'Quand c’est déjà terminé, le bouton s’appelle « Enregistrer le rapport ».',target:''},
 'expense.save':{title:'Enregistrer la dépense',module:'finance',short:'Garde la dépense. Elle compte dans tes finances du mois, à la date que tu as choisie.',then:'Elle s’ajoute aux dépenses de ce mois et au bilan de l’année. Aucun paiement ne part.',later:'Oui. Tu peux la modifier ou la supprimer.',target:'new.expense',trail:['nav.add'],at:{page:'home'}},
 'task.save':{title:'Enregistrer le rappel',module:'tasks',short:'Garde le rappel. Il apparaît sur l’accueil le jour choisi.',then:'Personne n’est prévenu. Ton téléphone ne sonne que si tu mets aussi le rappel dans ton agenda.',later:'Oui. Tu peux changer la date, le texte, ou le cocher quand c’est fait.',target:'new.task',trail:['nav.add'],at:{page:'home'}},
 'device.save':{title:'Enregistrer la fiche',module:'devices',short:'Garde la fiche de {thething}, rangée avec son client.',then:'La date que tu as notée est signalée 30 jours avant. Ton client n’est pas prévenu.',later:'Oui. Tu peux la modifier quand tu veux.',target:'new.device',trail:['nav.add'],at:{page:'home'}}
} satisfies Record<string,Topic>;

const messages={
 'message.subject':{title:'Objet de l’e-mail',short:'Le titre que ton client voit avant d’ouvrir l’e-mail. Il est déjà écrit, et tu peux le changer.',target:'message.body',trail:['quote.send','quote.line'],at:{page:'estimates'}},
 'message.body':{title:'Message',ask:'Je peux changer le message ?',says:['écrire au client','modifier le message'],short:'Arwetowa a préparé le texte. Relis-le et change ce que tu veux : c’est toi qui l’envoies.',
  later:'Tes changements ne servent que pour ce message. Ils ne sont pas gardés.',trail:['quote.send','quote.line'],at:{page:'estimates'}},
 'message.mail':{title:'Ouvrir l’e-mail',ask:'Comment l’envoyer par e-mail ?',short:'Ouvre ton application d’e-mail, avec l’adresse, l’objet et le texte déjà remplis.',how:'Ajoute le PDF en pièce jointe, relis, puis envoie depuis ton application.',
  then:'Rien ne part tant que tu n’as pas touché « Envoyer » dans ton e-mail.',when:'Le bouton n’apparaît que si la fiche du client a une adresse e-mail. Sinon, copie le message.',target:'message.body',trail:['quote.send','quote.line'],at:{page:'estimates'}},
 'message.copy':{title:'Copier le message',ask:'Comment l’envoyer par SMS ?',says:['coller dans un sms'],short:'Garde le texte en mémoire dans ton téléphone. Ouvre ensuite ton SMS ou ta messagerie, appuie longtemps dans la case, puis choisis « Coller ».',
  fix:'Le bouton attend un message : écris au moins un mot dans la case.',target:'message.body',trail:['quote.send','quote.line'],at:{page:'estimates'}},
 'message.share':{title:'Partager le message',short:'Ouvre la liste de tes applications pour envoyer ce texte. Le PDF n’est pas joint par ce bouton.',how:'Pour envoyer le devis lui-même, utilise « Partager le PDF ».',
  fix:'Le bouton attend un message : écris au moins un mot dans la case.',target:'message.body',trail:['quote.send','quote.line'],at:{page:'estimates'}},
 'message.done':{title:'Relance faite',says:['j’ai relancé le client','enlever un devis de la liste à relancer'],module:'estimates',short:'À toucher après ton message ou ton appel. Le devis sort de ta liste « À relancer ».',
  then:'Arwetowa garde la date de ta relance. Il ne peut pas savoir si ton message est vraiment parti.',when:'Le bouton apparaît sous le message d’un devis à relancer.',target:'quote.send',trail:['quote.line'],at:{page:'estimates'}}
} satisfies Record<string,Topic>;

const identity={
 'issuer.form':{title:'Statut',says:['auto-entrepreneur','micro-entreprise','entreprise individuelle ou société'],short:'« Entreprise individuelle » si tu travailles à ton nom, micro-entreprise comprise. « Société » pour une SARL, une EURL ou une SAS.',
  lack:'Il manque ton statut.',at:{panel:'issuer'}},
 'issuer.legal':{title:'Nom officiel',says:['raison sociale','dénomination sociale'],short:'Pour une entreprise individuelle, ton prénom et ton nom. Pour une société, le nom écrit sur son Kbis.',
  later:'Le nom que tes clients connaissent se change dans « Réglages ».',lack:'Il manque ton nom officiel.',at:{panel:'issuer'}},
 'issuer.company':{title:'Forme juridique et capital',short:'Les deux sont sur les papiers de ta société. La loi les demande sur ses documents.',example:'« SARL » et « 5 000 € »',when:'Ces cases apparaissent quand tu choisis « Société ».',lack:'Il manque la forme juridique ou le capital.',target:'issuer.form',at:{panel:'issuer'}},
 'issuer.siret':{title:'SIRET, pour les factures électroniques',short:'Tes 14 chiffres. Ils ne s’écrivent pas sur la facture : ils entrent dans le fichier Factur-X, pour les logiciels de tes clients.',fix:'Laisse vide si tu ne les as pas. Les 9 premiers doivent être ceux de ton SIREN.',at:{panel:'issuer'}},
 'issuer.siren':{title:'SIREN',ask:'C’est quoi le SIREN ? Où le trouver ?',says:['numéro siret','siret','kbis','numéro d’entreprise','mon numéro siren'],short:'Le numéro de ton entreprise, en 9 chiffres. Ce sont aussi les 9 premiers chiffres de ton SIRET.',
  how:'Il est sur tes papiers de l’Urssaf, de l’Insee ou de la chambre des métiers. Tu peux aussi chercher ton nom sur annuaire-entreprises.data.gouv.fr.',
  fix:'Écris 9 chiffres, sans lettre. Arwetowa vérifie qu’ils vont ensemble : relis-les un par un.',lack:'Il manque ton numéro SIREN.',at:{panel:'issuer'},
  later:'Il ne change plus après ta première facture.'},
 'issuer.address':{title:'Adresse du siège',short:'L’adresse officielle de ton entreprise. C’est souvent la tienne.',lack:'Il manque l’adresse de ton entreprise.',at:{panel:'issuer'}},
 'issuer.contact':{title:'Téléphone et e-mail',short:'Ils sont écrits sur tes devis pour que ton client puisse te joindre.',fix:'Le téléphone n’accepte que des chiffres, des espaces, des points, des tirets et le signe +. L’e-mail a un @.',at:{panel:'issuer'}},
 'issuer.tax':{title:'Régime de TVA',ask:'Est-ce que je facture la TVA ?',says:['franchise en base','je suis en micro','tva ou pas tva','auto-entrepreneur tva'],
  short:'« Franchise en base » si tu ne factures pas la TVA, ce qui est courant en micro-entreprise. « TVA facturée » si tu la fais payer et la reverses.',
  how:'Regarde ton courrier des impôts, ou demande à ton comptable. Une erreur ici fausse tous tes documents.',
  then:'En franchise, tes documents portent la mention prévue par la loi. Sinon, ils montrent la TVA de chaque ligne.',lack:'Il manque ton régime de TVA.',at:{panel:'issuer'}},
 'issuer.vat':{title:'Numéro de TVA français',short:'Il commence par FR, suivi de 2 caractères et de ton SIREN. Il est sur ton courrier des impôts.',fix:'Il finit forcément par ton SIREN. Vérifie les deux.',when:'Cette case apparaît quand tu choisis « TVA facturée ».',lack:'Il manque ton numéro de TVA.',target:'issuer.tax',at:{panel:'issuer'}},
 'issuer.debits':{title:'Option pour les débits',short:'À cocher seulement si tu as choisi avec les impôts de payer la TVA dès la facture, sans attendre l’argent. Dans le doute, laisse vide.',when:'Cette case apparaît quand tu choisis « TVA facturée ».',target:'issuer.tax',at:{panel:'issuer'}},
 'issuer.insurance':{title:'Assurance professionnelle',says:['décennale','assurance obligatoire'],short:'Si ton métier doit être assuré, la loi demande de l’écrire sur chaque devis et facture : l’assureur, son adresse et la zone couverte.',
  later:'Si ton métier n’est pas concerné, laisse la case vide.',at:{panel:'issuer'}},
 'issuer.mediator':{title:'Médiateur de la consommation',says:['c’est quoi un médiateur'],short:'Une personne neutre à qui ton client peut s’adresser s’il n’est pas d’accord avec toi. La loi t’en demande un dès que tu travailles pour des particuliers.',
  how:'Écris son nom, son adresse et son site. Ta chambre des métiers ou ta fédération peut t’en indiquer un.',at:{panel:'issuer'}},
 'issuer.prefix':{title:'Préfixe',short:'Les premiers signes du numéro de tes factures. Garde F- si tu n’as pas de raison d’en changer.',example:'Avec F- et 1, ta première facture porte le numéro F-000001.',
  later:'Il ne change plus après ta première facture.',fix:'Il n’accepte que des lettres majuscules, des chiffres et des tirets.',lack:'Il manque le début du numéro de tes factures.',at:{panel:'issuer'}},
 'issuer.initial':{title:'Premier numéro',ask:'Quel numéro donner à ma première facture ?',says:['numéro de facture','continuer mes anciens numéros'],short:'Mets 1 si tu n’as jamais fait de facture. Sinon, continue la suite de tes anciens numéros.',
  example:'Ta dernière facture porte le numéro 41 : écris 42.',later:'Il ne change plus après ta première facture, car la loi demande une suite sans trou.',lack:'Il manque ton premier numéro de facture.',at:{panel:'issuer'}},
 'issuer.delay':{title:'Délai de paiement',short:'Combien de jours tu laisses à ton client pour payer. Écris 0 s’il paie tout de suite.',fix:'Écris un nombre entre 0 et 60.',lack:'Il manque le délai de paiement.',at:{panel:'issuer'}},
 'issuer.instructions':{title:'Instructions de règlement',says:['iban','rib','comment le client me paie','coordonnées bancaires'],short:'Dis à ton client comment te payer : espèces, chèque, ou virement avec ton IBAN. Le texte est écrit sur tes documents.',
  lack:'Il manque la façon de te payer.',at:{panel:'issuer'}},
 'issuer.mentions':{title:'Mentions complémentaires',short:'Ce que ta situation demande d’ajouter, par exemple ton numéro d’inscription. Laisse vide si tu n’as rien à écrire.',at:{panel:'issuer'}},
 'issuer.save':{title:'Enregistrer mes informations',short:'Garde tes informations légales. Elles sont ensuite reprises sur chaque devis et chaque facture.',then:'Rien n’est envoyé à l’administration ni à tes clients.',
  later:'Corrige-les dans « Réglages » ou « Facturation ». Un document déjà signé ou déjà émis garde celles de son jour.',fix:'Une case obligatoire est vide ou mal écrite. Le SIREN et la TVA sont vérifiés.',at:{panel:'issuer'}}
} satisfies Record<string,Topic>;

const written={...everywhere,...home,...adding,...clients,...lines,...quotes,...saves,...messages,...identity,...workTopics,...moneyTopics,...settingsTopics,...salesTopics,...estateTopics,...templateTopics,...followedTopics,...ticketTopics,...outsideTopics,...invoiceTopics,...tongueTopics,...fieldTopics,...teamTopics,...portalTopics,...siteTopics,...paperTopics,...proofTopics,...recordTopics};
export type TopicId=keyof typeof written;
// Les cases des fiches simples ont leur aide dans « helpKinds.ts ». Une explication écrite à la main passe avant celle qui sort de la description.
export const topics:typeof written&Record<string,Topic>={...kindTopics,...written};
// Les moments de doute se cherchent aussi : ils ouvrent leur page, qui regarde l'écran avant de répondre.
export const moments={
 lost:{title:'Je suis perdu',says:['où j’en suis','je ne comprends rien','je ne sais plus quoi faire','je comprends rien à cet écran']},
 stuck:{title:'Pourquoi c’est bloqué ?',says:['ça ne marche pas','ça bloque','le bouton est gris','le bouton ne répond pas','rien ne se passe','message d’erreur','un message en rouge','le champ est rouge','impossible d’enregistrer','ça n’enregistre pas']},
 mistake:{title:'J’ai fait une erreur',says:['je me suis trompé','corriger une erreur','annuler ce que j’ai fait','je me suis trompé de montant','mauvais montant','mauvais prix']}
} satisfies Record<'lost'|'stuck'|'mistake',Pick<Topic,'title'|'says'>>;
export const library={...moments,...topics};
