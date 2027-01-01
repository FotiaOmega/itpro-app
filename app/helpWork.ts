import type {Topic} from './help';

// Les explications du travail de tous les jours : pages, planning, clients, travaux, rappels, matériel et catalogue.
// Où se trouve une case : la page à ouvrir, puis les gestes qui y mènent, du plus près au plus loin.
const inMenu={at:{page:'home'},trail:['nav.more']} satisfies Partial<Topic>;
const planned={at:{page:'calendar'}} satisfies Partial<Topic>;
const inJob={at:{page:'calendar'},trail:['job.line']} satisfies Partial<Topic>;
const jobForm={at:{page:'calendar'},trail:['job.edit','job.line','new.visit']} satisfies Partial<Topic>;
const inReport={at:{page:'calendar'},trail:['job.finish','job.line']} satisfies Partial<Topic>;
const inKept={at:{page:'home'},trail:['focus.report']} satisfies Partial<Topic>;
const inClient={at:{page:'clients'},trail:['client.line']} satisfies Partial<Topic>;
const inAgenda={at:{panel:'diary'}} satisfies Partial<Topic>;
const taskList={module:'tasks',at:{page:'tasks'}} satisfies Partial<Topic>,taskForm={...taskList,trail:['task.line','new.task']} satisfies Partial<Topic>;
const deviceList={module:'devices',at:{page:'devices'}} satisfies Partial<Topic>,deviceForm={...deviceList,trail:['device.line','new.device']} satisfies Partial<Topic>;
const rateList={module:'rates',at:{page:'rates'}} satisfies Partial<Topic>,rateForm={...rateList,trail:['rate.line','rate.new']} satisfies Partial<Topic>;

const pages={
 'page.home':{title:'Accueil',short:'La première page : ton prochain travail, ce qui attend un geste, puis l’argent du mois.',...inMenu},
 'page.calendar':{title:'Planning',ask:'Où sont mes {many} ?',says:['voir mon agenda','mon emploi du temps','qu’est-ce que je fais demain','mes rendez-vous de la semaine','mon planning'],
  short:'Tes {many}, jour par jour. Tu peux voir la semaine ou le mois, trouver un créneau libre et retrouver ce qui est déjà fait.',...inMenu,point:'Touche « Planning ».'},
 'page.clients':{title:'Clients',ask:'Où sont mes clients ?',says:['mon répertoire','la liste de mes clients','mon carnet d’adresses'],
  short:'La liste de tes clients. Touche un nom pour appeler, écrire ou voir ce que tu as fait pour cette personne.',...inMenu,point:'Touche « Clients ».'},
 'page.finance':{title:'Finances',ask:'Combien j’ai gagné ?',says:['mon chiffre d’affaires','mes comptes','mes recettes','l’argent du mois','combien j’ai encaissé'],module:'finance',
  short:'L’argent reçu et l’argent dépensé, mois par mois, et ce que tes clients te doivent encore. Tes cotisations et tes impôts ne sont pas déduits.',...inMenu,point:'Touche « Finances ».',see:['ask.billed','money.due']},
 'page.billing':{title:'Facturation',ask:'Où sont mes factures ?',says:['retrouver une facture','voir mes factures','mes factures','je ne trouve plus une facture'],module:'billing',
  short:'Ce qu’il te reste à facturer, puis toutes tes factures et tes avoirs. Tu vois aussi ce qui est en retard.',...inMenu,point:'Touche « Facturation ».',see:['bill.prepare','bill.filter']},
 'page.tasks':{title:'Rappels',ask:'Où sont mes rappels ?',says:['ma liste de choses à faire','voir mes rappels'],module:'tasks',short:'Tout ce que tu ne veux pas oublier, rangé par jour. Ce qui est en retard est en haut. Sur l’accueil, « Voir le suivi » mène ici aussi.',...inMenu,point:'Touche « Rappels ».'},
 'page.devices':{title:'{Things}',module:'devices',short:'Une fiche pour chaque {thing} que tu suis chez tes clients, avec son historique et la prochaine date à retenir.',...inMenu,point:'Touche « {Things} ».'},
 'page.estimates':{title:'Devis',module:'estimates',short:'Tous tes devis, rangés selon la réponse de ton client : en attente, acceptés ou refusés.',...inMenu,point:'Touche « Devis ».',see:['quote.tabs']},
 'page.rates':{title:'Catalogue',ask:'Où sont mes prix ?',says:['mes tarifs','ma liste de prix','mes prestations'],module:'rates',guide:'prices',
  short:'Tes travaux habituels avec leur prix. Choisis-les dans un devis : tu n’as plus à les retaper.',...inMenu,point:'Touche « Catalogue ».'},
 'page.settings':{title:'Réglages',ask:'Où changer mes réglages ?',says:['les paramètres','configurer arwetowa','changer un réglage'],
  short:'Ton entreprise, ton métier, tes modules, tes sauvegardes, la déconnexion et la fermeture du compte.',...inMenu,point:'Touche « Réglages ».'}
} satisfies Record<string,Topic>;

