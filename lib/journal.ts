// Le seul endroit où le serveur note une panne. Il écrit l'événement et le type d'erreur, jamais le message :
// un message peut contenir une adresse, un nom ou une requête.
export function failed(event:string,cause?:unknown){
  const code=cause===undefined?undefined:/SQLITE_[A-Z_]+/.exec(String(cause))?.[0]??(cause instanceof Error?cause.name:'Unknown');
  console.error(JSON.stringify({event,code}));
}
