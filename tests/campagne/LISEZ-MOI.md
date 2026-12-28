# Campagne de tests en masse

Environ 90 000 contrôles tirés au hasard, toujours les mêmes pour une même graine.

    node --import tsx tests/campagne/calculs.mjs
    node --import tsx tests/campagne/serveur.mjs
    node --import tsx tests/campagne/securite.mjs
    node --import tsx tests/campagne/documents.mjs
    npm run build && node tests/campagne/site.mjs

`GRAINE=2` tire d'autres cas, `ECHELLE=3` en tire trois fois plus. `site.mjs` demande Playwright, comme `npm run essai`. `npm test` ne lance pas cette campagne. Les pannes corrigées ont chacune leur test dans `tests/robustness.mjs`, et leur essai à l'écran dans `tests/navigateur/solidite.mjs`.

## Résultat du 28 décembre 2026

79 scénarios, 90 399 contrôles, 2 échecs connus. Le premier passage, la veille, avait trouvé huit points.

| Point | État |
| --- | --- |
| Un agenda « tous les 7 jours, le lundi » qui commence un autre jour figeait la page | Corrigé : la série est signalée |
| Un client effacé restait dans son brouillon de facture | Corrigé (D-078) |
| Aucune règle contre les scripts étrangers | Corrigé (D-082) |
| Un compte pouvait remplir la base | Corrigé (D-079) |
| Un taux de TVA dépassé d'un centime par plusieurs acomptes | Corrigé (D-080) |
| PDF impossible avec Ł, ≤, une flèche ou une coche | Corrigé (D-081) |
| Un devis numéroté 999999999 bloque la modification du suivant. Il faut une demande fabriquée ou une sauvegarde modifiée | **Reste**, sans gravité |
| Un contact dont une seule note tient sur 100 000 lignes demande cinq secondes | **Reste**, sans gravité |

La TVA du dernier centime peut encore valoir −0,01 € sur une facture presque entièrement payée par des acomptes : 4 cas sur 2 000. Chaque ligne s'arrondit au centime, et le total payé reste juste.
