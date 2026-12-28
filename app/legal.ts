import {current} from './agreement';
import {clauses} from './clauses';
import type {LegalPath} from './legal-links';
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

const notices:LegalText={updated:'2026-12-25',intro:[],sections:[
  {title:'Éditeur',level:2,body:[
    `Burodepoche est édité par ${who}.`,
    [
      `Adresse : ${publisher.address}`,
      `E-mail : ${mail}`,
      `Téléphone : [${publisher.phone}](tel:+33${publisher.phone.replace(/\s/g,'').slice(1)})`,
      `Registre national des entreprises (RNE) : ${publisher.siren}`,
      `SIRET : ${publisher.siret}`,
      'TVA non applicable, article 293 B du code général des impôts'
    ],
    `Directeur de la publication : ${publisher.name}.`]},
  {title:'Hébergeur',level:2,body:[
    host.name,
    [`Adresse : ${host.address}`,`Téléphone : [${host.phone}](tel:${host.phone.replace(/\s/g,'')})`]]},
  {title:'Logiciels libres',level:2,body:[
    'Burodepoche utilise des logiciels libres. Leurs auteurs et leurs licences sont dans [ce fichier](/licences.txt).']}
]};

const privacy:LegalText={updated:'2026-12-28',intro:[
  'Cette page dit ce que Burodepoche garde sur toi, pourquoi, combien de temps, et ce que tu peux demander.'
],sections:[
  {title:'Qui est responsable',level:2,body:[
    `Pour ton compte et le profil de ton entreprise, c’est ${publisher.name} (${publisher.brand}), ${publisher.address}. Tu peux écrire à ${mail} ou appeler le ${publisher.phone}.`,
    'Pour les fiches de tes clients, c’est toi. Burodepoche les garde pour toi et suit tes instructions. Le [contrat de sous-traitance](/sous-traitance) fixe les règles.']},
  {title:'Ce qui est gardé, et combien de temps',level:2,body:[]},
  {title:'Ton compte',level:3,body:['Ton adresse e-mail et la date de création, pour te connecter. Tant que ton compte est ouvert, puis 30 jours. Si tu ne crées pas d’entreprise, il s’efface quand ta connexion prend fin. Ton adresse est aussi sur la liste des invités : elle en est retirée dans le mois qui suit l’effacement.']},
  {title:'Ton accord',level:3,body:['Quand tu acceptes les conditions et le contrat : la date, l’heure et la version des textes, pour en garder la preuve. Tant que ton compte est ouvert, puis 30 jours.']},
  {title:'Ton entreprise',level:3,body:['Le nom, le contact, l’adresse, le métier, les tarifs et les mentions de tes documents (SIREN, TVA, assureur, médiateur), pour préparer tes devis et tes factures. Tant que ton compte est ouvert, puis 30 jours.']},
  {title:'Ta connexion',level:3,body:['Le code reçu par e-mail dure 10 minutes. Ta connexion dure 30 jours au plus, et tu peux la fermer sur tous tes appareils. La base garde seulement une empreinte du code et de la connexion : elle ne permet pas de les retrouver. Une empreinte périmée est effacée la nuit suivante au plus tard.']},
  {title:'La protection contre les abus',level:3,body:['Burodepoche compte les demandes de code. Il se sert pour cela d’une empreinte de ta connexion internet et de l’adresse e-mail saisie, pendant 15 minutes. Il compte aussi les fermetures de compte et la quantité de données que tu enregistres, pendant 24 heures. Les codes envoyés à tes clients, leurs demandes de rendez-vous et les SMS sont comptés de la même façon. Ces compteurs sont effacés la nuit suivante au plus tard.']},
  {title:'Ta page de rendez-vous',level:3,body:['Son adresse, tes jours, tes heures et ton message après un appel raté. Si tu l’ouvres, tout le monde peut y lire le nom de ton entreprise, son téléphone et tes heures libres. Tant que ton compte est ouvert, puis 30 jours.']},
  {title:'Les pannes',level:3,body:['Quand une page plante ou qu’un e-mail ne part pas, un journal note l’heure et le type de panne, sans fiche ni adresse e-mail. Cloudflare le garde 7 jours au plus.']},
  {title:'Tes messages',level:3,body:['Les e-mails que tu envoies pour demander de l’aide, pendant 3 ans après le dernier échange.']},
  {title:'Quand tu fermes ton compte',level:3,body:['Dans les réglages, « Fermer mon compte » le ferme tout de suite, sur tous tes appareils. Tu as 30 jours pour emporter tes fiches ou rouvrir ton compte. La nuit suivante, ton compte, ton entreprise et toutes tes fiches sont effacés de la base. Un e-mail te le confirme.']},
  {title:'Les copies de secours',level:3,body:['Une donnée effacée peut encore se trouver 30 jours au plus dans les copies automatiques de Cloudflare, et 90 jours au plus dans les copies de secours chiffrées. Elles servent seulement à réparer une panne.']},
  {title:'Pourquoi c’est permis',level:2,body:[
    [
      'Ton compte, ton accord, ton entreprise et ta connexion : le contrat que tu acceptes en ouvrant ton espace (article 6.1.b du RGPD).',
      'La protection contre les abus, le journal des pannes, les copies de secours et tes messages : l’intérêt légitime de protéger le service et de te répondre (article 6.1.f). Tu peux t’y opposer.'
    ],
    'Ton adresse e-mail est obligatoire : sans elle, tu ne peux pas te connecter. Le nom et le contact de ton entreprise le sont aussi, car ils signent tes documents. Aucune décision automatique n’est prise à partir de tes données, à part le contrôle anti-robot.']},
  {title:'Qui reçoit ces données',level:2,body:[
    `Elles ne sont ni vendues, ni louées, ni utilisées pour de la publicité. ${publisher.name} est la seule personne à pouvoir ouvrir la base, et seulement pour réparer une panne ou répondre à ta demande écrite. Trois prestataires interviennent :`,
    [
      'Cloudflare (États-Unis) héberge l’application, la base et les photos, vérifie que tu n’es pas un robot et transmet les e-mails d’aide. Comme tout hébergeur, il voit l’adresse IP de ta connexion.',
      'Brevo (France) envoie les e-mails de Burodepoche : ton code de connexion, l’annonce d’une réponse ou d’une demande de rendez-vous, puis la fermeture et l’effacement de ton compte. Si tu fais signer un devis à distance, il envoie aussi son code et son exemplaire à ton client. Il ne reçoit pas tes autres fiches. Il garde la trace de l’envoi [À CONFIRMER AVANT LA BÊTA : la durée réglée dans Brevo].',
      'Google (Gmail) reçoit les e-mails d’aide que tu envoies.'
    ],
    'Le SMS après un appel raté part de ton propre téléphone. Burodepoche n’en envoie aucun lui-même tant qu’une ligne n’est pas branchée sur ton numéro. [À CONFIRMER AVANT DE BRANCHER UNE LIGNE : le prestataire, prévu chez Twilio (États-Unis), s’ajoute à cette liste.]']},
  {title:'Hors de l’Union européenne',level:2,body:[
    'La base de données est stockée dans l’Union européenne. Mais Cloudflare est une entreprise américaine, et ses serveurs répondent depuis un lieu proche de toi : une donnée peut donc passer hors de l’Union, par exemple si tu te connectes depuis l’étranger. Le journal des pannes peut aussi y être stocké.',
    `Ces passages s’appuient sur les clauses types de la Commission européenne et sur le cadre de protection des données entre l’Union européenne et les États-Unis ([contrat de Cloudflare](${cloudflareTerms}), en anglais). Google s’appuie sur les mêmes règles.`,
    'Brevo garde les données dans l’Union européenne. Certains de ses prestataires peuvent y accéder depuis un autre pays, dans les conditions de [son contrat](https://www.brevo.com/fr/legal/termsofuse/).',
    `Pour recevoir une copie de ces garanties, écris à ${mail}.`]},
  {title:'Cookies',level:2,body:[
    'Burodepoche pose deux cookies, nécessaires à la connexion :',
    [
      '__Host-code relie le code reçu à ton navigateur, pendant 10 minutes ;',
      '__Host-session garde ta connexion ouverte, pendant 30 jours au plus.'
    ],
    'Il n’y a aucun cookie de publicité ni de mesure d’audience. C’est pour cela qu’aucun bandeau ne te demande ton accord.']},
  {title:'Le contrôle anti-robot',level:2,body:[
    'L’écran de connexion et la page de rendez-vous utilisent Turnstile, de Cloudflare. Il vérifie qu’une vraie personne fait la demande. Cloudflare reçoit ton adresse IP, des informations techniques sur ton navigateur et l’adresse du site. Il peut utiliser le stockage de ton navigateur pendant le contrôle. Il ne reçoit pas ton adresse e-mail.',
    'Cloudflare se sert aussi de ces signaux pour mieux reconnaître les robots. Il en est alors responsable, selon [ses propres règles](https://www.cloudflare.com/turnstile-privacy-policy/) (en anglais).']},
  {title:'Tes droits',level:2,body:[
    'Tu peux demander à voir tes données, à les corriger, à les effacer, à en limiter l’usage ou à en recevoir une copie réutilisable. Tu peux t’opposer à un usage fondé sur l’intérêt légitime, et donner des consignes pour après ton décès. Dans les réglages, tu corriges toi-même ton entreprise, « Emporter mes fiches » t’en donne une copie et « Fermer mon compte » les efface.',
    `Écris à ${mail} depuis l’adresse de ton compte. La réponse est gratuite et arrive en un mois au plus. Si la demande est complexe, ce délai peut être prolongé de deux mois : tu en reçois la raison pendant le premier mois.`,
    'Si la réponse ne te convient pas, tu peux te plaindre à la CNIL : [www.cnil.fr/fr/plaintes](https://www.cnil.fr/fr/plaintes), 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07.']},
  // Un client de l'artisan peut arriver ici : il est vouvoyé, comme dans les documents qu'il reçoit.
  {title:'Vous êtes client d’une entreprise qui utilise Burodepoche ?',level:2,body:[
    'Cette entreprise tient ses rendez-vous, ses devis et ses factures avec Burodepoche. Elle décide de ce qu’elle note et reste responsable de vos données. Adressez-vous à elle pour les consulter, les corriger ou les faire effacer.',
    'Quand vous signez un devis sur son appareil, Burodepoche garde votre nom, votre signature, la date et l’heure, le type d’appareil et l’adresse IP de la connexion. C’est la preuve de votre accord.',
    'Quand vous signez à distance, vous recevez un code par e-mail. La preuve garde aussi l’adresse qui l’a reçu. Votre exemplaire du devis part par e-mail. Si vous renoncez au contrat en ligne, Burodepoche garde votre nom, la date et l’heure, et vous envoie un accusé de réception. Pour vous reconnaître, la page pose un seul cookie nécessaire, __Host-devis, pendant 2 heures au plus.',
    'Quand vous demandez un rendez-vous en ligne, l’entreprise reçoit votre nom, votre téléphone, votre ville et votre besoin. Sans rendez-vous pris, cette demande s’efface au bout de 30 jours. Si une ligne note vos appels sans réponse, votre numéro est gardé 30 jours au plus.',
    'L’entreprise peut garder des photos de ses travaux, chez vous par exemple. Le lieu et l’appareil inscrits dans le fichier sont enlevés. Demandez-lui de les effacer si vous ne le souhaitez pas.',
    `Si vous écrivez à ${mail}, votre demande est transmise à l’entreprise concernée.`]},
  {title:'Si cette page change',level:2,body:['La date en haut change aussi. Pour un changement important, tu reçois un e-mail avant.']}
]};

