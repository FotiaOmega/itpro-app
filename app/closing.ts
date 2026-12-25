import {shift,today} from './model';

// Un compte fermé se garde trente jours : le temps d'emporter ses fiches ou de changer d'avis. Le dernier jour compte en entier.
export const keptDays=30;
export const lastDay=(closed:number)=>shift(today(new Date(closed)),keptDays);
