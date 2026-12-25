// Les textes juridiques se lisent sans compte : même page sur ordinateur et sur téléphone, sans rien demander au serveur de fiches.
import {journey,sizes} from './outils.mjs';

const pages=[['/mentions-legales','Mentions légales'],['/confidentialite','Confidentialité'],['/conditions','Conditions de la bêta'],['/sous-traitance','Contrat de sous-traitance']];
for(const size of process.argv[2]?[process.argv[2]]:Object.keys(sizes)){
  console.log('\nTextes juridiques sans compte, '+size);
  await journey({},async site=>{
    const {check}=site,{page,context,capture}=await site.visitor(null,{size,name:'textes'}),asked=[];
    page.on('request',request=>{if(new URL(request.url()).pathname.startsWith('/api/'))asked.push(request.url())});
    const title=name=>page.getByRole('heading',{level:1,name,exact:true}).waitFor(),links=page.getByRole('navigation',{name:'Textes juridiques'});

    // Depuis l'écran de connexion : c'est là qu'un artisan les cherche avant d'entrer.
    await page.goto(site.base+'/');
    await title('Connexion');
    check(await links.getByRole('link').count()===4,'les quatre textes sont proposés sous la connexion');
    await capture('connexion',{fullPage:true});
    await links.getByRole('link',{name:'Confidentialité',exact:true}).click();
    await title('Confidentialité');
    check(await page.title()==='Confidentialité · Burodepoche','l’onglet porte le nom du texte');
    asked.length=0;

    for(const [path,name] of pages){
      const answer=await page.goto(site.base+path);
      await title(name);
      const headers=answer.headers();
      check(answer.status()===200&&/no-store/.test(headers['cache-control'])&&/noindex/.test(headers['x-robots-tag'])&&headers['strict-transport-security']==='max-age=31536000',name+' : ouvert à tous, protégé comme les autres pages');
      check(await page.getByText(/^Brouillon/).isVisible(),name+' : le brouillon se voit dès l’ouverture');
      // Sur un téléphone, la page se dézoome au lieu de défiler : on compare chaque ligne à la largeur de l'écran.
      const wide=await page.evaluate(()=>[...document.querySelectorAll('main *')].filter(x=>x.getBoundingClientRect().right>document.documentElement.clientWidth+1).map(x=>x.textContent.slice(0,40)));
      check(wide.length===0,name+' : rien ne dépasse de l’écran'+(wide.length?' ('+wide[0]+')':''));
      check(await links.getByRole('link').count()===3,name+' : mène aux trois autres');
      check(await page.getByRole('button',{name:'Imprimer ou enregistrer'}).isVisible(),name+' : se garde sur l’appareil');
      await capture(path.slice(1),{fullPage:true});
    }
    check(asked.length===0,'lire un texte n’interroge ni la connexion ni les fiches');
    check((await context.cookies()).length===0&&await page.evaluate(()=>localStorage.length+sessionStorage.length)===0,'lire un texte ne pose aucun cookie et n’écrit rien dans le navigateur');

    await page.getByRole('link',{name:'Revenir à Burodepoche'}).click();
    await title('Connexion');
    await page.goto(site.base+'/mentions-legales');
    const [file]=await Promise.all([context.waitForEvent('page'),page.getByRole('link',{name:'ce fichier'}).click()]);
    await file.waitForLoadState();
    const text=await file.evaluate(()=>document.body.innerText);
    check(/utilisés par Burodepoche/.test(text)&&/Mozilla Public License/.test(text),'les licences s’ouvrent à part, avec leurs accents');

    await page.emulateMedia({media:'print'});
    check(await links.isHidden()&&await page.getByRole('button').count()===0&&await page.getByRole('heading',{level:1}).isVisible(),'à l’impression, il ne reste que le texte');
  });
}
