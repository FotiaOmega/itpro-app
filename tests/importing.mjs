// Importer ses clients : le fichier se lit sur l'appareil, l'aperçu montre les doublons, et rien ne s'enregistre avant la validation.
import {warm} from '../app/later.tsx';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {newPerson,personSchema} from '../app/model.ts';
import {emptyBook} from '../app/invoicing.ts';
import {handover} from '../app/handover.ts';
import {arrange} from '../app/model.ts';
import {zip} from '../app/zip.ts';
import {FileError,contactLimit,readContacts} from '../app/importing.ts';
import {ImportPreview} from '../app/ImportView.tsx';
import {Workspace} from '../app/ui.tsx';
import {client,day,firm,shop} from './support/shop.mjs';
import {flat,render,text} from './support/screen.mjs';
import {unzip} from './support/zip.mjs';

const utf8=s=>new TextEncoder().encode(s),latin=s=>Uint8Array.from(Buffer.from(s,'latin1'));
const read=(source,people=[],erased=[],business=false)=>readContacts(typeof source==='string'?utf8(source):source,people,erased,business);
const people=(...args)=>read(...args).found.map(f=>f.person);
// Une fiche sans ce qui ne vient pas du fichier.
const facts=({name,plan,phone,email,street,city,notes})=>({name,plan,phone,email,street,city,notes});
const one=(source,...more)=>{const list=people(source,...more);assert.equal(list.length,1);return facts(list[0])};
const known=(name,more={})=>({...newPerson(),rev:1,name,...more});
const refused=(source,expected)=>assert.throws(()=>read(source),e=>e instanceof FileError&&expected.test(flat(e.message)));

// Les noms de colonnes d'un tableur français, de Google Contacts et d'Outlook.
const excel=`Civilité;Nom;Prénom;Société;Téléphone;Tél. portable;E-mail;Adresse;Complément d'adresse;Code postal;Ville;Pays;SIRET;Remarques;Fax
Mme;Durand;Hélène;;03 89 00 00 01;0612345678;helene@exemple.fr;12 rue des Lilas;Bât. B;68100;Mulhouse;France;;Préfère le matin;03 89 00 00 09
;;;Boulangerie du Pont;389000002;;contact@boulangerie.exemple;1 place du Pont;;68000;Colmar;;12345678200010;;

`.replace(/\n/g,'\r\n');
const google=`First Name,Middle Name,Last Name,Phonetic First Name,Nickname,File As,Organization Name,Organization Title,Birthday,Notes,Photo,Labels,E-mail 1 - Label,E-mail 1 - Value,E-mail 2 - Label,E-mail 2 - Value,Phone 1 - Label,Phone 1 - Value,Phone 2 - Label,Phone 2 - Value,Address 1 - Label,Address 1 - Formatted,Address 1 - Street,Address 1 - City,Address 1 - PO Box,Address 1 - Region,Address 1 - Postal Code,Address 1 - Country,Address 1 - Extended Address
Camille,,Durand,,,,Boulangerie Martin,Gérante,1980-01-01,"Sonner
deux fois",,* myContacts,* Home,camille@exemple.fr,Work,camille@travail.exemple,Home,03 89 00 00 03,Mobile,+33 6 12 34 56 78 ::: 07 00 00 00 01,Home,"12 rue des Lilas
68100 Mulhouse
France",12 rue des Lilas,Mulhouse,,,68100,FR,
`;
const outlook=`"Titre","Prénom","Nom","Société","Rue (bureau)","Rue (bureau) 2","Ville (bureau)","Dép/Région (bureau)","Code postal (bureau)","Pays/Région (bureau)","Rue (domicile)","Ville (domicile)","Code postal (domicile)","Télécopie (bureau)","Téléphone (bureau)","Tél. mobile","Adresse de messagerie","Notes"
"","Sacha","Petit","","","","","","","","5 rue du Rhin","Colmar","68000","","","06 00 00 00 05","sacha@exemple.fr",""
"","Noa","Weber","","9 quai du Port","Porte 2","Bâle","","4001","Suisse","7 rue Haute","Huningue","68330","","","","noa@exemple.fr",""
`;

