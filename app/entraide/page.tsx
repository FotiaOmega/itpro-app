import type {Metadata} from 'next';
import {RelayDoor} from '../RelayDoor';
import {Spoken} from '../Spoken';

export const metadata:Metadata={title:'Chantier transmis',description:'Un chantier proposé par un confrère.',manifest:null};

export default function Page(){return <Spoken><RelayDoor/></Spoken>}
