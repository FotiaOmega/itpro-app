import {z} from 'zod';
import {isOption,may,mayGive,roleIds} from '../app/roles';
import {offers as usual,rightsOf,lockOf,type Offers} from '../app/plans';
import type {Account} from './login';
import {admit,guarded,moved,sameSpace,type Identity} from './gate';
import {deviceName} from '../app/traces';
import {cleanEmail,validEmail} from './login';
import {closedAccount,error,notAllowed,reply} from './requests';
import {trace} from './trace';

// L'équipe d'une entreprise : inviter, rejoindre, changer un rôle, partir. Une personne n'a qu'une entreprise.
type Db=Pick<D1Database,'prepare'|'batch'>;
export type Seat={id:string;name:string;role:string;rights:string;branch:string;hourly:number;since:number|null;prefs:string;email?:string};
const oneDay=86_400_000;
export const inviteDays=14;
// Lu avec les fiches : les personnes, puis celles qui sont parties.
export const teamOf=(db:Pick<Db,'prepare'>,company:string)=>[
  db.prepare('SELECT account AS id,name,role,rights,branch,hourly,since,prefs FROM members WHERE company=? ORDER BY COALESCE(since,0),rowid').bind(company),
  db.prepare('SELECT account AS id,name FROM alumni WHERE company=?').bind(company)
];
// Les invitations qu'une personne sans entreprise peut accepter.
export const invitesFor=async(db:Pick<Db,'prepare'>,email:string,now:number)=>(await db.prepare("SELECT i.id AS id,json_extract(c.payload,'$.name') AS company,i.role AS role FROM invites i JOIN companies c ON c.id=i.company WHERE i.email=? AND i.expires>? AND c.closed IS NULL ORDER BY i.expires").bind(email,now).all<{id:string;company:string;role:string}>()).results;

const name=z.string().trim().min(1).max(80),role=z.enum(roleIds),id=z.string().guid();
// « +books-money » : des permissions connues, et rien d'autre.
const rights=z.string().max(80).refine(text=>text===''||/^([+-][a-z]+)+$/.test(text)&&text.split(/(?=[+-])/).every(mark=>isOption(mark.slice(1))));
const branch=z.string().max(40).default('');
const orders=z.discriminatedUnion('action',[
  z.object({action:z.literal('see')}).strict(),
  z.object({action:z.literal('invite'),email:z.string().max(300),name,role,rights,branch}).strict(),
  z.object({action:z.literal('cancel'),id}).strict(),
  z.object({action:z.literal('change'),id,name,role,rights,hourly:z.number().int().min(0).max(1_000_000),branch}).strict(),
  z.object({action:z.literal('remove'),id}).strict(),
  z.object({action:z.literal('join'),id}).strict(),
  z.object({action:z.literal('refuse'),id}).strict(),
  z.object({action:z.literal('prefs'),prefs:z.object({hidden:z.array(z.string().max(40)).max(20),seen:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)}).strict()}).strict(),
  z.object({action:z.literal('history'),id}).strict()
]);
const lastOne='L’entreprise garde au moins un administrateur. Donne d’abord ce rôle à une autre personne.';
// Un administrateur ne quitte ce rôle que s'il en reste un autre. La condition est dans l'écriture : deux appareils ne peuvent pas en retirer deux.
const notLast="(role!='gerant' OR (SELECT COUNT(*) FROM members g WHERE g.company=members.company AND g.role='gerant')>1)";

