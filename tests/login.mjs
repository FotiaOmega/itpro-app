import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openBase,asD1} from './support/base.mjs';
import {askCode,checkCode,signOut,currentAccount} from '../lib/login.ts';

const minute=60_000,day=24*60*minute;
const link='https://itpro.test/api/login';
const paul='paul@exemple.fr',lea='lea@exemple.fr',stranger='inconnu@exemple.fr';

// Un navigateur garde ses cookies. Le courrier part dans « mails » au lieu de Brevo.
function bench({allowed=paul+', '+lea}={}){
  const sqlite=openBase(),db=asD1(sqlite),mails=[];
  const state={now:Date.UTC(2026,11,24,9),allowed,pending:[]};
  const context=()=>({db,allowed:state.allowed,now:state.now,
    send:async(to,code)=>{mails.push({to,code});return true},background:work=>state.pending.push(work)});
  function browser(ip='203.0.113.1'){
    const jar=new Map();
    const request=(path,body,headers={})=>new Request(link+path,{method:'POST',body:typeof body==='string'?body:JSON.stringify(body),headers:{
      'Content-Type':'application/json','X-ITPRO-Request':'manager','Sec-Fetch-Site':'same-origin','CF-Connecting-IP':ip,
      Cookie:[...jar].map(([k,v])=>k+'='+v).join('; '),...headers}});
    const keep=response=>{
      for(const line of response.headers.getSetCookie()){
        const [,name,value]=/^([^=]+)=([^;]*)/.exec(line);
        if(/Max-Age=0(;|$)/.test(line))jar.delete(name);else jar.set(name,value);
      }
      return response;
    };
    return {
      jar,request,
      ask:async(email,headers)=>{const r=keep(await askCode(request('/code',{email},headers),context()));await Promise.all(state.pending.splice(0));return r},
      check:async(code,headers)=>keep(await checkCode(request('/verify',{code},headers),context())),
      leave:async(body={})=>keep(await signOut(request('/logout',body),context())),
      who:()=>currentAccount(request('/who',{}),context())
    };
  }
  const enter=async(email,ip)=>{const b=browser(ip);await b.ask(email);assert.equal((await b.check(mails.at(-1).code)).status,200);return b};
  const count=table=>sqlite.prepare('SELECT COUNT(*) AS n FROM '+table).get().n;
  return {state,mails,browser,enter,count,context,dump:()=>['accounts','sessions','login_codes','limits'].map(t=>JSON.stringify(sqlite.prepare('SELECT * FROM '+t).all())).join('\n')};
}
const wrong=code=>String((Number(code)+1)%100_000_000).padStart(8,'0');

test('Le code reçu par e-mail ouvre une session, gardée dans un cookie illisible par la page',async()=>{
  const {browser,mails}=bench(),b=browser();
  const asked=await b.ask('  Paul@Exemple.fr ');
  assert.equal(asked.status,202);
  assert.equal(mails.length,1);assert.equal(mails[0].to,paul);assert.match(mails[0].code,/^\d{8}$/);
  assert.equal(await b.who(),null);
  const opened=await b.check(mails[0].code);
  assert.equal(opened.status,200);
  const account=await b.who();
  assert.equal(account.email,paul);assert.equal(account.company,null);
  for(const response of [asked,opened]){
    const cookies=response.headers.getSetCookie();
    assert.ok(cookies.length);
    for(const line of cookies){
      assert.match(line,/^__Host-/);
      for(const part of ['Path=/','Secure','HttpOnly','SameSite=Strict'])assert.ok(line.split('; ').includes(part),part);
    }
    assert.match(response.headers.get('cache-control'),/no-store/);
    // « no-referrer » ferait envoyer « Origin: null » à Safari, et l'application refuserait ses propres pages.
    assert.equal(response.headers.get('referrer-policy'),'same-origin');
    assert.doesNotMatch(await response.text(),new RegExp(mails[0].code));
  }
});

test('Revenir plus tard avec la même adresse retrouve le même compte',async()=>{
  const {enter,state,count}=bench();
  const first=await (await enter(paul)).who();
  state.now+=2*minute;
  const second=await (await enter(paul)).who();
  assert.ok(first.account);assert.equal(first.account,second.account);
  assert.equal(count('accounts'),1);assert.equal(count('sessions'),2);
});

test('Une adresse sans accès reçoit la même réponse, mais aucun e-mail et aucune entrée',async()=>{
  const {browser,mails,count,dump}=bench();
  const known=await browser('203.0.113.1').ask(paul),b=browser('203.0.113.2'),refused=await b.ask(stranger);
  assert.equal(refused.status,known.status);assert.equal(await refused.text(),await known.text());
  const shape=r=>r.headers.getSetCookie().map(line=>line.replace(/=[0-9a-f]{64}/,'=…'));
  assert.deepEqual(shape(refused),shape(known));
  assert.deepEqual(mails.map(m=>m.to),[paul]);
  assert.equal((await b.check('00000000')).status,401);
  assert.equal(await b.who(),null);assert.equal(count('accounts'),0);
  assert.doesNotMatch(dump(),/inconnu/);
});

