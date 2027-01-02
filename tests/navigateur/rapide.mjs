// Un devis vite fait : le client se crée dans le devis, les lignes se suivent sans bouton, une TVA pour toutes, les prix du catalogue sur un écran.
// Un métier du bâtiment, un métier à rendez-vous et un indépendant, sur téléphone et sur ordinateur.
import {identity,journey,startCompany} from './outils.mjs';

const trades=[
  {trade:'Plombier',vat:'FR00123456782',lines:[['Dépose de la baignoire','180'],['Receveur de douche','420'],['Pose de carrelage','45','12']],visit:'Enregistrer l’intervention'},
  {trade:'Coiffeur à domicile',vat:'',lines:[['Coupe et brushing','45'],['Couleur','60'],['Soin','15','2']],visit:'Enregistrer le rendez-vous'},
  {trade:'Graphiste',vat:'FR00123456782',lines:[['Logo','600'],['Charte graphique','900'],['Carte de visite','40','3']],visit:'Enregistrer la mission'}
];
const accounts=[...trades.flatMap((_,i)=>['telephone','ordinateur'].map(size=>size+i+'@exemple.fr')),'redessin@exemple.fr'];

await journey({accounts},async site=>{
  const {check,sqlite}=site;
  const stored=(email,kind)=>sqlite.prepare('SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind=? AND a.email=?').all(kind,email).map(row=>JSON.parse(row.payload));
  // La page se redessine à l'instant où l'artisan choisit : le message « Enregistré », par exemple, s'efface. Le clavier va quand même où il faut.
  async function redrawn(){
    const {page}=await site.visitor('redessin@exemple.fr',{size:'telephone'}),dialog=page.getByRole('dialog'),press=name=>dialog.getByRole('button',{name,exact:true}).click();
    // Quatre secondes après l'ouverture, la page se redessine : un réseau lent se signale à ce moment-là. L'essai garde cette minuterie et la lance lui-même.
    // Laissée à elle-même, elle passait parfois trop tôt sur un ordinateur chargé, et l'essai attendait sans fin un dessin déjà fait.
    // React prévient cet outil juste après un dessin, avant ce que ce dessin doit encore faire.
    await page.addInitScript(()=>{const wait=window.setTimeout;window.setTimeout=(run,ms,...rest)=>ms===4000&&!window.redraw?(window.redraw=run,0):wait(run,ms,...rest);window.__REACT_DEVTOOLS_GLOBAL_HOOK__={supportsFiber:true,checkDCE(){},inject:()=>1,onCommitFiberUnmount(){},onPostCommitFiberRoot(){},onCommitFiberRoot(){
      const act=window.during;if(!act)return;
      window.during=null;for(const end=performance.now()+20;performance.now()<end;);queueMicrotask(act);
    }}});
    await startCompany(site,page,{trade:'Graphiste'});
    await page.getByRole('button',{name:'Ajouter',exact:true}).click();await press('Devis');
    await identity(dialog);await press('Enregistrer');await dialog.getByText('Nouveau devis').waitFor();
    const label=await page.evaluate(()=>new Promise(done=>{window.during=()=>{
      const list=document.querySelector('[aria-label="Ajouter depuis le catalogue"]');list.selectedIndex=2;list.dispatchEvent(new Event('change',{bubbles:true}));
      setTimeout(()=>done(document.activeElement.closest('label')?.firstChild.textContent),200);
    };setTimeout(window.redraw??(()=>done('aucun dessin')))}));
    check(label==='Prix (€)','la page se redessine au même instant : le clavier va quand même au prix ('+(label??'nulle part')+')');
  }
  await Promise.all([redrawn(),...trades.flatMap(({trade,vat,lines,visit},i)=>['telephone','ordinateur'].map(async size=>{
    const small=size==='telephone',email=size+i+'@exemple.fr',about=trade+', '+size+' : ',building=trade==='Plombier';
    // Une réponse coupée, voulue par l'essai, s'écrit dans la console.
    const {page,open,capture}=await site.visitor(email,{size,name:'rapide-'+trade.split(' ')[0].toLowerCase(),expected:/ERR_FAILED/}),main=page.getByRole('main'),dialog=page.getByRole('dialog');
    const field=name=>dialog.getByLabel(name,{exact:true}),press=name=>dialog.getByRole('button',{name,exact:true}).click(),list=name=>dialog.getByRole('combobox',{name,exact:true});
    const touch=place=>small?place.tap():place.click(),says=async(place=dialog)=>(await place.innerText()).replace(/\s+/g,' '),title=name=>dialog.locator('#modal-heading').getByText(name).waitFor();
    const focused=()=>page.evaluate(()=>document.activeElement?.closest('label')?.firstChild?.textContent??document.activeElement?.className),rows=()=>dialog.locator('.line-row').allInnerTexts().then(list=>list.map(text=>text.replace(/\s+/g,' ')));
    // Rien ne dépasse, même sur un petit téléphone.
    async function wide(what){
      const views=small?[390,360,320]:[1280],before=page.viewportSize(),over=[];
      for(const width of views){await page.setViewportSize({width,height:before.height});if(await dialog.evaluate(d=>d.scrollWidth>d.clientWidth+1||[...d.querySelectorAll('.bill-lines,.client-field,.price-line')].some(e=>e.scrollWidth>e.clientWidth+1)))over.push(width)}
      await page.setViewportSize(before);check(!over.length,about+what+' tient en largeur'+(over.length?', sauf à '+over.join(', ')+' px':''));
    }
    async function add(what){await page.getByRole('button',{name:'Ajouter',exact:true}).click();await press(what)}
    await startCompany(site,page,{trade});

    // Les prix du catalogue, sur un seul écran.
    await open('Catalogue');
    await touch(main.getByRole('button',{name:'Régler mes prix'}));
    await title('Mes prix');
    const prices=dialog.locator('.price-line input'),count=await prices.count(),names=await dialog.locator('.price-line span').allInnerTexts();
    check(count>2&&names.at(-1)==='Déplacement',about+count+' prix sur un seul écran, déplacement compris');
    await wide('l’écran des prix');
    await prices.first().fill('douze');await press('Enregistrer');
    check((await dialog.getByRole('alert').innerText()).includes(names[0]),about+'un prix illisible est refusé, et l’écran dit lequel');
    // Le deuxième reste vide : l'application n'invente pas de prix.
    for(let n=0;n<count;n++)await prices.nth(n).fill(n===1?'':n===count-1?(trade==='Graphiste'?'':'25'):String(50+n)+',50');
    await capture('prix');
    await press('Enregistrer');await dialog.waitFor({state:'detached'});
    const kept=JSON.parse(sqlite.prepare('SELECT c.payload FROM companies c JOIN members m ON m.company=c.id JOIN accounts a ON a.id=m.account WHERE a.email=?').get(email).payload);
    check(kept.services.map(s=>s.price).join()===kept.services.map((_,n)=>n===1?'':5000+n*100+50).join()&&kept.travel===(trade==='Graphiste'?0:2500),about+'tous les prix s’enregistrent d’un coup, une case vide reste sans prix');

    // Un devis de trois lignes pour un nouveau client, sans quitter l'écran.
    await add('Devis');
    await identity(dialog,vat?{vat}:{});await press('Enregistrer');
    await title('Nouveau devis');
    await wide('le devis vide');
    await field('Client').fill('Camille Durand');
    await dialog.locator('.client-new').waitFor();
    if(trade==='Graphiste')await list('Type de client').selectOption('Professionnel');
    check(await list('Droit de rétractation').count()===(trade==='Graphiste'?0:1),about+'le droit de rétractation suit le type de client');
    await field('Téléphone').fill('06 12 34 56 78');await field('E-mail').fill('camille@');await field('Adresse').fill('12 rue des Lilas');await field('Code postal et ville').fill('68100 Mulhouse');
    await touch(field('Désignation 1'));
    check(await field('E-mail').count()===1,about+'une fiche avec un e-mail incomplet reste ouverte');
    await field('E-mail').fill('camille@exemple.fr');
    await wide('la fiche du nouveau client');await capture('nouveau-client',{fullPage:true});
    const top=async place=>(await place.boundingBox()).y,moved=async place=>{const before=await top(place);await touch(place);return Math.abs(await top(place)-before)};
    await field('Désignation 1').evaluate(input=>input.scrollIntoView({block:'end'}));
    const jump=await moved(field('Désignation 1'));
    check(await dialog.locator('.client-new').count()===0&&/Nouveau client .*Camille Durand 68100 Mulhouse/.test(await says()),about+'remplie, la fiche du client se replie');
    check(jump<3||await dialog.evaluate(d=>d.scrollTop===0),about+'la case touchée ne bouge pas sous le doigt ('+Math.round(jump)+' px)');
    // Entrée passe à la case suivante et n'enregistre rien.
    await field('Désignation 1').fill(lines[0][0]);await page.keyboard.press('Enter');
    check(await focused()===(vat?'Prix TTC (€)':'Prix (€)'),about+'Entrée passe du nom au prix');
    await page.keyboard.type(lines[0][1]);await page.keyboard.press('Enter');
    check(await focused()==='Ajouter une ligne'&&!stored(email,'person').length&&!stored(email,'quote').length,about+'Entrée passe à la ligne suivante, sans rien enregistrer');
    check((await rows())[0]?.startsWith(lines[0][0]),about+'la ligne finie se replie');
    await page.keyboard.type(lines[1][0]);
    check(await field('Désignation 2').inputValue()===lines[1][0],about+'la ligne suivante s’écrit sans bouton ni lettre perdue');
    await field(vat?'Prix TTC (€)':'Prix (€)').fill(lines[1][1]);
    const next=field('Ajouter une ligne');await next.evaluate(input=>input.scrollIntoView({block:'center'}));
    const shift=await moved(next);
    check(await focused()==='Ajouter une ligne'&&(shift<3||await dialog.evaluate(d=>d.scrollTop===0)),about+'toucher « Ajouter une ligne » ouvre la bonne case, sans saut ('+Math.round(shift)+' px)');
    await page.keyboard.type(lines[2][0]);
    await field('Quantité').fill(lines[2][2]);await list('Unité').selectOption({index:1});await field(vat?'Prix TTC (€)':'Prix (€)').fill(lines[2][1]);
    // Le déplacement reste en dernier.
    const travel=trade==='Graphiste'?0:25;
    check((await rows()).at(-1)===(travel?'Déplacement 25 €':lines[1][0]+' '+lines[1][1]+' €'),about+(travel?'le déplacement reste en dernière ligne':'pas de déplacement à distance'));
    if(vat){
      await list('Taux de TVA').selectOption('1000');
      check(await dialog.getByLabel(/^Logement achevé/).count()===(building?1:0)&&(!building||await dialog.getByLabel(/^Logement achevé/).isChecked()),about+(building?'le taux réduit coche l’attestation du logement':'aucune attestation de logement à signer'));
    }
    if(building)await dialog.getByLabel('Déchets du chantier').fill('1 m³ de gravats, déchetterie de Mulhouse, compris');
    await wide('le devis rempli');await capture('devis',{fullPage:true});
    // Sans réseau, rien ne part et la saisie reste à l'écran.
    await page.route('**/api/records',route=>route.abort());
    await press('Enregistrer le devis');
    await dialog.getByText(/^Enregistrement non confirmé/).waitFor();
    check(!stored(email,'person').length&&(await rows()).length>1,about+'sans réseau, l’écran le dit et garde la saisie');
    await page.unroute('**/api/records');
    // Le serveur range le client, mais sa réponse se perd en route : le devis part quand même, sans deuxième client.
    let lost=0;
    await page.route('**/api/records',async route=>{if(route.request().method()==='POST'&&!lost++){await route.fetch();await route.abort()}else await route.continue()});
    await press('Enregistrer le devis');await title(/^Devis D-000001/);
    await page.unroute('**/api/records');
    const [person,...others]=stored(email,'person'),[quote]=stored(email,'quote');
    check(!others.length&&quote.clientId===person.id&&person.city==='68100 Mulhouse'&&person.plan===(trade==='Graphiste'?'Professionnel':'Particulier'),about+'une réponse perdue ne crée pas de doublon : un seul client, relié à son devis');
    check(quote.label===lines[0][0]&&quote.lines.map(l=>l.label+' '+l.qty+' '+l.unit+' '+l.rate).join(' / ')===[...lines.map(([label,price,qty='1'])=>label+' '+qty+' '+price*100),...(travel?['Déplacement 1 2500']:[])].map(text=>text+' '+(vat?1000:0)).join(' / '),about+'le devis prend le nom de sa première ligne, et garde l’ordre des lignes');
    check((await says()).includes('1 heure')===false&&(!building||/certifie que les travaux réalisés/.test(await says())),about+(building?'l’attestation du taux réduit est sur le devis':'le devis est prêt'));
    await capture('devis-enregistre',{fullPage:true});

    // On le modifie : une ligne repliée se rouvre d'une touche.
    await press('Modifier');await title('Modifier le devis');
    check((await rows()).length===lines.length+(travel?1:0),about+'un devis enregistré s’ouvre avec toutes ses lignes repliées');
    await capture('modifier',{fullPage:true});
    const third=dialog.locator('.line-row').nth(2);
    if(small)await touch(third);
    else{
      await third.focus();await page.keyboard.press('Enter');
      check(await page.evaluate(()=>{const {outlineStyle,outlineWidth}=getComputedStyle(document.activeElement);return document.activeElement.matches('.bill-edit')&&outlineStyle==='solid'&&outlineWidth==='2px'}),about+'au clavier, la ligne ouverte a son contour');
    }
    check(await field('Quantité').inputValue()===lines[2][2],about+'une touche rouvre la ligne avec ses valeurs');
    await press('Supprimer la ligne 3');
    check((await rows()).length===lines.length-1+(travel?1:0)&&await field('Désignation 3').count()===0,about+'la ligne supprimée disparaît');
    // Une date effacée dans le repli fermé : il se rouvre et montre la case.
    const fold=dialog.locator('.fold summary');
    await touch(fold);await field('Valable jusqu’au').fill('');await touch(fold);
    await press('Enregistrer le devis');
    check(await dialog.locator('.fold').evaluate(d=>d.open)&&await focused()==='Valable jusqu’au'&&stored(email,'quote')[0].lines.length===lines.length+(travel?1:0),about+'une date manquante rouvre le repli et arrête l’envoi');
    await field('Valable jusqu’au').fill(quote.until);
    await press('Enregistrer le devis');await title(/^Devis D-000001/);
    check(stored(email,'quote')[0].lines.length===lines.length-1+(travel?1:0),about+'le devis modifié a une ligne de moins');
    await press('Fermer');

    // Le deuxième devis : le client se retrouve en quelques lettres, le catalogue remplit les lignes.
    await add('Devis');await title('Nouveau devis');
    if(building)check(await dialog.getByLabel('Déchets du chantier').inputValue()===quote.waste&&/Repris de ton dernier devis\. Vérifie la quantité/.test(await says()),about+'le texte des déchets est repris, avec un rappel de le vérifier');
    const pick=list('Ajouter depuis le catalogue');
    await pick.selectOption({index:1});
    check((await rows())[0]===kept.services[0].label+' 50,50 €',about+'une prestation du catalogue remplit la ligne vide');
    await pick.selectOption({index:2});
    check(await focused()===(vat?'Prix TTC (€)':'Prix (€)')&&await field('Désignation 2').inputValue()===kept.services[1].label,about+'sans prix au catalogue, la case du prix s’ouvre');
    await page.keyboard.type('80');
    await field('Client').fill('dur');
    check(/1 client trouvé/.test(await says()),about+'trois lettres retrouvent le client');
    await capture('client-trouve');
    await field('Client').fill('Camille Durand');await press('Enregistrer le devis');
    check(/Choisis le client dans la liste/.test(await dialog.getByRole('alert').innerText())&&await focused()==='Client',about+'un nom déjà connu n’en crée pas un deuxième sans le demander');
    // Même téléphone sous un autre nom : l'écran propose la fiche existante.
    await field('Client').fill('Camille D.');
    if(await dialog.getByRole('button',{name:'Nouveau client'}).count())await press('Nouveau client');
    await field('Téléphone').fill('+33 6 12 34 56 78');
    await dialog.getByRole('button',{name:'Prendre cette fiche'}).click();
    check(/Client .*Camille Durand 68100 Mulhouse/.test(await says(dialog.locator('.client-field'))),about+'le même téléphone propose la fiche déjà là');
    // Un taux par ligne, quand il en faut plusieurs.
    if(vat){
      await list('Taux de TVA').selectOption({label:'Un taux par ligne'});
      await touch(dialog.locator('.line-row').first());
      await list('TVA').first().selectOption('550');
      check(/TVA 5,5 %|TVA 20 %/.test(await says(dialog.locator('.bill-lines'))),about+'chaque ligne a son taux');
      await capture('taux-par-ligne',{fullPage:true});
    }
    await press('Enregistrer le devis');await title(/^Devis D-000002/);
    const second=stored(email,'quote').find(q=>q.seq===2);
    check(stored(email,'person').length===1&&second.clientId===person.id&&second.lines.map(l=>l.rate).join()===(vat?'550,2000'+(travel?',2000':''):'0,0'+(travel?',0':'')),about+'le deuxième devis garde ses taux et le même client');
    await press('Fermer');

    // Le premier rendez-vous d'un nouveau client, sans quitter l'écran non plus.
    await add({Plombier:'Intervention',Graphiste:'Mission'}[trade]??'Rendez-vous');
    await field('Client').fill('Sacha Petit');
    await field('Téléphone').fill('06 00 00 00 02');await field('Adresse').fill('3 rue du Moulin');await field('Code postal et ville').fill('68200 Mulhouse');
    await field('Intitulé').fill('Premier passage');
    check(await dialog.locator('.client-new').count()===0,about+'la fiche se replie aussi dans le planning');
    await capture('rendez-vous');
    await press(visit);
    await title(/^(Intervention|Rendez-vous|Mission)$/);
    check(stored(email,'person').length===2&&stored(email,'visit')[0].clientId===stored(email,'person').find(p=>p.name==='Sacha Petit').id,about+'le rendez-vous et son client s’enregistrent d’un geste');
  }))]);
});