const today={
 'home.next':{title:'Ton prochain travail',ask:'Où est-ce que je vais maintenant ?',says:['mon prochain client','adresse du prochain rendez-vous','qu’est-ce que j’ai aujourd’hui'],
  short:'Le travail en cours, sinon celui qui vient après. Tu peux appeler, lancer la route et démarrer sans ouvrir la fiche.',
  how:'Touche la ligne avec l’heure pour voir toute la fiche.',when:'Cette zone n’apparaît pas quand rien n’est prévu dans ton planning.',at:{page:'home'}},
 'home.month':{title:'Ce mois-ci',ask:'Que veut dire le solde ?',says:['solde du mois','montant du mois','total du mois','combien il me reste ce mois'],module:'finance',
  short:'Ce que tu as terminé, dépensé et gardé ce mois-ci. Le solde, c’est l’argent reçu moins l’argent dépensé. Tes cotisations et tes impôts n’en sont pas retirés.',
  how:'Touche un chiffre pour voir le détail.',at:{page:'home'}},
 'chart.value':{title:'Encaissements',ask:'Que montre la courbe de l’accueil ?',says:['le graphique','à quoi sert la courbe','comprendre le graphique'],module:'finance',
  short:'L’argent que tu as vraiment reçu, mois par mois. Une facture envoyée mais pas encore payée n’y est pas.',
  how:'Touche le montant pour voir les règlements du mois. Le pourcentage compare avec le mois d’avant.',at:{page:'home'},see:['ask.billed']},
 'chart.period':{title:'Nombre de mois',module:'finance',short:'Choisis combien de mois la courbe montre : 3, 6 ou 12.',at:{page:'home'}},
 'chart.month':{title:'Un mois de la courbe',module:'finance',short:'Touche un mois : son montant s’affiche en grand, au-dessus.',at:{page:'home'}},
 'focus.all':{title:'À traiter',ask:'Par quoi je commence ?',says:['qu’est-ce que je dois faire aujourd’hui','la liste à faire','à quoi sert à traiter'],
  short:'Ce qui attend un geste de ta part : un rappel, un devis sans réponse, un travail à clôturer, un acompte à recevoir.',
  how:'Touche une ligne pour t’en occuper. Elle s’en va quand c’est fait.',when:'Cette liste n’apparaît pas quand rien ne t’attend.',at:{page:'home'}},
 'focus.chase':{title:'Devis à relancer',ask:'Quand relancer un client ?',says:['devis sans réponse','le client ne répond pas'],module:'estimates',
  short:'Ce devis attend une réponse depuis une semaine, ou il expire bientôt. Touche la ligne : le message est déjà écrit.',
  then:'Rien ne part tout seul. Après ton message ou ton appel, touche « Relance faite » : la ligne s’en va.',at:{page:'home'},see:['message.done']},
 'focus.report':{title:'Compte rendu à envoyer ou à finir',ask:'Pourquoi un compte rendu est dans « À traiter » ?',short:'Tu l’as écrit sur cet appareil, et ton espace ne l’a pas encore. Touche la ligne pour l’ouvrir.',
  how:'« Compte rendu à envoyer » : il part tout seul avec du réseau. « Compte rendu à finir » : il attend que tu le termines.',when:'Cette ligne n’apparaît que si un compte rendu attend sur cet appareil.',at:{page:'home'},see:['pocket.kept']},
 'focus.missed':{title:'{Many} à clôturer',ask:'Pourquoi un travail passé est encore là ?',says:['rendez-vous passé','travail pas terminé','fermer une vieille fiche'],
  short:'La date est passée, mais la fiche est encore ouverte. Ouvre-la, puis termine, change la date ou annule.',
  then:'L’argent d’un travail compte dans « À encaisser » seulement quand la fiche est terminée.',at:{page:'home'},see:['job.finish','job.edit']},
 'focus.plan':{title:'Devis acceptés à planifier',module:'estimates',short:'Ton client a dit oui, mais aucune date n’est choisie. Ouvre le devis, puis fixe un jour.',at:{page:'home'},see:['quote.plan']},
 'focus.deposit':{title:'Acomptes à encaisser',module:'estimates',short:'Ces devis demandent un acompte, et l’argent n’est pas encore noté. S’il est arrivé, ouvre le devis pour le noter.',at:{page:'home'},see:['quote.collect']},
 'focus.care':{title:'{Due}',module:'devices',short:'Une date que tu as notée sur une fiche arrive ou est passée. Touche la ligne pour savoir quel client rappeler.',at:{page:'home'}},
 'focus.backup':{title:'Sauvegarde à faire',ask:'Pourquoi on me demande une sauvegarde ?',says:['à quoi sert la sauvegarde'],
  short:'Ta dernière sauvegarde a une semaine ou plus, tu n’en as pas, ou tu as supprimé un client depuis. Le fichier reste chez toi.',at:{page:'home'},see:['backup.open']},
 'focus.subscription':{title:'Ton abonnement change bientôt',ask:'Que se passe-t-il à la fin de mon essai ?',says:['fin de l’essai','paiement refusé','abonnement terminé'],short:'Ton essai finit, un paiement n’est pas passé, ou ton abonnement s’arrête.',then:'« Mon abonnement » s’ouvre. Tu y choisis une formule, ou tu reprends la tienne.',later:'Même terminé, tu lis toujours tes fiches et tu peux les emporter.',when:'Quand des abonnements se vendent, et seulement quand il y a quelque chose à faire.',at:{page:'home'}},
 'focus.archive':{title:'Archive à télécharger',short:'Une année est finie, et ses règlements ne sont pas encore archivés. La loi demande de les garder six ans.',at:{page:'home'},see:['archive.save']}
} satisfies Record<string,Topic>;

