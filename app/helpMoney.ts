import type {Topic} from './help';

// Les explications de l'argent : finances, dépenses, règlements, acomptes, journal, factures et avoirs.
const dues={at:[{page:'finance',tab:0},{page:'clients'}]} satisfies Partial<Topic>;
const inPay={...dues,trail:['pay.new','money.due','job.line','client.line']} satisfies Partial<Topic>;
const finance={module:'finance',at:{page:'finance'}} satisfies Partial<Topic>;
const inExpense={module:'finance',at:{page:'finance',tab:2},trail:['expense.line','new.expense']} satisfies Partial<Topic>;
const journal={at:{panel:'journal'}} satisfies Partial<Topic>,inEntry={...journal,trail:['entry.line']} satisfies Partial<Topic>,inCorrect={...journal,trail:['entry.correct','entry.line']} satisfies Partial<Topic>;
const inDeposit={at:{page:'estimates',tab:1},trail:['quote.collect','quote.line']} satisfies Partial<Topic>;
const billing={module:'billing',at:{page:'billing'}} satisfies Partial<Topic>,inBill={...billing,trail:['bill.line']} satisfies Partial<Topic>;
const inDraft={...billing,trail:['bill.prepare']} satisfies Partial<Topic>,inIssue={...billing,trail:['draft.save','bill.prepare']} satisfies Partial<Topic>;
const inRebate={...billing,trail:['bill.rebate','bill.line']} satisfies Partial<Topic>,inCredit={...billing,trail:['bill.credit','bill.line']} satisfies Partial<Topic>;

const income={
 'money.due':{title:'À encaisser',ask:'Qui me doit encore de l’argent ?',says:['on me doit encore de l’argent','on me doit de l’argent','le client n’a pas payé','impayés','qui n’a pas payé','somme restant à encaisser','argent en attente','solde à payer','reste à payer'],module:'finance',guide:'due',
  short:'Les {many} terminé{e}s qui ne sont pas encore payé{e}s en entier. Chaque ligne dit qui, depuis combien de jours et combien.',
  how:'Touche une ligne pour ouvrir la fiche. Tu peux alors noter un règlement ou préparer un message.',
  fix:'Il manque quelqu’un ? Son travail n’est peut-être pas encore terminé, ou il n’a pas de prix. L’acompte d’un devis se trouve dans « Devis ».',at:{page:'finance',tab:0},point:'Touche une ligne pour ouvrir la fiche.'},
 'ask.billed':{title:'Facturé ou encaissé',ask:'Facturé ou encaissé : quelle différence ?',says:['différence entre facturé et reçu','argent vraiment reçu','ma facture ne compte pas dans mes recettes','pourquoi mon total est plus petit que mes factures'],module:'finance',
  short:'« Facturé », c’est ce que tu as demandé. « Encaissé », c’est l’argent que tu as vraiment reçu. Une facture compte dans « Encaissé » seulement quand tu notes son règlement.',
  example:'Tu fais une facture de 500 € en mars, et ton client te paie en avril. Les 500 € comptent en avril.',target:'finance.totals',at:{page:'finance'},see:['money.due']},
 'finance.month':{title:'Choisir le mois',short:'Les flèches changent de mois, et les chiffres suivent. « Ce mois » te ramène au mois d’aujourd’hui.',how:'« En attente » montre toujours tout ce qu’on te doit, quel que soit le mois.',...finance},
 'finance.totals':{title:'Encaissé, Dépensé, Solde',ask:'Que veulent dire ces trois chiffres ?',says:['le solde','encaissé dépensé solde','mon bénéfice'],
  short:'« Encaissé » : l’argent que tu as reçu. « Dépensé » : ce que tu as payé pour ton travail. « Solde » : ce qui reste entre les deux.',
  how:'Ces chiffres viennent de ce que tu notes. Tes cotisations et tes impôts n’en sont pas retirés.',...finance,see:['ask.billed']},
 'finance.year':{title:'Bilan de l’année',ask:'Comment voir toute mon année ?',says:['bilan annuel','total de l’année','ma déclaration de chiffre d’affaires'],
  short:'Montre les douze mois : l’argent reçu, l’argent dépensé et ce qui reste. Tu vois aussi où partent tes dépenses.',
  later:'Arwetowa ne calcule ni tes cotisations, ni tes impôts, et ne fait aucune déclaration à ta place.',...finance,point:'Touche ici pour voir l’année.'},
 'finance.csv':{title:'Export CSV',ask:'Que donner à mon comptable ?',says:['envoyer mes comptes au comptable','exporter mes comptes','fichier excel de mes comptes'],
  short:'Crée un tableau de l’argent reçu et dépensé, sur le mois ou l’année affichée. Il s’ouvre avec Excel, Numbers ou LibreOffice.',how:'Le fichier arrive dans tes téléchargements. Tu peux l’envoyer à ton comptable.',...finance},
 'finance.tabs':{title:'En attente, Recettes, Dépenses',short:'« En attente » : ce qu’on te doit encore. « Recettes » : l’argent reçu dans le mois. « Dépenses » : ce que tu as payé dans le mois.',...finance},
 'finance.older':{title:'Depuis 30 jours ou plus',ask:'Qui dois-je relancer en premier ?',short:'Ne garde que ce qu’on te doit depuis un mois ou plus.',module:'finance',at:{page:'finance',tab:0}},
 'year.switch':{title:'Changer d’année',short:'Les flèches passent à l’année d’avant ou d’après.',fix:'Le bilan va de 2000 à 2099.',...finance,trail:['finance.year']},
 'year.month':{title:'Un mois de l’année',short:'Les barres comparent l’argent reçu et l’argent dépensé. Touche un mois pour voir chaque ligne.',...finance,trail:['finance.year']}
} satisfies Record<string,Topic>;

