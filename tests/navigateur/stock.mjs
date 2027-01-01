// Le stock, d'un matin à l'autre : un article, une livraison incomplète, un camion chargé, des pièces posées, un inventaire. Et une panne au milieu d'un envoi groupé.
import {newRow} from '../../app/kinds.ts';
import {customer,dayOf,job,journey,post,put,spill,startCompany,turnOn} from './outils.mjs';

await journey({accounts:['telephone@exemple.fr','ordinateur@exemple.fr']},async site=>{
  const {check,sqlite}=site;
  await Promise.all(['telephone','ordinateur'].map(async size=>{
    const email=size+'@exemple.fr',about=size+' : ',small=size==='telephone',{page,open,capture}=await site.visitor(email,{size,name:'stock',expected:/ERR_FAILED/}),main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)');
    const says=async(place=dialog)=>(await place.innerText()).replace(/\s+/g,' '),press=name=>dialog.getByRole('button',{name,exact:true}).click(),box=name=>dialog.getByLabel(name,{exact:true}),choose=(name,label)=>dialog.getByRole('combobox',{name,exact:true}).selectOption({label}),shut=()=>dialog.locator('.sheet-head').getByRole('button',{name:'Fermer'}).click();
    const fits=async label=>{if(!small)return;const wrong=await spill(page);check(!wrong.length,about+label+' tient sur un petit téléphone'+(wrong.length?' : '+wrong.join(', '):''));await page.setViewportSize({width:390,height:844})};
    const kept=kind=>sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind=? AND a.email=?").all(kind,email).map(row=>JSON.parse(row.payload));
    await startCompany(site,page,{trade:'Plombier'});await turnOn(page,'stock','loading');
    await open('Stock');await main.getByText('Aucun article pour l’instant').waitFor();await fits('la page vide');
    await main.getByRole('button',{name:'Fournisseurs'}).click();await press('Fournisseur');await box('Nom').fill('Négoce du Rhin');await box('E-mail').fill('commande@exemple.fr');await box('Ton numéro de client').fill('C-42');await press('Enregistrer');await dialog.getByRole('heading',{name:'Négoce du Rhin'}).waitFor();await shut();
    await main.getByRole('button',{name:'Article',exact:true}).click();await box('Nom').fill('Mitigeur');await box('Référence').fill('MT-7');await box('Code-barres').fill('3760001234567');await choose('Fournisseur habituel','Négoce du Rhin');
    await box('Prix d’achat (€)').fill('45');await box('Prix de vente (€)').fill('90');await box('Prévenir à moins de').fill('4');await box('Quantité souhaitée').fill('10');await fits('la fiche d’un article');await press('Enregistrer');
    await dialog.getByText('Marge sur le prix de vente').waitFor();check(/50 %/.test(await says()),about+'la marge se calcule');await shut();
    // Ce qui manque fait une commande, à relire et à envoyer soi-même.
    await main.getByRole('button',{name:'Commandes'}).click();await dialog.getByRole('button',{name:/^Préparer ce qui manque/}).click();await dialog.getByText('Commande à envoyer').waitFor();await fits('la commande');
    await press('Préparer le message');const text=await dialog.locator('textarea').inputValue();check(/10 × Mitigeur \(réf\. MT-7\)/.test(text)&&/C-42/.test(text)&&!/45/.test(text),about+'le message donne la référence et le compte client, sans le prix');
    await press('Commande envoyée');await dialog.getByRole('button',{name:'Recevoir',exact:true}).click();await box('Mitigeur').fill('6');await capture('reception');await press('Entrer en stock');
    await dialog.getByText('Commande envoyée').first().waitFor();check(kept('move').length===1&&kept('move')[0].qty===6&&kept('move')[0].cost===4500,about+'six pièces entrent au prix de la commande, le reste est attendu');await shut();
    await main.getByRole('searchbox').fill('3760001234567');await page.keyboard.press('Enter');await dialog.getByRole('heading',{name:'Mitigeur'}).waitFor();check(/En stock 6/.test(await says()),about+'le code-barres ouvre la bonne fiche');await capture('article');await fits('l’article en stock');await shut();
    // Un travail d'aujourd'hui réserve deux pièces, et le camion se charge.
    const who=customer(),work=job(who,'Changer le mitigeur',{state:'actif'});await put(page,who,work);await page.reload();await open('Chargement');await main.getByText('Rien de prévu').waitFor();
    await main.getByRole('button',{name:/Changer le mitigeur/}).click();await press('Prévoir ce qu’il faut emporter');await choose('Article','Mitigeur · MT-7');await box('Quantité').fill('2');await press('Ajouter une ligne');await dialog.getByLabel('Nom',{exact:true}).fill('Silicone');await fits('la liste à emporter');await press('Enregistrer');await dialog.getByText('Mitigeur, Silicone').first().waitFor();await shut();
    await main.getByRole('checkbox',{name:/2 × Mitigeur/}).check();await page.waitForTimeout(1500);check(kept('load').length===1&&kept('load')[0].done.length===1,about+'la coche s’enregistre seule');check(/1 sur 2/.test(await says(main)),about+'il reste une chose à prendre');await capture('chargement');await fits('le chargement');
    await open('Accueil');check(/Chargement du camion 1/.test(await says(main)),about+'l’accueil le rappelle');
    await open('Stock');await main.getByRole('button',{name:/^Mitigeur/}).waitFor();const line1=(await main.getByRole('button',{name:/^Mitigeur/}).innerText()).replace(/\s+/g,' ');check(/ 4$/.test(line1),about+'deux pièces sont réservées, quatre restent disponibles : '+line1);
    await page.evaluate(()=>{});await open('Chargement');await main.getByRole('button',{name:/Changer le mitigeur/}).click();await press('Valider les pièces posées');await box('Mitigeur').fill('1');await press('Sortir du stock');
    await dialog.getByText(/Sorti du stock le/).waitFor();check(kept('move').some(m=>m.why==='pose'&&m.qty===1&&m.visitId===work.id),about+'une pièce posée sort du stock, reliée au travail');await shut();
    // L'inventaire ne corrige que l'écart.
    await open('Stock');await main.getByRole('button',{name:'Faire l’inventaire'}).click();await fits('l’inventaire');await dialog.getByLabel('Compté, Mitigeur').fill('3');await press('Corriger les écarts');await page.getByText('1 écart corrigé').waitFor();check(kept('move').some(m=>m.why==='moins'&&m.qty===2&&m.notes==='Inventaire'),about+'l’écart de deux pièces est noté');
    // Tout ou rien, avec la vraie base : la deuxième ligne vise un article absent.
    const [item]=kept('item'),line=id=>({id:crypto.randomUUID(),rev:0,kind:'move',itemId:id,why:'plus',qty:5,date:dayOf(0),spotId:'',visitId:'',cost:0,notes:''}),before=kept('move').length,refused=await post(page,'/api/records',{rows:[line(item.id),line(crypto.randomUUID())]});
    check(refused.status===409&&kept('move').length===before,about+'un envoi groupé refusé n’écrit rien, pas même la bonne ligne');
    await main.getByRole('button',{name:'Étiquettes'}).click();await dialog.locator('.tag .logo').waitFor();check(/MT-7/.test(await says()),about+'l’étiquette porte la référence');await fits('les étiquettes');await shut();
    // Un tableau de 90 articles, dont un déjà là et un prix illisible. Le réseau tombe après le premier envoi, puis l'import reprend sans doublon.
    // Les quantités vont dans le lieu choisi, ici le camion.
    const van=newRow('spot',{label:'Camion'});await put(page,van);await page.reload();await main.waitFor();await open('Stock');
    await main.getByRole('button',{name:'Importer un tableau'}).click();await fits('le choix du tableau');
    const table='Désignation;Référence;Fournisseur;Quantité;Prix d’achat\nMitigeur;mt-7;Négoce du Rhin;1;45\n'+Array.from({length:89},(_,i)=>'Raccord '+(i+1)+';RC-'+(i+1)+';'+(i%2?'négoce du rhin':'Cuivres SA')+';'+(i+1)+';'+(i?'1,10':'douze')).join('\n');
    await dialog.locator('input[type=file]').setInputFiles({name:'articles.csv',mimeType:'text/csv',buffer:Buffer.from(table)});await dialog.getByRole('button',{name:'Ajouter 89 articles'}).waitFor();
    const seen=await says();check(/Nouveaux · 89 Déjà là · 1/.test(seen)&&/Un article a une case illisible/.test(seen)&&/Prix d’achat : douze/.test(seen),about+'l’aperçu sépare ce qui est déjà là et dit ce qui ne se lit pas');await choose('Où sont ces pièces\u00a0?','Camion');await fits('l’aperçu');await capture('import');
    const had=[kept('item').length,kept('supplier').length];let calls=0;await page.route('**/api/records',route=>route.request().method()==='POST'&&++calls===2?route.abort():route.fallback());
    await press('Ajouter 89 articles');await dialog.getByText(/^Import interrompu/).waitFor();const some=kept('item').length;check(some>had[0]&&some<had[0]+89,about+'la coupure laisse un envoi entier, pas le suivant');
    await press('Continuer');await page.getByText('89 articles ajoutés').waitFor();await page.unroute('**/api/records');
    check(kept('item').length===had[0]+89&&kept('supplier').length===had[1]+1&&kept('move').filter(m=>/reprise d’un tableau/.test(m.notes)&&m.spotId===van.id).length===89,about+'chaque article, sa quantité dans le camion et le nouveau fournisseur sont là une seule fois');
    await main.getByRole('searchbox').fill('RC-50');check(/Raccord 50.* 50$/.test((await main.getByRole('button',{name:/^Raccord 50/}).innerText()).replace(/\s+/g,' ')),about+'la quantité de départ se lit sur la page');
  }));
});
