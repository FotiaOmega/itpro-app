import {euros,pretty} from './model';
import {openPaper,written,type Letters} from './pdfKit';
import {pieces,worthOf,type Theft,type Tool} from './tools';

// Le dossier après un vol, pour la police et pour l'assureur. « lines » : l'identité de l'entreprise, telle qu'elle est enregistrée.
type Owner={name:string;lines:string[];logo?:string};
export const makeClaimPDF=(theft:Theft,list:Tool[],owner:Owner)=>written(letters=>draw(theft,list,owner,letters));
async function draw(theft:Theft,list:Tool[],{name,lines,logo}:Owner,letters:Letters){
 const page=await openPaper({letters,title:'DÉCLARATION DE VOL',author:name,logo,dated:'Vol découvert le '+pretty(theft.date)});
 page.parties(['ENTREPRISE',[name,...lines]],['ASSURANCE ET PLAINTE',[theft.insurer||'Assureur à compléter','Contrat\u00a0: '+(theft.contract||'à compléter'),'Plainte\u00a0: '+(theft.complaint||'à compléter'),theft.police].filter(Boolean)]);
 page.paragraph('Circonstances',true);
 page.paragraph('Découvert le '+pretty(theft.date)+(theft.time?' à '+theft.time:'')+'. Lieu\u00a0: '+theft.place+'.');
 page.paragraph(theft.story);
 page.paragraph(theft.forced?'Des traces d’effraction ont été constatées.':'Aucune trace d’effraction n’a été constatée.');
 page.gap(8);
 page.paragraph('Outils volés',true);
 page.table(190,[{name:'N° DE SÉRIE',right:340,size:9},{name:'ACHETÉ LE',right:412,size:9},{name:'FACTURE',right:478,size:9},{name:'PRIX PAYÉ',right:547,strong:true}],
  list.map(t=>({label:[t.label,t.brand].filter(Boolean).join(' · '),cells:[t.serial||'inconnu',t.bought?t.bought.split('-').reverse().join('/'):'inconnu',t.bill||'—',t.price?euros(t.price):'inconnu']})));
 page.totals(50,[{label:list.length+(list.length>1?' outils':' outil'),value:euros(worthOf(list)),strong:true}]);
 page.paragraph('Les prix sont ceux payés à l’achat. L’indemnité dépend du contrat, de l’âge des outils et de la franchise.');
 page.gap(8);
 page.paragraph('Pièces jointes',true);
 for(const one of pieces(theft))page.paragraph('[  ] '+one);
 page.signHere(['Pour l’entreprise','Date et signature\u00a0:'],['Reçu par','Nom, date et signature\u00a0:'],'');
 return page.save();
}
