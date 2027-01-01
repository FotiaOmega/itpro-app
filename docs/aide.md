# L'aide intégrée

L'artisan touche « Aide » et trouve une réponse sur l'écran où il est. L'aide est gratuite, en français et sans service extérieur. Elle ne signe, n'envoie, n'encaisse, n'enregistre et n'efface jamais rien à sa place.

Trois questions guident chaque texte : où est-ce que j'en suis, qu'est-ce que je dois faire maintenant, que va-t-il se passer si j'appuie ici ?

## Ce que voit l'artisan

Le bouton « Aide » est en bas à droite, sur chaque page et dans chaque fenêtre. Dans une fenêtre, il a sa propre bande, à côté du bouton qui la termine. Il ouvre la tâche en cours et ses deux ou trois questions les plus utiles, puis ces gestes :

| Geste | Ce qu'il fait |
| --- | --- |
| Une question | Une réponse de quelques lignes. « En savoir plus » donne le geste, un exemple, la suite et la façon de corriger |
| « Montre-moi » | Entoure la vraie commande. Si elle est plus loin, montre chaque geste qui y mène. Avant de quitter une fiche commencée, l'aide le dit et propose « Rester ici » |
| « Lis-moi l'explication » | Lit le texte avec une voix française de l'appareil, avec pause, reprise et arrêt. Sans voix, l'aide le dit et reste écrite |
| « Fais-le avec moi » | Guide un geste à la fois. La consigne suivante n'arrive que si l'application confirme |
| « Explique-moi ce champ » | Répond sur la case où il écrit |
| « Explique-moi cet écran » | Chaque zone s'explique d'un appui, et aucune action ne part. « Voir la liste » donne la même chose au clavier et au lecteur d'écran |
| « Je suis bloqué ou perdu » | « Je suis perdu », « Pourquoi c'est bloqué ? » et « J'ai fait une erreur » regardent l'écran avant de répondre |
| « Chercher autre chose » | Accepte ses mots, sans accents et avec des fautes. Sans réponse sûre, elle le dit |

Un espace vide propose « Découvrir avec un exemple » ou « Commencer directement ». L'exemple est l'exercice « Je fais mon premier devis » : Mme Muller, 1 000 €, 30 % d'acompte. « Entraînement » et « Quitter » restent affichés, et aucune demande ne part de l'appareil.

## Où sont les choses

| Fichier | Son rôle |
| --- | --- |
| `app/help.ts` | Les règles, sans affichage : quel écran, quelle recherche, quand un guide avance |
| `app/helpTexts.ts`, `helpWork.ts`, `helpMoney.ts`, `helpSettings.ts` | Les explications, rangées par sujet. `helpTexts.ts` les réunit |
| `app/helpScreens.ts` | Ce que l'aide dit de chaque écran : sa tâche, ses questions, le prochain geste, comment corriger |
| `app/guides.ts` | Les guides « Fais-le avec moi » et l'exercice |
| `app/assist.tsx` | Le bouton « Aide », présent partout. Le reste se charge juste après l'ouverture de l'application |
| `app/HelpView.tsx` | La fenêtre de l'aide, la consigne en bas, l'exploration |
| `app/pointing.ts` | Trouve une zone à l'écran par sa marque `data-help`, jamais par son texte ou sa place |
| `app/speech.ts` | La voix de l'appareil |
| `app/training.ts`, `app/TrainingView.tsx` | L'entreprise inventée et l'entraînement |

## Ajouter l'aide d'une fonction

1. **Marque la commande.** Pose `data-help="famille.nom"` sur le bouton, la case ou la zone. Ce nom ne change plus.
2. **Écris l'explication** dans le fichier de son sujet. Une case sans objet reste absente.

   ```ts
   'quote.deposit':{title:'Acompte demandé (%)',ask:'C’est quoi un acompte ?',
     says:['demander de l’argent avant','demander une avance'],  // les mots de l'artisan
     short:'C’est la part du prix que tu demandes à l’avance.',  // la première réponse
     how:'Écris un pourcentage, sans le signe %.',               // ce qu'il fait maintenant
     example:'Quand ces 300 € auront été versés et enregistrés, il restera 700 € à payer.',
     then:'Écrire 30 ne le marque pas comme ayant payé.',        // ce qui va se passer
     later:'Tu peux changer ce chiffre tant que le devis n’est pas accepté.',
     fix:'Écris un nombre entier entre 0 et 100.',               // si ça bloque
     trail:['quote.edit','quote.new'],at:{page:'estimates'}}     // le chemin, pour « Montre-moi »
   ```

3. **Un écran de plus ?** TypeScript refuse un écran absent de `app/helpScreens.ts`.
4. **Plusieurs gestes ?** Ajoute un guide. Une étape dit sa cible (`target`), sa consigne (`say`) et sa preuve : `done` lit l'application, `saves` attend la réponse du serveur. Un appui ne prouve rien.
5. **Cherche-la avec ses mots** : une ligne dans `asked`, dans `tests/help.mjs`.
6. **Fais-la voir au navigateur** : sa scène dans `tests/support/everything.mjs`. `tour.mjs` la pose dans la vraie application, ouvre chaque explication et vérifie que « Aide » ne couvre rien. Un geste de tous les jours a aussi son chemin dans `ways`, et le guide se joue dans `guides.mjs`.
7. **Mets ce document à jour** : `npm run essai`, `npm run essai:connexion`, puis `node --import tsx tests/support/tableau.mjs`.

Un oubli se voit dans `npm test`. Voici l'exemple, tiré de `tests/coverage.mjs` : un bouton ajouté sans aide, puis une cible qui n'existe pas.

```js
const neuf='export const Autre=()=><button onClick={()=>show({type:"neuf"})}>Nouvelle commande</button>;';
assert.deepEqual(unmarked(readCode('Neuf.tsx',neuf).commands),['Neuf.tsx:1 button']);

const wrong={topics:{...topics,neuf:{title:'Neuf',short:'Neuf.',target:'nulle.part'}},guides,screens};
assert.deepEqual(brokenLinks(wrong,placed),['neuf : la cible « nulle.part » n’est sur aucun écran']);
```

Les textes ont leurs règles, vérifiées aussi : tutoyer, reprendre le nom exact des boutons, rester court, prendre les mots du métier avec `{a}`, `{the}` ou `{many}`, et ne jamais écrire « simple », « facile » ou « il suffit ».

## Avant une fonction prévue

Rien de tout cela n'existe dans l'application, et l'aide le dit dans « Qu'est-ce qu'Arwetowa ne fait pas encore ? » (`ask.absent`). Le jour où une fonction arrive, elle sort de cette réponse et vient avec sa propre aide. Cette aide répond à six questions, avec des chiffres vérifiés ou pas de chiffre du tout :

1. De quoi j'ai besoin avant de commencer ?
2. Qui est prévenu, et qui voit quoi ?
3. Combien ça coûte, quand est-ce compté, et où je vois ce qu'il me reste ?
4. Qu'est-ce qui part tout seul, et comment je l'arrête ?
5. Qu'est-ce que ça ne fait pas, et que se passe-t-il si ça échoue ?
6. Comment je corrige ou je reviens en arrière ?

| Fonction | Ce que son aide doit dire en plus |
| --- | --- |
| SMS qui part tout seul après un appel raté | Quel numéro est suivi. Si un message part à celui qui appelle, son texte exact et comment le couper |
| Portefeuille de cartes | Quelles cartes, qui peut les voir, comment en retirer une. Montrer une carte n'est pas payer |
| Crédits | Ce qui en consomme, le solde avant et après, ce qui arrive à zéro. Un exemple ne compte jamais |
| Assistant vocal | Quand le micro écoute, où va la voix, ce qui est gardé. Il propose, l'artisan confirme |
| Travail en équipe | Qui voit les clients, les prix et l'argent. Ce que voit encore quelqu'un qui part |

L'exercice et l'exploration restent sans effet : une nouvelle porte vers le réseau passe par `send()` (`app/session.ts`), que l'entraînement ferme. Un test refuse les autres.

## Ce que l'aide couvre

Ces tableaux sont écrits par un script, à partir de ce que les essais ont vu. Le navigateur est Chromium aux dimensions d'un téléphone, pas un vrai téléphone.

| État | Ce qu'il veut dire |
| --- | --- |
| Vérifié | Chaque commande de l'écran a son explication, chacune a été ouverte dans le navigateur, et un guide ou une scène est passé par là jusqu'au bout |
| Partiel | L'aide est là, mais une explication n'a jamais été ouverte sur cet écran, ou aucun parcours n'y passe |
| À tester | L'aide est là, l'écran n'a jamais été ouvert dans le navigateur |
| Manquant | Pas de bouton « Aide » |

<!-- couverture : écrit par tests/support/tableau.mjs -->

**215 écrans**, **1295 explications** (1266 attachées à une commande ou à une zone, 29 pour répondre à une question) et **23 guides**.

Écrans avec leur aide : **48 vérifiés**, **167 partiels**, **0 à tester**, **0 manquant**. S’y ajoutent 21 pages sans bouton « Aide », par choix.

- **Relié automatiquement** : sans navigateur, les tests dessinent chaque écran et y trouvent 1857 zones ou commandes, toutes avec leur explication. Ils lisent aussi le code : 1139 boutons, liens et cases dans 98 fichiers, tous reliés.
- **Vu dans le navigateur** : 1839 zones ou commandes, dont l’explication a été ouverte à sa place. Certaines n’existent que là, comme le bouton d’un PDF une fois prêt. « Montre-moi » a été essayé pour 1117 explications, et il entoure la bonne commande. Les 95 autres attendent un prestataire ou un geste : leur propre essai les a montrées.
- **Joué jusqu’au bout** : 22 guides, l’entraînement et 17 scènes.

