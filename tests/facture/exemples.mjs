import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {deducted,makeDeposit} from '../../app/deposits.ts';
import {facturxXml} from '../../app/facturx.ts';
import {makeCredit,makeInvoice,newDraft,sums} from '../../app/invoicing.ts';
import {newPerson,newVisit} from '../../app/model.ts';
import {makeRebate,lowered} from '../../app/rebate.ts';

// Des factures de chaque sorte, pour les faire relire par un outil qui n'est pas le nôtre. Les entreprises et les numéros sont inventés.
const day='2027-01-15',seller={kind:'issuer',rev:1,legal:'Léa Martin',form:'EI',companyType:'',capital:'',siren:'123456782',siret:'12345678200010',address:'12 rue du Test\n68000 Colmar',email:'contact@exemple.fr',phone:'0600000000',tax:'franchise',vatId:'',debits:false,instructions:'Virement à 30 jours',mentions:'Immatriculée au registre national des entreprises',insurance:'Assurance test & fils, Colmar',prefix:'F-',initial:1,delay:30,brand:'Martin Plomberie'},taxed={...seller,tax:'tva',vatId:'FR00123456782'};
const pro={...newPerson(),name:'Syndic Horizon',plan:'Professionnel',street:'1 place de la Gare',city:'68100 Mulhouse',siret:'20000000800017'},town={...pro,name:'Commune de Test',desk:'TECHNIQUE',sector:'public',ordered:true};
const one=(label,qty,unit,rate,measure)=>({label,qty,unit,rate,...(measure&&{measure})});
const draft=(lines,who=pro,more={})=>({...newDraft({...newVisit(day,who.id),label:'Travaux',price:sums(lines).gross,state:'fini',po:'BC-2027-7',site:'Résidence Les Tilleuls\nBât. B, lot 14\n4 rue des Lilas\n68200 Mulhouse'},who,seller,day),rev:1,lines,...more});
const mixed=[one('Main-d’œuvre',3.5,6600,2000,'heure'),one('Tube cuivre 22 × 1',7.33,1337,1000,'m'),one('Isolant < 40 mm & colle',2,999,550),one('Déplacement',1,3501,2000)];
const bill=(s,d,seq=1,deposits)=>makeInvoice(s,d,'2027-01-12',day,seq,deposits);
// Un acompte payé, puis sa facture finale.
const quote={id:crypto.randomUUID(),clientId:pro.id,seq:7,accepted:'2027-01-05',label:'Salle de bain',address:'',lines:mixed,issuer:taxed},line={kind:'payment',action:'take',target:quote.id,seq:4,doc:'F-000010',day:'2027-01-06',at:'2027-01-06T09:00:00.000Z',method:'Virement',amount:9000,total:sums(mixed).gross,lines:mixed,original:0,reason:''};
const {buyer,address,business,buyerSiren,buyerSiret,buyerVat,purchase,operation}=draft(mixed),advance=makeDeposit(taxed,quote,{seq:10,buyer,address,business,buyerSiren,buyerSiret,buyerVat,purchase,operation},line,'2027-01-06');
const plain=bill(taxed,draft(mixed,pro,{operation:'Prestations de services et livraisons de biens'}),2),less=makeRebate(plain,[plain],[{rate:2000,amount:1234},{rate:550,amount:99}],{day,seq:3,after:0,reason:'Remise pour retard'});
export const examples={
 franchise:bill(seller,draft([one('Dépannage',1,12000,0),one('Joints',12,37,0)])),taux:plain,mairie:bill(taxed,draft([one('Remplacement de la chaudière de l’école',1,1250000,2000,'forfait')],town,{operation:'Prestations de services et livraisons de biens'}),4),
 debits:bill({...taxed,debits:true},draft([one('Contrat d’entretien',12,4999,2000)]),5),biens:bill(taxed,draft([one('Radiateur',3,18990,2000)],pro,{operation:'Livraisons de biens'}),6),
 acompte:advance,finale:bill(taxed,draft(mixed),11,deducted([line])),remise:less,avoir:{...makeCredit(lowered(plain,[plain,less]),day,8,'Facture refaite au bon nom'),after:0},
 petites:bill(taxed,draft(Array.from({length:30},(_,i)=>one('Vis n° '+(i+1),1,3,2000)),pro),9),longue:bill({...taxed,form:'Société',companyType:'SARL',capital:'1 000 €',legal:'Martin Plomberie'},draft([one('Traduction',1500,12,2000,'mot'),one('Relecture',10.25,333,2000,'page')]),12),
 // Une sous-traitance du bâtiment : aucune TVA, et le client qui la déclare a son numéro. Puis un acompte déduit, et un avoir.
 soustraitance:bill(taxed,draft([one('Pose de cloisons',42,2750,0,'m²'),one('Déplacement',1,3500,0)],pro,{reverse:true,buyerVat:'FR00200000008'}),14),
 // Une réparation : le véhicule, sa plaque et son kilométrage doivent être sur la facture (décret 78-993).
 garage:bill(taxed,draft([one('Plaquettes avant',1,15000,2000)],pro,{object:'Véhicule\u00a0: Renault Clio IV, AB-123-CD, 84\u202f120\u00a0km au compteur'}),13)
};
// « node --import tsx tests/facture/exemples.mjs dossier » : écrit chaque facture, en XML et en PDF.
if(process.argv[2]){
 const folder=process.argv[2],real=globalThis.fetch;mkdirSync(folder,{recursive:true});
 globalThis.fetch=async url=>String(url).startsWith('/')?new Response(readFileSync(join('public',String(url)))):real(url);
 const {makeFacturx}=await import('../../app/facturxPdf.ts');
 for(const [name,b] of Object.entries(examples)){writeFileSync(join(folder,name+'.xml'),facturxXml(b));writeFileSync(join(folder,name+'.pdf'),await makeFacturx(b,undefined,new Date('2027-01-15T10:00:00Z')))}
 console.log(Object.keys(examples).length+' factures écrites dans '+folder);
}