test('Un tableau de tableur devient des fiches : le nom, le portable d’abord, l’adresse entière',()=>{
  const expected=[
    {name:'Hélène Durand',plan:'Particulier',phone:'0612345678',email:'helene@exemple.fr',street:'12 rue des Lilas, Bât. B',city:'68100 Mulhouse',notes:'Préfère le matin\nAutre téléphone\u00a0: 03 89 00 00 01'},
    // Excel enlève le zéro du début d'un numéro.
    {name:'Boulangerie du Pont',plan:'Professionnel',phone:'0389000002',email:'contact@boulangerie.exemple',street:'1 place du Pont',city:'68000 Colmar',notes:'SIRET\u00a0: 12345678200010'}
  ];
  // Excel sous Windows, le même en UTF-8 avec ou sans marque, un Mac, et le « texte Unicode ».
  const mac=Uint8Array.from([...excel].map(c=>({é:0x8e,è:0x8f,â:0x89}[c]??c.charCodeAt(0))));
  for(const [name,source] of Object.entries({windows:latin(excel),utf8:utf8(excel),marque:utf8('\ufeff'+excel),mac,unicode:Uint8Array.from(Buffer.from('\ufeff'+excel.replaceAll(';','\t'),'utf16le'))}))
    assert.deepEqual(people(source).map(facts),expected,name);
  const {kind,unnamed,erased,unsure,ignored}=read(excel);
  assert.deepEqual({kind,unnamed,erased,unsure,ignored},{kind:'csv',unnamed:0,erased:0,unsure:1,ignored:['Fax']});
});

test('Les colonnes de Google Contacts et d’Outlook sont reconnues, sans mélanger deux adresses',()=>{
  assert.deepEqual(one(google),{name:'Camille Durand',plan:'Particulier',phone:'+33 6 12 34 56 78',email:'camille@exemple.fr',street:'12 rue des Lilas',city:'68100 Mulhouse',
    notes:'Sonner\ndeux fois\nSociété\u00a0: Boulangerie Martin\nAutres téléphones\u00a0: 07 00 00 00 01, 03 89 00 00 03\nAutre e-mail\u00a0: camille@travail.exemple'});
  assert.deepEqual(read(google).ignored,['Organization Title','Birthday','Labels']);
  assert.deepEqual(people(outlook).map(p=>[p.name,p.street,p.city,p.notes]),[['Sacha Petit','5 rue du Rhin','68000 Colmar',''],
    ['Noa Weber','9 quai du Port, Porte 2','4001 Bâle, Suisse','Autre adresse\u00a0: 7 rue Haute, 68330 Huningue']]);
});

test('Les colonnes techniques d’Outlook et des logiciels ne laissent rien de faux, et rien ne se perd sans le dire',()=>{
  const complete=one(`Titre;Prénom;Nom;Société;Titre;Adresse de messagerie;Type de messagerie;Nom complet de l'adresse de messagerie;E-mail Type;Adresse web;Type de téléphone
;Sacha;Petit;;;sacha@exemple.fr;SMTP;Sacha Petit (sacha@exemple.fr);SMTP;www.exemple.fr;Mobile`);
  assert.deepEqual([complete.name,complete.email,complete.phone,complete.street,complete.notes],['Sacha Petit','sacha@exemple.fr','','','']);
  const glued=one('NomClient;Tel1;Tel2;Email1;Adresse1;Adresse2;CodePostal;Ville\nCamille Durand;0389000001;0612345678;camille@exemple.fr;12 rue des Lilas;Bât. B;68100;Mulhouse');
  assert.deepEqual([glued.name,glued.phone,glued.email,glued.street,glued.city,flat(glued.notes)],['Camille Durand','0612345678','camille@exemple.fr','12 rue des Lilas, Bât. B','68100 Mulhouse','Autre téléphone : 0389000001']);
  // Deux noms dans deux colonnes : le premier est celui du client, l'autre reste dans les notes.
  const named=source=>{const {name,notes}=one(source);return [name,flat(notes)]};
  assert.deepEqual(named('Client;Contact\nBoulangerie Martin;Camille Durand'),['Boulangerie Martin','Contact : Camille Durand']);
  assert.deepEqual(named('Client;Prénom;Nom\nBoulangerie Martin;Camille;Durand'),['Boulangerie Martin','Contact : Camille Durand']);
  assert.deepEqual(named('Client;Prénom;Nom\nDURAND Camille;Camille;Durand'),['DURAND Camille','']);
  assert.deepEqual(named('Prénom du contact;Nom du contact;Société\nCamille;Durand;Boulangerie Martin'),['Camille Durand','Société : Boulangerie Martin']);
  assert.deepEqual(named('Nom;Raison sociale;Nom commercial\nCamille Durand;SARL Martin;Boulangerie Martin'),['SARL Martin','Contact : Camille Durand\nSociété : Boulangerie Martin']);
  // Sans prénom, la civilité reste devant le nom : le devis est adressé à « Mme Durand ».
  for(const [source,name] of [['Mme;Durand;','Mme Durand'],['M. et Mme;Durand;','M. et Mme Durand'],['M.;Durand;Camille','Camille Durand'],[';Durand;','Durand']])assert.equal(one('Civilité;Nom;Prénom\n'+source).name,name);
  for(const [source,name] of [['Mme;Durand Hélène','Mme Durand Hélène'],['Mme;Mme Durand','Mme Durand'],['M;Martin','M Martin']])assert.equal(one('Civilité;Nom\n'+source).name,name);
  assert.deepEqual(named('Client;Civilité;Nom;Prénom\nBoulangerie Martin;Mme;Durand;'),['Boulangerie Martin','Contact : Mme Durand']);
  assert.equal(read('Civilité;Nom;Téléphone\nMme;;0600000001\nMme;Durand;').unnamed,1);
  assert.equal(one('Civilité;Nom\n2;Durand').name,'Durand');
  // Une colonne « Type » qui parle d'autre chose est nommée comme les autres colonnes laissées de côté.
  assert.deepEqual(read('Type;Nom\nFidèle;Alix\nNouveau;Noa').ignored,['Type']);
  assert.deepEqual(read('Type;Nom\nFidèle;Alix\nPro;Noa').ignored,[]);
});

