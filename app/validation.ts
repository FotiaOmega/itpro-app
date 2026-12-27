import {z} from 'zod';

// À charger avant les schémas. La validation reste active sans que Zod sonde new Function dans le navigateur.
z.config({jitless:true});
export {z};
