# Avancement

Phase 1 sur 6 : fondations, sécurité, design et hors connexion. Ce fichier est mis à jour à la fin de chaque lot.

Branche de travail : `claude/nice-fermi-hmqj8s`. Rien n'est envoyé sur `main`, donc rien n'est mis en ligne.

| Lot | Contenu | État |
| --- | --- | --- |
| 1 | Nom Arwetova, logo et icônes | Fait |
| 2 | Architecture et performances | À faire |
| 3 | Sécurité et fiabilité | À faire |
| 4 | Design, thème clair et sombre | À faire |
| 5 | Hors connexion étendu | À faire |
| 6 | Tests complets et documents | À faire |

## État de départ, le 30 décembre 2026

Commit `2dd9fb9`. 573 tests sur 573, 19 essais dans le navigateur sur 19, types sans erreur, 0 vulnérabilité connue. `npm run lint` signalait 4 erreurs et 4 avertissements anciens.

## Lot 1 : le nom

- « Arwetova » remplace « Burodepoche » dans les écrans, l'aide, les documents, les e-mails, les textes juridiques et la documentation, avec ses accords (« d'Arwetova », « qu'Arwetova »).
- Nouveau logo : un « A » en forme de toit, avec sa traverse cuivre. Toutes les icônes en sortent.
- Gardés exprès, car les changer perdrait des données : le programme et la base chez Cloudflare, les clés de l'appareil, les repères d'agenda, l'en-tête des sauvegardes et le nom des copies de secours (D-078). `tests/name.mjs` tient la liste et refuse toute autre trace.
- Un ancien fichier `.burodepoche` et une ancienne copie de secours se relisent toujours.
- Les conditions et le contrat changent de date : l'accord est redemandé une fois sur la version d'essai.
