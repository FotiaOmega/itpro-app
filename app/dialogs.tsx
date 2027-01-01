'use client';
import {DeviceEditor,DeviceLine,TaskEditor,TaskLine} from './tracker';
import {DraftMessage,VisitTools,YearReport} from './operations';
import {matchesDevice,siteOf} from './activity';
import {Diary} from './Diary';
import {BillDocument,BillLine,BillLink,DraftForm,Issue,IssuerForm} from './Billing';
import {currentBills,emptyBook,filterBills} from './invoicing';
import {RebateForm} from './RebateView';
import {HandoverSheet} from './HandoverView';
import {ClosingSheet} from './ClosingView';
import {ServiceForm,PriceList,TravelForm} from './Catalogue';
import {CompanyForm} from './CompanyForm';
import {LogoField} from './LogoField';
import {CorrectForm,EntryLine,EntrySheet,Journal,MoneyState,PaymentForm} from './PaymentsView';
import {DepositForm,UndoForm} from './DepositsView';
import {depositsOf,kept,paymentsOf} from './payments';
import {OutboxSheet} from './OfflineView';
import {later} from './later';
import {Prechecks} from './Prechecks';
import {albumOf} from './photos';
import {JobPhotos,PhotoPages,PhotoSheet,SpotForm,useShown} from './PhotosView';
import {Agreement,QuoteDetail,QuoteForm,QuoteLine,useNewQuote,useRush} from './QuotesView';
import {filterQuotes} from './quotes';
import {SetupEditor} from './Setup';
import {deviceFor,visitFor} from './company';
import {coverUntil} from './warranty';
import {useState} from 'react';
import {mateName} from './crew';
import {Video,AlarmClock,Siren,CalendarPlus,History,Plus,UsersRound,Receipt,FileText,CalendarDays,Download,Printer,PenLine,Send,Trash2,Play,SquarePen,CreditCard,RefreshCw,ChevronRight,SearchX,Handshake,MessageSquareQuote,Images,PhoneMissed} from 'lucide-react';
import {Unframed,useService,Sheet,Avatar,Contacts,Empty,FollowIcon,LogoImage,Long,useJob,useKept,useLogo,useModules,useMoney,useRole,useWords,useWork,menuFor,Badge,SearchBox,type Panel} from './ui';
import {cap,nameOf,newTask,euros,total,readable,newPerson,newExpense,pretty,normalized,quoteNumber,type Visit,type Entry} from './model';
import {snag,type Report as Kept} from './pocket';
import {placeName} from './words';
import {jobTargets} from './checkout';
import {useInstall} from './device';
import {LeaveButton} from './SharingBar';
import {InstallGuide} from './Install';
import {useClock} from './useClock';
import {VisitLine,ClientLine,ExpenseLine,filterPeople,filterVisits} from './screens';
import {ExpenseForm,PersonForm,VisitForm,Report} from './forms';

