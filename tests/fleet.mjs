import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newRow} from '../app/kinds.ts';
import {arrange,monthStats,recordSchema} from '../app/model.ts';
import {movements,reportYear} from '../app/activity.ts';
import {newCompany,visible} from '../app/company.ts';
import {holidays,isHoliday} from '../app/dates.ts';
import {costs,dueIn,kmLeft,nextDates,unknownCheck} from '../app/fleet.ts';
import {outgoings} from '../app/spending.ts';
import {claimProblems,deadline,held,pickable,pieces,stolenWorth,theftRows,toCheck} from '../app/tools.ts';
import {makeClaimPDF} from '../app/claimPdf.ts';
import {pdfOverlaps,pdfWords} from './support/pdf.mjs';

const day='2027-03-10',van=(more={})=>({...newRow('vehicle',{label:'Master',plate:'AB-123-CD',type:'utilitaire',first:'2020-05-20'}),rev:1,...more});
const names=(v,at=day)=>nextDates(v,at).map(d=>[d.what,d.date]);
test('Un utilitaire passe le contrôle technique à quatre ans, puis tous les deux ans, avec un contrôle pollution entre les deux',()=>{
  // Première visite dans les six mois qui précèdent les quatre ans (code de la route, article R323-22).
  assert.deepEqual(names(van({first:'2024-06-01'})),[['Contrôle technique','2028-06-01']]);
  assert.deepEqual(names(van({checked:'2026-05-02'})),[['Contrôle pollution','2027-05-02'],['Contrôle technique','2028-05-02']]);
  assert.deepEqual(names(van({checked:'2026-05-02',air:'2027-03-15'}),'2027-04-01'),[['Contrôle technique','2028-05-02']],'le contrôle pollution est fait');
  assert.deepEqual(names(van({checked:'2025-04-02',air:'2026-03-15'})),[['Contrôle technique','2027-04-02']]);
  assert.deepEqual(names(van({type:'voiture',checked:'2026-05-02'})),[['Contrôle technique','2028-05-02']],'une voiture n’a pas de contrôle pollution à part');
  assert.deepEqual(names(van({type:'remorque',first:'2015-01-01'})),[],'une petite remorque n’y passe pas');
  assert.deepEqual(names(van({first:''})),[],'sans date, aucune échéance ne s’invente');
  // Une camionnette de 2020 a forcément déjà passé un contrôle : l'application demande la date, elle n'annonce pas un retard.
  assert.deepEqual([names(van()),unknownCheck(van(),day),unknownCheck(van({checked:'2026-05-02'}),day),unknownCheck(van({first:'2024-06-01'}),day),unknownCheck(van({type:'remorque'}),day)],[[],true,false,false,false]);
  assert.deepEqual(names(van({first:'2024-02-29'})),[['Contrôle technique','2028-02-29']]);assert.deepEqual(names(van({checked:'2024-02-29',type:'voiture'})),[['Contrôle technique','2026-02-28']]);
});
test('L’assurance et l’entretien s’ajoutent, et l’échéance la plus proche vient en premier',()=>{
  const list=nextDates(van({checked:'2026-05-02',insured:'2027-03-31',service:'2027-04-15'}),day);
  assert.deepEqual(list.map(d=>d.what),['Assurance','Entretien','Contrôle pollution','Contrôle technique']);
  assert.deepEqual(list.map(d=>d.soon),[true,false,false,false]);
  const rows=arrange([van({checked:'2026-05-02',insured:'2027-03-31'}),van({label:'Vendu',insured:'2027-03-12',sold:'2027-01-01'})]);
  assert.deepEqual(dueIn(rows,day).map(d=>[d.vehicle.label,d.what]),[['Master','Assurance']],'un véhicule vendu ne rappelle plus rien');
  assert.deepEqual(nextDates(van({insured:'2027-03-01'}),day).map(d=>[d.what,d.late]),[['Assurance',true]]);
});
test('Le coût au kilomètre vient des tickets et du compteur, jamais d’une moyenne inventée',()=>{
  const v=van(),drive=(date,type,amount,more={})=>({...newRow('drive',{vehicleId:v.id,date,type,amount}),rev:1,...more});
  const rows=arrange([v,drive('2026-04-01','carburant',8000,{liters:50,km:10000}),drive('2026-09-01','carburant',9000,{liters:55,km:10500}),drive('2027-02-01','carburant',8800,{liters:52,km:11000}),drive('2026-10-01','peage',1200),drive('2027-01-05','entretien',30000),drive('2025-01-01','pneus',99900)]);
  const c=costs(rows,v,day);
  assert.equal(c.km,1000);assert.equal(c.total,57000);assert.equal(c.perKm,57);
  // Le premier plein remplit le réservoir : seuls les suivants disent ce qui a été brûlé.
  assert.equal(c.per100,10.7);assert.deepEqual(c.byType.map(({type,sum})=>[type,sum]),[['entretien',30000],['carburant',25800],['peage',1200]]);
  const second=van({label:'Trafic'});assert.equal(costs(arrange([v,second,drive('2027-02-01','carburant',8800,{km:11000,vehicleId:second.id})]),v,day).total,0,'chaque véhicule a ses tickets');
  assert.deepEqual([costs(arrange([v]),v,day).perKm,costs(arrange([v,drive('2027-02-01','carburant',8800,{liters:52,km:11000})]),v,day).perKm],[null,null],'un seul relevé ne dit pas la distance');
});

