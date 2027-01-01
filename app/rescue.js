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
    text.textContent = 'La page n’est pas arrivée en entier : le réseau est faible, ou coupé.';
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
  // Un fichier perdu se signale tout de suite. Un fichier qui n'arrive jamais ne dit rien : au bout de vingt secondes, la page propose aussi de réessayer.
  addEventListener('error', event => { if (event.target.matches?.(waited)) { note(); setTimeout(show, 1500); } }, true);
  addEventListener('DOMContentLoaded', note);
  addEventListener('online', () => { if (document.querySelector('.rescue')) window.reopen().catch(() => {}); });
  setTimeout(show, 20_000);
})();
