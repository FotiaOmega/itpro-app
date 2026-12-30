// Importer ses clients : un tableau, puis le carnet du téléphone. Rien n'est enregistré avant « Ajouter », et rien ne l'est deux fois.
// Un métier du bâtiment, un métier à rendez-vous et un indépendant, sur téléphone et sur ordinateur. Tous les contacts sont inventés.
import {journey,startCompany} from './outils.mjs';

const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const android='Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const trades=[{trade:'Plombier',agent:iphone,guide:'iPhone et iPad'},{trade:'Coiffeur à domicile',agent:android,guide:'Android'},{trade:'Graphiste',agent:iphone,guide:'iPhone et iPad'}];
const accounts=trades.flatMap((_,i)=>['telephone','ordinateur'].map(size=>size+i+'@exemple.fr'));
// Le tableau d'un tableur français sous Windows : points-virgules, accents à l'ancienne, zéros enlevés.
const table=Buffer.from(['Liste des clients','Civilité;Nom;Prénom;Société;Portable;E-mail;Adresse;Code postal;Ville;Remarques;Fax',
  'Mme;Durand;Hélène;Boulangerie du Pont;612345678;helene@exemple.fr;12 rue des Lilas;68100;Mulhouse;Préfère le matin;03',
  'M.;Petit;Sacha;;06 00 00 00 02;;3 place de l’Église;68000;Colmar;;',
  'Mme;Weber;;;03 89 00 00 03;weber@exemple.fr;;68330;Huningue;;',
  ';Roux;Alix;;06 00 00 00 04;;;;;;',
  'Mme;DURAND;hélène;;07 00 00 00 05;;;;;;',
  ';;;;06 00 00 00 06;;;;;;'].map(line=>line.replace('’','\'')).join('\r\n'),'latin1');
// Le carnet d'un iPhone, ou celui d'un vieil Android, qui écrit ses accents autrement. Le premier contact est déjà client.
const people=[['Sacha Petit','0600000002'],['Maman','0600000010'],['Élodie Meyer','0600000011'],['Noa Klein','0600000012'],['Garage','0389000013'],['Zoé Simon','0600000014']];
const quoted=text=>[...Buffer.from(text)].map(b=>'='+b.toString(16).toUpperCase().padStart(2,'0')).join('');
const cards={
  [iphone]:people.map(([name,phone])=>`BEGIN:VCARD\r\nVERSION:3.0\r\nN:;${name};;;\r\nFN:${name}\r\nTEL;type=CELL;type=VOICE;type=pref:${phone}\r\nPHOTO;ENCODING=b;TYPE=JPEG:/9j/4AAQ\r\n SkZJRg==\r\nEND:VCARD\r\n`).join(''),
  [android]:people.map(([name,phone])=>`BEGIN:VCARD\r\nVERSION:2.1\r\nFN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:${quoted(name)}\r\nTEL;CELL:${phone}\r\nEND:VCARD\r\n`).join('')
};