| Écran | Reliées automatiquement | Vues dans le navigateur | Guides joués | Scènes jouées | État |
| --- | --- | --- | --- | --- | --- |
| L’accueil | 59 | 62 | `person`, `visit`, `quote`, `move`, `finish` | `exercice`, `argent`, `masque`, `voix`, et 4 autres | vérifié |
| Ton planning | 16 | 18 | `diary` |  | vérifié |
| Tes clients | 6 | 6 | `import` |  | vérifié |
| Tes finances | 16 | 16 | `due`, `pay`, `expense`, `task` | `argent` | vérifié |
| Tes factures | 12 | 12 | `bill`, `rebate`, `issuer` | `argent` | vérifié |
| Tes rappels | 8 | 8 |  | `quotidien` | vérifié |
| La page « Matériel » | 6 | 7 |  | `quotidien` | vérifié |
| Tes devis | 5 | 5 | `send`, `agree`, `collect`, `again` |  | vérifié |
| Ton catalogue | 8 | 8 | `prices` |  | vérifié |
| Tes réglages | 25 | 25 | `backup`, `install` | `masque` | vérifié |
| Ajouter une fiche | 9 | 9 | `person`, `visit`, `quote`, `task` | `exercice`, `clavier`, `petit` | vérifié |
| Chercher dans tes fiches | 9 | 10 |  | `quotidien` | vérifié |
| Ton menu | 26 | 26 |  | `quotidien` | vérifié |
| Installer Arwetowa | 3 | 4 |  | `quotidien` | vérifié |
| La fiche de ton client | 33 | 28 | `person` | `clavier` | partiel |
| Ajouter un client | 22 | 22 | `person` | `saisie`, `voix`, `clavier`, `panne` | partiel |
| Importer des clients | 3 | 12 | `import` |  | vérifié |
| Ajouter un appareil | 26 | 25 |  | `quotidien` | partiel |
| Planifier une intervention | 26 | 25 | `visit`, `move` |  | partiel |
| La fiche de l’intervention | 73 | 72 | `visit`, `move`, `finish`, `due`, et 2 autres | `saisie`, `corrections`, `double` | partiel |
| La prise en charge | 15 | 15 |  |  | partiel |
| Les relevés du jour | 4 | 4 |  |  | partiel |
| Le compte rendu | 11 | 9 | `finish` |  | partiel |
| Une photo | 6 | 6 |  |  | partiel |
| Le document à imprimer | 5 | 6 |  | `quotidien` | vérifié |
| Le message à ton client | 11 | 12 | `send` |  | vérifié |
| Ton agenda | 7 | 8 | `diary` |  | vérifié |
| Noter un rappel | 13 | 13 | `task` |  | vérifié |
| Confirmer une suppression | 3 | 3 |  | `quotidien` | vérifié |
| Faire un devis | 39 | 41 | `quote`, `again` | `exercice`, `argent`, `petit` | partiel |
| Des travaux en plus | 18 | 14 |  |  | partiel |
| Ton devis | 28 | 29 | `quote`, `send`, `agree`, `collect`, `again` | `exercice`, `petit` | partiel |
| L’accord de ton client | 12 | 13 | `agree` |  | partiel |
| Encaisser un acompte | 10 | 10 | `collect` |  | vérifié |
| Corriger un acompte | 6 | 6 | `correct` |  | vérifié |
| Tes informations légales | 16 | 19 | `bill`, `quote`, `issuer` | `corrections` | vérifié |
| Un brouillon de facture | 20 | 20 | `bill` | `argent` | vérifié |
| La facture à relire | 7 | 7 | `bill` | `argent` | vérifié |
| Une facture émise | 20 | 19 | `bill`, `rebate`, `collect`, `correct` | `argent`, `corrections` | partiel |
| Baisser une facture | 6 | 6 | `rebate` |  | vérifié |
| Noter un règlement | 7 | 7 | `pay` | `argent` | vérifié |
| Une ligne du journal | 5 | 5 | `correct` |  | vérifié |
| Corriger un règlement | 8 | 8 | `correct` |  | vérifié |
| Le journal des règlements | 8 | 8 | `correct` |  | vérifié |
| Noter une dépense | 10 | 10 | `expense` |  | vérifié |
| Ton bilan de l’année | 5 | 5 |  | `quotidien` | vérifié |
| Ajouter une prestation | 6 | 8 |  | `reglages` | vérifié |
| Tes prix | 4 | 4 | `prices` |  | vérifié |
| Le prix du déplacement | 3 | 3 |  | `reglages` | vérifié |
| Ton entreprise | 8 | 9 |  | `reglages` | vérifié |
| Ton métier et tes modules | 4 | 4 |  | `lent`, `reglages` | vérifié |
| Faire une sauvegarde | 4 | 5 | `backup` |  | vérifié |
| Retrouver des fiches | 4 | 8 |  | `reglages` | vérifié |
| Emporter tes fiches | 2 | 3 |  | `reglages` | vérifié |
| Fermer ton compte | 4 | 4 |  | `reglages` | vérifié |
| Ce qui attend le réseau | 6 | 6 |  |  | partiel |
| Nouvelle affaire | 10 | 8 |  |  | partiel |
| Affaire | 11 | 11 |  |  | partiel |
| Nouvel échange | 9 | 7 |  |  | partiel |
| Échange | 4 | 4 |  |  | partiel |
| Nouveau fournisseur | 9 | 8 |  |  | partiel |
| Fournisseur | 3 | 3 |  |  | partiel |
| Nouveau lieu | 5 | 4 |  |  | partiel |
| Lieu | 3 | 3 |  |  | partiel |
| Nouvel article | 13 | 12 |  |  | partiel |
| Article | 8 | 8 |  |  | partiel |
| Nouveau mouvement | 11 | 10 |  |  | partiel |
| Mouvement | 2 | 2 |  |  | partiel |
| Nouvelle commande | 10 | 10 |  |  | partiel |
| Commande | 7 | 7 |  |  | partiel |
| Nouvelle liste à emporter | 7 | 5 |  |  | partiel |
| Liste à emporter | 3 | 3 |  |  | partiel |
| Nouveau chargement | 4 | 3 |  |  | partiel |
| Chargement | 3 | 3 |  |  | partiel |
| Nouveau modèle | 7 | 6 |  |  | partiel |
| Modèle | 8 | 8 |  |  | partiel |
| Nouvelle vérification | 6 | 5 |  |  | partiel |
| Vérification | 4 | 3 |  |  | partiel |
| Nouvelle pièce repérée | 6 | 5 |  |  | partiel |
| Pièce repérée | 3 | 3 |  |  | partiel |
| Nouvel outil | 15 | 14 |  |  | partiel |
| Outil | 5 | 4 |  |  | partiel |
| Nouveau vol | 12 | 11 |  |  | partiel |
| Vol | 5 | 5 |  |  | partiel |
| Nouveau véhicule | 16 | 15 |  |  | partiel |
| Véhicule | 9 | 9 |  |  | partiel |
| Nouveau ticket | 12 | 11 |  |  | partiel |
| Ticket | 3 | 3 |  |  | partiel |
| Nouveau pointage | 8 | 7 |  |  | partiel |
| Pointage | 3 | 3 |  |  | partiel |
| Nouveau contrat | 16 | 14 |  |  | partiel |
| Contrat | 9 | 8 |  |  | partiel |
| Nouvelle charge fixe | 9 | 8 |  |  | partiel |
| Charge fixe | 4 | 4 |  |  | partiel |
| Nouvelle absence | 6 | 5 |  |  | partiel |
| Absence | 5 | 5 |  |  | partiel |
| Nouveau message | 4 | 3 |  |  | partiel |
| Message | 2 | 2 |  |  | partiel |
| Nouvelle demande | 11 | 9 |  |  | partiel |
| Demande | 4 | 4 |  |  | partiel |
| Nouvelle nouvelle | 6 | 5 |  |  | partiel |
| Nouvelle | 3 | 3 |  |  | partiel |
| Nouvel avis | 5 | 3 |  |  | partiel |
| Avis | 9 | 5 |  |  | partiel |
| Nouveau confrère | 9 | 8 |  |  | partiel |
| Confrère | 3 | 3 |  |  | partiel |
| Nouveau chantier transmis | 7 | 5 |  |  | partiel |
| Chantier transmis | 4 | 4 |  |  | partiel |
| Nouveau document | 11 | 11 |  |  | partiel |
| Document | 15 | 9 |  |  | partiel |
| Nouveau contact juridique | 10 | 9 |  |  | partiel |
| Contact juridique | 3 | 3 |  |  | partiel |
| Nouveau litige | 10 | 10 |  |  | partiel |
| Litige | 15 | 15 |  |  | partiel |
| Nouveau travail confié | 6 | 5 |  |  | partiel |
| Travail confié | 9 | 9 |  |  | partiel |
| Nouvelle prise en charge | 10 | 9 |  |  | partiel |
| Prise en charge | 8 | 3 |  |  | partiel |
| Nouveau ticket SAV | 14 | 14 |  |  | partiel |
| Ticket SAV | 21 | 11 |  |  | partiel |
| Nouveau paiement en ligne | 9 | 7 |  |  | partiel |
| Paiement en ligne | 7 | 7 |  |  | partiel |
| Nouveau lieu | 12 | 10 |  |  | partiel |
| Lieu | 8 | 7 |  |  | partiel |
| Nouveau dépôt | 9 | 7 |  |  | partiel |
| Dépôt | 5 | 4 |  |  | partiel |
| La page « Prospects » | 9 | 18 |  |  | partiel |
| Tes prospects oubliés | 2 | 2 |  |  | partiel |
| Tes clients à recontacter | 11 | 3 |  |  | partiel |
| Tes fiches en double | 2 | 2 |  |  | partiel |
| La page « Stock » | 12 | 21 |  |  | partiel |
| La page « Chargement » | 3 | 12 |  |  | partiel |
| La page « Modèles » | 6 | 15 |  |  | partiel |
| Retrouver une pièce | 12 | 4 |  |  | partiel |
| La page « Outillage » | 5 | 14 |  |  | partiel |
| La page « Carnet de bord » | 4 | 13 |  |  | partiel |
| La page « Rentabilité » | 9 | 18 |  |  | partiel |
| Régler l’estimation | 8 | 8 |  |  | partiel |
| La facture électronique | 17 | 16 |  |  | partiel |
| Une facture reçue | 8 | 2 |  |  | partiel |
| Le trajet de ta journée | 5 | 1 |  |  | partiel |
| Voir un problème en vidéo | 16 | 2 |  |  | partiel |
| Écrire à l’assistance | 5 | 5 |  |  | partiel |
| Les notifications | 6 | 2 |  |  | partiel |
| Lire un ticket en photo | 5 | 2 |  |  | partiel |
| Ton nom de domaine | 8 | 2 |  |  | partiel |
| Relier un autre logiciel | 14 | 2 |  |  | partiel |
| Tes prix d’achat comparés | 5 | 2 |  |  | partiel |
| Les services reliés | 4 | 5 |  |  | partiel |
| La page « Contrats » | 3 | 12 |  |  | partiel |
| La page « SAV » | 3 | 12 |  |  | partiel |
| L’espace client | 5 | 14 |  |  | partiel |
| La page « Site internet » | 13 | 22 |  |  | partiel |
| La page « Carte de visite » | 3 | 13 |  |  | partiel |
| La page « Entraide » | 4 | 12 |  |  | partiel |
| La page « Documents » | 7 | 16 |  |  | partiel |
| Ta garantie | 3 | 3 |  |  | partiel |
| La page « Syndics et mairies » | 5 | 14 |  |  | partiel |
| La page « Litiges » | 5 | 14 |  |  | partiel |
| La mise en demeure | 10 | 5 |  |  | partiel |
| Le dossier de litige | 9 | 3 |  |  | partiel |
| Le lieu des photos | 3 | 3 |  |  | partiel |
| Faire accepter des travaux en plus | 11 | 3 |  |  | partiel |
| Une étiquette à coller | 4 | 3 |  |  | partiel |
| Une partie de ton site | 23 | 23 |  |  | partiel |
| L’aperçu de ton site | 3 | 3 |  |  | partiel |
| L’aperçu de ta carte | 3 | 3 |  |  | partiel |
| Tes cartes à imprimer | 2 | 2 |  |  | partiel |
| Ton absence | 6 | 6 |  |  | partiel |
| Demander un avis | 11 | 3 |  |  | partiel |
| Répondre à un appel raté | 10 | 2 |  |  | partiel |
| Dépannage urgent | 15 | 13 |  |  | partiel |
| Tes majorations | 7 | 7 |  |  | partiel |
| Faire payer en ligne | 3 | 3 |  |  | partiel |
| Tes paiements en ligne | 2 | 2 |  |  | partiel |
| Déposer sur Chorus Pro | 7 | 7 |  |  | partiel |
| En route | 15 | 5 |  |  | partiel |
| Tes langues | 4 | 3 |  |  | partiel |
| La traduction du devis | 5 | 5 |  |  | partiel |
| Arrivée en direct | 3 | 3 |  |  | partiel |
| Confier une intervention | 12 | 9 |  |  | partiel |
| Passer un chantier | 11 | 6 |  |  | partiel |
| Le montage avant et après | 3 | 3 |  |  | partiel |
| La page « Équipe » | 5 | 15 |  |  | partiel |
| L’accès d’un client | 15 | 5 |  |  | partiel |
| Les messages d’un client | 14 | 13 |  |  | partiel |
| Ce que voit ton client | 3 | 3 |  |  | partiel |
| Donner des nouvelles du chantier | 7 | 7 |  |  | partiel |
| Ta couleur | 3 | 3 |  |  | partiel |
| Inviter une personne | 12 | 7 |  |  | partiel |
| Une personne de l’équipe | 8 | 8 |  |  | partiel |
| Tes agences | 5 | 5 |  |  | partiel |
| L’historique d’une fiche | 2 | 1 |  |  | partiel |
| Ton accueil | 3 | 3 |  |  | partiel |
| La prévision sur trois mois | 3 | 2 |  |  | partiel |
| Ta banque et tes fiches | 4 | 2 |  |  | partiel |
| Le dossier du comptable | 4 | 4 |  |  | partiel |
| Tes fiches | 5 | 4 |  |  | partiel |
| Tes commandes | 4 | 4 |  |  | partiel |
| Ton inventaire | 4 | 4 |  |  | partiel |
| Importer des articles | 9 | 2 |  |  | partiel |
| Tes étiquettes | 2 | 2 |  |  | partiel |
| Recevoir une commande | 5 | 5 |  |  | partiel |
| Les pièces posées | 5 | 5 |  |  | partiel |
| Changer un article de lieu | 6 | 6 |  |  | partiel |
| Tes étapes | 5 | 5 |  |  | partiel |
| Ton abonnement | 9 | 2 |  |  | partiel |
| La sécurité de ton compte | 13 | 15 |  | `securite` | partiel |
| La connexion | 0 | 7 |  | `masque`, `entree` | vérifié |
| Ton code de connexion | 0 | 4 |  | `connexion`, `securite` | vérifié |
| Tes premiers réglages | 0 | 15 |  | `entree` | vérifié |
| Un espace qui ne s’ouvre pas | 0 | 1 |  | `reglages` | vérifié |
| Ta journée sans réseau | 15 | 15 |  | `reglages` | vérifié |
| Ton compte fermé | 0 | 3 |  | `reglages` | vérifié |
| Deux textes à accepter | 0 | 6 |  | `reglages` | vérifié |
| Les menus, sur toutes les pages | 35 | 35 | `person`, `visit`, `quote`, `expense`, `task` |  | vérifié |
| `app/AddonDoor.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/ArrivalDoor.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/AskDoor.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/CardPage.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/ClientDoor.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/ClientSpace.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/LegalPage.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/MissionDoor.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/PayDoor.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/RelayDoor.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/ReviewDoor.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/ReviewForm.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/SessionGuard.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/ShareDoor.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/SitePage.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/Spoken.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/TagDoor.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/VisioDoor.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/error.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/global-error.tsx` | 0 | 0 |  |  | manquant, par choix |
| `app/not-found.tsx` | 0 | 0 |  |  | manquant, par choix |

