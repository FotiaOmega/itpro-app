import type {Topic} from './help';

// Les explications des réglages, de la connexion, des sauvegardes et des cas rares.
const settings={at:{page:'settings'}} satisfies Partial<Topic>;
const inCompany={at:{panel:'company'}} satisfies Partial<Topic>,inModules={at:{panel:'modules'}} satisfies Partial<Topic>;
const inBackup={at:{panel:'backup'}} satisfies Partial<Topic>,inRestore={at:{panel:'restore'}} satisfies Partial<Topic>,inFolder={at:{panel:'handover'}} satisfies Partial<Topic>;
const inClosing={at:{panel:'closing'}} satisfies Partial<Topic>,inImport={at:{panel:'import'}} satisfies Partial<Topic>;

const access={
 'login.mail':{title:'Adresse e-mail',short:'Écris l’adresse e-mail de ton invitation. Elle ouvre ton espace sur tous tes appareils.',says:['mon adresse e-mail a changé','changer mon adresse de connexion'],how:'Il n’y a pas de mot de passe : Arwetowa t’envoie un code à cette adresse.',later:'Cette adresse ne se change pas dans l’application.',
  lack:'Il manque ton adresse e-mail.',fix:'Il faut une adresse entière, avec un @ au milieu et sans espace.',point:'Écris ici ton adresse.'},
 'login.human':{title:'Vérification de sécurité',short:'Cette zone vérifie que la demande vient d’une personne, et non d’un robot. Le plus souvent, tu n’as rien à faire.',how:'Si une case apparaît, coche-la, puis touche « Recevoir mon code ».',
  fix:'Rien ne s’affiche ? Un bloqueur de publicité l’empêche peut-être. Désactive-le pour cette page, puis réessaie.',target:'login.send'},
 'login.send':{title:'Recevoir mon code',ask:'Comment je me connecte ?',says:['me connecter','mot de passe oublié','je n’arrive pas à me connecter','ouvrir mon espace'],
  short:'Arwetowa envoie un code de 8 chiffres à ton adresse e-mail. Tu l’écris à l’écran suivant, et ton espace s’ouvre.',how:'Écris l’adresse de ton invitation, puis touche « Recevoir mon code ».',then:'Le code arrive par e-mail. Attends une minute avant d’en demander un autre.',
  fix:'L’accès se fait sur invitation. Une adresse qui n’est pas invitée ne reçoit aucun code.',point:'Touche ici, puis ouvre ta boîte e-mail.'},
 'login.code':{title:'Code à 8 chiffres',ask:'Où est mon code ?',says:['je n’ai pas reçu le code','pas de code','l’e-mail n’arrive pas','message introuvable','code de connexion','code reçu par e-mail'],
  short:'Ouvre ta boîte e-mail et cherche « Ton code de connexion Arwetowa ». Recopie ici les 8 chiffres.',how:'Il n’arrive pas ? Attends une minute, puis regarde dans les courriers indésirables. Vérifie aussi que tu as écrit la bonne adresse.',
  lack:'Il manque le code reçu par e-mail.',fix:'Le code vaut 10 minutes, et seul le dernier reçu est bon. S’il est refusé, demande un nouveau code.',point:'Recopie ici les 8 chiffres.',see:['login.again']},
 'login.second':{title:'Second code',ask:'Où trouver mon second code ?',says:['code à 6 chiffres','code de mon application'],short:'Ouvre ton application de codes et recopie les 6 chiffres affichés pour Arwetowa.',
  lack:'Il manque le second code.',fix:'Téléphone perdu ? Tape un de tes codes de secours. Un code refusé change au bout de 30 secondes : attends le suivant.',target:''},
 'login.enter':{title:'Se connecter',short:'Vérifie le code et ouvre ton espace. Cet appareil reste ensuite connecté, 30 jours au plus.',fix:'Code refusé ? Relis les 8 chiffres. Après 5 essais ou 10 minutes, demande un nouveau code.'},
 'login.again':{title:'Demander un nouveau code',ask:'Mon code ne marche pas. Que faire ?',says:['code expiré','code périmé','code incorrect','code refusé','nouveau code'],
  short:'Un code vaut 10 minutes et ne sert qu’une fois. Demandes-en un autre, puis écris le dernier reçu.',how:'Écris-le là où tu l’as demandé. Demandé dans Safari, il ne marche pas dans l’application installée.',
  fix:'Laisse passer une minute entre deux demandes. Après 4 demandes, attends un quart d’heure : aucun autre code ne part avant.',target:'login.again'},
 'ask.phone':{title:'Nouvel appareil',ask:'J’ai changé de téléphone. Que faire ?',says:['j’ai changé de téléphone','nouveau téléphone','changer d’appareil','retrouver mon espace','me servir de mon ordinateur','deux appareils','mon téléphone est en panne'],
  short:'Ouvre Arwetowa sur le nouveau téléphone et connecte-toi avec la même adresse e-mail. Tes fiches enregistrées sont là.',how:'Demande un code, recopie-le, puis installe Arwetowa sur l’écran d’accueil.',
  later:'Ton ancien téléphone est perdu ou vendu ? Touche « Déconnecter tous mes appareils » dans « Réglages ».',
  fix:'On te demande ton métier ? Tu as écrit une autre adresse. Touche « Se déconnecter », puis reviens avec la bonne.',target:'',see:['settings.everywhere','install.open','login.again']},
 'ask.session':{title:'Reconnexion demandée',ask:'Pourquoi je dois me reconnecter ?',says:['session expirée','on me redemande un code','je suis déconnecté','accès refusé','connexion requise'],
  short:'Une connexion dure 30 jours au plus. Ensuite, Arwetowa te redemande un code pour protéger tes fiches.',how:'Écris ton adresse, reçois le code, et ton espace revient. Tout ce qui était enregistré est là.',
  fix:'Une fiche que tu étais en train de remplir est à refaire : elle n’était pas enregistrée. Un compte rendu gardé sur cet appareil, lui, part après ta reconnexion.',target:'',see:['login.code']},
 'offline.retry':{title:'Réessayer',ask:'Mon espace ne s’ouvre pas. Que faire ?',says:['connexion indisponible','ça ne s’ouvre pas','page blanche'],
  short:'Arwetowa n’arrive pas à lire tes fiches. Vérifie ton réseau, puis touche « Réessayer ».',how:'Change d’endroit, ou passe du wifi au réseau de ton téléphone.',then:'La page réessaie aussi toute seule. Tes fiches enregistrées ne sont pas perdues : elles reviennent avec le réseau.',point:'Touche ici quand tu as du réseau.'},
 'offline.reopen':{title:'Rouvrir l’application',ask:'Un écran ne s’ouvre pas. Que faire ?',says:['écran indisponible','écran vide','une fenêtre ne s’ouvre pas'],
  short:'Recharge l’application avec tous ses écrans, et te ramène à l’accueil.',when:'Quand « Réessayer » n’a pas suffi : ton téléphone garde l’échec en mémoire, ou une nouvelle version vient d’arriver.',then:'Tes fiches enregistrées restent. Ce qui n’était pas encore enregistré est à refaire.',target:''},
 'settings.signout':{title:'Se déconnecter',ask:'Comment me déconnecter ?',says:['fermer ma session','prêter mon téléphone','quitter l’application'],
  short:'Ferme ton espace sur cet appareil. Il faudra un nouveau code pour revenir.',how:'Fais-le sur un appareil que d’autres utilisent. Sur ton téléphone à toi, ce n’est pas nécessaire.',then:'Tes fiches t’attendent dans ton espace. Ce que cet appareil gardait pour travailler sans réseau s’efface.',fix:'Un compte rendu attend encore ? Arwetowa te prévient avant de l’effacer.',...settings},
 'settings.everywhere':{title:'Déconnecter tous mes appareils',ask:'J’ai perdu mon téléphone. Que faire ?',says:['téléphone volé','téléphone perdu','déconnecter un autre appareil'],
  short:'Ferme ton espace partout, ici aussi. À faire tout de suite si un de tes appareils est perdu ou volé.',how:'Depuis un autre appareil, connecte-toi et touche ce bouton. Reviens ensuite avec un nouveau code.',
  then:'Tes fiches ne changent pas. Sur un appareil perdu, la journée gardée s’efface dès qu’Arwetowa s’y ouvre avec du réseau. Sans réseau, elle peut encore s’y lire jusqu’au lendemain, s’il est déverrouillé.',fix:'Change aussi le mot de passe de ta boîte e-mail : c’est elle qui reçoit les codes.',...settings}
} satisfies Record<string,Topic>;