const ReportFile=later(()=>import('./ReportView').then(m=>m.ReportFile));
const BackupExport=later(()=>import('./Backups').then(m=>m.BackupExport)),BackupRestore=later(()=>import('./Backups').then(m=>m.BackupRestore)),SecuritySheet=later(()=>import('./SecurityView').then(m=>m.SecuritySheet)),ImportSheet=later(()=>import('./ImportView').then(m=>m.ImportSheet));
const NoticeSheet=later(()=>import('./DisputeView').then(m=>m.NoticeSheet)),DossierSheet=later(()=>import('./DisputeView').then(m=>m.DossierSheet)),JobDispute=later(()=>import('./DisputeView').then(m=>m.JobDispute));
const PayLinkSheet=later(()=>import('./CheckoutView').then(m=>m.PayLinkSheet)),OnlinesSheet=later(()=>import('./CheckoutView').then(m=>m.OnlinesSheet)),OnlineBox=later(()=>import('./CheckoutView').then(m=>m.OnlineBox));
const RushForm=later(()=>import('./RushView').then(m=>m.RushForm)),SurchargeForm=later(()=>import('./RushView').then(m=>m.SurchargeForm));
const TonguesForm=later(()=>import('./TongueView').then(m=>m.TonguesForm)),TongueSheet=later(()=>import('./TongueView').then(m=>m.TongueSheet));
const VisioSheet=later(()=>import('./VisioView').then(m=>m.VisioSheet));
const ArrivalSheet=later(()=>import('./ArrivalView').then(m=>m.ArrivalSheet)),LiveForm=later(()=>import('./ArrivalView').then(m=>m.LiveForm));
const JobThing=later(()=>import('./FollowedView').then(m=>m.JobThing)),ReadingsSheet=later(()=>import('./FollowedView').then(m=>m.ReadingsSheet)),IntakeForm=later(()=>import('./IntakeView').then(m=>m.IntakeForm)),JobIntake=later(()=>import('./IntakeView').then(m=>m.JobIntake));
const ChorusSheet=later(()=>import('./EstatesView').then(m=>m.ChorusSheet)),ClientEstates=later(()=>import('./EstatesView').then(m=>m.ClientEstates)),JobPlace=later(()=>import('./EstatesView').then(m=>m.JobPlace));
const MissionSheet=later(()=>import('./MissionView').then(m=>m.MissionSheet)),JobMissions=later(()=>import('./MissionView').then(m=>m.JobMissions));
const AddonSheet=later(()=>import('./AddonView').then(m=>m.AddonSheet)),JobExtras=later(()=>import('./AddonView').then(m=>m.JobExtras));
const RecordForm=later(()=>import('./Records').then(m=>m.RecordForm)),RecordCard=later(()=>import('./Records').then(m=>m.RecordCard));
const StagesSheet=later(()=>import('./DealsView').then(m=>m.StagesSheet)),DormantSheet=later(()=>import('./DealsView').then(m=>m.DormantSheet)),SilentSheet=later(()=>import('./DealsView').then(m=>m.SilentSheet)),TwinsSheet=later(()=>import('./DealsView').then(m=>m.TwinsSheet)),ClientFollow=later(()=>import('./DealsView').then(m=>m.ClientFollow));
const KindSheet=later(()=>import('./Records').then(m=>m.KindSheet)),OrdersSheet=later(()=>import('./StockView').then(m=>m.OrdersSheet)),CountSheet=later(()=>import('./StockView').then(m=>m.CountSheet)),LabelsSheet=later(()=>import('./StockView').then(m=>m.LabelsSheet)),StocklistSheet=later(()=>import('./StocklistView').then(m=>m.StocklistSheet));
const ReceiveSheet=later(()=>import('./StockView').then(m=>m.ReceiveSheet)),PlaceSheet=later(()=>import('./StockView').then(m=>m.PlaceSheet)),TransferSheet=later(()=>import('./StockView').then(m=>m.TransferSheet)),VisitKit=later(()=>import('./StockView').then(m=>m.VisitKit));
const PaySheet=later(()=>import('./ProfitView').then(m=>m.PaySheet)),JobTime=later(()=>import('./ProfitView').then(m=>m.JobTime));
const ForecastSheet=later(()=>import('./TreasuryView').then(m=>m.ForecastSheet)),BankSheet=later(()=>import('./TreasuryView').then(m=>m.BankSheet)),AccountsSheet=later(()=>import('./TreasuryView').then(m=>m.AccountsSheet));
const MissedSheet=later(()=>import('./MissedView').then(m=>m.MissedSheet));
const FixingsSheet=later(()=>import('./FixingsView').then(m=>m.FixingsSheet));
const ReadingSheet=later(()=>import('./ReadingView').then(m=>m.ReadingSheet));
const BellSheet=later(()=>import('./BellView').then(m=>m.BellSheet));
const SupportSheet=later(()=>import('./SupportView').then(m=>m.SupportSheet));
const DomainSheet=later(()=>import('./DomainView').then(m=>m.DomainSheet));
const KeysSheet=later(()=>import('./KeysView').then(m=>m.KeysSheet));
const CompareSheet=later(()=>import('./PricesView').then(m=>m.CompareSheet));
const TourSheet=later(()=>import('./TourView').then(m=>m.TourSheet));
const EinvoiceSheet=later(()=>import('./EinvoiceView').then(m=>m.EinvoiceSheet)),ReceivedSheet=later(()=>import('./EinvoiceView').then(m=>m.ReceivedSheet));
const ServicesSheet=later(()=>import('./OutsideView').then(m=>m.ServicesSheet));
const ClientPacts=later(()=>import('./ContractsView').then(m=>m.ClientPacts)),ClientTickets=later(()=>import('./TicketView').then(m=>m.ClientTickets)),JobTicket=later(()=>import('./TicketView').then(m=>m.JobTicket));
const PlanSheet=later(()=>import('./PlanView').then(m=>m.PlanSheet)),WidgetsSheet=later(()=>import('./WidgetsSheet').then(m=>m.WidgetsSheet));
const InviteSheet=later(()=>import('./TeamView').then(m=>m.InviteSheet)),MemberSheet=later(()=>import('./TeamView').then(m=>m.MemberSheet)),BranchesSheet=later(()=>import('./TeamView').then(m=>m.BranchesSheet)),HistorySheet=later(()=>import('./TeamView').then(m=>m.HistorySheet)),JobTalk=later(()=>import('./TeamView').then(m=>m.JobTalk));
const DoorSheet=later(()=>import('./PortalView').then(m=>m.DoorSheet)),PreviewSheet=later(()=>import('./PortalView').then(m=>m.PreviewSheet)),ThreadSheet=later(()=>import('./PortalView').then(m=>m.ThreadSheet)),LookSheet=later(()=>import('./PortalView').then(m=>m.LookSheet)),ClientAsks=later(()=>import('./PortalView').then(m=>m.ClientAsks)),FeedSheet=later(()=>import('./PortalView').then(m=>m.FeedSheet)),ClientDoor=later(()=>import('./PortalView').then(m=>m.ClientDoor)),JobFeed=later(()=>import('./PortalView').then(m=>m.JobFeed));
const SitePartSheet=later(()=>import('./SiteView').then(m=>m.SitePartSheet)),SitePreview=later(()=>import('./SiteView').then(m=>m.SitePreview)),AwaySheet=later(()=>import('./SiteView').then(m=>m.AwaySheet)),AskReviewSheet=later(()=>import('./SiteView').then(m=>m.AskReviewSheet));
const PaperSheet=later(()=>import('./PapersView').then(m=>m.PaperSheet)),DocsOf=later(()=>import('./PapersView').then(m=>m.DocsOf));
const ClientCovers=later(()=>import('./WarrantyView').then(m=>m.ClientCovers)),CoverNote=later(()=>import('./WarrantyView').then(m=>m.CoverNote)),CoverForm=later(()=>import('./WarrantyView').then(m=>m.CoverForm)),TagSheet=later(()=>import('./WarrantyView').then(m=>m.TagSheet));
const CardPreview=later(()=>import('./CardView').then(m=>m.CardPreview)),CardPrint=later(()=>import('./CardView').then(m=>m.CardPrint)),RelaySheet=later(()=>import('./NetworkView').then(m=>m.RelaySheet)),PromoSheet=later(()=>import('./PromoView').then(m=>m.PromoSheet));
export const Dialogs=({panel}:{panel:Panel})=><Unframed.Provider value><Chosen panel={panel}/></Unframed.Provider>;
function Chosen({panel}:{panel:Panel}){
 const {show,go,day,date,page,reload,company}=useWork(),has=useModules(),{can,me,plans}=useRole(),words=useWords(),job=useJob(),draft=useNewQuote(),rush=useRush(),{installed}=useInstall();
 const chosen=page==='calendar'?date:day;
 switch(panel.type){
  case 'diary':return <Diary id={panel.id}/>;
  case 'issuer':return <IssuerForm next={panel.next}/>;
  case 'quote':return <QuoteDetail id={panel.id}/>;
  case 'agreement':return <Agreement id={panel.id}/>;
  case 'addon':return <AddonSheet key={panel.id} id={panel.id}/>;
  case 'arrival':return <ArrivalSheet key={panel.id} id={panel.id}/>;
  case 'visio':return <VisioSheet key={panel.id} id={panel.id}/>;
  case 'chorus':return <ChorusSheet key={panel.id} id={panel.id}/>;
  case 'errand':return <MissionSheet key={panel.id} id={panel.id}/>;
  case 'notice':return <NoticeSheet id={panel.id}/>;
  case 'dossier':return <DossierSheet key={panel.id} id={panel.id}/>;
  case 'photo':return <PhotoSheet id={panel.id}/>;
  case 'deposit':return <DepositForm id={panel.id}/>;
  case 'estimate':return <QuoteForm key={panel.row.id} row={panel.row} copy={panel.copy}/>;
  case 'draft':return <DraftForm id={panel.id}/>;
  case 'issue':return <Issue id={panel.id}/>;
  case 'rebate':return <RebateForm key={panel.id} id={panel.id} amount={panel.amount}/>;
  case 'document':return <BillDocument key={panel.bill.id} bill={panel.bill} archive={panel.archive} logo={panel.logo}/>;
  case 'contact':return <Contact id={panel.id}/>;
  case 'detail':return <VisitDetail id={panel.id}/>;
  case 'person':return <PersonForm row={panel.row}/>;
  case 'import':return <ImportSheet/>;
  case 'visit':return <VisitForm row={panel.row} keepPrice={panel.keepPrice}/>;
  case 'device':return <DeviceEditor row={panel.row}/>;
  case 'readings':return <ReadingsSheet id={panel.id}/>;
  case 'intake':return <IntakeForm id={panel.id}/>;
  case 'task':return <TaskEditor row={panel.row}/>;
  case 'message':return <DraftMessage id={panel.id}/>;
  case 'year':return <YearReport year={panel.year}/>;
  case 'expense':return <ExpenseForm row={panel.row}/>;
  case 'payment':return <PaymentForm row={panel.row}/>;
  case 'entry':return <EntrySheet seq={panel.seq}/>;
  case 'correct':return <CorrectForm key={panel.seq} seq={panel.seq} refund={panel.refund}/>;
  case 'undo':return <UndoForm key={panel.seq} seq={panel.seq}/>;
  case 'journal':return <Journal/>;
  case 'report':return <Report row={panel.row}/>;
  case 'remove':return <Remove row={panel.row}/>;
  case 'print':return <Document row={panel.row}/>;
  case 'company':return <CompanyEditor/>;
  case 'modules':return <SetupEditor/>;
  case 'service':return <ServiceForm key={panel.row.id} row={panel.row}/>;
  case 'travel':return <TravelForm/>;
  case 'prices':return <PriceList/>;
  case 'backup':return <BackupExport/>;
  case 'restore':return <BackupRestore/>;
  case 'handover':return <HandoverSheet closing={panel.closing}/>;
  case 'closing':return <ClosingSheet/>;
  case 'security':return <SecuritySheet/>;
  case 'outbox':return <OutboxSheet/>;
  case 'plan':return <PlanSheet/>;
  case 'services':return <ServicesSheet/>;
  case 'einvoice':return <EinvoiceSheet/>;
  case 'compare':return <CompareSheet/>;
  case 'keys':return <KeysSheet/>;
  case 'domain':return <DomainSheet/>;
  case 'bells':return <BellSheet/>;
  case 'reach':return <SupportSheet about={panel.about}/>;
  case 'scan':return <ReadingSheet vehicleId={panel.vehicleId}/>;
  case 'missed':return <MissedSheet/>;
  case 'fixings':return <FixingsSheet/>;
  case 'tour':return <TourSheet key={panel.date+panel.who} date={panel.date} who={panel.who}/>;
  case 'received':return <ReceivedSheet/>;
  case 'take':return <PaySheet/>;
  case 'forecast':return <ForecastSheet/>;
  case 'bank':return <BankSheet/>;
  case 'accounts':return <AccountsSheet/>;
  case 'widgets':return <WidgetsSheet/>;
  case 'invite':return <InviteSheet/>;
  case 'member':return <MemberSheet key={panel.id} id={panel.id}/>;
  case 'branches':return <BranchesSheet/>;
  case 'history':return <HistorySheet key={panel.id} id={panel.id}/>;
  case 'door':return <DoorSheet key={panel.id+panel.quote} id={panel.id} quote={panel.quote}/>;
  case 'thread':return <ThreadSheet key={panel.id} id={panel.id}/>;
  case 'preview':return <PreviewSheet id={panel.id}/>;
  case 'feed':return <FeedSheet key={panel.id} id={panel.id}/>;
  case 'look':return <LookSheet/>;
  case 'sitepart':return <SitePartSheet key={panel.part} part={panel.part}/>;
  case 'sitepreview':return <SitePreview/>;
  case 'cardpreview':return <CardPreview/>;
  case 'cardprint':return <CardPrint/>;
  case 'away':return <AwaySheet/>;
  case 'cover':return <CoverForm/>;
  case 'spots':return <SpotForm/>;
  case 'live':return <LiveForm/>;
  case 'tongues':return <TonguesForm/>;
  case 'tongue':return <TongueSheet key={panel.id} id={panel.id}/>;
  case 'surcharge':return <SurchargeForm/>;
  case 'onlines':return <OnlinesSheet/>;
  case 'paylink':return <PayLinkSheet key={panel.id} id={panel.id}/>;
  case 'rush':return <RushForm client={panel.client} about={panel.about}/>;
  case 'tag':return <TagSheet key={panel.id} id={panel.id}/>;
  case 'askreview':return <AskReviewSheet key={panel.id} id={panel.id}/>;
  case 'relay':return <RelaySheet key={panel.id} id={panel.id} ask={panel.ask}/>;
  case 'promo':return <PromoSheet key={panel.id} id={panel.id}/>;
  case 'record':return panel.row.kind==='doc'?<PaperSheet key={panel.row.id} row={panel.row}/>:<RecordForm key={panel.row.id} row={panel.row}/>;
  case 'card':return <RecordCard key={panel.id} kind={panel.kind} id={panel.id}/>;
  case 'list':return <KindSheet kind={panel.kind}/>;
  case 'orders':return <OrdersSheet/>;
  case 'count':return <CountSheet/>;
  case 'labels':return <LabelsSheet/>;
  case 'stocklist':return <StocklistSheet/>;
  case 'receive':return <ReceiveSheet key={panel.id} id={panel.id}/>;
  case 'place':return <PlaceSheet key={panel.id} id={panel.id}/>;
  case 'transfer':return <TransferSheet key={panel.id} id={panel.id}/>;
  case 'stages':return <StagesSheet/>;
  case 'dormant':return <DormantSheet/>;
  case 'silent':return <SilentSheet/>;
  case 'twins':return <TwinsSheet/>;
  case 'search':return <SearchAll/>;
  case 'new':return <Sheet title="Ajouter"><div className="actionrows">
    {plans&&<button data-help="new.visit" onClick={()=>show({type:'visit',row:visitFor(company,chosen)})}><span className="tile"><CalendarPlus/></span>{cap(job.name)}</button>}
    {rush&&<button data-help="new.rush" onClick={()=>rush()}><span className="tile warm"><Siren/></span>Dépannage urgent</button>}
    {can('person')&&<button data-help="new.person" onClick={()=>show({type:'person',row:newPerson()})}><span className="tile"><UsersRound/></span>Client</button>}
    {has('estimates')&&can('quote')&&<button data-help="new.quote" onClick={()=>draft()}><span className="tile"><FileText/></span>Devis</button>}
    {has('tasks')&&can('task')&&<button data-help="new.task" onClick={()=>show({type:'task',row:newTask(chosen)})}><span className="tile"><AlarmClock/></span>Rappel</button>}
    {has('devices')&&can('device')&&<button data-help="new.device" onClick={()=>show({type:'device',row:deviceFor(company)})}><span className="tile"><FollowIcon/></span>{words.name}</button>}
    {has('finance')&&can('expense')&&<button data-help="new.expense" onClick={()=>show({type:'expense',row:newExpense(day)})}><span className="tile warm"><Receipt/></span>Dépense</button>}
    {can('person')&&<button data-help="new.missed" onClick={()=>show({type:'missed'})}><span className="tile warm"><PhoneMissed/></span>Appel raté</button>}
  </div></Sheet>;
  case 'more':return <Sheet title="Menu"><div className="actionrows">
   {menuFor(company,me.role).slice(4).map(({icon:Icon,name,id})=><button key={id} data-help={'page.'+id} onClick={()=>go(id)}><Icon/>{name}</button>)}
   {!installed&&<button data-help="install.open" onClick={()=>show({type:'install'})}><Download/>Installer Arwetowa</button>}
   <button data-help="nav.sync" onClick={()=>{show(null);reload()}}><RefreshCw/>Actualiser</button>
  </div></Sheet>;
  case 'install':return <Sheet title="Installer Arwetowa"><InstallGuide/></Sheet>
 }
}
function CompanyEditor(){
 const {company,saveCompany,keepLogo,show}=useWork(),known=useLogo(company.logo);
 // « null » : le logo n'a pas été touché. Un texte vide : il est enlevé.
 const [image,choose]=useState<string|null>(null);
 return <Sheet title="Mon entreprise"><CompanyForm company={company} label="Enregistrer" submit={async next=>{
  const logo=image?await keepLogo(image):image??company.logo;
  if(logo===null)return 'Rien n’est enregistré pour l’instant. Réessaie, ou enlève le logo.';
  const problem=await saveCompany({...next,logo});if(!problem)show(null);return problem
 }}><LogoField image={image??known} choose={choose}/></CompanyForm></Sheet>
}
function SearchAll(){
 const {rows,book,getPerson}=useWork(),has=useModules(),words=useWords(),job=useJob();const [q,setQ]=useState('');
 const devices=rows.devices.filter(d=>matchesDevice(d,getPerson(d.clientId),q)).slice(0,8);
 const tasks=rows.tasks.filter(t=>normalized([t.label,t.notes,getPerson(t.clientId)?.name].join(' ')).includes(normalized(q))).slice(0,8);
 const quotes=has('estimates')?filterQuotes(rows,q).slice(0,8):[],bills=has('billing')&&book?filterBills(book.docs,q).slice(0,8):[];
 const people=filterPeople(rows,q).slice(0,8),visits=filterVisits(rows,q).reverse().slice(0,10),costs=rows.expenses.filter(e=>normalized(e.label).includes(normalized(q))).slice(0,5);
 return <Sheet title="Rechercher"><SearchBox placeholder={'Nom, ville, '+job.name+(has('estimates')?', devis…':'…')} value={q} set={setQ}/>
 {people.length>0&&<h3>Clients</h3>}{people.map(p=><ClientLine key={p.id} p={p}/>)}
 {quotes.length>0&&<h3>Devis</h3>}{quotes.map(x=><QuoteLine key={x.id} q={x}/>)}
 {visits.length>0&&<h3>{cap(job.many)}</h3>}{visits.map(v=><VisitLine key={v.id} v={v} withDate/>)}
 {bills.length>0&&<h3>Factures</h3>}{bills.map(b=><BillLine key={b.id} b={b}/>)}
 {costs.length>0&&<h3>Dépenses</h3>}{costs.map(e=><ExpenseLine key={e.id} e={e}/>)}
 {devices.length>0&&<h3>{words.module}</h3>}{devices.map(d=><DeviceLine key={d.id} device={d}/>)}
 {tasks.length>0&&<h3>Rappels</h3>}{tasks.map(t=><TaskLine key={t.id} item={t}/>)}
 {!people.length&&!quotes.length&&!visits.length&&!bills.length&&!costs.length&&!devices.length&&!tasks.length&&<Empty title="Aucun résultat" icon={SearchX}>Essaie un nom, une ville, un numéro de téléphone ou un seul mot.</Empty>}</Sheet>
}
function Contact({id}:{id:string}){
 const {getPerson,rows,day,show,company}=useWork(),has=useModules(),{may,can,crew,on,reads}=useRole(),words=useWords(),job=useJob(),draft=useNewQuote(),money=useMoney(),films=useService('visio');const p=getPerson(id);
 if(!p)return <Sheet title="Fiche indisponible">Client introuvable.</Sheet>
 const home=[p.street,p.city].filter(Boolean).join(', '),visits=rows.visits.filter(v=>v.clientId===p.id).reverse();
 const quotes=has('estimates')?rows.quotes.filter(q=>q.clientId===id):[];
 const devices=rows.devices.filter(d=>d.clientId===id),tasks=rows.tasks.filter(t=>t.clientId===id&&!t.completed);
 // Un acompte compte dès qu'il est reçu, même sans travail planifié.
 const paid=[...visits,...rows.quotes.filter(q=>q.clientId===id)].reduce((s,r)=>s+kept(rows,r.id),0),waiting=visits.reduce((s,v)=>s+money(v).owed,0);
 return <Sheet title="Fiche client">
 <div className="customer"><Avatar name={p.name}/><div className="grow"><h2>{p.name}</h2><small>{p.plan}</small></div>{can('person')&&<button className="iconbtn outline" data-help="contact.edit" aria-label="Modifier le client" onClick={()=>show({type:'person',row:p})}><SquarePen/></button>}</div>
 <div className="address">{home}{p.phone&&<div>{p.phone}</div>}{p.email&&<div>{p.email}</div>}</div><Contacts p={p} to={home}/>
 {p.notes&&<p className="notes" data-help="client.notes">{p.notes}</p>}
 {may('books')&&<div className="totals" data-help="contact.money"><div><small>Encaissé</small><b>{euros(paid)}</b></div><div><small>À encaisser</small><b>{euros(waiting)}</b></div></div>}
 <div className="tools split">{can('visit')&&<button className="btn primary" data-help="new.visit" onClick={()=>show({type:'visit',row:visitFor(company,day,id)})}><Plus/>{cap(job.name)}</button>}{has('estimates')&&can('quote')&&<button className="btn outline" data-help="new.quote" onClick={()=>draft(id)}><Plus/>Devis</button>}</div>
 {films&&can('visit')&&<button className="btn outline full" data-help="visio.open" onClick={()=>show({type:'visio',id})}><Video/>Voir en vidéo</button>}
 {reads('device')&&<ClientCovers p={p}/>}
 {has('estates')&&reads('estate')&&<ClientEstates p={p}/>}
 {quotes.length>0&&<h3>{'Devis · '+quotes.length}</h3>}{quotes.map(q=><QuoteLine key={q.id} q={q}/>)}
 {has('devices')&&<div className="section-title subsection"><h3>{words.module} · {devices.length}</h3>{can('device')&&<button className="link" data-help="new.device" onClick={()=>show({type:'device',row:deviceFor(company,id)})}><Plus size={16}/>{words.name}</button>}</div>}
 {devices.map(d=><DeviceLine device={d} key={d.id}/>)}
 {has('tasks')&&<div className="section-title subsection"><h3>Rappels · {tasks.length}</h3>{can('task')&&<button className="link" data-help="new.task" onClick={()=>show({type:'task',row:newTask(day,id)})}><Plus size={16}/>Rappel</button>}</div>}
 {tasks.map(t=><TaskLine item={t} key={t.id}/>)}
 {has('portal')?can('person')&&<ClientDoor p={p}/>:reads('ask')&&<ClientAsks p={p}/>}
 {has('network')&&can('relay')&&<button className="link full" data-help="relay.open" onClick={()=>show({type:'relay',id})}><Handshake size={16}/>Passer un chantier à un confrère</button>}
 {on('pipeline')&&reads('exchange')&&<ClientFollow p={p}/>}
 {has('support')&&<ClientTickets p={p}/>}
 {has('contracts')&&<ClientPacts p={p}/>}
 {has('papers')&&reads('doc')&&<DocsOf person={id}/>}
 <h3>Historique</h3><Long items={visits}>{v=><VisitLine key={v.id} v={v} withDate/>}</Long>{!visits.length&&<p className="muted">{job.none} enregistré{job.e}.</p>}
 {crew&&may('everything')&&<button className="link full" data-help="history.open" onClick={()=>show({type:'history',id})}><History size={16}/>Historique des modifications</button>}
 </Sheet>
}
function Bill({v}:{v:Visit}){
 const job=useJob();
 return <div className="bill"><div><span>Prestation</span><b>{euros(v.price)}</b></div>{v.place==='onsite'&&<div><span>Déplacement</span><b>{euros(v.travel)}</b></div>}{v.parts>0&&<div><span>{job.supplies}</span><b>{euros(v.parts)}</b></div>}<div className="billtotal"><span>Total</span><b>{euros(total(v))}</b></div></div>
}
function Signature({v}:{v:Pick<Visit,'signature'|'signer'>}){
 if(!v.signature)return null;
 return <div className="signed"><small>Signature · {v.signer}</small><svg className="paper" viewBox="0 0 500 170"><path d={v.signature} stroke="#132551" strokeWidth="2.8" fill="none" strokeLinecap="round"/></svg></div>
}
// Un compte rendu que le serveur n'a pas encore : ce qu'il dit, ce qui le retient, et de quoi l'envoyer, le reprendre ou l'effacer.
function KeptReport({r,resume}:{r:Kept;resume?:()=>void}){
 const {busy,pocket}=useWork(),[sure,ask]=useState(false);
 return <section className="subsection kept-report" data-help="pocket.kept">
  <h3>{r.ready?'Compte rendu gardé sur cet appareil':'Compte rendu commencé sur cet appareil'}</h3>
  {r.problem?<p className="warning" role="status">{r.problem}</p>:r.ready&&<p className="info" role="status">Il partira au retour du réseau.</p>}
  {r.work&&<p className="notes">{r.work}</p>}<Signature v={r}/>
  {resume&&<button className="btn primary full" data-help={r.ready?'pocket.send':'pocket.resume'} disabled={busy} onClick={resume}>{r.ready?<><Send/>Envoyer maintenant</>:<><PenLine/>Reprendre</>}</button>}
  {sure?<div className="unsaved" role="alert" data-help="pocket.drop"><strong>Effacer le texte et la signature&nbsp;?</strong>
   <div className="tools split"><button className="btn outline" onClick={()=>ask(false)}>Garder</button><button className="btn delete" onClick={()=>pocket?.drop(r.id)}>Effacer</button></div></div>
   :<button className="link full" data-help="pocket.drop" disabled={busy} onClick={()=>ask(true)}><Trash2 size={16}/>Effacer ce compte rendu</button>}
 </section>
}
const copy=' Recopie ton texte si tu en as besoin, puis efface-le.',vanished='Cette fiche n’existe plus.'+copy,locked='Cette fiche ne change plus\u00a0: elle a déjà une signature, une facture ou un règlement.'+copy;
function VisitDetail({id}:{id:string}){
 const {getPerson,rows,show,busy,company,pocket,book=emptyBook(),team=[],former=[]}=useWork(),has=useModules(),{may,can,crew,on,reads}=useRole(),job=useJob(),money=useMoney(),begun=useKept()(id);const v=rows.visits.find(r=>r.id===id),clock=useClock(v);
 const p=getPerson(v?.clientId||'');
 if(!v||!p)return <Sheet title="Dossier indisponible">{begun?<><h2>{begun.label}</h2><p>{begun.name}</p><KeptReport r={{...begun,problem:vanished}}/></>:'Actualise les données.'}</Sheet>
 const finished=v.state==='fini',approved=!!v.signature,site=siteOf(v,rows.quotes,p).join(', ');
 const invoiced=currentBills(book).has(v.id),quote=rows.quotes.find(q=>q.id===v.quote);
 const entries=paymentsOf(rows,v.id),{owed:left,payable}=money(v);
 const editable=!approved&&!kept(rows,v.id)&&!invoiced&&can('visit');
 // Pendant un enregistrement, la fiche a encore son ancienne révision : ouverte trop tôt, la suite serait refusée, avec la signature du client.
 return <Sheet title={v.state==='devis'?'Devis':cap(job.name)}>
 <div className="section-title"><h2>{v.label}</h2><Badge v={v}/></div>
 <p className="metainfo"><CalendarDays/>{pretty(v.date)} à {v.time}<em>·</em>{readable(v.minutes)}</p>
 <button className="customer clickable" data-help="client.line" onClick={()=>show({type:'contact',id:p.id})}><Avatar name={p.name}/><div className="grow"><b>{p.name}</b><small>{site||placeName(v.place,company.trade)}</small></div><ChevronRight size={17}/></button>
 <Contacts p={p} to={site}/>
 <Prechecks v={v}/>
 {(v.estate||v.po||p.ordered)&&<JobPlace v={v} p={p}/>}
 {has('devices')&&v.device&&rows.devices.some(d=>d.id===v.device&&d.clientId===p.id)&&<><JobThing v={v} editable={editable}/><JobIntake v={v}/></>}
 {has('support')&&<JobTicket v={v}/>}
 {crew&&!!v.who?.length&&<p className="metainfo"><UsersRound/>{'Confié à '+v.who.map(id=>mateName(id,team,former)).join(', ')}{v.branch&&<><em>·</em>{v.branch}</>}</p>}
 {finished&&<CoverNote until={coverUntil(v,company.cover)} label={v.label} client={p.id}/>}
 {may('books')&&<Bill v={v}/>}
 {v.work&&<p className="notes">{v.work}</p>}<Signature v={v}/>
 {begun&&(editable?<KeptReport r={{...begun,problem:snag(begun,v)}} resume={()=>begun.ready?pocket?.send(begun):show({type:'report',row:v})}/>:<KeptReport r={{...begun,problem:locked}}/>)}
 {may('books')&&<MoneyState v={v} e={job.e}/>}
 {[...depositsOf(rows,v),...entries].map(p=><EntryLine key={p.seq} p={p}/>)}
 {may('books')&&<OnlineBox targets={jobTargets(rows.quotes,v)}/>}
 <JobExtras v={v}/>
 <div className="stack">
 {v.state==='devis'&&can('visit')&&<button className="btn primary" data-help="job.plan" onClick={()=>show({type:'visit',row:{...v,state:'plan'}})}><CalendarPlus/>Planifier {job.the}</button>}
 {v.state==='plan'&&!begun&&can('visit')&&<button className="btn primary" data-help="job.start" disabled={busy} onClick={()=>clock.start()}><Play/>Démarrer</button>}
 {!begun&&<LeaveButton v={v}/>}
 {!begun&&can('visit')&&(v.state==='actif'||v.state==='plan'||finished&&editable)&&<button className={'btn '+(v.state==='actif'?'primary':'outline')} data-help="job.finish" disabled={busy} onClick={async()=>{if(clock.running)await clock.stop();show({type:'report',row:v})}}><PenLine/>{finished?'Compléter et faire signer':'Terminer et faire signer'}</button>}
 {left>0&&may('money')&&<button className="btn primary" data-help="pay.new" onClick={()=>show({type:'payment',row:v})}><CreditCard/>Enregistrer le règlement</button>}
 {v.state!=='devis'&&(has('loading')||has('stock')&&can('move'))&&<VisitKit v={v}/>}
 {on('profit')&&v.state!=='devis'&&<JobTime v={v}/>}
 {has('network')&&reads('errand')&&v.state!=='devis'&&<JobMissions v={v}/>}
 {crew&&has('team')&&v.state!=='devis'&&<JobTalk v={v}/>}
 {on('portal')&&(can('feed')||reads('feed'))&&v.state!=='devis'&&v.state!=='annule'&&<JobFeed v={v}/>}
 {v.state!=='devis'&&<JobPhotos visit={v.id}/>}
 {has('papers')&&reads('doc')&&<DocsOf person={p.id} visit={v.id}/>}
 {finished&&has('site')&&can('person')&&<div className="tools split">{!rows.more.review.some(r=>r.visitId===id)&&<button className="btn outline" data-help="review.open" onClick={()=>show({type:'askreview',id})}><MessageSquareQuote/>Demander un avis</button>}<button className="btn outline" data-help="promo.open" onClick={()=>show({type:'promo',id})}><Images/>Montage avant et après</button></div>}
 <div className="tools split">
 {editable&&<button className="btn outline" data-help="job.edit" disabled={busy} onClick={()=>show({type:'visit',row:v})}><SquarePen/>Modifier</button>}
 {(finished||v.state==='devis')&&<button className="btn outline" data-help="job.print" onClick={()=>show({type:'print',row:v})}><Printer/>{finished?'Rapport':'Estimation'}</button>}</div>
 {quote&&<button className="btn outline" data-help="job.quote" onClick={()=>show({type:'quote',id:quote.id})}><FileText/>{'Devis '+quoteNumber(quote)}</button>}
 <BillLink v={v}/>
 <VisitTools v={v}/>
 {finished&&has('disputes')&&reads('dispute')&&<JobDispute v={v}/>}
 {!left&&payable>0&&may('money')&&<button className="link minor" data-help="pay.new" onClick={()=>show({type:'payment',row:v})}>Noter un nouveau règlement</button>}
 {crew&&may('everything')&&<button className="link minor" data-help="history.open" onClick={()=>show({type:'history',id})}>Historique des modifications</button>}
 {editable&&!entries.length&&can('visit',true)&&<button className="link minor" data-help="entry.remove" disabled={busy} onClick={()=>show({type:'remove',row:v})}>Supprimer la fiche</button>}
 </div>
 </Sheet>
}
function Document({row:v}:{row:Visit}){
 const {getPerson,show,company,photos,rows}=useWork(),{may}=useRole(),job=useJob(),logo=useLogo(company.logo);const p=getPerson(v.clientId);
 const finished=v.state==='fini',album=finished?albumOf(photos?.list??[],v.id):[],total=album.reduce((n,{list})=>n+list.length,0);
 const [pictures,join]=useState(false),[drawn,count]=useState(0),loading=pictures&&drawn<total;
 return <Sheet title="Aperçu du document" back={()=>show({type:'detail',id:v.id})} wide>
 <div className="document paper">
 {logo&&<LogoImage image={logo}/>}<h2>{company.name}</h2><p>{[company.contact,company.address,company.phone,company.email].filter(Boolean).map(line=><span key={line}>{line}<br/></span>)}</p>
 <h2>{finished?job.report:'Estimation de prestation'}</h2>
 <p>{finished?cap(job.name)+' du':'Date envisagée'} {pretty(v.date)} à {v.time} · {readable(v.minutes)}</p>
 <h3>{p?.plan==='Professionnel'?p.name:v.signer||p?.name}</h3>
 {v.place!=='remote'&&<p>{(v.place==='onsite'?siteOf(v,rows.quotes,p):[p?.street,p?.city]).filter(Boolean).map((line,i)=><span key={i}>{line}<br/></span>)}</p>}
 {v.po&&<p>{'Bon de commande\u00a0: '+v.po}</p>}
 <h3>{v.label}</h3>
 <p>{v.place==='workshop'?job.onPaper:placeName(v.place,company.trade)}</p>
 {v.work&&<p className="notes">{v.work}</p>}
 {may('books')&&<Bill v={v}/>}<Signature v={v}/>
 {pictures&&<PhotoPages album={album} ready={()=>count(n=>n+1)}/>}
 {may('books')&&<p className="muted">Document de suivi sans valeur de facture.</p>}
 </div>
 {total>0&&<div className="form not-paper"><label className="check" data-help="photo.join"><input type="checkbox" checked={pictures} onChange={e=>{count(0);join(e.target.checked)}}/>Ajouter les photos au rapport</label></div>}
 <button className="btn primary full" data-help="pdf.print" disabled={loading} onClick={()=>window.print()}><Printer/>{loading?'Arrivée des photos…':'Imprimer'}</button>
 {finished&&p&&<ReportFile key={v.id+v.rev} v={v} p={p} pictures={pictures}/>}
 </Sheet>
}
function Remove({row}:{row:Entry}){
 const {save,show,busy}=useWork(),shots=useShown().filter(p=>p.visit===row.id).length;
 return <Sheet title="Confirmer la suppression"><p>Supprimer définitivement «&nbsp;{nameOf(row)}&nbsp;» de {row.kind==='expense'?'tes dépenses':'ton espace'}&nbsp;?</p>
 {row.kind==='person'&&<p className="hint">Une ancienne sauvegarde ne pourra pas recréer cette fiche. Fais ensuite une nouvelle sauvegarde et détruis les fichiers précédents&nbsp;: ils contiennent encore ses données.</p>}
 {shots>0&&<p className="hint">{shots>1?'Ses '+shots+' photos s’effacent avec elle.':'Sa photo s’efface avec elle.'}</p>}
 <div className="tools split"><button className="btn outline" data-help="remove.cancel" onClick={()=>show(null)}>Annuler</button><button disabled={busy} className="btn delete" data-help="remove.confirm" onClick={async()=>{if(await save(row,true))show(null)}}><Trash2/>Supprimer</button></div></Sheet>
}
