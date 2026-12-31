import type {Metadata} from 'next';
import {TagDoor} from '../TagDoor';

export const metadata:Metadata={title:'Garantie de votre matériel',description:'La garantie d’un matériel, avec l’étiquette collée dessus.',manifest:null};

export default function Page(){return <TagDoor/>}
