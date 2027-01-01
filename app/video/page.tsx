import type {Metadata} from 'next';
import {Spoken} from '../Spoken';
import {VisioDoor} from '../VisioDoor';

export const metadata:Metadata={title:'Montrer un problème en vidéo',description:'Une vidéo en direct avec votre artisan, sans rien installer.',manifest:null};

export default function Page(){return <Spoken><VisioDoor/></Spoken>}
