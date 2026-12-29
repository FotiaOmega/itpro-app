// Une journée à deux : Léa, plombière, et Paul, coiffeur, travaillent en même temps sur le même serveur, l'un sur téléphone, l'autre sur ordinateur.
// Tout ce que Léa saisit porte le mot « Zinc », tout ce que Paul saisit porte le mot « Mauve ». Aucun des deux ne doit paraître chez l'autre.
import {readFileSync} from 'node:fs';
import {unzip} from '../support/zip.mjs';
import {identity,journey,sizes,startCompany,until} from './outils.mjs';

const lea={email:'lea@exemple.fr',contact:'Léa Martin',company:'Martin Zinc',trade:'Plombier',mark:'Zinc',job:'Intervention',plan:'Planifier l’intervention',task:'Remplacement du chauffe-eau',price:'120',menu:['Matériel']};
const paul={email:'paul@exemple.fr',contact:'Paul Petit',company:'Salon Mauve',trade:'Coiffeur à domicile',mark:'Mauve',job:'Rendez-vous',plan:'Planifier le rendez-vous',task:'Coupe à domicile',price:'35',menu:[]};
const pages=['Accueil','Planning','Clients','Finances','Facturation','Rappels','Devis','Catalogue','Réglages'];

for(const size of process.argv[2]?[process.argv[2]]:Object.keys(sizes)){
  console.log('\nDeux entreprises en même temps, Léa sur '+size);
  await journey({},async site=>{
    const {check,sqlite}=site,other=Object.keys(sizes).find(name=>name!==size);

    // Une personne devant son écran.
    async function seat(person,size){
      const {page,context,capture,open}=await site.visitor(person.email,{size,name:'voisins-'+person.mark.toLowerCase()}),dialog=page.getByRole('dialog'),main=page.getByRole('main');
      const press=(label,place=dialog)=>place.getByRole('button',{name:label,exact:true}).click();
      const sheet=label=>dialog.locator('#modal-heading').getByText(label,{exact:true}).waitFor(),fill=(label,text)=>dialog.getByLabel(label,{exact:true}).fill(text);
      const close=async()=>{await press('Fermer',dialog.locator('.sheet-head'));await until(async()=>await dialog.count()===0,'fenêtre fermée')};
      const says=async(place=dialog)=>(await place.innerText()).replace(/\s+/g,' ');
      // Une demande envoyée à la main, comme le ferait quelqu'un qui contourne l'écran. « space » : l'espace qu'il prétend avoir.
      const post=(path,body,space)=>page.evaluate(async([path,body,space])=>{
        const own=(await (await fetch('/api/records')).json()).space;
        return (await fetch(path,{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json','X-App-Request':'manager','X-App-Space':space??own}})).status;
      },[path,body,space]);
      const received=()=>page.evaluate(async()=>(await fetch('/api/records')).text());
      return {...person,page,context,capture,open,dialog,main,press,sheet,fill,close,says,post,received};
    }

    // Du premier client au règlement, avec les vrais boutons.
    async function work({page,dialog,open,press,sheet,fill,close,mark,job,plan,task,price,...person}){
      const add=async kind=>{await press('Ajouter',page);await press(kind)};
      await startCompany(site,page,{trade:person.trade,name:person.company,contact:person.contact});
      await add('Client');
      await fill('Nom ou raison sociale','Camille '+mark);await fill('Adresse','3 rue '+mark);await fill('Code postal et ville','68100 Mulhouse');await fill('Notes internes','Code '+mark);
      await press('Enregistrer');
      await sheet('Fiche client');
      await press('Devis');
      await sheet('Tes informations légales');
      await identity(dialog,{legal:person.contact,address:'1 rue '+mark+'\n68000 Colmar'});
      await press('Enregistrer');
      await sheet('Nouveau devis');
      await fill('Objet du devis',task+' '+mark);await fill('Désignation 1',task+' '+mark);await fill('Prix (€)',price);
      await press('Enregistrer le devis');
      await sheet('Devis D-000001');
      await press('Accord du client');
      const pad=dialog.getByLabel('Zone de signature');await pad.scrollIntoViewIfNeeded();
      const box=await pad.boundingBox();
      await page.mouse.move(box.x+30,box.y+50);await page.mouse.down();
      for(let i=1;i<20;i++)await page.mouse.move(box.x+30+i*8,box.y+50+Math.sin(i/2)*20);
      await page.mouse.up();
      await press('Enregistrer l’accord');
      await sheet('Devis D-000001');
      await press(plan);
      await dialog.getByText(/^Devis D-000001 accepté/).waitFor();
      await dialog.getByRole('button',{name:/^Enregistrer/}).click();
      await sheet(job);
      await press('Démarrer');
      await press('Terminer et faire signer');
      await dialog.locator('[name=work]').fill('Travail '+mark+' terminé.');
      await dialog.getByRole('button',{name:/^Terminer/}).click();
      await sheet(job);
      await press('Préparer la facture');
      await sheet('Brouillon de facture');
      await press('Enregistrer et vérifier');
      await sheet('Vérifier le brouillon');
      await dialog.getByRole('checkbox').check();
      await dialog.getByRole('button',{name:/^Émettre/}).click();
      await sheet('Facture émise');
      await press('Enregistrer le règlement');
      await dialog.getByLabel('Mode de règlement').selectOption('Virement');
      await press('Enregistrer le règlement');
      await sheet(job);
      await close();
      await add('Rappel');await fill('À faire','Rappeler '+mark);await press('Enregistrer');
      await until(async()=>await dialog.count()===0,'rappel enregistré');
      await add('Dépense');await fill('Libellé','Achat '+mark);await fill('Montant (€)','10');await press('Enregistrer');
      await until(async()=>await dialog.count()===0,'dépense enregistrée');
      await open('Accueil');
    }

    const seats=[await seat(lea,size),await seat(paul,other)],[one,two]=seats;
    await Promise.all(seats.map(work));
    const ids=Object.fromEntries(seats.map(({mark,email})=>[mark,sqlite.prepare('SELECT m.company AS id FROM members m JOIN accounts a ON a.id=m.account WHERE a.email=?').get(email).id]));
    const all=()=>JSON.stringify([sqlite.prepare('SELECT * FROM records ORDER BY owner,id').all(),sqlite.prepare('SELECT * FROM companies ORDER BY id').all()]);
    const stored=mark=>sqlite.prepare('SELECT payload FROM records WHERE owner=?').all(ids[mark]).map(({payload})=>JSON.parse(payload));
    const strangers=(mark,from)=>sqlite.prepare('SELECT COUNT(*) AS n FROM records WHERE owner=? AND instr(payload,?)').get(ids[mark],from).n;
    check(strangers('Zinc','Mauve')===0&&strangers('Mauve','Zinc')===0,'en base, aucune fiche de l’un ne porte le mot de l’autre');
    for(const {mark,contact} of seats){
      const rows=stored(mark),numbers=[rows.find(row=>row.kind==='quote').seq,...rows.filter(row=>row.kind==='invoice').map(bill=>bill.number),...rows.filter(row=>row.kind==='payment').map(entry=>entry.seq)];
      check(numbers.join()==='1,F-000001,1',contact+' a sa propre suite de numéros : devis, facture et règlement n° 1');
    }

    // Chacun redemande tout au serveur, relit ses pages, puis cherche l'autre.
    for(const [me,them] of [[one,two],[two,one]]){
      const {page,open,dialog,main,says,press,close,capture,received}=me,seen=[];
      await page.reload();
      await page.getByRole('heading',{name:'Bonjour '+me.contact.split(' ')[0]}).waitFor();
      for(const name of [...pages,...me.menu]){
        await open(name);
        const text=await says(page.locator('body'));
        if(text.includes(them.mark))seen.push(name);
        if(me===two&&/intervention/i.test(text))seen.push(name+' (mot d’un autre métier)');
      }
      check(!seen.length,me.contact+' : aucune page ne parle de l’autre'+(seen.length?' ('+seen.join(', ')+')':''));
      await open('Finances');
      check((await says(main)).includes('Encaissé '+me.price+' €'),me.contact+' : ses Finances ne comptent que son argent');
      await capture('finances',{fullPage:true});
      await page.keyboard.press('Control+k');
      const box=dialog.getByRole('searchbox');
      await box.fill(me.mark);
      await dialog.getByRole('button',{name:new RegExp('Camille '+me.mark)}).first().waitFor();
      await box.fill('Camille '+them.mark);
      await until(async()=>!(await says()).includes(me.mark),'recherche à jour');
      check(!(await says()).includes(them.mark)&&await dialog.getByRole('button',{name:/Camille/}).count()===0,me.contact+' : la recherche ne trouve pas la cliente de l’autre');
      await close();
      const answer=await received();
      check(answer.includes(me.mark)&&![them.mark,them.email,ids[them.mark]].some(secret=>answer.includes(secret)),me.contact+' : le serveur ne lui envoie rien de l’autre');
      await open('Réglages');
      await press('Préparer mon dossier',main);
      await press('Préparer le dossier');
      const link=dialog.getByRole('link',{name:'Télécharger le dossier'});await link.waitFor();
      const [file]=await Promise.all([page.waitForEvent('download'),link.click()]),inside=unzip(readFileSync(await file.path())),text=JSON.stringify([...inside].map(([name,bytes])=>[name,Buffer.from(bytes).toString('utf8')]));
      check(text.includes('Camille '+me.mark)&&!text.includes(them.mark),me.contact+' : le dossier emporté ne contient que ses fiches');
      await close();
    }

    // Paul contourne l'écran et vise les fiches de Léa, dont il aurait trouvé les identifiants.
    const target=stored('Zinc'),find=kind=>target.find(row=>row.kind===kind),client=find('person'),visit=find('visit'),task=find('task');
    const space=JSON.parse(await one.received()).space,before=all(),{company:profile,space:paulsSpace}=JSON.parse(await two.received());
    const day=visit.date,refusals=[
      await two.post('/api/records',{row:{...client,name:'Volée'},remove:false}),
      await two.post('/api/records',{row:task,remove:true}),
      await two.post('/api/records',{payment:{action:'take',seq:2,target:visit.id,rev:visit.rev,day,method:'Espèces',amount:100}}),
      ...await Promise.all([['/api/records',{row:{...task,label:'Volé'},remove:false}],['/api/company',{company:profile}],['/api/closing',{close:true}],['/api/agreement',{version:'2026-12-25'}]].map(([path,body])=>two.post(path,body,space)))
    ];
    check(refusals.every(status=>status>=400&&status<500)&&refusals.slice(3).every(status=>status===412),'Paul vise les fiches de Léa : tout est refusé ('+refusals.join(', ')+')');
    check(all()===before,'rien n’a bougé, ni chez Léa ni chez Paul');

    // Paul se connecte dans le navigateur de Léa pendant qu'elle remplit une fiche.
    const {page,dialog,press,fill,says,capture}=one;
    const swapped=async()=>{
      await press('Ajouter',page);await press('Client');
      await fill('Nom ou raison sociale','Cliente Zinc tardive');
      await site.signIn(one.context,paul.email);
    };
    const paulsHome=async()=>{
      await page.getByRole('heading',{name:'Bonjour Paul'}).waitFor({timeout:5000}).catch(()=>{});
      return await dialog.count()===0&&!(await says(page.locator('body'))).includes('Zinc')&&all()===before;
    };
    await swapped();
    await page.evaluate(()=>{document.dispatchEvent(new Event('visibilitychange'))});
    check(await paulsHome(),'de retour sur l’onglet, la saisie de Léa a disparu et l’espace de Paul s’ouvre');
    await site.signIn(one.context,lea.email);
    await page.goto(site.base+'/');
    await page.getByRole('heading',{name:'Bonjour Léa'}).waitFor();
    // L'appareil garde la journée de Léa, pour travailler sans réseau. Paul ne doit rien en trouver.
    const device=()=>page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]));
    await until(async()=>(await device()).includes(space),'journée de Léa gardée sur son appareil');
    await swapped();
    await press('Enregistrer');
    check(await paulsHome(),'si elle enregistre avant, sa fiche n’entre pas dans l’espace de Paul');
    const left=await device();
    check(left.includes(paulsSpace)&&![space,lea.mark,lea.email].some(secret=>left.includes(secret)),'dans le navigateur, il ne reste rien de Léa');
    await capture('changement-de-compte');

    // La nuit passe : personne n'a fermé son compte, tout reste.
    const night=await (await fetch(site.base+'/cdn-cgi/local/scheduled?format=json')).json();
    check(night.outcome==='ok'&&all()===before,'la tâche de nuit ne touche à rien');
  });
}
