import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {newCompany} from '../app/company.ts';
import {Dialogs} from '../app/dialogs.tsx';
import {arrange,newTask} from '../app/model.ts';
import {readAvailability} from '../app/readAgenda.ts';
import {reminderFile,reminderLink,ringing} from '../app/reminder.ts';
import {Workspace} from '../app/ui.tsx';

// Arwetowa ne fait pas sonner le téléphone. L'agenda de l'artisan le fait, si le rappel y est.
const task={...newTask('2027-01-08','','Rappeler Mme Muller, 2ᵉ devis ; urgent'),rev:3,notes:'NE PAS EXPORTER'};
const at=(date,now)=>Object.values(ringing(date,Date.parse(now))).join(' ');

test('Un rappel sonne à 8 h le jour choisi, sinon à l’heure qui vient, jamais la nuit',()=>{
  assert.equal(at('2027-01-08','2026-12-31T14:20:00+01:00'),'2027-01-08 08:00');
  assert.equal(at('2026-12-31','2026-12-31T06:10:00+01:00'),'2026-12-31 08:00');
  // L'heure est passée, ou le rappel est en retard. Il reste au moins cinq minutes pour l'ajouter.
  assert.equal(at('2026-12-31','2026-12-31T08:00:00+01:00'),'2026-12-31 09:00');
  assert.equal(at('2026-12-20','2026-12-31T14:50:00+01:00'),'2026-12-31 15:00');
  assert.equal(at('2026-12-20','2026-12-31T14:57:00+01:00'),'2026-12-31 16:00');
  assert.equal(at('2026-12-20','2026-12-31T03:00:00+01:00'),'2026-12-31 08:00');
  // Après 20 h, demain matin.
  assert.equal(at('2026-12-31','2026-12-31T19:30:00+01:00'),'2026-12-31 20:00');
  assert.equal(at('2026-12-31','2026-12-31T20:05:00+01:00'),'2027-01-01 08:00');
  assert.equal(at('2026-12-31','2026-12-31T23:58:00+01:00'),'2027-01-01 08:00');
  // L'été, l'heure de Paris a deux heures d'avance.
  assert.equal(at('2027-07-01','2027-07-01T14:20:00+02:00'),'2027-07-01 15:00');
});

test('Le fichier contient une alerte à l’heure dite, le texte du rappel et rien d’autre',()=>{
  const text=reminderFile(task,ringing(task.date,Date.parse('2026-12-31T14:20:00+01:00')),0),flat=text.replaceAll('\r\n ','');
  assert.equal(text.match(/BEGIN:VEVENT/g).length,1);
  assert.match(text,/DTSTART:20270108T070000Z/);assert.match(text,/TRIGGER:PT0S/);assert.match(text,/ACTION:DISPLAY/);
  assert.ok(flat.includes('SUMMARY:Rappeler Mme Muller\\, 2ᵉ devis \\; urgent'));
  // Le même rappel, ajouté deux fois, est le même événement. Il n'occupe pas la place d'un rendez-vous.
  assert.ok(flat.includes('UID:'+task.id));assert.match(text,/SEQUENCE:3/);assert.match(text,/TRANSP:TRANSPARENT/);
  assert.doesNotMatch(flat,/NE PAS EXPORTER/);
  assert.ok(text.endsWith('\r\n')&&text.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
  assert.equal(readAvailability(text,'2027-01-08').blocks.length,0,'relu par Arwetowa, il ne bloque aucun créneau');
});

test('Le lien vers Google Agenda ouvre le bon jour, avec le texte du rappel',()=>{
  const link=new URL(reminderLink(task,{date:'2027-01-08',time:'08:00'}));
  assert.equal(link.hostname,'calendar.google.com');assert.equal(link.searchParams.get('text'),task.label);
  assert.equal(link.searchParams.get('dates'),'20270108T070000Z/20270108T071500Z');
  assert.ok(!link.href.includes('EXPORTER'));
});

test('La fiche du rappel le propose tant qu’il n’est pas fait, et dit quand le téléphone sonnera',()=>{
  const view=row=>html(el(Workspace.Provider,{value:{rows:arrange([row]),company:{...newCompany(),name:'Martin'},day:'2026-12-31'}},el(Dialogs,{panel:{type:'task',row}})));
  // Une date que l'horloge n'aura pas dépassée.
  const open=view({...task,date:'2099-01-08'});
  assert.match(open,/Faire sonner mon téléphone/);assert.match(open.replaceAll('\u00a0',' '),/le 8 janvier 2099, vers 8 h/);assert.match(open,/calendar\.google\.com/);
  assert.doesNotMatch(view({...task,completed:'2026-12-31'}),/Faire sonner/);
  // Sans texte, il n'y a rien à mettre dans l'agenda.
  assert.doesNotMatch(view({...newTask('2027-01-08')}),/calendar\.google\.com/);
});