test('Un tableur qui a enlevé le zéro des codes postaux se voit, un code suisse reste entier',()=>{
  const cities=source=>people('Nom;Code postal;Ville;Pays\n'+source).map(p=>p.city);
  assert.deepEqual(cities('Alix;6000;Nice\nNoa;6400;Cannes\nSacha;75011;Paris\nEden;4001;Bâle;Suisse'),['06000 Nice','06400 Cannes','75011 Paris','4001 Bâle, Suisse']);
  assert.deepEqual(cities('Alix;68100;Mulhouse\nNoa;68000;Colmar\nEden;4001;Bâle\nSacha;6000;Nice;France'),['68100 Mulhouse','68000 Colmar','4001 Bâle','06000 Nice']);
});

test('Le séparateur, les guillemets et les lignes de titre ne gênent pas la lecture',()=>{
  const names=source=>people(source).map(p=>[p.name,p.city]);
  assert.deepEqual(names('sep=;\nNom;Ville\n"Durand; Camille";"Mulhouse"\n'),[['Durand; Camille','Mulhouse']]);
  assert.deepEqual(names('Liste des clients\n\nNom,Ville\n"L’atelier ""Bleu""","Colmar, centre"'),[['L’atelier "Bleu"','Colmar, centre']]);
  assert.deepEqual(names('Nom;Adresse;Ville\nCamille;12, rue du Port, bât. A, porte 3, étage 2;Colmar'),[['Camille','Colmar']]);
  assert.deepEqual(names('Nom\tVille\rCamille\tColmar\rSacha\tMulhouse'),[['Camille','Colmar'],['Sacha','Mulhouse']]);
  // Un guillemet au milieu d'un mot est un signe comme un autre.
  assert.deepEqual(names('Nom;Ville\nTuyau 12" Services;Colmar'),[['Tuyau 12" Services','Colmar']]);
  // « Nom et prénom », « Client », « Raison sociale » : une seule colonne suffit.
  for(const title of ['Nom et prénom','Prénom Nom','Client','Nom du client','NOM','Name','Nom ou raison sociale','Raison sociale','Société'])assert.equal(one(title+';Ville\nCamille Durand;Colmar').name,'Camille Durand',title);
  // Une ligne sans nom se compte, une ligne vide non.
  const {found,unnamed}=read('Nom;Téléphone\nCamille;0600000001\n;0600000002\n;\n');
  assert.deepEqual([found.length,unnamed],[1,1]);
});

test('Une adresse écrite dans une seule case garde sa ville à part',()=>{
  const place=address=>{const {street,city}=one('Nom;Adresse\nCamille;"'+address+'"');return [street,city]};
  assert.deepEqual(place('12 rue des Lilas 68100 Mulhouse'),['12 rue des Lilas','68100 Mulhouse']);
  assert.deepEqual(place('12 rue des Lilas\n68100 Mulhouse\nFrance'),['12 rue des Lilas','68100 Mulhouse']);
  assert.deepEqual(place('BP 10023, 68000 Colmar'),['BP 10023','68000 Colmar']);
  assert.deepEqual(place('Lieu-dit Le Moulin'),['Lieu-dit Le Moulin','']);
  assert.deepEqual(place('68100 Mulhouse'),['','68100 Mulhouse']);
  // La même adresse, écrite deux fois dans le tableau, ne se répète ni sur la fiche ni dans ses notes.
  const {street,city,notes}=one('Nom;Adresse;Code postal;Ville;Adresse complète\nCamille;12 rue des Lilas 68100 MULHOUSE;68100;Mulhouse;"12 rue des Lilas, 68100 Mulhouse"');
  assert.deepEqual([street,city,notes],['12 rue des Lilas','68100 Mulhouse','']);
});

