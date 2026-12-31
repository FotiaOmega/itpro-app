import type {Metadata} from 'next';
import {AskDoor} from '../AskDoor';
import {Spoken} from '../Spoken';

// La même page vide pour toutes les entreprises : son adresse dit laquelle, et le serveur donne le reste.
export const metadata:Metadata={title:'Demande',description:'Laisser votre besoin à une entreprise.',manifest:null};

export default function Page(){return <Spoken><AskDoor/></Spoken>}