<!-- fin : couverture -->

Les cinq pages sans bouton « Aide » remplacent l'application : une erreur, une page introuvable, une session en pause, un texte juridique. Chacune dit elle-même quoi faire, avec un ou deux boutons.

### Les guides joués jusqu'au bout

Un programme lit la consigne affichée et répond à la commande entourée. Il ne connaît rien d'autre de l'application. L'exercice (`training`) se joue pareil, dans la scène `exercice`.

<!-- guides : écrit par tests/support/tableau.mjs -->

| Guide | Nom | Joué avec | Consignes suivies | Écrans traversés |
| --- | --- | --- | --- | --- |
| `quote` | Faire un devis | Plombier | 22 | 5 |
| `issuer` | Remplir tes informations légales | Graphiste | 4 | 2 |
| `send` | Envoyer un devis | Plombier | 4 | 3 |
| `agree` | Faire signer un devis | Plombier | 5 | 3 |
| `again` | Refaire un devis | Plombier | 6 | 3 |
| `collect` | Encaisser un acompte | Plombier | 6 | 4 |
| `person` | Ajouter un client | Coiffeur à domicile | 8 | 4 |
| `visit` | Planifier une intervention | Coiffeur à domicile | 10 | 4 |
| `move` | Changer la date ou l’heure | Coiffeur à domicile | 5 | 3 |
| `finish` | Terminer une intervention | Coiffeur à domicile | 5 | 3 |
| `due` | Voir qui me doit de l’argent | Coiffeur à domicile | 1 | 2 |
| `pay` | Noter un règlement | Coiffeur à domicile | 7 | 3 |
| `correct` | Corriger un règlement ou un acompte | Plombier, Coiffeur à domicile | 5 | 6 |
| `bill` | Faire une facture | Graphiste | 17 | 5 |
| `rebate` | Baisser une facture | Graphiste | 6 | 3 |
| `expense` | Noter une dépense | Coiffeur à domicile | 6 | 2 |
| `task` | Noter un rappel | Coiffeur à domicile | 5 | 3 |
| `prices` | Régler tes prix | Graphiste | 3 | 2 |
| `diary` | Copier mon planning dans mon agenda | Graphiste | 5 | 2 |
| `import` | Importer mes clients | Graphiste | 5 | 2 |
| `backup` | Faire une sauvegarde | Graphiste | 5 | 2 |
| `install` | Installer Arwetowa | Graphiste | 2 | 1 |

<!-- fin : guides -->

### Les questions de chaque écran

Quand un écran change avec la fiche, le tableau en montre un exemple.

<!-- inventaire : écrit par tests/support/tableau.mjs -->

