'use client';
import {Brand} from './ui';

// Le détail de l'erreur n'est jamais affiché : il peut contenir une donnée de fiche.
export default function DisplayError({reset}:{error:Error;reset:()=>void}){
  return <main className="access-page">
    <section className="card access-card" role="alert">
      <Brand/>
      <h1>Affichage interrompu</h1>
      <p>Cette page a rencontré un problème. Les modifications déjà confirmées sont enregistrées.</p>
      <button className="btn primary full" onClick={reset}>Réessayer</button>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- rechargement complet voulu pour repartir d'un état sain */}
      <a className="btn outline full" href="/">Revenir à l’accueil</a>
    </section>
  </main>
}
