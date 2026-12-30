import {config} from 'zod';
// La page interdit les programmes fabriqués à la volée. zod en fabrique pour aller plus vite : il s'en passe, comme sur le serveur.
config({jitless:true});
export {z} from 'zod';
