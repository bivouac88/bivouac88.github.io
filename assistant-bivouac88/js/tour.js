
/*
 * BIVOUAC88 — Moteur de visite guidée
 * Indépendant de l'assistant flottant.
 *
 * Une visite par page, courte (3 à 5 étapes), et enchaînable : à la fin
 * d'une visite, le bouton propose de continuer sur la page suivante.
 * Celui qui veut tout voir fait le tour complet, les autres s'arrêtent.
 *
 * Pour ajouter ou modifier une visite : le tableau VISITES ci-dessous,
 * rien d'autre. Une étape dont la cible n'existe pas (ou n'est pas
 * visible) est automatiquement sautée.
 *
 * ATTENTION — resume.html : ses 9 étapes sont liées aux scènes de Niamh,
 * qui écoute des signaux nommés « b88:1sur9 » … « b88:9sur9 ». Changer
 * leur nombre ou leur ordre casse ses scènes.
 */

(function () {
  'use strict';

  if (window.B88Tour) return;
  // Page affichée dans l'Atelier de Niamh : pas de visite guidée.
  if (new URLSearchParams(location.search).get('atelier') === '1' && window.parent !== window) return;

  var PAGE = location.pathname.split('/').pop() || 'index.html';
  var PARAM_RELANCE = new URLSearchParams(location.search).get('visite');
  // Chemin relatif vers la racine du site (utile depuis peche/)
  var RACINE = (window.B88 && window.B88.racine) || '';

  // ---- Les visites, page par page ----
  var VISITES = {

    'index.html': {
      suivante: { url: 'bivouac88/resume.html', nom: 'Résumé' },
      etapes: [
        {
          target: '.hub-hero',
          title: 'Bienvenue chez Lost but Free',
          text: 'Lost but Free, c’est l’état d’esprit : partir, avancer, et voir ce qui vient. Bivouac88 en est le premier projet.'
        },
        {
          target: '.hub-direct',
          title: 'Le voyage en direct',
          text: 'Ces chiffres se mettent à jour tout seuls au fil de la route : kilomètres parcourus, étapes faites, et la prochaine destination.'
        },
        {
          target: '.hub-cards',
          title: 'Les trois entrées',
          text: 'Trois portes vers le voyage : le parcours en direct, le détail de chaque étape, et le journal de bord au quotidien.'
        },
        {
          target: '#suite',
          title: 'Ce qui viendra après',
          text: 'Le voyage durera des années et d’autres projets naîtront en chemin. Ils apparaîtront ici quand ils existeront vraiment.'
        }
      ]
    },

    // 9 étapes — ne pas en changer le nombre ni l'ordre (scènes de Niamh)
    'resume.html': {
      suivante: { url: 'bivouac88/etapes.html', nom: 'Étapes' },
      etapes: [
    {
      title: 'Bonjour et bienvenue !',
      text: 'Bienvenue sur Bivouac88 ! Je vais te présenter les différentes parties du projet et les informations disponibles sur ce tour d’Europe à vélo.'
    },
    {
      target: '#compte',
      title: 'Le compte à rebours',
      text: 'Ce compteur indique le temps restant avant le départ. Une fois le voyage commencé, cette partie pourra évoluer avec le projet.'
    },
    {
      target: '#bloc-prochaine',
      title: 'La prochaine étape',
      text: 'Cette carte présente l’étape en cours ou la prochaine étape prévue, avec les informations essentielles pour suivre le parcours.'
    },
    {
      target: '.hero-stats-rangee',
      title: 'Les chiffres du voyage',
      text: 'Ces quatre indicateurs permettent de suivre rapidement les étapes réalisées, les kilomètres parcourus, la distance restante et le dénivelé.'
    },
    {
      targets: ['.zone-carte-etapes', '#journal'],
      title: 'La carte et les étapes',
      text: 'La carte permet de visualiser le parcours. À côté, retrouve la liste des étapes et les informations associées à chaque journée de route.'
    },
    {
      target: '.stats-secondaires',
      title: 'Les statistiques détaillées',
      text: 'Retrouve ici des informations complémentaires : distance moyenne, plus longue étape, plus gros dénivelé et temps passé sur la route.'
    },
    {
      target: '.menu-site',
      title: 'La navigation',
      text: 'Le menu permet de parcourir les différentes rubriques : résumé, étapes, statistiques, journal de bord, météo et pêche, ainsi que les points d’intérêt.'
    },
    {
      targets: ['.btn-don', '.btn-partage'],
      title: 'Soutenir et partager',
      text: 'Tu peux soutenir le projet ou partager facilement le site autour de toi. Chaque partage aide à faire connaître l’aventure.'
    },
    {
      title: 'Voilà, tu connais le chemin !',
      text: 'Tu peux maintenant explorer librement le site. Les informations évolueront au fil du voyage. Merci de suivre l’aventure Bivouac88 !'
    }
  ]
    },

    'etapes.html': {
      suivante: { url: 'bivouac88/stats.html', nom: 'Stats' },
      etapes: [
        {
          target: '#recap-piste',
          title: 'Où en est le voyage',
          text: 'En haut, l’avancement du parcours d’un coup d’œil : le nombre d’étapes déjà parcourues sur le total prévu.'
        },
        {
          target: '#journal .etape',
          title: 'Une carte par journée',
          text: 'Chaque carte est une journée de route : le trajet, les kilomètres, le dénivelé, la météo du jour et quelques mots écrits le soir.'
        },
        {
          targets: ['.bouton-plus', '.mystere'],
          title: 'Les étapes à venir restent secrètes',
          text: 'Ce bouton déroule toute la liste. Par sécurité, seules les étapes déjà faites sont dévoilées, plus la toute prochaine : la suite du trajet n’est publiée qu’une fois parcourue.'
        },
        {
          target: '.comment-form',
          title: 'Laisser un mot',
          text: 'Un encouragement, un conseil, un bon coin à connaître : tu peux réagir sous chaque étape. Ça fait toujours plaisir à lire le soir.'
        }
      ]
    },

    'stats.html': {
      suivante: { url: 'bivouac88/journal.html', nom: 'Journal de bord' },
      etapes: [
        {
          target: '#hero-stats',
          title: 'Le voyage en chiffres',
          text: 'Les kilomètres avalés, l’avancement, le dénivelé cumulé, et des comparaisons pour se rendre compte de ce que ça représente.'
        },
        {
          target: '#rail-records',
          title: 'Les étapes qui marquent',
          text: 'La plus longue journée, le plus gros dénivelé, la meilleure moyenne : les records du voyage, mis à jour au fil de la route.'
        },
        {
          target: '#rythme',
          title: 'Le rythme du voyage',
          text: 'Chaque case est une étape, et sa largeur dépend des kilomètres. Le repère montre où en est le voyage aujourd’hui.'
        },
        {
          target: '#section-meteo',
          title: 'La météo rencontrée',
          text: 'Le temps qu’il a vraiment fait sur la route : le jour le plus chaud, le plus froid, la pluie reçue et les rafales encaissées.'
        }
      ]
    },

    // Journal : visite sans Niamh (elle ne se charge pas sur cette page)
    'journal.html': {
      suivante: { url: 'bivouac88/peche/meteo.html', nom: 'Météo & pêche' },
      etapes: [
        {
          target: '[data-niamh="banniere"]',
          title: 'Le journal de bord',
          text: 'Le carnet du voyage : les préparatifs, la route et les coulisses, racontés au fil des jours.'
        },
        {
          target: '[data-niamh="carnet"]',
          title: 'Un vrai carnet',
          text: 'Ouvre le carnet et tourne les pages comme un livre papier : textes, photos et tampons des étapes.'
        }
      ]
    },

    'carte-poi.html': {
      suivante: null,
      etapes: [
        {
          target: '#carte',
          title: 'La carte des points utiles',
          text: 'Des dizaines de milliers de lieux repérés le long du parcours : eau potable, toilettes, abris, réparateurs, commerces et bons coins.'
        },
        {
          target: '#panneau',
          title: 'Filtrer et chercher',
          text: 'Ce panneau trie les lieux par catégorie et permet de chercher un endroit précis. Sur téléphone il démarre replié pour laisser la carte respirer : touche la flèche pour l’ouvrir.'
        },
        {
          targets: ['.btn-plein'],
          title: 'Plein écran et repérage',
          text: 'La carte peut passer en plein écran, et « Vous êtes ici » la recentre sur ta position si tu l’autorises.'
        }
      ]
    },

    'meteo.html': {
      suivante: { url: 'bivouac88/carte-poi.html', nom: 'Points d’intérêt' },
      etapes: [
        {
          target: '.onglets',
          title: 'Deux onglets',
          text: 'Météo : le temps qu’il fait et si ça mord. Points d’eau : la carte et la liste des lacs et étangs autour, pour savoir où aller.'
        },
        {
          target: '.hero-meteo',
          title: 'Le temps qu’il fait',
          text: 'La météo en direct là où se trouve le voyage, ou près de toi si tu autorises ta position. Vent, pluie, rafales et lever du soleil.'
        },
        {
          target: '#hero-peche',
          title: 'Le module pêche',
          text: 'Le module pêche : choisis l’espèce visée pour avoir sa note du moment, calculée d’après la météo et la température de l’eau estimée, avec les meilleurs créneaux et les règles du coin.'
        },
        {
          target: '#poissons-mois',
          title: 'Les poissons du mois',
          text: 'Les espèces en saison au mois en cours. C’est indicatif : les règles de pêche du coin priment toujours.'
        }
      ]
    }
  };

  var config = VISITES[PAGE] || null;
  var etapes = config ? config.etapes : [];
  var CLE = 'b88-visite-' + PAGE.replace(/\.html$/, '') + '-v1';

  function dejaVue() {
    try { return localStorage.getItem(CLE) === '1'; } catch (e) { return false; }
  }

  var index = 0;
  var actif = false;
  var overlay = null;
  var carte = null;
  var cibles = [];
  var observateur = null;
  var attente = null;

  // État partagé avec scene-reader.js.
  // Il reste disponible même si le moteur de scènes se charge plus tard.
  var etatVisite = window.B88TourState = {
    active: false,
    step: null,
    generation: 0
  };

  function publierEtatVisite(step) {
    etatVisite.active = actif;
    etatVisite.step = step || null;
    etatVisite.generation++;

    if (step) {
      document.dispatchEvent(new CustomEvent(step));

      // Signal générique pour Niamh automatique (scene-reader.js) : elle
      // se place seule près des blocs présentés quand aucune scène
      // enregistrée n'écoute « step ».
      // Gardé dans l'état : si Niamh se charge après le début de la
      // visite, scene-reader.js rejoue ce signal.
      etatVisite.detail = {
        nom: step,
        index: index,
        total: etapes.length,
        cibles: cibles.slice(),
        carte: carte
      };

      document.dispatchEvent(new CustomEvent('b88:visite-etape', {
        detail: etatVisite.detail
      }));
    }
  }

  // Attend que le défilement soit réellement terminé avant
  // de déclencher la pose de Niamh.
  function attendreFinDefilement(generation, callback) {
    var dernierScroll = Date.now();
    var termine = false;
    var delai = null;
    var limite = null;

    function nettoyer() {
      clearTimeout(delai);
      clearTimeout(limite);
      window.removeEventListener('scroll', auDefilement);
    }

    function finaliser() {
      if (termine) return;
      termine = true;
      nettoyer();

      if (actif && generation === etatVisite.generation) {
        callback();
      }
    }

    function verifier() {
      if (!actif || generation !== etatVisite.generation) {
        nettoyer();
        return;
      }

      if (Date.now() - dernierScroll >= 140) {
        finaliser();
      } else {
        delai = setTimeout(verifier, 50);
      }
    }

    function auDefilement() {
      dernierScroll = Date.now();
      clearTimeout(delai);
      delai = setTimeout(verifier, 150);
    }

    window.addEventListener('scroll', auDefilement, { passive: true });

    // Sécurité si aucun événement scroll n'est émis.
    delai = setTimeout(verifier, 160);
    limite = setTimeout(finaliser, 2500);
  }

  function injecterStyle() {
    if (document.getElementById('b88-tour-style')) return;

    var style = document.createElement('style');
    style.id = 'b88-tour-style';
    style.textContent = `
      /* Le voile n'est jamais posé par-dessus la cible : il est découpé en
         quatre panneaux autour d'elle (haut, bas, gauche, droite). Un
         simple z-index ne suffisait pas, car un parent qui crée un
         contexte d'empilement (transform, filter, position) enferme la
         cible sous le voile : les zones encadrées restaient sombres. */
      .b88-tour-overlay {
        position: fixed;
        inset: 0;
        z-index: 10000;
        pointer-events: none;
      }
      .b88-tour-panneau {
        position: fixed;
        background: rgba(0,0,0,.72);
      }
      .b88-tour-highlight {
        outline: 3px solid #e58e26 !important;
        outline-offset: 4px;
        border-radius: 5px;
        box-shadow: 0 0 25px rgba(229,142,38,.5) !important;
      }
      .b88-tour-card {
        position: fixed;
        z-index: 10003;
        left: 50%;
        bottom: 25px;
        transform: translateX(-50%);
        width: min(520px, calc(100vw - 30px));
        max-height: calc(100vh - 50px);
        overflow-y: auto;
        padding: 22px;
        border-radius: 13px;
        background: #201d18;
        color: #eee;
        box-shadow: 0 10px 40px rgba(0,0,0,.5);
        font-family: Arial, Helvetica, sans-serif;
        pointer-events: auto;
      }
      .b88-tour-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .b88-tour-label {
        color: #e58e26;
        font-size: 10px;
        font-weight: bold;
        letter-spacing: 2px;
      }
      .b88-tour-close {
        border: 0;
        background: transparent;
        color: #fff;
        font-size: 25px;
        cursor: pointer;
      }
      .b88-tour-counter {
        margin-top: 16px;
        color: #e58e26;
        font-size: 11px;
      }
      .b88-tour-title {
        margin: 8px 0;
        color: #fff;
        font-size: 21px;
      }
      .b88-tour-description {
        margin: 0;
        color: #ccc;
        font-size: 14px;
        line-height: 1.6;
      }
      .b88-tour-controls {
        margin-top: 22px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
      }
      .b88-tour-controls > div {
        display: flex;
        gap: 8px;
      }
      .b88-tour-controls button {
        padding: 9px 13px;
        border: 1px solid #51483b;
        border-radius: 5px;
        background: #302a22;
        color: #fff;
        font-size: 12px;
        cursor: pointer;
      }
      .b88-tour-controls .b88-tour-next {
        background: #e58e26;
        border-color: #e58e26;
        color: #12100e;
        font-weight: bold;
      }
      .b88-tour-controls button:disabled {
        opacity: .35;
        cursor: default;
      }
      .b88-tour-controls button:hover:not(:disabled) {
        filter: brightness(1.15);
      }
        .b88-tour-launch {
        position: fixed;
        left: 20px;
        bottom: 20px;
        z-index: 9999;
        padding: 11px 16px;
        border: 1px solid #e58e26;
        border-radius: 8px;
        background: #201d18;
        color: #e58e26;
        font-size: 13px;
        font-weight: bold;
        cursor: pointer;
        box-shadow: 0 4px 15px rgba(0,0,0,.35);
      }
      .b88-tour-launch:hover {
        background: #e58e26;
        color: #12100e;
      }
      /* Téléphone : bouton plus discret, au-dessus de la barre système */
      @media (max-width: 767px) {
        .b88-tour-launch {
          left: 12px;
          bottom: calc(12px + env(safe-area-inset-bottom, 0px));
          padding: 8px 12px;
          font-size: 12px;
        }
      }
      @media (max-width: 480px) {
        .b88-tour-card {
          bottom: 12px;
          padding: 17px;
        }
        .b88-tour-controls {
          align-items: flex-end;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function poser(element, gauche, haut, largeur, hauteur) {
    element.style.left = Math.max(0, gauche) + 'px';
    element.style.top = Math.max(0, haut) + 'px';
    element.style.width = Math.max(0, largeur) + 'px';
    element.style.height = Math.max(0, hauteur) + 'px';
  }

  // Replace les quatre panneaux du voile autour des cibles de l'étape.
  // Rien n'est jamais dessiné par-dessus elles : elles restent nettes.
  function majTrou() {
    if (!overlay) return;

    var p = overlay.children;
    var L = window.innerWidth;
    var H = window.innerHeight;
    var trou = null;

    cibles.forEach(function (element) {
      var b = element.getBoundingClientRect();
      if (!b.width || !b.height) return;

      if (!trou) {
        trou = { haut: b.top, gauche: b.left, droite: b.right, bas: b.bottom };
      } else {
        trou.haut = Math.min(trou.haut, b.top);
        trou.gauche = Math.min(trou.gauche, b.left);
        trou.droite = Math.max(trou.droite, b.right);
        trou.bas = Math.max(trou.bas, b.bottom);
      }
    });

    if (!trou) {
      // Étape sans cible : le voile couvre tout l'écran.
      poser(p[0], 0, 0, L, H);
      poser(p[1], 0, 0, 0, 0);
      poser(p[2], 0, 0, 0, 0);
      poser(p[3], 0, 0, 0, 0);
      return;
    }

    // Marge : le contour fait 3 px avec 4 px de décalage.
    var m = 9;
    var haut = Math.max(0, trou.haut - m);
    var bas = Math.min(H, trou.bas + m);
    var gauche = Math.max(0, trou.gauche - m);
    var droite = Math.min(L, trou.droite + m);

    poser(p[0], 0, 0, L, haut);                        // au-dessus
    poser(p[1], 0, bas, L, H - bas);                   // en dessous
    poser(p[2], 0, haut, gauche, bas - haut);          // à gauche
    poser(p[3], droite, haut, L - droite, bas - haut); // à droite
  }

  var trouDemande = false;

  function replacerTrou() {
    if (!actif || trouDemande) return;
    trouDemande = true;
    requestAnimationFrame(function () {
      trouDemande = false;
      majTrou();
    });
  }

  function nettoyerCibles() {
    cibles.forEach(function (element) {
      element.classList.remove('b88-tour-highlight');
    });
    cibles = [];
  }

  function terminer(memoriser) {
    actif = false;

    // Invalide tous les déclenchements différés d'une ancienne étape.
    publierEtatVisite(null);

    // Informe scene-reader.js que la visite est terminée.
    document.dispatchEvent(new CustomEvent('b88:tour-end'));
    document.removeEventListener('keydown', toucheClavier);
    window.removeEventListener('scroll', replacerTrou);
    window.removeEventListener('resize', replacerTrou);

    if (observateur) {
      observateur.disconnect();
      observateur = null;
    }

    if (attente) {
      clearTimeout(attente);
      attente = null;
    }

    nettoyerCibles();

    if (overlay) {
      overlay.remove();
      overlay = null;
    }

    if (carte) {
      carte.remove();
      carte = null;
    }

    if (memoriser) {
      try {
        localStorage.setItem(CLE, '1');
      } catch (e) {}
    }
  }

  function creerPanneau() {
    overlay = document.createElement('div');
    overlay.className = 'b88-tour-overlay';

    // Quatre panneaux : haut, bas, gauche, droite. Le trou entre eux
    // laisse la zone mise en avant en pleine lumière.
    for (var n = 0; n < 4; n++) {
      var panneau = document.createElement('div');
      panneau.className = 'b88-tour-panneau';
      overlay.appendChild(panneau);
    }

    carte = document.createElement('div');
    carte.className = 'b88-tour-card';
    carte.setAttribute('role', 'dialog');
    carte.setAttribute('aria-modal', 'true');
    carte.setAttribute('aria-label', 'Visite guidée Bivouac88');

    carte.innerHTML = `
      <div class="b88-tour-top">
        <span class="b88-tour-label">VISITE GUIDÉE</span>
        <button class="b88-tour-close" type="button"
                aria-label="Quitter la visite">×</button>
      </div>
      <div class="b88-tour-counter"></div>
      <h3 class="b88-tour-title"></h3>
      <p class="b88-tour-description"></p>
      <div class="b88-tour-controls">
        <button class="b88-tour-skip" type="button">Quitter</button>
        <div>
          <button class="b88-tour-previous" type="button">← Retour</button>
          <button class="b88-tour-next" type="button">Suivant →</button>
        </div>
      </div>
    `;

// Posés sur <body> et non dans <main> : à l'intérieur de la page, un
    // bloc mis en avant peut passer devant la carte de la visite et rendre
    // le bouton « Suivant » impossible à toucher (vu sur petit écran).
    document.body.appendChild(overlay);
    document.body.appendChild(carte);

    carte.querySelector('.b88-tour-close')
      .addEventListener('click', function () {
        terminer(false);
      });

    carte.querySelector('.b88-tour-skip')
      .addEventListener('click', function () {
        terminer(false);
      });

    carte.querySelector('.b88-tour-previous')
      .addEventListener('click', precedent);

    carte.querySelector('.b88-tour-next')
      .addEventListener('click', suivant);

    document.addEventListener('keydown', toucheClavier);
  }

  function toucheClavier(event) {
    if (!actif) return;

    if (event.key === 'Escape') {
      document.removeEventListener('keydown', toucheClavier);
      terminer(false);
    }
  }

  function trouverCibles(etape) {
    var selecteurs = etape.targets || (etape.target ? [etape.target] : []);

    return selecteurs.map(function (selecteur) {
      return document.querySelector(selecteur);
    }).filter(function (element) {
      if (!element) return false;

      var style = getComputedStyle(element);
      return style.display !== 'none' &&
             style.visibility !== 'hidden' &&
             element.getBoundingClientRect().width > 0;
    });
  }

  function afficherEtape() {
    if (!actif || !carte) return;

    // Invalide le déclenchement éventuel de l'étape précédente.
    publierEtatVisite(null);
    var generation = etatVisite.generation;

    nettoyerCibles();

    var etape = etapes[index];

    if (!etape) {
      // Tout a été sauté (page pas encore prête) : on ne mémorise rien
      terminer(index > 0 && cibles.length > 0);
      return;
    }

    var trouvees = trouverCibles(etape);

    // Une étape avec cible est ignorée si son élément n'existe pas
    // ou n'est pas visible.
    if ((etape.target || etape.targets) && !trouvees.length) {
      index++;
      afficherEtape();
      return;
    }

    cibles = trouvees;

    cibles.forEach(function (element) {
      element.classList.add('b88-tour-highlight');
    });

    if (cibles.length) {
      cibles[0].scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Le trou suit la cible : tout de suite, puis à la fin du défilement.
    majTrou();

    carte.querySelector('.b88-tour-counter').textContent =
      (index + 1) + ' / ' + etapes.length;

    carte.querySelector('.b88-tour-title').textContent = etape.title;
    carte.querySelector('.b88-tour-description').textContent = etape.text;

    carte.querySelector('.b88-tour-previous').disabled = index === 0;

    var dernier = prochaineVisible(index) < 0;
    carte.querySelector('.b88-tour-next').textContent = !dernier
      ? 'Suivant →'
      : (config && config.suivante ? 'Continuer sur ' + config.suivante.nom + ' →' : 'Terminer');

    // La scène de Niamh ne démarre qu'une fois le défilement terminé.
    attendreFinDefilement(generation, function () {
      // Sur resume.html, etapes.length vaut 9 : les signaux restent
      // « b88:1sur9 » … « b88:9sur9 », ceux qu'attendent les scènes de Niamh.
      majTrou();
      publierEtatVisite('b88:' + (index + 1) + 'sur' + etapes.length);
    });
  }

  // Prochaine étape affichable après i (son bloc existe et se voit), ou -1.
  // Sert à savoir si l'étape en cours est vraiment la dernière : un bloc
  // caché (ex. météo des stats avant la première étape faite) ne doit pas
  // arrêter la visite au lieu de passer à la page suivante.
  function prochaineVisible(i) {
    for (var j = i + 1; j < etapes.length; j++) {
      var e = etapes[j];
      if (!(e.target || e.targets) || trouverCibles(e).length) return j;
    }
    return -1;
  }

  function suivant() {
    if (!actif) return;

    var prochaine = prochaineVisible(index);
    if (prochaine >= 0) {
      index = prochaine;
      afficherEtape();
      return;
    }

    document.removeEventListener('keydown', toucheClavier);
    terminer(true);

    // Fin de la visite de cette page : une scène de Niamh peut s'y
    // accrocher (déclencheur « événement », nom « b88:visite-fin »).
    // Sur une page qui enchaîne, la navigation suit aussitôt : une scène
    // de fin n'a de sens que sur la dernière page de la chaîne.
    document.dispatchEvent(new CustomEvent('b88:visite-fin'));

    // Enchaînement : on reprend la visite sur la page suivante
    if (config && config.suivante) {
      location.href = RACINE + config.suivante.url + '?visite=1';
    }
  }

  function precedent() {
    if (!actif || index <= 0) return;
    index--;
    afficherEtape();
  }

  // Arrivée depuis la page précédente : la page vient d'être chargée et
  // certains blocs (carte, graphiques) n'ont pas encore leur taille. Lancer
  // la visite tout de suite ferait sauter les étapes faute de cible visible.
  function demarrerQuandPret() {
    var premiere = etapes[0];
    var attendCible = !!(premiere && (premiere.target || premiere.targets));

    function essayer(restants) {
      if (!attendCible || restants <= 0 || trouverCibles(premiere).length) {
        demarrer();
        return;
      }
      setTimeout(function () { essayer(restants - 1); }, 250);
    }

    if (document.readyState === 'complete') essayer(16);
    else window.addEventListener('load', function () { essayer(16); }, { once: true });
  }

  function demarrer() {
    if (!etapes.length) return false;

    if (actif) terminer(false);

    injecterStyle();

    index = 0;
    actif = true;

    // Informe immédiatement scene-reader.js que la visite commence.
    publierEtatVisite(null);
    document.dispatchEvent(new CustomEvent('b88:tour-start'));

    creerPanneau();

    window.addEventListener('scroll', replacerTrou, { passive: true });
    window.addEventListener('resize', replacerTrou);

    afficherEtape();

    return true;
  }

  // Permet à dialogue.js de lancer le moteur canonique de la visite.
  document.addEventListener('b88:start-tour', function () {
    demarrer();
  });
  
function initialiser() {
    if (!etapes.length) return;

    // Arrivée depuis la page précédente : la visite reprend toute seule
    if (PARAM_RELANCE === '1') {
      demarrerQuandPret();
      // L'adresse est nettoyée : un rafraîchissement ne relance pas la visite
      try {
        var propre = location.pathname + location.hash;
        history.replaceState(null, '', propre);
      } catch (e) {}
      return;
    }

    // L'accueil a déjà son propre bouton « Visite guidée » dans la page
    if (PAGE === 'index.html') return;

    injecterStyle();
    if (document.getElementById('b88-tour-launch')) return;

    var bouton = document.createElement('button');
    bouton.id = 'b88-tour-launch';
    bouton.className = 'b88-tour-launch';
    bouton.type = 'button';
    bouton.textContent = dejaVue() ? '▶ Revoir la visite' : '▶ Visite guidée';

    bouton.addEventListener('click', function () { demarrer(); });

    document.body.appendChild(bouton);
  }

  window.B88Tour = {
    start: demarrer,
    stop: function () {
      document.removeEventListener('keydown', toucheClavier);
      terminer(false);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialiser);
  } else {
    initialiser();
  }

})();