test('Un numéro abîmé se répare s’il n’y a aucun doute, sinon il reste lisible dans les notes',()=>{
  const phone=value=>{const {phone:number,notes}=one('Nom;Téléphone\nCamille;"'+value+'"');return notes?[number,flat(notes)]:number};
  assert.equal(phone('612345678'),'0612345678');
  assert.equal(phone('33612345678'),'+33612345678');
  assert.equal(phone('+33 (0)6 12 34 56 78'),'+33 6 12 34 56 78');
  assert.equal(phone('06.12.34.56.78'),'06.12.34.56.78');
  assert.equal(phone('06\u00a012\u202f34 56 78'),'06 12 34 56 78');
  assert.equal(phone('06/12/34/56/78'),'06 12 34 56 78');
  assert.equal(phone('06 12 34 56 78 (perso)'),'06 12 34 56 78');
  assert.equal(phone('+41 61 000 00 00'),'+41 61 000 00 00');
  // L'apostrophe qu'un export ajoute devant un « + ».
  assert.equal(phone("'+33 6 12 34 56 78"),'+33 6 12 34 56 78');
  assert.deepEqual(phone('03 89 00 00 01 / 06 12 34 56 78'),['06 12 34 56 78','Autre téléphone : 03 89 00 00 01']);
  assert.deepEqual(phone('03 89 00 00 01 - 06 12 34 56 78'),['06 12 34 56 78','Autre téléphone : 03 89 00 00 01']);
  assert.equal(phone('06 12 34 56 78 ou 0612345678'),'06 12 34 56 78');
  // Un tableur a remplacé le numéro par un calcul : les chiffres sont perdus.
  for(const lost of ['6,12E+08','6.12345678E+08'])assert.deepEqual(phone(lost),['','Téléphone à vérifier : '+lost]);
  assert.deepEqual(phone('voir Paul'),['','Téléphone à vérifier : voir Paul']);
  const mail=one('Nom;E-mail\nCamille;"camille(at)exemple.fr"');
  assert.deepEqual([mail.email,flat(mail.notes)],['','E-mail à vérifier : camille(at)exemple.fr']);
});

test('Un client n’est « Professionnel » que si le fichier le dit : un particulier garde ses mentions',()=>{
  const plan=source=>{const {name,plan:kind,notes}=one(source);return [name,kind,flat(notes)]};
  assert.deepEqual(plan('Nom;Société\nCamille Durand;Boulangerie Martin'),['Camille Durand','Particulier','Société : Boulangerie Martin']);
  assert.deepEqual(plan('Nom;Raison sociale\nCamille Durand;Boulangerie Martin'),['Boulangerie Martin','Professionnel','Contact : Camille Durand']);
  assert.deepEqual(plan('Type;Nom;Société\nEntreprise;Camille Durand;Boulangerie Martin'),['Boulangerie Martin','Professionnel','Contact : Camille Durand']);
  assert.deepEqual(plan('Type de client;Nom\nProfessionnel;Camille Durand'),['Camille Durand','Professionnel','']);
  assert.deepEqual(plan('Type de client;Nom;Société\nParticulier;;Durand et fils'),['Durand et fils','Particulier','']);
  assert.deepEqual(plan('Nom;Société\nBOULANGERIE Martin;Boulangerie Martin'),['Boulangerie Martin','Professionnel','']);
  // Certains logiciels appellent « Raison sociale » le nom de tous leurs clients : seule, cette colonne ne dit rien.
  for(const title of ['Raison sociale','Société','Raison sociale / Nom'])assert.deepEqual(plan(title+';Ville\nDurand Camille;Colmar'),['Durand Camille','Particulier',''],title);
  assert.deepEqual(plan('Raison sociale;Ville\nSARL du Pont;Colmar'),['SARL du Pont','Professionnel','']);
  assert.deepEqual(plan('Type;Nom\nPersonne morale;Les Tilleuls'),['Les Tilleuls','Professionnel','']);
  // Un indépendant qui ne travaille que pour des entreprises le dit une fois. Ce que le fichier dit l'emporte toujours.
  const mixed='Type;Nom;Société\n;Camille Durand;Boulangerie Martin\nParticulier;Sacha Petit;Garage du Port\n;Noa Weber;\n;;Mairie de Colmar',sorted=business=>read(mixed,[],[],business).found.map(f=>[f.person.name,f.person.plan]);
  assert.deepEqual(sorted(false),[['Camille Durand','Particulier'],['Sacha Petit','Particulier'],['Noa Weber','Particulier'],['Mairie de Colmar','Professionnel']]);
  assert.deepEqual(sorted(true),[['Boulangerie Martin','Professionnel'],['Sacha Petit','Particulier'],['Noa Weber','Professionnel'],['Mairie de Colmar','Professionnel']]);
  assert.deepEqual([read(mixed).unsure,read(mixed,[],[],true).unsure,read('Type;Nom\nParticulier;Alix').unsure],[2,2,0]);
});