const tool=(label,more={})=>({...newRow('tool',{label,brand:'Hilti',serial:'SN-'+label,bought:'2025-02-03',price:89900,shop:'Négoce du Rhin',bill:'FA-77'}),rev:1,...more}),drill=tool('Perforateur'),saw=tool('Scie',{serial:'',bill:''}),gone=tool('Vendue',{state:'vendu'});
const theft=(more={})=>({...newRow('theft',{date:'2027-03-08',time:'07:30',place:'Parking, 3 rue du Test, Mulhouse',story:'Portière latérale forcée pendant la nuit',forced:true,complaint:'2027/004512',police:'Commissariat de Mulhouse',insurer:'Assur Est',contract:'PRO-778',tools:[drill.id,saw.id]}),rev:1,...more});
test('L’outillage dit ce qu’il vaut, et ce qui est encore là',()=>{
  const rows=arrange([drill,saw,gone]);assert.deepEqual(held(rows).map(t=>t.label),['Perforateur','Scie']);
  assert.equal(stolenWorth(rows,theft()),179800);
});
test('Déclarer un vol marque les outils volés en même temps, et annuler les rend',()=>{
  const rows=arrange([drill,saw,gone]),list=theftRows(rows,{...theft(),rev:0});
  assert.deepEqual(list.map(r=>[r.kind,r.state]),[['theft',undefined],['tool','vole'],['tool','vole']]);for(const row of list)assert.ok(recordSchema.safeParse(row).success);
  const one=theft(),after=arrange([one,{...drill,state:'vole'},{...saw,state:'vole'}]);
  assert.deepEqual(theftRows(after,{...one,tools:[drill.id]}).slice(1).map(r=>[r.label,r.state]),[['Scie','ok']],'un outil enlevé de la liste redevient présent');
});
test('Le délai pour prévenir l’assureur compte deux jours ouvrés, sans promettre plus',()=>{
  // Le contrat peut laisser plus de temps. Deux jours ouvrés sont le minimum de la loi (code des assurances, article L113-2).
  assert.equal(deadline('2027-03-08'),'2027-03-10');assert.equal(deadline('2027-03-12'),'2027-03-16','un vendredi : le week-end ne compte pas');
  assert.equal(deadline('2027-05-07'),'2027-05-11');assert.equal(deadline('2027-07-13'),'2027-07-16','le 14 juillet n’est pas un jour ouvré');assert.equal(deadline('2027-03-26'),'2027-03-31','le lundi de Pâques non plus');
});
test('Les jours fériés suivent Pâques, et l’Alsace-Moselle en a deux de plus',()=>{
  // Pâques : 28 mars 2027, 5 avril 2026, 20 avril 2025.
  assert.deepEqual([...holidays(2027)].sort(),['2027-01-01','2027-03-29','2027-05-01','2027-05-06','2027-05-08','2027-05-17','2027-07-14','2027-08-15','2027-11-01','2027-11-11','2027-12-25']);
  for(const [day,here,there] of [['2026-04-06',true,true],['2025-04-21',true,true],['2027-03-26',false,true],['2027-12-26',false,true],['2027-03-28',false,false]])assert.deepEqual([isHoliday(day),isHoliday(day,true)],[here,there],day);
});
test('Le dossier dit ce qui manque, avant de partir',()=>{
  const rows=arrange([drill,saw]);
  assert.deepEqual(claimProblems(rows,theft({complaint:''})),['Il manque le numéro de la plainte.','Scie\u00a0: numéro de série inconnu.','Scie\u00a0: aucune facture notée.']);
  assert.deepEqual(claimProblems(arrange([drill]),theft({tools:[drill.id]})),[]);
  assert.ok(pieces(theft()).some(p=>/dépôt de plainte/.test(p))&&pieces(theft()).some(p=>/effraction/.test(p))&&!pieces(theft({forced:false})).some(p=>/Photos de l’effraction/.test(p)));
});
test('Le PDF contient les outils, les circonstances et la liste des pièces à joindre',async()=>{
  const bytes=await makeClaimPDF(theft(),[drill,saw],{name:'Martin Plomberie',lines:['SIREN 123 456 782','1 rue de l’Essai, 68000 Colmar'],logo:undefined}),words=pdfWords(bytes);
  for(const text of ['Perforateur','SN-Perforateur','FA-77','899 €','1 798 €','2027/004512','PRO-778','Portière latérale forcée','8 mars 2027','Martin Plomberie'])assert.ok(words.replace(/\s+/g,' ').includes(text),text);
  assert.deepEqual(await pdfOverlaps(bytes),[]);
  // Quarante outils tiennent sur plusieurs pages, sans rien couper.
  const many=Array.from({length:40},(_,i)=>tool('Outil '+(i+1)));assert.deepEqual(await pdfOverlaps(await makeClaimPDF(theft({tools:many.map(t=>t.id)}),many,{name:'Martin',lines:[]})),[]);
});

