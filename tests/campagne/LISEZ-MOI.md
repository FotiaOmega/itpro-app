# Campagne de tests en masse

Environ 106 000 contrôles tirés au hasard, toujours les mêmes pour une même graine.

    node --import tsx tests/campagne/calculs.mjs
    node --import tsx tests/campagne/serveur.mjs
    node --import tsx tests/campagne/securite.mjs
    node --import tsx tests/campagne/documents.mjs
    npm run build && node --import tsx tests/campagne/site.mjs

`GRAINE=2` tire d'autres cas, `ECHELLE=3` en tire trois fois plus. `site.mjs` demande Playwright, comme `npm run essai`. Les cinq prennent environ cinq minutes. `npm test` ne lance pas cette campagne. Les pannes corrigées ont chacune leur test dans `tests/robustness.mjs`, et leur essai à l'écran dans `tests/navigateur/solidite.mjs`.

`securite.mjs` attaque aussi une fiche de chaque module, et `site.mjs` lit lui-même la liste des routes et des pages : un genre de fiche ou une route de plus y entrent tout seuls.

## Résultat du 2 janvier 2027

82 scénarios, 106 190 contrôles, aucun échec avec la graine 1. Aucun non plus avec la graine 2, sans `site.mjs`.

Une chose est normale : sur une facture presque entièrement payée par des acomptes, la TVA du dernier centime peut valoir −0,01 €, dans 4 cas sur 2 000. Chaque ligne s'arrondit au centime, et le total reste juste.

## Ce que la campagne a fait corriger

| Point | État |
| --- | --- |
| Un agenda « tous les 7 jours, le lundi » qui commence un autre jour figeait la page | Corrigé en décembre 2026 : la série est signalée |
| Un client effacé restait dans son brouillon de facture | Corrigé en décembre 2026 (D-086) |
| Aucune règle contre les scripts étrangers | Corrigé en décembre 2026 (`pagePolicy()`, `lib/private-response.ts`) |
| Un compte pouvait remplir la base | Corrigé en décembre 2026 (D-087, D-091) |
| Un taux de TVA dépassé d'un centime par plusieurs acomptes | Corrigé en décembre 2026 (D-088) |
| PDF impossible avec Ł, ≤, une flèche ou une coche | Corrigé en décembre 2026 (D-089) |
| Un devis numéroté 999999999, venu d'une sauvegarde modifiée, bloquait la modification du suivant | Corrigé le 2 janvier 2027 (`seqMost`, `app/model.ts`) |
| Un contact dont une note tient sur 200 000 lignes figeait la page douze secondes | Corrigé le 2 janvier 2027 : un dixième de seconde |
| Après plusieurs avoirs partiels, une facture à quelques centimes avec une TVA négative | Corrigé le 2 janvier 2027 : cet avoir est refusé (D-163) |
