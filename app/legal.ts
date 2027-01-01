import {current} from './agreement';
import {arrivalHours} from './arrival';
import {clauses} from './clauses';
import type {LegalPath} from './legal-links';
import {addonDays} from './extras';
import {missionDays} from './mission';
import {dropsPerDay,shareDays} from './papers';
import {announced} from './photos';
import {host,publisher} from './publisher';

// Un paragraphe, ou une liste. « [texte](adresse) » donne un lien.
export type Block=string|readonly string[];
export type Section={title:string;level:2|3|4;body:readonly Block[]};
// « from » : le jour où une nouvelle version vaut pour un compte déjà ouvert.
export type LegalText={updated:string;from?:string;intro:readonly Block[];sections:readonly Section[]};

// Vrai tant qu'un avocat n'a pas relu ces textes et qu'il reste une ligne entre crochets.
export const draft=true;

const mail=`[${publisher.email}](mailto:${publisher.email})`,who=`${publisher.name}, entrepreneur individuel (EI), sous le nom commercial ${publisher.brand}`;
// Les deux textes que l'artisan accepte ensemble ont la même version. Les changer demande une ligne de plus dans « agreement.ts ».
const agreed={updated:current.version,from:current.from};
const cloudflareTerms='https://www.cloudflare.com/cloudflare-customer-dpa/';

const notices:LegalText={updated:'2026-12-31',intro:[],sections:[
  {title:'Éditeur',level:2,body:[
    `Arwetowa est édité par ${who}.`,
    [
      `Adresse : ${publisher.address}`,
      `E-mail : ${mail}`,
      `Téléphone : [${publisher.phone}](tel:+33${publisher.phone.replace(/\s/g,'').slice(1)})`,
      `Registre national des entreprises (RNE) : ${publisher.siren}`,
      `SIRET : ${publisher.siret}`,
      'TVA non applicable, article 293 B du code général des impôts (article L. 233-3 du code des impositions sur les biens et services à partir du 1er janvier 2027)'
    ],
    `Directeur de la publication : ${publisher.name}.`]},
  {title:'Hébergeur',level:2,body:[
    host.name,
    [`Adresse : ${host.address}`,`Téléphone : [${host.phone}](tel:${host.phone.replace(/\s/g,'')})`]]},
  // Une page publique est écrite par une entreprise, pas par Arwetowa. Celui qui la signale n'a pas de compte : il est vouvoyé.
  {title:'Signaler un contenu',level:2,body:[
    'Les sites et les cartes de visite dont l’adresse contient « /s/ » ou « /c/ » sont écrits par des entreprises qui utilisent Arwetowa. Les avis viennent de leurs clients.',
    `Un contenu vous paraît contraire à la loi ? Écrivez à ${mail}, en français ou en anglais, avec :`,
    [
      'l’adresse exacte de la page, et le passage ou l’avis en cause ;',
      'ce qui est contraire à la loi, et pourquoi ;',
      'votre nom et votre adresse e-mail. Ils ne sont pas demandés pour signaler une image sexuelle d’un enfant ;',
      'une phrase qui dit que vous êtes de bonne foi.'
    ],
    'Vous recevez un accusé de réception, puis la décision et sa raison. Si une page ou un avis est retiré, l’entreprise en reçoit aussi la raison. Vous pouvez contester la décision à la même adresse, ou devant un tribunal. Les autorités peuvent aussi écrire à cette adresse.']},
  {title:'Logiciels libres',level:2,body:[
    'Arwetowa utilise des logiciels libres. Leurs auteurs et leurs licences sont dans [ce fichier](/licences.txt).']}
]};

