import type {Metadata} from 'next';
import {Brand} from './ui';

export const metadata:Metadata={title:'Page introuvable · ITPRO68 Manager'};

export default function NotFound(){
  return <main className="access-page">
    <section className="card access-card">
      <Brand/>
      <h1>Page introuvable</h1>
      <p>Cette adresse ne correspond à aucune page de Manager.</p>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- rechargement complet voulu pour repartir d'un état sain */}
      <a className="btn primary full" href="/">Revenir à l’accueil</a>
    </section>
  </main>
}