| Écran | Ce qu’on s’y demande | Le prochain geste proposé |
| --- | --- | --- |
| **L’accueil** | Comment faire un devis ?<br>Où est-ce que je vais maintenant ?<br>Par quoi je commence ? | Touche « Ajouter » pour créer une fiche, ou ouvre celle qui t’attend. |
| **Ton planning** | Comment noter une intervention ?<br>Comment trouver un créneau libre ?<br>Comment mettre mes interventions dans mon agenda ? | Touche un jour, puis la fiche à ouvrir. Pour en ajouter une, touche « Intervention ». |
| **Tes clients** | Comment ajouter un client ?<br>Comment voir ce que j’ai fait pour un client ?<br>Comment reprendre mes clients d’ailleurs ? | Touche un nom pour ouvrir sa fiche, ou « Client » pour en ajouter un. |
| **Tes finances** | Qui me doit encore de l’argent ?<br>Que veulent dire ces trois chiffres ?<br>Comment noter une dépense ? | Touche une ligne pour ouvrir la fiche. |
| **Tes factures** | Comment faire une facture ?<br>Comment rouvrir une facture ?<br>Comment baisser une facture déjà faite ? | Touche un travail à facturer, ou une facture de la liste. |
| **Tes rappels** | Comment noter une chose à ne pas oublier ?<br>Pourquoi un travail passé est encore là ?<br>Comment ne pas oublier la prochaine visite ? | Coche ce qui est fait, ou touche « Rappel » pour en ajouter un. |
| **La page « Matériel »** | Comment ajouter un appareil ?<br>Comment ne pas oublier la prochaine visite ?<br>Pourquoi ma liste est vide ? | Touche une fiche pour l’ouvrir, ou le bouton du haut pour en ajouter une. |
| **Tes devis** | Comment faire un devis ?<br>Comment refaire le même devis ?<br>Je ne trouve plus un devis | Touche « Devis » pour en faire un, ou ouvre un devis de la liste. |
| **Ton catalogue** | Comment changer mes prix ?<br>Comment ajouter un travail à mon catalogue ?<br>Comment faire payer le trajet ? | Touche « Prestation » pour ajouter un travail que tu fais souvent.<br>Touche une prestation pour l’ouvrir, ou « Régler mes prix » pour les voir tous. |
| **Tes réglages** | Comment changer mon nom ou mon logo ?<br>Comment afficher ou cacher une page ?<br>Comment sauvegarder mes fiches ? | Touche le réglage à ouvrir. |
| **Ajouter une fiche** | Comment faire un devis ?<br>Comment noter une intervention ?<br>Comment ajouter un client ? | Touche le nom de la fiche à créer. |
| **Chercher dans tes fiches** | Comment retrouver une fiche ?<br>Pourquoi ma liste est vide ? | Écris quelques lettres, puis touche une fiche. |
| **Ton menu** | Comment afficher ou cacher une page ?<br>Comment mettre Arwetowa sur mon écran d’accueil ?<br>Comment voir ce que j’ai changé ailleurs ? | Touche la page que tu cherches. |
| **Installer Arwetowa** | Comment mettre Arwetowa sur mon écran d’accueil ?<br>Quelles étapes suivre pour l’installer ?<br>J’ai changé de téléphone. Que faire ? | Choisis ton appareil, puis suis les étapes affichées. |
| **La fiche de ton client** | Comment appeler un client ?<br>Comment aller chez mon client ?<br>Comment faire un devis ? | Appelle, prépare un devis, ou ouvre un travail déjà fait. |
| **Ajouter un client** | Mon client est-il un particulier ou un professionnel ?<br>Mon client voit-il mes notes ?<br>À quoi sert l’adresse du client ? | Écris le nom, puis enregistre. |
| **Importer des clients** | Où trouver mon fichier de contacts ?<br>Pourquoi certains contacts ne sont pas cochés ?<br>Mon fichier est refusé. Que faire ? | Choisis ton fichier, coche les clients à garder, puis ajoute-les. |
| **Ajouter un appareil** | Comment ne pas oublier la prochaine visite ?<br>Comment faire revenir la même visite tous les ans ?<br>Que noter dans les caractéristiques ? | Choisis le client, écris le nom, puis enregistre. |
| **Planifier une intervention** | Quel prix mettre sur la fiche ?<br>Comment dire sur quel appareil je travaille ?<br>Comment annuler une intervention ? | Choisis le client, vérifie le jour et l’heure, puis enregistre. |
| **La fiche de l’intervention** | J’ai fini le travail. Que faire ?<br>Où noter une mesure, une pression ou un kilométrage ?<br>Mon client m’a payé. Que faire ? | Touche « Planifier l’intervention » quand ton client est d’accord.<br>Touche « Démarrer » quand tu commences, ou « Modifier » pour changer la date.<br>Quand tu as fini, touche « Terminer et faire signer ».<br>Touche « Démarrer » quand tu commences.<br>Quand ton client te paie, touche « Enregistrer le règlement ».<br>Ce travail n’a pas encore sa facture : touche « Préparer la facture ».<br>Rien ne presse ici. « Dupliquer » prépare une intervention semblable.<br>Ton compte rendu part tout seul avec du réseau. Pour ne pas attendre, touche « Envoyer maintenant ».<br>Touche « Reprendre » pour finir ton compte rendu.<br>Recopie ton texte si tu en as besoin, puis touche « Effacer ce compte rendu ». |
| **La prise en charge** | Que mettre dans « Ce qu’il demande », pour une prise en charge ?<br>Comment noter une marque qui était déjà là ?<br>Que mettre dans « Pièces d’occasion ou reconditionnées », pour une prise en charge ? | Remplis avec ton client à côté de toi, fais-le signer, puis enregistre. |
| **Les relevés du jour** | Faut-il remplir tous les relevés ?<br>Où noter une mesure, une pression ou un kilométrage ? | Remplis ce que tu as mesuré, puis enregistre. |
| **Le compte rendu** | Mon client doit-il signer à la fin ?<br>Qu’est-ce que j’écris dans « Travail réalisé » ?<br>Quel nom écrire pour la signature ? | Écris le travail fait, fais signer si tu peux, puis touche le bouton du bas. |
| **Une photo** | Comment effacer une photo ?<br>Comment montrer les photos à mon client ?<br>Comment ajouter une photo ? | Regarde la photo, puis ferme cette fenêtre. |
| **Le document à imprimer** | Quel papier donner à la fin du travail ?<br>Comment montrer les photos à mon client ?<br>Comment faire une facture ? | Relis le document, puis imprime-le ou enregistre-le en PDF. |
| **Le message à ton client** | Je peux changer le message ?<br>Comment l’envoyer par e-mail ?<br>Comment l’envoyer par SMS ? | Relis le message, puis touche « Ouvrir l’e-mail » ou « Copier ». |
| **Ton agenda** | Comment mettre mes interventions dans mon agenda ?<br>Comment éviter deux rendez-vous à la même heure ?<br>Comment ouvrir ce fichier dans mon agenda ? | Télécharge le fichier de ton planning, ou choisis l’agenda à lire. |
| **Noter un rappel** | Quand le rappel va-t-il apparaître ?<br>Comment être prévenu le jour d’un rappel ?<br>À quoi sert « Prioritaire » ? | Écris ce qu’il y a à faire, choisis le jour, puis enregistre. |
| **Confirmer une suppression** | Qu’est-ce qui sera effacé ?<br>Comment ne rien supprimer ? | Touche « Annuler » pour garder la fiche, ou « Supprimer » pour l’effacer. |
| **Faire un devis** | C’est quoi un acompte ?<br>C’est quoi le droit de rétractation ?<br>Quel prix je dois écrire ? | Choisis le client, écris le travail et son prix, puis enregistre. |
| **Des travaux en plus** | Comment faire payer un imprévu ?<br>Quel prix je dois écrire ?<br>C’est quoi le droit de rétractation ? | Écris le travail et son prix, puis enregistre. Tu le feras accepter juste après. |
| **Ton devis** | Comment envoyer un devis ?<br>Comment faire signer un devis ?<br>Comment corriger un devis ? | Relis le devis, puis envoie-le ou fais-le signer.<br>Planifie l’intervention, ou note l’acompte quand tu l’as reçu.<br>Touche « Voir l’intervention » pour ouvrir le travail.<br>Rien ne presse ici. « Rouvrir » reprend ce devis, « Dupliquer » en prépare un autre.<br>Attends le retour du réseau : ce devis recevra son numéro, puis tu pourras l’envoyer. |
| **L’accord de ton client** | Comment signer sur l’écran ?<br>Mon client a déjà signé un papier. Que faire ?<br>Puis-je commencer tout de suite ? | Fais signer ton client dans le cadre, puis enregistre l’accord. |
| **Encaisser un acompte** | Quelle somme écrire pour l’acompte ?<br>C’est quoi un acompte ?<br>Je dois rendre un acompte. Que faire ? | Vérifie la somme et le jour, choisis le moyen de paiement, puis enregistre. |
| **Corriger un acompte** | Acompte faux ou acompte rendu : que choisir ?<br>Qu’est-ce que j’écris comme motif ?<br>C’est quoi un avoir ? | Dis ce qui s’est passé, écris le motif, puis touche le bouton du bas. |
| **Tes informations légales** | C’est quoi le SIREN ? Où le trouver ?<br>Est-ce que je facture la TVA ?<br>Quel numéro donner à ma première facture ? | Remplis les cases du haut vers le bas, puis enregistre. |
| **Un brouillon de facture** | Jusqu’à quand mon client peut-il payer ?<br>Où trouver le SIREN de mon client ?<br>C’est quoi la nature de l’opération ? | Vérifie chaque case, puis touche « Enregistrer et vérifier ». |
| **La facture à relire** | Que se passe-t-il quand j’émets ?<br>Pourquoi cocher cette case ?<br>Comment corriger avant d’émettre ? | Relis tout, coche la case, puis touche « Émettre ». |
| **Une facture émise** | Comment avoir le PDF ?<br>Mon client m’a payé. Que faire ?<br>Comment réclamer une facture impayée ? | Donne le PDF à ton client.<br>Donne le PDF à ton client. Note ensuite son règlement.<br>Rien ne presse ici : cette facture est annulée. |
| **Baisser une facture** | C’est quoi un avoir ?<br>La somme à enlever, ou le nouveau prix ?<br>Mon client verra-t-il le motif ? | Écris la somme à enlever et le motif, coche la case, puis émets l’avoir. |
| **Noter un règlement** | Quelle somme écrire si je n’ai pas tout reçu ?<br>Quel moyen de paiement choisir ?<br>Facturé ou encaissé : quelle différence ? | Vérifie la somme et le jour, choisis le moyen de paiement, puis enregistre. |
| **Une ligne du journal** | Je me suis trompé dans un règlement<br>Mon client a trop payé. Que faire ?<br>À quoi sert l’archive des règlements ? | Relis la ligne, puis ferme cette fenêtre.<br>Relis la ligne. Touche « Corriger » si elle est fausse. |
| **Corriger un règlement** | Erreur de saisie ou argent rendu : que choisir ?<br>Mon client a trop payé. Que faire ?<br>Qu’est-ce que j’écris comme motif ? | Écris le motif, puis touche le bouton du bas. |
| **Le journal des règlements** | Je me suis trompé dans un règlement<br>À quoi sert l’archive des règlements ?<br>Mon client a trop payé. Que faire ? | Touche une ligne pour voir le détail. |
| **Noter une dépense** | Quelle catégorie choisir ?<br>Ma dépense : avec ou sans la taxe ?<br>Le jour de l’achat, ou le jour du paiement ? | Écris ce que tu as payé et le montant, puis enregistre. |
| **Ton bilan de l’année** | Que veulent dire ces trois chiffres ?<br>Que donner à mon comptable ?<br>Facturé ou encaissé : quelle différence ? | Regarde les totaux. « Exporter » te donne un fichier pour ton comptable. |
| **Ajouter une prestation** | Quel prix écrire, avec ou sans la taxe ?<br>À quoi sert la durée ?<br>Quel lieu choisir ? | Écris le nom et le prix, puis enregistre. |
| **Tes prix** | Et si mon prix change à chaque fois ?<br>Comment faire payer le trajet ? | Remplis les prix que tu connais, puis enregistre. |
| **Le prix du déplacement** | Comment faire payer le trajet ?<br>Comment faire payer mon déplacement ? | Écris le prix, ou 0 si tu ne le comptes pas, puis enregistre. |
| **Ton entreprise** | Comment mettre mon logo ?<br>Quel nom écrire pour mon entreprise ?<br>Quelle adresse mes clients vont-ils voir ? | Corrige ce qu’il faut, puis enregistre. |
| **Ton métier et tes modules** | C’est quoi un module ?<br>Comment changer de métier ?<br>Comment afficher ou cacher une page ? | Coche ce que tu utilises, puis enregistre. |
| **Faire une sauvegarde** | Quelle phrase secrète choisir ?<br>Comment sauvegarder mes fiches ?<br>Comment retrouver mes fiches avec une sauvegarde ? | Écris deux fois ta phrase secrète, puis touche « Chiffrer la sauvegarde ». |
| **Retrouver des fiches** | Comment retrouver mes fiches avec une sauvegarde ?<br>Quelle phrase secrète écrire ?<br>Qu’y a-t-il dans ce fichier ? | Choisis le fichier, écris sa phrase secrète, puis touche « Vérifier le fichier ». |
| **Emporter tes fiches** | Comment emporter toutes mes fiches ?<br>Que fait « Préparer le dossier » ?<br>Comment sauvegarder mes fiches ? | Touche « Préparer le dossier », puis télécharge-le. |
| **Fermer ton compte** | Comment supprimer mon compte ?<br>Comment emporter toutes mes fiches ?<br>Comment me déconnecter ? | Prépare d’abord ton dossier. Ferme ensuite ton compte, si tu le veux encore. |
| **Ce qui attend le réseau** | Mon changement est-il bien enregistré ?<br>La même fiche a changé sur deux appareils. Que faire ?<br>Pourquoi ma photo n’est pas partie ? | Lis ce qui retient la photo, puis réessaie ou abandonne-la.<br>Rien à faire : garde Arwetowa ouvert quand le réseau revient.<br>Compare les deux versions, puis choisis celle à garder. |
| **Nouvelle affaire** | Que mettre dans « Ce qu’il demande », pour une affaire ?<br>Que mettre dans « Montant espéré (€) », pour une affaire ?<br>Que mettre dans « À relancer le », pour une affaire ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Affaire** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger.<br>Ferme cette fenêtre, puis actualise tes données. |
| **Nouvel échange** | Que mettre dans « Comment », pour un échange ?<br>Que mettre dans « Date », pour un échange ?<br>Que mettre dans « Heure », pour un échange ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Échange** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouveau fournisseur** | Que mettre dans « Nom », pour un fournisseur ?<br>Que mettre dans « Ton contact », pour un fournisseur ?<br>Que mettre dans « Téléphone », pour un fournisseur ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Fournisseur** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouveau lieu** | Que mettre dans « Nom », pour un lieu ?<br>Que mettre dans « Notes », pour un lieu ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Lieu** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouvel article** | Que mettre dans « Nom », pour un article ?<br>Que mettre dans « Référence », pour un article ?<br>Que mettre dans « Code-barres », pour un article ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Article** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouveau mouvement** | Que mettre dans « Article », pour un mouvement ?<br>Que mettre dans « Motif », pour un mouvement ?<br>Que mettre dans « Quantité », pour un mouvement ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Mouvement** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, puis ferme-la. |
| **Nouvelle commande** | Que mettre dans « Fournisseur », pour une commande ?<br>Que mettre dans « Date », pour une commande ?<br>Que mettre dans « Livraison prévue le », pour une commande ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Commande** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouvelle liste à emporter** | Que mettre dans « Pour quel travail », pour une liste à emporter ?<br>Que mettre dans « Ce qu’il faut emporter », pour une liste à emporter ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Liste à emporter** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouveau chargement** | Que mettre dans « Jour », pour un chargement ?<br>Est-ce que ma fiche est enregistrée ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Chargement** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouveau modèle** | Que mettre dans « Nom du modèle », pour un modèle ?<br>Que mettre dans « Ce que tu veux noter, une ligne par case », pour un modèle ?<br>Que mettre dans « Durée prévue », pour un modèle ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Modèle** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouvelle vérification** | Que mettre dans « Consigne », pour une vérification ?<br>Que mettre dans « Mot de l’intitulé », pour une vérification ?<br>Que mettre dans « Lieu », pour une vérification ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Vérification** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouvelle pièce repérée** | Que mettre dans « Nom ou référence », pour une pièce repérée ?<br>Que mettre dans « Écart entre les fixations », pour une pièce repérée ?<br>Que mettre dans « Notes », pour une pièce repérée ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Pièce repérée** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouvel outil** | Que mettre dans « Nom », pour un outil ?<br>Que mettre dans « Marque et modèle », pour un outil ?<br>Que mettre dans « Numéro de série », pour un outil ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Outil** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouveau vol** | Que mettre dans « Jour où tu l’as découvert », pour un vol ?<br>Que mettre dans « Heure », pour un vol ?<br>Que mettre dans « Lieu », pour un vol ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Vol** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouveau véhicule** | Que mettre dans « Nom », pour un véhicule ?<br>Que mettre dans « Immatriculation », pour un véhicule ?<br>Que mettre dans « Type », pour un véhicule ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Véhicule** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouveau ticket** | Que mettre dans « Véhicule », pour un ticket ?<br>Que mettre dans « Ce que c’est », pour un ticket ?<br>Que mettre dans « Date », pour un ticket ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Ticket** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouveau pointage** | Que mettre dans « Travail », pour un pointage ?<br>Que mettre dans « Date », pour un pointage ?<br>Que mettre dans « Début », pour un pointage ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Pointage** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouveau contrat** | Que mettre dans « Objet du contrat », pour un contrat ?<br>Que mettre dans « Rythme », pour un contrat ?<br>Que mettre dans « Prochain passage », pour un contrat ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Contrat** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouvelle charge fixe** | Que mettre dans « Nom », pour une charge fixe ?<br>Que mettre dans « Montant (€) », pour une charge fixe ?<br>Que mettre dans « Rythme », pour une charge fixe ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Charge fixe** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouvelle absence** | Que mettre dans « Du », pour une absence ?<br>Que mettre dans « Au », pour une absence ?<br>Que mettre dans « Pourquoi », pour une absence ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Absence** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouveau message** | Que mettre dans « Message », pour un message ?<br>Est-ce que ma fiche est enregistrée ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Message** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, puis ferme-la. |
| **Nouvelle demande** | Que mettre dans « Message », pour une demande ?<br>Que mettre dans « Reçue le », pour une demande ?<br>Que mettre dans « Heure », pour une demande ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Demande** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, puis ferme-la. |
| **Nouvelle nouvelle** | Que mettre dans « Chantier », pour une nouvelle ?<br>Que mettre dans « Jour », pour une nouvelle ?<br>Qu’écrire à mon client pendant le chantier ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Nouvelle** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouvel avis** | Est-ce que ma fiche est enregistrée ?<br>Comment ajouter un avis ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Avis** | Puis-je enlever un avis de mon site ?<br>Comment avoir l’avis d’un client ? | Lis la fiche, puis ferme-la. |
| **Nouveau confrère** | Que mettre dans « Nom », pour un confrère ?<br>Que mettre dans « Métier », pour un confrère ?<br>Que mettre dans « Commune », pour un confrère ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Confrère** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouveau chantier transmis** | Qu’écrire à mon confrère sur le chantier ?<br>Que mettre dans « Transmis le », pour un chantier transmis ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Chantier transmis** | Comment reprendre un chantier passé à un confrère ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, puis ferme-la. |
| **Nouveau document** | Que mettre dans « Nom », pour un document ?<br>Que mettre dans « Rangement », pour un document ?<br>Que mettre dans « Numéro », pour un document ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Document** | Comment remplacer une attestation périmée ?<br>Comment corriger cette fiche ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouveau contact juridique** | Que mettre dans « Nom ou cabinet », pour un contact juridique ?<br>Que mettre dans « Métier », pour un contact juridique ?<br>Que mettre dans « Département », pour un contact juridique ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Contact juridique** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouveau litige** | Que mettre dans « Ce qui s’est passé, avec tes mots », pour un litige ?<br>Que mettre dans « Où ça en est », pour un litige ?<br>Que mettre dans « Mise en demeure envoyée le », pour un litige ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Litige** | Combien puis-je réclamer en plus de la facture ?<br>Comment écrire une mise en demeure ?<br>Quelles preuves donner à un avocat ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouveau travail confié** | Que mettre dans « Travail », pour un travail confié ?<br>Que dire à un sous-traitant avant le chantier ?<br>Que mettre dans « Confié le », pour un travail confié ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Travail confié** | Comment terminer un travail fait par un sous-traitant ?<br>Mon confrère a perdu son lien. Que faire ?<br>Comment retirer un travail à un sous-traitant ? | Lis la fiche, puis ferme-la. |
| **Nouvelle prise en charge** | Que mettre dans « Ce qu’il demande », pour une prise en charge ?<br>Que mettre dans « État à l’arrivée », pour une prise en charge ?<br>Que mettre dans « Ce qu’il laisse avec », pour une prise en charge ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Prise en charge** | Comment noter que je l’ai rendu ?<br>Que mettre dans « Ce qu’il laisse avec », pour une prise en charge ? | Lis la fiche, puis ferme-la. |
| **Nouveau ticket SAV** | Que mettre dans « Appareil », pour un ticket SAV ?<br>Que mettre dans « Ce qui ne va pas », pour un ticket SAV ?<br>Que mettre dans « Détails », pour un ticket SAV ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Ticket SAV** | Comment fermer un ticket ?<br>Comment passer d’un ticket à une intervention ?<br>Comment dire à mon client où en est sa panne ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouveau paiement en ligne** | Que mettre dans « Pour », pour un paiement en ligne ?<br>Que mettre dans « Travail », pour un paiement en ligne ?<br>Que mettre dans « Montant demandé (€) », pour un paiement en ligne ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Paiement en ligne** | Quand encaisser une somme bloquée ?<br>Le travail est annulé. Que faire de la somme bloquée ?<br>Où voir ce que mon client a payé en ligne ? | Lis la fiche, puis ferme-la. |
| **Nouveau lieu** | Que mettre dans « Résidence ou bâtiment », pour un lieu ?<br>Que mettre dans « Bâtiment, étage ou lot », pour un lieu ?<br>Que mettre dans « Adresse », pour un lieu ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Lieu** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **Nouveau dépôt** | Que mettre dans « Facture », pour un dépôt ?<br>Que mettre dans « Déposée le », pour un dépôt ?<br>Que mettre dans « Où elle en est », pour un dépôt ? | Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard. |
| **Dépôt** | Comment corriger cette fiche ?<br>Que se passe-t-il si je supprime ? | Lis la fiche, ou touche « Modifier » pour la corriger. |
| **La page « Prospects »** | Comment ajouter une affaire ?<br>Comment remplir mon planning ?<br>Combien d’affaires je gagne ? | Touche une affaire pour l’ouvrir, ou le bouton du haut pour en ajouter une. |
| **Tes prospects oubliés** | Combien de temps garder un prospect ?<br>Que se passe-t-il si je supprime ? | Touche un nom pour ouvrir sa fiche, puis efface-la. |
| **Tes clients à recontacter** | Un client ne veut plus de messages, que faire ?<br>Comment remplir mon planning ? | Choisis depuis combien de temps, puis touche un client s’il y en a. |
| **Tes fiches en double** | J’ai deux fiches pour le même client<br>Que se passe-t-il si je supprime ? | Ouvre les fiches qui se ressemblent, s’il y en a, et compare-les. |
| **La page « Stock »** | Comment ajouter un article ?<br>Comment commander tout ce qui manque ?<br>Mon stock est faux, comment le corriger ? | Touche un article pour l’ouvrir, ou le bouton du haut pour en ajouter un. |
| **La page « Chargement »** | D’où vient la liste du chargement ?<br>Comment ajouter une liste à emporter ? | Coche ce qui est chargé, ou choisis « Demain » pour préparer la suite. |
| **La page « Modèles »** | Comment ajouter un modèle ?<br>Comment ne plus oublier quelque chose avant de partir ?<br>Comment retrouver une poignée ou une charnière ? | Touche un modèle pour le remplir, ou un bouton du haut pour en ajouter un. |
| **Retrouver une pièce** | Vaut-il mieux une photo ou un mètre ?<br>Comment prendre la photo ?<br>Quelle longueur écrire ? | Choisis une photo avec une règle, ou « Au mètre » pour écrire ta mesure. |
| **La page « Outillage »** | Comment ajouter un outil ?<br>Comment ajouter un vol ?<br>Quels papiers demande l’assurance après un vol ? | Touche un outil pour l’ouvrir, ou le bouton du haut pour en ajouter un. |
| **La page « Carnet de bord »** | Comment suivre le véhicule de mon entreprise ?<br>Comment ajouter un ticket ?<br>Combien me coûte un kilomètre ? | Touche un véhicule pour voir ses échéances, ou le bouton du haut pour en ajouter un. |
| **La page « Rentabilité »** | Comment est calculé mon vrai salaire net ?<br>Comment régler mes cotisations ?<br>Quel client me rapporte le plus ? | Touche un travail, s’il y en a, pour voir le détail. |
| **Régler l’estimation** | Quel taux de cotisations dois-je mettre ?<br>Comment est calculé mon vrai salaire net ? | Choisis ton statut, vérifie le pourcentage, puis enregistre. |
| **La facture électronique** | Dois-je choisir une plateforme agréée ?<br>Quand devrai-je envoyer des factures électroniques ?<br>Que dois-je déclarer pour mes clients particuliers ? | Note ta plateforme agréée, puis complète les clients professionnels sans SIRET. |
| **Une facture reçue** | Comment ajouter la facture d’un fournisseur ?<br>Quel fichier donner pour une facture reçue ? | Choisis le fichier, compare avec la facture, puis prépare la dépense. |
| **Le trajet de ta journée** | Dans quel ordre voir mes clients ?<br>Comment garder un rendez-vous à l’heure promise ? | Coche les heures promises, puis regarde l’ordre proposé. |
| **Voir un problème en vidéo** | Comment voir le problème avant de me déplacer ?<br>Comment garder une photo de la vidéo ?<br>Où vont les photos prises en vidéo ? | Prépare le lien, envoie-le, puis attends la vidéo ici. |
| **Écrire à l’assistance** | À qui poser une question sur Arwetowa ?<br>Que faut-il écrire à l’assistance ?<br>Qu’est-ce qui part avec mon message ? | Écris ta question, puis ouvre ta messagerie. |
| **Les notifications** | Comment être prévenu sur mon téléphone ?<br>Qu’est-ce qui fait sonner mon téléphone ?<br>Pourquoi mon navigateur demande-t-il une autorisation ? | Inscris cet appareil, puis envoie-toi un essai. |
| **Lire un ticket en photo** | Arwetowa peut-il lire mes tickets ?<br>Comment bien photographier un ticket ?<br>Où ranger un ticket de carburant ? | Choisis la photo, compare, puis prépare la dépense ou le ticket. |
| **Ton nom de domaine** | Mon site peut-il avoir sa propre adresse ?<br>Où poser la ligne de mon nom de domaine ?<br>Faut-il mettre www devant mon nom de domaine ? | Écris ton nom de domaine, pose la ligne, puis vérifie. |
| **Relier un autre logiciel** | Comment voir mon planning dans Google Agenda ?<br>Un autre logiciel peut-il changer mes fiches ?<br>Comment voir mon planning dans l’agenda de mon téléphone ? | Donne un nom à l’accès, puis garde-le : il ne se montre qu’une fois. |
| **Tes prix d’achat comparés** | Est-ce que je paie mes pièces trop cher ?<br>Que deviennent mes prix si je participe ? | Accepte de participer, puis regarde les articles payés plus cher que d’habitude. |
| **Les services reliés** | Combien de SMS me reste-t-il ?<br>Où trouver mon numéro de compte ? | Regarde ce qui est branché, et recopie ton numéro de compte si une case le demande. |
| **La page « Contrats »** | Comment ajouter un contrat ?<br>Combien me rapportent mes contrats ?<br>Comment facturer un contrat tous les mois ? | Touche un contrat pour planifier son passage, ou le bouton du haut pour en ajouter un. |
| **La page « SAV »** | Comment noter une panne signalée par un client ?<br>Comment fermer un ticket ?<br>Comment passer d’un ticket à une intervention ? | Touche un ticket pour t’en occuper, ou le bouton du haut pour en noter un. |
| **L’espace client** | Comment faire signer un devis à distance ?<br>Comment donner un accès à un client ?<br>Où sont les messages de mes clients ? | Touche une demande pour y répondre, ou ouvre un accès à un client. |
| **La page « Site internet »** | Comment mettre mon site en ligne ?<br>Comment voir mon site avant de le publier ?<br>Comment avoir l’avis d’un client ? | Complète ce qui manque, regarde l’aperçu, puis publie. |
| **La page « Carte de visite »** | Comment créer ma carte de visite ?<br>Comment un client scanne-t-il ma carte ?<br>Comment imprimer mes cartes de visite ? | Mets ta carte en ligne, puis scanne-la avec ton propre téléphone. |
| **La page « Entraide »** | Mon confrère voit-il mes prix ?<br>Comment recommander un confrère ?<br>Que vérifier avant de faire appel à un sous-traitant ? | Ajoute un confrère, ou passe-lui un chantier. |
| **La page « Documents »** | Comment noter l’échéance d’une attestation ?<br>Quels papiers un client peut me demander ?<br>Comment remplacer une attestation périmée ? | Ajoute tes attestations avec leur date de fin, ou touche un document pour l’ouvrir. |
| **Ta garantie** | Quand commence ma garantie ?<br>Comment savoir si un client est encore sous garantie ? | Choisis la durée écrite sur tes devis, puis enregistre. |
| **La page « Syndics et mairies »** | Comment ajouter une résidence ?<br>Comment envoyer ma facture à la mairie ?<br>Mon client refuse ma facture sans bon de commande. Que faire ? | Ajoute un lieu, ou touche une facture à déposer. |
| **La page « Litiges »** | Comment ouvrir un dossier de litige ?<br>Comment écrire une mise en demeure ?<br>Comment trouver un avocat près de chez moi ? | Touche une facture en retard pour ouvrir un dossier, ou un litige pour le reprendre. |
| **La mise en demeure** | Puis-je changer la lettre ?<br>Où noter le numéro du recommandé ?<br>Combien puis-je réclamer en plus de la facture ? | Relis le texte, prépare la lettre, puis envoie-la en recommandé. |
| **Le dossier de litige** | Que contient le dossier de litige ?<br>Quelles preuves donner à un avocat ?<br>D’où vient la suite des faits ? | Prépare le dossier, vérifie-le, puis télécharge-le ou transmets-le. |
| **Le lieu des photos** | Mon équipe est-elle suivie ?<br>Comment noter où une photo a été ajoutée ?<br>Une photo peut-elle servir de preuve ? | Coche ou décoche la case, puis enregistre. |
| **Faire accepter des travaux en plus** | Que garde-t-on comme preuve de l’accord ?<br>Comment faire accepter un supplément à distance ? | Prépare le lien, relis le message, puis envoie-le. |
| **Une étiquette à coller** | Que voit celui qui scanne l’étiquette ?<br>Comment coller un QR code sur un matériel ? | Prépare l’étiquette, puis imprime-la tout de suite. |
| **Une partie de ton site** | Comment mettre mon site en ligne ?<br>Comment voir mon site avant de le publier ? | Remplis ce que tu veux montrer, puis enregistre. |
| **L’aperçu de ton site** | Comment mettre mon site en ligne ?<br>Comment changer le texte de mon site ? | Lis tout jusqu’en bas, mentions légales comprises, puis reviens. |
| **L’aperçu de ta carte** | Comment créer ma carte de visite ?<br>Comment un client scanne-t-il ma carte ? | Vérifie ton nom et ton numéro, puis reviens. |
| **Tes cartes à imprimer** | Comment imprimer mes cartes de visite ?<br>Comment un client scanne-t-il ma carte ? | Imprime d’abord une feuille ordinaire, et scanne-la avant d’acheter du beau papier. |
| **Ton absence** | Que faire de mes demandes pendant mes congés ?<br>Comment mes clients choisissent-ils un créneau ? | Choisis le dernier jour, puis annonce ton absence. |
| **Demander un avis** | Comment avoir l’avis d’un client ?<br>Puis-je offrir quelque chose contre un avis ?<br>Puis-je enlever un avis de mon site ? | Choisis le travail dont tu veux l’avis.<br>Prépare le lien, relis le message, puis envoie-le. |
| **Répondre à un appel raté** | J’ai raté un appel. Que faire ?<br>Où trouver le numéro qui m’a appelé ?<br>Je peux changer le message ? | Copie le numéro depuis tes appels récents, puis ouvre le SMS. |
| **Dépannage urgent** | Comment faire accepter un prix avant de partir ?<br>Comment est calculée la majoration ?<br>Mon client peut-il changer d’avis après une urgence ? | Choisis le client, écris la panne et le prix, puis prépare le SMS. |
| **Tes majorations** | Comment majorer mes prix le soir et le week-end ?<br>Les jours fériés d’Alsace comptent-ils ?<br>Comment est calculée la majoration ? | Écris tes pourcentages, puis enregistre. |
| **Faire payer en ligne** | Comment faire payer mon client par carte ?<br>Comment envoyer un lien de paiement ? | Prépare le lien, relis le message, puis envoie-le. |
| **Tes paiements en ligne** | Où voir ce que mon client a payé en ligne ?<br>Quand encaisser une somme bloquée ?<br>Le travail est annulé. Que faire de la somme bloquée ? | Touche une ligne pour voir ce qu’il reste à faire. |
| **Déposer sur Chorus Pro** | C’est quoi Chorus Pro ?<br>Quels numéros demande Chorus Pro ?<br>C’est quoi le code service de Chorus Pro ? | Recopie les numéros, dépose le fichier sur le site, puis note ici que c’est fait. |
| **En route** | Comment prévenir mon client que j’arrive ?<br>Mon client peut-il voir où je suis ?<br>Je suis en retard. Comment le dire à mon client ? | Choisis la durée, puis touche le bouton juste en dessous.<br>Ferme cette fenêtre : il n’y a plus rien à suivre. |
| **Tes langues** | Quelles langues Arwetowa connaît-elle ?<br>Comment traduire un devis ?<br>Comment dire que mon client parle allemand ? | Coche les langues de tes clients, puis enregistre. |
| **La traduction du devis** | Arwetowa a-t-elle bien traduit ?<br>Quel texte compte, le français ou la traduction ?<br>Comment écrire à un client en allemand ? | Complète les cases vides si tu peux, puis enregistre. |
| **Arrivée en direct** | Ai-je le droit de suivre mes salariés avec Arwetowa ?<br>Mon client peut-il voir où je suis ? | Coche ou non, puis enregistre. |
| **Confier une intervention** | Mon confrère voit-il mes prix ?<br>Dois-je donner le numéro de mon client à mon sous-traitant ?<br>Que vérifier avant de faire appel à un sous-traitant ? | Écris ce qu’il doit faire, choisis ce qui part, puis prépare le lien.<br>Ferme cette fenêtre, puis actualise tes données. |
| **Passer un chantier** | Comment recommander un confrère ?<br>Puis-je donner le numéro de mon client à un confrère ?<br>Mon confrère doit-il avoir Arwetowa ? | Choisis le client qui en a besoin.<br>Écris ce qu’il faut, coche l’accord de ton client, puis prépare le lien. |
| **Le montage avant et après** | Comment montrer mon travail sur les réseaux ?<br>Comment flouter un visage ?<br>Ai-je le droit de publier une photo de chantier ? | Choisis les deux photos, cache ce qui doit l’être, puis partage. |
| **La page « Équipe »** | Comment ajouter un salarié ou un associé ?<br>Comment poser un congé ?<br>Comment suivre les heures de mon équipe ? | Choisis une partie en haut, puis touche la ligne à ouvrir. |
| **L’accès d’un client** | Mon client a perdu son lien. Que faire ?<br>Que voit mon client dans son espace ?<br>Comment retirer l’accès d’un client ? | Prépare le lien, puis envoie-le avec ton téléphone ou ta messagerie. |
| **Les messages d’un client** | Comment répondre à un client ?<br>Comment enlever une demande de l’accueil ?<br>Comment donner un rendez-vous à ce client ? | Écris ta réponse, puis touche « Envoyer ». Ou marque la demande comme traitée.<br>Ferme cette fenêtre, puis actualise tes données. |
| **Ce que voit ton client** | Que voit mon client dans son espace ?<br>Comment mettre mes couleurs dans l’espace client ? | Parcours son espace, puis reviens. |
| **Donner des nouvelles du chantier** | Qu’écrire à mon client pendant le chantier ?<br>Mon client est-il prévenu d’une nouvelle ? | Écris deux phrases, puis publie. |
| **Ta couleur** | Comment mettre mes couleurs dans l’espace client ?<br>Que voit mon client dans son espace ? | Choisis une couleur, puis enregistre. |
| **Inviter une personne** | Quel rôle choisir ?<br>Quelle adresse écrire pour inviter quelqu’un ?<br>Comment laisser un technicien voir les prix ? | Écris son nom et son adresse, choisis son rôle, puis touche le bouton du bas. |
| **Une personne de l’équipe** | Quel rôle choisir ?<br>Comment laisser un technicien voir les prix ?<br>Comment enlever l’accès de quelqu’un ? | Corrige ce qu’il faut, puis touche le bouton du bas. |
| **Tes agences** | Comment gérer plusieurs agences ?<br>Quel rôle choisir ? | Écris un nom par agence, puis enregistre. |
| **L’historique d’une fiche** | Qui a changé cette fiche ?<br>Quel rôle choisir ? | Lis les changements, puis ferme cette fenêtre. |
| **Ton accueil** | Comment changer ce que montre l’accueil ?<br>Comment afficher ou cacher une page ? | Coche ce que tu veux voir, puis enregistre. |
| **La prévision sur trois mois** | Vais-je manquer d’argent le mois prochain ?<br>Où noter mon loyer et mes abonnements ? | Écris ce que tu as sur ton compte pour voir le jour le plus bas. |
| **Ta banque et tes fiches** | Comment vérifier que tout est noté ?<br>Pourquoi un règlement manque sur mon relevé ? | Choisis ton relevé, puis regarde chaque ligne pas encore notée. |
| **Le dossier du comptable** | Comment préparer un dossier pour mon comptable ?<br>Comment vérifier que tout est noté ? | Choisis la période, puis prépare le dossier. |
| **Tes fiches** | Comment corriger cette fiche ?<br>Est-ce que ma fiche est enregistrée ? | Touche une fiche, ou le bouton du haut pour en ajouter une. |
| **Tes commandes** | Comment ajouter une commande ?<br>Comment commander tout ce qui manque ? | Touche une commande pour l’envoyer ou la recevoir. |
| **Ton inventaire** | Mon stock est faux, comment le corriger ?<br>Pourquoi le disponible est plus petit que le stock ? | Écris les quantités que tu vois, s’il y a des articles, puis enregistre. |
| **Importer des articles** | Comment préparer mon tableau d’articles ?<br>Pourquoi certains articles ne sont pas cochés ?<br>Où vont les quantités du tableau ? | Choisis ton fichier CSV, vérifie la liste, puis ajoute. |
| **Tes étiquettes** | Comment scanner un code-barres ?<br>Comment ajouter un article ? | Vérifie l’aperçu, puis imprime s’il y a des étiquettes. |
| **Recevoir une commande** | Où sont mes commandes aux fournisseurs ?<br>Mon stock est faux, comment le corriger ? | Corrige les quantités, choisis où ranger, puis enregistre. |
| **Les pièces posées** | Comment sortir du stock ce que j’ai posé ?<br>Mon stock est faux, comment le corriger ? | Corrige les quantités, choisis d’où viennent les pièces, puis enregistre. |
| **Changer un article de lieu** | Comment suivre ce qu’il y a dans mon camion ?<br>Mon stock est faux, comment le corriger ? | Choisis les deux lieux et la quantité, puis enregistre. |
| **Tes étapes** | Comment changer les étapes de mes affaires ?<br>Comment ajouter une affaire ? | Corrige les noms, puis touche « Enregistrer ». |
| **Ton abonnement** | Est-ce que ma formule est assez grande ?<br>Comment changer de formule ?<br>Comment arrêter de payer ? | Rien à faire ici tant que tout va bien. Ferme cette fenêtre pour continuer. |
| **La sécurité de ton compte** | C’est quoi la double vérification ?<br>Qui s’est connecté à mon compte ?<br>Que faire si je perds mon téléphone ? | Vérifie que tu reconnais chaque ligne de l’activité. |
| **La connexion** | Comment je me connecte ?<br>J’ai changé de téléphone. Que faire ?<br>Pourquoi je dois me reconnecter ? | Écris ton adresse e-mail, puis touche « Recevoir mon code ». |
| **Ton code de connexion** | Où est mon code ?<br>Mon code ne marche pas. Que faire ?<br>Où trouver mon second code ? | Ouvre ton e-mail, recopie les 8 chiffres, puis touche « Se connecter ». |
| **Tes premiers réglages** | Je ne trouve pas mon métier<br>C’est quoi un module ?<br>Quel nom écrire pour mon entreprise ? | Réponds à la question affichée, puis touche le bouton du bas. |
| **Un espace qui ne s’ouvre pas** | Mon espace ne s’ouvre pas. Que faire ?<br>Arwetowa marche-t-il sans réseau ?<br>Pourquoi je dois me reconnecter ? | Vérifie ton réseau, puis touche « Réessayer ». |
| **Ta journée sans réseau** | Comment terminer une intervention sans réseau ?<br>Pourquoi je ne vois que ma journée ?<br>Comment prendre une photo sans réseau ? | Le travail est fait ? Touche « Terminer » pour écrire le compte rendu. Tes autres fiches reviennent avec le réseau.<br>Le travail est fait ? Touche « Reprendre » pour écrire le compte rendu. Tes autres fiches reviennent avec le réseau.<br>Retrouve du réseau : tes autres fiches reviennent toutes seules.<br>Prends tes photos, puis touche « Retour ».<br>Écris ce que tu as fait, puis touche « Terminer l’intervention ». |
| **Ton compte fermé** | Comment rouvrir mon compte ?<br>Comment emporter toutes mes fiches ? | Emporte tes fiches, ou rouvre ton compte. |
| **Deux textes à accepter** | Qu’est-ce que j’accepte ?<br>Puis-je répondre plus tard ?<br>Comment emporter toutes mes fiches ? | Lis les deux textes, puis choisis. |