const spending={
 'expense.line':{title:'Une dépense',short:'Touche la ligne pour changer la dépense ou la supprimer.',module:'finance',at:{page:'finance',tab:2}},
 'expense.label':{title:'Libellé',short:'Ce que tu as payé, en quelques mots.',example:'« Joints et raccords »',lack:'Il manque le nom de la dépense.',...inExpense,point:'Écris ici ce que tu as payé.'},
 'expense.amount':{title:'Montant (€)',ask:'Ma dépense : avec ou sans la taxe ?',short:'Ce que tu as payé en tout, taxe comprise.',example:'42,90 pour 42 euros et 90 centimes.',lack:'Il manque le montant.',fix:'Écris un montant plus grand que zéro, avec deux chiffres au plus après la virgule.',...inExpense,point:'Écris ici ce que tu as payé.'},
 'expense.date':{title:'Date',ask:'Le jour de l’achat, ou le jour du paiement ?',short:'Le jour où tu as payé. La dépense compte dans ce mois-là.',lack:'Il manque le jour.',fix:'Ce jour ne peut pas être dans le futur.',...inExpense},
 'expense.category':{title:'Catégorie',ask:'Quelle catégorie choisir ?',short:'Range la dépense : matériel, déplacement, assurance… Le bilan de l’année te montre ensuite combien tu mets dans chaque catégorie.',how:'Rien ne va ? Laisse « Autre ».',...inExpense},
 'expense.tax':{title:'La TVA de cet achat',ask:'Faut-il noter la TVA de mes achats ?',short:'Le montant de TVA écrit sur la facture. Il est retiré de la TVA que tu reverses, dans l’estimation de ton salaire net.',when:'Quand tu es à la TVA et que la rentabilité est activée.',module:'profit',target:''},
 'expense.visit':{title:'Le travail concerné',ask:'Comment relier un achat à un travail ?',says:['achat pour un chantier'],short:'Choisis le travail pour lequel tu as acheté : ce qu’il laisse en tient compte.',how:'Pour un achat qui sert à tout, comme un outil ou une assurance, laisse « Aucun en particulier ».',when:'Quand la rentabilité est activée.',module:'profit',target:''},
 'expense.notes':{title:'Notes',short:'Un détail pour toi, par exemple le numéro du ticket ou le nom du magasin. Tu peux laisser la case vide.',...inExpense}
} satisfies Record<string,Topic>;

