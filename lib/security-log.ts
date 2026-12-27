import {digest} from '../app/seal';

// Seuls des noms fixes et des empreintes techniques sortent du Worker.
// Aucun identifiant utilisable comme cookie ou comme clé de la base.
type Event='login_request'|'login_verify'|'logout'|'login_delivery'|'zip_prepare'|'zip_result'|'critical_write';
type Result='accepted'|'success'|'denied'|'limited'|'failed'|'reported_ready'|'reported_failed'|'reported_cancelled';
export type References={challenge?:string;session?:string;company?:string;operation?:string};

export async function securityLog(event:Event,result:Result,refs:References){
  const line:Record<string,string>={event,result};
  for(const key of ['challenge','session','company','operation'] as const){
    const value=refs[key];
    if(value)line[key]=(await digest('security/v1/'+key+'/'+value)).slice(0,32);
  }
  if(Object.keys(line).length===2)line.request=crypto.randomUUID();
  console.info(JSON.stringify(line));
}

export function outcome(status:number):Result{
  if(status===429)return 'limited';
  if(status>=500)return 'failed';
  if(status>=400)return 'denied';
  return status===202?'accepted':'success';
}
