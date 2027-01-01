// Les couleurs qu'une entreprise peut montrer à ses clients. Chacune est une classe de « tokens.css » (« tint-sapin »), claire et sombre,
// dont les contrastes sont vérifiés par « tests/design.mjs » : aucune ne rend un texte illisible.
export const tints={sapin:'Vert sapin',ocean:'Bleu océan',nuit:'Bleu nuit',brique:'Rouge brique',prune:'Prune',ardoise:'Gris ardoise',olive:'Vert olive',cannelle:'Cannelle'} as const;
export type Tint=keyof typeof tints;
export const tintIds=Object.keys(tints) as [Tint,...Tint[]];
export const tintClass=(tint:string)=>'tint-'+(tint in tints?tint:'sapin');
