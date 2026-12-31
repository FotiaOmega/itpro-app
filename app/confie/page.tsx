import type {Metadata} from 'next';
import {MissionDoor} from '../MissionDoor';

export const metadata:Metadata={title:'Ordre de mission',description:'Un travail confié par un confrère.',manifest:null};

export default function Page(){return <MissionDoor/>}
