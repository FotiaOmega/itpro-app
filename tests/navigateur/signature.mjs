// La signature à distance : Léa crée un lien, sa cliente lit et signe sur son téléphone, puis change d'avis. Un voisin n'ouvre rien.
import {readFileSync} from 'node:fs';
import {journey,legal,post,readCode,sizes,startCompany} from './outils.mjs';

const id=()=>crypto.randomUUID(),day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(new Date()),later=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(Date.now()+20*86_400_000);
for(const size of process.argv[2]?[process.argv[2]]:Object.keys(sizes)){
  console.log('\nSigner à distance, '+size);
  await journey({mail:true},async site=>{
    const {check}=site,lea=await site.visitor('lea@exemple.fr',{size,name:'signature',permissions:['clipboard-read','clipboard-write']}),{page}=lea,dialog=page.getByRole('dialog');
    const press=(label,place=page)=>place.getByRole('button',{name:label,exact:true}).click(),says=async place=>(await place.innerText()).replace(/\s+/g,' ');
    await startCompany(site,page);
    const client=id(),quote=id(),bare={signer:'',signature:'',early:false,issuer:null,buyer:'',buyerAddress:'',buyerContact:''};
    for(const body of [{billing:{action:'seller',value:legal}},
      {row:{id:client,rev:0,kind:'person',name:'Marie Durand',plan:'Particulier',email:'',phone:'',street:'3 rue des Lilas',city:'68100 Mulhouse',notes:''},remove:false},
      {row:{id:quote,rev:0,kind:'quote',clientId:client,seq:0,label:'Pose d’un lavabo',date:day,until:later,place:'onsite',address:'',lines:[{label:'Pose',qty:1,unit:24000,rate:0},{label:'Déplacement',qty:1,unit:2500,rate:0}],timing:'2 jours',waste:'',note:'',fee:0,housing:false,deposit:0,withdrawal:'services',refused:'',accepted:'',...bare},remove:false}]){
      const answer=await post(page,'/api/records',body);if(answer.status!==200)throw Error(answer.message);
    }
    await page.reload();await page.getByRole('heading',{name:/^Bonjour/}).waitFor();
    const openQuote=async(tab)=>{await lea.open('Devis');if(tab)await page.getByRole('button',{name:new RegExp('^'+tab)}).click();await page.getByRole('button',{name:/Pose d’un lavabo/}).click();await dialog.waitFor()};
    await openQuote();
    await press('Faire signer à distance',dialog);
    check(/Il manque l’adresse e-mail/.test(await says(dialog)),'sans adresse, l’écran dit ce qui manque');
    await press('Compléter sa fiche',dialog);
    await dialog.getByLabel('E-mail').fill('marie@exemple.fr');await press('Enregistrer',dialog);
    await dialog.waitFor({state:'detached'}).catch(()=>press('Fermer',dialog));
    await openQuote();await press('Faire signer à distance',dialog);
    await lea.capture('avant');
    await press('Créer le lien',dialog);
    const message=dialog.getByLabel('Message');await message.waitFor();
    const link=(await message.inputValue()).match(/http\S+\/devis#[0-9a-f]{64}/)?.[0];
    check(!!link&&link.startsWith(site.base),'le message porte le lien');
    await lea.capture('message');
    check(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'rien ne dépasse');

    // La cliente, dans un autre navigateur, sans compte.
    const marie=await site.visitor(undefined,{size:'telephone',name:'signature-cliente'}),her=marie.page;
    await her.goto(link);
    await her.getByRole('heading',{name:'Votre devis est prêt'}).waitFor();
    check(!/lavabo|Durand|Martin/.test(await says(her.locator('body'))),'sans code, la page ne dit rien du devis');
    await marie.capture('porte');
    await readCode(site,marie.context,her,link);
    await her.getByRole('heading',{name:'Votre devis à signer'}).waitFor();
    check(/265/.test(await says(her.locator('.bill-paper'))),'elle lit son devis en entier');
    check(await her.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'rien ne dépasse sur son téléphone');
    await marie.capture('devis',{fullPage:true});
    const sign='Signer la commande avec obligation de paiement';
    await press(sign,her);
    check(/Il manque votre signature/.test(await says(her.locator('.errorblock'))),'sans signature, rien ne part');

    // Léa change le prix pendant ce temps.
    const row=(await page.evaluate(async()=>(await fetch('/api/records')).json())).rows.find(r=>r.id===quote);
    await post(page,'/api/records',{row:{...row,lines:[{label:'Pose',qty:1,unit:26000,rate:0},{label:'Déplacement',qty:1,unit:2500,rate:0}]},remove:false});
    const draw=async()=>{const box=await her.getByLabel('Zone de signature').boundingBox();if(box.y<0||box.y>700)await her.getByLabel('Zone de signature').scrollIntoViewIfNeeded();const at=await her.getByLabel('Zone de signature').boundingBox();
      await her.mouse.move(at.x+40,at.y+30);await her.mouse.down();for(const [x,y] of [[90,60],[140,25],[200,70],[240,40]])await her.mouse.move(at.x+x,at.y+y,{steps:4});await her.mouse.up()};
    await draw();await press(sign,her);
    await her.getByRole('button',{name:'Relire le devis à jour'}).waitFor();
    check(/a changé/.test(await says(her.locator('.errorblock'))),'un prix changé entre-temps se relit avant de signer');
    await press('Relire le devis à jour',her);
    await her.getByText('285').first().waitFor();
    await draw();await marie.capture('signature');await press(sign,her);
    await her.getByRole('heading',{name:'Votre devis signé'}).waitFor();
    const file=her.waitForEvent('download');await her.getByRole('link',{name:'Télécharger le PDF'}).click();
    check(readFileSync(await (await file).path()).subarray(0,5).toString()==='%PDF-','elle garde son devis signé en PDF');
    await marie.capture('signe',{fullPage:true});
    // Une page rechargée reprend sans nouveau code.
    await her.reload();await her.getByRole('heading',{name:'Votre devis signé'}).waitFor();check(true,'la page rechargée reste ouverte');

    await page.reload();await page.getByRole('heading',{name:/^Bonjour/}).waitFor();
    check(/Devis acceptés à planifier/.test(await says(page.getByRole('main'))),'l’accueil de Léa montre le devis accepté');
    await openQuote('Acceptés');
    check(/Signé à distance, avec un code envoyé à marie@exemple\.fr/.test(await says(dialog)),'la preuve dit comment il a été signé');
    await lea.capture('accepte');

    await press('Renoncer au contrat ici',her);
    await marie.capture('renoncer');
    await press('Confirmer la rétractation',her);
    await her.getByRole('heading',{name:'Ce contrat est annulé'}).waitFor();
    check(!await her.getByRole('button',{name:'Renoncer au contrat ici'}).count(),'elle renonce en deux gestes, une seule fois');
    await marie.capture('annule');
    await page.reload();await page.getByRole('heading',{name:/^Bonjour/}).waitFor();
    await openQuote('Refusés');
    check(/s’est rétracté en ligne/.test(await says(dialog))&&!await dialog.getByRole('button',{name:'Rouvrir',exact:true}).count(),'Léa le voit, et ne peut pas rouvrir ce contrat');
    await lea.capture('retracte');

    const other=await site.visitor(undefined,{size:'telephone',name:'signature-inconnu'});
    await other.page.goto(site.base+'/devis#'+'0'.repeat(64));
    await other.page.getByRole('heading',{name:'Votre devis est prêt'}).or(other.page.getByRole('heading',{name:'Ce lien n’est plus valable'})).waitFor();
    check(await other.page.getByRole('heading',{name:'Ce lien n’est plus valable'}).count()===1,'un lien inventé n’ouvre rien');
  });
}