<!-- fin : inventaire -->

## Les quatorze situations

Jouées dans Chromium le 27 décembre 2026 avec des fiches inventées. La colonne « Scène » donne le nom à écrire après `node --no-warnings tests/navigateur/aide.mjs`.

| N° | Situation | Scène | Ce qui a été observé | Ce qui a échoué, puis a été corrigé | Reste à tester |
| --- | --- | --- | --- | --- | --- |
| 01 | Premier devis avec les seules consignes | `exercice` | L'exercice va au bout en 18 gestes. Le total passe à 1 250 €, puis revient à 1 000 € | Une consigne arrivait sous un message de l'application | Avec de vraies personnes |
| 02 | Aide ouverte sur une fiche à moitié remplie | `saisie` | Saisie intacte après l'aide, le guide et « Rester ici » | « Montre-moi » quittait la fiche alors que le bon bouton était déjà à l'écran | |
| 03 | « on me doi de largent » | `argent` | La première réponse mène aux sommes à encaisser | | |
| 04 | Explorer « Supprimer » et « Enregistrer le règlement » | `saisie` | Seule l'explication s'ouvre. Aucune demande n'est partie, la base est la même | | |
| 05 | 30 % sur 1 000 € | `exercice`, `argent` | L'aide parle des 300 € et dit que personne n'a encore payé. Aucun règlement n'est enregistré | | |
| 06 | Modifier une facture émise | `argent`, `corrections` | L'aide dit qu'elle ne change plus, et propose de la baisser ou de l'annuler par un avoir. Déjà annulée, elle n'a plus rien à y corriger, et l'aide le dit | Sur une facture déjà annulée, l'aide proposait encore un avoir | |
| 07 | Coupure pendant un règlement | `argent`, `corrections` | L'aide envoie d'abord au journal. Le règlement y est, une seule fois, tout en haut | Elle faisait chercher le montant à la date du jour, alors qu'un virement peut dater d'hier. Pour les informations légales, elle parlait du registre | |
| 08 | Guide lancé, module masqué ailleurs | `masque`, `corrections` | L'aide le dit et montre où l'activer. Rien ne s'active tout seul | Un bouton absent restait entouré. Une facture encore visible était dite désactivée | |
| 09 | Aucune voix française sur l'appareil | `voix` | L'aide le dit et reste écrite. Aucune voix à distance n'est appelée | | Voix imitées |
| 10 | Quitter l'entraînement | `exercice` | Plus aucune trace de Mme Muller. Le premier vrai devis porte le numéro 1 | | |
| 11 | Petit écran, clavier, zoom, lecteur d'écran | `petit`, `clavier` | 320 pixels, clavier seul et zoom à 200 % : la cible se voit et le guide va au bout | « Retour » faisait 42 pixels. La consigne cachait « Continuer » au premier démarrage | Clavier du téléphone imité. Aucun lecteur d'écran essayé |
| 12 | Se déconnecter pendant un guide | `masque` | Le guide disparaît. La personne suivante ne voit rien du dossier d'avant | | |
| 13 | Quelqu'un qui connaît déjà | `habitue` | Rien ne s'ouvre tout seul. Un devis simple prend 4 touches, aucune pour l'aide | | |
| 14 | Une cible inexistante, une commande sans aide | dans `npm test` | `tests/coverage.mjs` refuse les deux et nomme le fichier | | |