test('Liste vide ou absente : personne ne reçoit de code',async()=>{
  for(const allowed of [undefined,'',' , ',null]){
    const {browser,mails,state}=bench();state.allowed=allowed;
    assert.equal((await browser().ask(paul)).status,202);
    assert.equal(mails.length,0);
  }
});

test('Une adresse retirée de la liste perd l’accès aussitôt, session ouverte comprise',async()=>{
  const {enter,state,browser,mails}=bench();
  const open=await enter(paul),late=browser('203.0.113.9');
  await late.ask(lea);const code=mails.at(-1).code;
  state.allowed='';
  assert.equal(await open.who(),null);
  assert.equal((await late.check(code)).status,401);
  state.allowed=paul;
  assert.equal((await open.who()).email,paul);
});

test('Le code ne vaut que dans le navigateur qui l’a demandé',async()=>{
  const {browser,mails}=bench(),mine=browser(),other=browser('203.0.113.2');
  await mine.ask(paul);
  const {code}=mails[0];
  assert.equal((await other.check(code)).status,401);
  await other.ask(lea);
  assert.equal((await other.check(code)).status,401);
  assert.equal((await mine.check(code)).status,200);
});

test('Cinq essais au plus : ensuite même le bon code est refusé',async()=>{
  const {browser,mails}=bench();
  const patient=browser();await patient.ask(paul);const first=mails[0].code;
  for(let i=0;i<4;i++)assert.equal((await patient.check(wrong(first))).status,401);
  assert.equal((await patient.check(first)).status,200);
  const guesser=browser('203.0.113.2');await guesser.ask(lea);const second=mails[1].code;
  for(let i=0;i<5;i++)assert.equal((await guesser.check(wrong(second))).status,401);
  assert.equal((await guesser.check(second)).status,401);
});

test('Un code ne sert qu’une fois, même envoyé deux fois au même instant',async()=>{
  const {browser,mails,count,context}=bench(),b=browser();
  await b.ask(paul);
  const {code}=mails[0],twice=[b.request('/verify',{code}),b.request('/verify',{code})];
  const results=await Promise.all(twice.map(r=>checkCode(r,context())));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,401]);
  assert.equal(count('sessions'),1);assert.equal(count('login_codes'),0);
});

test('Le code expire après dix minutes et la session après trente jours',async()=>{
  const {browser,mails,state,enter,count}=bench();
  const slow=browser();await slow.ask(paul);
  state.now+=10*minute;
  assert.equal((await slow.check(mails[0].code)).status,401);
  const b=await enter(lea);
  state.now+=30*day-1;assert.equal((await b.who()).email,lea);
  state.now+=1;assert.equal(await b.who(),null);
  // Rien de périmé ne s'accumule : la demande suivante fait le ménage.
  await browser().ask(paul);
  assert.equal(count('sessions'),0);assert.equal(count('login_codes'),1);
});

test('Demandes répétées : un e-mail par minute, quatre par quart d’heure et par adresse',async()=>{
  const {browser,mails,state}=bench(),b=browser();
  await b.ask(paul);
  const kept=new Map(b.jar);
  // Double clic : réponse identique, et le premier code reste utilisable.
  assert.equal((await b.ask(paul)).status,202);
  assert.equal(mails.length,1);assert.deepEqual(b.jar,kept);
  // Une autre adresse n'est pas bloquée.
  await b.ask(lea);assert.equal(mails.length,2);
  for(let i=0;i<5;i++){state.now+=minute;assert.equal((await b.ask(paul)).status,202)}
  assert.equal(mails.filter(m=>m.to===paul).length,4);
  state.now+=15*minute;await b.ask(paul);
  assert.equal(mails.filter(m=>m.to===paul).length,5);
});

test('Un même poste est arrêté à la treizième demande, sans pénaliser les autres',async()=>{
  const {browser,mails,state}=bench(),noisy=browser('198.51.100.7');
  for(let i=0;i<12;i++)assert.equal((await noisy.ask('essai'+i+'@exemple.fr')).status,202);
  const stopped=await noisy.ask(paul);
  assert.equal(stopped.status,429);assert.match((await stopped.json()).message,/minutes/);
  assert.equal(mails.length,0);
  assert.equal((await browser('198.51.100.8').ask(paul)).status,202);assert.equal(mails.length,1);
  state.now+=15*minute;
  assert.equal((await noisy.ask(lea)).status,202);assert.equal(mails.length,2);
});

