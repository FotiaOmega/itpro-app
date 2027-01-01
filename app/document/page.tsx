import type {Metadata} from 'next';
import {ShareDoor} from '../ShareDoor';
import {Spoken} from '../Spoken';

export const metadata:Metadata={title:'Document transmis',description:'Lire un document transmis par une entreprise, avec le lien reçu.',manifest:null};

export default function Page(){return <Spoken><ShareDoor/></Spoken>}
