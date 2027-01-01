// La plateforme agréée, par l'interface commune à toutes : la norme AFNOR XP Z12-013 (version 1.4.0), service des flux. Aucune n'est branchée aujourd'hui.
// Une plateforme se choisit sur la liste de l'administration. Son adresse, son service de connexion, un identifiant et un secret suffisent ensuite.
// « account » : l'entreprise visée chez elle. « ref » : notre référence, qui retrouve un envoi dont la réponse s'est perdue.
export type Rule='B2B'|'B2G'|'B2BInt'|'B2C';
export type FlowState={state:'attente'|'ok'|'erreur';note:string};
export type Arrived={id:string;name:string;at:string};
export type Platform={by:string;
 send:(deposit:{account:string;name:string;xml:string;rule:Rule;ref:string})=>Promise<string>;
 state:(account:string,flow:string)=>Promise<FlowState>;find:(account:string,ref:string)=>Promise<string>;
 inbox:(account:string,after:string)=>Promise<Arrived[]>;read:(account:string,flow:string)=>Promise<Uint8Array>};
export type PlatformEnv={PLATEFORME_URL?:string;PLATEFORME_CONNEXION?:string;PLATEFORME_CLIENT?:string;PLATEFORME_SECRET?:string};
type Call=typeof fetch;
export const flowId=/^[\w.:-]{1,64}$/,biggestFlow=5_000_000;
const safe=(url:string)=>{try{return new URL(url).protocol==='https:'}catch{return false}},patience=()=>AbortSignal.timeout(20_000);
// Les motifs de refus de la norme, en mots simples. Le texte libre de la plateforme peut nommer un client : il n'est ni gardé, ni montré.
const reasons:Record<string,string>={InvalidSchema:'Le format du fichier est refusé.',ChecksumMismatch:'Le fichier est arrivé abîmé.',AlreadyExistingFlow:'Cette facture est déjà chez elle.',FileSizeExceeded:'Le fichier est trop gros.',EmptyFlow:'Le fichier est arrivé vide.',VirusFound:'Le fichier est refusé par son antivirus.'};

export function platformOf({PLATEFORME_URL:base='',PLATEFORME_CONNEXION:door='',PLATEFORME_CLIENT:id,PLATEFORME_SECRET:secret}:PlatformEnv,call:Call=fetch):Platform|null{
 if(!id||!secret||!safe(base)||!safe(door))return null;
 async function ask(account:string,path:string,init:RequestInit&{headers?:Record<string,string>}={}){
  const login=await call(door,{method:'POST',body:new URLSearchParams({grant_type:'client_credentials',client_id:id!,client_secret:secret!}),signal:patience()});
  if(!login.ok)throw Error('plateforme_connexion_'+login.status);
  const {access_token:token}=await login.json() as {access_token?:string};
  if(!token)throw Error('plateforme_connexion_vide');
  const response=await call(base.replace(/\/+$/,'')+'/v1/flows'+path,{...init,headers:{...init.headers,Authorization:'Bearer '+token,'Organization-Id':account,'Request-Id':crypto.randomUUID()},signal:patience()});
  if(!response.ok)throw Error('plateforme_'+response.status);
  return response;
 }
 const known=(flow:string)=>{if(!flowId.test(flow))throw Error('plateforme_flux');return '/'+flow};
 const search=async(account:string,limit:number,where:object)=>((await (await ask(account,'/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({limit,where})})).json()) as {results?:{flowId?:string;name?:string;submittedAt?:string}[]}).results??[];
 return {by:'plateforme',
  async send({account,name,xml,rule,ref}){
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(xml))),n=>n.toString(16).padStart(2,'0')).join(''),form=new FormData();
   form.set('flowInfo',new Blob([JSON.stringify({trackingId:ref,name,processingRule:rule,flowSyntax:'CII',flowProfile:'CIUS',sha256:hash})],{type:'application/json'}));form.set('file',new Blob([xml],{type:'application/xml'}),name);
   const {flowId:made}=await (await ask(account,'',{method:'POST',body:form})).json() as {flowId?:string};
   if(!made)throw Error('plateforme_sans_numero');
   return String(made);
  },
  async state(account,flow){
   const {acknowledgement:seen}=await (await ask(account,known(flow)+'?docType=Metadata')).json() as {acknowledgement?:{status?:string;details?:{level?:string;reasonCode?:string}[]}};
   if(seen?.status!=='Error')return {state:seen?.status==='Ok'?'ok':'attente',note:''};
   return {state:'erreur',note:reasons[seen.details?.find(d=>d.level==='Error')?.reasonCode??'']??'Regarde le motif sur le site de ta plateforme.'};
  },
  find:async(account,ref)=>String((await search(account,1,{trackingId:ref,flowDirection:['Out']}))[0]?.flowId??''),
  inbox:async(account,after)=>(await search(account,50,{flowType:['SupplierInvoice'],flowDirection:['In'],updatedAfter:after})).flatMap(({flowId:id,name='',submittedAt=''})=>id&&flowId.test(id)?[{id,name:name.slice(0,120),at:submittedAt}]:[]),
  async read(account,flow){
   const bytes=new Uint8Array(await (await ask(account,known(flow)+'?docType=Original')).arrayBuffer());
   if(bytes.length>biggestFlow)throw Error('plateforme_taille');
   return bytes;
  }};
}
// Une plateforme de papier, pour les essais sur un ordinateur : elle accepte tout, sauf un client dont le nom contient « refus ».
const sample='<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"><ID>ESSAI-77</ID><IssueDate>2027-01-04</IssueDate><DocumentCurrencyCode>EUR</DocumentCurrencyCode><AccountingSupplierParty><Party><PartyLegalEntity><RegistrationName>Fournisseur d’essai</RegistrationName><CompanyID>552081317</CompanyID></PartyLegalEntity></Party></AccountingSupplierParty><AccountingCustomerParty><Party/></AccountingCustomerParty><TaxTotal><TaxAmount>20.00</TaxAmount></TaxTotal><LegalMonetaryTotal><TaxExclusiveAmount>100.00</TaxExclusiveAmount><TaxInclusiveAmount>120.00</TaxInclusiveAmount></LegalMonetaryTotal><InvoiceLine><InvoicedQuantity unitCode="C62">2</InvoicedQuantity><Item><Name>Robinet d’essai</Name><SellersItemIdentification><ID>ROB-12</ID></SellersItemIdentification></Item><Price><PriceAmount>50.00</PriceAmount></Price></InvoiceLine></Invoice>';
export const paperPlatform:Platform={by:'simulation',send:async({xml,ref})=>'essai-'+(/refus/i.test(xml)?'erreur-':'ok-')+ref.slice(-20),state:async(_,flow)=>flow.startsWith('essai-erreur')?{state:'erreur',note:reasons.InvalidSchema}:{state:'ok',note:''},find:async()=>'',
 inbox:async()=>[{id:'essai-recue',name:'facture-essai.xml',at:'2027-01-04T09:00:00Z'}],read:async()=>new TextEncoder().encode(sample)};