const terms:LegalText={...agreed,intro:[
  `Ces conditions lient ton entreprise et ${who}. Elles valent pour la bêta de Burodepoche : une version d’essai, gratuite et sur invitation.`
],sections:[
  {title:'Pour qui',level:2,body:[
    [
      'La bêta est réservée aux professionnels invités, installés en France, qui s’en servent pour leur travail.',
      'Ton entreprise doit être en franchise de TVA. Une entreprise qui facture la TVA à des particuliers doit pouvoir montrer une attestation de l’éditeur de son logiciel, et celle de Burodepoche n’est pas encore signée.',
      'Les métiers de la santé et du droit ne sont pas prévus.',
      'L’invitation vaut pour une seule adresse e-mail. Garde ton accès pour toi.'
    ]]},
  {title:'Ton accord',level:2,body:[
    'Tu donnes ton accord en cochant la case, au moment d’ouvrir ton espace. Il vaut pour ces conditions et pour le [contrat de sous-traitance](/sous-traitance).',
    `Burodepoche garde la date, l’heure et la version de ces textes. Tu les retrouves dans les réglages. Tu peux aussi imprimer ces pages ou les enregistrer. Pour relire une ancienne version, écris à ${mail}.`]},
  {title:'Gratuit pendant la bêta',level:2,body:[
    'Tu ne paies rien et tu ne donnes pas de carte bancaire. La bêta ne devient jamais payante toute seule.',
    'Une version payante est prévue. Tu verras son prix avant, et tu choisiras. L’accès gratuit dure le temps de la bêta : ce n’est pas un accès à vie.']},
  {title:'Une version d’essai',level:2,body:[
    'Burodepoche peut contenir des erreurs, changer, ou s’arrêter quelque temps. Aucun délai de réparation n’est promis.',
    'Garde donc tes propres copies de tes devis, de tes factures et de tes règlements.']},
  {title:'Ce que Burodepoche ne fait pas',level:2,body:[
    [
      'Il n’envoie pas de facture électronique officielle et n’en reçoit pas. Il ne remplace pas ta [plateforme agréée](https://www.impots.gouv.fr/professionnel/je-decouvre-la-facturation-electronique).',
      'Il n’envoie ni tes devis, ni tes factures, ni tes relances. Il prépare le document ou le message, et c’est toi qui l’envoies. Seule exception : un devis signé à distance part par e-mail à ton client, avec son accusé de réception s’il se rétracte.',
      'Il ne confirme aucun rendez-vous à ta place. Une demande faite sur ta page attend ta réponse.',
      'Il n’encaisse pas d’argent. Il ne déclare rien à ta place, ni TVA ni cotisations.',
      'Il ne donne pas de conseil juridique, fiscal ou comptable.'
    ]]},
  {title:'Ce que tu fais de ton côté',level:2,body:[
    [
      'Tu vérifies chaque devis et chaque facture avant de les remettre : prix, TVA et mentions.',
      'Tu télécharges régulièrement une sauvegarde chiffrée, depuis les réglages.',
      'Tu gardes tes factures 10 ans et l’archive de tes règlements 6 ans, même si tu quittes Burodepoche.',
      'Tu préviens tes clients que tu gardes leurs données, et tu réponds à leurs demandes.',
      'Tu demandes son accord à ton client avant de photographier chez lui, et tu évites les visages. Pour publier une photo, il te faut aussi l’accord du propriétaire.',
      'Tu ne mets pas de publicité dans le message après un appel raté.',
      'Tu n’écris dans tes fiches ni donnée de santé, ni mot de passe, ni numéro de carte bancaire.',
      'Quand tu demandes de l’aide, tu décris le problème sans envoyer les données de tes clients.'
    ]]},
  {title:'Tes données restent à toi',level:2,body:[
    `${publisher.brand} se sert de tes fiches et de tes documents seulement pour faire marcher Burodepoche. Le [contrat de sous-traitance](/sous-traitance) fait partie de ces conditions. La page [Confidentialité](/confidentialite) dit ce qui est gardé sur toi.`,
    'Dans les réglages, « Emporter mes fiches » prépare à tout moment un dossier qui s’ouvre sans Burodepoche. Il contient toutes tes fiches dans des tableaux et dans un fichier pour un autre logiciel, tes devis et tes factures en PDF, tes photos, les signatures et l’archive de tes règlements.',
    'Tu peux aussi télécharger une sauvegarde chiffrée de toutes tes fiches, que Burodepoche sait relire. Les photos n’y sont pas.']},
  {title:'Arrêter',level:2,body:[
    'Tu peux arrêter quand tu veux, sans donner de raison et sans frais : « Fermer mon compte » est dans les réglages. Si tu as noté des règlements, Burodepoche te demande d’abord de télécharger leur archive.',
    `${publisher.brand} peut arrêter la bêta ou fermer ton accès en te prévenant par e-mail 30 jours avant. En cas de danger pour les données ou d’usage interdit, l’accès peut être coupé tout de suite, et un e-mail te dit pourquoi.`,
    'Après la fermeture, tu as 30 jours pour récupérer tes données. Si c’est toi qui as fermé ton compte, tu peux aussi le rouvrir. La nuit suivante, tout est effacé de la base, et un e-mail te le confirme. Les copies de secours suivent, 90 jours plus tard au plus.']},
  {title:'Responsabilité',level:2,body:[
    `Burodepoche est prêté gratuitement, pour être essayé. Dans la limite permise par la loi, ${publisher.brand} ne répond pas des pertes indirectes : un client perdu, une vente manquée, une amende due à un document non vérifié.`,
    'Rien dans ces conditions ne limite la responsabilité en cas de fraude ou de faute lourde, ni les obligations sur les données personnelles.',
    '[À CONFIRMER PAR L’AVOCAT : ce paragraphe et un éventuel plafond.]']},
  {title:'Le nom et le code',level:2,body:[
    `Le nom, les écrans et le code de Burodepoche restent à ${publisher.name}. L’invitation te permet de t’en servir pendant la bêta.`]},
  {title:'Si ces conditions changent',level:2,body:[
    'Tu reçois un e-mail 30 jours avant. Burodepoche te montre aussi ce qui change et te redemande ton accord. La même règle vaut pour le contrat de sous-traitance.',
    'Jusqu’à la date annoncée, l’ancienne version reste valable et tu peux répondre plus tard. Ensuite, il faut accepter la nouvelle pour continuer.',
    'Si le changement ne te convient pas, tu peux emporter tes fiches et fermer ton compte, avant ou après cette date.']},
  {title:'En cas de désaccord',level:2,body:[
    `Écris d’abord à ${mail} pour chercher une solution. Ces conditions suivent le droit français.`,
    '[À CONFIRMER PAR L’AVOCAT : le tribunal compétent.]']}
]};

