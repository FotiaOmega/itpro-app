import type {Tongue} from './tongues';

// Les refus du serveur, écrits en français pour tout le monde, dans la langue de la page. « {} » : un nom ou une date, repris tel quel.
// Avec eux, ce que le serveur note dans la conversation à la place du client : une signature, un accord, une rétractation.
// Un test relit les services que les clients appellent : un refus nouveau s'ajoute ici. Un texte inconnu reste en français, jamais effacé.
const said=`
Ce lien n’est plus valable. Demandez-en un nouveau à votre artisan.|Dieser Link ist nicht mehr gültig. Bitten Sie den Betrieb um einen neuen.|This link is no longer valid. Ask your tradesperson for a new one.
Ce lien n’est plus valable. Demandez-en un nouveau à l’entreprise.|Dieser Link ist nicht mehr gültig. Bitten Sie den Betrieb um einen neuen.|This link is no longer valid. Ask the business for a new one.
Votre espace s’est fermé. Ouvrez de nouveau le lien reçu.|Ihr Kundenbereich wurde geschlossen. Öffnen Sie den erhaltenen Link noch einmal.|Your client area has closed. Open the link you received again.
Votre espace est momentanément indisponible. Réessayez dans un instant.|Ihr Kundenbereich ist gerade nicht verfügbar. Versuchen Sie es gleich noch einmal.|Your client area is temporarily unavailable. Try again in a moment.
Le service est momentanément indisponible. Réessayez dans un instant.|Der Dienst ist gerade nicht verfügbar. Versuchen Sie es gleich noch einmal.|The service is temporarily unavailable. Try again in a moment.
Le paiement est momentanément indisponible. Réessayez dans un instant.|Die Zahlung ist gerade nicht verfügbar. Versuchen Sie es gleich noch einmal.|Payment is temporarily unavailable. Try again in a moment.
Requête refusée.|Anfrage abgelehnt.|Request refused.
Demande trop longue.|Die Anfrage ist zu lang.|The request is too long.
Vérifiez ce que vous avez écrit, puis réessayez.|Prüfen Sie Ihre Eingaben und versuchen Sie es erneut.|Check what you have written, then try again.
Vérifiez ce que vous avez choisi, puis réessayez.|Prüfen Sie Ihre Auswahl und versuchen Sie es erneut.|Check what you have chosen, then try again.
Trop de demandes. Attendez une minute, puis réessayez.|Zu viele Anfragen. Warten Sie eine Minute und versuchen Sie es erneut.|Too many requests. Wait a minute, then try again.
Aucune adresse e-mail n’est enregistrée pour vous. Demandez un code à {}.|Für Sie ist keine E-Mail-Adresse hinterlegt. Bitten Sie {} um einen Code.|No e-mail address is recorded for you. Ask {} for a code.
L’envoi des codes est momentanément indisponible. Réessayez plus tard.|Der Versand der Codes ist gerade nicht verfügbar. Versuchen Sie es später erneut.|Codes cannot be sent at the moment. Try again later.
Un code vient de partir. Attendez une minute avant d’en demander un autre.|Ein Code wurde gerade verschickt. Warten Sie eine Minute, bevor Sie einen neuen anfordern.|A code has just been sent. Wait a minute before asking for another one.
Trop de codes demandés. Réessayez dans un quart d’heure.|Zu viele Codes angefordert. Versuchen Sie es in einer Viertelstunde erneut.|Too many codes requested. Try again in a quarter of an hour.
Trop de codes sont partis aujourd’hui. Réessayez demain, ou appelez {}.|Heute wurden zu viele Codes verschickt. Versuchen Sie es morgen erneut oder rufen Sie {} an.|Too many codes have been sent today. Try again tomorrow, or call {}.
Code incorrect ou périmé. Vérifiez-le, ou demandez-en un nouveau.|Der Code ist falsch oder abgelaufen. Prüfen Sie ihn oder fordern Sie einen neuen an.|The code is wrong or has expired. Check it, or ask for a new one.
Rien n’a été enregistré. Actualisez la page, puis recommencez.|Es wurde nichts gespeichert. Laden Sie die Seite neu und versuchen Sie es noch einmal.|Nothing was saved. Refresh the page, then start again.
{} ne propose plus ce service en ligne. Appelez, ou répondez à son dernier message.|{} bietet diesen Dienst nicht mehr online an. Rufen Sie an oder antworten Sie auf die letzte Nachricht.|{} no longer offers this service online. Call, or reply to their last message.
Trop de demandes aujourd’hui. Réessayez demain, ou appelez {}.|Heute gab es zu viele Anfragen. Versuchen Sie es morgen erneut oder rufen Sie {} an.|Too many requests today. Try again tomorrow, or call {}.
Ce travail n’est plus dans votre espace.|Diese Arbeit ist nicht mehr in Ihrem Kundenbereich.|This job is no longer in your client area.
Il n’y a rien à payer en ligne pour ce document.|Für dieses Dokument ist online nichts zu bezahlen.|There is nothing to pay online for this document.
Ce devis n’est plus dans votre espace.|Dieses Angebot ist nicht mehr in Ihrem Kundenbereich.|This quote is no longer in your client area.
Ce devis est déjà signé.|Dieses Angebot ist bereits unterschrieben.|This quote is already signed.
Ce devis n’est pas signé.|Dieses Angebot ist nicht unterschrieben.|This quote is not signed.
Ce devis a été refusé. Demandez à {} de le rouvrir.|Dieses Angebot wurde abgelehnt. Bitten Sie {}, es wieder zu öffnen.|This quote was declined. Ask {} to reopen it.
Ce devis a été refusé. Appelez {}.|Dieses Angebot wurde abgelehnt. Rufen Sie {} an.|This quote was declined. Call {}.
Ce devis n’est plus valable depuis le {}. Demandez-en un nouveau à {}.|Dieses Angebot ist seit dem {} nicht mehr gültig. Bitten Sie {} um ein neues.|This quote expired on {}. Ask {} for a new one.
Ce devis n’est plus valable. Appelez {}.|Dieses Angebot ist nicht mehr gültig. Rufen Sie {} an.|This quote has expired. Call {}.
Pour signer à distance, il faut une adresse e-mail. Demandez à {} d’ajouter la vôtre.|Zum Unterschreiben aus der Ferne ist eine E-Mail-Adresse nötig. Bitten Sie {}, Ihre zu ergänzen.|To sign remotely, an e-mail address is needed. Ask {} to add yours.
Pour signer, confirmez d’abord que c’est bien vous avec un nouveau code.|Bestätigen Sie vor dem Unterschreiben mit einem neuen Code, dass Sie es sind.|To sign, first confirm that it is you with a new code.
Ce devis a changé depuis que vous l’avez ouvert. Relisez-le avant de signer.|Dieses Angebot wurde geändert, seit Sie es geöffnet haben. Lesen Sie es vor dem Unterschreiben noch einmal.|This quote has changed since you opened it. Read it again before signing.
Ce devis a changé depuis que vous l’avez ouvert. Relisez-le.|Dieses Angebot wurde geändert, seit Sie es geöffnet haben. Lesen Sie es noch einmal.|This quote has changed since you opened it. Read it again.
Tracez une signature complète.|Unterschreiben Sie bitte vollständig.|Please draw a full signature.
Ce devis ne peut pas encore se signer en ligne. Prévenez {}.|Dieses Angebot kann noch nicht online unterschrieben werden. Sagen Sie {} Bescheid.|This quote cannot be signed online yet. Let {} know.
Photo introuvable.|Foto nicht gefunden.|Photo not found.
Document introuvable.|Dokument nicht gefunden.|Document not found.
{} ne reçoit pas de documents ici. Appelez, ou répondez à son dernier message.|{} nimmt hier keine Dokumente entgegen. Rufen Sie an oder antworten Sie auf die letzte Nachricht.|{} does not receive documents here. Call, or reply to their last message.
Écrivez votre prénom et votre nom, puis réessayez.|Geben Sie Ihren Vor- und Nachnamen ein und versuchen Sie es erneut.|Write your first and last name, then try again.
Il n’y a rien à bloquer pour ce dépannage.|Für diese Reparatur ist nichts zu reservieren.|There is nothing to hold for this repair.
Ces travaux sont déjà acceptés.|Diese Arbeiten sind bereits angenommen.|This work has already been accepted.
Ce devis ne peut pas encore s’accepter en ligne. Appelez {}.|Dieses Angebot kann noch nicht online angenommen werden. Rufen Sie {} an.|This quote cannot be accepted online yet. Call {}.
Ces travaux ne peuvent plus s’accepter ici. Appelez {}.|Diese Arbeiten können hier nicht mehr angenommen werden. Rufen Sie {} an.|This work can no longer be accepted here. Call {}.
Cette page de paiement a déjà servi.|Diese Zahlungsseite wurde bereits benutzt.|This payment page has already been used.
Il n’y a plus rien à payer ici.|Hier ist nichts mehr zu bezahlen.|There is nothing left to pay here.
Vous pourrez payer à partir du {}.|Sie können ab dem {} bezahlen.|You can pay from {}.
Ce moyen de paiement n’est pas proposé ici.|Diese Zahlungsart wird hier nicht angeboten.|This payment method is not offered here.
Trop de paiements ouverts aujourd’hui. Appelez {}.|Heute wurden zu viele Zahlungen begonnen. Rufen Sie {} an.|Too many payments were opened today. Call {}.
Cette page n’est pas en ligne. Demandez la bonne adresse à l’entreprise.|Diese Seite ist nicht online. Fragen Sie den Betrieb nach der richtigen Adresse.|This page is not online. Ask the business for the right address.
Vérifiez votre nom, un moyen de vous répondre et votre besoin, puis réessayez.|Prüfen Sie Ihren Namen, eine Möglichkeit zur Antwort und Ihr Anliegen und versuchen Sie es erneut.|Check your name, a way to answer you and what you need, then try again.
Ce formulaire est fermé pour le moment. Appelez l’entreprise.|Dieses Formular ist zurzeit geschlossen. Rufen Sie den Betrieb an.|This form is closed for now. Call the business.
La vérification anti-robot n’a pas abouti. Réessayez.|Die Prüfung gegen Roboter ist fehlgeschlagen. Versuchen Sie es erneut.|The anti-robot check did not succeed. Try again.
Vous avez déjà envoyé plusieurs demandes aujourd’hui. Appelez le {}.|Sie haben heute schon mehrere Anfragen geschickt. Rufen Sie die Nummer {} an.|You have already sent several requests today. Call {}.
Vous avez déjà envoyé plusieurs demandes aujourd’hui. Réessayez demain.|Sie haben heute schon mehrere Anfragen geschickt. Versuchen Sie es morgen erneut.|You have already sent several requests today. Try again tomorrow.
Trop de demandes sont arrivées aujourd’hui. Appelez le {}.|Heute sind zu viele Anfragen eingegangen. Rufen Sie die Nummer {} an.|Too many requests have arrived today. Call {}.
Trop de demandes sont arrivées aujourd’hui. Réessayez demain.|Heute sind zu viele Anfragen eingegangen. Versuchen Sie es morgen erneut.|Too many requests have arrived today. Try again tomorrow.
Ce créneau vient d’être pris. Choisissez-en un autre.|Dieser Termin wurde gerade vergeben. Wählen Sie einen anderen.|This slot has just been taken. Choose another one.
Cette photo ne peut plus être ajoutée.|Dieses Foto kann nicht mehr hinzugefügt werden.|This photo can no longer be added.
Cette photo ne convient pas. Choisissez une photo JPEG, PNG ou WebP.|Dieses Foto ist nicht geeignet. Wählen Sie ein Foto im Format JPEG, PNG oder WebP.|This photo is not suitable. Choose a JPEG, PNG or WebP photo.
Cette photo est déjà arrivée.|Dieses Foto ist bereits angekommen.|This photo has already arrived.
Choisissez une note et écrivez votre nom, puis réessayez.|Wählen Sie eine Note, geben Sie Ihren Namen ein und versuchen Sie es erneut.|Choose a rating and write your name, then try again.
Vous pourrez donner votre avis une fois le travail terminé.|Sie können Ihre Bewertung abgeben, sobald die Arbeit abgeschlossen ist.|You can give your review once the work is finished.
Cet avis ne peut plus être modifié. Écrivez à l’entreprise.|Diese Bewertung kann nicht mehr geändert werden. Schreiben Sie dem Betrieb.|This review can no longer be changed. Write to the business.
Vérifiez l’adresse e-mail où envoyer l’accusé de réception.|Prüfen Sie die E-Mail-Adresse für die Eingangsbestätigung.|Check the e-mail address for the acknowledgement of receipt.
Le délai pour renoncer en ligne est passé. Écrivez à {}.|Die Frist für den Online-Widerruf ist abgelaufen. Schreiben Sie an {}.|The period for withdrawing online is over. Write to {}.
Ce suivi est terminé.|Diese Verfolgung ist beendet.|This tracking has ended.
Cette étiquette ne mène plus à rien. Demandez-en une nouvelle à votre artisan.|Dieses Etikett führt zu nichts mehr. Bitten Sie den Betrieb um ein neues.|This label no longer leads anywhere. Ask your tradesperson for a new one.
Signé à distance par {}.|Online unterschrieben von {}.|Signed online by {}.
Travaux en plus acceptés en ligne par {}.|Zusätzliche Arbeiten online angenommen von {}.|Additional work accepted online by {}.
Dépannage urgent accepté en ligne par {}.|Notfallreparatur online angenommen von {}.|Emergency repair accepted online by {}.
{} renonce au contrat. Accusé de réception envoyé à {}.|{} widerruft den Vertrag. Eingangsbestätigung geschickt an {}.|{} withdraws from the contract. Acknowledgement of receipt sent to {}.
Cette étiquette ne se lit pas. Scannez-la de nouveau.|Dieses Etikett ist nicht lesbar. Scannen Sie es noch einmal.|This label cannot be read. Scan it again.
`;
const rules=said.trim().split('\n').map(line=>{const [fr,de,en]=line.split('|');return {shape:new RegExp('^'+fr.split('{}').map(part=>part.replace(/[.*+?^${}()[\]\\]/g,'\\$&')).join('(.+)')+'$'),de,en}});
export function problemIn(tongue:Tongue,text:string){
 for(const rule of rules){
  const found=text.replace(/\u00a0/g,' ').match(rule.shape);if(!found)continue;
  // Les noms et les dates reviennent dans l'ordre où le français les dit.
  let n=0;return rule[tongue].replace(/\{\}/g,()=>found[++n]);
 }
 return text;
}
export const knownProblems=()=>said.trim().split('\n').map(line=>line.split('|'));