test('L’entretien prévu à un kilométrage se compare au dernier relevé du compteur',()=>{
  const v=van({serviceKm:120000}),read=km=>({...newRow('drive',{vehicleId:v.id,date:'2027-02-01',type:'releve',km}),rev:1});
  assert.equal(kmLeft(arrange([v]),v),null,'aucun relevé : rien à dire');
  assert.equal(kmLeft(arrange([v,read(118500),read(117000)]),v),1500);assert.equal(kmLeft(arrange([v,read(120400)]),v),-400);
  assert.equal(kmLeft(arrange([van(),read(118500)]),van()),null);
  const second=van({serviceKm:120000});assert.equal(kmLeft(arrange([v,second,read(118500)]),second),null,'le compteur d’un autre véhicule ne dit rien');
});
test('Un ticket a un montant, un relevé a ses kilomètres',()=>{
  const says=more=>recordSchema.safeParse(newRow('drive',{vehicleId:crypto.randomUUID(),date:day,...more})).error?.issues[0].message;
  assert.deepEqual([says({type:'peage'}),says({type:'releve'}),says({type:'peage',amount:150}),says({type:'releve',km:100})],['Écris le montant du ticket.','Écris les kilomètres du compteur.',undefined,undefined]);
});
test('Les tickets d’un véhicule comptent dans les dépenses, une seule fois et sans les ressaisir',()=>{
  const v=van(),drive=(date,type,amount,more={})=>({...newRow('drive',{vehicleId:v.id,date,type,amount}),rev:1,...more});
  const paid={id:crypto.randomUUID(),rev:1,kind:'expense',label:'Raccords',date:'2027-03-02',category:'Matériel',amount:4000,notes:''};
  const rows=arrange([v,paid,drive('2027-03-05','carburant',8000,{liters:50,km:10000}),drive('2027-03-06','releve',0,{km:10100}),drive('2027-03-09','assurance',42000),drive('2027-02-01','peage',900)]);
  assert.deepEqual(outgoings(rows).map(o=>[o.date,o.label,o.category,o.amount]),[['2027-03-09','Assurance · Master','Assurance',42000],['2027-03-05','Carburant · Master','Déplacement',8000],['2027-03-02','Raccords','Matériel',4000],['2027-02-01','Péage · Master','Déplacement',900]]);
  assert.equal(monthStats(rows,'2027-03').spend,54000);assert.equal(monthStats(rows,'2027-').spend,54900);
  assert.deepEqual(reportYear(rows,'2027').costs,[{label:'Assurance',amount:42000},{label:'Déplacement',amount:8900},{label:'Matériel',amount:4000}]);
  assert.equal(movements(rows,'2027-03').split('\r\n').length,4);assert.match(movements(rows,'2027-03'),/"Carburant · Master";"Déplacement";"80,00"/);
  // Le module coupé masque ses écrans. L'argent dépensé, lui, reste dans les finances.
  const company={...newCompany(),trade:'plombier',modules:['finance']};
  assert.equal(monthStats(visible(rows,company),'2027-03').spend,54000);
  assert.equal(monthStats(visible(rows,{...company,modules:['rates']}),'2027-03').spend,0);assert.equal(visible(rows,{...company,modules:['rates']}).more.drive.length,0);
});
test('Un outil à faire vérifier s’annonce trente jours avant',()=>{
  const due=tool('Harnais',{revision:'2027-04-05'}),later=tool('Échelle',{revision:'2027-06-01'}),lost=tool('Meuleuse',{revision:'2027-03-15',state:'vole'});
  assert.deepEqual(toCheck(arrange([due,later,lost]),day).map(t=>t.label),['Harnais']);
});
test('Un outil déjà déclaré volé ailleurs ne se choisit pas deux fois',()=>{
  const first=theft({tools:[drill.id]}),second=theft({tools:[]}),rows=arrange([{...drill,state:'vole'},saw,gone,first,second]);
  assert.deepEqual(pickable(rows,second).map(t=>t.label),['Scie']);assert.deepEqual(pickable(rows,first).map(t=>t.label),['Perforateur','Scie']);
});
