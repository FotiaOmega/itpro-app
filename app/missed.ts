import type {Company} from './company';

// Un appel raté. L'artisan recopie le numéro et envoie lui-même le message : Arwetowa ne lit pas son journal d'appels, et ne suit aucune ligne.
// « link » : la page où laisser une demande, vide tant que rien n'est en ligne. Ni offre, ni prix : ce serait une publicité, et il faudrait d'abord l'accord de la personne.
export const missedText=({name}:Pick<Company,'name'>,link='')=>'Bonjour,\n\nJe n’ai pas pu répondre à votre appel. Je vous rappelle dès que possible.'+(link?'\n\nVous pouvez aussi me laisser votre demande, avec le jour qui vous arrange\u00a0:\n'+link:'')+'\n\n'+name;
// Un numéro à moitié tapé, ou celui d'un service à quatre chiffres, ne reçoit pas de SMS.
export const reachable=(phone:string)=>phone.replace(/\D/g,'').length>=9;