const planning={
 'calendar.move':{title:'Avant, après',short:'Les deux flèches passent à la semaine d’avant ou d’après. En vue « Mois », elles changent de mois.',...planned},
 'calendar.day':{title:'Choisir un jour',short:'Touche un jour pour voir ce qui est prévu. Un repère sous le chiffre signale un travail.',...planned,point:'Touche un jour.'},
 'calendar.today':{title:'Aujourd’hui',short:'Revient au jour d’aujourd’hui.',target:'calendar.day',...planned},
 'calendar.pick':{title:'Choisir une date',short:'Ouvre le calendrier de ton appareil, pour aller d’un coup à une date lointaine.',...planned},
 'calendar.view':{title:'Semaine ou Mois',short:'« Semaine » montre sept jours. « Mois » montre d’un coup d’œil les jours chargés.',...planned},
 'calendar.filter':{title:'À venir, terminé{e}s, annulé{e}s',ask:'Je ne retrouve plus {a}',says:['mon rendez-vous a disparu','retrouver un ancien travail','voir les travaux terminés'],
  short:'La liste montre d’abord ce qui est à venir. Choisis autre chose ici pour voir ce qui est terminé ou annulé.',how:'Choisis « {All} », puis vide la case de recherche : tout revient.',...planned,point:'Choisis ici ce que la liste montre.'},
 'slots.duration':{title:'Durée',ask:'Comment trouver un créneau libre ?',says:['trouver une place dans mon planning','quand est-ce que je suis libre','proposer un rendez-vous'],
  short:'Choisis le temps qu’il te faut. Arwetowa montre les heures libres de ce jour, entre 8 h et 18 h.',how:'Touche ensuite une heure : la fiche s’ouvre, avec le jour et l’heure déjà remplis.',...planned,point:'Choisis la durée, puis touche une heure.'},
 'slots.margin':{title:'Marge avant et après',short:'Le temps que tu gardes pour la route ou une pause, avant et après.',example:'Tu finis à 10 h. Avec 30 min de marge, le premier créneau proposé commence à 10 h 30.',...planned},
 'slots.time':{title:'Une heure libre',short:'Touche une heure : une nouvelle fiche s’ouvre, avec ce jour, cette heure et cette durée.',
  when:'Quand le jour est plein, aucune heure ne s’affiche : essaie une durée plus courte, une marge plus petite ou un autre jour.',...planned},
 'slots.conflict':{title:'Conflit d’agenda',short:'Un travail tombe en même temps qu’un horaire de l’agenda que tu as importé. Touche la ligne pour changer l’heure, ou laisse si c’est voulu.',target:'slots.time',...planned},
 'diary.open':{title:'Mes agendas Apple et Google',ask:'Comment mettre mes {many} dans mon agenda ?',says:['google agenda','agenda apple','calendrier de l’iphone','exporter mon agenda','synchroniser mon agenda'],guide:'diary',
  short:'Ouvre une fenêtre pour gérer tes agendas : elle copie tes {many} dans celui de ton téléphone, ou compare avec ce qui y est déjà.',
  later:'C’est une copie. Si tu changes une date dans Arwetowa, ton agenda ne suit pas : change-la aussi là-bas.',...planned,point:'Touche ce bouton.'},
 'diary.google':{title:'Ouvrir dans Google Agenda',short:'Ouvre Google Agenda avec le jour et l’heure déjà remplis. Le nom de ton client n’y est pas écrit.',then:'Rien n’est ajouté tant que tu n’as pas enregistré dans Google.',target:'diary.file',at:{page:'calendar'},trail:['diary.open']},
 'diary.lead':{title:'Rappel du fichier calendrier',says:['me prévenir avant un rendez-vous','sonner avant un rendez-vous'],short:'Combien de temps avant ton agenda doit te prévenir. C’est ton agenda qui sonne, pas Arwetowa.',...inAgenda,target:'diary.file'},
 'diary.details':{title:'Inclure les noms et les adresses',short:'Coche pour lire le nom du client et l’adresse dans ton agenda. Sans la coche, le titre reste général.',
  later:'Si tu partages ton agenda avec quelqu’un, cette personne les verra aussi.',...inAgenda,target:'diary.file'},
 'diary.file':{title:'Apple ou Google · fichier .ics',ask:'Comment ouvrir ce fichier dans mon agenda ?',short:'Crée un fichier à ouvrir avec ton agenda. Il contient ce qui reste à faire dans le mois affiché, ou la fiche d’où tu viens.',
  fix:'N’ouvre le fichier qu’une fois par agenda, sinon tout peut y être en double.',when:'Le bouton n’apparaît que s’il reste quelque chose à faire.',at:{page:'calendar'},trail:['diary.open']},
 'diary.import':{title:'Calendrier Apple, Google Agenda',ask:'Comment éviter deux rendez-vous à la même heure ?',says:['importer mon agenda','comparer mes agendas'],
  short:'Lit les heures occupées d’un fichier .ics de ton agenda. Arwetowa évite ces heures-là, sauf ce qui se répète chaque mois ou chaque année.',
  then:'Seuls les horaires sont lus, jamais les noms. Ils sont oubliés quand la page se recharge.',fix:'Le fichier doit finir par .ics et faire moins de 2 Mo. Exporte-le depuis ton agenda.',...inAgenda},
 'diary.forget':{title:'Retirer ces horaires',short:'Oublie les heures lues dans ce fichier. Tes {many} ne changent pas.',...inAgenda,target:'diary.import'}
} satisfies Record<string,Topic>;

const people={
 'client.full':{title:'Nom ou raison sociale',short:'Le nom de la personne, ou celui de son entreprise. C’est la seule case obligatoire.',example:'« Marie Muller », ou « Boulangerie Muller »',lack:'Il manque le nom du client.',
  at:{page:'clients'},trail:['contact.edit','client.line','new.person'],point:'Écris ici le nom.'},
 'client.line':{title:'La fiche d’un client',ask:'Comment voir ce que j’ai fait pour un client ?',says:['historique d’un client','ouvrir la fiche d’un client','ancien client'],
  short:'Touche le nom pour ouvrir sa fiche. Tu y trouves son téléphone, son adresse, tout ce que tu as fait pour lui et ce qu’il te doit.',at:{page:'clients'},point:'Touche le nom de ton client.'},
 'client.notes':{title:'Notes internes',ask:'Mon client voit-il mes notes ?',says:['notes sur un client','noter un détail sur un client','remarque sur un client','à quoi servent les notes internes'],
  short:'Tu peux noter ici un détail utile pour la prochaine visite, par exemple « Entrée par la cour ».',
  then:'Ces notes restent dans ton espace. Elles ne sont écrites ni sur tes devis, ni sur tes factures, ni sur le document de fin de travail.',
  later:'Oui, quand tu veux. N’y mets ni mot de passe, ni code d’accès, ni information de santé.',at:{page:'clients'},trail:['contact.edit','client.line']},
 'clients.filter':{title:'Tous, Particulier, Professionnel',short:'Ne garde que les particuliers, ou que les professionnels.',fix:'Un client manque ? Choisis « Tous », puis vide la case de recherche.',at:{page:'clients'}},
 'clients.import':{title:'Importer des clients',ask:'Comment reprendre mes clients d’ailleurs ?',says:['importer mes contacts','reprendre mon carnet d’adresses','fichier excel de mes clients','ne pas tout retaper','mes clients sont dans mon téléphone','aperçu avant import'],guide:'import',
  short:'Reprend tes clients depuis un tableau ou un fichier de contacts. Tu vois la liste avant, et tu choisis qui ajouter.',then:'Rien n’est ajouté tant que tu n’as pas validé la liste.',at:{page:'clients'},point:'Touche ici, puis choisis ton fichier.'},
 'contact.call':{title:'Appeler',ask:'Comment appeler un client ?',says:['téléphoner au client'],short:'Lance l’appel avec ton téléphone.',when:'Le bouton n’apparaît que si la fiche du client a un numéro.',...inClient},
 'contact.mail':{title:'E-mail',ask:'Comment écrire un e-mail à mon client ?',short:'Ouvre ton application d’e-mail, avec l’adresse de ton client. Rien ne part tant que tu n’as pas envoyé.',when:'Le bouton n’apparaît que si la fiche du client a une adresse e-mail.',...inClient},
 'contact.route':{title:'Itinéraire',ask:'Comment aller chez mon client ?',says:['gps','le chemin pour aller chez le client','ouvrir la carte'],short:'Ouvre la carte de ton appareil, avec l’adresse déjà remplie.',
  how:'Si le devis donne une autre adresse pour le travail, c’est elle qui sert.',when:'Le bouton n’apparaît que s’il y a une adresse, et que le travail se fait sur place.',...inClient},
 'contact.edit':{title:'Modifier le client',ask:'Comment corriger la fiche d’un client ?',says:['changer le numéro d’un client','changer l’adresse d’un client','le client a déménagé'],
  short:'Rouvre la fiche pour changer le nom, le téléphone, l’adresse ou tes notes.',later:'Oui, quand tu veux. Un devis déjà accepté et une facture déjà émise gardent l’adresse de leur jour.',...inClient,point:'Touche le crayon.'},
 'contact.money':{title:'Encaissé, À encaisser',ask:'Combien ce client m’a-t-il payé ?',module:'finance',short:'À gauche, ce que ce client t’a déjà payé depuis le début. À droite, ce qu’il te doit encore pour le travail terminé.',...inClient}
} satisfies Record<string,Topic>;