const payments={
 'pay.new':{title:'Enregistrer le règlement',ask:'Mon client m’a payé. Que faire ?',says:['il m’a payé la moitié','il m’a payé une partie','payer en partie','noter un paiement','j’ai reçu l’argent','règlement partiel','payer en plusieurs fois','paiement en espèces','chèque reçu','virement reçu','le client a payé'],guide:'pay',
  short:'Quand l’argent est vraiment arrivé, note ici le montant, le jour et le moyen de paiement.',
  how:'Il n’a payé qu’une partie ? Écris la somme reçue. Arwetowa garde le reste à payer.',example:'Il te devait 500 € et te donne 250 €. Écris 250 : il restera 250 € à payer.',
  then:'La somme s’ajoute à ton journal des règlements. Aucune carte n’est débitée, et ton client ne reçoit rien.',
  later:'Un règlement ne se modifie plus. S’il y a une erreur, ouvre sa ligne, puis touche « Corriger ».',
  when:'Le bouton apparaît quand le travail est terminé et qu’il reste quelque chose à payer. Après un remboursement, il s’appelle « Noter un nouveau règlement ».',...dues,trail:['money.due','job.line','client.line'],point:'Touche ici quand l’argent est arrivé.',see:['entry.correct']},
 'pay.amount':{title:'Montant reçu (€)',ask:'Quelle somme écrire si je n’ai pas tout reçu ?',short:'La somme que tu as vraiment reçue. La case propose tout ce qui reste à payer : change-la si ton client n’a payé qu’une partie.',
  example:'Il te devait 500 € et te donne 250 €. Écris 250 : il restera 250 € à payer.',lack:'Il manque le montant reçu.',fix:'Écris un montant plus grand que zéro, et pas plus que ce qui reste à payer.',...inPay,point:'Écris ici la somme que tu as reçue.'},
 'pay.day':{title:'Reçu le',ask:'Quelle date écrire pour un règlement ?',short:'Le jour où l’argent est arrivé. Pour un virement, c’est le jour où tu le vois sur ton compte.',lack:'Il manque le jour où l’argent est arrivé.',fix:'Ce jour ne peut pas être dans le futur.',...inPay},
 'pay.method':{title:'Mode de règlement',ask:'Quel moyen de paiement choisir ?',says:['paiement par carte','carte bancaire','moyen de paiement'],short:'Comment ton client t’a payé. C’est une note pour tes comptes : Arwetowa ne débite aucune carte.',how:'« Stripe » est un service de paiement sur internet. Ne le choisis que si tu t’en sers.',lack:'Il manque la façon dont ton client a payé.',...inPay},
 'pay.rate':{title:'TVA de ce travail',short:'La taxe comprise dans ce prix. Arwetowa la demande quand aucun devis et aucune facture ne la donne.',how:'Tu ne factures pas la TVA ? Choisis « Pas de TVA, franchise en base ». En cas de doute, demande à ton comptable.',lack:'Il manque le taux de TVA.',target:'pay.new',...inPay,see:['issuer.tax']},
 'pay.save':{title:'Enregistrer le règlement',short:'Ajoute ce règlement à ton journal. Relis d’abord le montant, le jour et le moyen de paiement.',
  then:'La somme compte dans ce que tu as encaissé. Ton client ne reçoit aucun message.',later:'Non, cette ligne ne se modifie plus. Une erreur se corrige avec une nouvelle ligne : ouvre le règlement, puis touche « Corriger ».',...inPay},
 'pay.refund':{title:'Noter l’argent rendu',ask:'Mon client a trop payé. Que faire ?',says:['rembourser un client','rendre de l’argent','trop perçu'],short:'Rends d’abord la somme à ton client. Ensuite, note-la ici.',
  then:'Une ligne de remboursement s’ajoute au journal. Arwetowa ne rembourse personne à ta place.',when:'Le bouton apparaît quand un avoir a baissé le prix d’un travail déjà payé. Dans les autres cas, ouvre la ligne du règlement, puis touche « Corriger ».',target:'entry.correct',...inEntry},
 'entry.line':{title:'Une ligne du journal',short:'Un règlement, un acompte, une annulation, un remboursement, ou la trace d’une archive. Touche la ligne pour voir le détail ou la corriger.',...journal,point:'Touche la ligne du règlement.'},
 'entry.correct':{title:'Corriger',ask:'Je me suis trompé dans un règlement',guide:'correct',says:['erreur dans un règlement','erreur de paiement','annuler un règlement','mauvais montant','chèque refusé','chèque sans provision','modifier un paiement','supprimer un règlement','paiement noté deux fois'],
  short:'Un règlement noté ne se modifie pas. « Corriger » ajoute une ligne qui l’annule, ou qui note l’argent que tu as rendu.',
  how:'Ouvre le journal, touche la ligne du règlement, puis « Corriger ». Ensuite, note le bon règlement.',then:'Les deux lignes restent dans le journal, pour que tes comptes puissent se vérifier.',
  when:'Le bouton n’est plus là quand la ligne est déjà annulée, ou quand elle est elle-même une annulation.',...inEntry,point:'Touche « Corriger ».'},
 'entry.linked':{title:'La ligne liée',short:'Deux lignes vont ensemble : la première, et celle qui l’annule ou qui la rend. Ce bouton ouvre l’autre.',target:'entry.line',...journal},
 'entry.source':{title:'Voir la fiche',short:'Ouvre le travail ou le devis pour lequel cet argent a été versé.',...inEntry},
 'correct.kind':{title:'Que s’est-il passé ?',ask:'Erreur de saisie ou argent rendu : que choisir ?',short:'« Erreur de saisie » : l’argent n’est pas arrivé, ou tu as noté un mauvais montant. « J’ai rendu de l’argent » : tu l’avais bien reçu, puis tu en as rendu.',
  example:'Un chèque refusé par la banque est une erreur de saisie : l’argent n’est pas arrivé.',...inCorrect},
 'correct.amount':{title:'Montant rendu (€)',short:'La somme que tu as vraiment rendue à ton client.',when:'Cette case apparaît quand tu choisis « J’ai rendu de l’argent ».',lack:'Il manque le montant rendu.',fix:'Écris un montant plus grand que zéro, et pas plus que ce que ton client t’a versé.',target:'correct.kind',...inCorrect},
 'correct.day':{title:'Rendu le',short:'Le jour où tu as rendu l’argent.',when:'Cette case apparaît quand tu choisis « J’ai rendu de l’argent ».',lack:'Il manque le jour où tu as rendu l’argent.',fix:'Pas dans le futur. Vérifie qu’il vient bien après le règlement.',target:'correct.kind',...inCorrect},
 'correct.reason':{title:'Motif',ask:'Qu’est-ce que j’écris comme motif ?',short:'Pourquoi tu corriges, en quelques mots. Il reste écrit dans le journal.',example:'« Mauvais montant »',lack:'Il manque le motif.',...inCorrect},
 'correct.save':{title:'Annuler la ligne, ou noter l’argent rendu',ask:'Que change la correction d’un règlement ?',short:'« Annuler » annule la ligne, pas ta correction. « Enregistrer le remboursement » note l’argent rendu. La première ligne ne s’efface pas.',
  then:'Après une erreur de saisie, le travail redevient à payer : note le bon règlement. Après un remboursement, s’il y a une facture, fais aussi l’avoir qui t’est proposé.',
  later:'Non, la ligne reste. Si tu as annulé par erreur, note de nouveau le règlement.',...inCorrect}
} satisfies Record<string,Topic>;