const iphone=`BEGIN:VCARD
VERSION:3.0
PRODID:-//Apple Inc.//iPhone OS 18.0//EN
N:Durand;Camille;;;
FN:Camille Durand
ORG:Boulangerie Martin;
item1.EMAIL;type=INTERNET;type=pref:camille@exemple.fr
TEL;type=HOME;type=VOICE:03 89 00 00 03
TEL;type=CELL;type=VOICE;type=pref:+33 6 12 34 56 78
TEL;type=HOME;type=FAX:03 89 00 00 09
item2.ADR;type=HOME;type=pref:;;12 rue des Lilas\\nBât. B;Mulhouse;;68100;France
item2.X-ABADR:fr
NOTE:Sonner deux fois\\, puis attendre. Le chien
  est gentil\\nClé chez le voisin
BDAY:1980-01-01
PHOTO;ENCODING=b;TYPE=JPEG:/9j/4AAQSkZJRgABAQAAAQABAAD
 TEL;type=CELL:06 66 66 66 66
 /9k=
END:VCARD
BEGIN:VCARD
VERSION:3.0
N:;;;;
FN:SARL du Pont
ORG:SARL du Pont;
TEL;type=WORK:03 89 00 00 04
X-ABShowAs:COMPANY
END:VCARD
`.replace(/\n/g,'\r\n');
const android=`BEGIN:VCARD
VERSION:2.1
N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:=50=65=74=69=74;=48=C3=A9=6C=C3=A8=6E=65;;;
FN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:=48=C3=A9=6C=C3=A8=6E=65=20=50=65=74=69=74
TEL;CELL;PREF:0600000005
ADR;HOME;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:;;=35=20=72=75=65=20=64=75=20=52=68=69=6E=0D=0A=
=36=38=30=30=30=20=43=6F=6C=6D=61=72;;;;
NOTE;CHARSET=ISO-8859-1;ENCODING=QUOTED-PRINTABLE:2=E8me =E9tage=3B porte =
bleue
END:VCARD
BEGIN:VCARD
VERSION:2.1
TEL;CELL:0600000006
END:VCARD
`;
const latest=`BEGIN:VCARD
VERSION:4.0
KIND:individual
FN:Noa Weber
TEL;VALUE=uri;TYPE="voice,cell":tel:+33-6-00-00-00-07
EMAIL;TYPE=work:noa@exemple.fr
ADR;TYPE=home:;;7 rue Haute;Huningue;;68330;France
END:VCARD
BEGIN:VCARD
VERSION:4.0
KIND:org
FN:Association des Tilleuls
END:VCARD`;

test('Un fichier de contacts d’iPhone, d’Android ou au dernier format se lit, sans la photo ni l’anniversaire',()=>{
  assert.deepEqual(people(iphone).map(facts),[
    {name:'Camille Durand',plan:'Particulier',phone:'+33 6 12 34 56 78',email:'camille@exemple.fr',street:'12 rue des Lilas, Bât. B',city:'68100 Mulhouse',
      notes:'Sonner deux fois, puis attendre. Le chien est gentil\nClé chez le voisin\nSociété\u00a0: Boulangerie Martin\nAutre téléphone\u00a0: 03 89 00 00 03'},
    {name:'SARL du Pont',plan:'Professionnel',phone:'03 89 00 00 04',email:'',street:'',city:'',notes:''}
  ]);
  const old=read(android);
  assert.deepEqual([old.kind,old.unnamed,old.ignored],['vcard',1,[]]);
  assert.deepEqual(old.found.map(f=>facts(f.person)),[{name:'Hélène Petit',plan:'Particulier',phone:'0600000005',email:'',street:'5 rue du Rhin',city:'68000 Colmar',notes:'2ème étage; porte bleue'}]);
  assert.deepEqual(people(latest).map(p=>[p.name,p.plan,p.phone,p.email,p.street,p.city]),[['Association des Tilleuls','Professionnel','','','',''],['Noa Weber','Particulier','+33-6-00-00-00-07','noa@exemple.fr','7 rue Haute','68330 Huningue']]);
  // Ce que la fiche n'a pas est nommé, comme les colonnes d'un tableau.
  assert.deepEqual([read(iphone).ignored,read(latest).ignored],[['fax','anniversaire','photo'],[]]);
  assert.deepEqual(read('BEGIN:VCARD\nFN:Noa Klein\nNICKNAME:Nono\nROLE:Gérant\nitem1.X-ABDATE;type=pref:2020-06-01\nitem2.X-ABRELATEDNAMES:Alix\nX-SOCIALPROFILE;type=facebook:http://exemple.fr/noa\nIMPP:xmpp:noa@exemple.fr\nTITLE:\nEND:VCARD').ignored,['surnom','fonction','anniversaire','proches','réseaux sociaux','messagerie']);
  // Un groupe du carnet n'est pas une personne.
  assert.deepEqual(people('BEGIN:VCARD\nFN:Famille\nX-ADDRESSBOOKSERVER-KIND:group\nX-ADDRESSBOOKSERVER-MEMBER:urn:uuid:1\nEND:VCARD\nBEGIN:VCARD\nKIND:group\nFN:Clients\nEND:VCARD\n'+latest).map(p=>p.name),['Association des Tilleuls','Noa Weber']);
  // Un carnet se lit par ordre alphabétique, comme sur le téléphone.
  assert.deepEqual(people(['Sacha Petit','Élodie Roux','alix Weber'].map(name=>'BEGIN:VCARD\nFN:'+name+'\nEND:VCARD').join('\n')).map(p=>p.name),['alix Weber','Élodie Roux','Sacha Petit']);
  // Un fichier coupé au milieu : la fiche entière se lit, la moitié non.
  assert.deepEqual(people(iphone.slice(0,iphone.indexOf('X-ABShowAs'))).map(p=>p.name),['Camille Durand']);
});

