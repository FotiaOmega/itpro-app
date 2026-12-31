import type {Metadata} from 'next';
import {RelayDoor} from '../RelayDoor';

export const metadata:Metadata={title:'Chantier transmis',description:'Un chantier proposé par un confrère.',manifest:null};

export default function Page(){return <RelayDoor/>}