const jobs={
 'job.line':{title:'La fiche {of}',ask:'Comment ouvrir {a} ?',says:['voir le détail d’un travail','ouvrir une fiche'],
  short:'Touche la ligne pour ouvrir la fiche : l’heure, l’adresse, le prix et ce qu’il reste à faire.',...planned,point:'Touche la ligne pour ouvrir la fiche.'},
 // En route : l'heure d'arrivée, et la position si la personne le choisit.
 'arrival.open':{title:'En route',ask:'Comment prévenir mon client que j’arrive ?',says:['je suis en route','prévenir de mon arrivée','dire que je pars','suivre mon arrivée'],short:'Prépare un SMS avec l’heure de ton arrivée et un lien à suivre.',then:'Un retard ? Tu changes l’heure, et sa page change toute seule. Le lien s’éteint quand tu démarres {the}.',when:'Le jour même, avant de commencer, quand tu te déplaces.',target:'job.line',at:{page:'calendar'}},
 'arrival.delay':{title:'Dans combien de temps',short:'Le temps de route qu’il te reste. Ton client lit l’heure que cela donne.',fix:'Compte large : un client attend mieux une heure tenue.',target:''},
 'arrival.share':{title:'Montrer aussi ma position',ask:'Mon client peut-il voir où je suis ?',says:['gps','position en direct','géolocalisation'],short:'Seulement si tu coches cette case, pour ce trajet. Il voit l’endroit à cent mètres près, sur une carte.',how:'Arwetowa doit rester ouvert à l’écran. Si tu passes sur ton GPS, la position ne part plus, et l’heure reste affichée.',when:'Quand l’entreprise a ouvert ce partage.',target:''},
 'arrival.make':{title:'Préparer le message',short:'Fabrique le lien et écrit le texte. Rien ne part : tu envoies toi-même le SMS.',then:'Ton client voit l’heure avancer toute seule. Tu peux la changer, ou arrêter le suivi.',fix:'Pas de réseau ? Appelle ton client, le lien demande une connexion.',target:''},
 'arrival.late':{title:'Changer l’heure annoncée',ask:'Je suis en retard. Comment le dire à mon client ?',says:['bouchon','en retard'],short:'Choisis la durée qu’il te reste à partir de maintenant. La page de ton client se corrige toute seule.',when:'Quand ton arrivée est déjà annoncée.',target:''},
 'arrival.show':{title:'Montrer ma position',short:'Ajoute ta position au lien déjà envoyé, jusqu’à ton arrivée.',when:'Quand l’entreprise a ouvert ce partage, et que c’est toi qui es en route.',target:''},
 'arrival.hide':{title:'Ne plus montrer ma position',short:'Ta position disparaît tout de suite chez ton client. L’heure annoncée reste.',when:'Tant que ta position part.',target:''},
 'arrival.stop':{title:'Arrêter le suivi',short:'Le lien envoyé ne montre plus rien.',then:'Tu peux en préparer un autre.',when:'Quand ton arrivée est annoncée.',target:''},
 'sharing.bar':{title:'Ta position est visible',ask:'Qui voit ma position ?',short:'Le client chez qui tu vas, et personne d’autre : ni ton patron, ni ton équipe. Ce bandeau reste tant qu’elle part.',how:'Une position efface la précédente. Aucun trajet n’est gardé.',when:'Pendant un trajet partagé.',target:''},
 'sharing.stop':{title:'Arrêter de la montrer',short:'Coupe ta position tout de suite, sans toucher à l’heure annoncée.',when:'Pendant un trajet partagé.',target:''},
 'live.open':{title:'Arrivée en direct',ask:'Que voit mon client quand je suis en route ?',short:'Choisis entre l’heure seule, et l’heure avec la position.',when:'Pour qui peut changer l’entreprise.',at:{page:'settings'}},
 'live.on':{title:'Proposer de montrer sa position',ask:'Ai-je le droit de suivre mes salariés avec Arwetowa ?',says:['géolocaliser mes salariés','suivre mon équipe','cnil'],short:'Non, et cette case ne le permet pas : seul le client voit la position, si la personne l’accepte pour ce trajet.',how:'Préviens d’abord ton équipe par écrit. S’il y a un comité social et économique, consulte-le.',target:''},
 'job.start':{title:'Démarrer',ask:'À quoi sert « Démarrer » ?',says:['je suis arrivé chez le client','commencer le travail','début du travail'],
  short:'Note que tu as commencé. La fiche passe en « En cours » et reste en haut de l’accueil.',then:'Ton client n’est pas prévenu. Arwetowa ne compte pas tes heures.',
  later:'Oui. Touche « Modifier » et remets « Planifié{e} ».',fix:'Tu n’es pas obligé de démarrer : tu peux terminer directement.',when:'Le bouton apparaît tant que le travail n’a pas commencé. Sur l’accueil, c’est seulement le jour même, avec du réseau.',...inJob},
 'job.finish':{title:'Terminer',ask:'J’ai fini le travail. Que faire ?',says:['terminer un travail','clôturer','fin de chantier','faire signer la fin des travaux','écrire le compte rendu'],guide:'finish',
  short:'Écris ce que tu as fait, puis enregistre. Ton client peut signer sur ton écran, mais ce n’est pas obligatoire.',
  then:'La fiche passe en « Terminé{e} ». Son prix compte alors dans ce que ton client te doit. Aucun message ne part.',
  later:'Oui, si personne n’a signé. Une signature fige le compte rendu.',fix:'Pas de réseau ? Termine quand même : le compte rendu est gardé sur cet appareil, puis il part.',when:'Une fois le travail terminé, le bouton s’appelle « Compléter et faire signer ». Il n’est plus là quand la fiche est annulée, signée, payée ou facturée.',...inJob,point:'Touche ce bouton, puis écris ce que tu as fait.'},
 'job.plan':{title:'Planifier {the}',short:'Donne une date à cette ancienne estimation. Elle entre alors dans ton planning.',when:'Le bouton n’existe que sur une ancienne estimation.',target:'job.edit',...inJob},
 'job.edit':{title:'Modifier',ask:'Comment changer la date ou l’heure ?',says:['déplacer un rendez-vous','déplacer un rdv','reporter un rendez-vous','décaler','changer la durée'],guide:'move',
  short:'Rouvre la fiche pour changer la date, l’heure, la durée, le lieu ou le prix. Pour annuler, change le statut.',
  then:'Ton client n’est pas prévenu. Écris-lui avec « Confirmer le rendez-vous », sur la même fiche.',
  when:'Le bouton n’est plus là quand la fiche est signée, payée ou facturée : elle ne change plus.',...inJob,point:'Touche « Modifier ».'},
 'job.print':{title:'Le document à donner',ask:'Quel papier donner à la fin du travail ?',says:['rapport','bon d’intervention','imprimer le compte rendu','document de fin de travail'],
  short:'Le rapport montre ce que tu as fait, la signature et le prix, à imprimer ou à garder en PDF. Ce n’est pas une facture.',when:'Le bouton apparaît quand le travail est terminé. Sur une ancienne fiche sans accord, il s’appelle « Estimation ».',...inJob},
 'job.quote':{title:'Voir le devis',module:'estimates',short:'Ouvre le devis d’où vient ce travail, avec l’accord de ton client.',when:'Le bouton apparaît quand le travail vient d’un devis.',target:'job.line',...planned},
 'job.message':{title:'Préparer un message',ask:'Comment prévenir mon client ?',says:['confirmer un rendez-vous','envoyer un message au client','réclamer un paiement','relancer une facture'],
  short:'Arwetowa écrit un message adapté : confirmer le rendez-vous, prendre des nouvelles, relancer un devis ou un règlement. Relis-le, change-le, puis envoie-le toi-même.',
  then:'Le bouton ouvre le texte. Rien ne part tout seul.',...inJob},
 'job.copy':{title:'Dupliquer',ask:'Comment refaire le même travail ?',says:['même travail que la dernière fois','revenir chaque année','copier une fiche'],
  short:'Prépare une nouvelle fiche avec le même client, le même travail et le même prix. Tu choisis la date.',then:'La signature et le règlement restent sur l’ancienne fiche.',...inJob},
 'job.task':{title:'Rappel',ask:'Je veux me rappeler quelque chose pour ce client',module:'tasks',short:'Prépare un rappel pour demain, avec le nom de ce client et du travail déjà écrits.',...inJob},
 'job.service':{title:'Prestation',module:'rates',short:'Choisis un travail de ton catalogue : son nom, sa durée et son prix se remplissent tout seuls.',how:'« Prestation libre » te laisse tout écrire toi-même.',...jobForm},
 'job.label':{title:'Intitulé',short:'Le nom du travail. Tu le liras dans ton planning, et ton client sur le document de fin.',example:'« {service} »',lack:'Il manque le nom du travail.',...jobForm},
 'photo.box':{title:'Photos',ask:'Comment ajouter une photo ?',says:['mettre une photo','photo du chantier','photos avant après','prendre une photo','ajouter une image'],photos:true,
  short:'Garde ici l’état des lieux avant et après ton travail : 12 photos au plus par fiche.',how:'Touche « Photo avant » ou « Photo après ». Ton téléphone te propose l’appareil photo ou une image déjà prise.',
  then:'La photo est réduite, et le lieu caché dans le fichier est enlevé. Ton client ne reçoit rien.',later:'Touche une photo pour la voir en grand ou l’effacer.',
  fix:'Pas de réseau ? La photo est gardée sur cet appareil, chiffrée, puis elle part toute seule.',when:'Les photos se trouvent sur la fiche, une fois {the} dans ton planning.',trail:['job.line'],at:{page:'calendar'},see:['photo.join']},
 'photo.before':{title:'Photo avant',photos:true,short:'L’état des lieux avant de commencer. En cas de désaccord, elle montre ce qui était déjà abîmé.',how:'Demande son accord à ton client, et évite d’y mettre un visage ou une plaque.',target:'photo.box',trail:['job.line'],at:{page:'calendar'}},
 'photo.after':{title:'Photo après',photos:true,short:'Le travail fini, tel que tu le laisses.',how:'Prends la même vue que la photo d’avant : la différence se voit mieux.',target:'photo.box',trail:['job.line'],at:{page:'calendar'}},
 'photo.open':{title:'Voir la photo',photos:true,short:'Montre la photo en grand, avec son jour et son heure.',then:'Tu peux aussi l’effacer.',later:'« Envoi… » : elle part. « En attente » : elle partira avec du réseau. « Retenue » : ouvre-la, la raison est écrite dessous.',fix:'Sans réseau, une photo déjà envoyée ne se voit pas. Celles qui attendent encore se voient.',when:'Il faut au moins une photo sur la fiche.',target:'photo.box',trail:['job.line'],at:{page:'calendar'}},
 'photo.remove':{title:'Effacer cette photo',photos:true,ask:'Comment effacer une photo ?',says:['supprimer une photo','enlever une photo'],short:'Efface la photo de ton espace. Une question te demande d’abord de confirmer.',then:'Elle ne revient pas, même avec une sauvegarde. La copie dans ton téléphone ne bouge pas.',
  when:'Ouvre d’abord la photo.',target:'photo.box',trail:['job.line'],at:{page:'calendar'}},
 'photo.join':{title:'Ajouter les photos au rapport',photos:true,ask:'Comment montrer les photos à mon client ?',says:['envoyer les photos au client','photos dans le rapport'],short:'Coche cette case : les photos d’avant et d’après s’impriment sous le travail, l’une à côté de l’autre.',
  how:'Enregistre ensuite le rapport en PDF, puis envoie-le à ton client.',when:'La case apparaît quand le travail est terminé et que ses photos sont envoyées.',target:'job.print',trail:['job.line'],at:{page:'calendar'}},
 'job.state':{title:'Statut',ask:'Comment annuler {a} ?',says:['annuler un travail','annuler un rendez-vous','annuler un rdv','le client annule','le client ne vient pas','client absent'],short:'Où en est le travail. Pour l’annuler, choisis « Annulé{e} », puis enregistre : la fiche est gardée.',
  how:'« Planifié{e} » : c’est prévu. « En cours » : tu as commencé. « Terminé{e} » : c’est fait, et ton client te doit le prix.',...jobForm},
 'job.place':{title:'Lieu',ask:'Où se passe {the} ?',says:['où se passe le travail','lieu du travail','chez le client ou chez moi'],short:'Où se fait le travail : chez ton client, dans tes locaux ou à distance. « Sur place » ajoute ton prix de trajet et le bouton « Itinéraire ».',...jobForm},
 'job.date':{title:'Date',short:'Le jour du travail. Il apparaît à cette date dans ton planning.',lack:'Il manque la date.',...jobForm},
 'job.time':{title:'Heure',short:'L’heure à laquelle tu commences.',lack:'Il manque l’heure.',fix:'Une nuit par an, une heure n’existe pas à cause du changement d’heure. Choisis-en une autre.',...jobForm},
 'job.minutes':{title:'Durée en minutes',says:['durée du chantier','heure de fin','combien de temps ça dure'],short:'Le temps que tu prévois. Il sert à trouver tes créneaux libres.',example:'Écris 90 pour une heure et demie.',lack:'Il manque la durée.',fix:'Écris un nombre entre 5 et 1 440 minutes, soit une journée entière.',...jobForm},
 'job.price':{title:'Service (€)',ask:'Quel prix mettre sur la fiche ?',short:'Le prix du travail, taxe comprise, sans le trajet ni ce que tu fournis.',how:'Pas sûr ? Laisse 0, et change-le avant de faire signer.',
  fix:'Écris un prix positif, avec deux chiffres au plus après la virgule.',...jobForm},
 'job.travel':{title:'Trajet (€)',short:'Ce que tu fais payer pour venir. Écris 0 si tu ne le comptes pas.',fix:'Écris un prix positif, avec deux chiffres au plus après la virgule.',...jobForm},
 'job.parts':{title:'{Parts} (€)',short:'Le prix de ce que tu fournis pour ce travail. Écris 0 si tu ne fournis rien.',fix:'Écris un prix positif, avec deux chiffres au plus après la virgule.',...jobForm},
 'job.total':{title:'Total TTC',short:'La somme des prix écrits au-dessus. Ton client te la devra quand le travail sera terminé.',fix:'Tu vois un tiret à la place du total ? Un des prix est mal écrit.',...jobForm},
 'job.work':{title:'Compte rendu',short:'Ce qui est prévu, ou ce que tu as fait. Ton client peut le lire : ce texte est écrit sur le document de fin.',
  later:'Pour une note que toi seul dois voir, écris-la dans « Notes internes », sur la fiche du client.',...jobForm},
 'job.overlap':{title:'Créneau déjà occupé',short:'Autre chose est prévu à la même heure. Vérifie le jour, l’heure et la durée.',later:'Si c’est voulu, tu peux enregistrer quand même.',target:'job.time',...jobForm},
 'report.work':{title:'Travail réalisé',ask:'Qu’est-ce que j’écris dans « Travail réalisé » ?',short:'Écris ce que tu as fait, avec tes mots. Ton client le lira sur le document de fin.',example:'« Joint remplacé, essai fait, plus de fuite. »',lack:'Il manque ce que tu as fait.',...inReport,point:'Écris ici ce que tu as fait.'},
 'report.signer':{title:'Nom du signataire',ask:'Quel nom écrire pour la signature ?',short:'Le nom de la personne qui signe. Il ne sert que si quelqu’un signe.',lack:'Il manque le nom de la personne qui signe.',...inReport},
 'report.sign':{title:'Signature du client',ask:'Mon client doit-il signer à la fin ?',says:['signature de fin de travaux'],short:'Ce n’est pas obligatoire. Avec son doigt, ton client signe dans le cadre pour dire qu’il a vu le travail.',
  then:'Vérifie d’abord le prix, écrit en haut. S’il n’y est pas, faute de réseau, donne-le à ton client avant qu’il signe. Une fois signé et enregistré, le compte rendu ne se modifie plus.',fix:'Il faut un tracé, pas un simple point. « Effacer » vide le cadre.',...inReport}
} satisfies Record<string,Topic>;

