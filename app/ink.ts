// Une signature est un tracé, écrit comme un chemin SVG. Pourquoi il ne peut pas être gardé, ou un texte vide.
export const inkProblem=(ink:string)=>ink&&(ink.length<18||!ink.includes('L'))?'Trace une signature complète ou efface le tracé.':ink.length>=21900?'Le tracé est trop long. Efface-le et recommence.':'';
