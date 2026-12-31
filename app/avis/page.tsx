import type {Metadata} from 'next';
import {ReviewDoor} from '../ReviewDoor';
import {Spoken} from '../Spoken';

export const metadata:Metadata={title:'Votre avis',description:'Donner votre avis après des travaux.',manifest:null};

export default function Page(){return <Spoken><ReviewDoor/></Spoken>}