const setup={
 'install.open':{title:'Installer Arwetowa',ask:'Comment mettre Arwetowa sur mon écran d’accueil ?',says:['installer l’application','télécharger l’application','application sur mon téléphone','sur iphone','sur android','app store','play store'],guide:'install',
  short:'Place Arwetowa à côté de tes autres applications. Tu l’ouvres alors d’une touche.',how:'Choisis ton appareil, puis suis les étapes affichées.',then:'Tes fiches restent les mêmes. Il n’y a rien à acheter.',
  later:'L’application installée peut te demander un nouveau code par e-mail, surtout sur iPhone.',...settings,target:'install.device',trail:['install.open'],point:'Choisis ton appareil : les étapes sont dessous.'},
 'install.device':{title:'Appareil à équiper',short:'Les étapes changent d’un appareil à l’autre. Arwetowa a déjà choisi le tien.',...settings,point:'Choisis ton appareil : les étapes sont dessous.'},
 'install.button':{title:'Installer Arwetowa sur cet appareil',short:'Ton navigateur sait l’installer tout seul. Touche ce bouton, puis confirme dans la fenêtre qui s’ouvre.',when:'Le bouton n’apparaît que si ton navigateur le propose. Sinon, suis les étapes affichées.',...settings,trail:['install.device']},
 'install.steps':{title:'Les étapes de l’installation',ask:'Quelles étapes suivre pour l’installer ?',short:'Suis les lignes dans l’ordre. Elles nomment les boutons de ton navigateur, pas ceux d’Arwetowa.',fix:'Les noms changent d’une version à l’autre. Si un bouton manque, cherche celui qui y ressemble.',...settings,trail:['install.device']},
 'trade.search':{title:'Chercher un métier',ask:'Je ne trouve pas mon métier',says:['mon métier n’est pas dans la liste','choisir mon métier'],short:'Écris un mot de ton travail, même sans connaître le nom exact du métier.',example:'« robinet » montre le plombier.',
  fix:'Rien ne va ? Prends le métier le plus proche. Tu pourras changer ses prestations.',target:'trade.search'},
 'trade.family':{title:'Une famille de métiers',short:'Les métiers sont rangés par famille. Touche une famille pour l’ouvrir, puis choisis le tien.'},
 'trade.pick':{title:'Ton métier',short:'Il choisit les mots de l’application et tes premières prestations, sans prix : c’est à toi d’écrire les tiens.',lack:'Il manque ton métier.',later:'Oui, dans « Réglages ». Tes fiches et ton catalogue ne changent pas.',target:'trade.pick'},
 'trade.change':{title:'Métier',ask:'Comment changer de métier ?',says:['je me suis trompé de métier'],short:'Change les mots de l’application et les modules proposés. Tes fiches et ton catalogue ne changent pas.',...inModules},
 'modules.pick':{title:'Modules',ask:'C’est quoi un module ?',says:['activer un module','désactiver un module'],short:'Un module ajoute une page au menu : les devis, les factures, les rappels… Coche ceux dont tu as besoin.',
  how:'Si tu décoches un module, sa page disparaît du menu. Ses fiches sont gardées et reviennent quand tu le recoches.',later:'Oui, quand tu veux, dans « Réglages ».',...inModules},
 'modules.save':{title:'Enregistrer mes modules',short:'Garde ton choix. Le menu change tout de suite.',then:'Une partie masquée disparaît de tes écrans, sur tous tes appareils. Ses fiches sont gardées.',later:'Oui, quand tu veux. Aucune fiche n’est effacée.',...inModules},
 'settings.modules':{title:'Métier et modules',ask:'Comment afficher ou cacher une page ?',says:['il me manque une page','une page a disparu','réactiver les devis','remettre la facturation','masquer un module','cacher un module','cacher ce qui ne me sert pas'],
  short:'Choisis ici ton métier et les pages que tu veux voir. Une page masquée garde toutes ses fiches.',...settings,point:'Touche ici, puis coche ce que tu veux voir.'},
 'welcome.next':{title:'Continuer',short:'Passe à la question suivante. Rien n’est encore enregistré.',fix:'Choisis d’abord ton métier.'},
 'welcome.back':{title:'Revenir à l’étape précédente',short:'Pour changer ta réponse. Ce que tu as déjà rempli reste en place.'},
 'welcome.open':{title:'Ouvrir mon espace',short:'Enregistre tes réponses et ouvre l’accueil.',then:'Ton entreprise, ton métier, tes modules et ton accord sont enregistrés. Tu peux alors faire ton premier devis, ou un devis d’essai.',
  later:'Oui. Ton entreprise, ton métier et tes modules se changent dans « Réglages ».',fix:'Il faut le nom de ton entreprise, ton nom, et ton accord sur les deux textes.'},
 'agreement.box':{title:'Conditions et contrat',ask:'Qu’est-ce que j’accepte ?',says:['conditions générales','contrat de sous-traitance'],
  short:'Deux textes : les règles de cet essai gratuit, et ce qu’Arwetowa fait des données de tes clients. Ouvre-les, lis-les, puis coche.',how:'Ils s’ouvrent à part. Ce que tu as déjà rempli reste en place.',lack:'Il manque ton accord sur les deux textes.'},
 'agreement.accept':{title:'J’accepte les deux textes',short:'Enregistre ton accord, avec le jour et l’heure. Arwetowa s’ouvre ensuite comme avant.',fix:'Tu ne veux pas accepter ? Emporte tes fiches, puis ferme ton compte : les boutons sont plus bas.'},
 'agreement.later':{title:'Plus tard',ask:'Puis-je répondre plus tard ?',short:'Ouvre Arwetowa sans répondre. La question reviendra la prochaine fois. Il faudra répondre avant la date affichée.'},
 'legal.links':{title:'Textes juridiques',short:'Qui édite Arwetowa, ce que deviennent les données, les conditions de l’essai et le contrat.',how:'Touche un titre pour lire le texte en entier.',...settings}
} satisfies Record<string,Topic>;

