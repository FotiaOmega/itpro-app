import {z} from './zod';

// Prévenir un appareil : ce que la page et le serveur partagent. Le message n'écrit jamais le nom d'un client, car il s'affiche sur un téléphone verrouillé.
const hosts=[/^fcm\.googleapis\.com$/,/^updates\.push\.services\.mozilla\.com$/,/\.push\.apple\.com$/,/\.notify\.windows\.com$/];
// L'adresse vient du navigateur, donc de n'importe qui : le serveur n'écrit qu'aux services qu'il connaît.
export function knownBell(endpoint:string){
 try{const {protocol,hostname,port,username,password}=new URL(endpoint);return protocol==='https:'&&!port&&!username&&!password&&hosts.some(host=>host.test(hostname))}catch{return false}
}
export const bellSchema=z.object({endpoint:z.string().max(800),p256dh:z.string().regex(/^[\w-]{87}$/),auth:z.string().regex(/^[\w-]{22}$/)}).strict();
export type Bell=z.infer<typeof bellSchema>;
