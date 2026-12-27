'use client';
import {Printer} from 'lucide-react';

// La fenêtre d'impression de chaque appareil sait aussi enregistrer en PDF.
export const PrintButton=({full=false}:{full?:boolean})=><button type="button" className={'btn outline'+(full?' full':'')} data-help="pdf.print" onClick={()=>window.print()}><Printer/>Imprimer ou enregistrer</button>;