const company={
 'settings.company':{title:'Modifier mon entreprise',ask:'Comment changer mon nom ou mon logo ?',says:['mettre mon logo','changer le nom de mon entreprise','changer mon numéro de téléphone','changer mon adresse'],
  short:'Ton nom, ton logo et les coordonnées de tes rapports. Celles de tes devis et de tes factures sont dans « Mes informations légales », juste dessous.',later:'Oui, quand tu veux. Un devis accepté ou une facture émise garde ce qui était écrit ce jour-là.',see:['issuer.open'],...settings,point:'Touche ici pour changer ton nom ou ton logo.'},
 'company.name':{title:'Nom de l’entreprise',ask:'Quel nom écrire pour mon entreprise ?',short:'Le nom que tes clients connaissent. Il est écrit en haut de tes devis, de tes factures et de tes rapports.',later:'Ton nom officiel se règle à part, dans tes informations légales.',lack:'Il manque le nom de ton entreprise.',...inCompany},
 'company.contact':{title:'Ton prénom et ton nom',short:'Ton prénom s’affiche sur l’accueil. Ton nom signe tes messages.',lack:'Il manque ton prénom et ton nom.',...inCompany},
 'company.phone':{title:'Téléphone',ask:'Qui voit mon numéro de téléphone ?',see:['issuer.open'],short:'Tes clients, sur tes rapports. Le numéro de tes devis est dans tes informations légales. Tu peux laisser la case vide.',fix:'La case accepte des chiffres, des espaces, des points, des tirets, des parenthèses et le signe +.',...inCompany},
 'company.mail':{title:'E-mail',ask:'Qui voit mon adresse e-mail ?',see:['issuer.open'],short:'Tes clients, sur tes rapports. Celle de tes devis est dans tes informations légales. Ce n’est pas forcément celle qui ouvre ton espace. Tu peux laisser la case vide.',fix:'Il faut une adresse entière, avec un @ au milieu et sans espace.',...inCompany},
 'company.address':{title:'Adresse',ask:'Quelle adresse mes clients vont-ils voir ?',see:['issuer.open'],short:'Cette adresse est écrite sur tes rapports, et dans ton message quand un client doit venir chez toi. Celle de tes devis et de tes factures est dans tes informations légales. Tu peux laisser la case vide.',...inCompany},
 'company.save':{title:'Enregistrer mon entreprise',short:'Garde ces informations. Tes prochains documents les porteront.',then:'Les devis en attente prennent ce nom et ce logo. Un devis accepté ne change pas.',later:'Oui, quand tu veux. Un devis accepté ou une facture émise ne change pas.',fix:'Vérifie le nom de l’entreprise, ton nom, le téléphone et l’e-mail.',...inCompany},
 'logo.pick':{title:'Logo',ask:'Comment mettre mon logo ?',says:['logo','ajouter une image','logo sur mes devis'],short:'Choisis une image sur ton appareil. Elle se place au-dessus du nom de ton entreprise, sur tes documents.',
  then:'Arwetowa réduit l’image sur ton appareil. Elle n’est gardée que lorsque tu enregistres.',fix:'Il faut une image PNG ou JPEG. Une photo prise avec ton téléphone convient.',...inCompany,point:'Touche ici, puis choisis ton image.'},
 'logo.remove':{title:'Enlever le logo',short:'Tes prochains documents porteront seulement ton nom. Enregistre ensuite pour garder ce choix.',target:'logo.pick',...inCompany}
} satisfies Record<string,Topic>;

