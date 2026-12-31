import {quoteNumber,type Quote} from './model';
import type {Seller} from './seller';

// Un particulier qui signe chez lui ou à distance peut changer d'avis pendant quatorze jours.
// Ces phrases ne s'inventent pas : elles viennent de l'annexe I de la directive 2011/83/UE, que le code de la consommation reprend
// (annexes des articles R. 221-1 et R. 221-3), publiée en français par l'administration : https://guichet.public.lu
// La télécopie a été retirée en 2022 (décret n° 2022-424). Un avocat doit relire ces textes avant l'ouverture au public.
// S'ils changent un jour, garder les anciens pour les devis déjà signés.
export const us=(s:Seller,phone:string)=>[s.legal,s.address.replace(/\s*\n\s*/g,', '),phone,s.email].filter(Boolean).join(', ');
// Un devis ouvert à la signature en ligne doit aussi dire où renoncer en ligne : c'est la phrase (3) du même modèle, depuis le 19 juin 2026 (décret n° 2026-3).
// Un devis signé sur place n'a pas cette ligne, et ceux d'avant gardent leur texte.
// Des travaux en plus s'acceptent avec leur propre lien, sans espace client : la phrase dit alors ce lien.
const online=(q:Quote)=>'Vous pouvez également exercer votre droit de rétractation en ligne '+(q.job?'':'sur votre espace client, ')+'avec le lien que nous vous avons envoyé, au bouton «\u00a0Renoncer au contrat ici\u00a0». Si vous utilisez cette fonctionnalité en ligne, nous vous enverrons, dans les meilleurs délais, un accusé de réception de la rétractation sur un support durable (par exemple, par courriel), y compris son contenu ainsi que la date et l’heure de sa soumission.';
export function withdrawalNotice(q:Quote,s:Seller){
 const goods=q.withdrawal==='goods';
 return [
  'Vous avez le droit de vous rétracter du présent contrat sans donner de motif dans un délai de quatorze jours.',
  'Le délai de rétractation expire quatorze jours après le jour '+(goods?'où vous-même, ou un tiers autre que le transporteur et désigné par vous, prend physiquement possession du bien.':'de la conclusion du contrat.'),
  'Pour exercer le droit de rétractation, vous devez nous notifier ('+us(s,s.phone??'')+') votre décision de rétractation du présent contrat au moyen d’une déclaration dénuée d’ambiguïté (par exemple, lettre envoyée par la poste ou courrier électronique). Vous pouvez utiliser le modèle de formulaire de rétractation mais ce n’est pas obligatoire.',
  ...(q.shared?[online(q)]:[]),
  'Pour que le délai de rétractation soit respecté, il suffit que vous transmettiez votre communication relative à l’exercice du droit de rétractation avant l’expiration du délai de rétractation.',
  'En cas de rétractation de votre part du présent contrat, nous vous rembourserons tous les paiements reçus de vous, y compris les frais de livraison (à l’exception des frais supplémentaires découlant du fait que vous avez choisi, le cas échéant, un mode de livraison autre que le mode moins coûteux de livraison standard proposé par nous) sans retard excessif et, en tout état de cause, au plus tard quatorze jours à compter du jour où nous sommes informés de votre décision de rétractation du présent contrat. Nous procéderons au remboursement en utilisant le même moyen de paiement que celui que vous aurez utilisé pour la transaction initiale, sauf si vous convenez expressément d’un moyen différent\u00a0; en tout état de cause, ce remboursement n’occasionnera pas de frais pour vous.',
  ...(goods?['Nous récupérerons le bien. Nous prendrons en charge les frais de renvoi du bien. Votre responsabilité n’est engagée qu’à l’égard de la dépréciation du bien résultant de manipulations autres que celles nécessaires pour établir la nature, les caractéristiques et le bon fonctionnement de ce bien.']:[]),
  'Si vous avez demandé de commencer la prestation de services pendant le délai de rétractation, vous devrez nous payer un montant proportionnel à ce qui vous a été fourni jusqu’au moment où vous nous avez informé de votre rétractation du présent contrat, par rapport à l’ensemble des prestations prévues par le contrat.'
 ];
}
export function withdrawalForm(q:Quote,s:Seller){
 const number=quoteNumber(q);
 return [
  '(Veuillez compléter et renvoyer le présent formulaire uniquement si vous souhaitez vous rétracter du contrat.)',
  'À l’attention de\u00a0: '+us(s,''),
  'Je/Nous (*) vous notifie/notifions (*) par la présente ma/notre (*) rétractation du contrat portant sur la vente du bien (*)/pour la prestation de services (*) ci-dessous\u00a0: devis '+(number?number+', ':'')+'«\u00a0'+q.label+'\u00a0»',
  'Commandé le (*)/reçu le (*)\u00a0:',
  'Nom du (des) consommateur(s)\u00a0:',
  'Adresse du (des) consommateur(s)\u00a0:',
  'Signature du (des) consommateur(s) (uniquement en cas de notification du présent formulaire sur papier)\u00a0:',
  'Date\u00a0:',
  '(*) Rayez la mention inutile.'
 ];
}
