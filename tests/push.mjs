import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {knownBell} from '../app/bells.ts';
import {ringerOf,sealed} from '../lib/push.ts';

// Une notification : le message est chiffré pour un seul appareil, et signé au nom d'Arwetowa. Ceux qui le transportent ne peuvent pas le lire.
const bytes=text=>new Uint8Array(Buffer.from(text,'base64url')),text=data=>Buffer.from(data).toString('base64url');
test('Le message chiffré est celui de l’exemple officiel, à l’octet près (RFC 8291, annexe A)',async()=>{
  // Ces clés sont publiées dans la RFC : elles n'ouvrent rien.
  const device={p256dh:'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',auth:'BTBZMqHH6r4Tts7J_aSIgg'},own='BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'; // gitleaks:allow
  const point=bytes(own),jwk={kty:'EC',crv:'P-256',x:text(point.slice(1,33)),y:text(point.slice(33)),ext:true},curve={name:'ECDH',namedCurve:'P-256'};
  const pair={publicKey:await crypto.subtle.importKey('raw',point,curve,true,[]),privateKey:await crypto.subtle.importKey('jwk',{...jwk,d:'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'},curve,false,['deriveBits'])};
  assert.equal(text(await sealed('When I grow up, I want to be a watermelon',device,pair,bytes('DGv6ra1nlYgDCS1FRnbzlw'))),'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
  assert.notEqual(text(await sealed('Bonjour',device)),text(await sealed('Bonjour',device)),'une clé et un sel neufs à chaque envoi');
});
test('L’envoi est signé pour le transporteur, et une adresse périmée se dit sans bruit',async()=>{
  const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']),secret=await crypto.subtle.exportKey('jwk',pair.privateKey),device=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const now=Date.parse('2027-01-01T08:00:00Z'),sent=[],statuses=[201,410,404,500],bell=ringerOf({NOTIFICATIONS_CLE:JSON.stringify(secret)},async(url,init)=>{sent.push({url,...init});return new Response(null,{status:statuses[sent.length-1]})},()=>now);
  const to={endpoint:'https://web.push.apple.com/QOabc',p256dh:text(await crypto.subtle.exportKey('raw',device.publicKey)),auth:text(crypto.getRandomValues(new Uint8Array(16)))};
  assert.equal(await bell.ring(to,'Une demande est arrivée.'),true);assert.equal(await bell.ring(to,'x'),false);assert.equal(await bell.ring(to,'x'),false);await assert.rejects(bell.ring(to,'x'),error=>error.message==='push_500');
  const [{url,method,headers,redirect}]=sent,[,token,key]=/^vapid t=([\w.-]+), k=([\w-]+)$/.exec(headers.Authorization),[head,body,sign]=token.split('.'),claims=JSON.parse(Buffer.from(body,'base64url'));
  assert.deepEqual([url,method,redirect,headers['Content-Encoding'],headers.TTL],[to.endpoint,'POST','manual','aes128gcm','86400']);assert.deepEqual(JSON.parse(Buffer.from(head,'base64url')),{typ:'JWT',alg:'ES256'});
  assert.deepEqual([claims.aud,claims.sub],['https://web.push.apple.com','mailto:contact@itpro68.com']);assert.ok(claims.exp*1000>now&&claims.exp*1000<=now+24*36e5,'une journée au plus, comme le demande Apple');
  assert.equal(key,text(await crypto.subtle.exportKey('raw',pair.publicKey)));assert.equal(bell.key,key,'l’appareil reçoit la même clé publique');assert.ok(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pair.publicKey,bytes(sign),new TextEncoder().encode(head+'.'+body)));
  assert.equal(ringerOf({}),null);assert.equal(ringerOf({NOTIFICATIONS_CLE:'pas une clé'}),null,'un réglage mal recopié ne casse rien');
});
test('La commande du README crée une clé que le serveur accepte, neuve à chaque fois',()=>{
  const [one,two]=[1,2].map(()=>execFileSync(process.execPath,['scripts/cle-notifications.mjs'],{encoding:'utf8'}));assert.notEqual(one,two);const bell=ringerOf({NOTIFICATIONS_CLE:one});assert.equal(bell.key.length,87);assert.deepEqual(Object.keys(JSON.parse(one)).sort(),['d','x','y']);
  assert.match(readFileSync('README.md','utf8'),/node scripts\/cle-notifications\.mjs \| npx wrangler secret put NOTIFICATIONS_CLE/);
});
test('Le serveur n’écrit qu’aux services des navigateurs, jamais à une adresse choisie par quelqu’un',()=>{
  for(const good of ['https://fcm.googleapis.com/fcm/send/abc:def','https://updates.push.services.mozilla.com/wpush/v2/abc','https://web.push.apple.com/Qabc','https://db5p.notify.windows.com/w/?token=abc'])assert.ok(knownBell(good),good);
  for(const bad of ['http://fcm.googleapis.com/x','https://fcm.googleapis.com.evil.fr/x','https://evil.fr/?fcm.googleapis.com','https://localhost/x','https://127.0.0.1/x','https://push.apple.com.evil.fr/','https://fcm.googleapis.com:8443/x','https://moi@fcm.googleapis.com/x','ftp://web.push.apple.com/x','','pas une adresse'])assert.equal(knownBell(bad),false,bad);
});