const deposits={
 'deposit.amount':{title:'Montant reçu (€)',ask:'Quelle somme écrire pour l’acompte ?',short:'La somme que ton client t’a vraiment versée. La case propose l’acompte demandé sur le devis.',lack:'Il manque le montant reçu.',fix:'Écris un montant plus grand que zéro, et pas plus que ce qui reste du devis.',...inDeposit},
 'deposit.day':{title:'Reçu le',ask:'Quelle date écrire pour un acompte ?',short:'Le jour où l’argent est arrivé.',lack:'Il manque le jour où l’argent est arrivé.',fix:'Ce jour ne peut être ni avant l’accord de ton client, ni dans le futur.',...inDeposit},
 'deposit.save':{title:'Enregistrer l’acompte',short:'Note que l’argent est arrivé. Il sera retiré du prix à payer à la fin.',
  then:'La somme entre dans ton journal. Avec le module Facturation, la facture d’acompte se crée aussi. Sans lui, fais-la ailleurs. Ton client ne reçoit rien.',
  later:'Ni l’acompte ni sa facture ne se modifient ensuite. Une erreur se corrige depuis la ligne de l’acompte.',...inDeposit},
 'deposit.correct':{title:'Corriger l’acompte',ask:'Je dois rendre un acompte. Que faire ?',guide:'correct',says:['rendre un acompte','annuler un acompte','me suis trompé dans l’acompte','j’ai fait une erreur dans l’acompte','rembourser l’acompte','mon client veut récupérer son acompte'],
  short:'Annule un acompte noté par erreur, ou note que tu l’as rendu en entier. S’il a une facture, un avoir l’annule en même temps.',
  fix:'La facture finale déduit déjà cet acompte ? Annule d’abord cette facture par un avoir intégral.',when:'Le lien n’est plus là quand l’acompte est déjà annulé ou rendu.',target:'entry.correct',...inEntry},
 'undo.kind':{title:'Que s’est-il passé ?',ask:'Acompte faux ou acompte rendu : que choisir ?',short:'« Erreur de saisie » : l’acompte n’est pas arrivé, ou son montant est faux. « J’ai rendu l’acompte » : tu l’avais reçu, et tu l’as rendu en entier.',
  fix:'Tu n’en as rendu qu’une partie ? Arwetowa ne sait pas le noter. Vois avec ton comptable.',target:'entry.correct',...inEntry},
 'undo.save':{title:'Annuler l’acompte, ou noter qu’il est rendu',ask:'Que change la correction d’un acompte ?',short:'« Annuler » annule l’acompte noté, pas ta correction. « Enregistrer le remboursement » note que tu l’as rendu. La première ligne ne s’efface pas.',then:'Si l’acompte avait une facture, un avoir l’annule en même temps. Arwetowa ne rembourse personne à ta place.',
  later:'Non, la ligne reste. Si tu as annulé par erreur, note de nouveau l’acompte.',target:'entry.correct',...inEntry}
} satisfies Record<string,Topic>;

