import type {Metadata} from 'next';
import {PayDoor} from '../PayDoor';

export const metadata:Metadata={title:'Payer en ligne',description:'Régler un acompte, une facture ou un dépannage.',manifest:null};

export default function Page(){return <PayDoor/>}