// « photos » : ce qui s'écrit seulement quand leur rangement est ouvert (README, « Ouvrir les photos »). Avant, aucun texte n'en parle.
const privacy=(photos:boolean):LegalText=>({updated:'2026-12-31',intro:[
  'Cette page dit ce qu’Arwetowa garde sur toi, pourquoi, combien de temps, et ce que tu peux demander.'
],sections:[
  {title:'Qui est responsable',level:2,body:[
    `Pour ton compte et le profil de ton entreprise, c’est ${publisher.name} (${publisher.brand}), ${publisher.address}. Tu peux écrire à ${mail} ou appeler le ${publisher.phone}.`,
    'Pour les fiches de tes clients, c’est toi. Arwetowa les garde pour toi et suit tes instructions. Le [contrat de sous-traitance](/sous-traitance) fixe les règles.',
    'Si une entreprise t’a invité dans son équipe, c’est elle qui répond de tes travaux, de tes heures, de tes absences et de tes messages. Adresse-toi à elle pour les consulter ou les corriger.']},
  {title:'Ce qui est gardé, et combien de temps',level:2,body:[]},
  {title:'Ton compte',level:3,body:['Ton adresse e-mail et la date de création, pour te connecter. Tant que ton compte est ouvert, puis 30 jours. Si tu ne crées pas d’entreprise, il s’efface quand ta connexion prend fin. Ton adresse est aussi sur la liste des invités : elle en est retirée dans le mois qui suit l’effacement.']},
  {title:'Ta place dans une équipe',level:3,body:['Une invitation garde ton nom, ton adresse e-mail et ton rôle pendant 14 jours, puis elle s’efface. Dans l’équipe, tes responsables voient ton nom, ton adresse e-mail, ton rôle, le coût d’une heure s’ils l’écrivent, tes travaux, tes heures, tes absences, tes messages et les fiches que tu changes. Quand tu pars, ton accès s’arrête tout de suite. Ton nom reste 5 ans au plus sur ce que tu as fait, puis il disparaît. La liste de qui a changé une fiche s’efface au bout de 12 mois.']},
  {title:'Ton accord',level:3,body:['Quand tu acceptes les conditions et le contrat : la date, l’heure et la version des textes, pour en garder la preuve. Tant que ton compte est ouvert, puis 30 jours.']},
  {title:'Ton entreprise',level:3,body:['Le nom, le contact, l’adresse, le métier, les tarifs et les mentions de tes documents (SIREN, TVA, assureur, médiateur), pour préparer tes devis et tes factures. Tant que ton compte est ouvert, puis 30 jours.']},
  {title:'Ton site et ta carte',level:3,body:['Si tu les publies, ce que tu y mets est visible de tous : nom, téléphone, adresse e-mail, horaires, prix'+(photos?', photos':'')+' et mentions légales. Rien n’est public avant que tu appuies sur « Publier », et tu peux tout retirer. Une autre page ou un moteur de recherche peut en avoir gardé une copie.']},
  {title:'Les autres logiciels que tu relies',level:3,body:['Si tu donnes un accès à un autre logiciel ou à un agenda, la base garde son nom, ce qu’il permet, son empreinte et le dernier jour où il a servi. Tant que tu ne le coupes pas, puis il s’efface. Ce logiciel reçoit les fiches que tu lui ouvres : c’est toi qui le choisis, et Arwetowa ne sait pas ce qu’il en fait.']},
  {title:'Ta connexion',level:3,body:['Le code reçu par e-mail dure 10 minutes. Ta connexion dure 30 jours au plus, et tu peux la fermer sur tous tes appareils. La base garde seulement une empreinte du code et de la connexion : elle ne permet pas de les retrouver. Une empreinte périmée est effacée la nuit suivante au plus tard.']},
  {title:'L’activité de ton compte',level:3,body:['Pour que tu repères une connexion qui n’est pas la tienne, Arwetowa note tes connexions et tes gestes sensibles, comme supprimer une fiche. Il garde l’heure et le type d’appareil pendant 12 mois, sans adresse IP ni nom de client. Tu les lis dans les réglages.']},
  {title:'La double vérification',level:3,body:['Elle est facultative. Si tu l’actives, la base garde la clé de ton application de codes, chiffrée, et l’empreinte de tes codes de secours. Tout s’efface quand tu l’arrêtes, ou avec ton compte.']},
  {title:'Sur ton appareil',level:3,body:['Pour travailler sans réseau, ton appareil garde tes travaux en cours, d’aujourd’hui et de demain, avec le nom, le téléphone et l’adresse de tes clients, et chaque compte rendu pas encore envoyé, avec sa signature. Quelqu’un qui le trouve déverrouillé pourrait les lire, et tout s’efface quand tu t’y déconnectes.'+(photos?' Une photo pas encore envoyée y attend aussi, chiffrée.':''),'Tu peux aussi choisir d’y garder toutes tes fiches : clients, travaux, devis, factures et règlements. Ce choix se fait appareil par appareil, et rien n’est coché d’avance. Cette copie est chiffrée, s’ouvre pendant 7 jours sans réseau, et s’efface quand tu te déconnectes ou quand tu changes d’avis. Tes changements pas encore envoyés y attendent le réseau.']},
  ...(photos?[{title:'Le lieu des photos',level:3 as const,body:['Éteint au départ. Si l’administrateur de ton entreprise l’allume, le lieu de l’appareil est noté quand tu ajoutes une photo, à cent mètres près, et jamais autrement. Ton téléphone te demande d’abord ton accord, et la photo part aussi sans lieu. Il s’efface au bout d’un an. Il sert à prouver qu’un travail a eu lieu, pas à suivre une personne.']}]:[]),
  {title:'Ta position pendant un trajet',level:3,body:['Éteint au départ. Si l’administrateur de ton entreprise l’ouvre, tu peux montrer ta position au client chez qui tu vas, en cochant une case à chaque trajet. Lui seul la voit, à cent mètres près. Ni ton entreprise ni ton équipe ne peuvent la lire, et personne ne sait combien de fois tu refuses. Une position efface la précédente : aucun trajet n’est gardé. Elle s’efface quand tu démarres le travail ou quand tu l’arrêtes, et la nuit suivante au plus tard.']},
  {title:'La protection contre les abus',level:3,body:['Arwetowa compte les demandes de code. Il se sert pour cela d’une empreinte de ta connexion internet et de l’adresse e-mail saisie, pendant 15 minutes. Il compte aussi les fermetures de compte, la quantité de données que tu enregistres, et les codes et messages de l’espace client, pendant 24 heures. Sur le site ou la carte d’une entreprise, il compte les demandes de la même façon : 3 par jour et par personne, 40 par entreprise. Ces compteurs sont effacés la nuit suivante au plus tard.']},
  {title:'Les pannes',level:3,body:['Quand une page plante, qu’un enregistrement échoue ou qu’un e-mail ne part pas, un journal note l’heure et le type de panne, sans fiche ni adresse e-mail. Cloudflare le garde 7 jours au plus.']},
  {title:'Tes messages',level:3,body:['Les e-mails que tu envoies pour demander de l’aide, pendant 3 ans après le dernier échange.']},
  {title:'Quand tu fermes ton compte',level:3,body:['Dans les réglages, « Fermer mon compte » le ferme tout de suite, sur tous tes appareils. Tu as 30 jours pour emporter tes fiches ou rouvrir ton compte. La nuit suivante, ton compte, ton entreprise et toutes tes fiches sont effacés de la base. Un e-mail te le confirme.']},
  {title:'Les copies de secours',level:3,body:['Une donnée effacée peut encore se trouver 30 jours au plus dans les copies automatiques de Cloudflare, et 90 jours au plus dans les copies de secours chiffrées. Elles servent seulement à réparer une panne.']},
  {title:'Pourquoi c’est permis',level:2,body:[
    [
      'Ton compte, ton accord, ton entreprise et ta connexion : le contrat que tu acceptes en ouvrant ton espace (article 6.1.b du RGPD).',
      'La protection contre les abus, l’activité de ton compte, le journal des pannes, les copies de secours et tes messages : l’intérêt légitime de protéger le service et de te répondre (article 6.1.f). Tu peux t’y opposer.'
    ],
    'Ton adresse e-mail est obligatoire : sans elle, tu ne peux pas te connecter. Le nom et le contact de ton entreprise le sont aussi, car ils signent tes documents. Aucune décision automatique n’est prise à partir de tes données, à part le contrôle anti-robot.']},
  {title:'Qui reçoit ces données',level:2,body:[
    `Elles ne sont ni vendues, ni louées, ni utilisées pour de la publicité. ${publisher.name} est la seule personne à pouvoir ouvrir la base, et seulement pour réparer une panne ou répondre à ta demande écrite. Trois prestataires interviennent :`,
    [
      'Cloudflare (États-Unis) héberge l’application'+(photos?', la base et les photos':' et la base')+', vérifie que tu n’es pas un robot et transmet les e-mails d’aide. Comme tout hébergeur, il voit l’adresse IP de ta connexion.',
      'Brevo (France) envoie les e-mails d’Arwetowa : ton code de connexion, puis la fermeture et l’effacement de ton compte. Si tu te sers de l’espace client, il envoie aussi leurs codes à tes clients, tes réponses, tes nouvelles du chantier, la copie de leurs devis signés, et il te prévient quand un client agit. Avec le site et la carte, il envoie aussi l’accusé de réception d’une demande, le retrait d’un avis et, si tu l’allumes, le lien de parrainage. Il reçoit ces messages et les adresses où ils vont, jamais le reste de tes fiches. Il garde la trace de l’envoi [À CONFIRMER AVANT LA BÊTA : la durée réglée dans Brevo].',
      'Google (Gmail) reçoit les e-mails d’aide que tu envoies.'
    ]]},
  {title:'Hors de l’Union européenne',level:2,body:[
    'La base de données est stockée dans l’Union européenne. Mais Cloudflare est une entreprise américaine, et ses serveurs répondent depuis un lieu proche de toi : une donnée peut donc passer hors de l’Union, par exemple si tu te connectes depuis l’étranger. Le journal des pannes peut aussi y être stocké.',
    `Ces passages s’appuient sur les clauses types de la Commission européenne et sur le cadre de protection des données entre l’Union européenne et les États-Unis ([contrat de Cloudflare](${cloudflareTerms}), en anglais). Google s’appuie sur les mêmes règles.`,
    'Brevo garde les données dans l’Union européenne. Certains de ses prestataires peuvent y accéder depuis un autre pays, dans les conditions de [son contrat](https://www.brevo.com/fr/legal/termsofuse/).',
    `Pour recevoir une copie de ces garanties, écris à ${mail}.`]},
  {title:'Cookies',level:2,body:[
    'Arwetowa pose deux cookies, nécessaires à la connexion :',
    [
      '__Host-code relie le code reçu à ton navigateur, pendant 10 minutes ;',
      '__Host-session garde ta connexion ouverte, pendant 30 jours au plus.'
    ],
    'L’espace client en pose deux autres, sur l’appareil du client d’une entreprise : __Host-client-code relie son code à son navigateur, pendant 10 minutes, et __Host-client garde son espace ouvert, pendant 30 jours au plus.',
    'Les sites et les cartes des entreprises ne posent aucun cookie.',
    'Il n’y a aucun cookie de publicité ni de mesure d’audience. C’est pour cela qu’aucun bandeau ne te demande ton accord.']},
  {title:'Le contrôle anti-robot',level:2,body:[
    'L’écran de connexion et le formulaire de demande d’une entreprise utilisent Turnstile, de Cloudflare. Il vérifie qu’une vraie personne envoie la demande. Cloudflare reçoit ton adresse IP, des informations techniques sur ton navigateur et l’adresse du site. Il peut utiliser le stockage de ton navigateur pendant le contrôle. Il ne reçoit ni ton adresse e-mail, ni ce que tu écris.',
    'Cloudflare se sert aussi de ces signaux pour mieux reconnaître les robots. Il en est alors responsable, selon [ses propres règles](https://www.cloudflare.com/turnstile-privacy-policy/) (en anglais).']},
  {title:'Tes droits',level:2,body:[
    'Tu peux demander à voir tes données, à les corriger, à les effacer, à en limiter l’usage ou à en recevoir une copie réutilisable. Tu peux t’opposer à un usage fondé sur l’intérêt légitime, et donner des consignes pour après ton décès. Dans les réglages, tu corriges toi-même ton entreprise, « Emporter mes fiches » t’en donne une copie et « Fermer mon compte » les efface.',
    `Écris à ${mail} depuis l’adresse de ton compte. La réponse est gratuite et arrive en un mois au plus. Si la demande est complexe, ce délai peut être prolongé de deux mois : tu en reçois la raison pendant le premier mois.`,
    'Si la réponse ne te convient pas, tu peux te plaindre à la CNIL : [www.cnil.fr/fr/plaintes](https://www.cnil.fr/fr/plaintes), 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07.']},
  // Un client de l'artisan peut arriver ici : il est vouvoyé, comme dans les documents qu'il reçoit.
  {title:'Vous êtes client d’une entreprise qui utilise Arwetowa ?',level:2,body:[
    'Cette entreprise tient ses rendez-vous, ses devis et ses factures avec Arwetowa. Elle décide de ce qu’elle note et reste responsable de vos données. Adressez-vous à elle pour les consulter, les corriger ou les faire effacer.',
    'Quand vous signez un devis sur son appareil, Arwetowa garde votre nom, votre signature, la date et l’heure, le type d’appareil et l’adresse IP de la connexion. C’est la preuve de votre accord.',
    'Cette entreprise peut aussi vous ouvrir un espace, avec un lien secret, puis un code. Vous y lisez vos devis, vos factures et l’avancement de vos travaux, et vous lui écrivez. Le lien vaut 180 jours. Le code vaut 10 minutes, ou 48 heures s’il vous est donné de vive voix. Votre appareil est ensuite reconnu pendant 30 jours au plus. Arwetowa ne garde que des empreintes du lien, du code et de votre appareil.',
    'Un devis signé dans cet espace garde aussi l’adresse e-mail qui a reçu le code et l’heure où vous l’avez tapé. Vos messages, vos demandes de rendez-vous et une rétractation envoyée en ligne restent avec votre fiche. Les e-mails de cet espace passent par Brevo (France).',
    'L’entreprise peut vous envoyer un lien pour accepter un dépannage urgent, ou des travaux en plus pendant un chantier, sans code. Elle garde alors votre nom, la date et l’heure, le type d’appareil et l’adresse IP : c’est la preuve de votre accord. Un lien de travaux en plus vaut '+addonDays+' jours, puis un an après votre accord, pour le relire ou y renoncer.',
    'Quand vous laissez un véhicule, un appareil ou un animal, l’entreprise peut noter son état et vous faire signer. Elle garde ce papier, votre nom, votre signature et l’heure. Rien ne vous oblige à signer.',
    'Une étiquette collée sur votre matériel montre à qui la scanne le nom du matériel, sa garantie et le téléphone de l’entreprise. Jamais votre nom ni votre adresse. Elle vaut dix ans.',
    'En cas de désaccord, l’entreprise peut réunir le devis, les échanges, les factures et les règlements dans un dossier, et le confier à un avocat ou à un commissaire de justice. C’est son droit, pour se défendre.',
    ...(photos?['Vous pouvez lire dans votre espace les documents que l’entreprise vous montre, et déposer un document, '+dropsPerDay+' par jour au plus. L’entreprise peut aussi envoyer un document avec un lien secret : un document transmis vaut '+shareDays+' jours, et elle voit s’il a été ouvert, sans savoir par qui.']:[]),
    ...(photos?['L’entreprise peut garder des photos de ses travaux, chez vous par exemple. Le lieu et l’appareil inscrits dans le fichier sont enlevés. Si elle l’a choisi, le lieu de l’appareil est noté à part, à cent mètres près, pendant un an au plus. Demandez-lui de les effacer si vous ne le souhaitez pas.']:[]),
    `Sur le site ou la carte d’une entreprise, votre demande lui envoie votre nom, votre téléphone ou votre e-mail, votre commune, votre besoin, le jour souhaité${photos?' et vos photos':''}. Elle s’en sert pour vous répondre et préparer un devis. Sans travaux ensuite, elle les garde 3 ans au plus. Si vous venez du lien d’un proche, elle voit qui vous l’a donné.`,
    'Un lien pour donner votre avis vaut 60 jours. Votre avis paraît sur le site de l’entreprise avec le nom que vous choisissez, la date du travail et celle de l’avis, pendant 3 ans au plus. Il ne se retire que pour un motif affiché sur le site, et vous en êtes prévenu. Après quatre ou cinq étoiles, l’entreprise peut vous envoyer un lien de parrainage, une seule fois. Un lien de parrainage vaut un an.',
    'Avec votre accord, l’entreprise peut passer votre chantier à un confrère. Il lit votre besoin et votre commune. Votre nom, votre téléphone et votre adresse s’affichent seulement s’il prend le chantier, et il en devient responsable. Un chantier transmis vaut 30 jours, puis le lien se ferme.',
    'Un travail confié à un confrère reste sous la responsabilité de l’entreprise. Le confrère reçoit l’adresse, la date, le travail à faire et les plans, avec un lien qui se ferme '+missionDays+' jours après la date prévue. L’entreprise choisit si elle donne aussi votre nom et votre téléphone. Aucun prix ne lui est montré.',
    'Quand quelqu’un part chez vous, l’entreprise peut vous envoyer un lien avec l’heure prévue. Il montre un prénom, le téléphone de l’entreprise et, si la personne le veut bien, sa position à cent mètres près. Le lien d’une arrivée s’éteint quand le travail commence, ou au bout de '+arrivalHours+' heures.',
    `Si vous écrivez à ${mail}, votre demande est transmise à l’entreprise concernée.`]},
  {title:'Si cette page change',level:2,body:['La date en haut change aussi. Pour un changement important, tu reçois un e-mail avant.']}
]});

