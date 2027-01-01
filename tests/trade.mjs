import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {openBase,asD1} from './support/base.mjs';
import {openSite} from './support/site.mjs';
import {recordsRequest} from '../lib/records-service.ts';
import {warm} from '../app/later.tsx';
import {arrange,newPerson,newVisit,newTask,newDevice,newExpense,normalized,recordSchema} from '../app/model.ts';
import {newCompany,suggestions,visible,visitFor} from '../app/company.ts';
import {families,modules,tradeIds,trades} from '../app/trades.ts';
import {findTrades} from '../app/findTrades.ts';
import {Workspace,menuFor} from '../app/ui.tsx';
import {Screens} from '../app/screens.tsx';
import {Dialogs} from '../app/dialogs.tsx';
import {MonthCalendar} from '../app/operations.tsx';
import {ModuleChoice,TradeChoice} from '../app/Setup.tsx';
import {Welcome} from '../app/Welcome.tsx';

const day='2026-12-24';
const leak={id:crypto.randomUUID(),label:'Recherche de fuite',price:9000,minutes:90,place:'onsite'};
const boiler={...leak,id:crypto.randomUUID(),label:'Remplacement du ballon',price:null};
const plumber={...newCompany(),rev:1,name:'Martin Plomberie',contact:'Léa Martin',trade:'plombier',services:[leak,boiler],travel:2500};

const client={...newPerson(),name:'Cliente de contrôle'};
const rows=[client,
  {...newVisit(day,client.id),label:'Visite prévue'},
  {...newVisit(day,client.id),label:'Visite terminée',state:'fini',price:5000},
  {...newVisit(day,client.id),label:'Offre en attente',state:'devis',price:7000},
  {...newTask(day,client.id),label:'Commander la pièce'},
  {...newDevice(client.id),label:'Ballon 200 litres',maintenance:day},
  {...newExpense(day),label:'Achat de raccords',category:'Autre',amount:100}];
// Même contenu que l'application : les fiches d'un module désactivé sont retirées avant l'affichage.
function render(company,{page='home',panel,view,entries=rows}={}){
  const store=visible(arrange(entries),company);
  const value={day,date:day,page,company,rows:store,agreements:[],online:true,getPerson:id=>store.people.find(p=>p.id===id)};
  return html(el(Workspace.Provider,{value},view?el(view):panel?el(Dialogs,{panel}):el(Screens)));
}