// Annexes des clauses types. Elles décrivent ce que Burodepoche fait vraiment : une promesse sans code n'a rien à faire ici.
const annexes:readonly Section[]=[
  {title:'ANNEXE I. Liste des parties',level:2,body:[]},
  {title:'Responsable du traitement',level:3,body:[
    [
      'Nom, adresse et contact : ceux de l’entreprise qui a ouvert l’espace, inscrits dans son profil Burodepoche.',
      'Signature et date d’adhésion : l’accord donné dans Burodepoche en cochant la case, à l’ouverture de l’espace, puis redemandé à chaque nouvelle version. Burodepoche garde la date, l’heure et la version de ce texte.'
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
      'Les clients du responsable du traitement, et leurs contacts quand le client est une entreprise.',
      'Les personnes qui signent un devis ou un compte rendu, sur place ou à distance.',
      'Les personnes qui demandent un rendez-vous en ligne, et celles qui appellent une ligne branchée par le responsable du traitement.',
      'Les autres personnes citées dans une fiche. Il peut s’agir de mineurs, par exemple un élève.'
    ]]},
  {title:'Catégories de données',level:3,body:[
    [
      'Identité et coordonnées : nom, type de client, e-mail, téléphone, adresse, notes.',
      'Travaux et rendez-vous : date, heure, lieu, prix, compte rendu, signature et nom du signataire.',
      'Devis : contenu, réponse du client et preuve de son accord (heure, empreinte du document, type d’appareil, adresse IP, et adresse e-mail qui a reçu le code pour un accord à distance). Rétractation en ligne : nom, date et heure.',
      'Photos des travaux, sans le lieu ni l’appareil inscrits dans le fichier. Elles peuvent montrer l’intérieur d’un logement.',
      'Demandes de rendez-vous : nom, téléphone, ville, besoin, jour et heure voulus. Appels sans réponse : numéro et heure.',
      'Factures, avoirs, acomptes et règlements : identité, adresse, montants, dates et moyens de paiement.',
      'Matériel, véhicules ou animaux suivis : numéro de série, garantie, entretien, notes.',
      'Rappels et dépenses.'
    ]]},
  {title:'Données sensibles',level:3,body:[
    'Aucune n’est prévue. Les conditions d’utilisation interdisent d’en écrire dans les fiches. Si le responsable du traitement en trouve une, il l’efface.']},
  {title:'Nature du traitement',level:3,body:[
    'Enregistrer, ranger, conserver, afficher et modifier les fiches. Calculer les montants. Mettre en forme les documents. Envoyer au client d’un devis signé à distance son code, son exemplaire et son accusé de réception. Sauvegarder et effacer.']},
  {title:'Finalités',level:3,body:[
    'Tenir le planning, les clients, les devis, les comptes rendus, les factures, les règlements et les rappels du responsable du traitement. Protéger et réparer le service.']},
  {title:'Durée',level:3,body:[
    'Tant que l’espace est ouvert, puis 30 jours pour récupérer les données. La nuit suivante, elles sont effacées de la base, et un e-mail le confirme au responsable du traitement (clause 10, point d). Elles peuvent rester 30 jours de plus dans les copies automatiques de Cloudflare, et 90 jours au plus dans les copies de secours chiffrées.',
    'Une demande de rendez-vous et un appel sans réponse s’effacent au bout de 30 jours. L’image d’une photo effacée disparaît la nuit suivante au plus tard.',
    'Cloudflare héberge l’application, la base et les photos pendant la même durée (annexe IV).']},
  {title:'ANNEXE III. Mesures techniques et organisationnelles',level:2,body:[]},
  {title:'Accès aux données',level:3,body:[
    [
      'Chaque entreprise a ses propres données. Le serveur reconnaît l’entreprise à sa connexion, jamais à ce que l’appareil demande. Des tests automatiques le vérifient à chaque changement.',
      'L’accès se fait sur invitation. Elle est revérifiée à chaque demande : la retirer coupe l’accès aussitôt.',
      'La connexion demande un code à 8 chiffres envoyé par e-mail. Il dure 10 minutes, sert une seule fois et accepte 5 essais. Un contrôle anti-robot précède l’envoi.',
      'Un devis à signer à distance s’ouvre avec un lien impossible à deviner et un code à 8 chiffres envoyé par e-mail. Le lien ne montre que ce devis. Il expire, et l’entreprise peut l’annuler.',
      'La page de rendez-vous ne montre que des heures libres. Elle ne dit pas pourquoi une heure manque.',
      'Les abus sont freinés : 4 codes par adresse e-mail et 12 demandes par connexion internet, en 15 minutes.',
      'Une connexion dure 30 jours au plus. Elle peut être fermée à distance sur tous les appareils.',
      `${publisher.name} est la seule personne à pouvoir ouvrir la base. Aucun écran d’administration ne montre les fiches d’une entreprise.`,
      '[À CONFIRMER AVANT LA BÊTA : la double authentification est active sur les comptes Cloudflare, Brevo, OVH, GitHub et Gmail.]'
    ]]},
  {title:'Chiffrement',level:3,body:[
    [
      'Les échanges sont chiffrés (HTTPS). Les navigateurs ont la consigne de ne jamais revenir à une connexion ouverte.',
      'Cloudflare chiffre la base sur ses disques (AES-256).',
      'La base ne contient ni code, ni lien de signature, ni clé de connexion, seulement leur empreinte.',
      'Cloudflare chiffre aussi les photos rangées (AES-256).',
      'Les copies de secours sont chiffrées avant d’être rangées. La clé qui les ouvre est gardée à part.'
    ]]},
  {title:'Exactitude et traces',level:3,body:[
    [
      'Une facture émise, un avoir et un règlement ne peuvent être ni modifiés ni effacés : la base elle-même le refuse.',
      'Chaque règlement est lié au précédent par une empreinte. Un devis signé garde l’empreinte de son contenu.',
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
      'Traitement : hébergement de l’application, de la base de données et des photos, journal des pannes. La base et les photos sont stockées dans l’Union européenne. L’application peut s’exécuter dans un autre pays, près de la personne qui s’en sert.',
      `Transferts hors de l’Union européenne : clauses types de la Commission européenne et cadre de protection des données entre l’Union européenne et les États-Unis, selon [son contrat](${cloudflareTerms}).`,
      'Cloudflare publie [ses propres sous-traitants](https://www.cloudflare.com/gdpr/subprocessors/cloudflare-services/).'
    ],
    '[À CONFIRMER AVANT LA BÊTA : le lieu des copies de secours. Si un service en ligne les garde, il s’ajoute à cette liste.]']},
  {title:'Brevo (Sendinblue SAS)',level:3,body:[
    [
      'Adresse : 9-17 rue Salneuve, 75017 Paris [À CONFIRMER AVANT LA BÊTA : l’adresse et le contact du délégué à la protection des données].',
      'Traitement : envoi des e-mails au client d’un devis signé à distance : son code, son exemplaire du devis et son accusé de réception s’il se rétracte. Il reçoit pour cela l’adresse e-mail et le contenu de ces messages.',
      'Les données restent dans l’Union européenne. Certains de ses prestataires peuvent y accéder depuis un autre pays, dans les conditions de [son contrat](https://www.brevo.com/fr/legal/termsofuse/).'
    ]]},
  {title:'Appels et SMS',level:3,body:[
    'Aucun prestataire aujourd’hui : aucune ligne n’est branchée. [À CONFIRMER AVANT DE BRANCHER UNE LIGNE : Twilio (États-Unis) s’ajoute ici, avec ses garanties, et l’accord des entreprises est redemandé.]']}
];

const contract:LegalText={...agreed,intro:[
  `Ce contrat lie l’entreprise qui utilise Burodepoche (le responsable du traitement) et ${publisher.brand} (le sous-traitant). Il protège les données des clients de l’entreprise, comme le demande l’article 28 du RGPD.`,
  'Le texte des clauses est celui de la Commission européenne, sans aucun changement : [décision (UE) 2021/915 du 4 juin 2021](https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:32021D0915). Quand il laisse un choix, seul le choix retenu apparaît. La clause 5, facultative, n’est pas retenue. Les annexes décrivent Burodepoche.'
],sections:[...clauses,...annexes]};

export const legalTexts:Record<LegalPath,LegalText>={'/mentions-legales':notices,'/confidentialite':privacy,'/conditions':terms,'/sous-traitance':contract};
