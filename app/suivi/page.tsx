import type {Metadata} from 'next';
import {ArrivalDoor} from '../ArrivalDoor';
import {Spoken} from '../Spoken';

export const metadata:Metadata={title:'Suivre une arrivée',description:'L’heure d’arrivée annoncée par votre artisan.',manifest:null};

export default function Page(){return <Spoken><ArrivalDoor/></Spoken>}
