import {tints} from './tints';
import {csv,deviceTable} from './activity';
import {specsText} from './followed';
import {makePDF} from './billPdf';
import type {Company} from './company';
import {paces} from './einvoice';
import {mateName} from './crew';
import {baseOf,roleNames} from './roles';
import type {Former,Mate} from './scope';
import {billFile,billName,bookCsv,branded,deductedName,legalName,type Book} from './invoicing';
import type {Logos} from './logo';
import {fileName,files,stored,type Doc} from './papers';
import {moments,type Photo} from './photos';
import {amounts,sums,type Line} from './lines';
import {pretty,quoteNumber,sectors,today,total,type Quote,type Store,type Visit} from './model';
import {actions,archiveCsv,balance,euro,moment,paymentNumber,type Payment} from './payments';
import {makeQuotePDF} from './quotePdf';
import {parties,placeText,quoteState,quoteStates} from './quotes';
import {device,trades} from './trades';
import {marksText} from './intake';
import {kindIds,kindOf,units,type Extra} from './kinds';
import {shown} from './values';
import {rushPrices} from './surcharge';
import {dayNames,looks,rateLines,shown as siteParts,spanText} from './site';
import {quoteTexts,tongues} from './tongues';
import {jobFor,placeName,stateNames} from './words';
import {aside,type Packed} from './zip';

// « Emporter mes fiches » : tout ce que l'entreprise a enregistré, dans un dossier qui s'ouvre sans Arwetowa.
// La sauvegarde chiffrée sert à restaurer. Ce dossier sert à relire ses fiches, à les reprendre ailleurs ou à partir.
export type Everything={rows:Store;company:Company;book:Book;logos?:Logos;photos?:Photo[];team?:Mate[];former?:Former[]};
// « trace » : la ligne du journal qui note l'archive des règlements. Sans elle, le dossier ne contient pas d'archive.
// « step » est appelé avant chaque document : il montre l'avancement et peut tout arrêter.
// « photo » va chercher une image, et « file » le fichier d'un document. Sans eux, le dossier dit seulement ce qui existe.
type Options={at:string;trace?:Pick<Payment,'seq'|'at'>;step?:(done:number,total:number)=>Promise<boolean>;photo?:(id:string)=>Promise<Uint8Array<ArrayBuffer>>;file?:(id:string)=>Promise<Uint8Array<ArrayBuffer>>};
type Table={name:string;about:string;count?:number;data:string};
type Paper={folder:'devis'|'factures';name:string;build:()=>Promise<Uint8Array>};

const decimal=(n:number)=>String(n).replace('.',',');
const yes=(value:boolean)=>value?'oui':'';
const table=(name:string,about:string,titles:string[],list:string[][]):Table=>({name,about,count:list.length,data:csv([titles,...list])});
const lineTitles=['Désignation','Quantité','Unité','Prix unitaire TTC EUR','TVA (%)','Total TTC EUR','Désignation traduite'];
// « sign » à -1 : la ligne compte en moins.
const lineCells=(l:Line,sign=1,label=l.label)=>[label,decimal(sign*l.qty),l.measure??'',euro(l.unit),decimal(l.rate/100),euro(sign*amounts(l).gross),l.also??''];
const forms:Record<Quote['withdrawal'],string>={'':'Pas de formulaire',services:'Formulaire joint, main-d’œuvre seule',goods:'Formulaire joint, avec du matériel fourni'};

// Un logo porte le nom que « tout.json » lui donne : son empreinte.
const logoFile=(hash:string,image:string)=>'logos/'+hash+(image.startsWith('data:image/png')?'.png':'.jpg');
// Un document garde son nom, suivi du début de son identifiant : deux plans peuvent porter le même.
const docFile=(d:Doc)=>stored(d)&&d.type?'documents/'+(fileName({...d,type:''}).replace(/\s+/g,'-').slice(0,80)||'document')+'-'+d.id.slice(0,8)+files[d.type].end:'';
// Une photo porte la date de son travail et son moment, pour se retrouver sans ouvrir de tableau.
const photoFile=(p:Photo,v?:Visit)=>'photos/'+(v?.date??p.at.slice(0,10))+'-'+(p.when==='before'?'avant':'apres')+'-'+p.id.slice(0,8)+'.jpg';
// Le site préparé dans l'application, publié ou non.
const siteLines=({slug,look,hook,about,zone,week,shows,rates,booking,gallery}:Company['site']):[string,string][]=>[['Adresse du site',slug],['Modèle du site',look&&looks[look].name],['Titre du site',hook],['Présentation du site',about],['Communes du site',zone.join(', ')],
  ['Horaires du site',week.map((day,i)=>day.length?dayNames[i]+' '+spanText(day):'').filter(Boolean).join(' ; ')],['Ce que montre le site',shows.map(part=>siteParts[part]).join(', ')],['Tarifs du site',rateLines(rates).map(line=>line.join('\u00a0: ')).join(' ; ')],
  ['Réservation en ligne',shows.includes('booking')?'Créneaux de '+booking.minutes+' minutes, '+booking.notice+' heures avant au plus tard, sur '+booking.days+' jours':''],['Photos du site',gallery.map(g=>g.label||g.photo).join(', ')]];