test('Les doublons se voient, avec la raison : déjà dans les fiches, même nom, ou deux fois dans le fichier',()=>{
  const list=[known('Camille Durand',{phone:'06 12 34 56 78'}),known('Sacha Petit',{email:'Sacha@Exemple.fr'}),known('Noa Weber')];
  const twins=source=>read(source,list).found.map(f=>[f.person.name,flat(f.twin)]);
  assert.deepEqual(twins(`Nom;Téléphone;E-mail
C. Durand;+33612345678;
Petit;;sacha@exemple.fr
WEBER Noa;0600000009;
M. Weber;;
Hélène Roux;0600000010;
Autre Roux;06 00 00 00 10;
Mme ROUX Helene;0600000011;`),[
    ['C. Durand','Déjà sur la fiche « Camille Durand »'],['Petit','Déjà sur la fiche « Sacha Petit »'],['WEBER Noa','Même nom que la fiche « Noa Weber »'],['M. Weber',''],
    ['Hélène Roux',''],['Autre Roux','Même contact que « Hélène Roux », plus haut dans ce fichier'],['Mme ROUX Helene','Même nom que « Hélène Roux », plus haut dans ce fichier']]);
  // Le numéro déjà connu n'est pas toujours le premier du contact.
  assert.deepEqual(twins('Nom;Fixe;Portable\nCamille;0612345678;07 00 00 00 01\nLou;03 89 00 00 01;07 00 00 00 02\nCharlie;03 89 00 00 01;'),[['Camille','Déjà sur la fiche « Camille Durand »'],['Lou',''],['Charlie','Même contact que « Lou », plus haut dans ce fichier']]);
  assert.deepEqual(twins('Nom;E-mail;E-mail 2\nPetit;nouveau@exemple.fr;SACHA@exemple.fr'),[['Petit','Déjà sur la fiche « Sacha Petit »']]);
  // La fiche porte le nom de la société : la personne, elle, se reconnaît quand même.
  assert.deepEqual(twins('Nom;Raison sociale\nCamille Durand;Boulangerie Martin\nLou Klein;Garage du Port\nKLEIN Lou;'),[['Boulangerie Martin','Même nom que la fiche « Camille Durand »'],['Garage du Port',''],['KLEIN Lou','Même nom que « Garage du Port », plus haut dans ce fichier']]);
  // Deux clients sans téléphone ni e-mail ne sont pas des doublons.
  assert.deepEqual(twins('Nom\nAlix\nAndrea'),[['Alix',''],['Andrea','']]);
  // Un numéro court, comme celui d'un poste, ne désigne pas une personne.
  assert.deepEqual(twins('Nom;Téléphone\nAlix;100 200\nAndrea;100200'),[['Alix',''],['Andrea','']]);
});

test('Le tableau « clients » de mon dossier se relit à l’identique, sans faire revenir un client effacé',async()=>{
  const list=[known('Camille Durand',{phone:'+33 6 12 34 56 78',email:'camille@exemple.fr',street:'12 rue des Lilas',city:'68100 Mulhouse',notes:'Sonner "deux fois"\nChien gentil'}),known('=1+1 Services',{plan:'Professionnel'}),known('Parti Loin',{phone:'0600000012'})];
  const at='2026-12-25T13:32:00.000Z',{files}=await handover({rows:arrange(list),book:emptyBook(),company:firm},{at});
  const table=unzip(Buffer.concat(zip(files,at))).get('clients.csv'),back=read(new Uint8Array(table),[],[list[2].id]);
  assert.deepEqual(back.found.map(f=>facts(f.person)),[list[1],list[0]].map(facts));
  assert.deepEqual([back.erased,back.ignored],[1,[]]);
  // Les fiches reçoivent un identifiant neuf : celui d'un fichier ne se reprend jamais.
  assert.ok(back.found.every(f=>f.person.rev===0&&!list.some(p=>p.id===f.person.id)));
  // Relu dans l'entreprise d'où il vient, tout y est déjà.
  assert.ok(read(new Uint8Array(table),list).found.every(f=>f.twin));
});

