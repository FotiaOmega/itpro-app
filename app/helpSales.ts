import type {Topic} from './help';

// L'aide de ce qui se passe avant et après un travail : prospects, relances, messages, origine des clients.
const sales={module:'pipeline',at:{page:'pipeline'}} satisfies Partial<Topic>,later={module:'pipeline',target:''} satisfies Partial<Topic>;
export const salesTopics={
 'page.pipeline':{title:'Prospects',ask:'Où sont mes prospects ?',says:['crm','suivi commercial','opportunités','demandes de devis'],module:'pipeline',short:'Les demandes qui ne sont pas encore signées, rangées par étape, avec celles à relancer en haut.',at:{page:'home'},trail:['nav.more'],point:'Touche « Prospects ».'},
 'deal.tabs':{title:'Les étapes de tes affaires',short:'Chaque onglet montre les affaires arrivées à cette étape, avec leur nombre.',how:'Ouvre une affaire pour la faire passer à l’étape suivante. « Mes étapes » change leur nom et leur ordre.',...sales},
 'deal.past':{title:'Les affaires classées',short:'Celles que tu as gagnées ou perdues. Elles comptent dans tes résultats.',then:'Tu peux en ouvrir une et la remettre en cours.',when:'Quand au moins une affaire est classée.',...later},
 'deal.rate':{title:'Tes résultats commerciaux',ask:'Combien d’affaires je gagne ?',says:['taux de conversion','taux de réussite'],short:'Ce que tes affaires en cours peuvent rapporter, celles gagnées sur un an, et la part gagnée parmi celles qui sont classées.',
  fix:'Sans aucune affaire classée, la réussite reste vide : Arwetowa n’invente pas de pourcentage.',...sales},
 'deal.origins':{title:'D’où viennent tes clients',ask:'Quelle publicité me rapporte des clients ?',says:['origine des clients','source'],short:'Pour chaque origine notée, combien de clients et combien de travaux terminés.',how:'L’origine se note sur la fiche du client, dans « Suivi commercial ».',when:'Dès qu’un client a une origine.',...later},
 'deal.forward':{title:'Passer à l’étape suivante',short:'Range l’affaire dans l’étape suivante.',then:'Rien n’est envoyé au client.',later:'Pour revenir en arrière, ouvre « Mes étapes », ou classe puis rouvre l’affaire.',when:'Tant que l’affaire est en cours et qu’une étape vient après.',...later},
 'deal.write':{title:'Préparer le devis de cette affaire',short:'Ouvre un devis avec le client et sa demande déjà écrits. Tu n’as rien à retaper.',then:'Une fois enregistré, il apparaît sous l’affaire.',module:'pipeline',target:''},
 'deal.won':{title:'Affaire gagnée',short:'Classe l’affaire à la date du jour. Le prospect devient un client.',then:'Elle compte dans ta réussite de l’année.',later:'« Rouvrir cette affaire » annule ce choix.',...later},
 'deal.lost':{title:'Affaire perdue',short:'Demande pourquoi, puis classe l’affaire. Le motif t’aide à voir ce qui te fait perdre des clients.',later:'« Rouvrir cette affaire » annule ce choix.',...later},
 'deal.reopen':{title:'Rouvrir une affaire',short:'Remet l’affaire en cours, à l’étape où elle était.',when:'Quand l’affaire est classée.',...later},
 'focus.follow':{title:'Une affaire à relancer',ask:'Pourquoi ce prospect est sur mon accueil ?',module:'pipeline',short:'Tu as demandé à être prévenu ce jour-là. Touche la ligne pour ouvrir l’affaire et appeler le client.',how:'Change la date « À relancer le » dans l’affaire pour la faire partir d’ici.',when:'Le jour de relance d’une affaire en cours.',target:''},
 'dormant.open':{title:'Clients à recontacter',ask:'Comment remplir mon planning ?',says:['remplir mon mois','clients dormants','relancer d’anciens clients'],short:'La liste des clients dont le dernier travail est ancien et pour qui rien n’est prévu.',then:'Tu écris à un client à la fois. Aucun message ne part tout seul.',...sales},
 'dormant.since':{title:'Depuis combien de temps',short:'Montre les clients sans travail depuis plus d’un an, ou depuis plus de deux ans.',module:'pipeline',at:{panel:'dormant'}},
 'dormant.line':{title:'Écrire à cet ancien client',short:'Prépare un message qui rappelle ton dernier passage. Relis-le avant de l’envoyer.',when:'Quand un client n’a rien eu depuis longtemps.',...later},
 'dormant.quiet':{title:'Ne plus le recontacter',ask:'Un client ne veut plus de messages, que faire ?',says:['stop','désinscription','rgpd'],short:'Le client sort de cette liste et n’y revient pas. C’est son droit : note-le dès qu’il le demande.',later:'La case se retrouve sur sa fiche, dans « Suivi commercial ».',when:'Une fois un client choisi.',...later},
 'twins.open':{title:'Fiches en double',ask:'J’ai deux fiches pour le même client',says:['doublon','client en double','fusionner'],short:'Cherche les clients qui ont le même téléphone, le même e-mail, ou le même nom dans la même ville.',...sales},
 'twins.line':{title:'Deux fiches qui se ressemblent',short:'Ouvre une fiche pour la comparer. Celle marquée « Vide » n’a aucun dossier : tu peux la supprimer sans rien perdre.',when:'Quand des fiches se ressemblent.',...later},
 'stages.open':{title:'Mes étapes',ask:'Comment changer les étapes de mes affaires ?',says:['statuts personnalisés','pipeline'],short:'Change le nom des étapes, ajoute les tiennes ou enlève celles qui ne servent pas.',...sales},
 'stages.name':{title:'Le nom d’une étape',short:'Un ou deux mots que tu comprends d’un coup d’œil.',example:'Visite faite, Attend l’accord de sa banque.',module:'pipeline',at:{panel:'stages'}},
 'stages.drop':{title:'Enlever une étape',short:'L’étape disparaît quand tu enregistres. Ses affaires reviennent dans la première.',module:'pipeline',at:{panel:'stages'}},
 'stages.add':{title:'Ajouter une étape',short:'Ajoute une étape à la fin. Tu peux en avoir douze.',module:'pipeline',at:{panel:'stages'}},
 'stages.save':{title:'Enregistrer mes étapes',short:'Garde tes étapes pour tous tes appareils.',then:'Tes affaires en cours restent à leur étape, sauf celles d’une étape enlevée.',module:'pipeline',at:{panel:'stages'}},
 'message.sms':{title:'Ouvrir un SMS',short:'Ouvre l’application de messages de ton téléphone, avec le numéro et le texte déjà écrits.',then:'Rien ne part tant que tu ne l’envoies pas toi-même.',when:'Quand le client a un numéro de téléphone.',target:''},
 'message.note':{title:'Noter ce message dans l’historique',short:'Le bouton « C’est envoyé, le noter » ajoute une ligne aux échanges du client, avec la date et l’heure.',when:'Quand le suivi commercial est allumé.',...later},
 'client.follow':{title:'Le suivi commercial d’un client',ask:'Comment noter d’où vient un client ?',module:'pipeline',short:'Dit s’il est encore prospect, d’où il vient, et ses étiquettes. Cela sert à le retrouver et à compter ce qui te rapporte.',target:''},
 'client.prospect':{title:'Pas encore client',short:'À cocher tant qu’il n’a rien signé. La case se décoche quand tu gagnes une de ses affaires.',...later},
 'client.origin':{title:'D’où vient ce client',short:'Comment il t’a connu. Choisis une réponse, ou écris la tienne.',example:'Bouche à oreille, Google, le panneau sur le camion.',...later},
 'client.tags':{title:'Ses étiquettes',short:'Des mots à toi pour le ranger, séparés par une virgule. Tu peux ensuite ne montrer que les clients qui en portent une.',example:'fidèle, syndic, urgent.',...later},
 'client.quiet':{title:'Ne pas lui envoyer de relances',short:'À cocher quand il ne veut plus de messages commerciaux. Il sort de la liste des clients à recontacter.',...later},
 'clients.more':{title:'Chercher avec plusieurs critères',ask:'Comment retrouver mes meilleurs clients ?',says:['filtre','segmentation','tri avancé'],module:'pipeline',short:'Croise le type, l’origine, une étiquette, la ville, le montant déjà fait et la date du dernier travail.',at:{page:'clients'}},
 'clients.reset':{title:'Tout montrer',short:'Enlève tous les critères. La liste redevient complète.',when:'Quand au moins un critère est choisi.',...later}
} satisfies Record<string,Topic>;
export const recordTopics={
 'record.save':{title:'Enregistrer cette fiche',ask:'Est-ce que ma fiche est enregistrée ?',short:'Garde ce que tu viens d’écrire. La fiche s’ouvre ensuite, et tu la retrouves dans sa liste.',then:'Elle arrive aussi sur tes autres appareils. Rien n’est envoyé à un client.',fix:'Si une case est mal remplie, un message en rouge la nomme.',target:''},
 'record.edit':{title:'Modifier cette fiche',ask:'Comment corriger cette fiche ?',short:'Rouvre le formulaire avec tout ce que tu avais écrit.',target:''},
 'record.line':{title:'Une fiche de la liste',short:'Touche la ligne pour voir la fiche complète et ce que tu peux en faire.',target:''}
} satisfies Record<string,Topic>;
