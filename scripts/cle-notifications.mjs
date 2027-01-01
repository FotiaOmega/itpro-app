// Crée la clé qui signe les notifications. Elle ne s'affiche pas si on la passe tout de suite à Cloudflare :
//   node scripts/cle-notifications.mjs | npx wrangler secret put NOTIFICATIONS_CLE
// Une clé changée fait taire tous les appareils inscrits : chacun devra toucher de nouveau « Prévenir cet appareil ».
const {privateKey}=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']),{x,y,d}=await crypto.subtle.exportKey('jwk',privateKey);
process.stdout.write(JSON.stringify({x,y,d}));
