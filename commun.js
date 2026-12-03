/* Bivouac88 · script commun : thème clair / sombre, menu, pied de page, lien de don.
   À charger dans le <head>, sans "defer" : le thème s'applique avant l'affichage. */
(function () {
  'use strict';

  // ---- Adresse de l'API (Google Apps Script) : UNIQUE endroit à modifier ----
  // resume.html, etapes.html et stats.html la récupèrent via B88.API.
  // trace.html garde sa propre copie : elle ne charge pas commun.js (page
  // volontairement minimale, sans menu ni pied de page).
  var API_URL = 'https://script.google.com/macros/s/AKfycbyptX2-OXsxh8yXqk9Hi_ygvcxP1_4vD0AT-KzZPcTFzR9AfEKHbQnBvgi3Pvw5a-LL/exec';
  // ---- Lien de la cagnotte : UNIQUE endroit à modifier ----
  // Les liens <a data-don> de toutes les pages reçoivent cette adresse.
  var DON_URL = 'https://www.leetchi.com/fr/c/bivouac88-4670104';
  var DON_OK = DON_URL.indexOf('https://www.leetchi.com/') === 0;
  // Racine du site = dossier de commun.js (marche à la racine, dans bivouac88/,
  // dans bivouac88/peche/ et sur le site de test dans un sous-dossier).
  var dossier = document.currentScript ? new URL('.', document.currentScript.src).href : '';
  // Pages du projet Bivouac88
  var projet = dossier + 'bivouac88/';
  // Échappe le texte avant de l'insérer dans du HTML (à utiliser sur toute donnée venant d'une API)
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Un payload d'étapes reçu de l'API ressemble-t-il à ce qu'on attend ? (resume.html,
  // etapes.html, stats.html partagent exactement cette vérification avant de l'utiliser)
  function donneesValides(d) {
    return !!d && typeof d === 'object' && !d.erreur && !!d.totaux && Array.isArray(d.etapes);
  }
  // Formats de nombres français, partagés par resume.html/etapes.html/stats.html
  function fmt(n) { return Number(n || 0).toLocaleString('fr-FR'); }
  function fmtDec(n, d) {
    d = (d !== undefined) ? d : 1;
    return Number(n || 0).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  // Anime un nombre de 0 à sa valeur finale (ou l'affiche directement si
  // mouvement réduit). Partagé par resume.html/stats.html.
  function compteur(el, val, suffixe, duree) {
    var reduit = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduit || !el) { if (el) el.textContent = fmt(val) + (suffixe || ''); return; }
    var depart = null;
    function pas(horodatage) {
      if (!depart) depart = horodatage;
      var p = Math.min(1, (horodatage - depart) / (duree || 1100));
      var ease = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(Math.round(val * ease)) + (suffixe || '');
      if (p < 1) requestAnimationFrame(pas);
    }
    requestAnimationFrame(pas);
  }
  // Lit un temps écrit "5 h 42", "4 h 07", "4h30" ou "4:30" en minutes.
  // Partagé par resume.html/stats.html.
  function parseMinutes(str) {
    if (!str) return 0;
    var m = String(str).match(/(\d+)\s*(?:h|:)\s*(\d+)?/i);
    if (m) return (parseInt(m[1], 10) || 0) * 60 + (parseInt(m[2], 10) || 0);
    var num = parseFloat(str);
    return isNaN(num) ? 0 : Math.round(num * 60);
  }
  // Charge des données JSON avec cache local « stale-while-revalidate » : affiche
  // immédiatement la dernière version connue (si elle est valide), puis va chercher la
  // version à jour en tâche de fond et ne redessine que si le texte a changé. Partagé par
  // resume.html/etapes.html/stats.html, qui utilisent la MÊME clé de cache : naviguer de
  // l'une à l'autre profite déjà du cache rempli par la première page visitée.
  //   opts.cle           : clé localStorage
  //   opts.url           : URL à charger (texte, parsé en JSON ensuite)
  //   opts.valide(d)      : les données ont-elles la forme attendue ?
  //   opts.afficher(d, estCache) : appelé pour dessiner les données (une fois pour la
  //                         version en cache si elle existe, puis à nouveau pour la
  //                         version fraîche si le texte a changé)
  //   opts.messageErreur(affiche) : appelé si le chargement réseau échoue ; `affiche`
  //                         indique si une version en cache a pu être montrée malgré tout
  //   opts.sansDonnees()  : optionnel, appelé seulement si le réseau échoue ET qu'aucune
  //                         version en cache n'existait
  //   opts.verifTaille(txt) : optionnel, garde-fou appelé sur le texte brut avant de le
  //                         parser ; renvoyer false fait échouer le chargement comme une
  //                         erreur réseau (ex. résume.html refuse une réponse > 2 Mo)
  function chargerAvecCache(opts) {
    var affiche = null;
    try {
      var brut = localStorage.getItem(opts.cle);
      if (brut) {
        var c = JSON.parse(brut);
        if (opts.valide(c)) { opts.afficher(c, true); affiche = brut; }
      }
    } catch (e) { affiche = null; }

    fetch(opts.url)
      .then(function (r) { if (!r.ok) throw new Error('http'); return r.text(); })
      .then(function (txt) {
        if (opts.verifTaille && !opts.verifTaille(txt)) throw new Error('taille');
        var d = JSON.parse(txt);
        if (!opts.valide(d)) throw new Error('format');
        try { localStorage.setItem(opts.cle, txt); } catch (e) {}
        if (txt !== affiche) {
          // Une erreur ici vient de la page, pas du réseau : on la montre
          // dans la console au lieu de la cacher derrière « Données
          // indisponibles », qui ferait croire à un souci de connexion.
          try { opts.afficher(d, false); }
          catch (err) { if (window.console) console.error('[Bivouac88] Affichage impossible :', err); }
        }
      })
      .catch(function () {
        opts.messageErreur(!!affiche);
        if (!affiche && opts.sansDonnees) opts.sansDonnees();
      });
  }
  // Une carte posée au milieu d'une page ne doit pas voler le défilement :
  // la molette (ou un doigt sur téléphone) fait descendre la page. Un clic
  // ou un toucher sur la carte la « réveille » ; elle se rendort quand on
  // en sort. Pas pour les pages où la carte occupe tout l'écran.
  // Partagé par resume.html et peche/meteo.html.
  function carteCalme(map) {
    if (!map || !map.getContainer) return map;
    var el = map.getContainer();
    var tactile = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    var bulle = document.createElement('div');
    bulle.className = 'carte-calme-bulle';
    bulle.setAttribute('aria-hidden', 'true');
    bulle.textContent = tactile ? 'Touche la carte pour la déplacer' : 'Clique sur la carte pour zoomer';
    el.appendChild(bulle);
    var minuteur = null, eveillee = false;
    function montrer() {
      if (eveillee) return;
      bulle.classList.add('visible');
      clearTimeout(minuteur);
      minuteur = setTimeout(function () { bulle.classList.remove('visible'); }, 1400);
    }
    function dormir() {
      eveillee = false;
      map.scrollWheelZoom.disable();
      if (tactile && map.dragging) map.dragging.disable();
    }
    function reveiller() {
      if (eveillee) return;
      eveillee = true;
      bulle.classList.remove('visible');
      map.scrollWheelZoom.enable();
      if (map.dragging) map.dragging.enable();
    }
    dormir();
    el.addEventListener('wheel', montrer, { passive: true });
    el.addEventListener('touchmove', function (e) { if (e.touches && e.touches.length === 1) montrer(); }, { passive: true });
    map.on('click focus', reveiller);
    el.addEventListener('mouseleave', dormir);
    document.addEventListener('touchstart', function (e) { if (eveillee && !el.contains(e.target)) dormir(); }, { passive: true });
    return map;
  }
  // Crée un activateur de révélation au scroll pour les éléments .reveal : observe une
  // racine donnée et leur ajoute .in-vue dès qu'ils entrent dans la zone visible (ou
  // immédiatement si mouvement réduit / pas d'IntersectionObserver). L'activateur
  // retourné peut être appelé une seule fois sur tout le document (resume.html,
  // stats.html) ou réutilisé à chaque nouveau rendu (etapes.html, qui réaffiche sa
  // liste d'étapes au fur et à mesure que les données arrivent).
  // Partagé par resume.html/etapes.html/stats.html.
  function creerRevelateur(options) {
    var reduit = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var observateur = (!reduit && 'IntersectionObserver' in window)
      ? new IntersectionObserver(function (entrees) {
          entrees.forEach(function (ent) {
            if (ent.isIntersecting) { ent.target.classList.add('in-vue'); observateur.unobserve(ent.target); }
          });
        }, options || { threshold: .1 })
      : null;
    return function (racine) {
      var liste = (racine || document).querySelectorAll('.reveal');
      if (observateur) liste.forEach(function (el) { observateur.observe(el); });
      else liste.forEach(function (el) { el.classList.add('in-vue'); });
    };
  }
  // Émoji résumant des conditions météo, partagé par etapes.html/stats.html
  function iconeMeteo(conditions) {
    var c = (conditions && conditions[0]) || '';
    if (/dégagé/i.test(c)) return '☀️';
    if (/peu nuageux/i.test(c)) return '🌤️';
    if (/nuageux|couvert/i.test(c)) return '☁️';
    if (/orage/i.test(c)) return '⛈️';
    if (/neige/i.test(c)) return '❄️';
    if (/brouillard|brume/i.test(c)) return '🌫️';
    if (/pluie|averse/i.test(c)) return '🌧️';
    return '🌡️';
  }
function b88Cache(cle, fetcher, callback) {
  try {
    var brut = localStorage.getItem(cle);
    if (brut) callback(JSON.parse(brut), false);
  } catch (e) {}
  fetcher(function (data) {
    try { localStorage.setItem(cle, JSON.stringify(data)); } catch (e) {}
    callback(data, true);
  });
}
function b88Geo(conteneur, callback, forcer) {
   var CLE = 'b88-gps-choice';
  var DUREE = 30 * 24 * 60 * 60 * 1000;
  var choix = null;

  function memoriser(valeur) {
    try {
      localStorage.setItem(CLE, JSON.stringify({
        value: valeur,
        expires: Date.now() + DUREE
      }));
    } catch (e) {}
  }

  try {
    var sauvegarde = JSON.parse(localStorage.getItem(CLE));
    if (sauvegarde && sauvegarde.expires > Date.now()) {
      choix = sauvegarde.value === true;
    } else {
      localStorage.removeItem(CLE);
    }
  } catch (e) {}

  function obtenirPosition() {
    if (!navigator.geolocation) {
      callback(null);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      function (pos) {
        callback({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          accuracy: pos.coords.accuracy
        });
      },
      function () { callback(null); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }
// Si la personne a déjà accepté, le bouton sert simplement à
// récupérer sa position et à recentrer la carte.
if (choix === true) {
  obtenirPosition();
  return;
}
// Si elle avait refusé, le bouton lui permet de changer d'avis.
if (choix === false && !forcer) {
  callback(null);
  return;
}
if (!conteneur) {
  callback(null);
  return;
}
var panneau = document.createElement('section');
panneau.className = 'b88-geo-consent';
panneau.setAttribute('role', 'dialog');
panneau.setAttribute('aria-modal', 'true');
panneau.setAttribute('aria-labelledby', 'b88-geo-titre');

var fenetre = document.createElement('div');
fenetre.className = 'b88-geo-dialog';

var titre = document.createElement('h2');
titre.id = 'b88-geo-titre';
titre.textContent = 'Votre position';

var texte = document.createElement('p');
texte.textContent =
  'Pour personnaliser la carte et la météo, Bivouac88 peut utiliser votre position. ' +
  'Les coordonnées sont transmises à Open-Meteo pour les prévisions. ' +
  'OpenStreetMap peut déduire la zone affichée sur la carte. ' +
  'Bivouac88 ne reçoit ni ne conserve vos coordonnées. Votre choix est mémorisé 30 jours.';

var accepter = document.createElement('button');
accepter.type = 'button';
accepter.className = 'b88-geo-accepter';
accepter.textContent = 'Utiliser ma position';

var refuser = document.createElement('button');
refuser.type = 'button';
refuser.className = 'b88-geo-refuser';
refuser.textContent = 'Continuer sans GPS';

fenetre.appendChild(titre);
fenetre.appendChild(texte);
fenetre.appendChild(accepter);
fenetre.appendChild(refuser);
panneau.appendChild(fenetre);

document.body.appendChild(panneau);
accepter.focus();

  accepter.addEventListener('click', function () {
    memoriser(true);
    panneau.remove();
    obtenirPosition();
  });

  refuser.addEventListener('click', function () {
    memoriser(false);
    panneau.remove();
    callback(null);
  });
}

// Version du site : c'est la seule ligne à changer, elle s'affiche dans
// le pied de page de toutes les pages.
var VERSION = 'v1.1';

window.B88 = Object.freeze({
  API: API_URL,
  VERSION: VERSION,
  DON_URL: DON_URL,
  racine: dossier,
  projet: projet,
  esc: esc,
  cache: b88Cache,
  geo: b88Geo,
  donneesValides: donneesValides,
  fmt: fmt,
  fmtDec: fmtDec,
  iconeMeteo: iconeMeteo,
  compteur: compteur,
  parseMinutes: parseMinutes,
  creerRevelateur: creerRevelateur,
  chargerAvecCache: chargerAvecCache,
  carteCalme: carteCalme,
  // Bouton Partager : utilisé par l'en-tête commun et par le hub (index.html)
  partager: partager
});

   
// ---- Conserver le mode admin pendant la navigation interne ----
document.addEventListener('click', function (event) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) return;

  const lien = event.target.closest('a[href]');
  if (!lien || lien.hasAttribute('download')) return;
  if (lien.target && lien.target !== '_self') return;

  const paramsActuels = new URLSearchParams(window.location.search);

  if (paramsActuels.get('edit') !== 'bivouac88admin') return;

  let destination;

  try {
    destination = new URL(lien.href, window.location.href);
  } catch (error) {
    return;
  }

  // Ne transmettre le mode admin qu'aux pages du même site.
  if (destination.origin !== window.location.origin) return;

  destination.searchParams.set('edit', 'bivouac88admin');
  lien.href = destination.href;
}, true);

   
// ---- Bivouaciste : chargement des scènes publiques et admin ----
var b88Loader = document.createElement('script');
b88Loader.type = 'module';
b88Loader.src = dossier + 'assistant-bivouac88/js/admin-loader.js';
document.head.appendChild(b88Loader);
   
     // ---- Moteur de visite guidée indépendant ----
  var scriptTour = document.createElement('script');
  scriptTour.type = 'module';
  scriptTour.src = dossier + 'assistant-bivouac88/js/tour.js';
  document.head.appendChild(scriptTour);
var SOLEIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
var LUNE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt) n.textContent = txt;
    return n;
  }
  function lienDon(a) {
    if (!DON_OK) return;
    a.href = DON_URL;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }

  // ---- Bouton Partager (un seul code pour toutes les pages) ----
  function partager(btn) {
    var url = location.href;
    if (navigator.share) {
      navigator.share({ title: 'Bivouac88', url: url }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(function () {
        btn.textContent = 'Lien copié ✓';
        setTimeout(function () { btn.textContent = 'Partager'; }, 2000);
      }).catch(function () {});
    }
  }

  // ---- En-tête commun : logo, nom, Soutenir, Partager ----
  function construireEntete() {
var insta = /Instagram/.test(navigator.userAgent);
var marque = el('div', insta ? 'marque marque--insta' : 'marque');
     var logo = el('a', 'logo');
    logo.href = projet + 'resume.html';
    logo.setAttribute('aria-label', 'Bivouac88 · accueil');
    var img = document.createElement('img');
    img.src = dossier + 'images/apple-touch-icon.png';
    img.alt = '';
    img.width = 90;
    img.height = 90;
    var nom = el('span', null, 'Bivouac');
    nom.appendChild(el('em', null, '88'));
    logo.appendChild(img);
    logo.appendChild(nom);
    var don = el('a', 'btn-don', 'Soutenir');
    don.setAttribute('data-don', '');
    var part = el('button', 'btn-partage', 'Partager');
    part.type = 'button';
    part.title = 'Partager';
    part.addEventListener('click', function () { partager(part); });
    marque.appendChild(logo);
    marque.appendChild(el('small', null, "Tour d'Europe à vélo"));
    marque.appendChild(don);
    marque.appendChild(part);
    return marque;
  }

  function themeChoisi() {    try { return localStorage.getItem('theme'); } catch (e) { return null; }
  }
  function themeSysteme() {
    return (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark';
  }
  function themeActuel() {
    return document.documentElement.getAttribute('data-theme') || 'dark';
  }
  function majIcone() {
    var b = document.getElementById('btn-theme');
    if (b) b.innerHTML = (themeActuel() === 'light') ? LUNE : SOLEIL; // SVG constants, aucune donnée externe
  }
  function appliquer(theme, memoriser) {
    document.documentElement.setAttribute('data-theme', theme);
    if (memoriser) { try { localStorage.setItem('theme', theme); } catch (e) {} }
    majIcone();
    // Les pages qui ont une carte (index) peuvent définir cette fonction
    if (typeof window.mettreAJourMarqueursTheme === 'function') {
      window.mettreAJourMarqueursTheme(theme);
    }
  }

  // Appliqué tout de suite, avant l'affichage
document.documentElement.setAttribute('data-theme', themeChoisi() || themeSysteme());
if (/Instagram/.test(navigator.userAgent)) document.documentElement.classList.add('insta');
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('btn-theme');
    if (!b) { // une nouvelle page n'a pas besoin d'ajouter le bouton à la main
      b = el('button', 'bouton-theme');
      b.id = 'btn-theme';
      b.type = 'button';
      b.setAttribute('aria-label', 'Changer de thème');
      b.title = 'Thème';
      (document.querySelector('main') || document.body).prepend(b);
    }
    majIcone();
    b.onclick = function () { appliquer(themeActuel() === 'light' ? 'dark' : 'light', true); };
    // ---- En-tête commun (si la page contient <div id="entete-site">) ----
    var hote = document.getElementById('entete-site');
    if (hote) hote.replaceWith(construireEntete());
    // ---- Liens de don ----    
     document.querySelectorAll('a[data-don]').forEach(lienDon);
    // ---- Menu commun ----
   if (!document.querySelector('.menu-site') && document.body.dataset.page !== 'hub') {
   var PAGES = [
      { id: 'resume',    nom: 'Résumé',          url: 'resume.html' },
      { id: 'etapes',    nom: 'Étapes',          url: 'etapes.html' },
        { id: 'stats',     nom: 'Stats',           url: 'stats.html' },
        { id: 'journal',   nom: 'Journal de bord', url: 'journal.html' },
        { id: 'meteo',     nom: 'Météo & pêche',   url: 'peche/meteo.html' },
        { id: 'carte-poi', nom: "Points d'intérêt", url: 'carte-poi.html' }
      ];
      // Les liens partent toujours du dossier bivouac88/, d'où que l'on soit
      var segment = location.pathname.split('/').pop().replace(/\.html$/, '') || 'index';
      var nomCourant = 'Menu';
      var ul = el('ul', 'menu-site__liens');
      ul.id = 'menu-liens';
      PAGES.forEach(function (p) {
        // etape.html (une étape en grand) fait partie de la rubrique Étapes
        var actif = (p.id === segment) || (segment === 'etape' && p.id === 'etapes');
        if (actif) nomCourant = p.nom;
        var li = document.createElement('li');
        var a = document.createElement('a');
        a.href = projet + p.url;
        a.textContent = p.nom;
        if (actif) a.setAttribute('aria-current', 'page');
        li.appendChild(a);
        ul.appendChild(li);
      });

      var menuNav = el('nav', 'menu-site');
      menuNav.setAttribute('aria-label', 'Navigation principale');
      var barre = el('div', 'menu-site__barre');
      var burger = el('button', 'menu-site__burger');
      burger.type = 'button';
      burger.setAttribute('aria-label', 'Ouvrir le menu');
      burger.setAttribute('aria-expanded', 'false');
      burger.setAttribute('aria-controls', 'menu-liens');
      for (var i = 0; i < 3; i++) burger.appendChild(document.createElement('span'));
      barre.appendChild(el('span', 'menu-site__page', nomCourant));
      barre.appendChild(ul);
      barre.appendChild(burger);
      menuNav.appendChild(barre);
      document.body.insertBefore(menuNav, document.body.firstChild);

      var menuVoile = el('div', 'menu-voile');
      document.body.appendChild(menuVoile);

      function menuOuvrir(oui) {
        menuNav.classList.toggle('ouvert', oui);
        menuVoile.classList.toggle('visible', oui);
        burger.setAttribute('aria-expanded', oui ? 'true' : 'false');
        burger.setAttribute('aria-label', oui ? 'Fermer le menu' : 'Ouvrir le menu');
      }
      burger.addEventListener('click', function () {
        menuOuvrir(!menuNav.classList.contains('ouvert'));
      });
      menuVoile.addEventListener('click', function () { menuOuvrir(false); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') menuOuvrir(false);
      });
      window.addEventListener('resize', function () {
        if (window.innerWidth > 767) menuOuvrir(false);
      });

      // Petite ombre quand la page défile
      function menuDefile() { menuNav.classList.toggle('defile', window.scrollY > 8); }
      window.addEventListener('scroll', menuDefile, { passive: true });
      menuDefile();
    }

    // Pied de page commun (ajouté seulement s'il n'y en a pas déjà un dans la page)
    if (!document.querySelector('.pied')) {
      var f = el('footer', 'pied');
      
var home = el('a', null, 'Bivouac88');
home.href = projet + 'resume.html';

var marque = el('a');
marque.href = dossier + 'index.html';

var logo = document.createElement('img');
logo.src = dossier + 'images/lost_but_free.webp';
logo.alt = '';
logo.height = 20;
logo.loading = 'lazy';
logo.decoding = 'async';
logo.style.height = '20px';
logo.style.width = 'auto';
logo.style.verticalAlign = 'middle';

marque.appendChild(logo);
marque.appendChild(document.createTextNode(' Lost but Free'));

var don = el('a', null, 'Soutenir');
don.setAttribute('data-don', '');
lienDon(don);

f.appendChild(home);
f.appendChild(document.createTextNode(' · '));
f.appendChild(marque);
f.appendChild(document.createTextNode(' · '));
f.appendChild(don);

// Mention propre à une page
var credit = (document.querySelector('main') || document.body).getAttribute('data-credit');
if (credit) {
  f.appendChild(document.createElement('br'));
  f.appendChild(document.createTextNode(credit));
}

f.appendChild(document.createElement('br'));
f.appendChild(document.createTextNode('Made with ♥ by Tito'));

// Numéro de version, discret, dans le coin du pied de page
var version = el('span', 'pied-version', VERSION);
version.title = 'Version du site';
f.appendChild(version);

      (document.querySelector('main') || document.body).appendChild(f);
    }

    // ---- Lien d'évitement : première tabulation d'une page ----
    // Posé en dernier, et en tête du <body>, pour passer devant le menu
    // commun qui s'insère lui aussi au début de la page. Il n'est visible
    // qu'au clavier : sans lui, il faut traverser tout le menu avant
    // d'atteindre le contenu.
    var principal = document.querySelector('main');
    if (principal && !document.querySelector('.saut-contenu')) {
      if (!principal.id) principal.id = 'contenu';
      if (!principal.hasAttribute('tabindex')) principal.setAttribute('tabindex', '-1');
      var saut = el('a', 'saut-contenu', 'Aller au contenu');
      saut.href = '#' + principal.id;
      document.body.insertBefore(saut, document.body.firstChild);
    }
  });
  // ---- Apparition douce au scroll ----
  document.addEventListener('DOMContentLoaded', function () {
    if (!('IntersectionObserver' in window)) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // .carte-record et .hero ne correspondent plus à rien dans le HTML actuel
    // (classes renommées lors d'une refonte) ; #journal > .etape a été retiré
    // d'ici car ces éléments portent déjà .reveal sur etapes.html et sont gérés
    // par B88.creerRevelateur — les observer aussi ici les faisait apparaître
    // deux fois, par deux mécanismes différents.
    var CIBLES = '.stat-boite, .stat-secondaire, .carte-stat, .graphique';
    var obs = new IntersectionObserver(function (liste) {
      liste.forEach(function (it) {
        if (!it.isIntersecting) return;
        it.target.classList.add('vu');
        obs.unobserve(it.target);
      });
    }, { threshold: 0.08 });
    function preparer() {
      document.querySelectorAll(CIBLES).forEach(function (n) {
        if (n.classList.contains('revele')) return;
        n.classList.add('revele');
        obs.observe(n);
      });
    }
    preparer();
    // Les cartes créées plus tard par les pages (après chargement des données) sont prises en compte
    var zone = document.querySelector('main') || document.body;
    new MutationObserver(preparer).observe(zone, { childList: true, subtree: true });
  });
  // Suit le thème du système tant que la personne n'a rien choisi
  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', function (e) {
      if (!themeChoisi()) appliquer(e.matches ? 'light' : 'dark', false);
    });
  }
})();

// ---- Hors ligne ----
// Le service worker (sw.js, à la racine) garde une copie des pages, des
// bibliothèques et des dernières données reçues : le site s'ouvre même
// sans réseau. Une pastille discrète prévient qu'on lit des données en cache.
(function () {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register((window.B88 && B88.racine || '') + 'sw.js').catch(function () {});
    });
  }
  var pastille = null;
  function etat() {
    var hors = navigator.onLine === false;
    document.documentElement.classList.toggle('hors-ligne', hors);
    if (hors && !pastille && document.body) {
      pastille = document.createElement('div');
      pastille.className = 'b88-hors-ligne';
      pastille.setAttribute('role', 'status');
      pastille.textContent = 'Hors ligne · dernières données connues';
      document.body.appendChild(pastille);
    }
    if (pastille) pastille.hidden = !hors;
  }
  window.addEventListener('online', etat);
  window.addEventListener('offline', etat);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', etat);
  else etat();
})();