// Sans réseau : ce que l'appareil garde, et ce qu'il en fait. Les quatre premiers ne se voient que hors de l'application.
const away={
 'pocket.day':{title:'Ta journée gardée',ask:'Pourquoi je ne vois que ma journée ?',says:['il manque des fiches sans réseau','où sont mes autres fiches'],
  short:'Sans réseau, ton appareil montre tes {many} en cours, d’aujourd’hui et de demain. Tes autres fiches t’attendent dans ton espace.',
  how:'Appelle, lance la route ou termine {the} du jour. L’heure écrite en haut dit quand ces fiches ont été relevées : depuis, elles ont pu changer.',
  later:'Oui, une fois le réseau revenu. Ici, seul un compte rendu s’écrit.',when:'Ta journée s’affiche si tu as ouvert Arwetowa avec du réseau aujourd’hui ou hier. Sinon, il faut attendre le réseau.'},
 'pocket.finish':{title:'Terminer sans réseau',ask:'Comment terminer {a} sans réseau ?',says:['finir un travail sans internet','faire signer sans réseau','signer sans connexion'],
  short:'Touche « Terminer », écris ce que tu as fait, puis fais signer ton client si tu veux. Ton appareil garde tout, même si tu fermes Arwetowa.',
  then:'Le compte rendu part tout seul quand Arwetowa est ouvert avec du réseau. Ton client ne reçoit aucun message.',fix:'Le prix n’est pas gardé sur cet appareil. Donne-le à ton client avant qu’il signe.',
  when:'Le bouton apparaît pour un travail en cours ou prévu aujourd’hui. Une fois le compte rendu commencé, il s’appelle « Reprendre ».'},
 'pocket.save':{title:'Terminer et garder ici',short:'Termine {the} et garde le compte rendu sur cet appareil, avec la signature si ton client a signé.',
  then:'Il part tout seul quand Arwetowa est ouvert avec du réseau, et la fiche passe en « Terminé{e} ». Si elle avait déjà un texte, il attend ton accord. Ton client ne reçoit aucun message.',
  later:'Un compte rendu signé ne se modifie plus. Sans signature, tu pourras le compléter depuis la fiche, une fois le réseau revenu.',fix:'L’écran dit qu’il n’a pas pu être gardé ? Laisse-le ouvert et réessaie : ton texte est encore là.'},
 'pocket.back':{title:'Retour à ta journée',short:'Revient à ta journée sans terminer. Ce que tu as écrit reste sur cet appareil : touche « Reprendre » pour continuer. Tes photos restent aussi.'},
 'pocket.photos':{title:'Photos sans réseau',photos:true,ask:'Comment prendre une photo sans réseau ?',says:['photo dans une cave','photo hors ligne'],short:'Ajoute des photos à ce travail. Ton appareil les garde, chiffrées, même si tu fermes Arwetowa.',then:'Elles partent toutes seules quand Arwetowa est ouvert avec du réseau. Le nombre dit combien attendent.',later:'Pour en effacer une, ouvre la fiche au retour du réseau.',when:'Le bouton est sur chaque travail de ta journée gardée.'},
 'pocket.kept':{title:'Compte rendu gardé ici',ask:'Mon compte rendu est-il parti ?',says:['compte rendu pas envoyé','où est passé mon compte rendu','compte rendu en attente','gardé sur cet appareil'],
  short:'Pas encore : il est sur cet appareil seulement. S’il est terminé, il part tout seul quand Arwetowa est ouvert avec du réseau.',
  how:'Avec du réseau, attends quelques secondes ou touche « Envoyer maintenant ». Ne te déconnecte pas avant : ce texte serait effacé.',
  fix:'La fiche a changé entre-temps, ou elle avait déjà un texte ? Arwetowa n’y remplace rien sans ton accord. Relis-la, puis décide.',when:'Cette partie n’apparaît que si un compte rendu attend sur cet appareil.',...inKept},
 'pocket.send':{title:'Envoyer maintenant',short:'Enregistre ce compte rendu dans ton espace sans attendre.',
  then:'La fiche passe en « Terminé{e} », avec son prix et sa date. Si elle avait déjà un texte, le tien le remplace. Si elle a changé depuis que ton client a signé, sa signature ne part pas : il n’a pas vu ce changement. Il ne reçoit aucun message.',when:'Le bouton apparaît quand un compte rendu terminé attend sur cet appareil.',...inKept},
 'pocket.resume':{title:'Reprendre le compte rendu',short:'Rouvre ton compte rendu avec ce que tu avais écrit. La signature revient aussi, sauf si la fiche a changé depuis.',when:'Le bouton apparaît quand un compte rendu commencé attend sur cet appareil.',...inKept},
 'pocket.drop':{title:'Effacer ce compte rendu',short:'Efface le texte et la signature gardés sur cet appareil. Arwetowa te demande de confirmer.',then:'{The} reste à terminer : rien n’est enregistré dans ton espace.',
  later:'Non. Ce texte n’est gardé nulle part ailleurs.',when:'Le bouton apparaît quand un compte rendu attend sur cet appareil.',...inKept}
} satisfies Record<string,Topic>;

