// Une signature est un tracé au doigt. Un simple point n'en est pas une, et un tracé trop long ne tiendrait pas dans la fiche.
export const inkProblem=(ink:string)=>ink&&(ink.length<18||!ink.includes('L'))?'Trace une signature complète ou efface le tracé.':ink.length>=21900?'Le tracé est trop long. Efface-le et recommence.':'';