export function teamRequest(request:Request,identity:Identity<Account>,db:Db,{offers=usual,now=Date.now()}:{offers?:Offers;now?:number}={}){
  return guarded('team_failed','L’équipe est momentanément indisponible. Réessaie dans un instant.',async()=>{
    const asked=await admit(request,identity);
    if(asked instanceof Response)return asked;
    const {user}=asked,parsed=orders.safeParse(asked.value);
    if(!parsed.success)return error('Vérifie les champs du formulaire.',422);
    const order=parsed.data,own=user.company;
    if(order.action==='join'||order.action==='refuse'){
      if(own)return error('Tu fais déjà partie d’une entreprise.',422);
      const gone=db.prepare('DELETE FROM invites WHERE id=? AND email=?').bind(order.id,user.email);
      if(order.action==='refuse')return (await gone.run()).meta.changes?reply({done:true}):error('Cette invitation n’est plus valable.',422);
      const [joined]=await db.batch([
        db.prepare("INSERT INTO members (account,company,role,rights,name,branch,since,prefs) SELECT ?,i.company,i.role,i.rights,i.name,i.branch,?,? FROM invites i JOIN companies c ON c.id=i.company WHERE i.id=? AND i.email=? AND i.expires>? AND c.closed IS NULL AND NOT EXISTS (SELECT 1 FROM members WHERE account=?)").bind(user.account,now,JSON.stringify({hidden:[],seen:now}),order.id,user.email,now,user.account),
        db.prepare('INSERT INTO events (company,account,at,action,device) SELECT company,account,?,?,? FROM members WHERE account=? AND changes()>0').bind(now,'joined',deviceName(request.headers.get('user-agent')??''),user.account),
        db.prepare('DELETE FROM alumni WHERE account=? AND company IN (SELECT company FROM members WHERE account=?)').bind(user.account,user.account),
        // Une personne n'a qu'une entreprise : ses autres invitations n'ont plus d'objet.
        db.prepare('DELETE FROM invites WHERE email=? AND EXISTS (SELECT 1 FROM members WHERE account=?)').bind(user.email,user.account)
      ]);
      return joined.meta.changes?reply({done:true}):error('Cette invitation n’est plus valable. Demande-en une autre.',422);
    }
    if(!await sameSpace(request,own))return moved();
    const company=own!,manages=may(user.role,'team'),boss=may(user.role,'close');
    if(order.action==='prefs'){await db.prepare('UPDATE members SET prefs=? WHERE account=?').bind(JSON.stringify(order.prefs),user.account).run();return reply({prefs:order.prefs})}
    if(order.action==='history'){
      if(!may(user.role,'everything'))return notAllowed();
      const {results}=await db.prepare('SELECT account AS who,at,what FROM changes WHERE company=? AND record=? ORDER BY at DESC,rowid DESC LIMIT 60').bind(company,order.id).all<{who:string;at:number;what:string}>();
      return reply({changes:results});
    }
    // Ce que l'écran montre, relu après chaque geste.
    const see=async()=>{
      const [members,invites,profile]=await db.batch<Seat&{expires:number;contact:string}>([
        db.prepare('SELECT m.account AS id,m.name AS name,m.role AS role,m.rights AS rights,m.branch AS branch,m.hourly AS hourly,m.since AS since,a.email AS email FROM members m JOIN accounts a ON a.id=m.account WHERE m.company=? ORDER BY COALESCE(m.since,0),m.rowid').bind(company),
        db.prepare('SELECT id,email,name,role,rights,branch,expires FROM invites WHERE company=? AND expires>? ORDER BY expires').bind(company,now),
        db.prepare("SELECT json_extract(payload,'$.contact') AS contact FROM companies WHERE id=?").bind(company)
      ]);
      return reply({members:members.results.map(m=>({...m,name:m.name||profile.results[0]?.contact||''})),invites:invites.results,limit:rightsOf(user.sub,now,offers).limits.users});
    };
    if(order.action==='see')return manages?see():reply({members:[]});
    if(user.closed)return closedAccount();
    // Partir de soi-même ne demande aucun droit.
    const leaving=order.action==='remove'&&order.id===user.account;
    if(!manages&&!leaving)return notAllowed();
    if(order.action==='cancel'){await db.prepare('DELETE FROM invites WHERE id=? AND company=?').bind(order.id,company).run();return see()}
    if(order.action==='remove'){
      if(!leaving&&!boss&&await holds(db,company,order.id))return notAllowed();
      const [left]=await db.batch([
        db.prepare("INSERT INTO alumni (company,account,name,gone) SELECT company,account,CASE WHEN name='' THEN COALESCE((SELECT json_extract(payload,'$.contact') FROM companies WHERE id=members.company),'') ELSE name END,? FROM members WHERE account=? AND company=? AND "+notLast+' ON CONFLICT(company,account) DO UPDATE SET name=excluded.name,gone=excluded.gone').bind(now,order.id,company),
        trace(db,request,user,'removed',now),
        db.prepare('DELETE FROM sessions WHERE account=? AND EXISTS (SELECT 1 FROM alumni WHERE company=? AND account=? AND gone=?)').bind(order.id,company,order.id,now),
        db.prepare('DELETE FROM members WHERE account=? AND company=? AND EXISTS (SELECT 1 FROM alumni WHERE company=? AND account=? AND gone=?)').bind(order.id,company,company,order.id,now)
      ]);
      return left.meta.changes?leaving?reply({done:true}):see():error(lastOne,409);
    }
    // Seul un administrateur donne ce rôle, ou change celui d'un autre administrateur. Un responsable ne donne que ce qu'il a.
    if(!boss&&(!mayGive(user.role,order.role+order.rights)||order.action==='change'&&await holds(db,company,order.id)))return notAllowed();
    const plan=rightsOf(user.sub,now,offers),lock=lockOf(plan,order.rights?'permissions':'team');
    if(lock)return error(lock,402);
    if(order.action==='change'){
      const {meta}=await db.prepare('UPDATE members SET name=?,role=?,rights=?,hourly=?,branch=? WHERE account=? AND company=? AND (?=\'gerant\' OR '+notLast+')').bind(order.name,order.role,order.role==='gerant'?'':order.rights,order.hourly,order.branch,order.id,company,order.role).run();
      if(!meta.changes)return error(lastOne,409);
      await trace(db,request,user,'role',now,true).run();
      return see();
    }
    const email=cleanEmail(order.email);
    if(!validEmail(email))return error('Vérifie l’adresse e-mail.',422);
    if(email===user.email)return error('Cette adresse est la tienne.',422);
    // Les invitations en attente comptent : sinon dix personnes acceptées le même jour dépasseraient la formule.
    const [made]=await db.batch([
      db.prepare('INSERT INTO invites (id,company,email,name,role,rights,branch,expires) SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM members WHERE company=?)+(SELECT COUNT(*) FROM invites WHERE company=? AND expires>? AND email!=?)<? AND NOT EXISTS (SELECT 1 FROM members m JOIN accounts a ON a.id=m.account WHERE m.company=? AND a.email=?) ON CONFLICT(company,email) DO UPDATE SET id=excluded.id,name=excluded.name,role=excluded.role,rights=excluded.rights,branch=excluded.branch,expires=excluded.expires')
        .bind(crypto.randomUUID(),company,email,order.name,order.role,order.role==='gerant'?'':order.rights,order.branch,now+inviteDays*oneDay,company,company,now,email,plan.limits.users,company,email),
      trace(db,request,user,'invited',now)
    ]);
    if(made.meta.changes)return see();
    const known=await db.prepare('SELECT 1 FROM members m JOIN accounts a ON a.id=m.account WHERE m.company=? AND a.email=?').bind(company,email).first();
    return known?error('Cette personne est déjà dans ton équipe.',422):error('Ta formule compte '+plan.limits.users+(plan.limits.users>1?' personnes':' personne')+', invitations comprises. Retire une personne ou une invitation, ou change de formule.',402);
  });
}
const holds=async(db:Db,company:string,account:string)=>(await db.prepare('SELECT role FROM members WHERE company=? AND account=?').bind(company,account).first<{role:string}>())?.role==='gerant';
