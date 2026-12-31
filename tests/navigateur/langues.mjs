// Un client qui lit l'allemand, un autre l'anglais : le réglage, le devis traduit d'une touche, le message, l'espace client, la signature, la facture et une demande.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {human} from '../support/human.mjs';
import {pdfWords} from '../support/pdf.mjs';
import {audit,dayOf,journey,legal,newPlace,post,put,sign,spill,startCompany,turnOn} from './outils.mjs';

const digest=text=>createHash('sha256').update(text).digest('hex'),flat=text=>text.replace(/[\s\u00a0\u202f]+/g,' ');
// Ce que chaque langue dit au même endroit.
const said={
  de:{pick:'Allemand',said:'allemand',own:'Deutsch',tap:'Wasserhahn austauschen',days:'Zwei Tage',mixer:'Einhandmischer Grohe Essence',note:'Verbindlich ist allein der französische Text',hello:'Guten Tag',door:/Ihr Kundenbereich bei Martin Plomberie/,ask:'Code erhalten',code:'8-stelliger Code',enter:'Kundenbereich öffnen',order:'Unterschreiben und zahlungspflichtig bestellen',signed:/^Unterschrieben am/,sign:'Dieses Angebot unterschreiben',pad:'Unterschriftsfeld',original:'Das französische Original, das verbindlich ist',quote:'Angebot',form:'Widerrufsformular',bill:'Rechnung',lead:/Angebot anfragen bei Martin Plomberie/,need:'Ihr Anliegen',name:'Ihr Name',phone:'Telefon',send:'Anfrage senden',sent:'Ihre Anfrage ist unterwegs',online:'Online unterschrieben von Klaus Vogel.',locale:'de-DE'},
  en:{pick:'Anglais',said:'anglais',own:'English',tap:'Tap replacement',days:'Two days',mixer:'Grohe Essence mixer tap',note:'Only the French text is binding',hello:'Hello',door:/Your client area at Martin Plomberie/,ask:'Get my code',code:'8-digit code',enter:'Open my client area',order:'Sign and order, with an obligation to pay',signed:/^Signed on/,sign:'Sign this quote',pad:'Signature area',original:'The French original, which is binding',quote:'Quote',form:'withdrawal form',bill:'Invoice',lead:/Ask Martin Plomberie for a quote/,need:'What you need',name:'Your name',phone:'Telephone',send:'Send my request',sent:'Your request has been sent',online:'Signed online by Klaus Vogel.',locale:'en-GB'}
};
await journey({accounts:['langue-a@exemple.fr','langue-b@exemple.fr'],vars:{BREVO_API_KEY:'essai',EMAIL_EXPEDITEUR:'essai@exemple.fr'}},async site=>{
  const {check,sqlite}=site;
  const code=async(context,digits='24681357')=>{
    const {value}=(await context.cookies(site.base.replace('http:','https:'))).find(c=>c.name==='__Host-client-code');
    if(!sqlite.prepare('UPDATE guests SET proof=? WHERE id=?').run(digest(value+':'+digits),digest(value)).changes)throw Error('Aucun code en attente');
    return digits;
  };
  await Promise.all([['ordinateur','telephone','a','de'],['telephone','ordinateur','b','en']].map(async([size,other,letter,tongue])=>{
    const t=said[tongue],email='langue-'+letter+'@exemple.fr',about=letter+' : ',boss=await site.visitor(email,{size,name:'langues-'+letter}),{page}=boss,main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)');
    const says=async place=>flat(await place.innerText()),press=name=>dialog.getByRole('button',{name,exact:true}).first().click(),shut=async()=>{while(await dialog.count()){await page.keyboard.press('Escape');await page.waitForTimeout(250)}};
    const fits=async(page,label)=>{const back=page.viewportSize(),wrong=await spill(page);await page.setViewportSize(back);check(!wrong.length,about+label+' tient à l’écran'+(wrong.length?' : '+wrong.join(', '):''));const faults=[];await audit(page,faults,label);check(!faults.length,about+label+' se lit à voix haute'+(faults.length?' : '+faults.join(' ; '):''))};
    const kept=kind=>sqlite.prepare('SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind=? AND a.email=? ORDER BY r.rowid').all(kind,email).map(row=>JSON.parse(row.payload));
    await startCompany(site,page,{trade:'Plombier'});await turnOn(page,'portal','site');if((await post(page,'/api/records',{billing:{action:'seller',value:legal}})).status!==200)throw Error('Identité légale refusée');await page.reload();await main.waitFor();

    // Rien n'en parle avant le réglage.
    await boss.open('Clients');await main.getByRole('button',{name:'Client',exact:true}).first().click();check(!await dialog.getByLabel('Langue qu’il lit').count(),about+'sans réglage, aucune fiche ne parle de langue');await shut();
    await boss.open('Réglages');await main.getByRole('button',{name:/^Langues/}).click();await dialog.getByLabel('Allemand').check();await dialog.getByLabel('Anglais').check();await boss.capture('reglage');await fits(page,'le réglage des langues');await press('Enregistrer');await dialog.waitFor({state:'detached'});
    check(/français, allemand, anglais/.test(await says(main)),about+'le réglage dit les langues choisies');

    // Le client et sa langue.
    await boss.open('Clients');await main.getByRole('button',{name:'Client',exact:true}).first().click();await dialog.getByLabel('Nom ou raison sociale').fill('Klaus Vogel');await dialog.getByLabel('Téléphone').fill('06 00 00 00 09');await dialog.getByLabel('E-mail').fill('klaus@exemple.de');
    await dialog.getByLabel('Adresse').first().fill('5 rue du Pont');await dialog.getByLabel('Code postal et ville').fill('68330 Huningue');await dialog.getByLabel('Langue qu’il lit').selectOption({label:t.pick});await boss.capture('client');await fits(page,'la fiche du client');await dialog.getByRole('button',{name:/^Enregistrer/}).click();await dialog.getByRole('button',{name:/Devis/}).first().waitFor();

    // Son devis : traduit dès l'enregistrement, et ce qui manque se voit.
    await dialog.getByRole('button',{name:/Devis/}).first().click();await dialog.getByLabel('Objet du devis',{exact:true}).fill('Remplacement d’un robinet');
    await dialog.getByLabel('Désignation 1',{exact:true}).fill('Remplacement d’un robinet');const first=dialog.getByRole('group',{name:'Ligne 1',exact:true});await first.getByLabel('Prix TTC (€)').or(first.getByLabel('Prix (€)')).first().fill('120');
    await dialog.getByLabel('Ajouter une ligne',{exact:true}).fill('Robinet Grohe Essence');const second=dialog.getByRole('group',{name:'Ligne 2',exact:true});await second.getByLabel('Prix TTC (€)').or(second.getByLabel('Prix (€)')).first().fill('95');
    await dialog.getByLabel('Délai ou date de réalisation',{exact:true}).fill('Deux jours');await press('Enregistrer le devis');
    const box=dialog.getByRole('button',{name:'Traduction en '+t.said+' : 2 à écrire'});await box.waitFor();await boss.capture('devis',{fullPage:true});await fits(page,'le devis traduit');
    await box.click();await dialog.getByLabel(/Délai ou date de réalisation/).waitFor();const form=await says(dialog);check(/Deux jours/.test(form)&&/Robinet Grohe Essence/.test(form)&&/Il reste 2 textes à écrire/.test(form),about+'le français est à côté de chaque case');
    check(await dialog.getByLabel(/^Ligne 1/).inputValue()===t.tap,about+'le vocabulaire a traduit la prestation : '+t.tap);await dialog.getByLabel(/Délai ou date de réalisation/).fill(t.days);await dialog.getByLabel(/^Ligne 2/).fill(t.mixer);await boss.capture('traduction',{fullPage:true});await fits(page,'l’écran de la traduction');await press('Enregistrer la traduction');
    await dialog.getByRole('button',{name:'Traduction en '+t.said,exact:true}).waitFor();const quote=kept('quote')[0];check(quote.tongue===tongue&&quote.also.timing===t.days&&quote.lines[1].also===t.mixer&&quote.lines[1].label==='Robinet Grohe Essence',about+'la traduction est à côté du français, pas à sa place');
    await dialog.locator('summary',{hasText:'La traduction en '+t.said}).click();await dialog.getByText(t.note).first().waitFor();await dialog.locator('summary',{hasText:'La traduction en '+t.said}).evaluate(el=>el.scrollIntoView());await boss.capture('feuille');await fits(page,'la feuille traduite');
    // Le PDF : le français d'abord, entier, puis la traduction.
    const link=dialog.getByRole('link',{name:'Télécharger le PDF'});await link.waitFor();const [file]=await Promise.all([page.waitForEvent('download'),link.click()]),words=flat(pdfWords(readFileSync(await file.path())));
    check(words.indexOf('Remplacement d’un robinet')>-1&&words.indexOf(t.note)>words.indexOf('Remplacement d’un robinet')&&words.includes(t.tap)&&words.toLowerCase().includes(t.form.toLowerCase()),about+'le PDF porte les deux langues, le français en premier');

    // Le message part dans sa langue, et se relit en français d'une touche.
    await press('Faire signer à distance');await press('Préparer le lien');const message=dialog.getByRole('textbox',{name:'Message',exact:true});await message.waitFor();await page.waitForFunction(()=>!/Bonjour/.test(document.querySelector('dialog[open] textarea')?.value??'Bonjour'));const wrote=await message.inputValue(),address=wrote.match(/http\S+\/client#[\w-]{32}/)?.[0];
    check(!!address&&new RegExp(t.hello).test(wrote),about+'le message est écrit dans sa langue, avec le lien');await boss.capture('message');await fits(page,'le message traduit');await dialog.getByRole('button',{name:'Français',exact:true}).click();check(/Bonjour/.test(await message.inputValue()),about+'le français revient d’une touche');await shut();

    // Le client, dans sa langue, sans avoir rien choisi.
    const guest=await site.visitor(null,{size:other,name:'klaus-'+letter,expected:/status of (404|503)/}),g=guest.page,home=g.getByRole('main');await newPlace(g);
    await g.goto(address);await g.getByRole('heading',{name:t.door}).waitFor();check(await g.evaluate(()=>document.documentElement.lang)===tongue,about+'un lecteur d’écran sait la langue de la page');await guest.capture('porte');await fits(g,'la porte');
    await g.getByRole('button',{name:t.ask}).click();await g.getByLabel(t.code).waitFor();await g.getByLabel(t.code).fill(await code(guest.context));await g.getByRole('button',{name:t.enter}).click();await g.getByRole('heading',{name:t.hello+' Klaus Vogel'}).waitFor();await guest.capture('accueil',{fullPage:true});await fits(g,'son espace');
    await home.getByRole('button',{name:new RegExp(t.tap)}).first().click();await g.getByRole('heading',{name:t.sign}).waitFor();const read=await says(home);check(read.includes(t.mixer)&&read.includes(t.days)&&read.includes(t.note),about+'le devis se lit dans sa langue');check(await home.getByText(t.original).count()===1&&(await home.locator('.bill-paper').allInnerTexts()).some(x=>/Devis D-/.test(x)&&/Robinet Grohe Essence/.test(x)),about+'l’original français est là');
    await guest.capture('devis',{fullPage:true});await fits(g,'le devis du client');
    // Il change de langue, puis revient.
    const names=g.getByRole('group',{name:'Langue / Sprache / Language'});await names.getByRole('button',{name:'Français'}).click();await g.getByRole('heading',{name:'Signer ce devis'}).waitFor();check(await g.evaluate(()=>document.documentElement.lang)==='fr',about+'la page repasse en français');await names.getByRole('button',{name:t.own}).click();await g.getByRole('heading',{name:t.sign}).waitFor();
    await sign(g,home,t.pad);await home.getByRole('button',{name:t.order}).click();await home.getByText(t.signed).waitFor();const signed=kept('quote')[0];check(signed.accepted===dayOf(0)&&signed.tongue===tongue&&signed.signature.length>20,about+'le devis traduit est signé');await guest.capture('signe',{fullPage:true});await fits(g,'le devis signé');

    // Le travail, puis la facture : chaque ligne porte sa traduction, et un résumé suit.
    await page.reload();await main.waitFor();await boss.open('Devis');await main.getByRole('button',{name:/^Acceptés/}).click();await main.getByRole('button',{name:/Remplacement d’un robinet/}).first().click();await press('Planifier l’intervention');await dialog.getByRole('button',{name:/^Enregistrer/}).first().click();await page.waitForTimeout(600);await shut();
    const visit=kept('visit')[0];await put(page,{...visit,state:'fini',work:'Robinet changé.'});await page.reload();await main.waitFor();await boss.open('Planning');await main.getByRole('button',{name:/Remplacement d’un robinet/}).first().click();await press('Préparer la facture');await press('Enregistrer et vérifier');await dialog.getByRole('heading',{name:'Vérifier le brouillon'}).waitFor();
    const draft=await says(dialog);check(draft.includes(t.tap)&&draft.includes(t.mixer)&&draft.includes(t.note),about+'la facture nomme ses lignes dans les deux langues');await dialog.getByRole('checkbox').check();await dialog.getByRole('button',{name:/^Émettre/}).click();await dialog.getByRole('button',{name:/Télécharger|Factur-X/}).or(dialog.getByRole('link',{name:'Télécharger le PDF'})).first().waitFor();
    await boss.capture('facture',{fullPage:true});await fits(page,'la facture');await shut();
    await g.reload();await g.getByRole('heading',{name:t.hello+' Klaus Vogel'}).waitFor();const again=await says(home);check(again.includes(t.bill)&&again.includes(t.online)&&!/Signé à distance/.test(again),about+'sa facture et sa signature se lisent dans sa langue');

    // Une demande depuis le site : la page parle la langue du navigateur, et la fiche la garde.
    const slug='martin-'+letter,{company}=await page.evaluate(async()=>(await fetch('/api/records')).json());await post(page,'/api/company',{company:{...company,phone:'03 00 00 00 00',address:'1 rue de l’Essai\n68300 Saint-Louis',services:[],site:{...company.site,slug}}});
    const online=await post(page,'/api/site',{action:'publish',site:true,card:false});check(online.status===200,about+'le site est publié'+(online.status===200?'':' : '+online.message));
    const stranger=await site.visitor(null,{size:other,name:'inconnu-'+letter,locale:t.locale,expected:/status of (404|503)/}),v=stranger.page,ask=v.getByRole('main');await newPlace(v);await human(v,sqlite);await v.goto(site.base+'/demande?a='+slug);await v.getByRole('heading',{name:t.lead}).waitFor();await stranger.capture('demande',{fullPage:true});await fits(v,'le formulaire de demande');
    await ask.getByLabel(t.name).fill('Greta Lang');await ask.getByLabel(t.phone).fill('0700000002');await ask.getByLabel(t.need).fill('Tropfender Hahn');await ask.getByRole('button',{name:t.send}).click();await v.getByRole('heading',{name:t.sent}).waitFor();check(kept('person').find(p=>p.name==='Greta Lang')?.lang===tongue,about+'la fiche garde la langue de la demande');
  }));
});