const ledger={
 'journal.open':{title:'Journal des règlements',ask:'Où voir tous les paiements reçus ?',says:['tous les règlements','historique des paiements','vérifier un paiement','voir les paiements'],
  short:'La liste de l’argent reçu et rendu, dans l’ordre où tu l’as noté. Une ligne ne se modifie pas et ne s’efface pas.',how:'Il sert à vérifier un paiement, à corriger une erreur et à faire ton archive de l’année.',at:{page:'settings'},trail:['nav.more'],point:'Touche ici pour ouvrir le journal.'},
 'journal.lines':{title:'Les lignes du journal',short:'Les derniers règlements sont en haut. Chaque ligne donne le client, le numéro, le jour, le moyen de paiement et la somme.',how:'Touche une ligne pour voir le détail ou la corriger.',...journal,point:'Les derniers règlements sont en haut.'},
 'journal.tabs':{title:'Lignes, Jours, Mois, Années',short:'« Lignes » montre chaque règlement. Les autres onglets donnent le total de chaque jour, de chaque mois ou de chaque année.',...journal},
 'journal.total':{title:'Total depuis le début',short:'Tout l’argent reçu, moins l’argent rendu et les saisies annulées.',...journal},
 'archive.period':{title:'Période',short:'Ce que l’archive contiendra : une seule année, ou tout depuis le début.',...journal},
 'archive.save':{title:'Télécharger l’archive',ask:'À quoi sert l’archive des règlements ?',says:['contrôle fiscal','garder mes règlements','archive de l’année'],
  short:'Crée un fichier avec tes règlements, à garder et à montrer en cas de contrôle. Fais-en un au moins une fois par an.',how:'Range le fichier ailleurs que sur ton téléphone, et garde-le six ans.',
  then:'Le journal garde la trace de cette archive. Tes règlements ne changent pas.',...journal},
 'archive.verify':{title:'Vérifier une archive',short:'Choisis un fichier d’archive. Arwetowa te dit s’il est intact et s’il vient bien de ton journal.',then:'Rien n’est ajouté ni changé.',fix:'Il faut le fichier .csv téléchargé ici, sans l’avoir modifié.',...journal}
} satisfies Record<string,Topic>;

