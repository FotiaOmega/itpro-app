import {AFRelationship,PDFDocument,PDFHexString,PDFName,PDFString} from 'pdf-lib';
import {drawBill} from './billPdf';
import {facturxLevel,facturxName,facturxXml} from './facturx';
import {billName,legalName,type Bill} from './invoicing';

// La facture en PDF, avec son double lisible par une machine dedans : le format Factur-X. Un PDF de ce genre (PDF/A-3) garde tout en lui :
// ses polices, la description de ses couleurs et sa fiche d'identité. Rien ne dépend de l'appareil qui l'ouvre.
const safe=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
// La description des couleurs d'un écran ordinaire (sRGB), construite d'après ses valeurs publiées : 450 octets, sans fichier à charger.
export function screenColors():Uint8Array{
 const bytes:number[]=[],u32=(n:number)=>bytes.push(n>>>24&255,n>>>16&255,n>>>8&255,n&255),u16=(n:number)=>bytes.push(n>>8&255,n&255),ascii=(s:string)=>{for(const c of s)bytes.push(c.charCodeAt(0))},fixed=(x:number)=>u32(Math.round(x*65536));
 const xyz=(...v:number[])=>{const at=bytes.length;ascii('XYZ ');u32(0);v.forEach(fixed);return [at,20]},name='sRGB',right='CC0';
 const tags:[string,()=>number[]][]=[
  ['desc',()=>{const at=bytes.length;ascii('desc');u32(0);u32(name.length+1);ascii(name);bytes.push(0);u32(0);u32(0);u16(0);bytes.push(0);for(let i=0;i<67;i++)bytes.push(0);return [at,bytes.length-at]}],
  ['cprt',()=>{const at=bytes.length;ascii('text');u32(0);ascii(right);bytes.push(0);return [at,bytes.length-at]}],
  ['wtpt',()=>xyz(.9642,1,.8249)],['rXYZ',()=>xyz(.43607,.22249,.01392)],['gXYZ',()=>xyz(.38515,.71687,.09708)],['bXYZ',()=>xyz(.14307,.06061,.71410)],
  // Une courbe de 26 points suffit à la forme de sRGB : une droite près du noir, puis une puissance.
  ['rTRC',()=>{const at=bytes.length,n=26;ascii('curv');u32(0);u32(n);for(let i=0;i<n;i++){const x=i/(n-1);u16(Math.round((x<=.04045?x/12.92:((x+.055)/1.055)**2.4)*65535))}return [at,bytes.length-at]}]];
 // L'en-tête et la table des matières s'écrivent une fois les tailles connues.
 for(let i=0;i<128+4+9*12;i++)bytes.push(0);
 const places=new Map<string,number[]>();for(const [id,write] of tags){while(bytes.length%4)bytes.push(0);places.set(id,write())}
 while(bytes.length%4)bytes.push(0);
 const curve=places.get('rTRC')!;places.set('gTRC',curve);places.set('bTRC',curve);
 const out=new Uint8Array(bytes),view=new DataView(out.buffer),put=(at:number,s:string)=>{for(let i=0;i<s.length;i++)out[at+i]=s.charCodeAt(i)};
 view.setUint32(0,out.length);view.setUint32(8,0x02100000);put(12,'mntrRGB XYZ ');view.setUint16(24,2026);view.setUint16(26,1);view.setUint16(28,1);put(36,'acsp');
 [.9642,1,.8249].forEach((x,i)=>view.setInt32(68+i*4,Math.round(x*65536)));
 view.setUint32(128,places.size);[...places].forEach(([id,[at,size]],i)=>{put(132+i*12,id);view.setUint32(136+i*12,at);view.setUint32(140+i*12,size)});
 return out;
}
// La fiche d'identité du fichier. Ses mots doivent être ceux de l'ancienne fiche que les vieux lecteurs regardent encore.
const fields=[['DocumentFileName','Text','Nom du fichier joint'],['DocumentType','Text','INVOICE'],['Version','Text','Version du format'],['ConformanceLevel','Text','Profil du fichier joint']] as const;
export function identity({title,author,at}:{title:string;author:string;at:string}){
 const fx='urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#',block=(more:string,inner:string)=>'<rdf:Description rdf:about=""'+more+'>'+inner+'</rdf:Description>';
 return '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>\n<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">'+
  block(' xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"','<pdfaid:part>3</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance>')+
  block(' xmlns:dc="http://purl.org/dc/elements/1.1/"','<dc:title><rdf:Alt><rdf:li xml:lang="x-default">'+safe(title)+'</rdf:li></rdf:Alt></dc:title><dc:creator><rdf:Seq><rdf:li>'+safe(author)+'</rdf:li></rdf:Seq></dc:creator>')+
  block(' xmlns:pdf="http://ns.adobe.com/pdf/1.3/"','<pdf:Producer>Arwetowa</pdf:Producer>')+
  block(' xmlns:xmp="http://ns.adobe.com/xap/1.0/"','<xmp:CreatorTool>Arwetowa</xmp:CreatorTool><xmp:CreateDate>'+at+'</xmp:CreateDate><xmp:ModifyDate>'+at+'</xmp:ModifyDate>')+
  block(' xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#"','<pdfaExtension:schemas><rdf:Bag><rdf:li rdf:parseType="Resource"><pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema><pdfaSchema:namespaceURI>'+fx+'</pdfaSchema:namespaceURI><pdfaSchema:prefix>fx</pdfaSchema:prefix><pdfaSchema:property><rdf:Seq>'+
   fields.map(([name,type,about])=>'<rdf:li rdf:parseType="Resource"><pdfaProperty:name>'+name+'</pdfaProperty:name><pdfaProperty:valueType>'+type+'</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>'+about+'</pdfaProperty:description></rdf:li>').join('')+'</rdf:Seq></pdfaSchema:property></rdf:li></rdf:Bag></pdfaExtension:schemas>')+
  block(' xmlns:fx="'+fx+'"','<fx:DocumentType>INVOICE</fx:DocumentType><fx:DocumentFileName>'+facturxName+'</fx:DocumentFileName><fx:Version>1.0</fx:Version><fx:ConformanceLevel>'+facturxLevel+'</fx:ConformanceLevel>')+
  '</rdf:RDF></x:xmpmeta>\n<?xpacket end="w"?>';
}
export async function makeFacturx(b:Bill,logo?:string,now=new Date()):Promise<Uint8Array>{
 // La police complète entre dans le fichier : celle d'un PDF ordinaire resterait chez le lecteur.
 const pdf=await PDFDocument.load(await drawBill(b,'complete',logo),{updateMetadata:false}),{context,catalog}=pdf,at=new Date(Math.floor(now.getTime()/1000)*1000),stamp=at.toISOString().replace('.000Z','+00:00'),title=billName(b)+' '+b.number,author=legalName(b.issuer);
 await pdf.attach(new TextEncoder().encode(facturxXml(b)),facturxName,{mimeType:'text/xml',description:'Factur-X',creationDate:at,modificationDate:at,afRelationship:AFRelationship.Alternative});
 pdf.setTitle(title);pdf.setAuthor(author);pdf.setCreator('Arwetowa');pdf.setProducer('Arwetowa');pdf.setCreationDate(at);pdf.setModificationDate(at);
 const colors=context.register(context.stream(screenColors(),{N:3}));
 catalog.set(PDFName.of('OutputIntents'),context.obj([context.obj({Type:'OutputIntent',S:'GTS_PDFA1',OutputConditionIdentifier:PDFString.of('sRGB'),Info:PDFString.of('sRGB'),DestOutputProfile:colors})]));
 catalog.set(PDFName.of('Metadata'),context.register(context.stream(new TextEncoder().encode(identity({title,author,at:stamp})),{Type:'Metadata',Subtype:'XML'})));
 catalog.set(PDFName.of('Lang'),PDFString.of('fr-FR'));
 const mark=PDFHexString.of([...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(b.id+stamp)))].slice(0,16).map(n=>n.toString(16).padStart(2,'0')).join(''));
 context.trailerInfo.ID=context.obj([mark,mark]);
 return pdf.save();
}