D'autres scènes jouent le reste :

| Scène | Ce qui a été observé |
| --- | --- |
| `double` | « J'ai appuyé deux fois » : un double appui passait une consigne, et fermer l'aide d'un double appui touchait « Démarrer » dessous. Les deux sont corrigés |
| `panne` | Connexion coupée, l'aide déjà chargée répond encore. Si elle ne se charge pas ou si elle plante, elle le dit, et la fiche reste intacte |
| `corrections` | Sans la page Facturation, les informations légales restaient hors d'atteinte. Elles s'ouvrent maintenant depuis « Réglages » |
| `entree` | À la connexion et au premier démarrage, « Aide » ne couvre aucun bouton, même en 320 pixels |
| `quotidien`, `reglages` | Sur dix-neuf écrans sans guide, le geste conseillé est fait, et ce que l'aide promettait arrive |
| `connexion` | L'écran du code a son aide. Il se joue avec `npm run essai:connexion` |

## La relecture des textes

Tous les textes de l'aide ont été comparés au code le 27 décembre 2026. Trente passages étaient faux, incomplets ou flous. Tous sont corrigés, sauf « Explique-moi ce champ », gardé parce qu'il a été demandé ainsi. Les plus graves :

- Après une coupure, l'aide faisait chercher le règlement à la date du jour. Un virement daté d'hier paraissait absent, et l'artisan l'aurait noté deux fois. Pour une facture, elle faisait chercher le client dans le registre, où une facture plus ancienne trompe. Elle montre maintenant la première ligne : la dernière notée est toujours en haut.
- « Le prix peut attendre la fin » menait à un travail signé à 0 €, que plus rien ne corrige. L'aide dit maintenant de mettre le prix avant de faire signer.
- Le téléphone et l'adresse de « Modifier mon entreprise » étaient annoncés sur les devis. Ils ne sont que sur les rapports : ceux des devis viennent des informations légales.
- « Garde le choix proposé » pour la rétractation était faux dès qu'on fournit du matériel.
- L'aide nommait des boutons absents dans certains états : ligne déjà corrigée, devis déjà planifié, catalogue vide. `tests/coverage.mjs` les cherche maintenant dans chaque état dessiné, et compare le nom de chaque bouton à son explication.

