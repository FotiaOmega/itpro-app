import type {Topic} from './help';

// L'aide des tickets SAV : la page, la fiche et ce qui en vient.
const page={module:'support',at:{page:'support'}} satisfies Partial<Topic>,inside={module:'support',target:''} satisfies Partial<Topic>;
export const ticketTopics={
 'page.support':{title:'SAV',ask:'Où suivre les pannes signalées par mes clients ?',says:['tickets','support','dépannage','service après-vente','réclamations'],module:'support',short:'Ce que tes clients t’ont signalé, du plus pressé au plus ancien, puis ce que tu as réglé.',at:{page:'home'},trail:['nav.more'],point:'Touche « SAV ».'},
 'support.pace':{title:'Le temps qu’il te faut',ask:'En combien de temps je règle un problème ?',short:'Le nombre de jours, en moyenne, entre le signalement et la solution, sur les trois derniers mois.',when:'À partir de cinq tickets réglés en trois mois.',...page},
 'ticket.state':{title:'Où ça en est',ask:'Comment dire que j’attends une pièce ?',short:'Change tout de suite l’état du ticket.',how:'« Attend ton client » et « Attend une pièce » quittent ton accueil, sauf si la date promise arrive.',when:'Tant que le ticket n’est pas réglé.',...inside},
 'ticket.done':{title:'C’est réglé, le noter',ask:'Comment fermer un ticket ?',short:'« C’est réglé » te demande ce qui a marché. Le compte rendu du travail est déjà repris, s’il existe.',when:'Tant que le ticket n’est pas réglé.',...inside},
 'ticket.fix':{title:'Enregistrer la solution',short:'Ferme le ticket à la date du jour, avec ce que tu as écrit.',then:'Il passe dans « Réglés ». Sa solution s’affichera sur les prochains tickets de ce client.',later:'Oui, avec « Modifier ».',when:'Une fois « C’est réglé » touché.',...inside},
 'ticket.plan':{title:'Planifier {a}',ask:'Comment passer d’un ticket à {a} ?',short:'Crée la fiche dans ton planning, à la date promise ou aujourd’hui, avec le client et {thething}.',then:'Écris son prix et change l’heure si besoin. Le ticket reste ouvert jusqu’à ce que tu le fermes.',when:'Tant que rien n’est planifié pour ce ticket.',...inside},
 'ticket.tell':{title:'Écrire à ton client',ask:'Comment dire à mon client où en est sa panne ?',short:'Prépare un message selon l’état du ticket. Tu le relis, puis tu l’envoies toi-même.',how:'Tes détails n’y sont jamais. La solution, elle, y est : corrige-la si elle est trop technique.',...inside},
 'ticket.again':{title:'Le problème est revenu',ask:'Que faire si la panne revient ?',short:'Rouvre le ticket. Ce qui avait été essayé reste écrit.',when:'Sur un ticket réglé.',...inside},
 'ticket.job':{title:'Le ticket de ce travail',short:'Ce que ton client a signalé, avec les détails notés pendant l’appel.',when:'Quand ce travail vient d’un ticket.',...inside},
 'focus.ticket':{title:'Tickets SAV à prendre ou à finir',module:'support',short:'Les tickets pas encore pris, ceux dont la date promise est arrivée, et ceux dont le travail est terminé.',when:'Quand un ticket t’attend.',target:''},
 'thread.ticket':{title:'En faire un ticket SAV',ask:'Comment suivre un problème reçu par message ?',short:'Ouvre un ticket déjà rempli avec les mots de ton client.',then:'Son message reste ici. Marque-le comme traité quand tu veux.',when:'Sur un message pas encore traité.',...inside}
} satisfies Record<string,Topic>;
