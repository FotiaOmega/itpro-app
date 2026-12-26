// Léa ouvre son entreprise : métier, modules, catalogue, premier client, premier devis, puis elle change de modules.
import {consent,identity,journey,sizes} from './outils.mjs';

// Les deux tailles, ou une seule : « node tests/navigateur/ouverture.mjs telephone ».
for(const size of process.argv[2]?[process.argv[2]]:Object.keys(sizes)){
  console.log('\nOuverture d’une entreprise, '+size);
  await journey({},async site=>{
    const {check}=site,{page,capture,open}=await site.visitor('lea@exemple.fr',{size});
    const title=name=>page.getByRole('heading',{name,exact:true}).waitFor(),press=name=>page.getByRole('button',{name,exact:true}).click();
    const dialog=page.getByRole('dialog'),full={fullPage:true};
    // Titre exact, et dans la fenêtre : la page derrière peut porter le même, et « Nouveau rendez-vous » contient « Rendez-vous ».
    const sheet=name=>dialog.locator('#modal-heading').getByText(name,{exact:true}).waitFor();
    const save=async()=>{await dialog.getByRole('button',{name:'Enregistrer'}).click();await dialog.waitFor({state:'detached'})};
    const focused=place=>place.evaluate(element=>element===document.activeElement);

    await page.goto(site.base+'/');
    await title('Quel est ton métier ?');
    const radios=page.getByRole('radio'),search=page.getByRole('searchbox',{name:/Chercher un métier/}),building=page.locator('summary',{hasText:'Métiers du bâtiment'});
    const wide=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
    // Visible sans faire défiler la page.
    const near=place=>place.evaluate(element=>{const {top,bottom}=element.getBoundingClientRect();return top>=0&&bottom<=innerHeight});
    const further=page.getByRole('button',{name:'Continuer'}),stays=()=>page.getByRole('heading',{name:'Quel est ton métier ?'}).isVisible();
    check(await page.locator('summary').count()===9&&await radios.count()===0&&await page.locator(':checked').count()===0,'neuf familles repliées, aucun métier coché d’avance');
    check(await wide()&&await near(further),'l’écran tient en largeur, « Continuer » est visible sans défiler');
    await capture('metier');
    await press('Continuer');
    // Next garde hors de la page une alerte vide pour les lecteurs d'écran : seules celles de l'écran comptent.
    const alert=page.getByRole('main').getByRole('alert');
    check(await stays()&&await alert.textContent()==='Choisis ton métier pour continuer.','impossible de continuer sans métier, et l’écran le dit');
    await building.click();
    check(await radios.count()===19,'la famille ouverte montre ses dix-neuf métiers');
    await capture('metier-famille');
    await building.click();
    const place=()=>search.evaluate(element=>element.getBoundingClientRect().top),before=await place();
    await search.fill('plomb');
    check(await place()===before,'la recherche ne bouge pas quand la liste change');
    check(await radios.count()>=1&&await page.getByText(/métiers? trouvés?/).isVisible(),'la recherche affiche les métiers trouvés');
    await search.press('Enter');
    check(await stays(),'la touche Entrée dans la recherche ne passe pas à la suite');
    await capture('metier-recherche');
    await page.getByRole('radio',{name:'Plombier',exact:true}).check();
    check(await alert.count()===0,'le message disparaît dès qu’un métier est choisi');
    await search.fill('');
    check(await page.getByRole('radio',{name:'Plombier',exact:true}).isChecked()&&await near(further)&&await near(page.getByText('Ton choix')),'recherche vidée : le choix et « Continuer » restent visibles sans défiler');
    await capture('metier-choisi');
    await press('Continuer');
    await title(/Quels modules/);
    await press('Revenir à l’étape précédente');
    check(await page.getByRole('radio',{name:'Plombier',exact:true}).isChecked(),'le métier est gardé en revenant en arrière');
    await press('Continuer');
    await title(/Quels modules/);
    check(await focused(page.getByRole('heading',{level:1})),'la nouvelle question a le focus');
    const devices=page.getByRole('checkbox',{name:/Matériel/});
    await devices.uncheck();
    check(await focused(devices),'le focus reste sur la case décochée');
    await capture('modules',full);
    await press('Continuer');
    const company=page.getByLabel('Nom de l’entreprise');
    await company.fill('Martin Plomberie');
    await page.getByLabel(consent).check();
    await press('Revenir à l’étape précédente');
    check(!await devices.isChecked(),'le choix des modules est gardé en revenant en arrière');
    await press('Continuer');
    check(await company.inputValue()==='Martin Plomberie'&&await page.getByLabel(consent).isChecked(),'le nom saisi et l’accord sont gardés aussi');
    await page.getByLabel('Ton prénom et ton nom').fill('Léa Martin');
    await capture('entreprise',full);
    // Écran bas, comme sous la barre d'un téléphone : il faut descendre pour trouver le bouton.
    const view=page.viewportSize(),height=()=>page.evaluate(()=>scrollY);
    await page.setViewportSize({...view,height:560});
    await page.getByRole('button',{name:'Ouvrir mon espace'}).scrollIntoViewIfNeeded();
    const down=await height();
    await press('Ouvrir mon espace');
    await title('Bonjour Léa');
    check(down>0&&await height()===0,'l’espace s’ouvre en haut de la page, même quand le bouton était tout en bas');
    await page.setViewportSize(view);
    await capture('accueil',full);

    if(size==='telephone')await press('Plus d’options');
    check(await page.getByRole('button',{name:'Matériel'}).count()===0,'le module Matériel n’apparaît nulle part');
    if(size==='telephone')await press('Fermer');
    await open('Catalogue');
    await title(/Mes prestations/);
    check(await page.getByText('Prix à définir').count()===6,'six prestations proposées, aucune avec un prix');
    await capture('catalogue',full);
    await page.getByRole('button',{name:/Recherche et réparation de fuite/}).click();
    await page.getByLabel('Prix TTC (€)').fill('90,50');
    await page.getByLabel('Durée en minutes').fill('90');
    await capture('prestation');
    await save();
    check(await page.getByRole('button',{name:/Recherche et réparation de fuite.*90,50/}).count()===1,'le prix est enregistré');
    await page.getByRole('button',{name:/^Déplacement/}).click();
    await page.getByLabel('Prix TTC (€)').fill('25');
    await save();

    await open('Clients');
    await press('Client');
    await page.getByLabel('Nom ou raison sociale').fill('Camille Durand');
    await page.getByLabel('Adresse',{exact:true}).fill('3 rue des Lilas');
    await page.getByLabel('Code postal et ville').fill('68100 Mulhouse');
    await dialog.getByRole('button',{name:'Enregistrer'}).click();
    await sheet('Fiche client');
    await dialog.getByRole('button',{name:'Devis'}).click();
    // Un devis porte l'identité légale de l'entreprise. Elle est demandée avant le premier, puis plus jamais.
    await sheet('Tes informations légales');
    await identity(dialog);
    await capture('identite');
    await press('Enregistrer');
    await sheet('Nouveau devis');
    // Les lignes finies, repliées avec leur nom et leur prix.
    const paper=dialog.locator('.bill-paper'),names=()=>dialog.locator('.line-row').evaluateAll(list=>list.map(row=>row.innerText.replace(/\s+/g,' ')));
    check((await names()).join()==='Déplacement 25 €'&&await dialog.getByLabel('Désignation 1').inputValue()==='','le déplacement par défaut est repris, sous une première ligne à écrire');
    check((await dialog.locator('.client-chosen').innerText()).replace(/\s+/g,' ').includes('Camille Durand 68100 Mulhouse'),'le client de la fiche est déjà choisi');
    await dialog.getByLabel('Ajouter depuis le catalogue').selectOption({label:'Recherche et réparation de fuite · 90,50 €'});
    check((await dialog.getByLabel('Objet du devis').getAttribute('placeholder')).endsWith('Recherche et réparation de fuite')&&(await names())[0]==='Recherche et réparation de fuite 90,50 €','la prestation remplit la ligne et le prix, et donne son nom au devis');
    await dialog.locator('summary',{hasText:'Lieu, dates, acompte, note'}).click();
    const where=page.getByLabel('Lieu'),travel=page.getByLabel('Trajet (€)');
    for(const name of ['À distance','À l’atelier']){
      await where.selectOption(name);
      check((await names()).join()==='Recherche et réparation de fuite 90,50 €',name+' : aucun trajet');
    }
    await where.selectOption('Sur place');
    check((await names()).join()==='Recherche et réparation de fuite 90,50 €,Déplacement 25 €','retour sur place : le trajet revient');
    await capture('devis');
    await press('Enregistrer le devis');
    await sheet('Devis D-000001');
    check(await paper.getByText('115,50 €').count()===1,'total du devis : 115,50 €');
    check(await paper.getByText('Léa Martin EI').count()===1&&await paper.getByText('TVA non applicable').count()===1,'le devis porte l’identité légale et la mention de TVA');
    await capture('devis-pret');
    await press('Fermer');

    const choose=async(...changes)=>{
      await open('Réglages');
      await press('Métier et modules');
      for(const [name,wanted] of changes)await page.getByRole('checkbox',{name}).setChecked(wanted);
      await capture('choix');
      await save();
    };
    await choose([/Devis/,false],[/Finances/,false],[/Matériel/,true]);
    await open('Accueil');
    await capture('accueil-reduit',full);
    check(await page.getByRole('button',{name:/^(Devis|Finances|Bilan)$/}).count()===0,'Devis et Finances ont disparu');
    await choose([/Devis/,true],[/Finances/,true]);
    await open('Devis');
    check(await page.getByText('Camille Durand').count()===1,'le devis masqué est revenu, rien n’a été effacé');

    // Changer de métier : le catalogue garde ses prix et propose seulement ce qui manque.
    await open('Réglages');
    await press('Métier et modules');
    const trade=page.getByRole('combobox',{name:'Métier',exact:true});
    check(await trade.inputValue()==='plombier','le métier actuel est déjà sélectionné');
    await trade.selectOption('Couvreur');
    await capture('changer-metier');
    await save();
    await open('Catalogue');
    await page.getByRole('button',{name:'Ajouter les prestations proposées · Couvreur (5)'}).click();
    await page.getByRole('button',{name:/Nettoyage des gouttières/}).waitFor();
    check(await page.getByRole('button',{name:/Recherche et réparation de fuite.*90,50/}).count()===1&&await page.getByText('Prix à définir').count()===10,'changement de métier : prix gardé, cinq prestations ajoutées sans doublon');
    await capture('catalogue-couvreur',full);

    // Le nom le plus long tient sur l'écran, et un garage voit des véhicules.
    const become=async name=>{
      await open('Réglages');
      await press('Métier et modules');
      await trade.selectOption(name);
      await save();
    };
    await become('Électromécanicien / Maintenance industrielle');
    check(await wide(),'le nom de métier le plus long tient dans les réglages');
    await open('Catalogue');
    await page.getByRole('button',{name:/Maintenance industrielle \(6\)/}).waitFor();
    check(await wide(),'il tient aussi dans le catalogue');
    await capture('catalogue-nom-long',full);
    await become('Mécanicien automobile');
    await open('Véhicules');
    await title('Véhicules');
    await press('Véhicule');
    await sheet('Nouveau véhicule');
    await page.getByRole('combobox',{name:'Client',exact:true}).selectOption('Camille Durand');
    await page.getByLabel('Marque et modèle').fill('Renault Clio');
    await page.getByLabel('Type').selectOption('Voiture');
    await page.getByLabel('Immatriculation ou n° de série').fill('AB-123-CD');
    await capture('vehicule');
    await dialog.getByRole('button',{name:'Enregistrer'}).click();
    await sheet('Fiche client');
    check(await dialog.getByRole('button',{name:/Renault Clio.*Voiture.*AB-123-CD/}).count()===1,'le véhicule est enregistré avec son immatriculation');
    await capture('fiche-client-vehicule');
    await press('Fermer');

    // Un coiffeur n'a pas de matériel à suivre. Il donne des rendez-vous, chez le client ou dans ses locaux.
    await become('Coiffeur à domicile');
    await open('Accueil');
    check(await page.getByRole('button',{name:/^(Véhicules|Matériel)$/}).count()===0,'coiffeur : plus de module Véhicules ni Matériel');
    await open('Planning');
    await page.getByRole('main').getByRole('button',{name:'Rendez-vous',exact:true}).click();
    await sheet('Nouveau rendez-vous');
    await dialog.getByLabel('Client',{exact:true}).fill('camille');
    await dialog.getByRole('button',{name:/Camille Durand.*68100 Mulhouse/}).click();
    await page.getByLabel('Intitulé').fill('Coupe femme');
    await page.getByLabel('Service (€)').fill('35');
    await where.selectOption('Dans mes locaux');
    check(await page.getByLabel('Fournitures (€)').count()===1&&await travel.count()===0,'coiffeur : des fournitures, et aucun trajet dans ses locaux');
    await capture('rendez-vous');
    await press('Enregistrer le rendez-vous');
    await sheet('Rendez-vous');
    check(await dialog.getByText('Dans mes locaux').count()===1&&await dialog.getByText('Planifié',{exact:true}).count()===1,'coiffeur : le rendez-vous est planifié dans ses locaux');
    await capture('fiche-rendez-vous');
    await press('Fermer');
    check(!/intervention/i.test(await page.getByRole('main').innerText()),'coiffeur : le planning ne parle pas d’intervention');
    await capture('planning-coiffeur',full);

    // Retour au garage : le véhicule masqué est toujours là.
    await become('Mécanicien automobile');
    await open('Véhicules');
    check(await page.getByRole('button',{name:/Renault Clio.*AB-123-CD/}).count()===1,'retour au garage : le véhicule est revenu');
  });
}
