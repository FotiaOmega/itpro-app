// Écrit tel quel dans chaque page (« app/layout.tsx »), avant l'application : il marche même quand elle n'est pas arrivée.
// Un fichier se perd quand le réseau tombe pendant l'ouverture. Safari garde alors cet échec en mémoire, et recharger la page ne suffit plus : chaque fichier est d'abord relu (bugs.webkit.org, 270357).
(() => {
  const waited = 'script[src],link[rel=modulepreload]', files = new Set();
  // Leurs adresses se notent d'avance : l'application enlève ces balises quand elle affiche son propre écran d'erreur.
  const note = () => { for (const {src, href} of document.querySelectorAll(waited)) if ((src || href).startsWith(location.origin)) files.add(src || href); };
  window.reopen = () => { note(); return Promise.all([...files].map(url => fetch(url))).then(() => location.reload()); };
  const show = () => {
    if ('started' in document.documentElement.dataset || document.querySelector('.rescue')) return;
    const bar = document.createElement('div'), text = document.createElement('p'), button = document.createElement('button');
    bar.className = 'rescue';
    bar.setAttribute('role', 'alert');
    text.textContent = 'La page n’est pas arrivée en entier\u00a0: le réseau est faible, ou coupé.';
    button.type = 'button';
    button.className = 'btn primary full';
    button.textContent = 'Réessayer';
    button.onclick = () => {
      button.disabled = true;
      window.reopen().catch(() => { button.disabled = false; text.textContent = 'Toujours pas de réseau.'; });
    };
    bar.append(text, button);
    document.body.append(bar);
  };
  // L'application marche sans sa feuille de style, mais ne ressemble plus à rien : la feuille se redemande, jusqu'à ce qu'elle arrive.
  // Perdue, elle n'a aucune règle (Safari) ou refuse de se lire (Chromium).
  const empty = ({sheet}) => { try { return !sheet?.cssRules.length; } catch { return true; } };
  const dress = () => { for (const one of document.querySelectorAll('link[rel=stylesheet]')) if (empty(one)) one.replaceWith(one.cloneNode()); };
  addEventListener('error', ({target}) => {
    if (target.matches?.(waited)) { note(); setTimeout(show, 1500); }
    if (target.matches?.('link[rel=stylesheet]')) setTimeout(dress, 3000);
  }, true);
  // Le navigateur attend la feuille avant de lancer ce script : si elle est déjà perdue, son échec est passé.
  setTimeout(dress, 3000);
  addEventListener('DOMContentLoaded', note);
  addEventListener('online', () => { if (document.querySelector('.rescue')) window.reopen().catch(() => {}); });
  // Un fichier qui n'arrive jamais ne signale rien : au bout de vingt secondes, la page propose aussi de réessayer.
  setTimeout(show, 20_000);
})();
