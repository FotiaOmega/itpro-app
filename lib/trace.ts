import {deviceName,traceDays,type Trace} from '../app/traces';

// Une trace part toujours dans la même transaction que l'action, juste après elle : « changes() » vaut 0 si l'action n'a rien changé,
// et la trace n'est alors pas écrite. Aucune trace sans action, aucune action sans trace.
// « alone » : un refus, qui ne change rien d'autre dans la base.
type Who={account:string;company:string|null};
export const trace=(db:Pick<D1Database,'prepare'>,request:Request,{account,company}:Who,action:Trace,now=Date.now(),alone=false)=>
  db.prepare('INSERT INTO events (company,account,at,action,device) SELECT id,?,?,?,? FROM companies WHERE id=?'+(alone?'':' AND changes()>0'))
    .bind(account,now,action,deviceName(request.headers.get('user-agent')??''),company);
export const oldTraces=(now:number)=>now-traceDays*86_400_000;