const reminders={
 'task.check':{title:'Cocher un rappel',short:'Touche le rond quand c’est fait. Le rappel passe dans « Terminés ».',later:'Oui. Touche-le de nouveau dans « Terminés » pour le rouvrir.',...taskList},
 'task.line':{title:'Un rappel',short:'Touche le texte pour ouvrir le rappel, changer le jour ou lire tes notes.',...taskList},
 'task.tabs':{title:'En cours, Prioritaires, Terminés',short:'« En cours » montre tout ce qui reste à faire. « Prioritaires » ne garde que le plus important. « Terminés » montre ce que tu as coché.',...taskList},
 'task.label':{title:'À faire',short:'Ce que tu ne veux pas oublier, en quelques mots.',example:'« Rappeler Mme Muller pour son devis »',lack:'Il manque ce qu’il y a à faire.',...taskForm,point:'Écris ici ce qu’il y a à faire.'},
 'task.client':{title:'Client',ask:'Faut-il choisir un client ?',short:'Facultatif. Si tu choisis un client, le rappel apparaît aussi sur sa fiche.',...taskForm},
 'task.date':{title:'Échéance',ask:'Quand le rappel va-t-il apparaître ?',short:'Le jour où ce rappel doit apparaître sur l’accueil.',lack:'Il manque le jour.',...taskForm},
 'task.soon':{title:'Aujourd’hui, Demain, Dans 7 jours',short:'Ces boutons remplissent le jour à ta place.',...taskForm},
 'task.important':{title:'Prioritaire',ask:'À quoi sert « Prioritaire » ?',short:'Ajoute un petit drapeau. Le rappel est aussi rangé dans l’onglet « Prioritaires ».',...taskForm},
 'task.notes':{title:'Notes internes',short:'Un détail pour t’en souvenir. Ton client ne le voit pas.',...taskForm},
 'task.ring':{title:'Faire sonner mon téléphone',ask:'Comment être prévenu le jour d’un rappel ?',says:['notification','alarme','alerte','me prévenir','le téléphone doit sonner','rappel qui sonne'],
  short:'Met ce rappel dans l’agenda de ton téléphone, à 8 h le jour choisi. C’est ton agenda qui sonne, pas Arwetowa.',how:'Touche « Google Agenda », ou « Apple ou autre » pour ouvrir un fichier avec ton agenda, puis enregistre.',
  then:'Le texte du rappel est écrit dans ton agenda. Tes notes internes n’y sont pas.',later:'Oui. Un changement fait ici ne suit pas : change-le aussi dans ton agenda.',
  fix:'S’il est déjà plus de 8 h, l’alerte est à l’heure qui vient. Après 20 h, elle est pour demain matin.',when:'La zone apparaît quand le rappel a un texte et qu’il reste à faire.',...taskForm},
 'task.done':{title:'Marquer comme terminé',short:'Enregistre le rappel et le range dans « Terminés ». Le même bouton sert ensuite à le rouvrir.',target:'task.check',...taskList}
} satisfies Record<string,Topic>;

