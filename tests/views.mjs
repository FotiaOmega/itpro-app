import {warm} from '../app/later.tsx';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createElement as el} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {arrange, newPerson} from '../app/model.ts';
import {Workspace,menu} from '../app/ui.tsx';
import {Screens} from '../app/screens.tsx';
import {Dialogs} from '../app/dialogs.tsx';
import {newCompany} from '../app/company.ts';
import {newVisit,newTask,newDevice,newExpense} from '../app/model.ts';
import {newQuote} from '../app/quotes.ts';
import {eventFile,messageFor} from '../app/activity.ts';
import {eventLink} from '../app/agenda.ts';
import {crashPage} from '../lib/crash-page.ts';
const day='2026-12-19';
const company={...newCompany(),rev:1,name:'Dupont Électricité',contact:'Paul Dupont',phone:'0389000000',email:'contact@exemple.fr',address:'1 rue du Test, 68000 Colmar'};
function render(page,entries=[],panel,more){
 const rows=arrange(entries);
 const value={day,date:day,page,rows,company,agreements:[],online:true,getPerson:id=>rows.people.find(p=>p.id===id),...more};
 return renderToStaticMarkup(el(Workspace.Provider,{value},panel?el(Dialogs,{panel}):el(Screens)));
}
test('Chaque page affiche seulement les données du compte',async()=>{
 await warm();
 for(const page of menu){
  const html=render(page.id);
  assert.doesNotMatch(html,/démonstration|démo|données fictives|exemples/i);
  if(page.id==='home')assert.match(html,/Ajouter un client/);
 }
 const client={...newPerson(),name:'Contact de contrôle'};
 assert.match(render('clients',[client]),/Contact de contrôle/);
 assert.doesNotMatch(render('home',[client]),/Ajouter un client/);
 assert.doesNotMatch(render('clients'),/Contact de contrôle/);
 for (const type of ['more','new','search']) assert.doesNotMatch(render('home',[],{type}),/démo|exemples/i);
});

const client={...newPerson(),name:'Cliente de contrôle',email:'cliente@exemple.fr'};
const visits=['devis','plan','actif','fini'].map(state=>({...newVisit(day,client.id),label:'Visite '+state,state}));
const others=/ITPRO|Guillaume|Kienlen|Bartenheim|ChatGPT|Manager/i;
test('Les documents et les messages portent le nom de l’entreprise connectée, jamais un autre',()=>{
 for(const v of visits){
  const paper=render('home',[client,...visits],{type:'print',row:v});
  for(const text of [company.name,company.contact,company.phone,company.email,company.address])assert.ok(paper.includes(text),v.state+' : '+text);
  assert.doesNotMatch(paper,others);
  const message=messageFor(v,company),text=message.subject+message.body;
  assert.match(message.subject,/^Dupont Électricité · /);assert.match(message.body,/\nPaul Dupont · Dupont Électricité$/);
  assert.doesNotMatch(text,others);
  assert.match(render('home',[client,...visits],{type:'message',id:v.id}),/Dupont Électricité/);
 }
 // Un indépendant travaille souvent sous son propre nom : il n'est pas répété.
 assert.match(messageFor(visits[0],{...company,name:'Paul Dupont'}).body,/\nPaul Dupont$/);
});
test('Les écrans, les agendas et les pages d’erreur ne parlent pas d’une autre entreprise',()=>{
 const rows=[client,...visits,{...newTask(day,client.id),label:'Rappel'},{...newDevice(client.id),label:'Appareil'},{...newExpense(day),label:'Achat',amount:100}];
 for(const page of menu)assert.doesNotMatch(render(page.id,rows),others,page.id);
 for(const type of ['new','more','search','backup','restore'])assert.doesNotMatch(render('home',rows,{type}),others,type);
 for(const details of [true,false])assert.doesNotMatch(eventFile(visits,[client],'plombier',0,details),others);
 assert.doesNotMatch(eventLink(visits[1],'plombier'),others);
 assert.doesNotMatch(crashPage,others);
 for(const file of ['app/layout.tsx','app/not-found.tsx','app/global-error.tsx','public/manifest.webmanifest'])
  assert.doesNotMatch(readFileSync(file,'utf8').replace(/^import .*$/gm,''),others,file);
});
test('Pendant un enregistrement, une fiche ne s’ouvre pas dans sa version d’avant',()=>{
 // Le serveur refuserait la suite : le compte rendu écrit et la signature du client seraient perdus.
 const offer={...newQuote(company,day,client.id),label:'Offre'},open=[
  [{type:'detail',id:visits[1].id},['job.finish','job.edit','entry.remove']],
  [{type:'quote',id:offer.id},['quote.edit','quote.remove']]
 ];
 for(const busy of [false,true])for(const [panel,marks] of open){
  const html=render('home',[client,...visits,offer],panel,{busy});
  for(const mark of marks){
   const button=html.match(new RegExp('<button[^>]*data-help="'+mark+'"[^>]*>'))?.[0];
   assert.ok(button,mark+' : bouton absent');
   assert.equal(/ disabled=""/.test(button),busy,mark+(busy?' reste actif pendant l’enregistrement':' est inactif sans raison'));
  }
 }
});