const copies={
 'backup.open':{title:'Sauvegarde chiffrée',ask:'Comment sauvegarder mes fiches ?',says:['faire une sauvegarde','copie de mes fiches','j’ai peur de tout perdre','garder une copie'],guide:'backup',
  short:'Crée un fichier avec toutes tes fiches, fermé par une phrase secrète que tu choisis. Il sert à les retrouver en cas de problème.',how:'Fais-en un chaque semaine, et range-le ailleurs que sur ton téléphone.',
  then:'Le fichier arrive dans tes téléchargements. Tes fiches ne changent pas.',fix:'Sans la phrase secrète, personne ne peut rouvrir le fichier, et Arwetowa ne la connaît pas. Note-la en lieu sûr.',...settings,point:'Touche ici pour préparer le fichier.'},
 'backup.pass':{title:'Phrase secrète',ask:'Quelle phrase secrète choisir ?',short:'Elle ferme le fichier. Prends plusieurs mots sans rapport entre eux, avec au moins 14 signes en tout.',
  later:'Note-la ailleurs que sur ton téléphone. Sans elle, le fichier ne s’ouvre plus.',lack:'Il manque la phrase secrète.',fix:'Écris au moins 14 caractères, espaces compris.',...inBackup,point:'Écris ici ta phrase secrète.'},
 'backup.again':{title:'Confirme la phrase secrète',short:'Écris la même phrase une deuxième fois. Une faute de frappe t’empêcherait de rouvrir le fichier.',lack:'Il manque la phrase, une deuxième fois.',fix:'Les deux phrases doivent être les mêmes, lettre pour lettre.',...inBackup},
 'backup.make':{title:'Chiffrer la sauvegarde',short:'Prépare le fichier sur ton appareil. Le bouton pour le télécharger apparaît ensuite.',fix:'Les deux phrases doivent être les mêmes et avoir au moins 14 caractères.',...inBackup},
 'backup.download':{title:'Télécharger le fichier',short:'Garde le fichier sur ton appareil. Copie-le ensuite ailleurs, par exemple sur une clé USB ou un ordinateur.',later:'Garde tes deux derniers fichiers. Si tu as supprimé un client depuis, détruis tous les anciens.',target:'backup.make',...inBackup},
 'restore.open':{title:'Vérifier ou restaurer',ask:'Comment retrouver mes fiches avec une sauvegarde ?',says:['restaurer mes fiches','remettre une sauvegarde','j’ai perdu mes fiches','retrouver une fiche supprimée','j’ai supprimé par erreur','ouvrir une sauvegarde'],
  short:'Ouvre un fichier de sauvegarde, te montre ce qu’il contient, puis remet les fiches qui manquent.',then:'Rien n’est ajouté avant « Restaurer ». Les fiches déjà présentes ne changent pas.',...settings,point:'Touche ici, puis choisis ton fichier.'},
 'restore.file':{title:'Sauvegarde .arwetowa',short:'Choisis le fichier d’une sauvegarde. Son nom finit par .arwetowa.',lack:'Il manque le fichier.',fix:'32 Mo au plus. Il vient d’un autre espace ? Il ne s’ouvre que si celui-ci est vide.',...inRestore},
 'restore.pass':{title:'Phrase secrète du fichier',ask:'Quelle phrase secrète écrire ?',short:'La phrase choisie le jour de cette sauvegarde.',lack:'Il manque la phrase secrète du fichier.',fix:'Vérifie les majuscules et les espaces. Sans la bonne phrase, le fichier ne s’ouvre pas.',...inRestore},
 'restore.check':{title:'Vérifier le fichier',short:'Ouvre le fichier sur ton appareil et le compare à tes fiches. Rien ne change.',...inRestore},
 'restore.list':{title:'Les fiches du fichier',ask:'Qu’y a-t-il dans ce fichier ?',short:'Touche la ligne pour voir les fiches une par une : celles qui manquent, ou celles qui sont différentes et ne seront pas reprises.',target:'restore.check',...inRestore},
 'restore.add':{title:'Restaurer',short:'Remet dans ton espace les fiches qui manquent. Celles qui y sont déjà ne changent pas.',then:'Une fiche que tu avais supprimée exprès peut revenir. Un client supprimé, lui, ne revient jamais.',
  later:'Tu peux supprimer ensuite une fiche revenue par erreur.',fix:'La connexion a coupé ? Rouvre le fichier : Arwetowa ne propose que les fiches qui manquent encore.',target:'restore.check',...inRestore},
 'restore.profile':{title:'Reprendre le profil et le catalogue',short:'Remplace ton entreprise, ton métier, tes modules et tes prix par ceux de la sauvegarde.',later:'Tes réglages et tes prix d’aujourd’hui sont remplacés. Vérifie le nom affiché avant de toucher.',target:'restore.check',...inRestore},
 'restore.archive':{title:'Archives de facturation',short:'Les factures et les avoirs gardés dans ce fichier. Tu peux les lire et les imprimer. Ils ne s’ajoutent pas à ton registre.',target:'restore.check',...inRestore},
 'handover.open':{title:'Préparer mon dossier',ask:'Comment emporter toutes mes fiches ?',says:['récupérer mes données','exporter mes fiches','changer de logiciel','tout exporter','emporter mes fiches'],
  short:'Crée un dossier qui s’ouvre sans Arwetowa : tes fiches dans des tableaux, tes devis et tes factures en PDF.',how:'Il sert à changer de logiciel, ou à tout garder chez toi.',then:'Tes fiches ne changent pas. Le dossier n’a pas de mot de passe : range-le en lieu sûr.',
  fix:'Il ne remplace pas la sauvegarde chiffrée : Arwetowa ne sait pas le relire.',...settings},
 'handover.make':{title:'Préparer le dossier',ask:'Que fait « Préparer le dossier » ?',short:'Fabrique le dossier sur ton appareil. Garde la page ouverte jusqu’à la fin.',then:'Si tu as des règlements, leur archive est dedans, et le journal en garde la trace.',...inFolder},
 'handover.download':{title:'Télécharger le dossier',short:'Garde le dossier sur ton appareil. Il contient les coordonnées de tes clients : range-le en lieu sûr.',how:'Commence par le fichier LISEZ-MOI.txt : il explique tous les autres.',target:'handover.make',...inFolder}
} satisfies Record<string,Topic>;

const inSecurity={at:{panel:'security'}} satisfies Partial<Topic>;
const security={
 'security.open':{title:'Sécurité de mon compte',ask:'Comment mieux protéger mon compte ?',says:['double authentification','double vérification','piratage','quelqu’un est entré dans mon compte','a2f','2fa'],
  short:'Montre les dernières connexions et les gestes sensibles. Tu peux aussi y demander un second code, sur ton téléphone.',how:'Regarde de temps en temps si tu reconnais chaque ligne.',...settings},
 'security.start':{title:'Activer la double vérification',ask:'C’est quoi la double vérification ?',says:['second code','application de codes','google authenticator'],
  short:'Pour entrer dans ton compte, il faudra deux codes : celui reçu par e-mail, puis celui de ton téléphone.',example:'Quelqu’un devine le mot de passe de ta boîte e-mail. Sans ton téléphone, il n’entre pas chez Arwetowa.',
  then:'Une clé s’affiche, à ajouter à ton application de codes. Rien ne change avant ton premier bon code.',later:'Oui. Tu peux l’arrêter ici, avec un code.',...inSecurity},
 'security.link':{title:'Ouvrir mon application de codes',short:'Ajoute Arwetowa à ton application de codes, sur ce téléphone.',fix:'Rien ne s’ouvre ? Copie la clé, puis ajoute-la à la main dans ton application.',target:'security.start',...inSecurity},
 'security.scan':{title:'Le dessin à scanner',short:'À scanner avec ton téléphone quand tu es sur un ordinateur. Il contient la même clé que le texte.',how:'Dans ton application de codes, ajoute un compte, puis vise ce dessin avec l’appareil photo.',fix:'Ne le photographie pas et ne l’envoie à personne : il donne tes codes.',target:'security.start',...inSecurity},
 'security.copy':{title:'Copier la clé',short:'Copie la clé, pour la coller dans ton application de codes.',target:'security.start',...inSecurity},
 'security.code':{title:'Le code de ton téléphone',ask:'Pourquoi mon code à 6 chiffres est refusé ?',short:'Les 6 chiffres que ton application affiche pour Arwetowa. Ils changent toutes les 30 secondes.',fix:'Attends le code suivant, puis recopie-le. Vérifie aussi que l’heure de ton téléphone se règle toute seule.',
  lack:'Il manque le code de ton application.',target:'security.start',...inSecurity},
 'security.confirm':{title:'Activer',short:'Vérifie ton premier code et active la double vérification.',then:'Huit codes de secours s’affichent, une seule fois. Garde-les hors de ton téléphone.',target:'security.start',...inSecurity},
 'security.spares':{title:'Codes de secours',ask:'Que faire si je perds mon téléphone ?',says:['code de secours','j’ai changé de téléphone'],short:'À la connexion, tape un code de secours à la place du code de ton téléphone. Chacun sert une seule fois.',
  how:'Imprime-les, ou range-les avec tes papiers.',fix:'Tu n’as plus ni téléphone ni code de secours ? Écris à l’adresse de contact : il faudra prouver que le compte est à toi.',target:'security.start',...inSecurity},
 'security.download':{title:'Télécharger mes codes',short:'Garde tes codes de secours dans un petit fichier texte.',fix:'Ne laisse pas ce fichier dans ta boîte e-mail : c’est elle que ces codes protègent.',target:'security.start',...inSecurity},
 'security.done':{title:'Mes codes sont rangés',short:'Ferme la liste. Arwetowa ne pourra plus te la montrer.',target:'security.start',...inSecurity},
 'security.stop':{title:'Arrêter la double vérification',ask:'Comment enlever le second code ?',short:'Le code reçu par e-mail suffira de nouveau. Il faut un code de ton téléphone, ou un code de secours, pour l’arrêter.',...inSecurity},
 'security.end':{title:'Confirmer l’arrêt',short:'Vérifie ton code, puis arrête la double vérification.',then:'Tes codes de secours ne servent plus. Tu peux la relancer quand tu veux.',target:'security.stop',...inSecurity},
 'security.cancel':{title:'Annuler',short:'Revient en arrière, sans rien changer.',target:''},
 'security.retry':{title:'Relire la sécurité',short:'Demande de nouveau les informations au serveur.',target:''},
 'security.log':{title:'Activité récente',ask:'Qui s’est connecté à mon compte ?',says:['connexion inconnue','historique de connexion','dernières connexions'],short:'Les connexions et les gestes sensibles des douze derniers mois, avec le type d’appareil.',
  example:'« Connexion, iPhone, Safari » : c’est ton téléphone.',fix:'Une ligne ne te dit rien ? Touche « Déconnecter tous mes appareils » dans les réglages, puis change le mot de passe de ta boîte e-mail.',...inSecurity,see:['settings.everywhere']}
} satisfies Record<string,Topic>;

