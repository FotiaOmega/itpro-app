import {maxLines,sums,type Line} from './lines';
import {quoteNumber,type Quote} from './model';

// Le lien pour accepter des travaux en plus : trente jours pour répondre, puis un an pour relire et renoncer.
export const addonDays=30,addonKept=365;
const packed=(label:string,lines:Line[]):Line[]=>[...sums(lines).byRate].map(([rate,{net,tax}])=>({label,qty:1,unit:net+tax,rate}));
// Les lignes d'un travail et de ses ajouts, sur une seule facture. Trop longues, celles des ajouts se réunissent, sans changer ni les taux ni le total.
export function extraLines(lines:Line[],extras:Pick<Quote,'seq'|'lines'>[]):Line[]{
 const each=(work:(q:Pick<Quote,'seq'|'lines'>)=>Line[])=>[...lines,...extras.flatMap(work)],all=extras.flatMap(q=>q.lines);
 return [each(q=>q.lines),each(q=>packed('Travaux en plus, devis '+quoteNumber(q),q.lines)),[...lines,...packed('Travaux en plus',all)]].find(list=>list.length<=maxLines)??[...packed('Travaux du devis',lines),...packed('Travaux en plus',all)];
}