const invoices={
 'bill.waiting':{title:'À facturer',short:'Le travail terminé qui n’a pas encore de facture. Touche ce bloc pour aller à la liste.',...billing},
 'bill.unpaid':{title:'À encaisser',short:'Ce qu’on te doit encore sur tes factures déjà émises. Touche ce bloc pour voir lesquelles.',...billing},
 'bill.late':{title:'En retard',ask:'Quelles factures sont en retard ?',says:['factures impayées','factures non payées','facture en retard'],short:'Les factures dont la date de paiement est dépassée. Touche ce bloc pour voir lesquelles.',how:'Ouvre ensuite une facture, puis touche « Préparer une relance ».',...billing,point:'Touche ici pour voir les factures en retard.'},
 'issuer.open':{title:'Mes informations légales',ask:'Où changer mon SIREN ou ma TVA ?',says:['changer mon siren','changer ma tva','je passe à la tva','changer mon iban','changer l’adresse de mes devis','changer le téléphone de mes devis'],
  short:'Ton nom officiel, ton SIREN, ta TVA, tes coordonnées et la façon de te payer. Ils sont écrits sur tes devis et tes factures.',how:'Touche le bouton pour les remplir, les modifier ou configurer tes prochains numéros de facture.',
  later:'Oui, quand tu veux. Un devis accepté ou une facture émise garde ce qui était écrit ce jour-là.',at:[{page:'settings'},{page:'billing'}],trail:['nav.more'],point:'Touche ce bouton pour les ouvrir.'},
 'bill.prepare':{title:'Préparer la facture',ask:'Comment faire une facture ?',says:['faire une facture','créer une facture','facturer un client','facturer un travail','facturer {a}','première facture','facture sans devis'],guide:'bill',
  short:'Une facture se fait à partir d’un travail terminé. Le client, les lignes et le prix sont déjà remplis : tu relis, puis tu émets.',
  how:'Termine d’abord le travail. Il apparaît ensuite dans « À facturer ».',then:'Tu passes par un brouillon. Rien n’est définitif avant « Émettre ».',when:'Il n’est pas dans la liste ? Il n’est pas terminé, il n’a pas de prix, ou il a déjà sa facture.',...billing,point:'Touche le travail à facturer.'},
 'billing.ledger':{title:'Registre',short:'La liste de toutes tes factures et de tous tes avoirs, avec leur numéro et leur état. Un brouillon n’y est pas.',...billing},
 'bill.csv':{title:'CSV',short:'Crée un tableau des factures et des avoirs affichés. Il s’ouvre avec Excel, Numbers ou LibreOffice.',fix:'Il faut au moins un document dans la liste.',...billing},
 'bill.filter':{title:'État',ask:'Je ne trouve plus une facture',says:['ma facture a disparu','retrouver une vieille facture'],short:'Ne garde que certaines factures : réglées, en retard, annulées… « Toutes » les montre toutes.',how:'Choisis « Toutes » et « Tous les mois », puis vide la case de recherche : tout revient.',...billing,point:'Choisis « Toutes ».'},
 'bill.period':{title:'Mois',short:'Ne garde que les documents faits ce mois-là. « Tous les mois » les montre tous.',...billing},
 'bill.line':{title:'Facture ou avoir déjà émis',ask:'Comment rouvrir une facture ?',says:['ouvrir une facture','facture émise','renvoyer une facture','retrouver le pdf d’une facture'],short:'Touche ici pour ouvrir le document : une facture, une facture d’acompte ou un avoir. Tu peux ensuite le partager en PDF, noter un règlement ou le corriger.',...billing,point:'Touche la facture pour l’ouvrir.'},
 'bill.paper':{title:'Le document de ton client',short:'La facture exactement comme ton client la lira. Relis le nom, l’adresse, les lignes et le total.',...inBill},
 'bill.chase':{title:'Préparer une relance',ask:'Comment réclamer une facture impayée ?',says:['relancer une facture','le client ne paie pas sa facture','réclamer un paiement'],short:'Ouvre un e-mail déjà écrit, qui rappelle la facture et la somme qui reste à payer.',
  how:'Relis le texte, ajoute la facture en PDF, puis envoie.',then:'Rien ne part tant que tu n’as pas touché « Envoyer » dans ton e-mail.',when:'Le bouton apparaît tant qu’il reste une somme à payer.',...inBill},
 'bill.copy':{title:'Copier la relance',short:'Garde le texte en mémoire. Ouvre ensuite ton SMS ou ta messagerie, appuie longtemps dans la case, puis choisis « Coller ».',target:'bill.chase',...inBill},
 'ask.credit':{title:'Avoir',ask:'C’est quoi un avoir ?',says:['corriger une facture','note de crédit','à quoi sert un avoir','modifier une facture','ma facture est fausse','erreur sur ma facture'],module:'billing',
  short:'Ce document sert à corriger tout ou partie d’une facture déjà émise, car une facture émise ne se modifie pas.',example:'Pour une facture de 500 € réduite de 50 €, le montant corrigé est de 450 €.',
  later:'Si ton client a déjà payé, vérifie aussi la somme à lui rendre.',target:'',choices:[{label:'Baisser le montant d’une facture',topic:'bill.rebate'},{label:'Annuler une facture entière',topic:'bill.credit'}]},
 'bill.rebate':{title:'Baisser le montant par un avoir',ask:'Comment baisser une facture déjà faite ?',says:['enlever 50 euros sur une facture','remise après la facture','facture trop chère','geste commercial','me suis trompé sur la facture'],guide:'rebate',
  short:'Une facture émise ne se modifie pas. Arwetowa fait un avoir : un document qui enlève une somme de cette facture.',example:'Une facture de 500 € réduite de 50 € : ton client ne te doit plus que 450 €.',
  then:'L’avoir a son propre numéro et ne change plus. Si ton client a déjà payé, vérifie la somme à lui rendre.',when:'Le lien est en bas de la facture. Une facture annulée ou une facture d’acompte ne l’a pas.',...inBill,point:'Touche ce lien pour écrire la somme à enlever.',see:['ask.credit']},
 'bill.credit':{title:'Annuler par avoir intégral',ask:'Comment annuler une facture ?',says:['supprimer une facture','effacer une facture','facture en double','facture au mauvais client'],
  short:'Une facture ne s’efface pas. Un avoir intégral l’annule en entier. Tu peux ensuite refaire la facture.',how:'Touche ce lien, écris le motif, coche la case, puis confirme.',
  then:'L’avoir a son propre numéro. Les deux documents restent dans ton registre. Aucun argent n’est rendu tout seul.',
  fix:'Un règlement est noté ? Sur la fiche du travail, corrige-le. Tu gardes l’argent ? Choisis « Erreur de saisie », fais l’avoir, puis note-le de nouveau.',when:'Le lien est en bas de la facture. Une facture annulée ou une facture d’acompte ne l’a pas.',...inBill,point:'Touche ce lien : le motif s’écrit juste dessous.',see:['ask.credit']},
 'bill.reason':{title:'Motif de l’avoir',short:'Pourquoi tu annules cette facture. Ton client le lit sur l’avoir.',example:'« Erreur sur le nom du client »',lack:'Il manque le motif.',...inCredit},
 'bill.check':{title:'Case à cocher avant l’avoir',ask:'Pourquoi cocher avant d’annuler une facture ?',short:'Coche quand tu as relu : cet avoir ne pourra plus changer. La case allume le bouton « Confirmer l’avoir ».',target:'bill.reason',...inCredit},
 'bill.reverse':{title:'Confirmer l’avoir',short:'Crée l’avoir qui annule cette facture en entier.',then:'La facture passe en « Annulée », et le travail revient dans « À facturer ». Aucun argent n’est rendu tout seul.',
  later:'Non, un avoir ne s’efface pas. Tu peux seulement refaire une facture.',fix:'Écris le motif et coche la case.',target:'bill.reason',...inCredit},
 'bill.facturx':{title:'Télécharger au format Factur-X',ask:'Mon client veut une facture électronique. Que lui donner ?',says:['factur-x','facture électronique','facturx','xml'],short:'Le même PDF, avec les données de la facture à l’intérieur. Un logiciel les lit sans rien retaper.',fix:'Ce fichier n’est pas un envoi officiel. À partir du 1er septembre 2027, une facture entre professionnels devra passer par une plateforme agréée.',when:'Sur une facture émise pour un client professionnel.',...billing,target:''},
 'bill.linked':{title:'Le document lié',short:'Ouvre l’avoir de cette facture, ou la facture que cet avoir corrige.',when:'Le bouton apparaît quand la facture a un avoir.',target:'bill.line',...billing}
} satisfies Record<string,Topic>;