const leaving={
 'closing.open':{title:'Fermer mon compte',ask:'Comment supprimer mon compte ?',says:['effacer mon compte','supprimer mes données','arrêter arwetowa','me désinscrire'],
  short:'Ferme ton compte sur tous tes appareils. Tu as ensuite 30 jours pour emporter tes fiches ou changer d’avis.',how:'Prépare d’abord ton dossier. La loi demande de garder tes factures 10 ans et l’archive de tes règlements 6 ans.',
  then:'Après ces 30 jours, tes clients, devis, factures, règlements et réglages sont effacés. Une trace peut rester 90 jours dans les copies de secours.',later:'Oui, pendant 30 jours. Connecte-toi, puis touche « Rouvrir mon compte ».',...settings,point:'Touche ici. Une fenêtre explique tout avant de fermer.'},
 'closing.check':{title:'J’ai mon dossier',short:'Coche si ton dossier est rangé en lieu sûr, ou si tu n’en as pas besoin.',lack:'Il manque ta réponse sur le dossier.',...inClosing},
 'closing.save':{title:'Fermer mon compte',short:'Ferme ton compte tout de suite, sur tous tes appareils.',then:'Tu reçois un e-mail. Jusqu’à la date affichée, tu peux te reconnecter pour emporter tes fiches ou rouvrir. La nuit suivante, tes fiches sont effacées.',
  later:'Oui, jusqu’à la date affichée. Connecte-toi, puis touche « Rouvrir mon compte ».',...inClosing},
 'closing.reopen':{title:'Rouvrir mon compte',ask:'Comment rouvrir mon compte ?',short:'Ton espace revient comme avant, avec toutes tes fiches. Rien n’a encore été effacé.'},
 'remove.confirm':{title:'Supprimer pour de bon',ask:'Qu’est-ce qui sera effacé ?',short:'Efface cette fiche sur tous tes appareils.',then:'Arwetowa ne sait pas annuler ce geste. Seule une sauvegarde faite avant peut remettre une fiche, et jamais un client supprimé.',
  fix:'La suppression est refusée ? La fiche est liée à une autre, comme un client qui a un devis.',target:''},
 'remove.cancel':{title:'Annuler',ask:'Comment ne rien supprimer ?',short:'Ferme cette fenêtre. Rien n’est supprimé.',target:''}
} satisfies Record<string,Topic>;

const contacts={
 'import.file':{title:'Fichier de contacts ou tableau',short:'Choisis le fichier où sont tes clients : un fichier .vcf de ton téléphone, ou un tableau .csv.',how:'Tu ne l’as pas encore ? Suis les étapes affichées plus bas.',
  then:'Le fichier se lit sur ton appareil. Rien ne s’enregistre pour l’instant.',fix:'Un fichier Excel se change d’abord en CSV : ouvre-le, puis enregistre-le au format CSV.',...inImport,point:'Touche ici, puis choisis ton fichier.'},
 'import.where':{title:'Où trouver ce fichier ?',ask:'Où trouver mon fichier de contacts ?',short:'Choisis d’où viennent tes clients : un iPhone, un Android ou un tableau. Les étapes à suivre s’affichent dessous.',...inImport,point:'Choisis d’où viennent tes clients.'},
 'import.plan':{title:'Particulier ou Professionnel',ask:'Ces clients sont-ils des particuliers ?',short:'Le fichier ne le dit pas toujours. Choisis ce que sont la plupart de tes clients.',later:'Oui, fiche par fiche. Dans le doute, garde « Particulier » : ses devis portent alors tous ses droits.',target:'import.file',...inImport},
 'import.tabs':{title:'Nouveaux, Doublons',ask:'Pourquoi certains contacts ne sont pas cochés ?',says:['clients en double','doublons'],short:'« Nouveaux » : ceux que tu n’as pas encore. « Doublons » : ceux qui ressemblent à une fiche déjà là. Un doublon n’est pas coché.',
  how:'Dans un carnet de téléphone, personne n’est coché : il contient aussi tes proches.',target:'import.file',...inImport},
 'import.all':{title:'Tout cocher',short:'Coche d’un coup les contacts affichés. Si tu as cherché un nom, seuls les noms trouvés sont cochés. « Tout décocher » fait l’inverse.',fix:'Il faut au moins un contact dans la liste.',target:'import.file',...inImport},
 'import.pick':{title:'Contacts du fichier',short:'Coche les personnes à ajouter. Les autres ne quittent pas ton appareil.',target:'import.file',...inImport},
 'import.add':{title:'Ajouter les clients cochés',short:'Ajoute les clients cochés à ta liste « Clients ».',then:'Ils s’ajoutent un par un : garde la page ouverte jusqu’à la fin. Aucun client n’est prévenu.',later:'Oui. Tu peux corriger ou supprimer chaque fiche.',fix:'Coche au moins un client.',target:'import.file',...inImport},
 'import.again':{title:'Continuer l’import',short:'L’ajout s’est arrêté en route. Continue : seuls les clients qui manquent sont ajoutés, sans doublon.',target:'import.file',...inImport}
} satisfies Record<string,Topic>;