Le bouton « Aide » mordait aussi sur le bouton principal de treize fenêtres. `tour.mjs` mesure maintenant chaque fenêtre en 320, 390 et 1 280 pixels.

Cette relecture a comparé l'aide au code, pas à la loi. Les règles de droit que l'aide cite (rétractation, durées de conservation, médiateur, déchets) restent à faire relire.

## Essai avec trois personnes

**À réaliser.** Personne n'a encore essayé l'aide. Un programme sait suivre une consigne, il ne dit pas si elle se comprend.

**Qui.** Trois volontaires qui utilisent leur téléphone pour appeler et envoyer des messages, pas des logiciels de gestion. Pas de client de Guillaume, et aucun vrai nom dans les fiches.

**Avant.** Un téléphone, un espace neuf avec un métier choisi, deux clients inventés et un travail terminé de 200 € encore à payer. L'essai se fait sur la version d'essai : chaque espace neuf demande sa propre adresse e-mail parmi les invités (README, « La version d'essai »).

**Ce qu'on leur dit.** « On essaie l'application, pas toi. Dis à voix haute ce que tu cherches. Je ne t'aiderai pas tout de suite. » Puis ces trois objectifs, un par un, sans nommer un seul bouton :

1. Mme Muller veut que tu répares une fuite. Prépare-lui un devis de 1 000 €, avec 30 % à l'avance.
2. Tu t'es trompé : il y avait deux réparations. Corrige le devis.
3. Un client ne t'a pas tout payé. Trouve qui, et combien.

**Ce qu'on note**, sans intervenir pendant deux minutes de silence :

| Objectif | Réussi seul, avec l'aide ou pas du tout | Où la personne s'arrête, et le mot qu'elle lit | A-t-elle touché « Aide » ? Qu'a-t-elle écrit ? | Ce qu'elle croit qu'il s'est passé |
| --- | --- | --- | --- | --- |
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |

**À la fin**, trois questions : le client a-t-il reçu le devis ? A-t-il payé ? Que ferais-tu si tu t'étais trompé ? Les bonnes réponses : non, non, et « je le corrige » ou « je demande à l'aide ».

**Ensuite.** Deux personnes bloquées au même endroit : l'écran change avant l'explication. Une seule : le mot change. Un mot cherché sans bonne réponse rejoint `says`.

## Ce que l'aide ne fait pas

- **Elle ne garde rien sur l'appareil.** Une page rechargée ou une déconnexion arrête le guide et vide l'aide. Les fiches enregistrées restent, une saisie en cours non, sauf un compte rendu commencé. Relancé, le guide passe ce qui est déjà fait.
- **Sans réseau**, elle répond encore, aussi sur l'écran de la journée gardée. Elle ne permet pas d'enregistrer. Quand cet écran cache l'application après une mise en veille, il n'a pas de bouton « Aide ».
- **Elle ne devine pas.** Elle lit l'écran, les fiches et les messages de l'application. Elle ne connaît pas la cause d'une panne.
- **Ses recherches ne partent nulle part.** Personne ne sait donc ce que les artisans ne trouvent pas : il faut le leur demander.

**À tester sur de vrais appareils** : un iPhone et un téléphone Android, avec le clavier ouvert, la voix, VoiceOver, TalkBack et le texte agrandi dans les réglages du téléphone.