const terms=(photos:boolean):LegalText=>({...agreed,intro:[
  `Ces conditions lient ton entreprise et ${who}. Elles valent pour la bêta d’Arwetowa : une version d’essai, gratuite et sur invitation.`
],sections:[
  {title:'Pour qui',level:2,body:[
    [
      'La bêta est réservée aux professionnels invités, installés en France, qui s’en servent pour leur travail.',
      'Ton entreprise doit être en franchise de TVA. Une entreprise qui facture la TVA à des particuliers doit pouvoir montrer une attestation de l’éditeur de son logiciel, et celle d’Arwetowa n’est pas encore signée.',
      'Les métiers de la santé et du droit ne sont pas prévus.',
      'Chaque personne se connecte avec sa propre adresse e-mail. L’administrateur de l’entreprise invite son équipe et retire les accès. Ne partage jamais un code de connexion.'
    ]]},
  {title:'Ton accord',level:2,body:[
    'Tu donnes ton accord en cochant la case, au moment d’ouvrir ton espace. Il vaut pour ces conditions et pour le [contrat de sous-traitance](/sous-traitance). Dans une équipe, l’administrateur le donne pour toute l’entreprise.',
    `Arwetowa garde la date, l’heure et la version de ces textes. Tu les retrouves dans les réglages. Tu peux aussi imprimer ces pages ou les enregistrer. Pour relire une ancienne version, écris à ${mail}.`]},
  {title:'Gratuit pendant la bêta',level:2,body:[
    'Tu ne paies rien et tu ne donnes pas de carte bancaire. La bêta ne devient jamais payante toute seule.',
    'Une version payante est prévue. Tu verras son prix avant, et tu choisiras. L’accès gratuit dure le temps de la bêta : ce n’est pas un accès à vie.']},
  {title:'Une version d’essai',level:2,body:[
    'Arwetowa peut contenir des erreurs, changer, ou s’arrêter quelque temps. Aucun délai de réparation n’est promis.',
    'Garde donc tes propres copies de tes devis, de tes factures et de tes règlements.']},
  {title:'Ce qu’Arwetowa ne fait pas',level:2,body:[
    [
      'Il n’envoie pas de facture électronique officielle et n’en reçoit pas. Il ne remplace pas ta [plateforme agréée](https://www.impots.gouv.fr/professionnel/je-decouvre-la-facturation-electronique).',
      'Il n’envoie ni tes devis, ni tes factures, ni tes relances. Il prépare le document ou le message, et c’est toi qui l’envoies. Avec l’espace client, il envoie seulement les codes de tes clients, tes réponses et tes nouvelles quand tu appuies, et la copie d’un devis signé. Avec le site et la carte, il envoie aussi l’accusé de réception d’une demande, le retrait d’un avis et, si tu l’allumes, le lien de parrainage.',
      'Il n’encaisse pas d’argent. Il ne déclare rien à ta place, ni TVA ni cotisations.',
      'Il ne donne pas de conseil juridique, fiscal ou comptable.',
      'Il ne vérifie ni ce que tu publies, ni les confrères à qui tu passes un chantier.'
    ]]},
  {title:'Ce que tu fais de ton côté',level:2,body:[
    [
      'Tu vérifies chaque devis et chaque facture avant de les remettre : prix, TVA et mentions.',
      'Tu télécharges régulièrement une sauvegarde chiffrée, depuis les réglages.',
      'Tu gardes tes factures 10 ans et l’archive de tes règlements 6 ans, même si tu quittes Arwetowa.',
      'Tu préviens tes clients que tu gardes leurs données, et tu réponds à leurs demandes.',
      'Avant d’ouvrir un espace à un client, tu vérifies son adresse e-mail. Un devis signé à distance t’engage comme un devis signé devant toi. Un particulier peut y renoncer en ligne pendant son délai de rétractation : tu lis sa demande et tu y donnes suite.',
      'Avant de passer un chantier à un confrère, tu demandes son accord à ton client. Si tu lui confies le travail, ton client doit l’accepter comme sous-traitant. Tu n’envoies d’invitation à donner un avis qu’à de vrais clients, sans rien offrir en échange.',
      'Tu préviens chaque personne de ton équipe avant de suivre ses heures ou ses absences, comme le demande le code du travail (article L. 1222-4). Tu retires l’accès de ceux qui partent.',
      'Un accès donné à un autre logiciel ou à un agenda lui ouvre des données de tes clients. Tu ne le donnes qu’à un logiciel que tu connais, tu le dis à tes clients, et tu le coupes quand il ne sert plus.',
      'Un dépannage urgent ne sert qu’à une vraie urgence, chez un client qui te l’a demandée, pour les pièces et le travail nécessaires. Tout le reste passe par un devis ordinaire, avec son délai pour changer d’avis. Tu affiches tes majorations avant de les appliquer.',
      'Avant d’ouvrir le partage de position pendant un trajet, tu l’écris à ton équipe : à quoi il sert, qui voit la position, combien de temps. S’il y a un comité social et économique, tu le consultes d’abord. Tu n’obliges personne à cocher la case, et tu ne t’en sers pas pour contrôler des heures.',
      ...(photos?['Tu demandes son accord à ton client avant de photographier chez lui, et tu évites les visages. Pour publier une photo, il te faut aussi l’accord du propriétaire.','Avant d’allumer le lieu des photos, tu préviens ton équipe par écrit : ce qui est noté, pourquoi, et pendant combien de temps. Tu préviens aussi que le lieu des photos ne sert pas à la surveiller.','Tu ne transmets un document qu’à qui en a besoin, et tu coupes le lien quand il ne sert plus.']:[]),
      'Une mise en demeure est un courrier type, à relire. Arwetowa calcule ce que la loi fixe pour tout le monde, réunit tes preuves, et ne donne aucun conseil juridique : pour cela, vois un avocat. Il ne touche rien si tu en choisis un.',
      'Tu n’écris dans tes fiches ni donnée de santé, ni mot de passe, ni numéro de carte bancaire.',
      'Quand tu demandes de l’aide, tu décris le problème sans envoyer les données de tes clients.'
    ]]},
  {title:'Tes données restent à toi',level:2,body:[
    `${publisher.brand} se sert de tes fiches et de tes documents seulement pour faire marcher Arwetowa. Le [contrat de sous-traitance](/sous-traitance) fait partie de ces conditions. La page [Confidentialité](/confidentialite) dit ce qui est gardé sur toi.`,
    'Dans les réglages, « Emporter mes fiches » prépare à tout moment un dossier qui s’ouvre sans Arwetowa. Il contient toutes tes fiches dans des tableaux et dans un fichier pour un autre logiciel, tes devis et tes factures en PDF, '+(photos?'tes photos, ':'')+'les signatures et l’archive de tes règlements.',
    'Tu peux aussi télécharger une sauvegarde chiffrée de toutes tes fiches, qu’Arwetowa sait relire.'+(photos?' Les photos n’y sont pas.':'')]},
  {title:'Ce que tu publies',level:2,body:[
    'Ton site et ta carte sont à ton nom. Tu réponds de ce qu’ils montrent : tes textes, '+(photos?'tes photos, ':'')+'tes prix et tes mentions légales. Un dépanneur doit y afficher ses principaux prix.',
    'Tu n’y mets ni propos interdits, ni image prise à quelqu’un d’autre, ni avis inventé. Tu ne retires un avis que pour un motif de la liste : une mauvaise note n’en est pas un.',
    `Chacun peut signaler un contenu contraire à la loi (page [Mentions légales](/mentions-legales)). Une personne lit le signalement, jamais un programme. ${publisher.brand} peut alors retirer la page ou l’avis. Tu en reçois la raison par e-mail le jour même, et tu peux y répondre à la même adresse.`]},
  {title:'Arrêter',level:2,body:[
    'Tu peux arrêter quand tu veux, sans donner de raison et sans frais : « Fermer mon compte » est dans les réglages. Si tu as noté des règlements, Arwetowa te demande d’abord de télécharger leur archive.',
    `${publisher.brand} peut arrêter la bêta ou fermer ton accès en te prévenant par e-mail 30 jours avant. En cas de danger pour les données ou d’usage interdit, l’accès peut être coupé tout de suite, et un e-mail te dit pourquoi.`,
    'Après la fermeture, tu as 30 jours pour récupérer tes données. Si c’est toi qui as fermé ton compte, tu peux aussi le rouvrir. La nuit suivante, tout est effacé de la base, et un e-mail te le confirme. Les copies de secours suivent, 90 jours plus tard au plus.']},
  {title:'Responsabilité',level:2,body:[
    `Arwetowa est prêté gratuitement, pour être essayé. Dans la limite permise par la loi, ${publisher.brand} ne répond pas des pertes indirectes : un client perdu, une vente manquée, une amende due à un document non vérifié.`,
    'Rien dans ces conditions ne limite la responsabilité en cas de fraude ou de faute lourde, ni les obligations sur les données personnelles.',
    '[À CONFIRMER PAR L’AVOCAT : ce paragraphe et un éventuel plafond.]']},
  {title:'Le nom et le code',level:2,body:[
    `Le nom, les écrans et le code d’Arwetowa restent à ${publisher.name}. L’invitation te permet de t’en servir pendant la bêta.`]},
  {title:'Si ces conditions changent',level:2,body:[
    'Tu reçois un e-mail 30 jours avant. Arwetowa te montre aussi ce qui change et te redemande ton accord. La même règle vaut pour le contrat de sous-traitance.',
    'Jusqu’à la date annoncée, l’ancienne version reste valable et tu peux répondre plus tard. Ensuite, il faut accepter la nouvelle pour continuer.',
    'Si le changement ne te convient pas, tu peux emporter tes fiches et fermer ton compte, avant ou après cette date.']},
  {title:'En cas de désaccord',level:2,body:[
    `Écris d’abord à ${mail} pour chercher une solution. Ces conditions suivent le droit français.`,
    '[À CONFIRMER PAR L’AVOCAT : le tribunal compétent.]']}
]});

