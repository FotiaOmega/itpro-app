// Un SMS tient 160 signes d'un petit alphabet (GSM 03.38), ou 70 dès qu'un seul signe n'en fait pas partie. Une apostrophe courbe ou un « ê » double donc le prix d'un message.
const basic=new Set('@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà'),wide=new Set('^{}\\[~]|€');
const swaps:[RegExp,string][]=[[/[’‘]/g,"'"],[/[«“”»]/g,'"'],[/…/g,'...'],[/[–—•·]/g,'-'],[/œ/g,'oe'],[/Œ/g,'OE'],[/[êë]/g,'e'],[/[âáã]/g,'a'],[/[îïí]/g,'i'],[/[ôóõ]/g,'o'],[/[ûú]/g,'u'],[/ç/g,'c'],[/[ÀÂ]/g,'A'],[/[ÈÊË]/g,'E'],[/[ÎÏ]/g,'I'],[/Ô/g,'O'],[/[ÛÙ]/g,'U'],[/[ĳÿ]/g,'y']];
// Le même message, avec les signes d'un SMS. L'artisan le lit ainsi avant l'envoi : rien ne change dans son dos.
export function plainSms(text:string){
 let plain=text.replace(/«[\s\u00a0\u202f]*/g,'"').replace(/[\s\u00a0\u202f]*»/g,'"').replace(/[\u00a0\u202f]/g,' ');
 for(const [from,to] of swaps)plain=plain.replace(from,to);
 return plain.trim();
}
// Combien de SMS part et se paie. Un message en plusieurs morceaux perd quelques signes dans chacun, pour les recoller à l'arrivée.
export function smsParts(text:string){
 if(!text)return 0;
 const signs=[...text],small=signs.every(s=>basic.has(s)||wide.has(s)),length=small?signs.reduce((n,s)=>n+(wide.has(s)?2:1),0):text.length,[one,more]=small?[160,153]:[70,67];
 return length<=one?1:Math.ceil(length/more);
}
export const mostParts=4;
// Un numéro de mobile, comme le demande l'opérateur : 33612345678. Vide : un fixe, ou un numéro qui ne se lit pas.
export function mobileOf(phone:string){
 const digits=phone.replace(/[^+0-9]/g,'').replace(/^00/,'+').replace(/^\+330/,'+33');
 if(/^0[67]\d{8}$/.test(digits))return '33'+digits.slice(1);
 if(/^\+33/.test(digits))return /^\+33[67]\d{8}$/.test(digits)?digits.slice(1):'';
 return /^\+[1-9]\d{7,14}$/.test(digits)?digits.slice(1):'';
}
// Le nom qui s'affiche à la place du numéro : onze lettres ou chiffres au plus, sans accent, et au moins une lettre.
export function senderOf(name:string){
 const short=name.normalize('NFD').replace(/[^A-Za-z0-9]/g,'').slice(0,11);
 return /[A-Za-z]/.test(short)?short:'Artisan';
}
