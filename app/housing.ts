import {rateText,type Line} from './lines';

// Attestation du client pour un taux réduit, d'après les modèles de l'administration : BOI-LETTRE-000280, 9 septembre 2026.
// La rédaction est libre, si tous ces éléments y sont. Le client le certifie sur le devis, ou sur la facture quand il n'a pas signé de devis (BOI-TVA-LIQ-30-20-90-40).
// Si le texte change un jour, garder l'ancien pour les documents déjà signés.
const housing='certifie que les travaux réalisés concernent des locaux à usage d’habitation achevés depuis plus de deux ans, qu’ils n’auront pas pour effet, sur une période de deux ans au plus, de concourir à la production d’un immeuble neuf au sens du 2° du 2 du I de l’article 257 du CGI, ni d’entraîner une augmentation de la surface de plancher des locaux existants supérieure à 10\u00a0%';
const energy=' et qu’ils ont la nature de travaux de rénovation énergétique';
export const reducedRates=(lines:Pick<Line,'rate'>[])=>[1000,550].filter(rate=>lines.some(l=>l.rate===rate));
export const certificate=(name:string,saving:boolean)=>'Je soussigné(e) '+name+' '+housing+(saving?energy:'')+'.';
export const certificateFor=(rate:string)=>'Travaux à '+rate+'\u00a0: ';
// Une phrase par taux réduit. « words » : les mêmes, dans la langue du client.
export type CertificateWords={only:(rate:string)=>string;certificate:(name:string,saving:boolean)=>string};
export function certificates(doc:{housing?:boolean;lines:Pick<Line,'rate'>[]},name:string,words:CertificateWords={only:certificateFor,certificate}):string[]{
 const list=doc.housing?reducedRates(doc.lines):[];
 return list.map(rate=>(list.length>1?words.only(rateText(rate)):'')+words.certificate(name,rate===550));
}
