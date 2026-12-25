// Adresses et titres seulement : les textes complets restent sur le serveur, l'application ne les télécharge pas.
export const legalPages=[
  ['/mentions-legales','Mentions légales'],
  ['/confidentialite','Confidentialité'],
  ['/conditions','Conditions de la bêta'],
  ['/sous-traitance','Contrat de sous-traitance']
] as const;
export type LegalPath=typeof legalPages[number][0];

export function LegalLinks({except}:{except?:LegalPath}){
  return <nav className="legal-links" aria-label="Textes juridiques">
    {legalPages.filter(([path])=>path!==except).map(([path,title])=><a key={path} href={path}>{title}</a>)}
  </nav>
}