test('Un fichier qui n’est pas le bon dit quoi faire, et n’affiche aucune fiche',()=>{
  refused(Uint8Array.from([0x50,0x4b,3,4,20,0]),/classeur.*format CSV/);
  refused(Uint8Array.from([0xd0,0xcf,0x11,0xe0]),/classeur.*format CSV/);
  assert.equal(one('PK;Nom\n1;Alix').name,'Alix');
  refused(Uint8Array.from([0x25,0x50,0x44,0x46,0x2d,0x31,0,1,2]),/ni un tableau CSV, ni un fichier de contacts/);
  refused('',/Aucun contact dans ce fichier/);
  refused('Nom;Téléphone\n;;\n',/Aucun contact dans ce fichier/);
  refused('Durand;Camille;0612345678\nPetit;Sacha;0600000005',/nomme les colonnes.*Nom.*Téléphone.*Code postal/);
  // La première ligne est déjà un client : le tableau n'a pas de titres, et ce client ne doit pas disparaître.
  refused('Entreprise Martin;06 12 34 56 78;12 rue des Lilas;68100;Mulhouse\nSociété du Pont;06 00 00 00 05;3 rue Haute;68000;Colmar',/nomme les colonnes/);
  refused('Nom;Ville\n"Camille;Colmar\nSacha;Mulhouse',/guillemet/);
  refused('Nom\n'+'Camille\n'.repeat(contactLimit+1),/plus de 5 000 contacts/);
  assert.equal(people('Nom\n'+'Camille\n'.repeat(3)).length,3);
});

test('Quoi que contienne le fichier, chaque fiche proposée est acceptée par le vrai serveur',async()=>{
  const long='é'.repeat(3000),odd='\u0000\u0007‮😀 =cmd|\' /C calc\'!A0 <script>alert(1)</script>';
  const source='Nom;Téléphone;E-mail;Adresse;Ville;Notes\n'+[[long,'1'.repeat(80),long+'@exemple.fr',long,long,long],[odd,odd,odd,odd,odd,odd],['Camille',' ',' ',' ',' ',' ']].map(row=>row.map(c=>'"'+c.replaceAll('"','""')+'"').join(';')).join('\n');
  // Un caractère nul trahit un fichier abîmé : il est refusé en entier.
  refused(source,/ni un tableau CSV/);
  const {found}=read(source.replaceAll('\u0000',''));
  assert.equal(found.length,3);
  for(const {person} of found)assert.deepEqual(personSchema.parse(person),person);
  assert.ok(found[0].person.notes.endsWith('…')&&found[0].person.name.endsWith('…'),'un texte trop long le montre');
  const me=await shop();
  for(const {person} of found)assert.equal((await me.write(person)).status,200);
  assert.equal((await me.read()).rows.filter(r=>r.kind==='person').length,4);
  // Une case qui contient des milliers d'adresses ou de numéros ne fige pas la page.
  const crowd=Array.from({length:40_000},(_,i)=>i),started=performance.now();
  read('Nom;E-mail;Téléphone\nAlix;"'+crowd.map(i=>i+'@exemple.fr').join(',')+'";"'+crowd.map(i=>'06'+String(i).padStart(8,'0')).join(',')+'"');
  assert.ok(performance.now()-started<2000,'lecture en moins de deux secondes');
  // Des fichiers au hasard : une lecture juste ou un refus clair, jamais une panne.
  let seed=7;
  const next=n=>(seed=(seed*48271)%2147483647)%n,signs=['"',';',',','\n','\r\n','\t','=','=C3','\\','Nom','Prénom','Ville','BEGIN:VCARD\n','END:VCARD\n','FN:','N:;;','TEL;CELL:','ADR:;;','NOTE;ENCODING=QUOTED-PRINTABLE:','é','06','+33','@',' ','a.fr','😀'];
  for(let i=0;i<3000;i++){
    const junk=(i%2?'Nom;Ville\n':'')+Array.from({length:next(40)},()=>signs[next(signs.length)]).join('');
    try{for(const {person} of read(junk,[client]).found)assert.ok(personSchema.safeParse(person).success,JSON.stringify([junk,person]))}
    catch(e){assert.ok(e instanceof FileError,JSON.stringify(junk)+' : '+e.stack)}
  }
});