const drafts={
 'buyer.name':{title:'Client à facturer',short:'Le nom écrit sur la facture. C’est ton client, ou celui qui paie pour lui, comme sa société.',lack:'Il manque le nom à écrire sur la facture.',...inDraft},
 'buyer.address':{title:'Adresse de facturation',short:'L’adresse de celui qui paie. Elle est reprise de la fiche du client.',lack:'Il manque l’adresse à écrire sur la facture.',...inDraft},
 'buyer.pro':{title:'Client professionnel',short:'Coche si tu factures une entreprise, un commerce ou une association. Arwetowa demande alors son SIREN, et ajoute les textes prévus entre professionnels.',...inDraft},
 'buyer.siren':{title:'SIREN du client',ask:'Où trouver le SIREN de mon client ?',short:'Le numéro à 9 chiffres de l’entreprise que tu factures. Demande-le-lui, ou cherche son nom sur annuaire-entreprises.data.gouv.fr.',lack:'Il manque le SIREN de ton client.',fix:'Écris 9 chiffres. Arwetowa vérifie qu’ils vont ensemble.',when:'Cette case apparaît quand tu coches « Client professionnel ».',target:'buyer.pro',...inDraft},
 'draft.housing':{title:'Logement ancien, sur la facture',ask:'Comment facturer à 10 % sans devis signé ?',says:['attestation tva sur la facture','tva réduite sans devis'],short:'Un taux réduit demande que ton client certifie l’âge de son logement. Sans devis signé, il le fait sur la facture : la case y ajoute la phrase et la place de signer.',
  how:'Imprime la facture, fais-la signer, et garde une copie avec ta comptabilité.',later:'Laisse la case vide si le logement a moins de deux ans. Le taux réduit ne convient alors sans doute pas.',when:'Quand une ligne est à 10 % ou 5,5 %, et que le devis ne porte pas déjà l’attestation.',target:'',...billing},
 'draft.reverse':{title:'Facture de sous-traitance, sans TVA',ask:'Comment facturer un confrère qui me sous-traite des travaux ?',says:['facture autoliquidation','facture sous-traitant'],short:'Pour une entreprise du bâtiment qui te confie des travaux : ta facture est hors taxes, elle porte la mention « Autoliquidation », et ton client déclare la TVA.',
  how:'Écris aussi le numéro de TVA de ton client : il est demandé ici, même pour une petite somme.',later:'Si la case ne change pas, le devis ou l’acompte a déjà décidé.',when:'Avec un métier du bâtiment, si tu factures la TVA et si ton client est un professionnel.',see:['quote.reverse'],target:'',...billing},
 'buyer.vat':{title:'TVA du client',short:'Le numéro de TVA de ton client professionnel. Il commence par FR et finit par son SIREN.',how:'Arwetowa le demande si tu factures la TVA pour plus de 150 € hors taxe. Sinon, tu peux laisser la case vide.',when:'Cette case apparaît quand tu coches « Client professionnel ».',target:'buyer.pro',...inDraft},
 'buyer.order':{title:'Bon de commande',short:'Le numéro de commande que ton client t’a donné. Certaines entreprises en ont besoin pour te payer. Sinon, laisse vide.',...inDraft},
 'buyer.kind':{title:'Nature de l’opération',ask:'C’est quoi la nature de l’opération ?',short:'Ce que tu factures : un travail, une vente, ou les deux. Arwetowa choisit d’après ta fiche : vérifie si tu as fourni du matériel.',how:'En cas de doute, demande à ton comptable.',...inDraft},
 'draft.due':{title:'Échéance',ask:'Jusqu’à quand mon client peut-il payer ?',short:'Le dernier jour où ton client peut te payer. Arwetowa le calcule avec le délai de tes informations légales.',lack:'Il manque la date de paiement.',fix:'Choisis un jour entre aujourd’hui et dans 60 jours.',...inDraft},
 'draft.delivery':{title:'Adresse de livraison si différente',short:'À remplir seulement si le travail s’est fait ailleurs que chez celui qui paie.',...inDraft},
 'draft.note':{title:'Note visible sur la facture',short:'Un mot écrit en bas de la facture. Ton client le lit. Si le travail vient d’un devis, son numéro y est déjà.',...inDraft},
 'draft.save':{title:'Enregistrer et vérifier',short:'Garde le brouillon, puis te montre la facture telle que ton client la lira.',then:'Rien n’est définitif : aucun numéro n’est encore pris.',later:'Oui. Le brouillon se modifie tant que tu ne l’as pas émis.',...inDraft},
 'issue.check':{title:'Case à cocher avant d’émettre',ask:'Pourquoi cocher cette case ?',short:'Coche quand tu as relu le numéro, les textes et le total, et que ce travail n’a pas déjà une facture ailleurs. La case allume le bouton « Émettre ».',...inIssue},
 'issue.send':{title:'Émettre la facture',ask:'Que se passe-t-il quand j’émets ?',says:['valider une facture','émettre une facture','envoyer une facture','rendre la facture définitive'],
  short:'Rend la facture définitive et lui donne son numéro.',then:'La facture ne change plus et ne s’efface pas. Ton client ne reçoit rien : tu partages le PDF toi-même. Arwetowa ne la transmet pas à une plateforme de facturation électronique.',
  later:'Non. Une facture émise se corrige seulement avec un avoir.',fix:'Coche la case juste au-dessus. S’il y a un message à la place, touche « Modifier » et corrige ce qu’il dit.',...inIssue},
 'issue.edit':{title:'Modifier',ask:'Comment corriger avant d’émettre ?',short:'Revient au brouillon pour changer le client, les lignes ou les dates.',...inIssue},
 'issue.keep':{title:'Conserver le brouillon',short:'Ferme sans émettre. Ton brouillon t’attend dans « À facturer ».',...inIssue},
 'rebate.amount':{title:'Somme à enlever (€)',ask:'La somme à enlever, ou le nouveau prix ?',short:'Ce que tu retires de la facture, taxe comprise. Ce n’est pas le nouveau prix.',example:'Pour passer de 500 € à 450 €, écris 50.',lack:'Il manque la somme à enlever.',fix:'Écris une somme plus grande que zéro. Pour enlever toute la facture, reviens et choisis « Annuler par avoir intégral ».',...inRebate,point:'Écris ici ce que tu enlèves, pas le nouveau prix.'},
 'rebate.reason':{title:'Motif, écrit sur l’avoir',ask:'Mon client verra-t-il le motif ?',short:'Pourquoi tu baisses le prix. Ton client le lit.',example:'« Geste commercial »',lack:'Il manque le motif.',...inRebate},
 'rebate.check':{title:'Case à cocher avant l’avoir',ask:'Pourquoi cocher avant de baisser une facture ?',short:'Coche quand tu as relu la somme et le motif : cet avoir ne pourra plus changer. La case allume le bouton « Émettre l’avoir ».',...inRebate},
 'rebate.save':{title:'Émettre l’avoir',short:'Crée l’avoir. La facture baisse de cette somme.',then:'L’avoir a son numéro et ne change plus. Ton client ne reçoit rien tout seul : partage-lui le PDF. S’il a déjà payé, rends-lui la différence, puis note-la.',
  later:'Non. Si tu t’es trompé, annule la facture par un avoir intégral, puis refais-la.',fix:'Coche la case juste au-dessus.',...inRebate}
} satisfies Record<string,Topic>;

export const moneyTopics={...income,...spending,...payments,...deposits,...ledger,...invoices,...drafts};
