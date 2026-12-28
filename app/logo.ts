import {z} from './validation';

// Le logo de l'entreprise. Son image est rangée une seule fois, sous son empreinte. Le profil, les devis signés et les factures n'en gardent
// que l'empreinte : un document figé retrouve toujours le sien, et une fiche ne grossit pas.
export const maxLogo=30_000;
export const hashSchema=z.string().regex(/^[0-9a-f]{64}$/);
// Une petite image PNG ou JPEG. Jamais un SVG, qui peut contenir un programme. Les premiers octets doivent dire le même type que l'annonce,
// et le texte doit aller jusqu'au bout : coupé en route, il bloquerait tout ce qui le relit.
export const logoSchema=z.string().max(maxLogo).regex(/^data:image\/(png;base64,(?=iVBORw0KGgo)|jpeg;base64,(?=\/9j\/))([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/);
// Chaque image, sous son empreinte.
export type Logos=Record<string,string>;
export const logosSchema=z.record(hashSchema,logoSchema);
export type LogoRow={kind:'logo';id:string;data:string};
export const logoId=(hash:string)=>'logo:'+hash;
export const logoRow=(hash:string,data:string):LogoRow=>({kind:'logo',id:logoId(hash),data});
// Les images que le profil et les documents montrent encore. Une image essayée puis changée ne voyage plus.
export function logosIn(rows:{kind:string;issuer?:{logo?:string}|null}[],own:string):Logos{
 const shown=new Set([own,...rows.map(r=>r.issuer?.logo)]);
 return Object.fromEntries(rows.filter((r):r is LogoRow=>r.kind==='logo').map(r=>[r.id.slice(logoId('').length),r.data]).filter(([hash])=>shown.has(hash)));
}