test('L’import se propose là où il sert : au premier client et sur la page Clients',async()=>{
  await warm();
  assert.match(text(render({page:'home'})),/Ton premier client .*Ajouter un client .*Importer mes clients/);
  assert.match(text(render({page:'clients'})),/Aucun client pour l’instant .*Importer mes clients/);
  assert.match(text(render({page:'clients',entries:[client]})),/Cliente de contrôle .*Importer des clients/);
  const seen=text(render({panel:{type:'import'}}));
  for(const words of ['Importer des clients','Fichier de contacts (.vcf) ou tableau (.csv)','Rien ne s’enregistre avant ta validation','Où trouver ce fichier'])assert.ok(seen.includes(words),words);
});

test('L’aperçu montre chaque contact, coche les nouveaux d’un tableau, et rien d’un carnet d’adresses',()=>{
  const book={...newPerson(),rev:1,name:'Camille Durand',phone:'0612345678'},rows=arrange([book]);
  const preview=(source,marks={erased:[],erasedAt:'',backupAt:''})=>{
    const value={day,company:firm,rows,online:true,marks,issue:'',getPerson:()=>undefined},file={name:'mes clients.csv',bytes:utf8(source),reading:read(source,rows.people,marks.erased)};
    return flat(html(el(Workspace.Provider,{value},el(ImportPreview,{file,back(){}}))).replaceAll('&#x27;','’'));
  };
  const boxes=page=>[...page.matchAll(/<input type="checkbox"([^>]*)>/g)].map(([,more])=>/checked/.test(more)),press=(page,name)=>page.match(new RegExp('<button([^>]*)>(?:(?!</button>).)*'+name+'(?:(?!</button>).)*</button>'))?.[1];
  const table=preview(excel),seen=text(table);
  assert.match(seen,/« mes clients\.csv »/);
  assert.match(seen,/Nouveaux · 1 Doublons · 1/);
  assert.match(seen,/Boulangerie du Pont Professionnel · 0389000002 · contact@boulangerie\.exemple 1 place du Pont, 68000 Colmar SIRET : 12345678200010/);
  assert.match(seen,/Non repris : Fax/);
  assert.deepEqual(boxes(table),[true]);
  assert.doesNotMatch(press(table,'Ajouter 1 client'),/disabled/);
  // Que des doublons : ils se montrent tout de suite, avec la raison, et rien n'est coché.
  const twins=preview(excel.slice(0,excel.indexOf(';;;Boulangerie')));
  assert.match(text(twins),/Nouveaux · 0 Doublons · 1 .*Hélène Durand .*Déjà sur la fiche « Camille Durand »/);
  assert.deepEqual(boxes(twins),[false]);
  assert.match(press(twins,'Coche les clients à ajouter'),/disabled=""/);
  // Les notes viennent avec : l'artisan les relit. Rien de tout cela quand il n'y a rien à dire.
  assert.match(seen,/Relis les notes\. N’ajoute pas un contact qui porte une donnée de santé ou un mot de passe/);
  const plainest=text(preview('Type;Nom\nParticulier;Alix'));
  assert.doesNotMatch(plainest,/Relis les notes|Non repris|Doublons|Sans indication|supprimé|sans nom/);
  assert.match(text(preview('Nom;Téléphone\nAlix;\n;0600000001')),/1 ligne sans nom laissée de côté.*Sans indication, un client est : Particulier Professionnel/);
  // Un client effacé ne revient pas tout seul : le tableau d'Arwetowa le reconnaît, un autre fichier ne le peut pas.
  const gone={erased:['11111111-1111-4111-8111-111111111111'],erasedAt:'2026-12-20T10:00:00.000Z',backupAt:''};
  assert.match(text(preview('Nom;Identifiant\nAlix;\nParti Loin;'+gone.erased[0],gone)),/1 fiche d’un client supprimé est écartée/);
  assert.match(text(preview('Nom\nAlix',gone)),/Tu as déjà supprimé un client.*ne le reprends pas/);
  const phone=preview(latest),shown=text(phone);
  assert.match(shown,/Coche tes clients.* proches/);
  assert.match(shown,/Tout cocher/);
  assert.deepEqual(boxes(phone),[false,false]);
  assert.match(press(phone,'Coche les clients à ajouter'),/disabled=""/);
  // Une seule fiche partagée depuis le téléphone a été choisie exprès : elle est cochée.
  const alone=preview('BEGIN:VCARD\nFN:Noa Weber\nEND:VCARD');
  assert.deepEqual(boxes(alone),[true]);
  assert.doesNotMatch(text(alone),/Coche tes clients/);
  // Une longue liste se montre par morceaux, mais tout ce qui est coché sera ajouté.
  const many=preview('Nom;Téléphone\n'+Array.from({length:120},(_,i)=>'Client '+i+';06'+String(i).padStart(8,'0')).join('\n'));
  assert.equal(boxes(many).length,50);
  assert.match(text(many),/Tout décocher.*Voir la suite.*Ajouter 120 clients/);
  assert.match(many,/type="search"/);
});
