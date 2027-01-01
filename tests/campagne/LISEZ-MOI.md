# Campagne de tests en masse

Environ 106 000 contrôles tirés au hasard, toujours les mêmes pour une même graine.

    node --import tsx tests/campagne/calculs.mjs
    node --import tsx tests/campagne/serveur.mjs
    node --import tsx tests/campagne/securite.mjs
    node --import tsx tests/campagne/documents.mjs
    npm run build && node --import tsx tests/campagne/site.mjs

`GRAINE=2` tire d'autres cas, `ECHELLE=3` en tire trois fois plus. `site.mjs` demande Playwright, comme `npm run essai`. Les cinq prennent environ cinq minutes. `npm test` ne lance pas cette campagne. Les pannes corrigées ont chacune leur test dans `tests/robustness.mjs`, et leur essai à l'écran dans `tests/navigateur/solidite.mjs`.

`securite.mjs` attaque aussi une fiche de chaque module, et `site.mjs` lit lui-même la liste des routes et des pages : un genre de fiche ou une route de plus y entrent tout seuls.

## Résultat du 1er janvier 2027, après la phase 2

82 scénarios, 106 190 contrôles, 2 échecs connus avec la graine 1. Une seconde graine, sans `site.mjs`, en montre un de plus.

| Point | État |
| --- | --- |
| Un devis numéroté 999999999 bloque la modification du suivant. Il faut une demande fabriquée ou une sauvegarde modifiée, et seule l'entreprise qui le fait est touchée | **Reste**, sans gravité |
| Un contact dont une seule note tient sur 100 000 lignes demande quatre à cinq secondes | **Reste**, sans gravité |
| Après plusieurs avoirs partiels, quand il ne reste presque rien d'une facture, sa TVA restante peut valoir −0,01 € : 1 cas sur 2 000. Le total reste juste | **Reste**, sans gravité |

La TVA du dernier centime peut aussi valoir −0,01 € sur une facture presque entièrement payée par des acomptes : 4 cas sur 2 000. Chaque ligne s'arrondit au centime.

## Premier résultat, le 28 décembre 2026

79 scénarios, 90 399 contrôles. Le premier passage avait trouvé huit points. Six sont corrigés :

| Point | État |
| --- | --- |
| Un agenda « tous les 7 jours, le lundi » qui commence un autre jour figeait la page | Corrigé : la série est signalée |
| Un client effacé restait dans son brouillon de facture | Corrigé (D-086) |
| Aucune règle contre les scripts étrangers | Corrigé (`pagePolicy()`, `lib/private-response.ts`) |
| Un compte pouvait remplir la base | Corrigé (D-087, D-091) |
| Un taux de TVA dépassé d'un centime par plusieurs acomptes | Corrigé (D-088) |
| PDF impossible avec Ł, ≤, une flèche ou une coche | Corrigé (D-089) |