// Le profil et l'identité légale, une information par ligne. Ce qui n'est pas rempli n'apparaît pas.
function profile({tongues:spoken,name,contact,phone,email,address,logo,tint,trade,travel,cover,spots,live,rush,stages,pay,einvoice,compare,branches,site,away,referral}:Company,{issuer:s}:Book,logos:Logos={}){
  const list:[string,string][]=[['Nom de l’entreprise',name],['Prénom et nom',contact],['Téléphone',phone],['E-mail',email],['Adresse',address],['Logo',logos[logo]?logoFile(logo,logos[logo]):logo],['Couleur',tints[tint]],['Métier',trades[trade].name],['Lieu des photos noté',spots?'Oui':'Non'],['Participe à l’indice des prix',compare?'Oui':'Non'],['Plateforme agréée',einvoice.platform],['Déclaration de TVA',s?.tax==='tva'?paces[einvoice.pace]:''],['Position proposée pendant un trajet',live?'Oui':'Non'],['Majorations d’un dépannage urgent',rushPrices(rush).map(l=>l.join(' ')).join(' ; ')+(rush.travel?' ; déplacement compris':'')],['Garantie sur le travail, en mois',cover?String(cover):''],['Déplacement TTC EUR',travel?euro(travel):''],['Étapes des affaires',stages.map(s=>s.label).join(', ')],['Agences',branches.join(', ')],['Estimation des cotisations',pay.basis?String(pay.rate).replace('.',',')+' % '+(pay.basis==='takings'?'de l’argent reçu':'de ce qui reste après les achats'):''],
    ...siteLines(site),['Absence annoncée',away.from?'Du '+pretty(away.from)+' au '+pretty(away.until)+(away.text?'. '+away.text:''):''],['Langues proposées',spoken.map(t=>tongues[t]).join(', ')],['Parrainage',referral.on||referral.gift?(referral.on?'Allumé':'Éteint')+(referral.gift?'. '+referral.gift:''):''],
    ...(s?[['Raison sociale',legalName(s)],['SIREN',s.siren],['SIRET',s.siret??''],['Adresse du siège',s.address],['Téléphone sur les factures',s.phone??''],['E-mail sur les factures',s.email],
      ['Régime de TVA',s.tax==='tva'?'TVA facturée':'Franchise en base'],['Numéro de TVA',s.vatId],['TVA d’après les débits',yes(s.debits)],['Assurance professionnelle',s.insurance??''],['Médiateur de la consommation',s.mediator??''],
      ['Préfixe des factures',s.prefix],['Premier numéro',String(s.initial)],['Délai de paiement en jours',String(s.delay)],['Instructions de règlement',s.instructions],['Mentions complémentaires',s.mentions]] satisfies [string,string][]:[])];
  return list.filter(([,value])=>value);
}

// « Bons de commande » devient « bons-de-commande » : un nom de fichier sans accent ni espace, que tout le monde sait lire.
const tableName=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