// Des questions qui ne tiennent à aucun bouton : l'aide explique, ou demande une précision.
const rare={
 'ask.twice':{title:'Vérifier avant de recommencer',ask:'J’ai appuyé deux fois. Est-ce en double ?',says:['j’ai appuyé deux fois','enregistré deux fois','c’est en double','double paiement','double facture'],
  short:'Pendant un enregistrement, le bouton s’éteint et un deuxième appui ne compte pas. Regarde quand même avant de refaire le geste. Que voulais-tu enregistrer ?',target:'',
  choices:[{label:'Un règlement ou un acompte',topic:'journal.lines'},{label:'Une facture',topic:'billing.ledger'},{label:'Une fiche ou un devis',topic:'nav.search'}]},
 'ask.less':{title:'Enlever une somme',ask:'Comment baisser un prix ?',says:['je veux enlever 50 euros','enlever 50 euros','faire une remise','baisser le prix','faire un rabais','une réduction','ristourne'],
  short:'Cela dépend du document. Un devis se corrige tant que ton client n’a pas dit oui. Une facture émise ne se modifie plus. Où est ce prix ?',target:'',
  choices:[{label:'Sur un devis',topic:'quote.edit'},{label:'Sur une facture déjà émise',topic:'bill.rebate'},{label:'Sur {a} pas encore facturé{e}',topic:'job.edit'}]},
 'ask.chase':{title:'Relancer un client',ask:'Comment relancer un client ?',says:['une relance','mon client ne m’a pas répondu','le client ne répond plus','le client ne paie pas'],
  short:'Relancer, c’est redemander poliment. Arwetowa écrit le message, et c’est toi qui l’envoies. Qu’est-ce que tu attends de ton client ?',target:'',
  choices:[{label:'Une réponse à mon devis',topic:'focus.chase'},{label:'Le paiement d’{a}',topic:'job.message'},{label:'Le paiement d’une facture',topic:'bill.chase'}]},
 'ask.changed':{title:'Fiche changée ailleurs',ask:'On me dit que c’est modifié ailleurs. Que faire ?',says:['données modifiées ailleurs','profil modifié ailleurs','quelqu’un d’autre a modifié','fiche modifiée','fiche protégée'],
  short:'Cette fiche a changé sur un autre appareil, ou dans un autre onglet, pendant que tu la remplissais. Arwetowa ne l’écrase pas.',
  how:'Garde une trace de ce que tu viens d’écrire, ferme la fenêtre et actualise. Rouvre ensuite la fiche et corrige-la.',target:'nav.sync',at:{page:'home'},trail:['nav.more']},
 'ask.file':{title:'Fichier refusé',ask:'Mon fichier est refusé. Que faire ?',says:['fichier illisible','mauvais fichier','mauvais format','le fichier ne s’ouvre pas','fichier incorrect'],
  short:'Chaque bouton attend une sorte de fichier. Que voulais-tu ouvrir ?',target:'',choices:[{label:'Mes clients',topic:'import.file'},{label:'Une sauvegarde',topic:'restore.file'},{label:'Mon agenda',topic:'diary.import'}]},
 'ask.empty':{title:'Liste vide',ask:'Pourquoi ma liste est vide ?',says:['il n’y a rien','aucun résultat','tout a disparu','je ne vois plus rien'],
  short:'Soit il n’y a encore rien à montrer, soit un tri cache tes fiches.',how:'Vide la case de recherche, puis choisis « Tous » ou « Toutes ». Sur la page « Finances », regarde aussi le mois affiché.',
  fix:'C’est toute une page qui manque au menu ? Elle est masquée dans « Métier et modules ».',target:'',see:['settings.modules','nav.search']},
 'ask.offline':{title:'Travailler sans réseau',ask:'Arwetowa marche-t-il sans réseau ?',says:['travailler hors ligne','mode hors ligne','zone blanche','dans une cave','à la campagne','ça marche sans internet'],
  short:'Oui, en grande partie. Tu retrouves ta journée et celle de demain, et tu peux terminer {a}, signature comprise. Pour lire et modifier toutes tes fiches, choisis « Garder mes fiches sur cet appareil » dans les réglages.',
  how:'Le matin, ouvre Arwetowa avec du réseau : ton appareil garde alors tes fiches à jour.',then:'Ce que tu écris sans réseau part tout seul quand tu rouvres Arwetowa avec du réseau. Un accord signé sur un devis, une facture ou un règlement demandent toujours du réseau.',
  fix:'Quelqu’un qui trouve ton appareil déverrouillé peut lire tes fiches. Protège-le avec un code. Elles s’effacent quand tu te déconnectes.',target:'',see:['vault.keep','outbox.open']},
 'vault.keep':{title:'Garder mes fiches sur cet appareil',ask:'Comment voir tous mes clients sans réseau ?',says:['mes clients sans internet','lire mes fiches hors ligne','écrire un devis sans réseau','garder mes données sur le téléphone','télécharger mes fiches sur le téléphone'],
  short:'Toutes tes fiches sont copiées sur cet appareil, chiffrées. Sans réseau, tu peux les lire et ajouter un client, un devis ou un rappel.',
  how:'Touche ce bouton une fois, avec du réseau. Refais-le sur chaque appareil que tu emportes.',then:'La copie se met à jour toute seule. Sans réseau, elle s’ouvre pendant 7 jours. Tes changements partent quand le réseau revient.',
  later:'« Ne plus garder mes fiches ici », au même endroit, efface la copie. Te déconnecter aussi.',fix:'Sur un ordinateur partagé, ne garde rien : quelqu’un qui le trouve ouvert pourrait lire tes fiches.',...settings},
 'vault.later':{title:'Pas sur cet appareil',short:'Rien de plus n’est gardé ici, et la question ne revient pas. Tu pourras changer d’avis dans les réglages.',then:'Ta journée et celle de demain restent lisibles sans réseau, comme avant.',target:'vault.keep',...settings},
 'vault.stop':{title:'Ne plus garder mes fiches ici',ask:'Comment effacer mes fiches de cet appareil ?',says:['effacer mes données du téléphone','je prête mon téléphone','je change de téléphone'],
  short:'La copie chiffrée s’efface de cet appareil. Tes fiches restent dans ton espace, et sur tes autres appareils.',then:'Sans réseau, tu n’y verras plus que ta journée et celle de demain.',fix:'Si des changements attendent encore, laisse-les partir avec du réseau, ou abandonne-les d’abord.',target:'vault.keep',...settings},
 'outbox.open':{title:'Ce qui attend le réseau',ask:'Mon changement est-il bien enregistré ?',says:['changement en attente','pas encore envoyé','est-ce que c’est parti','synchronisation en attente'],
  short:'Ce que tu as écrit sans réseau est gardé sur cet appareil. Cette liste montre ce qui n’est pas encore parti.',how:'Garde Arwetowa ouvert avec du réseau : tout part en quelques secondes.',then:'La liste disparaît quand tout est enregistré.',target:''},
 'outbox.line':{title:'Un changement en attente',short:'Une ligne par fiche, avec ce qui va se passer : ajouter, modifier ou supprimer.',then:'Si la fiche a changé ailleurs pendant ce temps, les deux versions s’affichent côte à côte.',target:''},
 'photo.drop':{title:'Abandonner une photo',short:'La photo s’efface de cet appareil et ne partira pas.',fix:'Tu veux la garder ? Laisse-la attendre : elle part toute seule avec du réseau.',photos:true,target:''},
 'photo.retry':{title:'Réessayer l’envoi',ask:'Pourquoi ma photo n’est pas partie ?',says:['photo refusée','photo retenue','photo bloquée'],short:'La raison est écrite au-dessus : fiche pleine ou effacée, par exemple. Règle-la, puis touche ce bouton.',then:'La photo repart aussitôt.',lack:'Il faut du réseau pour envoyer une photo.',photos:true,target:''},
 'outbox.send':{title:'Garder ma version',ask:'La même fiche a changé sur deux appareils. Que faire ?',says:['conflit','deux versions','ma version','fiche changée des deux côtés'],
  short:'Ta version remplace l’autre, partout.',then:'Elle part aussitôt, et l’autre version n’est pas gardée.',how:'Compare d’abord les deux colonnes. Seules les cases différentes sont montrées.',fix:'L’autre version est meilleure ? Touche « Garder l’autre ». Tu peux aussi recopier une case, puis choisir.',lack:'Il faut du réseau pour envoyer ta version.',target:''},
 'outbox.drop':{title:'Abandonner un changement',short:'Ce que tu as écrit ici s’efface, et la fiche redevient celle de ton espace. « Garder l’autre » fait la même chose, quand la fiche a changé ailleurs.',fix:'Une fiche toute neuve, jamais envoyée, disparaît. Recopie d’abord ce que tu veux garder.',target:''},
 'ask.cost':{title:'Le prix d’Arwetowa',ask:'Est-ce qu’Arwetowa est payant ?',says:['abonnement','combien ça coûte','est-ce gratuit'],
  short:'C’est gratuit pendant l’essai, aide comprise. Aucune carte ne t’est demandée. Une version payante est prévue, et tu verras son prix avant.',target:'legal.links',how:'Les conditions de l’essai sont dans « Textes juridiques ».',...settings},
 // À tenir à jour : une fonction qui arrive sort de cette liste, avec son aide à elle.
 'ask.absent':{title:'Pas encore dans Arwetowa',ask:'Qu’est-ce qu’Arwetowa ne fait pas encore ?',
  says:['portefeuille de cartes','commande vocale','assistant vocal','sms automatique','envoyer un sms tout seul','déclaration d’impôts'],
  short:'Pas de SMS automatique, ni de commande à la voix. Arwetowa prépare une facture au format Factur-X, mais ne l’envoie pas à une plateforme de facturation électronique.',
  how:'Pour un message, Arwetowa écrit le texte, et c’est toi qui l’envoies. Ton client est loin ? Son accord par écrit se note sur le devis.',target:'',see:['ask.photos','ask.card']},
 'ask.card':{title:'Pas encore de paiement par carte',ask:'Mes clients peuvent-ils payer par carte ?',says:['faire payer par carte','paiement en ligne','payer en trois fois','empreinte de carte'],
  short:'Pas encore : Arwetowa n’encaisse aucune carte.',how:'Ton client paie comme d’habitude, et tu notes son règlement sur la fiche du travail.',cashier:false,target:''},
 'ask.photos':{title:'Pas encore de photos',ask:'Puis-je mettre des photos de mon travail ?',says:['mettre une photo','photo du chantier','photos avant après','prendre une photo'],
  short:'Pas encore : Arwetowa ne garde aucune photo.',how:'Garde-les dans ton téléphone, et note l’essentiel sur la fiche.',photos:false,target:''},
 'ask.small':{title:'Agrandir le texte',ask:'C’est écrit trop petit. Que faire ?',says:['écrit trop petit','écrire plus gros','je ne vois pas bien','agrandir','zoomer'],
  short:'Pose deux doigts sur l’écran, puis écarte-les : tout grossit. Rapproche-les pour revenir.',how:'Une explication peut aussi être lue à voix haute : touche « Lis-moi l’explication ».',target:''}
} satisfies Record<string,Topic>;

