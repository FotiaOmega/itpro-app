import {cloudflare} from '@cloudflare/vite-plugin';
import vinext from 'vinext';
import {defineConfig,type Plugin} from 'vite';

// Les fichiers annoncés d'avance (« modulepreload ») : ceux de la page qui s'ouvre, et eux seuls.
// Pour un écran à la demande (« app/later.tsx »), l'outil annonçait aussi des fichiers déjà chargés. Sans réseau, l'annonce échoue, et le moteur de Safari garde cet échec en mémoire : l'application ne démarrait plus, même rechargée. « npm run essai:safari » le vérifie.
let opening='';
const announced:Plugin={name:'arwetowa:annonces',generateBundle:{order:'pre',handler(_,files){
  for(const file of Object.values(files))if(file.type==='chunk'&&file.facadeModuleId==='\0virtual:vinext-client-reference-chunks')opening=file.fileName;
}}};

export default defineConfig({
  plugins: [
    announced,
    vinext(),
    cloudflare({viteEnvironment: {name: 'rsc', childEnvironments: ['ssr']}})
  ],
  build:{modulePreload:{resolveDependencies:(_file,needed,{hostId})=>hostId===opening?needed:[]}}
});
