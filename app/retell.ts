import {bring} from './later';
import type {Line} from './lines';
import type {Quote} from './model';
import {withLines,withTongue,type Tongue} from './tongues';

// Le vocabulaire et les messages traduits pèsent autant qu'un écran : ils se chargent à la première traduction, ou au repos avec les autres écrans.
const vocabulary=bring(()=>import('./glossary'));
export const loadLetters=bring(()=>import('./letters'));
export type Letters=Awaited<ReturnType<typeof loadLetters>>;
// Un devis traduit. Sans réseau et sans vocabulaire sur l'appareil, ce qui était déjà traduit reste, et le reste s'écrira plus tard.
const knownIn=async(tongue:Tongue|'')=>tongue?vocabulary().then(m=>m.translated,()=>()=>''):()=>'';
export const retold=async(q:Quote,tongue:Tongue|'',before:Quote=q)=>withTongue(q,tongue,await knownIn(tongue),before);
export const retoldLines=async(lines:Line[],tongue:Tongue|'',before:Line[])=>withLines(lines,tongue,await knownIn(tongue),before);