// Les tableaux, dans l'ordre du temps, avec les mots du métier. Un tableau vide n'est pas dans le dossier.
// « signature » range le tracé dans son propre fichier et rend son nom.
function tablesOf({rows,company,book,logos,photos=[],team=[],former=[]}:Everything,{at,trace}:Options,signature:(name:string,path:string)=>string):Table[]{
  const {trade}=company,job=jobFor(trade),words=trades[trade].follow??device,states=stateNames(trade),day=today(new Date(at)),{issuer}=book;
  const people=new Map(rows.people.map(p=>[p.id,p.name])),visits=new Map(rows.visits.map(v=>[v.id,v])),quotes=[...rows.quotes].reverse(),docs=[...book.docs].reverse();
  const known=new Map(quotes.map(q=>[q.id,q])),client=(id='')=>people.get(id)??'',whom=(ids:string[]=[])=>ids.map(id=>mateName(id,team,former)).join(', ');
  const places=new Map(rows.more.estate.map(e=>[e.id,[e.label,e.lot].filter(Boolean).join(', ')])),spot=(id='')=>places.get(id)??'';
  const things=new Map(rows.devices.map(d=>[d.id,d.label])),thing=(id='')=>things.get(id)??'';
  const followed=deviceTable(rows.devices,rows.people,words),money=(v:Visit)=>balance(rows,v,book.docs);
  return [
    table('clients','tes clients',['Nom ou raison sociale','Type de client','Téléphone','E-mail','Adresse','Code postal et ville','Notes internes','Prospect','Origine','Étiquettes','Pas de relance','SIRET','Il paie pour d’autres','Code du service','Bon de commande obligatoire','Langue','Identifiant'],
      rows.people.map(p=>[p.name,p.plan,p.phone,p.email,p.street,p.city,p.notes,yes(!!p.prospect),p.origin??'',p.tags?.join(', ')??'',yes(!!p.quiet),p.siret??'',p.sector?sectors[p.sector]:'',p.desk??'',yes(!!p.ordered),p.lang?tongues[p.lang]:'',p.id])),
    table(job.many,'tes '+job.many,['Date','Heure','Durée en minutes','Client','Intitulé','Statut','Lieu','Prix EUR','Déplacement EUR',job.parts+' EUR','Total EUR','Enlevé par avoir EUR','Reçu EUR','Reste à payer EUR',
      'Devis','Adresse si elle est différente','Lieu enregistré','Bon de commande',words.name,'Relevés','Confié à','Agence','Compte rendu','Signé par','Signature','Identifiant','Identifiant du client'],
      rows.visits.map(v=>[v.date,v.time,String(v.minutes),client(v.clientId),v.label,states[v.state],placeName(v.place,trade),euro(v.price),euro(v.travel),euro(v.parts),euro(total(v)),euro(total(v)-money(v).due),euro(money(v).paid),euro(money(v).owed),
        quoteNumber(known.get(v.quote??'')??{seq:0}),v.site??'',spot(v.estate),v.po??'',thing(v.device),specsText(v.specs).join('\n'),whom(v.who),v.branch??'',v.work,v.signer,signature(job.name+'-'+v.date+'-'+v.id.slice(0,8),v.signature),v.id,v.clientId])),
    table('photos','la liste de tes photos',['Prise le','Moment','Client','Intitulé','Fichier','Identifiant','Identifiant du travail'],photos.map(p=>{const v=visits.get(p.visit);return [moment(p.at),moments[p.when],client(v?.clientId),v?.label??'',photoFile(p,v),p.id,p.visit]})),
    table('devis','tes devis',['Numéro','Date du devis','Valable jusqu’au','État','Client','Objet du devis','Lieu','Adresse si elle est différente','Total HT EUR','TVA EUR','Total TTC EUR','Acompte demandé (%)','Prix de ce devis EUR',
      'Délai ou date de réalisation','Déchets du chantier','Logement achevé depuis plus de deux ans','Droit de rétractation','Travaux demandés avant la fin du délai','Note pour le client','Traduit en','Traduction','Lieu enregistré','Bon de commande',words.name,'Ce dont il parle','TVA due par le client','Dépannage urgent','Somme bloquée avant le départ','Relancé le','Ouvert en ligne le','Accepté le','Signé par','Refusé ou abandonné le','Accord enregistré le','Empreinte','Signature','Identifiant','Identifiant du client','Identifiant du travail auquel il s’ajoute'],
      quotes.map(q=>{
        const {net,tax,gross}=sums(q.lines),seq=quoteNumber(q);
        return [seq,q.date,q.until,quoteStates[quoteState(q,day)],q.buyer||client(q.clientId),q.label,placeName(q.place,trade),q.address,euro(net),euro(tax),euro(gross),String(q.deposit),euro(q.fee),
          q.timing,q.waste,yes(q.housing),forms[q.withdrawal],yes(q.early),q.note,q.tongue?tongues[q.tongue]:'',quoteTexts.map(name=>q.also?.[name]).filter(Boolean).join('\n'),spot(q.estate),q.po??'',thing(q.device),q.object??'',yes(!!q.reverse),yes(!!q.urgent),yes(!!q.hold),q.chased??'',q.shared??'',q.accepted,q.signer,q.refused,q.proof?moment(q.proof.at):'',q.proof?.hash??'',signature('devis-'+seq,q.signature),q.id,q.clientId,q.job??''];
      })),
    table('devis-lignes','le détail de tes devis',['Devis',...lineTitles],quotes.flatMap(q=>q.lines.map(l=>[quoteNumber(q),...lineCells(l)]))),
    {name:'factures',about:'tes factures et tes avoirs',count:docs.length,data:bookCsv(docs,id=>{const v=visits.get(id);return v?money(v).settled?.day??'':''})},
    table('factures-lignes','le détail de tes factures et de tes avoirs',['Document','Type',...lineTitles],docs.flatMap(b=>{
      // Un avoir compte en moins, un acompte déduit aussi. Un avoir intégral rend les lignes et reprend ce qui était déjà déduit : les acomptes et les avoirs partiels.
      const sign=b.kind==='credit'?-1:1,taken=(b.deposits??[]).flatMap(d=>d.lines.map(l=>lineCells(l,-sign,deductedName(d))));
      return [...b.draft.lines.map(l=>lineCells(l,sign)),...taken].map(cells=>[b.number,billName(b),...cells]);
    })),
    table('reglements','tes règlements',['Numéro','Date','Opération','Client','Objet','Mode','Montant EUR','Facture','Ligne corrigée','Motif'],rows.payments.map(p=>{
      const about=visits.get(p.target)??known.get(p.target),kept=p.action==='archive';
      return [paymentNumber(p),p.day,actions[p.action],client(about?.clientId),about?.label??'',p.method,kept?'':euro(p.amount),p.doc,p.original&&!kept?paymentNumber({seq:p.original}):'',p.reason];
    })),
    ...(trace?[{name:'reglements-archive',about:'l’archive de tes règlements, à montrer en cas de contrôle',
      data:archiveCsv(rows.payments.filter(p=>p.seq<trace.seq),{name:issuer?legalName(issuer):company.name,siren:issuer?.siren??'',period:'',at:trace.at})}]:[]),
    table('depenses','tes dépenses',['Date','Libellé','Catégorie','Montant EUR','Dont TVA EUR','Travail concerné','Notes','Identifiant'],[...rows.expenses].reverse().map(e=>[e.date,e.label,e.category,euro(e.amount),e.tax?euro(e.tax):'',e.visitId?visits.get(e.visitId)?.label??e.visitId:'',e.notes,e.id])),
    table(tableName(words.module),'ce que tu suis pour tes clients',[...followed[0],words.history,'Identifiant','Identifiant du client'],rows.devices.map((d,i)=>[...followed[i+1],d.notes,d.id,d.clientId])),
    table('rappels','tes rappels',['Échéance','À faire','Client','Confié à','Prioritaire','Terminé le','Notes internes','Identifiant','Identifiant du client'],
      rows.tasks.map(t=>[t.date,t.label,client(t.clientId),whom(t.who),yes(t.important),t.completed,t.notes,t.id,t.clientId])),
    table('catalogue','tes prestations et leurs prix',['Nom','Prix TTC EUR','Durée en minutes','Lieu','Identifiant'],
      company.services.map(s=>[s.label,s.price===null?'':euro(s.price),String(s.minutes),placeName(s.place,trade),s.id])),
    // Les fiches des modules : une colonne par case, d'après leur description. Un champ ajouté y entre tout seul.
    ...kindIds.map(id=>{
      // Ce qui n'est ni un texte, ni un nombre se dit en mots. Une signature est un dessin : elle va dans son fichier.
      const own=(row:Extra,name:string)=>row.kind==='errand'&&name==='things'?row.things.map(t=>t.label+'\u00a0: '+t.qty.toLocaleString('fr-FR')+(t.unit==='u'?'':' '+units[t.unit])).join('\n')
        :row.kind!=='intake'?undefined:name==='marks'?marksText(row.marks):name==='specs'?specsText(row.specs).join('\n'):name==='signature'||name==='receipt'?signature('prise-en-charge-'+row.date+'-'+row.id.slice(0,8)+(name==='receipt'?'-retour':''),row[name]):undefined;
      const {many,fields,parent}=kindOf(id),list=[...rows.more[id]] as Extra[],columns=Object.entries(fields);
      return table(tableName(many),'tes '+many,[...columns.map(([,f])=>f.label.replace('(€)','EUR')),'Identifiant',...(fields.clientId?['Identifiant du client']:parent?['Identifiant lié']:[]),...(id==='doc'?['Empreinte du fichier']:[])],list.reverse().map(row=>{
        const value=row as unknown as Record<string,unknown>;
        return [...columns.map(([name,f])=>own(row,name)??(name==='hash'&&row.kind==='doc'?docFile(row):name==='who'?mateName(String(value[name]),team,former):f.is==='money'?euro(Number(value[name])):f.is==='date'?String(value[name]):f.is==='check'?yes(!!value[name]):f.is==='text'&&f.silent?String(value[name]??''):shown(f,value[name],rows))),row.id,...(fields.clientId||parent?[String(value[parent?.[0]??'clientId'])]:[]),...(row.kind==='doc'?[row.hash]:[])];
      }));
    }),
    table('equipe','ton équipe',['Nom','Rôle','Agence','Coût d’une heure EUR','Encore présent','Identifiant'],team.length>1||former.length?[...team.map(m=>{const base=baseOf(m.role);return [m.name,base?roleNames[base]:'',m.branch,m.hourly?euro(m.hourly):'','oui',m.id]}),...former.map(f=>[f.name,'','','','',f.id])]:[]),
    {name:'entreprise',about:'ton entreprise et son identité légale',data:csv([['Information','Valeur'],...profile(company,book,logos)])}
  ].filter(t=>t.count!==0);
}