const followed={
 'device.line':{title:'La fiche d’un {thing}',short:'Touche la ligne pour voir l’historique, changer la prochaine date ou préparer {a}.',...deviceList},
 'device.filter':{title:'Trier la liste',short:'Chaque bouton ne garde qu’une partie des fiches. Le chiffre dit combien il y en a.',fix:'Une fiche manque ? Touche « Tous », puis vide la case de recherche.',...deviceList},
 'device.csv':{title:'Exporter la sélection en CSV',short:'Crée un tableau avec les fiches affichées. Il s’ouvre avec Excel, Numbers ou LibreOffice.',...deviceList},
 'device.visit':{title:'Préparer {a}',short:'Ouvre une nouvelle fiche pour ce client, à la date prévue, avec le nom de {thething} déjà écrit.',target:'device.line',...deviceList},
 'device.task':{title:'Rappel',ask:'Je veux un rappel à la prochaine date de cette fiche',short:'Prépare un rappel pour ce client, à la prochaine date de cette fiche.',target:'device.line',...deviceList},
 'device.client':{title:'Client',short:'La personne ou l’entreprise à qui est {thething}.',lack:'Il manque le client.',...deviceForm},
 'device.label':{title:'{Mark}',short:'De quoi reconnaître {thething} dans ta liste.',lack:'Il manque le nom de {thething}.',...deviceForm},
 'device.family':{title:'Type',short:'Choisis ce qui s’en rapproche le plus. « Autre » convient si rien ne va.',...deviceForm},
 'device.serial':{title:'{Serial}',ask:'À quoi sert « {Serial} » ?',short:'Facultatif. Il t’aide à être sûr de parler du bon {thing}.',how:'Recopie-le tel quel : il sert aussi à retrouver la fiche.',...deviceForm},
 'device.status':{title:'Situation',ask:'Que choisir dans « Situation » ?',short:'Où se trouve {thething} et ce qu’il attend : chez le client, chez toi, une pièce, ou prêt à rendre.',...deviceForm},
 'device.warranty':{title:'Fin de garantie',short:'Le dernier jour de la garantie. La fiche te le signale pendant les 30 jours d’avant.',...deviceForm},
 'device.care':{title:'{Follow}',ask:'Comment ne pas oublier la prochaine visite ?',says:['entretien annuel','revoir un client dans un an','prochaine visite'],
  short:'La prochaine date à ne pas manquer. La fiche la signale 30 jours avant, puis elle apparaît sur l’accueil le jour venu.',later:'Oui. Après ta visite, écris la date suivante.',...deviceForm},
 'device.notes':{title:'{History}',short:'Ce que tu as fait et ce qu’il faut savoir pour la prochaine fois. Ton client ne le voit pas.',...deviceForm}
} satisfies Record<string,Topic>;