// Annexes des clauses types. Elles décrivent ce qu'Arwetowa fait vraiment : une promesse sans code n'a rien à faire ici.
const annexes=(photos:boolean):readonly Section[]=>[
  {title:'ANNEXE I. Liste des parties',level:2,body:[]},
  {title:'Responsable du traitement',level:3,body:[
    [
      'Nom, adresse et contact : ceux de l’entreprise qui a ouvert l’espace, inscrits dans son profil Arwetowa.',
      'Signature et date d’adhésion : l’accord donné dans Arwetowa en cochant la case, à l’ouverture de l’espace, puis redemandé à chaque nouvelle version. Arwetowa garde la date, l’heure et la version de ce texte.'
    ]]},
  {title:'Sous-traitant',level:3,body:[
    [
      `Nom : ${who}.`,
      `Adresse : ${publisher.address}.`,
      `Contact : ${publisher.name}, ${mail}, ${publisher.phone}.`,
      `Signature et date d’adhésion : ${publisher.brand} s’engage en publiant ce texte et en ouvrant l’accès.`
    ]]},
  {title:'ANNEXE II. Description du traitement',level:2,body:[]},
  {title:'Catégories de personnes concernées',level:3,body:[
    [
      'Les clients et les prospects du responsable du traitement, et leurs contacts quand le client est une entreprise.',
      'Les personnes qui signent un devis ou un compte rendu.',
      'Les personnes qui envoient une demande depuis son site, sa carte ou un lien de parrainage, et celles qui donnent leur avis.',
      'Ses fournisseurs, ses confrères et leurs contacts.',
      'Les personnes qui l’accueillent sur place quand le client est ailleurs : gardien, locataire, enseignant.',
      'Les personnes qui travaillent pour lui, ou qui ont travaillé pour lui.',
      'Les autres personnes citées dans une fiche. Il peut s’agir de mineurs, par exemple un élève.'
    ]]},
  {title:'Catégories de données',level:3,body:[
    [
      'Identité et coordonnées : nom, type de client, e-mail, téléphone, adresse, langue de lecture, notes.',
      'Suivi commercial : demandes, montants espérés, relances, échanges notés, origine du contact, étiquettes et refus d’être relancé.',
      'Travaux et rendez-vous : date, heure, lieu, prix, temps passé, compte rendu, signature et nom du signataire.',
      'Contrats : objet, prix, rythme, dates et annonce du renouvellement.',
      'Devis : contenu, réponse du client et preuve de son accord (heure, empreinte du document, type d’appareil, adresse IP). Pour une signature à distance, l’adresse e-mail qui a reçu le code et l’heure où il a été tapé.',
      'Espace client : adresse e-mail, dernière visite, messages, demandes de rendez-vous, rétractations, nouvelles du chantier.',
      'Site et carte : demandes (nom, téléphone, e-mail, commune, besoin, jour ou créneau souhaité'+(photos?', photos':'')+'), client qui a recommandé l’entreprise, avis (note, texte, nom affiché, dates, réponse, motif d’un retrait).',
      'Lieux d’un client qui paie pour d’autres adresses : nom du bâtiment, lot, adresse, nom et téléphone de la personne sur place, consignes d’accès, numéro de bon de commande et suivi des factures déposées.',
      'Entraide : confrères (nom, métier, commune, téléphone, e-mail, notes), chantiers transmis avec l’accord du client, et travaux confiés, avec la réponse et le compte rendu du confrère.',
      'Factures, avoirs, acomptes et règlements : identité, adresse, montants, dates et moyens de paiement.',
      'Dépannages urgents et travaux en plus acceptés avec un lien : contenu, nom, heure, type d’appareil, adresse IP.',
      'Litiges : faits écrits par le responsable du traitement, dates de la mise en demeure et numéro du recommandé, échanges écartés, avocat ou commissaire de justice choisi (nom, département, commune, téléphone, e-mail, notes). Seuls l’administrateur, les responsables et le bureau les lisent.',
      ...(photos?['Documents déposés par le responsable du traitement ou par ses clients : attestations, contrats, plans, rapports, vidéos, dossiers de litige.']:[]),
      'Matériel, véhicules ou animaux suivis : numéro de série ou immatriculation, caractéristiques propres au métier, kilométrage et autres relevés, garantie, entretien, notes.',
      'Prises en charge : ce que le client demande, état et dégâts notés à l’arrivée, ce qu’il laisse avec, coût estimé, dates, nom et signature de la personne qui dépose, puis de celle qui récupère.',
      'Tickets SAV : problème signalé par le client, détails notés pendant l’appel, dates, urgence et solution.',
      'Fournisseurs : nom, contact, téléphone, e-mail, numéro de client, commandes.',
      'Outils et véhicules de l’entreprise : numéro de série ou immatriculation, achat, contrôles, assurance, tickets, personne qui les utilise.',
      'Déclarations de vol : date, lieu, faits, numéros de plainte et de contrat. L’application demande de ne pas y nommer une personne soupçonnée.',
      ...(photos?['Photos des travaux, sans le lieu ni l’appareil inscrits dans le fichier. Elles peuvent montrer l’intérieur d’un logement. Au choix du responsable du traitement, le lieu de l’appareil quand la photo est ajoutée, à cent mètres près.']:[]),
      'Équipe : nom, adresse e-mail, rôle et permissions, agence, coût d’une heure, travaux et rappels confiés, temps passé, absences (dates et motif général), messages internes. Qui a changé une fiche, quand et quelles cases, pendant 12 mois.',
      'Arrivée en direct : heure prévue et prénom de la personne en route. Au choix du responsable du traitement, puis de cette personne à chaque trajet, sa dernière position, à cent mètres près.',
      'Rappels, dépenses et charges fixes.'
    ]]},
  {title:'Données sensibles',level:3,body:[
    'Aucune n’est prévue. Une absence n’a pas de motif médical : l’application propose « Autre absence ». Les conditions d’utilisation interdisent d’écrire une donnée sensible dans les fiches. Si le responsable du traitement en trouve une, il l’efface.']},
  {title:'Nature du traitement',level:3,body:[
    'Enregistrer, ranger, conserver, afficher et modifier les fiches. Calculer les montants. Mettre en forme les documents. Montrer ses propres documents à un client, et lui envoyer les messages du responsable du traitement. Publier son site, sa carte et les avis de ses clients, et recevoir les demandes du public. Montrer un chantier à un confrère, puis les coordonnées du client s’il le prend. Donner à un confrère ce qu’il lui faut pour un travail confié, et recevoir son compte rendu. Montrer à un client l’heure d’une arrivée. Sauvegarder et effacer.']},
  {title:'Finalités',level:3,body:[
    'Tenir le planning, les clients, les devis, les comptes rendus, les factures, les règlements et les rappels du responsable du traitement. Se faire connaître et recevoir des demandes. Organiser le travail de son équipe. Protéger et réparer le service.']},
  {title:'Durée',level:3,body:[
    'Tant que l’espace est ouvert, puis 30 jours pour récupérer les données. La nuit suivante, elles sont effacées de la base, et un e-mail le confirme au responsable du traitement (clause 10, point d). Elles peuvent rester 30 jours de plus dans les copies automatiques de Cloudflare, et 90 jours au plus dans les copies de secours chiffrées.',
    ...(photos?['L’image d’une photo effacée disparaît la nuit suivante au plus tard, comme le fichier d’un document. Le lieu d’une photo s’efface au bout d’un an. Un document transmis vaut '+shareDays+' jours.']:[]),
    'Un lien de travail confié se ferme '+missionDays+' jours après la date prévue. La fiche s’efface avec le travail.',
    'Le lien d’une arrivée s’éteint quand le travail commence, ou au bout de '+arrivalHours+' heures. Une position efface la précédente. La dernière s’efface avec le lien, la nuit suivante au plus tard, et n’entre dans aucune copie de secours chiffrée.',
    'Un lien de travaux en plus vaut '+addonDays+' jours, puis un an après l’accord. L’étiquette d’un matériel vaut dix ans.',
    'Cloudflare héberge l’application'+(photos?', la base et les photos':' et la base')+' pendant la même durée. Brevo reçoit les e-mails de l’espace client, du site et de la carte tant que l’entreprise s’en sert (annexe IV).',
    'Un lien pour donner son avis vaut 60 jours, un chantier transmis vaut 30 jours et un lien de parrainage vaut un an. Un avis paraît 3 ans au plus.']},
  {title:'ANNEXE III. Mesures techniques et organisationnelles',level:2,body:[]},
  {title:'Accès aux données',level:3,body:[
    [
      'Chaque entreprise a ses propres données. Le serveur reconnaît l’entreprise à sa connexion, jamais à ce que l’appareil demande. Des tests automatiques le vérifient à chaque changement.',
      'L’accès se fait sur invitation. Elle est revérifiée à chaque demande : la retirer coupe l’accès aussitôt.',
      'Dans une équipe, le rôle de chaque personne décide de ce que le serveur lui envoie. Un technicien ne reçoit que les travaux qui lui sont confiés et leurs clients, sans les prix.',
      'Un client ouvre son espace avec un lien secret, puis un code reçu par e-mail ou donné de vive voix, avec 5 essais. Le serveur ne lui envoie que ses propres documents, sans note interne ni prix d’achat. L’entreprise coupe cet accès quand elle veut.',
      'Une page publique ne montre que ce que l’entreprise a choisi de publier. Le formulaire de demande passe un contrôle anti-robot, avec une limite par personne et par entreprise. Il ne dit jamais si la personne est déjà connue. Les liens d’avis, de parrainage et d’entraide sont secrets : la base n’en garde que l’empreinte.',
      `L’administrateur d’une entreprise peut donner un accès à un autre logiciel. Chaque accès ne permet qu’une chose : lire, déposer une demande ou suivre le planning. La base n’en garde que l’empreinte, et il se coupe à tout moment. Notes, comptes rendus et signatures n’en sortent pas. Ce logiciel, choisi par l’entreprise, n’est pas un sous-traitant de ${publisher.name}.`,
      'La connexion demande un code à 8 chiffres envoyé par e-mail. Il dure 10 minutes, sert une seule fois et accepte 5 essais. Un contrôle anti-robot précède l’envoi.',
      'L’artisan peut ajouter une double vérification : un code de son téléphone, en plus de celui reçu par e-mail.',
      'Les abus sont freinés : 4 codes par adresse e-mail et 12 demandes par connexion internet, en 15 minutes.',
      'Une connexion dure 30 jours au plus. Elle peut être fermée à distance sur tous les appareils.',
      `${publisher.name} est la seule personne à pouvoir ouvrir la base. Aucun écran d’administration ne montre les fiches d’une entreprise.`,
      '[À CONFIRMER AVANT LA BÊTA : la double authentification est active sur les comptes Cloudflare, Brevo, OVH, GitHub et Gmail.]'
    ]]},
  {title:'Chiffrement',level:3,body:[
    [
      'Les échanges sont chiffrés (HTTPS). Les navigateurs ont la consigne de ne jamais revenir à une connexion ouverte.',
      'Cloudflare chiffre la base'+(photos?' et les photos':'')+' sur ses disques (AES-256).',
      'La base ne contient ni code ni clé de connexion, seulement leur empreinte. La clé d’une double vérification y est chiffrée, et le secret qui l’ouvre est gardé hors de la base.',
      'Les copies de secours sont chiffrées avant d’être rangées. La clé qui les ouvre est gardée à part.',
      'À la demande de l’artisan, son appareil garde une copie de ses fiches, chiffrée. Elle s’ouvre 7 jours sans réseau et s’efface à la déconnexion. Elle ne protège pas d’une personne qui trouve l’appareil déverrouillé.'+(photos?' Une photo pas encore envoyée y attend de la même façon, même sans cette demande.':'')
    ]]},
  {title:'Exactitude et traces',level:3,body:[
    [
      'Une facture émise, un avoir et un règlement ne peuvent être ni modifiés ni effacés : la base elle-même le refuse.',
      'Chaque règlement est lié au précédent par une empreinte. Un devis signé garde l’empreinte de son contenu.',
      'Les connexions et les gestes sensibles sont notés pendant 12 mois, avec l’heure et le type d’appareil. L’artisan les lit dans ses réglages.',
      'Quand une fiche a changé sur un autre appareil, l’ancienne version ne peut pas l’écraser.',
      'Le journal des pannes ne contient ni fiche, ni nom, ni adresse e-mail. Il est gardé 7 jours au plus.'
    ]]},
  {title:'Reprise après une panne',level:3,body:[
    [
      '[À CONFIRMER AVANT LA BÊTA : l’offre payante de Cloudflare est active. Elle permet de remettre la base comme elle était à n’importe quelle minute des 30 derniers jours.]',
      'Toute la base peut être copiée dans un fichier chiffré, rangé hors de Cloudflare. [À CONFIRMER AVANT LA BÊTA : une copie par semaine.]',
      'La remise en place d’une copie a été essayée sur une base locale le 25 décembre 2026. [À CONFIRMER AVANT LA BÊTA : le même essai en ligne.]',
      'Chaque entreprise peut télécharger sa propre sauvegarde chiffrée.'
    ]]},
  {title:'Suivi du logiciel et des personnes',level:3,body:[
    [
      'Chaque changement passe par des tests automatiques, un contrôle des bibliothèques utilisées et une recherche de mots de passe oubliés dans le code.',
      `${publisher.brand} n’a pas de salarié. Une personne qui rejoindrait le projet s’engagerait par écrit à garder le secret avant d’accéder à des données.`
    ]]},
  {title:'Aide au responsable du traitement',level:3,body:[
    [
      'Il consulte, corrige et supprime les fiches lui-même. Une fiche liée à une facture ou à un règlement ne se supprime pas : il peut vider les champs devenus inutiles, et la loi impose de garder les pièces comptables.',
      `Quand une personne écrit à ${publisher.brand} au sujet de ses données, sa demande est transmise au responsable du traitement.`,
      `En cas de violation de données, ${publisher.brand} le prévient par e-mail au plus tard 48 heures après l’avoir appris. Le message dit ce qui s’est passé, les données et le nombre de personnes touchées, les conséquences probables, les mesures prises et la personne à contacter. Ce qui manque est envoyé dès que c’est connu.`
    ]]},
  {title:'ANNEXE IV. Liste des sous-traitants ultérieurs',level:2,body:[
    'Liste convenue au sens de la clause 7.7 :']},
  {title:host.name,level:3,body:[
    [
      `Adresse : ${host.address}.`,
      'Contact : délégué à la protection des données, [legal@cloudflare.com](mailto:legal@cloudflare.com).',
      'Traitement : hébergement de l’application'+(photos?', de la base de données et des photos':' et de la base de données')+', journal des pannes. '+(photos?'La base et les photos sont stockées':'La base est stockée')+' dans l’Union européenne. L’application peut s’exécuter dans un autre pays, près de la personne qui s’en sert.',
      `Transferts hors de l’Union européenne : clauses types de la Commission européenne et cadre de protection des données entre l’Union européenne et les États-Unis, selon [son contrat](${cloudflareTerms}).`,
      'Cloudflare publie [ses propres sous-traitants](https://www.cloudflare.com/gdpr/subprocessors/cloudflare-services/).'
    ],
    '[À CONFIRMER AVANT LA BÊTA : le lieu des copies de secours. Si un service en ligne les garde, il s’ajoute à cette liste.]']},
  {title:'Brevo',level:3,body:[
    [
      'Adresse : 9-17 rue Salneuve, 75017 Paris [À CONFIRMER AVANT LA BÊTA : l’adresse écrite sur son contrat].',
      'Contact : délégué à la protection des données, [dpo@brevo.com](mailto:dpo@brevo.com).',
      'Traitement : envoi des e-mails de l’espace client, du site et de la carte. Il reçoit l’adresse e-mail du client, le nom de l’entreprise et le message : code, réponse, nouvelle du chantier, copie du devis signé, accusé de réception d’une rétractation ou d’une demande, retrait d’un avis, lien de parrainage. Il transmet aussi à l’entreprise les demandes et les avis qu’elle reçoit.',
      'Lieu : Union européenne. Certains de ses prestataires peuvent y accéder depuis un autre pays, dans les conditions de [son contrat](https://www.brevo.com/fr/legal/termsofuse/).'
    ],
    'Sans l’espace client, le site et la carte, Brevo ne reçoit aucune donnée des clients du responsable du traitement.']}
];

const contract=(photos:boolean):LegalText=>({...agreed,intro:[
  `Ce contrat lie l’entreprise qui utilise Arwetowa (le responsable du traitement) et ${publisher.brand} (le sous-traitant). Il protège les données des clients de l’entreprise, comme le demande l’article 28 du RGPD.`,
  'Le texte des clauses est celui de la Commission européenne, sans aucun changement : [décision (UE) 2021/915 du 4 juin 2021](https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:32021D0915). Quand il laisse un choix, seul le choix retenu apparaît. La clause 5, facultative, n’est pas retenue. Les annexes décrivent Arwetowa.'
],sections:[...clauses,...annexes(photos)]});

export const textsWith=(photos:boolean):Record<LegalPath,LegalText>=>({'/mentions-legales':notices,'/confidentialite':privacy(photos),'/conditions':terms(photos),'/sous-traitance':contract(photos)});
export const legalTexts=textsWith(announced);
