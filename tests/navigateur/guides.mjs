// Chaque guide « Fais-le avec moi », joué jusqu'au bout au format téléphone. Le robot ne sait rien de l'application :
// il lit la consigne, touche la commande entourée ou « Suite », et remplit les cases avec de fausses réponses.
// Un métier du bâtiment, un métier à rendez-vous et un indépendant avancent en même temps. Toutes les personnes sont inventées.
import {randomUUID} from 'node:crypto';
import {journey,startCompany} from './outils.mjs';

const phrase='quatre mots pour ce contrôle',accounts=['plombier@exemple.fr','coiffeur@exemple.fr','graphiste@exemple.fr'];
// Une réponse par case entourée. Une case absente de cette liste se passe avec « Suite » ou « Passer », un bouton se touche.
const usual={
  'issuer.form':'EI','issuer.legal':'Léa Test','issuer.siren':'123 456 782','issuer.address':'1 rue de l’Essai\n68000 Colmar','issuer.tax':'franchise','issuer.initial':'1','issuer.instructions':'Virement ou chèque',
  'client.full':'Mme Test','client.phone':'06 00 00 00 01','client.street':'2 rue du Test','client.city':'68000 Colmar',
  'line.label':'Pose d’essai','line.price':'250','quote.deposit':'30','job.label':'Travail d’essai','job.price':'50',
  'report.work':'Travail terminé et contrôlé.','pay.method':'Espèces','pay.rate':'0','correct.reason':'Montant mal écrit',
  'buyer.name':'Mme Test','buyer.address':'2 rue du Test\n68000 Colmar','buyer.siren':'123 456 782','issue.check':true,
  'rebate.amount':'50','rebate.reason':'Remise accordée','rebate.check':true,
  'expense.label':'Fournitures','expense.amount':'42,90','task.label':'Rappeler le fournisseur','backup.pass':phrase,'backup.again':phrase
};
await journey({accounts},async site=>{
  const {check,sqlite}=site;
  async function seat(email,trade,done){
    const {page,capture}=await site.visitor(email,{size:'telephone',name:'guides-'+email.split('@')[0]}),bar=page.locator('.help-bar'),panel=page.locator('.help-panel'),dialog=page.locator('dialog[open]:not(.help-panel)');
    const kept=kind=>sqlite.prepare('SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind=? AND a.email=? ORDER BY r.rowid').all(kind,email).map(row=>JSON.parse(row.payload));
    const seed=rows=>page.evaluate(async rows=>{
      const {space}=await (await fetch('/api/records')).json();
      for(const row of rows)await fetch('/api/records',{method:'POST',body:JSON.stringify({row,remove:false}),headers:{'Content-Type':'application/json','X-App-Request':'manager','X-App-Space':space}});
    },rows);
    // Ce que l'écran montre en ce moment : la consigne, ses boutons, et si la commande entourée se voit vraiment.
    const look=()=>page.evaluate(()=>{
      const bar=document.querySelector('.help-bar'),el=document.querySelector('[data-pointed]');
      if(!bar)return null;
      const box=el?.getBoundingClientRect(),low=innerHeight,head=el?.closest('dialog')?.querySelector('.sheet-sticky')?.getBoundingClientRect().bottom??0;
      const from=box&&Math.max(box.top,head),to=box&&Math.min(box.bottom,low,el.closest('.mobile-nav,.headline')?low:bar.getBoundingClientRect().top),hit=box&&to>from?document.elementFromPoint(box.left+box.width/2,(from+to)/2):null;
      return {words:bar.querySelector('[role=status]')?.textContent.replace(/\s+/g,' ')??'',step:bar.querySelector('.help-step')?.textContent??'',hint:bar.querySelector('[role=alert]')?.textContent??'',
        buttons:[...bar.querySelectorAll('button')].map(b=>b.textContent.trim()),mark:el?.dataset.help??'',seen:!!hit&&to-from>=Math.min(box.height,40)-1&&(el.contains(hit)||hit.contains(el))};
    });
    async function answer(target,value){
      if(typeof value==='function')return value(target);
      const field=await target.evaluate(el=>el.matches('input,select,textarea'))?target:target.locator('input,select,textarea').first();
      if(value===true)return field.check();
      if(await field.evaluate(el=>el.matches('select')))return field.selectOption(value);
      await field.fill(value);
    }
    // Un client se choisit dans la liste s'il y est. Sinon, son nom s'écrit en entier. Déjà choisi, il se vérifie.
    const someone=async()=>{
      const box=dialog.getByPlaceholder('Nom, ou début du nom');
      if(!await box.count())return;
      await box.fill('Mme Test');
      const known=dialog.locator('[data-help="client.list"] button').filter({hasText:'Mme Test'});
      await page.waitForTimeout(120);if(await known.count())await known.first().click();
    };
    const sign=async()=>{
      const pad=dialog.getByLabel('Zone de signature'),box=await pad.boundingBox();
      await page.mouse.move(box.x+30,box.y+50);await page.mouse.down();
      for(let i=1;i<20;i++)await page.mouse.move(box.x+30+i*9,box.y+50+Math.sin(i/2)*20);
      await page.mouse.up();
    };
    // Suit la consigne jusqu'à la fin. Rend ce qui a été lu, et la phrase de fin.
    async function follow(id,more={}){
      const answers={...usual,'client.list':someone,'client.name':someone,'agree.sign':sign,...more},read=[],hidden=[];let last='',since=Date.now();
      while(Date.now()-since<6000){
        await page.waitForTimeout(130);
        const now=await look();
        if(!now)return {id,read,hidden,end:'',why:'la consigne a disparu'};
        if(now.buttons.includes('Terminer')&&now.words){await bar.getByRole('button',{name:'Terminer'}).click();return {id,read,hidden,end:now.words}}
        const key=now.step+now.words+now.mark,step=bar.getByRole('button',{name:/^(Suite|Passer)$/});
        if(!now.mark||!now.words||key===last)continue;
        // La commande arrive à l'écran juste après la consigne.
        if(!now.seen){await page.waitForTimeout(200);const again=await look();if(again?.mark===now.mark&&!again.seen)hidden.push(now.mark)}
        last=key;since=Date.now();read.push(now.words);
        const target=page.locator('[data-pointed]').first(),value=answers[now.mark];
        if(value!==undefined){await answer(target,value);await page.waitForTimeout(200);const after=await look();if(!after||after.step+after.words+after.mark!==key)continue}
        if(await step.count())await step.click();
        else if(value===undefined)await target.click();
      }
      return {id,read,hidden,end:'',why:'bloqué sur « '+last+' »'};
    }
    const shut=async()=>{for(let i=0;i<4&&await dialog.count();i++){await dialog.last().locator('.sheet-head').getByRole('button',{name:'Fermer',exact:true}).click();await page.waitForTimeout(120)}};
    // L'artisan cherche avec ses mots, ouvre la première réponse, puis « Fais-le avec moi ».
    async function guide(id,words,more){
      if(words){
        await shut();
        await page.getByRole('button',{name:'Aide',exact:true}).last().click();
        await panel.getByRole('button',{name:'Chercher autre chose'}).click();
        await panel.getByRole('searchbox').fill(words);
        await panel.locator('.actionrows button').first().click();
        await panel.getByRole('button',{name:'Fais-le avec moi'}).click();
      }
      const run=await follow(id,more);
      if(run.why)await capture('bloque-'+id);
      check(!!run.end&&!run.hidden.length,trade+', guide « '+id+' » : '+(run.end?run.read.length+' gestes, puis « '+run.end+' »':run.why)+(run.hidden.length?' ; commande cachée : '+run.hidden.join(', '):''));
      return run;
    }
    await startCompany(site,page,{trade});
    // Un métier arrêté n'arrête pas les deux autres.
    try{await done({page,dialog,panel,kept,seed,guide,shut,is:(condition,text)=>check(condition,trade+' : '+text)})}
    catch(error){await capture('arret');check(false,trade+' : '+String(error.message).split('\n').slice(0,4).join(' '))}
  }
  await Promise.all([
    seat(accounts[0],'Plombier',async({dialog,kept,guide,is})=>{
      // Le client est une entreprise : son acompte s'encaisse tout de suite.
      const pro=async()=>{const more=dialog.locator('.client-new');await more.getByLabel('Type de client').selectOption('Professionnel');await more.getByLabel('Adresse').fill('2 rue du Test');await more.getByLabel('Code postal et ville').fill('68000 Colmar')};
      await guide('quote','comment je fait un devi',{'client.new':pro});
      const [quote]=kept('quote');
      is(quote?.seq===1&&quote.deposit===30&&kept('person').length===1&&kept('issuer').length===1,'un devis numéroté, avec 30 % demandés, une cliente et les informations légales');
      await guide('send','envoyer mon devis');
      is(!kept('quote')[0].accepted,'le message prêt n’a rien changé au devis');
      await guide('agree','faire signer');
      is(!!kept('quote')[0].accepted&&!!kept('quote')[0].signature,'le devis est accepté, avec sa signature');
      await guide('collect','jai recu lacompte');
      is(kept('payment').length===1&&kept('payment')[0].amount===7500&&kept('invoice').length===1,'l’acompte de 75 € est dans le journal, avec sa facture');
      await guide('again','la meme chose que la derniere fois');
      is(kept('quote').length===2&&!kept('quote')[1].accepted&&kept('quote')[1].seq===2,'le nouveau devis a son propre numéro, l’ancien n’a pas changé');
    }),
    seat(accounts[1],'Coiffeur à domicile',async({page,kept,guide,is})=>{
      await guide('person','ajouter un client');
      is(kept('person')[0]?.name==='Mme Test'&&kept('person')[0].city==='68000 Colmar','la fiche de la cliente est complète');
      await guide('visit','prendre un rdv');
      is(kept('visit')[0]?.price===5000,'un rendez-vous à 50 €');
      await guide('move','deplacer un rdv',{'job.time':'11:00'});
      is(kept('visit')[0].time==='11:00','le rendez-vous a changé d’heure');
      await guide('finish','jai fini le travail');
      is(kept('visit')[0].state==='fini'&&!!kept('visit')[0].work,'le rendez-vous est terminé, avec son compte rendu');
      await guide('due','qui me doit de largent');
      const paid=await guide('pay','il ma payer la moitier',{'pay.amount':'20'});
      is(kept('payment')[0]?.amount===2000&&/Il reste 30 € à payer/.test(paid.end),'20 € reçus, il en reste 30');
      await guide('correct','erreur dans un reglement');
      is(kept('payment').map(p=>p.amount).join(' ')==='2000 -2000','la correction est une ligne de plus');
      await guide('expense','noter une depense');
      await guide('task','ne pas oublier');
      is(kept('expense')[0]?.amount===4290&&kept('task').length===1,'une dépense de 42,90 € et un rappel');
      await page.waitForTimeout(100);
    }),
    seat(accounts[2],'Graphiste',async({page,dialog,panel,kept,seed,guide,shut,is})=>{
      const client={id:randomUUID(),rev:0,kind:'person',name:'Mme Test',phone:'',email:'test@exemple.fr',plan:'Particulier',street:'2 rue du Test',city:'68000 Colmar',notes:''},day=await page.evaluate(()=>new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris'}).format(new Date()));
      // Le mois d'après, pour que le mois affiché n'ait rien à copier.
      const later=new Date(Date.UTC(+day.slice(0,4),+day.slice(5,7),3)).toISOString().slice(0,10);
      await seed([client,{id:randomUUID(),rev:0,kind:'visit',clientId:client.id,service:'custom',label:'Création d’un logo',date:day,time:'09:00',minutes:60,state:'fini',place:'remote',price:50000,travel:0,parts:0,work:'',signature:'',signer:''},{id:randomUUID(),rev:0,kind:'visit',clientId:client.id,service:'custom',label:'Relecture',date:later,time:'09:00',minutes:60,state:'plan',place:'remote',price:9000,travel:0,parts:0,work:'',signature:'',signer:''}]);
      await page.reload();await page.getByRole('heading',{name:/^Bonjour/}).waitFor();
      await guide('bill','faire une facture');
      is(kept('invoice').length===1&&kept('invoice')[0].number==='F-000001','une facture émise, avec son numéro');
      await guide('rebate','baisser une facture');
      is(kept('credit').length===1&&kept('credit')[0].left?.gross!==0,'un avoir qui baisse la facture');
      await guide('prices','changer mes prix',{'prices.line':'80'});
      await guide('diary','mettre dans mon agenda',{'calendar.move':target=>target.getByRole('button',{name:'Semaine suivante'}).click()});
      const table=Buffer.from('Nom;Téléphone\nAlix Roux;06 00 00 00 02\nNoa Klein;06 00 00 00 03\nZoé Simon;06 00 00 00 04\n');
      await guide('import','importer mes contacts',{'import.file':target=>target.locator('input[type=file]').setInputFiles({name:'clients.csv',buffer:table,mimeType:'text/csv'})});
      is(kept('person').length===4,'les trois clients du fichier sont ajoutés avant la phrase de fin');
      await guide('backup','faire une sauvegarde');
      await guide('install','installer lapplication');
      // Les informations légales se corrigent avec le guide de leur fenêtre.
      await shut();await page.getByRole('button',{name:'Plus d’options'}).click();await dialog.getByRole('button',{name:'Facturation',exact:true}).click();
      await page.locator('[data-help="issuer.open"]').first().click();
      await dialog.getByRole('button',{name:'Aide',exact:true}).click();await panel.getByRole('button',{name:'Fais-le avec moi'}).click();
      await guide('issuer','');
      is(kept('issuer')[0].legal==='Léa Test','les informations légales sont corrigées');
    })
  ]);
});
