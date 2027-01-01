import {readdirSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as h} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {companySchema,newCompany,newService} from '../app/company.ts';
import {newPerson,newVisit,shift} from '../app/model.ts';
import {awayOn,backOn,faceOf,lookOf,missing,newSite,openToday,reserved,siteSchema,slugFrom,structured,titleOf,usualWeek} from '../app/site.ts';
import {freeSlots} from '../app/booking.ts';
import {cover,promoText,touch} from '../app/promo.ts';
import {SiteDocument} from '../app/SitePage.tsx';
import {toHtml} from '../lib/html.ts';
import {seller as issuer} from './support/shop.mjs';

// Le site d'une entreprise : ce qu'il montre, ce qui lui manque, ses horaires et ses créneaux.
const day='2027-03-08'; // un lundi
const week=usualWeek();
const firm=(site={},more={})=>companySchema.parse({...newCompany(),rev:1,name:'Martin Plomberie',contact:'Paul Martin',phone:'06 11 22 33 44',email:'contact@martin.fr',address:'1 rue de l’Essai\n68000 Colmar',trade:'plombier',
  services:[{...newService(),label:'Recherche de fuite',price:9000},{...newService(),label:'Remplacement d’un chauffe-eau',price:null}],
  site:{...newSite(),slug:'martin-plomberie',about:'Plombier depuis 2009.',zone:['Colmar','Turckheim'],week,...site},...more});
const show=(company,live={})=>toHtml(h(SiteDocument,{face:faceOf({company,issuer,logo:'',day}),live:{away:null,reviews:[],removed:0,day,...live},origin:'https://exemple.fr',style:'',index:true}));

