import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCompany,companySchema} from '../app/company.ts';
import {arrange,newVisit} from '../app/model.ts';
import {emptyBook} from '../app/invoicing.ts';
import {handover} from '../app/handover.ts';
import {openBackup,sealBackup} from '../app/backup.ts';
import {shop} from './support/shop.mjs';
import {render} from './support/screen.mjs';
import {fieldsFrom,defineRule,applies,review,ideas,emptyKit,kitSchema,asText,countChoice,frequent} from '../app/toolkit.ts';
import {measure,rank,readMM,pattern} from '../app/spacing.ts';

const visit=(n,more={})=>({...newVisit('2026-02-0'+n),state:'fini',label:'Réparation PC',place:'workshop',work:'État : confidentiel\nAccessoires : chargeur',...more});
const history=[visit(1),visit(2),visit(3)];
const sample={title:'Accueil',fields:[{kind:'text',label:'État'},{kind:'check',label:'Bon reçu'}]};
const kit={...emptyKit(),tools:[sample],rules:[{topic:'PC',place:'any',message:'Vérifier la prise'}],parts:[{name:'Poignée test',spacing:96}]};

test('La fiche et son résumé imprimable affichent les libellés comme du texte',()=>{
 const tool={title:'Bureau <atelier>',fields:[{kind:'text',label:'Nom <matériel>'}]};
 const html=render({company:{...newCompany(),kit:{...kit,tools:[tool]}},panel:{type:'kit',run:0}});
 assert.match(html,/only-paper kit-summary">Bureau &lt;atelier&gt;<\/div>/);
 assert.match(html,/Nom &lt;matériel&gt;/);
 assert.doesNotMatch(html,/<atelier>|<matériel>/);
});

test('Un énoncé crée des champs modifiables, jamais des actions ni des réponses',()=>{
 const fields=fieldsFrom('Quand je récupère un ordinateur, noter son état, photographier les dégâts, lister les accessoires et imprimer une étiquette');
 assert.deepEqual(fields.map(f=>f.kind),['text','photo','text']);
 assert.match(fields[2].label,/Accessoires/);
 assert.deepEqual(fieldsFrom("Largeur\nCocher : Carton rendu\nPhoto : Emballage\nLargeur"),[
   {kind:'text',label:'Largeur'},{kind:'check',label:'Carton rendu'},{kind:'photo',label:'Emballage'}]);
 assert.deepEqual(fieldsFrom(''),[]);
 assert.equal(asText(sample,['Bon','oui']),'Accueil\nÉtat\u00a0: Bon\nBon reçu\u00a0: Oui');
 assert.equal(asText({title:'Photo',fields:[{kind:'photo',label:'Image'}]},['privé']),'Photo');
 assert.equal(kitSchema.safeParse({...kit,tools:[{...sample,code:'à refuser'}]}).success,false);
});

test('Les alertes tiennent compte de la prestation et du lieu, à la saisie et au retour sur les travaux passés',()=>{
 const r=defineRule('Je suis parti sans le bon connecteur');
 assert.equal(r.place,'onsite');
 assert.equal(defineRule('Un client particulier sans accessoires').place,'any');
 assert.equal(defineRule('Il manque les accessoires').message,'');
 assert.match(r.message,/connecteur/i);
 const rule={...r,topic:'Reparation',place:'workshop'};
 assert.equal(applies(rule,history[0]),true);
 assert.equal(applies(rule,visit(1,{place:'remote'})),false);
 assert.equal(applies({...rule,topic:'PC'},visit(1,{label:'PCport'})),false);
 const rows=[...history,visit(4,{state:'annule'}),visit(5,{state:'plan'}),visit(6,{label:'Coupe'})];
 const result=review(rule,rows);
 assert.equal(result.total,4);
 assert.deepEqual(result.hits.map(v=>v.id).sort(),history.map(v=>v.id).sort());
 assert.equal(kitSchema.safeParse({...kit,rules:[{...r,topic:'',place:'any'}]}).success,false);
});

test('Le comptage est désactivé au départ, limité au menu Ajouter et indépendant des formulaires',()=>{
 assert.equal(countChoice(null,'task'),null);
 const once=countChoice({},'task'),twice=countChoice(once,'task');
 assert.deepEqual(frequent(twice),[]);
 const counts=countChoice(countChoice(twice,'task'),'device');
 assert.deepEqual(frequent(counts),['task']);
 assert.deepEqual(counts,{task:3,device:1});
 assert.deepEqual(once,{task:1});
 assert.deepEqual(frequent(null),[]);
 const pin={action:'task',title:'Mon rappel'};
 assert.ok(kitSchema.safeParse({...kit,pin}).success);
 for(const wrong of [{...pin,count:3},{...pin,action:'payment'},{...pin,title:''}]){
  assert.equal(kitSchema.safeParse({...kit,pin:wrong}).success,false);
 }
});

test('Une suggestion repose sur trois occurrences distinctes, sans client ni prix ni texte du compte rendu',()=>{
 const mixed=[...history,visit(4,{minutes:30}),visit(5,{state:'annule'}),visit(6,{place:'remote'})];
 assert.deepEqual(ideas(mixed.slice(1),[]),[]);
 const [proposal]=ideas(mixed,[]);
 assert.equal(proposal.count,3);
 assert.deepEqual(proposal.tool.preset,{place:'workshop',minutes:60,label:'Réparation PC'});
 assert.deepEqual(proposal.tool.fields.map(f=>f.label),['État','Accessoires']);
 assert.doesNotMatch(JSON.stringify(proposal),/confidentiel|chargeur|price|clientId/);
 assert.deepEqual(ideas(mixed,[proposal.tool]),[]);
 assert.deepEqual(ideas([history[0],history[0],history[0]],[]),[]);
 assert.deepEqual(ideas(history.map(v=>({...v,label:'PC de paul@example.fr'})),[]),[]);
});

test('Les anciens profils restent valides, une fiche remplie ne rentre pas dans un modèle',()=>{
 const profile={...newCompany(),name:'Équipe A',contact:'Nom'};
 assert.deepEqual(companySchema.parse(profile),profile);
 assert.equal(companySchema.safeParse({...profile,kit}).success,true);
 for(const wrong of [{tools:Array(13).fill(sample)},{tools:[{...sample,fields:[{kind:'text',label:'Nom',value:'privé'}]}]},
   {rules:[{topic:'PC',place:'any',message:''}]},{parts:[{name:'test',spacing:-1}]}]){
   assert.equal(companySchema.safeParse({...profile,kit:{...kit,...wrong}}).success,false);
 }
});

test('Les outils restent dans l’entreprise, avec la révision du profil',async()=>{
 const {user,read,site}=await shop();
 const {company,space}=await read();
 const other=await site.enter('voisin@exemple.fr');
 const next={...company,kit};
 assert.equal((await user.company(next,space)).status,200);
 assert.equal((await user.company(next,space)).status,409);
 assert.deepEqual((await read()).company.kit,kit);
 assert.equal((await other.read()).company?.kit,undefined);
});

test('La sauvegarde et le dossier à emporter conservent les réglages des outils',async()=>{
 const company={...newCompany(),name:'Équipe A',contact:'Nom',kit:{...kit,pin:{action:'task',title:'Rappeler'}}};
 const snapshot={company,space:'a'.repeat(64),day:'2026-12-27',rows:arrange([]),book:emptyBook()};
 const password=crypto.randomUUID();
 const saved=await sealBackup(snapshot,password);
 assert.deepEqual((await openBackup(saved,password)).company.kit,company.kit);
 const {files}=await handover(snapshot,{at:'2026-12-27T13:32:00.000Z'});
 const read=name=>new TextDecoder().decode(files.find(f=>f.name===name).data);
 assert.deepEqual(JSON.parse(read('tout.json')).company.kit,company.kit);
 const csv=read('entreprise.csv');
 for(const name of ['Accueil','Rappeler','Vérifier la prise','Poignée test'])assert.ok(csv.includes(name));
});

test('Entraxe calculé dans les pixels du cliché, valeurs invalides écartées et classement explicable',()=>{
 const points=[{x:0,y:0},{x:30,y:40},{x:20,y:90},{x:68,y:90}];
 assert.equal(measure(points,100),96);
 assert.equal(measure(points.slice(0,3),100),null);
 assert.equal(measure([points[0],points[0],...points.slice(2)],100),null);
 assert.equal(measure(points,0),null);
 assert.equal(readMM('96,5'),96.5);
 assert.equal(readMM('0,0',true),0);
 for(const bad of ['','-1','10cm','0','Infinity','1e6'])assert.equal(readMM(bad),null);
 const parts=[{name:'A',spacing:96.5},{name:'B',spacing:122},{name:'C',spacing:96}];
 assert.deepEqual(rank(parts,96,0.5).map(x=>[x.name,x.diff]),[['C',0],['A',0.5]]);
 assert.equal(parts[0].name,'A');
 assert.match(pattern(96),/width="116mm"/);
 assert.equal(pattern(0),null);
 assert.equal(pattern(1000),null);
});
