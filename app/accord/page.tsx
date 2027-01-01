import type {Metadata} from 'next';
import {AddonDoor} from '../AddonDoor';
import {Spoken} from '../Spoken';

export const metadata:Metadata={title:'Travaux en plus',description:'Lire et accepter des travaux en plus, avec le lien reçu de votre artisan.',manifest:null};

export default function Page(){return <Spoken><AddonDoor/></Spoken>}