// Les documents à dessiner. Un devis en attente demande l'identité légale de l'entreprise : « nameless » liste ceux qui l'attendent.
function papersOf({rows,company,book,logos={}}:Everything){
  const people=new Map(rows.people.map(p=>[p.id,p])),papers:Paper[]=[],nameless:string[]=[];
  for(const q of [...rows.quotes].reverse()){
    const {issuer,...client}=parties(q,book.issuer&&branded(book.issuer,company),people.get(q.clientId)),name='Devis-'+quoteNumber(q);
    if(issuer)papers.push({folder:'devis',name,build:()=>makeQuotePDF(q,{...client,issuer,place:placeText(q,company.trade),logo:logos[issuer.logo??'']})});
    else nameless.push(name);
  }
  for(const b of [...book.docs].reverse())papers.push({folder:'factures',name:billFile(b),build:()=>makePDF(b,logos[b.issuer.logo??''])});
  return {papers,nameless};
}
const absent=(names:string[],why:string,most:number)=>names.length?['Pas de PDF pour '+names.slice(0,most).join(', ')+(names.length>most?' et '+(names.length-most)+' autres':'')+'\u00a0: '+why]:[];

// Le mode d'emploi, pour l'artisan qui rouvre ce dossier dans un an. Une phrase par ligne : le bloc-notes ne les coupe pas.
function guideOf({name,trade}:Company,at:string,contents:string[],notes:string[]){
  return [
    'Arwetowa, fiches de '+name,'Dossier préparé le '+moment(at)+'.','',
    'Ce dossier contient les coordonnées de tes clients. Il n’est pas protégé par un mot de passe.','Range-le en lieu sûr, et efface-le quand il ne te sert plus.','',
    'CE QU’IL CONTIENT','',...contents.map(line=>'- '+line),'',...notes.flatMap(line=>[line,'']),
    'POUR OUVRIR LES TABLEAUX','','Un double-clic ouvre un fichier .csv dans ton tableur.','Les montants sont en euros. Une date s’écrit année-mois-jour.',
    'Une apostrophe devant un texte évite que le tableur le prenne pour un calcul.','',
    'POUR PASSER À UN AUTRE LOGICIEL','','Donne-lui tout.json\u00a0: aucune fiche n’y manque. Les montants y sont en centimes.',
    'people\u00a0: clients. visits\u00a0: '+jobFor(trade).many+'. quotes\u00a0: devis. expenses\u00a0: dépenses.','devices\u00a0: '+(trades[trade].follow??device).module.toLowerCase()+'. tasks\u00a0: rappels. payments\u00a0: règlements.',
    'company\u00a0: entreprise, métier et catalogue. book\u00a0: identité légale, brouillons, factures et avoirs.','',
    'À GARDER','','Tes factures et tes avoirs se gardent 10\u00a0ans, même si tu quittes Arwetowa.',
    'Arwetowa ne sait pas relire ce dossier. Pour remettre des fiches en place, il faut une sauvegarde chiffrée.',''
  ].join('\r\n');
}