// L'abonnement. L'aide ne nomme aucun prix : la fenêtre le montre, et il peut changer.
const inPlan={at:{panel:'plan'}} satisfies Partial<Topic>;
const plan={
 'plan.open':{title:'Mon abonnement et les formules',ask:'Combien me coûte Arwetowa ?',says:['prix','tarif','formule','abonnement','payer arwetowa','gratuit'],
  short:'Dit où en est ton abonnement et ce que tu utilises. Tant qu’Arwetowa est en version d’essai, il n’y a rien à payer.',at:{page:'settings'}},
 'plan.used':{title:'Ce que j’utilise',ask:'Est-ce que ma formule est assez grande ?',short:'Le nombre de personnes qui ont un accès, et la place que prennent tes fichiers, comparés à ce que ta formule prévoit.',
  fix:'Rien ne s’efface tout seul quand c’est plein. Tu ne peux plus ajouter de fichier tant que tu n’as pas fait de place.',...inPlan},
 'plan.cycle':{title:'Payer au mois ou à l’année',short:'Montre le prix de chaque formule pour un mois, ou pour une année payée d’avance.',fix:'Une année payée va jusqu’à son dernier jour. Tu pourras passer au mois à cette date.',when:'Quand les formules se vendent et que tu n’en as pas encore.',target:''},
 'plan.choose':{title:'Choisir une formule',ask:'Comment changer de formule ?',says:['passer en pro','changer d’abonnement'],short:'Ouvre la suite, avec ce qui va se passer et la date. Rien n’est encore décidé.',
  then:'Une formule plus grande s’ouvre tout de suite. Une plus petite commence à la fin de la période déjà payée.',when:'Quand les formules se vendent.',target:''},
 'plan.promo':{title:'Code promotionnel',short:'Tape le code que tu as reçu, puis vérifie-le : le nouveau prix s’affiche avant de payer.',fix:'Un code a une date de fin et un nombre d’entreprises. S’il est refusé, continue sans lui.',when:'Quand tu commences un abonnement.',target:''},
 'plan.start':{title:'Commencer, ou confirmer le changement',short:'Enregistre ton choix.',then:'Pour un premier abonnement, une page de paiement sécurisée s’ouvre. Ton numéro de carte ne passe jamais par Arwetowa.',when:'Une fois une formule choisie.',target:''},
 'plan.back':{title:'Ne rien changer',short:'Referme ce choix. Le bouton « Annuler » ne touche pas à ton abonnement.',when:'Une fois une formule choisie.',target:''},
 'plan.stop':{title:'Arrêter mon abonnement',ask:'Comment arrêter de payer ?',says:['résilier','résiliation','annuler mon abonnement'],short:'Aucun autre paiement ne part. Tu gardes tout jusqu’au dernier jour déjà payé.',
  then:'Ensuite, tes fiches restent lisibles et tu peux les emporter. Tu ne peux plus en ajouter.',later:'Jusqu’à cette date, « Reprendre mon abonnement » remet tout comme avant.',when:'Quand un abonnement est en cours.',target:''},
 'plan.extras':{title:'Ajouter des personnes ou de la place',ask:'Comment ajouter une personne ou de la place ?',says:['extension','plus de stockage','un utilisateur de plus','agrandir ma formule'],short:'Choisis ce que tu veux en plus de ta formule. Le nouveau prix s’affiche avant de confirmer.',
  then:'Ce que tu ajoutes s’ouvre tout de suite. Ce que tu enlèves reste jusqu’au dernier jour payé.',when:'Quand un abonnement est en cours et que des extensions se vendent.',target:''},
 'plan.extra':{title:'Confirmer les extensions',short:'Enregistre ton choix, au prix écrit juste au-dessus.',fix:'Une personne ou un fichier de trop ? Retire d’abord un accès ou des fichiers, puis recommence.',when:'Une fois une extension changée.',target:''},
 'plan.resume':{title:'Reprendre mon abonnement',short:'Annule l’arrêt. Le prochain paiement part à la date prévue.',when:'Quand tu as arrêté ton abonnement et que la période payée n’est pas finie.',target:''},
 'plan.retry':{title:'Relire mon abonnement',short:'Demande de nouveau les informations au serveur.',target:''}
} satisfies Record<string,Topic>;