test('Chaque métier prêt ouvre une entreprise avec ses prestations, sans prix inventé',async()=>{
  for(const trade of Object.keys(trades)){
    // Une base neuve par métier : la limite de connexions par adresse arrêterait la treizième.
    const user=await openSite('artisan@exemple.fr').enter('artisan@exemple.fr'),company={...newCompany(),name:'Essai',contact:'Camille',trade};
    assert.equal((await user.company({...company,services:suggestions(company)})).status,200,trade);
    const saved=(await user.read()).company;
    assert.equal(saved.trade,trade);
    assert.ok(saved.services.length>=5,trade);
    assert.ok(saved.services.every(s=>s.price===null),trade);
    // Ces noms arrivent tels quels sur les devis : ni doublon, ni chiffre, ni apostrophe droite.
    const names=saved.services.map(s=>s.label);
    assert.equal(new Set(names.map(normalized)).size,names.length,trade);
    assert.ok(names.every(name=>!/[0-9€']/.test(name)),trade);
  }
});

test('La fiche matériel propose les types du métier, puis « Autre »',()=>{
  const followed=Object.entries(trades).filter(([,{follow}])=>follow);
  assert.equal(followed.length,55);
  for(const [trade,{devices}] of followed){
    const form=render({...plumber,trade},{panel:{type:'device',row:newDevice(client.id)}});
    const [,list]=form.match(/<select name="family">(.*?)<\/select>/),types=[...list.matchAll(/<option[^>]*>([^<]*)</g)].map(m=>m[1]);
    assert.deepEqual(types,devices,trade);
    assert.ok(types.length>=4&&types.at(-1)==='Autre'&&new Set(types).size===types.length,trade);
    for(const family of types)assert.ok(recordSchema.safeParse({...newDevice(client.id),label:'Essai',family}).success,trade+' : '+family);
  }
  // Un métier sans rien à suivre n'annonce aucun type.
  for(const [trade,{follow,devices}] of Object.entries(trades))assert.equal(!!follow,devices.length>0,trade);
});

test('Le module Matériel emploie les mots du métier : véhicule, élément, appareil ou animal',()=>{
  const expected={
    mecanicien:['Véhicules','Véhicule','Nouveau véhicule','Fiche véhicule','Aucun véhicule enregistré','Ajouter le premier véhicule','Marque et modèle','Immatriculation ou n° de série'],
    macon:['Matériel','Élément','Nouvel élément','Fiche élément','Aucun élément enregistré','Ajouter le premier élément','Désignation','Référence'],
    plombier:['Matériel','Appareil','Nouvel appareil','Fiche appareil','Aucun appareil enregistré','Ajouter le premier appareil','Marque et modèle','Numéro de série'],
    toiletteur:['Animaux','Animal','Nouvel animal','Fiche animal','Aucun animal enregistré','Ajouter le premier animal','Nom de l’animal','Numéro de puce ou de tatouage']
  };
  const all=Object.values(expected).flat();
  for(const [trade,words] of Object.entries(expected)){
    const company={...plumber,trade},known={...newDevice(client.id),label:'Essai',rev:1};
    const seen=[render(company),render(company,{page:'devices'}),render(company,{page:'devices',entries:[client]}),render(company,{page:'devices',entries:[]}),
      render(company,{panel:{type:'device',row:newDevice()},entries:[]}),
      ...[{type:'new'},{type:'more'},{type:'search'},{type:'contact',id:client.id},{type:'device',row:newDevice(client.id)},{type:'device',row:known}].map(panel=>render(company,{panel})),
      html(el(ModuleChoice,{trade,active:[],choose(){}}))].join('\n').toLowerCase();
    for(const word of words)assert.ok(seen.includes(word.toLowerCase()),trade+' : '+word);
    for(const word of all.filter(w=>!words.includes(w)))assert.ok(!seen.includes(word.toLowerCase()),trade+' parle de : '+word);
    assert.equal(menuFor(company).find(m=>m.id==='devices').name,words[0]);
  }
});

test('Un numéro de série ou une immatriculation en double est signalé, pas une référence commune à plusieurs clients',()=>{
  const twice={...newDevice(client.id),label:'Déjà enregistré',serial:'AB-123',rev:1};
  const seen=trade=>{
    const company={...plumber,trade},entries=[client,twice];
    return [render(company,{page:'devices',entries}),render(company,{entries,panel:{type:'device',row:{...newDevice(client.id),serial:'ab 123'}}})];
  };
  for(const [trade,line,warned] of [['plombier','>Nº AB-123<',true],['mecanicien','>AB-123<',true],['peintre','>Réf. AB-123<',false]]){
    const [list,form]=seen(trade);
    assert.ok(list.includes(line),trade+' : '+line);
    assert.equal(/figure déjà sur la fiche «\sDéjà enregistré\s»/.test(form),warned,trade);
  }
});

test('Les écrans ne parlent pas d’informatique aux autres métiers',()=>{
  const panels=[{type:'new'},{type:'more'},{type:'contact',id:client.id},{type:'device',row:newDevice(client.id)},
    {type:'visit',row:visitFor(plumber,day,client.id)},{type:'expense',row:newExpense(day)}];
  const seen=[...menuFor(plumber).map(m=>render(plumber,{page:m.id})),...panels.map(panel=>render(plumber,{panel}))].join('\n');
  assert.doesNotMatch(seen,/Disque|SSD|Wi-Fi|\bPC\b|[Ii]mprimante|monitor-smartphone/);
});

test('Les prestations proposées complètent le catalogue, sans doublon ni remplacement',()=>{
  const fresh={...plumber,services:[]},all=suggestions(fresh);
  const mine={...all[0],label:all[0].label.toUpperCase(),price:9000};
  assert.deepEqual(suggestions({...fresh,services:[mine]}).map(s=>s.label),all.slice(1).map(s=>s.label));
  assert.deepEqual(suggestions({...fresh,services:all}),[]);
});

test('Une prestation du catalogue remplit la fiche aux prix de l’entreprise',()=>{
  const v=visitFor(plumber,day,client.id,leak);
  assert.deepEqual([v.clientId,v.service,v.label,v.price,v.minutes,v.travel,v.place],[client.id,leak.id,'Recherche de fuite',9000,90,2500,'onsite']);
  const far=visitFor(plumber,day,'',{...leak,place:'remote'});
  assert.deepEqual([far.place,far.travel],['remote',0]);
  // Sans prix fixé ni prestation choisie, aucun montant n'apparaît tout seul.
  assert.equal(visitFor(plumber,day,'',boiler).price,0);
  const free=visitFor(newCompany(),day);
  assert.deepEqual([free.service,free.label,free.price,free.travel],['custom','',0,0]);
});

test('Le catalogue et la fiche affichent les prestations de l’entreprise, avec les prix à définir',()=>{
  const page=render(plumber,{page:'rates'});
  assert.match(page,/Recherche de fuite[\s\S]*?90\s€/);
  assert.match(page,/Remplacement du ballon[\s\S]*?Prix à définir/);
  assert.match(page,/Déplacement[\s\S]*?25\s€/);
  const form=render(plumber,{panel:{type:'visit',row:visitFor(plumber,day)}});
  assert.match(form,new RegExp('<option value="'+leak.id+'">Recherche de fuite · 90\\s€</option>'));
  assert.match(form,new RegExp('<option value="'+boiler.id+'">Remplacement du ballon</option>'));
  for(const name of [leak.label,boiler.label])assert.ok(!render({...plumber,services:[]},{page:'rates'}).includes(name));
});

test('Un module désactivé disparaît de tous les écrans, les autres restent',async()=>{
  await warm();
  const traces={
    estimates:/Devis|devis|Estimation|Offre en attente/,rates:/Catalogue|Recherche de fuite/,
    tasks:/Rappel|rappel|Commander la pièce/,devices:/Matériel|Appareil|Maintenance|Ballon 200 litres/,
    pipeline:/Prospect|prospect|Affaire/,loading:/Chargement/,templates:/Modèles|Retrouver une pièce/,stock:/Stock|Fournisseurs/,tools:/Outillage|Déclarer un vol/,vehicles:/Carnet de bord|Contrôle technique/,profit:/Rentabilité|Temps passé|salaire net/,contracts:/Contrats|Planifier le passage/,support:/\bSAV\b/,team:/Équipe/,portal:/Espace client|Nouvelles du chantier|Faire signer à distance/,card:/Carte de visite/,papers:/Documents|Papiers de l’entreprise/,site:/(?<![">])Site internet|Demander un avis|Montage avant et après/,network:/Entraide|Passer un chantier/,disputes:/Litiges|Il conteste ou ne paie pas/,estates:/Syndics et mairies|Chorus Pro/,
    finance:/Finances|Dépense|dépense|Bilan|Encaissements|Achat de raccords/,billing:/[Ff]actur/
  };
  // « Site internet » est aussi une origine de client, au choix dans une liste : seul le nom écrit au menu compte.
  const everything=active=>{
    const company={...plumber,modules:active};
    const panels=[{type:'new'},{type:'more'},{type:'search'},{type:'contact',id:client.id},{type:'visit',row:visitFor(company,day)},
      ...rows.filter(r=>r.kind==='visit'&&r.state!=='devis').map(r=>({type:'detail',id:r.id}))];
    return [...menuFor(company).filter(m=>m.id!=='settings').map(m=>render(company,{page:m.id})),
      ...panels.map(panel=>render(company,{panel})),render(company,{view:MonthCalendar}),
      menuFor(company).map(m=>m.name).join(' ')].join('\n');
  };
  const all=modules.map(m=>m.id),complete=everything(all);
  assert.deepEqual(Object.keys(traces).sort(),[...all].sort());
  for(const id of all){
    assert.match(complete,traces[id],id);
    const without=everything(all.filter(m=>m!==id));
    assert.doesNotMatch(without,traces[id],id);
    for(const other of all.filter(m=>m!==id))assert.match(without,traces[other],id+' retire aussi '+other);
  }
  // Le cœur de l'application ne se désactive pas.
  const minimum=everything([]);
  for(const text of ['Planning','Clients','Visite prévue','Cliente de contrôle'])assert.ok(minimum.includes(text),text);
});

test('Une entreprise enregistrée avant les métiers s’ouvre encore',async()=>{
  const request=new Request('https://arwetowa.test/api/records',{headers:{'Sec-Fetch-Site':'same-origin'}});
  const answer=await recordsRequest(request,async()=>({account:'a',company:'ancienne',role:'gerant'}),asD1(openBase('ancienne')));
  assert.deepEqual((await answer.json()).company,newCompany());
});

const text=markup=>markup.replaceAll('&amp;','&');
const radios=markup=>[...text(markup).matchAll(/<input[^>]*type="radio"[^>]*><b>([^<]*)<\/b>/g)].map(m=>m[1]);
test('Soixante-treize métiers sont proposés à l’ouverture, par famille, sans en cocher un d’avance',()=>{
  const view=html(el(Welcome,{submit:async()=>''}));
  const groups=[...text(view).matchAll(/<fieldset[^>]*><legend>([^<]*)<\/legend>(.*?)<\/fieldset>/g)].map(([,family,list])=>[family,radios(list)]);
  assert.deepEqual(groups,[
    ['Métiers du bâtiment',['Carreleur','Charpentier / Zingueur','Chauffagiste','Climaticien','Couvreur','Cuisiniste / Agenceur','Électricien','Façadier / ITE',
      'Maçon','Menuisier','Métallier / Ferronnier / Soudeur','Parqueteur / Solier','Peintre','Plaquiste / Plâtrier','Plombier','Poseur fenêtres, stores & volets',
      'Serrurier','Terrassier / Assainissement','Vitrier']],
    ['Automobile, Moto & Mobilité',['Carrossier / Débosseleur','Mécanicien automobile','Mécanicien moto & scooter','Monteur de pneus à domicile',
      'Préparateur esthétique auto (Detailing)','Préparateur moteur / Reprogrammation','Réparateur vélos & trottinettes','Vitrage auto / Covering & PPF']],
    ['Énergie, Domotique & Sécurité',['Antenniste & installateur réseau','Installateur alarmes & vidéosurveillance','Installateur bornes de recharge (IRVE)',
      'Installateur photovoltaïque','Installateur portails & automatismes','Intégrateur domotique']],
    ['Hygiène & Traitement',['Déboucheur / Hydrocurage','Dératiseur / Désinsectiseur (3D)','Nettoyage pro & fin de chantier','Nettoyeur textiles à domicile',
      'Nettoyeur toitures & façades','Ramoneur']],
    ['Extérieurs & Espaces verts',['Élagueur / Arboriste','Installateur arrosage & robots tondeuses','Jardinier-paysagiste','Pisciniste',
      'Poseur pergolas, clôtures & terrasses']],
    ['Tech & Maintenance spécialisée',['Dépanneur informatique','Électromécanicien / Maintenance industrielle','Frigoriste / Maintenance CHR',
      'Installateur audiovisuel & sono','Réparateur d’électroménager','Réparateur motoculture','Réparateur smartphones & consoles']],
    ['Services sur place',['Agent de ménage','Débarras de maisons','Déménageur','Laveur de vitres','Petits travaux']],
    ['Métiers à rendez-vous',['Coach sportif','Coiffeur à domicile','Éducateur canin','Esthéticienne','Maquilleur','Professeur particulier','Prothésiste ongulaire','Toiletteur']],
    ['Freelances de bureau',['Consultant','Développeur web','Formateur','Gestionnaire de réseaux sociaux','Graphiste','Photographe','Rédacteur','Traducteur','Vidéaste']]
  ]);
  assert.equal(groups.flatMap(([,names])=>names).length,73);
  for(const [family,names] of groups)assert.deepEqual(names,names.toSorted((a,b)=>a.localeCompare(b,'fr')),family+' : ordre alphabétique');
  assert.doesNotMatch(view,/checked|Ton choix/);
});

test('Les familles sont repliées à l’ouverture. Un métier choisi garde sa famille ouverte et son nom affiché',()=>{
  const opened=markup=>[...text(markup).matchAll(/<details([^>]*)><summary>([^<]*)/g)].filter(([,attributes])=>/ open/.test(attributes)).map(m=>m[2].trim());
  const first=html(el(Welcome,{submit:async()=>''}));
  assert.equal(first.match(/<details/g)?.length,families.length);
  assert.deepEqual(opened(first),[]);
  const back=html(el(TradeChoice,{trade:'frigoriste',query:'',choose(){}}));
  assert.deepEqual(opened(back),['Tech & Maintenance spécialisée']);
  assert.match(back,/Ton choix[^<]*<b>Frigoriste \/ Maintenance CHR<\/b>/);
});

test('La recherche trouve un métier par son nom, son activité ou une prestation',()=>{
  for(const id of tradeIds)assert.equal(findTrades(trades[id].name)[0],id,id);
  const first={
    'électricité':'electricien','plomberie':'plombier','menuiserie':'menuisier','serrurerie':'serrurier','vitrerie':'vitrier','couverture':'couvreur',
    'maçonnerie':'macon','placo':'plaquiste','garage':'mecanicien','garagiste':'mecanicien','jardinage':'jardinier','ménage':'menage',
    'rats':'nuisible','téléphone':'smartphone','ordinateur':'informatique','lave-linge':'electromenager','jardin':'jardinier','salle de bain':'plombier','gros oeuvre':'macon','caméra':'alarme','panneaux solaires':'photovoltaique','clim':'climaticien',
    'coiffeuse':'coiffeur','coiffure':'coiffeur','beauté':'estheticienne','maquillage':'maquilleur','ongles':'ongles','coaching':'coach','soutien scolaire':'professeur','dressage':'educateurcanin','toilettage':'toiletteur',
    'déménagement':'demenageur','encombrants':'debarras','bricolage':'bricolage','homme à tout faire':'bricolage','femme de ménage':'menage',
    'site internet':'developpeur','logo':'graphiste','community manager':'reseaux','rédaction':'redacteur','traduction':'traducteur','formation':'formateur','conseil':'consultant','photographie':'photographe','tournage':'videaste'
  };
  for(const [typed,id] of Object.entries(first))assert.equal(findTrades(typed)[0],id,typed);
  // Sans accent, en majuscules, au pluriel, avec un petit mot ou un trait d'union.
  for(const typed of ['velo','VÉLO','vélos','réparateur de vélo'])assert.equal(findTrades(typed)[0],'velo',typed);
  assert.deepEqual(findTrades('canapés'),['textile']);
  assert.deepEqual(findTrades('punaise de lit'),['nuisible']);
  assert.deepEqual(findTrades('wifi'),findTrades('Wi-Fi'));
  assert.ok(findTrades('wifi').includes('antenniste')&&findTrades('wifi').includes('informatique'));
  // Un mot se cherche depuis son début : « eau » ne ramène ni tableau ni réseau.
  assert.ok(!findTrades('eau').some(id=>['electricien','antenniste','vitrier'].includes(id)));
  // Le nom d'une famille montre toute la famille, et précise un métier.
  assert.deepEqual(findTrades('bâtiment'),tradeIds.filter(id=>trades[id].family==='Métiers du bâtiment'));
  assert.deepEqual(findTrades('peintre en bâtiment'),['peintre']);
  // « Installateur » ou « réparateur » dit peu : le mot suivant décide.
  const said={'installateur de cuisine':'cuisiniste','réparateur de chaudière':'chauffagiste','poseur de parquet':'parqueteur','monteur de cuisine':'cuisiniste',
    'dépanneur chauffage':'chauffagiste','artisan plombier':'plombier','laveur de vitres':'vitres','nettoyeur de vitres':'vitres','coiffeur à domicile':'coiffeur','professeur de musique':'professeur'};
  for(const [typed,id] of Object.entries(said))assert.equal(findTrades(typed)[0],id,typed);
  assert.equal(findTrades('installateur').length,7);
  // Deux métiers dans la même entreprise : les deux sont proposés.
  assert.deepEqual(findTrades('plombier chauffagiste'),['chauffagiste','plombier']);
  assert.equal(findTrades('fosse septique')[0],'terrassier');
  // Un mot commun à plusieurs métiers les montre tous.
  assert.deepEqual(findTrades('chien'),['educateurcanin','toiletteur']);
  for(const [typed,ids] of [['ménage',['menage','nettoyage']],['vitre',['vitres','vitrier','vitrageauto']],['toilettes',['plombier','toiletteur']],['photo',['photographe']],['vidéo',['videaste','audiovisuel']]])
    for(const id of ids)assert.ok(findTrades(typed).includes(id),typed+' : '+id);
  // Une ou deux lettres : les noms suffisent, sinon presque tout ressort.
  assert.ok(findTrades('p').includes('plombier')&&!findTrades('p').includes('vitrier'));
  assert.deepEqual([findTrades('TV')[0],findTrades('PC')[0],findTrades('WC')[0]],['antenniste','informatique','plombier']);
  for(const typed of ['boulanger','boulanger à domicile'])assert.deepEqual(findTrades(typed),[],typed);
});

test('Pendant une recherche, seuls les métiers trouvés sont affichés, avec leur nombre',()=>{
  const search=(query,trade='')=>html(el(TradeChoice,{trade,query,choose(){}}));
  assert.deepEqual(radios(search('vélo')),['Réparateur vélos & trottinettes']);
  assert.match(search('vélo'),/role="status">1 métier trouvé</);
  assert.match(search('nettoyage'),/role="status">\d+ métiers trouvés</);
  assert.doesNotMatch(search('vélo'),/<details/);
  assert.deepEqual(radios(search('boulanger')),[]);
  assert.match(search('boulanger'),/role="status">Aucun métier trouvé/);
  // Le métier déjà choisi reste écrit, même s'il n'est pas dans les résultats.
  assert.match(search('vélo','plombier'),/Ton choix[^<]*<b>Plombier<\/b>/);
  assert.equal(search('  ').match(/<details/g)?.length,families.length);
});

test('Les réglages reprennent le métier actuel dans une liste courte, et annoncent le prévu comme tel',()=>{
  const settings=render(plumber,{panel:{type:'modules'}});
  assert.match(settings,/Prévu[^<]*appel raté/);
  assert.doesNotMatch(settings,/type="radio"/);
  assert.equal(settings.match(/<optgroup/g)?.length,families.length);
  assert.equal(settings.match(/<option /g)?.length,tradeIds.length);
  assert.deepEqual(settings.match(/<option[^>]*selected=""[^>]*>[^<]*/g),['<option value="plombier" selected="">Plombier']);
});