// Rend tous les fichiers du dossier, ou null si la préparation est arrêtée. « notes » : ce que l'artisan doit savoir.
export async function handover(all:Everything,options:Options):Promise<{files:Packed[];notes:string[]}|null>{
  const {at,step}=options,encoder=new TextEncoder(),text=(name:string,content:string):Packed=>({name,data:encoder.encode(content)});
  const signatures:Packed[]=[];
  // Un tracé seul, lisible par tout navigateur. Le modèle n'y laisse passer que des points et des traits.
  const tables=tablesOf(all,options,(name,path)=>path&&signatures[signatures.push(text('signatures/'+name+'.svg',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 170"><path d="${path}" stroke="#132551" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`))-1].name);
  const logoFiles=Object.entries(all.logos??{}).map(([hash,image]):Packed=>({name:logoFile(hash,image),data:Uint8Array.from(atob(image.split(',')[1]),c=>c.charCodeAt(0))}));
  const {papers,nameless}=papersOf(all),drawn:Packed[]=[],failed:string[]=[],count={devis:0,factures:0},jobs=new Map(all.rows.visits.map(v=>[v.id,v]));
  const {photos=[]}=all,shots=options.photo?photos:[],docs=options.file?all.rows.more.doc.filter(stored):[],steps=papers.length+shots.length+docs.length;let lost=0,missing=0;
  for(const [i,{folder,name,build}] of papers.entries()){
    if(step&&!await step(i,steps))return null;
    // Un document impossible à dessiner n'arrête pas les autres : le mode d'emploi le nomme.
    try{drawn.push({name:folder+'/'+name+'.pdf',data:new Uint8Array(await build())});count[folder]++}
    catch{failed.push(name)}
  }
  const pictures:Packed[]=[];
  for(const [i,p] of shots.entries()){
    if(step&&!await step(papers.length+i,steps))return null;
    try{pictures.push({name:photoFile(p,jobs.get(p.visit)),data:aside(await options.photo!(p.id))})}catch{lost++}
  }
  const kept:Packed[]=[];
  for(const [i,d] of docs.entries()){
    if(step&&!await step(papers.length+shots.length+i,steps))return null;
    try{kept.push({name:docFile(d),data:aside(await options.file!(d.id))})}catch{missing++}
  }
  const notes=(most:number)=>[
    ...absent(nameless,'l’identité légale de ton entreprise n’est pas remplie.',most),
    ...absent(failed,'un signe du texte ne peut pas s’y écrire. Dans Arwetowa, ouvre le document puis imprime-le. Ses données sont dans les tableaux.',most),
    ...(lost?['Photos qui n’ont pas pu être lues\u00a0: '+lost+'. Vérifie ta connexion, puis prépare le dossier de nouveau.']:[]),
    ...(missing?['Documents qui n’ont pas pu être lus\u00a0: '+missing+'. Vérifie ta connexion, puis prépare le dossier de nouveau.']:[])
  ];
  const sized=(name:string,about:string,n?:number)=>n===0?[]:[name+'\u00a0: '+about+(n?' ('+n+')':'')];
  const contents=[...tables.flatMap(t=>sized(t.name+'.csv',t.about,t.count)),...sized('devis','tes devis en PDF',count.devis),...sized('factures','tes factures et tes avoirs en PDF',count.factures),...sized('photos','les photos de tes travaux',pictures.length),...sized('documents','les fichiers de tes documents',kept.length),
    ...sized('signatures','les signatures de tes clients',signatures.length),...sized('logos','le logo de ton entreprise et ceux de tes anciens documents',logoFiles.length),...sized('tout.json','toutes tes fiches, champ par champ, pour un autre logiciel')];
  return {notes:notes(5),files:[
    text('LISEZ-MOI.txt','\ufeff'+guideOf(all.company,at,contents,notes(Infinity))),...tables.map(t=>text(t.name+'.csv',t.data)),...drawn,...pictures,...kept,...signatures,...logoFiles,
    text('tout.json',JSON.stringify({logiciel:'Arwetowa',format:1,date:at,company:all.company,book:all.book,...all.rows,...(photos.length&&{photos}),...((all.team??[]).length>1&&{team:all.team,former:all.former})},null,1))
  ]};
}