// Les notifications, quand le serveur a sa clé.
const bells={
 'bell.open':{title:'Notifications',ask:'Comment être prévenu sur mon téléphone ?',says:['notification','alerte','sonner','prévenir mon téléphone','push','être averti'],service:'alerte',short:'Ton téléphone ou ton ordinateur sonne quand quelque chose t’attend, même si Arwetowa est fermé.',how:'Sur iPhone et iPad, installe d’abord Arwetowa sur ton écran d’accueil.',at:{page:'settings'}},
 'bell.on':{title:'Prévenir cet appareil',ask:'Pourquoi mon navigateur demande-t-il une autorisation ?',service:'alerte',short:'Inscrit cet appareil, et lui seul. Ton navigateur te demande ton accord : réponds oui.',then:'L’appareil sonne jusqu’à ce que tu te déconnectes, ou que tu l’arrêtes ici.',later:'Oui, avec « Ne plus prévenir cet appareil ».',when:'Quand cet appareil n’est pas encore inscrit.',target:''},
 'bell.test':{title:'Envoyer un essai',service:'alerte',short:'Fait sonner tes appareils inscrits, pour vérifier.',fix:'Rien n’arrive ? Regarde si le téléphone est en silencieux, puis si Arwetowa est permis dans ses réglages.',when:'Quand cet appareil est inscrit.',target:''},
 'bell.off':{title:'Ne plus prévenir cet appareil',service:'alerte',short:'Cet appareil se tait tout de suite. Les autres continuent.',then:'Les e-mails arrivent toujours.',later:'Oui, avec « Prévenir cet appareil ».',when:'Quand cet appareil est inscrit.',target:''},
 'bell.list':{title:'Ce qui te prévient',ask:'Qu’est-ce qui fait sonner mon téléphone ?',service:'alerte',short:'Ce qu’un client fait dans son espace ou sur ton site, et ce que ton équipe te demande.',how:'La phrase ne nomme jamais le client : quelqu’un d’autre peut voir ton écran.',target:''}
} satisfies Record<string,Topic>;
// Écrire à l'éditeur. Le message part de la messagerie de l'artisan.
const reach={
 'reach.open':{title:'Écrire à l’assistance',ask:'À qui poser une question sur Arwetowa ?',says:['contact','parler à quelqu’un','bug','signaler un problème','support','assistance','hotline'],short:'Prépare un message pour la personne qui fait Arwetowa. Il part de ta messagerie, et la réponse arrive dans ta boîte.',how:'Dans l’aide, touche « Je suis bloqué ou perdu » : le nom de l’écran s’ajoute alors tout seul.',at:{page:'settings'}},
 'reach.text':{title:'Ta question ou ton problème',ask:'Que faut-il écrire à l’assistance ?',short:'Ce que tu voulais faire, ce que tu as touché, et le message affiché.',example:'J’ai voulu envoyer un devis, et le PDF reste blanc.',fix:'N’écris ni le nom d’un client, ni un code, ni un mot de passe. Personne ne te les demandera.',at:{page:'settings'},trail:['reach.open']},
 'reach.facts':{title:'Ajouté à ton message',ask:'Qu’est-ce qui part avec mon message ?',short:'Le nom de ton entreprise, ta formule, l’écran où tu étais et le genre d’appareil. Aucune fiche, et aucun client.',how:'Tu peux enlever ces lignes dans ta messagerie, avant l’envoi.',at:{page:'settings'},trail:['reach.open']},
 'reach.mail':{title:'Ouvrir ma messagerie',short:'Prépare l’e-mail, avec l’adresse et l’objet déjà écrits. Tu l’envoies toi-même.',then:'La réponse arrive dans ta boîte, comme un autre e-mail.',fix:'Rien ne s’ouvre ? Touche « Copier le message », puis colle-le dans un nouvel e-mail.',when:'Quand tu as écrit quelques mots.',at:{page:'settings'},trail:['reach.open']},
 'reach.copy':{title:'Copier le message',short:'Copie l’objet et le texte, pour les coller dans une messagerie ouverte ailleurs.',when:'Quand tu as écrit quelques mots.',at:{page:'settings'},trail:['reach.open']}
} satisfies Record<string,Topic>;
export const settingsTopics={...plan,...access,...setup,...company,...copies,...security,...leaving,...contacts,...rare,...bells,...reach};
