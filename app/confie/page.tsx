import type {Metadata} from 'next';
import {MissionDoor} from '../MissionDoor';
import {Spoken} from '../Spoken';

export const metadata:Metadata={title:'Ordre de mission',description:'Un travail confié par un confrère.',manifest:null};

export default function Page(){return <Spoken><MissionDoor/></Spoken>}
