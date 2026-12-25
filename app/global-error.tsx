'use client';
import {crashStyle} from '../lib/crash-page';

// Remplace toute la page, mise en page comprise. Style intégré : la feuille du site peut manquer.
export default function GlobalError({reset}:{error:Error;reset:()=>void}){
  return <html lang="fr">
    <head><title>Affichage interrompu · Burodepoche</title><style>{crashStyle}</style></head>
    <body><main role="alert">
      <h1>Affichage interrompu</h1>
      <p>Burodepoche a rencontré un problème. Les modifications déjà confirmées sont enregistrées.</p>
      <button onClick={reset}>Réessayer</button>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- rechargement complet voulu pour repartir d'un état sain */}
      <a href="/">Revenir à l’accueil</a>
    </main></body>
  </html>
}