const rates={
 'rate.new':{title:'Prestation',ask:'Comment ajouter un travail à mon catalogue ?',says:['nouvelle prestation','ajouter un prix','ajouter un tarif'],
  short:'Ajoute un travail que tu fais souvent, avec son prix et sa durée. Tu le choisiras ensuite dans tes devis.',...rateList,point:'Touche ici pour écrire la prestation.'},
 'rate.prices':{title:'Régler mes prix',ask:'Comment changer mes prix ?',says:['augmenter mes prix','mettre mes tarifs','remplir mes prix','tarif horaire'],guide:'prices',
  short:'Ouvre la liste de tes prestations, avec une case de prix pour chacune. Tu les remplis d’un seul coup.',then:'Tes devis et tes fiches déjà enregistrés gardent leur prix.',
  when:'Le bouton apparaît quand ton catalogue a au moins une prestation.',...rateList,point:'Touche ici pour voir tous tes prix.'},
 'rate.line':{title:'Une prestation',short:'Touche la ligne pour changer le nom, le prix ou la durée, ou pour en faire un devis.',...rateList},
 'rate.suggested':{title:'Ajouter les prestations proposées',ask:'Je pars de zéro. Quels travaux mettre ?',says:['prestations de mon métier','catalogue vide'],
  short:'Ajoute d’un coup les travaux courants de ton métier. Ils arrivent sans prix : c’est à toi d’écrire les tiens.',later:'Oui. Tu peux en changer le nom ou en retirer.',when:'Le lien n’est plus là quand tu les as toutes.',target:'rate.new',...rateList},
 'rate.travel':{title:'Déplacement',ask:'Comment faire payer le trajet ?',says:['frais de déplacement','prix du déplacement'],short:'Le prix que tu demandes pour venir. Il s’ajoute tout seul aux nouvelles fiches et aux devis « Sur place ».',...rateList},
 'rate.label':{title:'Nom',short:'Le nom du travail, tel que ton client le lira.',example:'« {service} »',lack:'Il manque le nom de la prestation.',...rateForm},
 'rate.price':{title:'Prix TTC (€)',ask:'Quel prix écrire, avec ou sans la taxe ?',short:'Le prix que ton client paie, taxe comprise. Laisse la case vide si tu le fixes à chaque fois.',fix:'Écris un prix avec deux chiffres au plus après la virgule, ou vide la case.',...rateForm},
 'rate.minutes':{title:'Durée en minutes',ask:'À quoi sert la durée ?',short:'Le temps habituel de ce travail. Il remplit la durée dans ton planning.',example:'Écris 60 pour une heure.',lack:'Il manque la durée.',fix:'Écris un nombre entre 5 et 1 440.',...rateForm},
 'rate.place':{title:'Lieu',ask:'Quel lieu choisir ?',short:'Où se fait ce travail d’habitude : chez ton client, dans tes locaux ou à distance.',...rateForm},
 'rate.remove':{title:'Retirer du catalogue',short:'Enlève cette prestation de ta liste. Arwetowa te demande de confirmer.',later:'Tes fiches et tes devis déjà enregistrés ne changent pas. Tu pourras la remettre à la main.',target:'rate.line',...rateList},
 'rate.save':{title:'Enregistrer',short:'Garde tes prix. Ils serviront pour tes prochains devis et tes prochaines fiches.',then:'Tes clients ne reçoivent rien. Les devis déjà faits gardent leur ancien prix.',later:'Oui, quand tu veux. Ce qui est déjà enregistré ne change pas.',target:'rate.prices',...rateList},
 'rate.quote':{title:'Préparer un devis',module:'estimates',short:'Commence un devis avec cette prestation déjà écrite. Il te restera à choisir le client.',target:'rate.line',at:{page:'rates'}},
 'prices.line':{title:'Un prix',ask:'Et si mon prix change à chaque fois ?',short:'Le prix de cette prestation, taxe comprise. Laisse la case vide si tu le fixes à chaque fois.',fix:'Écris un prix avec deux chiffres au plus après la virgule, ou vide la case.',...rateList,trail:['rate.prices']},
 'travel.price':{title:'Prix du déplacement',ask:'Comment faire payer mon déplacement ?',short:'Ce que tu fais payer pour venir, taxe comprise. Écris 0 si tu ne le comptes pas.',lack:'Il manque un prix. Écris 0 si tu ne comptes pas le trajet.',fix:'Écris un prix positif, avec deux chiffres au plus après la virgule.',...rateList,trail:['rate.travel']}
} satisfies Record<string,Topic>;

export const workTopics={...pages,...today,...planning,...people,...jobs,...away,...reminders,...followed,...rates};
