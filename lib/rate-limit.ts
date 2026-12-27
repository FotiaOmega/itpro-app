import {digest} from '../app/seal';
import {closedAccount,limited} from './requests';
import {securityLog} from './security-log';

const perMinute={zip_prepare:5,zip_result:15,critical_write:60};
type Action=keyof typeof perMinute;

// Un seul UPSERT D1 par tentative, même si deux Workers demandent la dernière place en même temps.
// La fenêtre commence à la première demande. Un refus ne la prolonge jamais.
export async function limitAction(db:Pick<D1Database,'prepare'>,company:string,action:Action,now=Date.now(),archive=false){
  const max=perMinute[action],id=action+':'+await digest('limits/v1/'+company);
  const allowClosed=action!=='critical_write'||archive;
  const row=await db.prepare(`INSERT INTO limits (id,count,expires)
    SELECT ?,1,? WHERE ?=1 OR EXISTS(SELECT 1 FROM companies WHERE id=? AND closed IS NULL)
    ON CONFLICT(id) DO UPDATE SET
      count=CASE WHEN limits.expires<=? THEN 1 ELSE MIN(limits.count+1,?) END,
      expires=CASE WHEN limits.expires<=? THEN excluded.expires ELSE limits.expires END
    RETURNING count,expires`).bind(id,now+60_000,Number(allowClosed),company,now,max+1,now)
    .first<{count:number;expires:number}>();
  if(!row)return closedAccount();
  if(row.count<=max)return null;
  if(action==='critical_write')await securityLog(action,'limited',{company});
  return limited('Trop de demandes. Attends une minute, puis réessaie.',row.expires-now);
}
