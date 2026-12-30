import {matching,spareHash,unlock,vaultKey} from './totp';

// Le second code : celui de l'application de codes, ou un code de secours, qui ne sert qu'une fois.
type Db=Pick<D1Database,'prepare'|'batch'>;
export type Factor={secret:string;since:number|null;spares:string};
const life=24*60*60_000,most=10;
export const counterOf=(account:string)=>'double:'+account;
export const factorOf=(db:Db,account:string)=>db.prepare('SELECT secret,since,spares FROM factors WHERE account=?').bind(account).first<Factor>();
// « 123 456 », « abcde-fghij » : l'artisan recopie comme il lit.
export const cleaned=(value:unknown)=>typeof value==='string'&&value.length<=40?value.replace(/[\s-]/g,'').toUpperCase():'';

// Dix essais ratés par jour et par compte, comptés avant la comparaison : deux demandes en même temps n'en gagnent pas.
// Un code juste est marqué comme servi dans la requête qui l'accepte : le même ne passe jamais deux fois.
export async function proves(db:Db,key:string|undefined,account:string,factor:Factor,value:unknown,now:number):Promise<'ok'|'spare'|'wrong'|'locked'>{
  const code=cleaned(value),id=counterOf(account),vault=await vaultKey(key);
  // Une double vérification activée sans la clé du serveur ne laisse entrer personne : c'est une panne, pas une permission.
  if(!vault)throw Error('CLE_DOUBLE_VERIFICATION');
  const [,,used]=await db.batch<{count:number}>([
    db.prepare('DELETE FROM limits WHERE id=? AND expires<=?').bind(id,now),
    db.prepare('INSERT INTO limits (id,count,expires) VALUES (?,1,?) ON CONFLICT(id) DO UPDATE SET count=count+1').bind(id,now+life),
    db.prepare('SELECT count FROM limits WHERE id=?').bind(id)
  ]);
  if(used.results[0].count>most)return 'locked';
  const passed=async(done:D1PreparedStatement)=>{
    const [{meta}]=await db.batch([done,db.prepare('DELETE FROM limits WHERE id=? AND changes()>0').bind(id)]);
    return !!meta.changes;
  };
  if(/^\d{6}$/.test(code)){
    const step=await matching(await unlock(vault,account,factor.secret),code,now);
    return step!==null&&await passed(db.prepare('UPDATE factors SET step=? WHERE account=? AND step<?').bind(step,account,step))?'ok':'wrong';
  }
  if(!/^[A-Z2-7]{10}$/.test(code)||!factor.since)return 'wrong';
  const hash=await spareHash(account,code);
  return await passed(db.prepare("UPDATE factors SET spares=replace(spares,?,'') WHERE account=? AND instr(spares,?)>0").bind(hash+' ',account,hash+' '))?'spare':'wrong';
}
export const tooMany='Trop de codes refusés aujourd’hui. Réessaie demain.';
