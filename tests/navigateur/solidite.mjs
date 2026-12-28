// Les pannes trouvées par la campagne de décembre 2026, rejouées à l'écran : un script étranger, un agenda piégé, un nom polonais dans un PDF
// et un client effacé avec son brouillon de facture.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {captures,identity,journey,startCompany} from './outils.mjs';

await journey({},async site=>{
  const {check,sqlite}=site,{page,open}=await site.visitor('lea@exemple.fr',{name:'solidite',expected:/Content Security Policy|404/});
  const dialog=page.getByRole('dialog'),main=page.getByRole('main'),press=(name,place=dialog)=>place.getByRole('button',{name,exact:true}).click();
  const sheet=name=>dialog.locator('#modal-heading').getByText(name,{exact:true}).waitFor(),fill=(name,text)=>dialog.getByLabel(name,{exact:true}).fill(text);
  await page.addInitScript(()=>{window.refused=[];document.addEventListener('securitypolicyviolation',e=>window.refused.push(e.effectiveDirective))});
  await startCompany(site,page);
  check((await page.evaluate(()=>window.refused)).length===0,'l’application s’ouvre sans rien demander d’interdit');

  // Un script glissé dans la page, un clic piégé et un script d'un autre site.
  await page.evaluate(()=>{
    const inline=document.createElement('script');inline.textContent='window.stolen=1';document.body.append(inline);
    const box=document.createElement('div');box.innerHTML='<img src="/absent.png" onerror="window.stolen=2">';document.body.append(box);
    const far=document.createElement('script');far.src='https://exemple.invalid/x.js';document.body.append(far);
  });
  await page.waitForTimeout(500);
  const [stolen,refused]=await page.evaluate(()=>[window.stolen,window.refused]);
  check(stolen===undefined&&refused.length>=3,'un script étranger est refusé par le navigateur : '+refused.join(', '));

  // « Tous les 7 jours, le lundi », à partir d'un dimanche.
  await open('Planning');
  await main.locator('[data-help="diary.open"]').first().click();
  const file=['BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT','UID:1','DTSTART:20270110T090000Z','DTEND:20270110T100000Z','RRULE:FREQ=DAILY;INTERVAL=7;BYDAY=MO','END:VEVENT','END:VCALENDAR'].join('\r\n');
  await dialog.locator('input[type=file]').first().setInputFiles({name:'a.ics',mimeType:'text/calendar',buffer:Buffer.from(file)});
  await dialog.getByText(/1 entrées ou séries non prises en charge/).waitFor({timeout:8000});
  check(true,'l’agenda piégé est signalé, et la page répond');
  await dialog.getByRole('button',{name:'Fermer',exact:true}).first().click();

  // Un client polonais, une flèche et « ≤ ».
  await open('Devis');await press('Devis',main);await sheet('Tes informations légales');await identity(dialog);await press('Enregistrer');await sheet('Nouveau devis');
  await fill('Client','Łukasz Wójcik');await fill('Adresse','3 rue des Lilas');await fill('Code postal et ville','68100 Mulhouse');
  await dialog.getByLabel('Désignation 1',{exact:true}).fill('Dépose → pose, ≤ 10 m');
  const row=dialog.getByRole('group',{name:'Ligne 1',exact:true});await row.getByLabel('Quantité').fill('1');await row.getByLabel('Prix (€)').fill('100');
  await press('Enregistrer le devis');await sheet('Devis D-000001');
  const link=dialog.getByRole('link',{name:'Télécharger le PDF'});await link.waitFor();
  const [paper]=await Promise.all([page.waitForEvent('download'),link.click()]),bytes=readFileSync(await paper.path());
  check(bytes.subarray(0,5).toString()==='%PDF-'&&bytes.length>200_000,'le PDF du devis de Łukasz Wójcik se télécharge');
  writeFileSync(join(captures,'solidite-devis.pdf'),bytes);
  await dialog.getByRole('button',{name:'Fermer',exact:true}).first().click();

  // Un travail terminé, son brouillon de facture, puis tout s'efface à l'écran.
  const send=body=>page.evaluate(async body=>{const {space}=await (await fetch('/api/records?session=1')).json(),r=await fetch('/api/records',{method:'POST',headers:{'Content-Type':'application/json','X-App-Request':'manager','X-App-Space':space},body:JSON.stringify(body)});return r.status},body);
  const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(new Date()),person=crypto.randomUUID(),visit=crypto.randomUUID();
  const lines=[{label:'Dépannage',qty:1,unit:6500,rate:0}];
  const made=[await send({row:{id:person,rev:0,kind:'person',name:'Zoé Effacée',plan:'Particulier',email:'',phone:'',city:'68100 Mulhouse',street:'1 rue du Test',notes:''},remove:false}),
    await send({row:{id:visit,rev:0,kind:'visit',clientId:person,service:'custom',label:'Dépannage Zoé',date:day,time:'09:00',minutes:60,state:'fini',place:'onsite',price:6500,travel:0,parts:0,work:'',signature:'',signer:''},remove:false}),
    await send({billing:{action:'draft',visitRev:1,issuerRev:1,value:{kind:'billDraft',rev:0,visitId:visit,clientId:person,buyer:'Zoé Effacée',address:'1 rue du Test',business:false,buyerSiren:'',buyerVat:'',delivery:'',purchase:'',operation:'Prestations de services',due:day,note:'',lines}}})];
  check(made.every(status=>status===200),'un client, son travail et son brouillon de facture');
  const traces=()=>sqlite.prepare("SELECT count(*) n FROM records WHERE payload LIKE '%Zoé Effacée%'").get().n;
  check(traces()===2,'son nom est dans sa fiche et dans le brouillon');
  await page.reload();await main.getByRole('heading',{name:/Bonjour/}).waitFor();
  await open('Clients');await main.getByText('Zoé Effacée').first().click();
  await dialog.getByText('Dépannage Zoé').first().click();
  await press('Supprimer la fiche');await press('Supprimer');await dialog.waitFor({state:'hidden'});
  check(traces()===1,'le brouillon part avec le travail');
  check(await send({row:{id:person,rev:1,kind:'person',name:'Zoé Effacée',plan:'Particulier',email:'',phone:'',city:'68100 Mulhouse',street:'1 rue du Test',notes:''},remove:true})===200&&traces()===0,'le client effacé ne laisse son nom nulle part');
});