await journey({accounts},async site=>{
  const {check,sqlite}=site;
  await Promise.all(trades.flatMap(({trade,agent,guide},i)=>['telephone','ordinateur'].map(async size=>{
    const small=size==='telephone',email=size+i+'@exemple.fr',about=trade+', '+size+' : ',pro=trade==='Graphiste';
    // Les coupures voulues par l'essai s'écrivent dans la console.
    const {page,open,capture}=await site.visitor(email,{size,name:'import-'+trade.split(' ')[0].toLowerCase(),expected:/ERR_(FAILED|INTERNET_DISCONNECTED)/,...(small?{userAgent:agent}:{})}),main=page.getByRole('main'),dialog=page.getByRole('dialog');
    const says=async(place=dialog)=>(await place.innerText()).replace(/\s+/g,' '),button=name=>dialog.getByRole('button',{name,exact:typeof name==='string'}),boxes=dialog.getByRole('checkbox');
    const kept=()=>sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind='person' AND a.email=?").all(email).map(row=>JSON.parse(row.payload)),names=()=>kept().map(p=>p.name).sort().join(', ');
    const choose=(name,buffer,mimeType)=>dialog.getByLabel(/^Fichier de contacts/).setInputFiles({name,buffer,mimeType});
    const sent=[];
    page.on('request',request=>{if(request.method()==='POST'&&request.url().endsWith('/api/records'))sent.push(request.postData())});
    await startCompany(site,page,{trade});
    sent.length=0;
    await main.getByRole('button',{name:'Importer mes clients'}).click();
    check(await button(small?guide:'Tableau').getAttribute('aria-pressed')==='true'&&/Rien ne s’enregistre avant ta validation/.test(await says()),about+'la fenêtre donne les étapes de cet appareil');
    await capture('fichier');

    // Un classeur Excel : le message dit quoi faire, et le bon fichier se choisit au même endroit.
    await choose('clients.xlsx',Buffer.from([0x50,0x4b,3,4,20,0,6,0]),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    await dialog.getByRole('alert').getByText(/enregistre le tableau au format CSV/).waitFor();
    check(!await button(/^Ajouter/).count(),about+'un classeur est refusé, avec la marche à suivre');
    await choose('mes clients.csv',table,'text/csv');
    await button('Ajouter 4 clients').waitFor();
    const seen=await says();
    check(/Nouveaux · 4 Doublons · 1/.test(seen)&&/Non repris : Fax\./.test(seen)&&/1 ligne sans nom laissée de côté/.test(seen),about+'l’aperçu compte les nouveaux, les doublons et ce qu’il laisse');
    check(/Hélène Durand 0612345678 · helene@exemple\.fr 12 rue des Lilas, 68100 Mulhouse Préfère le matin/.test(seen)&&/Mme Weber/.test(seen),about+'les accents, le zéro du téléphone et l’adresse sont justes');
    check(await boxes.count()===4&&await dialog.getByRole('checkbox',{checked:true}).count()===4,about+'les clients d’un tableau sont cochés');
    for(const width of small?[390,360,320]:[1280]){
      await page.setViewportSize({width,height:844});
      // La fenêtre finit de monter avant la mesure.
      check(await dialog.evaluate(async d=>{
        await Promise.all(d.getAnimations({subtree:true}).map(a=>a.finished.catch(()=>{})));
        const add=[...d.querySelectorAll('button')].at(-1).getBoundingClientRect(),lines=[...d.querySelectorAll('.options label')];
        return d.scrollWidth<=d.clientWidth&&document.documentElement.scrollWidth<=innerWidth&&add.bottom<=innerHeight&&add.height>=44&&lines.every(e=>e.scrollWidth<=e.clientWidth&&e.getBoundingClientRect().height>=44);
      }),about+'l’aperçu tient en largeur, « Ajouter » reste visible, écran de '+width+' px');
    }
    await page.setViewportSize(small?{width:390,height:844}:{width:1280,height:900});
    await capture('apercu');
    await button('Doublons · 1').click();
    check(/Mme DURAND|hélène DURAND/.test(await says())&&/Même nom que « .* », plus haut dans ce fichier/.test(await says())&&!await boxes.first().isChecked(),about+'le doublon dit pourquoi, et n’est pas coché');
    await capture('doublons');
    await button('Nouveaux · 4').click();
    await dialog.getByRole('checkbox',{name:/Alix Roux/}).uncheck();
    await button('Ajouter 3 clients').waitFor();
    if(pro){
      await button('Professionnel').click();
      await dialog.getByText('Boulangerie du Pont',{exact:true}).waitFor();
      check(await button('Ajouter 3 clients').count()===1&&!await dialog.getByRole('checkbox',{name:/Alix Roux/}).isChecked()&&/Contact : Hélène Durand/.test(await says()),about+'en une touche, les clients sont des professionnels, et les cases restent comme elles étaient');
    }
    // Fermer sans le vouloir ne fait pas perdre le tri.
    await button('Fermer').click();await button('Continuer').click();
    check(!sent.length&&!kept().length,about+'rien n’est envoyé ni enregistré avant « Ajouter »');

    // Le réseau manque au moment d'ajouter, puis il revient.
    await page.context().setOffline(true);
    await button('Ajouter 3 clients').click();
    await dialog.getByRole('alert').filter({hasText:/\S/}).first().waitFor();
    check(/Import interrompu/.test(await says())&&/0 client sur 3/.test(await says())&&!kept().length,about+'sans réseau, la fenêtre reste et le dit');
    await page.context().setOffline(false);
    await button('Continuer').dblclick();
    await dialog.waitFor({state:'detached'});
    await page.getByText('3 clients ajoutés').waitFor();
    const first=kept().find(p=>/Durand|Boulangerie/.test(p.name));
    check(names()===(pro?'Boulangerie du Pont, Mme Weber, Sacha Petit':'Hélène Durand, Mme Weber, Sacha Petit')&&kept().every(p=>p.rev===1&&p.plan===(pro?'Professionnel':'Particulier')),about+'les trois clients cochés sont là, une seule fois, et aucun autre');
    check(first.phone==='0612345678'&&first.city==='68100 Mulhouse'&&first.notes===(pro?'Préfère le matin\nContact\u00a0: Hélène Durand':'Préfère le matin\nSociété\u00a0: Boulangerie du Pont'),about+'la fiche garde tout, la société comprise');
    check(await main.locator('.clientline').count()===3,about+'la page Clients s’ouvre avec eux');
    await capture('ajoutes');

    // Le même tableau une deuxième fois : ceux qui sont déjà là sont des doublons.
    await main.getByRole('button',{name:'Importer des clients'}).click();
    await choose('mes clients.csv',table,'text/csv');
    await button('Ajouter 1 client').waitFor();
    check(/Nouveaux · 1 Doublons · 4/.test(await says())&&/Alix Roux/.test(await says()),about+'le même fichier ne propose que le client qui manque');
    await button('Retour').click();

    // Le carnet du téléphone contient des proches : rien n'est coché. La recherche retrouve les clients.
    await choose('contacts.vcf',Buffer.from(cards[agent]),'text/vcard');
    await button('Coche les clients à ajouter').waitFor();
    check(await button('Coche les clients à ajouter').isDisabled()&&!await dialog.getByRole('checkbox',{checked:true}).count()&&/Nouveaux · 5 Doublons · 1/.test(await says()),about+'aucun contact du carnet n’est coché d’avance');
    check((await dialog.locator('.options b').allInnerTexts()).join(', ')==='Élodie Meyer, Garage, Maman, Noa Klein, Zoé Simon',about+'le carnet se lit par ordre alphabétique, avec ses accents');
    await capture('carnet');
    const search=dialog.getByRole('searchbox');
    for(const name of ['Élodie Meyer','Noa Klein','Zoé Simon']){await search.fill(name.slice(0,3));await dialog.getByRole('checkbox',{name:new RegExp(name)}).check()}
    await search.fill('');
    // La deuxième réponse se perd en route : la fiche est arrivée, mais le téléphone ne le sait pas.
    let turn=0;
    await page.route('**/api/records',async route=>{
      if(route.request().method()!=='POST'||++turn!==2)return route.continue();
      await route.fetch();await route.abort();
    });
    await button('Ajouter 3 clients').click();
    await button('Continuer').waitFor();
    check(/Import interrompu/.test(await says())&&/1 client sur 3/.test(await says())&&kept().length===5,about+'une réponse perdue arrête l’import, avec le compte des ajouts confirmés');
    await capture('interrompu');
    await page.unroute('**/api/records');
    await button('Continuer').click();
    await dialog.waitFor({state:'detached'});
    check(names().split(', ').length===6&&new Set(kept().map(p=>p.name)).size===6&&/Noa Klein/.test(names())&&!/Maman|Garage/.test(names()),about+'« Continuer » ajoute celui qui manque, sans doublon');
    check(!sent.some(body=>/Maman|Garage/.test(body)),about+'les proches n’ont jamais quitté l’appareil');

    // Un client supprimé ne revient pas sans que l'artisan le voie.
    const {status}=await page.evaluate(async row=>{
      const {space}=await (await fetch('/api/records')).json();
      return {status:(await fetch('/api/records',{method:'POST',body:JSON.stringify({row,remove:true}),headers:{'Content-Type':'application/json','X-App-Request':'manager','X-App-Space':space}})).status};
    },kept().find(p=>p.name==='Sacha Petit'));
    await page.reload();await page.getByRole('heading',{name:/^Bonjour/}).waitFor();await open('Clients');
    await main.getByRole('button',{name:'Importer des clients'}).click();
    await choose('contacts.vcf',Buffer.from(cards[agent]),'text/vcard');
    await dialog.getByText(/Tu as déjà supprimé un client/).waitFor();
    check(status===200&&!await dialog.getByRole('checkbox',{checked:true}).count(),about+'après une suppression, l’import le rappelle');
  })));
});
