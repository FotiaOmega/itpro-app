// Relancer un devis : l'accueil dit lequel et pourquoi, le message est prêt, l'artisan l'envoie lui-même et dit que c'est fait.
// Un métier du bâtiment, un métier à rendez-vous et un indépendant, sur téléphone et sur ordinateur.
import {randomUUID} from 'node:crypto';
import {journey,startCompany} from './outils.mjs';

const trades=[{trade:'Plombier',late:'Remplacement du chauffe-eau',soon:'Salle de bain'},{trade:'Coiffeur à domicile',late:'Coiffure de mariage',soon:'Forfait six coupes'},{trade:'Graphiste',late:'Site vitrine',soon:'Logo et charte graphique'}];
const shift=(day,n)=>new Date(Date.parse(day+'T12:00Z')+n*86_400_000).toISOString().slice(0,10);
const accounts=trades.flatMap((_,i)=>['telephone','ordinateur'].map(size=>size+i+'@exemple.fr'));

await journey({accounts},async site=>{
  const {check,sqlite}=site;
  await Promise.all(trades.flatMap(({trade,late,soon},i)=>['telephone','ordinateur'].map(async size=>{
    const small=size==='telephone',email=size+i+'@exemple.fr',about=trade+', '+size+' : ';
    // Le réseau coupé, voulu par l'essai, s'écrit dans la console.
    const {page,open,capture}=await site.visitor(email,{size,name:'relance-'+trade.split(' ')[0].toLowerCase(),expected:/ERR_INTERNET_DISCONNECTED/}),main=page.getByRole('main'),dialog=page.getByRole('dialog');
    const says=async(place=main)=>(await place.innerText()).replace(/\s+/g,' '),press=name=>dialog.getByRole('button',{name,exact:true}).click(),title=name=>dialog.locator('#modal-heading').getByText(name,{exact:true}).waitFor();
    const quotes=()=>Object.fromEntries(sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind='quote' AND a.email=?").all(email).map(row=>JSON.parse(row.payload)).map(q=>[q.label,q]));
    await startCompany(site,page,{trade});
    const day=await page.evaluate(()=>new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris'}).format(new Date()));
    const person=(name,phone,mail)=>({id:randomUUID(),rev:0,kind:'person',name,phone,email:mail,plan:'Professionnel',street:'3 rue des Lilas',city:'68100 Mulhouse',notes:''});
    const [camille,sacha]=[person('Camille Durand','06 00 00 00 01','camille@exemple.fr'),person('Sacha Petit','06 00 00 00 02','')];
    const quote=(client,label,ago,left)=>({id:randomUUID(),rev:0,kind:'quote',clientId:client.id,seq:0,label,date:shift(day,-ago),until:shift(day,left),place:'remote',address:'',lines:[{label,qty:1,unit:124000,rate:0}],
      timing:'',waste:'',note:'',fee:0,housing:false,deposit:0,withdrawal:'',refused:'',accepted:'',signer:'',signature:'',early:false,issuer:null,buyer:'',buyerAddress:'',buyerContact:''});
    const seller={kind:'issuer',rev:0,legal:'Léa Martin',form:'EI',companyType:'',capital:'',siren:'123456782',address:'1 rue de l’Essai\n68000 Colmar',email:'',tax:'franchise',vatId:'',debits:false,instructions:'Virement',mentions:'',prefix:'F-',initial:1,delay:30};
    // Les fiches passent par le vrai serveur, sans leur formulaire : il est essayé ailleurs.
    const saved=await page.evaluate(async bodies=>{
      const {space}=await (await fetch('/api/records')).json(),out=[];
      for(const body of bodies)out.push((await fetch('/api/records',{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json','X-App-Request':'manager','X-App-Space':space}})).status);
      return out.join(' ');
    },[{billing:{action:'seller',value:seller}},...[camille,sacha,quote(camille,late,8,22),quote(sacha,soon,29,1),quote(camille,'Trop récent',1,29),quote(sacha,'Ancien devis',32,-2)].map(row=>({row,remove:false}))]);
    if(saved!=='200 200 200 200 200 200 200')throw Error('Fiches de départ refusées : '+saved);
    await page.reload();
    const chase=main.locator('.today-panel').getByRole('button',{name:/^Relancer/});
    await chase.first().waitFor();
    const lines=(await chase.allInnerTexts()).map(text=>text.replace(/\s+/g,' '));
    check(lines.join(' / ')==='Relancer Sacha Petit '+soon+' · Expire demain 1 240 € / Relancer Camille Durand '+late+' · Sans réponse depuis 8 jours 1 240 € / Relancer Sacha Petit Ancien devis · Expiré depuis 2 jours 1 240 €',about+'l’accueil dit qui relancer, et pourquoi, le plus pressé d’abord');
    // « Sauvegarde à faire » compte aussi dans « À traiter ».
    check(!/Trop récent/.test(await says(main.locator('.today-panel')))&&/À traiter 4 /.test(await says()),about+'un devis de la veille n’y est pas');
    for(const width of small?[390,360,320]:[1280]){
      await page.setViewportSize({width,height:844});
      check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.today-panel .clientline')].every(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().height>=44)),about+'les lignes tiennent en largeur, écran de '+width+' px');
    }
    await page.setViewportSize(small?{width:390,height:844}:{width:1280,height:900});
    await capture('accueil');

    // Une touche ouvre le message. Rien n'est noté tant que l'artisan ne le dit pas.
    await chase.nth(1).click();await title('Relancer le client');
    const body=await dialog.getByLabel('Message').inputValue(),link=await dialog.getByRole('link',{name:'Ouvrir l’e-mail'}).getAttribute('href');
    check(/^Bonjour,\n\nJe reviens vers vous au sujet du devis D-000001/.test(body)&&body.includes('1\u202f240\u00a0€')&&!/pièce jointe/.test(body)&&!/(?<!\p{L})(tu|ton|ta|tes)(?!\p{L})/iu.test(body),about+'le message est prêt, il vouvoie le client');
    check(link.startsWith('mailto:camille@exemple.fr?')&&decodeURIComponent(link).includes(body),about+'« Ouvrir l’e-mail » prépare ce message pour ce client');
    check(await dialog.getByRole('link',{name:'Appeler'}).getAttribute('href')==='tel:0600000001',about+'« Appeler » compose le numéro');
    check(!quotes()[late].chased,about+'ouvrir la fenêtre n’enregistre rien');
    await dialog.getByRole('link',{name:'Télécharger le PDF'}).waitFor();
    check(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth),about+'la fenêtre tient en largeur');
    await capture('message',{fullPage:true});
    // Le texte se change avant l'envoi, et l'e-mail prend le nouveau.
    await dialog.getByLabel('Message').fill('Bonjour, avez-vous choisi une date ?');
    check(decodeURIComponent(await dialog.getByRole('link',{name:'Ouvrir l’e-mail'}).getAttribute('href')).endsWith('body=Bonjour, avez-vous choisi une date ?'),about+'l’e-mail prend le texte modifié');
    await dialog.getByRole('button',{name:'Relance faite',exact:true}).dblclick();
    await dialog.waitFor({state:'detached'});
    check(quotes()[late].chased===day&&quotes()[late].rev===2&&await chase.count()===2&&/À traiter 3 /.test(await says()),about+'« Relance faite » enlève ce devis de l’accueil, même touché deux fois');

    // Une cliente sans e-mail se relance par téléphone. Le devis dit quand.
    await chase.first().click();await title('Relancer le client');
    check(!await dialog.getByRole('link',{name:'Ouvrir l’e-mail'}).count()&&await dialog.getByRole('link',{name:'Appeler'}).count()===1,about+'sans e-mail, il reste l’appel');
    await press('Retour');await title('Devis D-000002');
    check(/Expire demain\./.test(await says(dialog))&&await dialog.getByRole('button',{name:'Relancer',exact:true}).count()===1,about+'la fiche du devis donne la raison et propose « Relancer »');
    await capture('fiche');
    await press('Fermer');
    await open('Devis');
    const list=(await main.locator('.quote-line').allInnerTexts()).map(text=>text.replace(/\s+/g,' '));
    check(list.length===4&&list[0].includes(soon)&&/À relancer$/.test(list[0])&&/Ancien devis.*Expiré$/.test(list[1])&&list.slice(2).every(text=>/En attente$/.test(text)),about+'la page Devis met en premier ceux qui restent à relancer');
    await capture('devis');
    await main.getByRole('button',{name:new RegExp(late)}).click();await title('Devis D-000001');
    check(/Relancé le \d/.test(await says(dialog)),about+'le devis relancé garde la date');
    // La cliente signe : plus rien à relancer.
    await press('Modifier');await title('Modifier le devis');await dialog.getByLabel('Délai ou date de réalisation').fill('En mars');await press('Enregistrer le devis');await title('Devis D-000001');
    check(quotes()[late].chased===day&&quotes()[late].timing==='En mars',about+'modifier le devis garde la date de la relance');
    await press('Refusé par le client');
    await dialog.getByText(/^Refusé par le client le/).waitFor();
    check(!/Relancé|Relancer/.test(await says(dialog)),about+'un devis refusé ne se relance plus');
    // Expiré, le message propose un nouveau devis.
    await press('Fermer');await main.getByRole('button',{name:/Ancien devis/}).click();await title('Devis D-000004');
    await press('Relancer');await title('Relancer le client');
    check(/n’est plus valable depuis le .*Souhaitez-vous que je vous en prépare un nouveau/.test(await dialog.getByLabel('Message').inputValue()),about+'pour un devis expiré, le message propose d’en préparer un nouveau');
    await capture('expire');
    // Sans réseau, rien n'est noté : la fenêtre reste, avec un message clair. Le réseau revenu, la même touche suffit.
    await page.context().setOffline(true);await press('Relance faite');
    await page.getByRole('alert').filter({hasText:/\S/}).first().waitFor();
    check(await dialog.count()===1&&!quotes()['Ancien devis'].chased,about+'sans réseau, la fenêtre reste ouverte et rien n’est noté');
    await capture('sans-reseau');
    await page.context().setOffline(false);await press('Relance faite');await dialog.waitFor({state:'detached'});
    check(quotes()['Ancien devis'].chased===day,about+'le réseau revenu, la relance se note');
  })));
});