test('La base ne contient ni code, ni jeton, ni adresse IP',async()=>{
  const {browser,mails,dump}=bench(),b=browser('198.51.100.7');
  await b.ask(paul);const waiting=dump();
  await b.check(mails[0].code);const open=dump();
  for(const secret of [mails[0].code,...b.jar.values(),'198.51.100.7'])for(const text of [waiting,open])assert.equal(text.includes(secret),false);
});

test('Se déconnecter ferme cet appareil, ou tous ceux du compte',async()=>{
  const {enter,state}=bench();
  const phone=await enter(paul);state.now+=2*minute;
  const laptop=await enter(paul),colleague=await enter(lea);
  const old=new Map(phone.jar);
  assert.equal((await phone.leave()).status,200);
  assert.equal(phone.jar.size,0);
  for(const [k,v] of old)phone.jar.set(k,v);
  assert.equal(await phone.who(),null);
  assert.equal((await laptop.who()).email,paul);
  state.now+=2*minute;
  const tablet=await enter(paul);
  assert.equal((await tablet.leave({everywhere:true})).status,200);
  assert.equal(await laptop.who(),null);assert.equal(await tablet.who(),null);
  assert.equal((await colleague.who()).email,lea);
});

test('Demandes étrangères ou mal formées refusées, sans e-mail ni compteur',async()=>{
  const {browser,mails,context,count}=bench(),b=browser();
  for(const [headers,status] of [
    [{'Sec-Fetch-Site':'cross-site'},403],[{'Sec-Fetch-Site':'same-site'},403],[{'X-ITPRO-Request':''},403],
    [{'Content-Type':'text/plain'},415]
  ]){
    assert.equal((await b.ask(paul,headers)).status,status);
    assert.equal((await b.check('12345678',headers)).status,status);
    assert.equal((await signOut(b.request('/logout',{},headers),context())).status,status);
  }
  const old=new Request(link+'/code',{method:'POST',body:JSON.stringify({email:paul}),headers:{'Content-Type':'application/json','X-ITPRO-Request':'manager',Origin:'https://autre.test'}});
  assert.equal((await askCode(old,context())).status,403);
  for(const email of ['','paul','paul@','@exemple.fr','paul@exemple','a b@exemple.fr','paul@exemple.fr,lea@exemple.fr','x'.repeat(250)+'@exemple.fr',null,['paul@exemple.fr']])
    assert.equal((await b.ask(email)).status,422);
  assert.equal((await askCode(b.request('/code','{'),context())).status,400);
  assert.equal((await askCode(b.request('/code',{email:paul,extra:'x'.repeat(3000)}),context())).status,413);
  await b.ask(paul);
  for(const code of ['1234567','123456789','abcdefgh','',12345678,null])assert.equal((await b.check(code)).status,422);
  assert.equal((await b.check(mails[0].code)).status,200);
  assert.equal(count('login_codes'),0);assert.equal(mails.length,1);
});

test('Sans service d’envoi, la demande est refusée avant toute écriture',async()=>{
  const {browser,context,count}=bench(),b=browser();
  const answer=await askCode(b.request('/code',{email:paul}),{...context(),send:null});
  assert.equal(answer.status,503);assert.deepEqual(answer.headers.getSetCookie(),[]);
  for(const table of ['limits','login_codes'])assert.equal(count(table),0);
});

test('Un envoi raté se voit dans le journal, sans l’adresse ni le code',async t=>{
  const log=t.mock.method(console,'error',()=>{});
  const {browser,context}=bench(),b=browser(),work=[];
  const answer=await askCode(b.request('/code',{email:paul}),{...context(),send:async()=>false,background:w=>work.push(w)});
  await Promise.all(work);
  assert.equal(answer.status,202);
  assert.equal(log.mock.callCount(),1);
  assert.deepEqual(JSON.parse(log.mock.calls[0].arguments[0]),{event:'login_mail_failed'});
});

test('Base indisponible : refus propre, sans détail technique',async()=>{
  const {browser,context}=bench(),b=browser(),broken={prepare(){throw Error('détail confidentiel')},batch(){throw Error('détail confidentiel')}};
  b.jar.set('__Host-itpro-session','a'.repeat(64));b.jar.set('__Host-itpro-code','b'.repeat(64));
  for(const answer of [await askCode(b.request('/code',{email:paul}),{...context(),db:broken}),
    await checkCode(b.request('/verify',{code:'12345678'}),{...context(),db:broken}),
    await signOut(b.request('/logout',{}),{...context(),db:broken})]){
    assert.equal(answer.status,503);assert.doesNotMatch(await answer.text(),/confidentiel/);
  }
});
