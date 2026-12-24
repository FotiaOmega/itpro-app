// Les deux refus communs aux règlements, aux acomptes et aux factures.
export type Refusal={message:string;status:number};
export const stale:Refusal={message:'Données modifiées ailleurs. Ferme cette fenêtre et actualise avant de continuer.',status:409};
export const reject=(message:string):Refusal=>({message,status:422});