test('Une adresse de site se lit, se propose, et ne prend pas celle d’une page d’Arwetowa',()=>{
  assert.deepEqual(['Martin Plomberie','  Élec’Azur & Fils ','L’Atelier du Vélo à Saint-Louis, réparation et vente de cycles','!!!'].map(slugFrom),['martin-plomberie','elec-azur-fils','l-atelier-du-velo-a-saint-louis','']);
  for(const slug of ['ab','Martin','martin--plomberie','-martin','martin-','martin plomberie','é'.repeat(5),'x'.repeat(41)])assert.ok(!siteSchema.safeParse({...newSite(),slug}).success,slug);
  assert.ok(siteSchema.safeParse({...newSite(),slug:'martin-68'}).success);assert.ok(reserved('demande')&&reserved('arwetowa')&&!reserved('martin'));
  // Une page de l'application ne devient jamais le nom d'une entreprise : on la prendrait pour la nôtre.
  assert.deepEqual(readdirSync('app',{withFileTypes:true}).filter(d=>d.isDirectory()&&d.name!=='fonts'&&!reserved(d.name)).map(d=>d.name),[]);
});
test('Un profil d’avant n’a pas de site : il en reçoit un, vide et fermé',()=>{
  const {site,away,referral,...before}=newCompany(),after=companySchema.parse({...before,name:'A',contact:'B',phone:'06'});
  assert.deepEqual([after.site,after.away,after.referral],[site,away,referral]);assert.deepEqual([site.slug,away.from,referral.on],['','',false]);
});
test('Le site ne montre que ce que l’artisan a choisi',()=>{
  const all=faceOf({company:firm(),issuer,logo:'',day});
  assert.deepEqual([all.name,all.job,all.city,all.look],['Martin Plomberie','Plombier','Colmar','enseigne']);
  assert.deepEqual(all.services.map(s=>[s.label,s.price]),[['Recherche de fuite',9000],['Remplacement d’un chauffe-eau',null]]);
  const quiet=faceOf({company:firm({shows:['services']}),issuer,logo:'',day});
  assert.deepEqual([quiet.services.map(s=>s.price),quiet.week,quiet.zone,quiet.address,quiet.quote,quiet.booking,quiet.rates],[[null,null],null,[],'',false,false,null]);
  assert.equal(faceOf({company:firm({shows:[]}),issuer,logo:'',day}).services.length,0);
  // Rien d'autre du profil n'en sort : ni ses étapes, ni ses taux, ni ses agences.
  const text=JSON.stringify(faceOf({company:{...firm(),stages:[{id:'x',label:'SECRET'}],branches:['SECRET'],pay:{basis:'takings',rate:42.42}},issuer:{...issuer,instructions:'SECRET-IBAN'},logo:'',day}));
  assert.ok(!/SECRET|42\.42/.test(text));
});
test('Le modèle de départ suit le métier',()=>{
  const look=trade=>lookOf({...firm(),trade});
  assert.deepEqual([look('plombier'),look('coiffeur'),look('graphiste')],['enseigne','devanture','carnet']);
  assert.equal(lookOf(firm({look:'carnet'})),'carnet');
});
test('Ce qui manque avant de publier : la loi d’abord, puis les prix d’un dépanneur',()=>{
  const list=(company,who=issuer)=>missing(company,who).map(m=>[m.id,m.must]);
  assert.deepEqual(list(firm(),null).filter(([,must])=>must),[['legal',true]]);
  assert.deepEqual(list(firm({slug:''})).filter(([,must])=>must),[['slug',true]]);
  assert.deepEqual(list(firm({},{phone:'',email:''}),{...issuer,phone:'',email:''}).filter(([,must])=>must),[['reach',true]]);
  // Un site de dépannage affiche ses principaux prix (arrêté du 24 janvier 2017). Un graphiste n'y est pas tenu.
  const ids=(company,who=issuer)=>missing(company,who).map(m=>m.id);
  assert.ok(ids(firm()).includes('rates'));assert.ok(!ids(firm({rates:{...newSite().rates,hour:5500,trip:'35 € à moins de 20 km',quote:'free'}})).includes('rates'));
  assert.ok(!ids({...firm(),trade:'graphiste'}).includes('rates'));
  assert.ok(ids(firm()).includes('mediator'));assert.ok(!ids(firm(),{...issuer,mediator:'CM2C, 49 rue de Ponthieu'}).includes('mediator'));
});
test('Les horaires du jour, les fermetures et l’absence',()=>{
  const face=faceOf({company:firm(),issuer,logo:'',day});
  assert.equal(openToday(face.week,day,null),'Ouvert aujourd’hui de 8\u00a0h à 12\u00a0h et de 14\u00a0h à 18\u00a0h');
  assert.equal(openToday(face.week,'2027-03-14',null),'Fermé aujourd’hui');assert.equal(openToday(face.week,'2027-05-01',null),'Fermé aujourd’hui, jour férié');
  const away={from:'2027-03-08',until:'2027-03-19',text:'Congés'};
  assert.equal(openToday(face.week,day,away),'Absent jusqu’au vendredi 19 mars 2027');
  assert.deepEqual(['2027-03-07','2027-03-08','2027-03-19','2027-03-20'].map(d=>awayOn(away,d)),[false,true,true,false]);
  // Le retour est le premier jour ouvert qui suit, pas forcément le lendemain.
  assert.equal(backOn(away,week),'2027-03-22');assert.equal(backOn({...away,until:'2027-03-23'},week),'2027-03-24');
});
test('Le titre et les données pour les moteurs de recherche ne disent que du vrai',()=>{
  const face=faceOf({company:firm(),issuer,logo:'',day});assert.equal(titleOf(face),'Martin Plomberie, plombier à Colmar');
  assert.equal(titleOf(faceOf({company:firm({hook:'Votre salle de bain sans surprise'}),issuer,logo:'',day})),'Votre salle de bain sans surprise, Martin Plomberie');
  const data=structured(face,'https://exemple.fr/s/martin-plomberie');
  assert.deepEqual([data['@type'],data.telephone,data.address.addressLocality,data.areaServed],['Plumber','06 11 22 33 44','Colmar',['Colmar','Turckheim']]);
  assert.deepEqual(data.openingHoursSpecification[0],{'@type':'OpeningHoursSpecification',dayOfWeek:['Monday','Tuesday','Wednesday','Thursday','Friday'],opens:'08:00',closes:'12:00'});
  // Google n'accepte pas qu'une entreprise note elle-même ses avis : aucune étoile n'y est.
  assert.ok(!('aggregateRating' in data)&&!('review' in data));
});
test('La page publiée est celle de l’aperçu, et un texte piégé y reste du texte',()=>{
  const trap='<img src=x onerror=alert(1)>"\'</script><script>alert(2)</script>&amp;',company=firm({hook:trap.slice(0,90),about:trap,zone:[trap.slice(0,60)]},{name:trap,contact:trap,services:[{...newService(),label:trap,price:1}]});
  const live={away:{from:day,until:shift(day,3),text:trap},reviews:[{id:'a',name:trap,stars:4,text:trap,date:day,published:day,edited:'',reply:trap}],removed:1};
  for(const look of ['enseigne','devanture','carnet']){
    const props={face:faceOf({company:{...company,site:{...company.site,look}},issuer,logo:'',day}),live:{...live,day},origin:'https://exemple.fr',style:'a{color:red}',index:true};
    const page=toHtml(h(SiteDocument,props));assert.equal(page,renderToStaticMarkup(h(SiteDocument,props)),look);
    assert.ok(!page.includes('<img src=x')&&!page.includes('<script>'));assert.equal(page.match(/<script/g).length,1,'une seule balise : les données des moteurs de recherche');
    assert.ok(!page.match(/<script[^>]*>([^]*?)<\/script>/)[1].includes('<'));
  }
});
test('Le site dit ce que la loi demande : qui, l’hébergeur, le médiateur, les prix et les avis',()=>{
  const company=firm({rates:{...newSite().rates,hour:5500,trip:'35 € à moins de 20 km',quote:'paid',price:3000}}),page=toHtml(h(SiteDocument,{face:faceOf({company,issuer:{...issuer,mediator:'CM2C, 49 rue de Ponthieu, 75008 Paris',phone:'0611223344'},logo:'',day}),live:{away:null,day,removed:2,reviews:[{id:'a',name:'Alice M.',stars:5,text:'Travail soigné',date:'2027-02-01',published:'2027-02-10',edited:'',reply:''}]},origin:'https://exemple.fr',style:'',index:true})).replace(/[\u00a0\u202f]/g,' ');
  for(const part of ['Martin Plomberie EI','SIREN 123456782','ITPRO68, 12 rue des Muguets','Cloudflare','101 Townsend','Signaler un contenu','CM2C','55 € TTC','35 € à moins de 20 km','Devis payant : 30 € TTC','Alice M.','1er février 2027','10 février 2027','Du plus récent au plus ancien','Aucune contrepartie','2 avis retirés'])assert.ok(page.includes(part),part);
  assert.ok(!show(firm()).includes('avis retiré'));
});
test('Les créneaux libres : horaires, préavis, jours fériés, travaux déjà pris et absence',()=>{
  const rule={minutes:60,notice:24,days:14},at=(more={})=>freeSlots({week,rule,visits:[],held:[],people:1,off:()=>0,away:null,alsace:false,now:{day,time:'10:00'},...more});
  const all=at();
  // Lundi 10 h, un jour de préavis : le premier créneau est mardi à 10 h.
  assert.deepEqual([all[0].date,all[0].times[0]],['2027-03-09','10:00']);assert.ok(!all.some(d=>d.date==='2027-03-13'||d.date==='2027-03-14'),'fermé le week-end');
  assert.deepEqual(all[1].times,['08:00','08:30','09:00','09:30','10:00','10:30','11:00','14:00','14:30','15:00','15:30','16:00','16:30','17:00']);
  const job={...newVisit('2027-03-10','c'),time:'09:00',minutes:90},busy=at({visits:[job]}).find(d=>d.date==='2027-03-10').times;
  assert.deepEqual(busy.slice(0,4),['08:00','10:30','11:00','14:00']);assert.ok(at({visits:[{...job,state:'annule'}]}).find(d=>d.date==='2027-03-10').times.includes('09:00'));
  // Deux personnes : l'autre reste libre. Un créneau déjà demandé en ligne est retenu.
  assert.ok(at({visits:[job],people:2}).find(d=>d.date==='2027-03-10').times.includes('09:00'));assert.ok(!at({visits:[job],people:2,held:[{date:'2027-03-10',time:'09:00',minutes:60}]}).find(d=>d.date==='2027-03-10').times.includes('09:00'));
  assert.ok(!at({people:2,off:d=>d==='2027-03-10'?2:0}).some(d=>d.date==='2027-03-10'));
  assert.ok(!at({away:{from:'2027-03-09',until:'2027-03-15',text:''}}).some(d=>d.date<'2027-03-16'));
  assert.ok(!freeSlots({week,rule,visits:[],held:[],people:1,off:()=>0,away:null,alsace:true,now:{day:'2027-03-24',time:'10:00'}}).some(d=>['2027-03-26','2027-03-29'].includes(d.date)),'le Vendredi saint en Alsace, puis le lundi de Pâques');
});
test('Le montage : la photo remplit sa case sans se déformer, et chaque zone cachée se pose et s’enlève d’un toucher',()=>{
  // Une photo large dans une case haute : on garde le milieu, à la bonne proportion.
  const wide=cover(1600,900,597,772);assert.ok(Math.abs(wide.w/wide.h-597/772)<1e-9);assert.deepEqual([wide.y,Math.round(wide.h),Math.round(wide.x*2+wide.w)],[0,900,1600]);
  const tall=cover(900,1600,597,772);assert.deepEqual([tall.x,Math.round(tall.w),Math.round(tall.y*2+tall.h)],[0,900,1600]);
  const one=touch([],.5,.5,.09,16/9);assert.deepEqual(one,[{x:.5,y:.5,r:.09}]);
  // Le même endroit l'enlève. Dans une photo large, la hauteur compte plus : la zone reste un rond.
  assert.deepEqual(touch(one,.52,.55,.09,16/9),[]);assert.deepEqual(touch(one,.5,.62,.09,16/9),[]);assert.equal(touch(one,.5,.72,.09,16/9).length,2);assert.equal(touch(one,.62,.5,.05,16/9).length,2);
  // Une plaque a une zone large : elle s'enlève d'un bout à l'autre, mais pas en touchant au-dessus.
  const plate=[{x:.5,y:.5,r:.2,h:.04,found:true}];assert.deepEqual(touch(plate,.68,.55,.05,16/9),[]);assert.equal(touch(plate,.5,.62,.05,16/9).length,2);assert.equal(touch(plate,.72,.5,.05,16/9).length,2);
});
test('Le texte du montage ne dit ni le nom du client, ni sa rue',()=>{
  const alice={...newPerson(),name:'Alice Muller',street:'2 rue du Port',city:'68300 Saint-Louis'},job={...newVisit(day,alice.id),label:'Salle de bains',place:'onsite'},company=firm();
  const text=promoText(company,job,alice,[],'https://arwetowa.test/s/martin');
  assert.ok(text.startsWith('Salle de bains à Saint-Louis (68300). À gauche avant, à droite après.'));assert.ok(text.includes(company.name)&&text.includes(company.phone)&&text.endsWith('/s/martin'));assert.ok(!/Alice|Muller|rue du Port/.test(text));
  // À l'atelier, la commune du client ne concerne personne.
  assert.ok(!promoText(company,{...job,place:'workshop'},alice,[],'').includes('Saint-Louis'));assert.ok(!promoText(company,job,undefined,[],'').includes(' à .'));
});
