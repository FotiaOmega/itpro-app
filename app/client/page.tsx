import type {Metadata} from 'next';
import {ClientDoor} from '../ClientDoor';
import {Spoken} from '../Spoken';

// Une page vide pour tout le monde : ce qu'elle montre vient ensuite, après le code. Rien d'une entreprise n'est écrit ici.
export const metadata:Metadata={title:'Espace client',description:'Vos devis, vos factures et l’avancement de vos travaux.',manifest:null};

export default function Page(){return <Spoken><ClientDoor/></Spoken>}
