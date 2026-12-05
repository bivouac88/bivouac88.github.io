# Lost but Free — Bivouac88

**👉 Le site : [lostbutfree.github.io](https://lostbutfree.github.io/)**

Site du voyage à vélo à travers l'Europe : carnet de route, statistiques, carte,
points d'intérêt, météo/pêche. Pages statiques (HTML/CSS/JS, sans framework),
données servies par une API Google Apps Script.

**Développement puis production.** Toute modification se fait d'abord sur le
dépôt de développement, puis passe en production sur `lostbutfree.github.io`
par une demande de fusion, jamais en écrivant directement là-bas.

## Règle de sécurité — à respecter sur toute nouvelle page

Le voyage est en cours : seules les étapes déjà faites, plus la toute
prochaine, ont le droit d'apparaître en clair (ville, km, dénivelé, tracé GPX,
marqueur sur la carte). Toute étape au-delà doit être « secrète » : aucune
vraie donnée ne doit être accessible, même via l'inspecteur du navigateur ou
un clic/survol direct — un masquage purement visuel (CSS `display:none`) ne
suffit pas.

Le serveur filtre déjà (voir « Données »), mais chaque page garde son
propre masquage : les deux verrous restent.

Référence correcte à suivre : `etapes.html`, qui construit pour chaque étape
secrète une case générique (« Destination tenue secrète ») sans jamais lire
les champs réels, et sans aucun écouteur de clic. Le motif visuel partagé est
dans `style.css` (`.mystere`, `.mystere-contenu`, `.mystere-sceau`,
`.mystere-sous`). `resume.html` et `stats.html` suivent le même principe via
un helper `visible(e)`/`premierAVenir` (stats.html) ou `estSecrete`
(resume.html).

## Pages

| Page | Rôle |
|---|---|
| `index.html` | Accueil public |
| `resume.html` | Tableau de bord du voyage (carte, stats clés, journal résumé) |
| `etapes.html` | Journal complet, étape par étape |
| `stats.html` | Statistiques et records du parcours |
| `carte-poi.html` | Carte des points d'intérêt (POI) |
| `peche/meteo.html` | Météo + indice pêche |
| `trace.html` | Visualiseur GPX minimal, embarquable (pas de menu/pied de page) |
| `journal.html` | Journal narratif, présenté comme un carnet qui se feuillette |

Toutes les pages sauf `trace.html` chargent `commun.js` et `style.css`.

## Infrastructure partagée

- **`style.css`** : variables de thème (clair/sombre), styles communs à
  plusieurs pages (cartes « étape secrète », animation de révélation au
  scroll, etc.). Si un style existe à l'identique sur 2+ pages, il doit vivre
  ici, pas être recopié.
- **`commun.js`** : thème clair/sombre, menu, pied de page, lien de don,
  apparition douce au scroll. Expose un espace partagé `window.B88` :
  - `B88.API` — URL de l'API
  - `B88.esc(s)` — échappement HTML avant insertion dans le DOM
  - `B88.donneesValides(d)` — un payload d'étapes a-t-il la forme attendue ?
  - `B88.fmt(n)` / `B88.fmtDec(n, d)` — formats de nombres français
  - `B88.compteur(el, val, suffixe, duree)` — anime un nombre
  - `B88.parseMinutes(str)` — lit un temps écrit en texte
  - `B88.iconeMeteo(conditions)` — emoji résumant la météo
  - `B88.creerRevelateur(options)` — fabrique un activateur de révélation au
    scroll (voir usage dans resume.html/etapes.html/stats.html)
  - `B88.cache(cle, fetcher, callback)` / `B88.geo(...)` — cache localStorage
    et consentement de géolocalisation
  - `B88.DON_URL`, `B88.racine` — lien de la cagnotte, chemin relatif vers la
    racine (utile depuis `peche/`)

  Avant de réécrire une fonction utilitaire dans une page, vérifier si elle
  n'existe pas déjà sur `B88`.
- **`lib/`** : Leaflet + Leaflet.markercluster vendorisés (hébergés sur le
  dépôt, pas chargés depuis un CDN externe). Utilisé par `resume.html`,
  `carte-poi.html`, `peche/meteo.html`, `trace.html`.

## Affichage responsive — une seule version par page

Le site doit être parfait sur PC, tablette, mobile et dans le navigateur
intégré d'Instagram (plus petit, ~360px, hauteur mangée par ses barres).
**On ne crée jamais de copie d'une page ni de fichier CSS « mobile » ou
« Instagram »** : un seul HTML, un seul CSS, qui s'adaptent.

- **3 paliers communs** (mobile d'abord), documentés en tête de
  `style.css` : mobile `< 768px` (Instagram compris), tablette
  `@media (min-width: 768px)`, PC `@media (min-width: 1100px)`.
  Un composant peut avoir son propre seuil si son contenu l'exige
  (ex. carte-poi bascule son panneau à 800px), mais la mise en page
  d'une page suit ces 3 paliers.
- **Tailles fluides** : variables `--gouttiere`, `--titre-1`,
  `--titre-2`, `--texte`, `--espace-section`, tailles de l'en-tête…
  (toutes en `clamp()` dans `style.css`). Elles glissent toutes seules
  entre 320px et le PC : pas besoin de règle pour 360px.
- **Grilles** : `repeat(auto-fit, minmax(min(XXXpx, 100%), 1fr))` — le
  `min(…, 100%)` empêche une colonne de déborder sur un petit écran.
- **Hauteurs** : `svh`/`dvh` avec un repli en `vh`
  (`height: 48vh; height: 48svh;`), ou `var(--hauteur-ecran)`.
- **Champs de saisie** : 16px sur écran tactile, sinon iOS/Instagram
  zooment au focus.
- **`html.insta`** (posée par `commun.js` d'après le user-agent) : réservée
  aux vrais bugs du navigateur Instagram, jamais à la mise en page.

Avant de livrer un changement visuel : vérifier chaque page touchée à
320, 360 (Instagram), 390, 768, 820, 1024, 1280, 1440 et 1920px —
aucun défilement horizontal, rien qui se chevauche.

## Le carnet (`journal.html`)

Un seul moteur pour tous les écrans, dans la page elle-même :

- Le livre est en CSS 3D (`perspective` + `rotateY`, charnière au centre).
  Au-dessus de 1100px on voit la double page ; en dessous, le livre est
  dessiné en double largeur (`width: 200%; margin-left: -100%`) dans un
  conteneur `overflow: hidden`, ce qui n'affiche qu'une page à la fois
  **sans** changer la géométrie. Pas de rechargement au redimensionnement.
  Corollaire : sous 1100px `.carnet` n'a **aucune** marge intérieure
  horizontale, sinon la fenêtre de rognage est plus large qu'une demi-page
  et on aperçoit la page voisine sur le côté.
- En mode une page, `cote` (`'g'` ou `'d'`) dit quelle moitié on lit, et
  `cam` déplace le livre de 0 à 50 %. Avancer fait soit glisser la vue sur
  l'autre moitié, soit tourner la feuille quand on est au bord extérieur :
  sans ça une page sur deux reste hors cadre. Le coin extérieur tourne la
  feuille, le coin côté dos fait glisser la vue.
- Le carnet est monté en JavaScript. `html.carnet-js` masque la pile de
  pages brute jusqu'à `.livre-actif`, avec un bloc d'attente de la même
  taille que le livre ; un repli de 8 s réaffiche tout si le montage
  échoue, et sans JavaScript la classe n'est jamais posée.
- `journal/journal-3d.css` et `.js` ajoutent la lampe, l'ombre portée et la
  poussière, sur tous les écrans, sauf en `prefers-reduced-motion`.
- La **cartouche d'étape** (`cartoucheHTML`) n'est rendue que pour une étape
  `fait === true` : une étape à venir n'entre jamais dans la table
  `parEtape`. C'est la règle de sécurité de position, côté journal.
- Le **ruban de route** (sous 1100px), les **onglets de chapitre**, le
  **signet** (`b88-carnet-page` dans `localStorage`) et la **visionneuse
  photo** sont construits en fin de `bureau()`.
- Navigation par sections : les onglets de tranche (`.onglet`) vivent sur
  le côté du livre, donc hors cadre quand une seule page est visible.
  Sous 1100px c'est `.onglets-chap` qui prend le relais, une rangée
  d'onglets au-dessus du carnet. Chaque chapitre retient `q` **et** `cote`,
  sinon on tombe sur la mauvaise moitié de la feuille.
- Au-delà de 14 pages le ruban passe en `.long` : les pastilles ne sont
  même pas construites, il ne reste que « Chapitre · page X sur Y ». Les
  sections se rejoignent alors par les onglets.
- Les photos portent `data-galerie="journal"` et `data-date`.

## La galerie du hub (`index.html`, section `#galerie`)

Construite à chaque chargement depuis l'API, rien n'est copié dans le
dépôt : les photos des étapes **faites** (`e.fait === true`, champs
`note.photo` à `note.photo4`) et celles des pages **publiées** du journal
(`?journal=1`). Supprimer une photo dans le classeur la retire de la
galerie. Seules les adresses `https://lh3.googleusercontent.com/` sont
acceptées. Les données publiques ne sont chargées qu'une fois par page
(`hubPublic`), partagées entre les chiffres en direct et la galerie.
- Le **tampon de date** est positionné en absolu en bas de page, jamais
  dans le flux : un titre long ne peut plus passer dessous.

## Pêche : photos et liens des espèces

- `peche/especes-infos.json` (clé = nom français en slug) donne pour chaque
  espèce la photo `peche/photos/wiki/<slug>.webp` (480 px, Wikimedia
  Commons, auteur et licence affichés sous la photo), la fiche INPN et
  l'article Wikipédia. Sans fiche, l'ancienne illustration
  `peche/photos/<slug>.jpg` sert de repli.
- Produit par le workflow GitHub « Photos des espèces (pêche) », lancé à la
  main (onglet Actions → Run workflow), qui lit Wikidata et Commons.
  Une photo mal choisie se remplace dans `.github/scripts/choix-photos.json`
  (nom scientifique → fichier Commons), puis on relance le workflow.
- La liste des lacs écarte côté page les mares, lavoirs, bassins d'orage,
  stations d'épuration… (`NOMS_EXCLUS` dans `peche/meteo.html`), sauf les
  lacs « pêche » et ceux ajoutés à la main. Depuis le 29 novembre 2026, le
  même filtre (`NOMS_EXCLUS_LACS`) est appliqué par `8_Lacs.gs` au scan et
  à la publication : les deux sont à garder identiques.
- Fermetures : la colonne P de l'onglet `Poissons` (5e champ de
  `poissons.json`) porte la règle française de chaque espèce (remplie le
  29 novembre 2026 par `9_Fermetures.gs`, à lancer une fois). L'alerte du
  jour de `fermetureFR()` passe devant quand elle existe.

## Pêche : score par espèce et règles par pays

Tout est dans `peche/meteo.html` (premier script), sans service externe :
- `PROFILS` : 16 espèces d'eau douce. `eau` = plage de température
  [début, début optimum, fin optimum, fin] en °C, `lum` = goût pour la
  faible lumière (0-2), `nuit` = points la nuit, `vent` = un vent modéré
  aide. Ajouter une espèce = une ligne (clé = slug du nom dans
  `poissons.json`, pour retrouver sa photo et sa saison).
- `evaluerPeche(espèce, heure)` part de 50 et ajoute/retire des points ;
  `creneau()` cherche la meilleure fenêtre de la journée. L'espèce choisie
  est gardée dans `localStorage` (`especePeche`).
- Température de l'eau : estimée depuis 21 jours d'air, à une vitesse qui
  dépend du type d'eau choisi (`TYPES_EAU` : petit étang 0,33, moyen 0,2,
  grand lac 0,1, rivière 0,25 = part de l'écart air/eau rattrapée par jour).
  Une mesure saisie (`b88-eau-mesuree` dans localStorage, valable 8 h au plus,
  le jour même, à moins de 10 km, puis effacée ; rien n'est envoyé) remplace l'estimation et sert de point de départ.
  Hub'Eau (sondes officielles) publie avec des mois de retard : inutilisable.
- Score à l'unité avec une marge affichée (±12 eau estimée, ±6 eau mesurée).
- Fraie : uniquement pour les espèces avec une source chiffrée (FAO,
  Appendix III « reproductive biology of some cultivated fishes ») : brochet
  6–12 °, sandre 10–12 °, carpe 18–22 °, tanche et silure 22–24 °, sur les
  mois de printemps. Malus pendant, petit bonus juste après.
- Eau trouble : pluie des 48 h précédentes ≥ 10 mm, effet `trouble` du profil
  (−1 chasse à vue, +1 chevesne/barbeau/silure), poids double en rivière.
- Pays : `peche/pays.json` (frontières Natural Earth simplifiées, 21 pays,
  58 Ko, en cache hors ligne), point-dans-polygone côté page.
- `REGLES` : fiche par pays (permis, liens officiels, notes). `fermetureFR()`
  calcule les fermetures nationales françaises (brochet, truites, ombre ;
  sandre et black-bass signalés « selon le département »). `ALERTES` :
  espèces protégées (anguille, saumon, truite de mer). Les tailles et
  quotas ne sont pas codés : ils varient selon l'arrêté local.
- La section « À pêcher en… » prévient le bandeau via `window.B88Peche`
  (`especes`, `profil`, `fermeture`, `choisir`). Tout élément portant
  `data-cible="<slug>"` dans `#meteo` change l'espèce visée.

## Hors ligne (`sw.js`)

Principe du projet : tout le site doit s'ouvrir sans réseau. `commun.js`
enregistre `sw.js` (à la racine) sur toutes les pages qui le chargent.
- Pages HTML, API Apps Script, JSON et météo Open-Meteo : réseau d'abord,
  dernière copie reçue si le réseau manque (la météo garde une seule copie,
  quelle que soit la position).
- CSS, JS, images, `lib/` : servis depuis le cache, rafraîchis en fond.
- Tuiles OSM, photos Google, carrés de POI : gardés au fil des visites,
  avec un plafond (`PLAFONDS` dans `sw.js`).
- Rien d'autre que ce que le serveur a déjà envoyé n'est stocké : la règle
  de discrétion reste celle du serveur et des pages.
- Le service worker ne touche qu'aux dossiers du site (`DOSSIERS`), donc
  jamais au site de dev depuis la prod, ni l'inverse.
- Quand la liste `PRECACHE` change, changer `VERSION` en tête de `sw.js`.
- Hors ligne, une pastille « Hors ligne · dernières données connues »
  s'affiche en haut de l'écran.

## Fichiers de site

- `robots.txt`, `sitemap.xml`, `site.webmanifest` et `404.html` sont à la
  racine. `robots.txt` n'est lu qu'à la racine d'un domaine : sur le dépôt
  de développement il est donc inerte, il prend effet en production.
- Rien n'est bloqué dans `robots.txt`. `carte-poi.html` et `trace.html`
  portent leur propre `<meta name="robots" content="noindex">` : les
  bloquer dans `robots.txt` empêcherait le robot de lire ce `noindex`, et
  elles resteraient dans l'index.
- Le `canonical` de chaque page pointe vers l'URL de **production**. C'est
  ce qui évite que la copie de développement, publique elle aussi, soit
  indexée en double.
- `site.webmanifest` utilise des chemins relatifs (`"start_url": "."`),
  donc il est valable aux deux adresses.
- `404.html` est autonome : GitHub Pages la sert à n'importe quelle
  profondeur d'URL, elle n'a donc ni CSS ni script externes, et elle
  recale ses liens quand elle est servie depuis le sous-dossier de dev.

## Version affichée

`VERSION` en tête de `commun.js` est la seule ligne à changer. Elle
s'affiche en petit dans le coin du pied de page, sur toutes les pages.

## Sécurité (CSP)

Chaque page a sa propre balise `Content-Security-Policy`, limitée à ses
vraies dépendances externes (pas de wildcard de confort). Points communs à
toutes les pages :
- `form-action 'none'` partout : il n'y a aucun `<form>` sur le site.
- `meta name="referrer" content="strict-origin-when-cross-origin"` partout.

Toute nouvelle page doit partir de la CSP de la page la plus proche
(`etapes.html`/`stats.html` pour une page de données, `carte-poi.html` pour
une page avec carte) et ne garder que ce dont elle a réellement besoin.

## Données

L'API (Google Apps Script, URL dans `B88.API`) sert les données du voyage.
Depuis la refonte du backend (29 novembre 2026), **le serveur filtre** :
`?public=1` ne renvoie que les étapes publiées, plus le nom et le point de
la toute prochaine (sans km, dénivelé, durée, photo, météo ni GPX). Les
records km/dénivelé ne portent que sur les étapes publiées.
`DECALAGE_ETAPES` (dans `1_Config.gs`) garde en plus la dernière étape
cochée masquée. La fonction `verifierDiscretion()` relit l'API et signale
toute ville à venir qui en sortirait.

Ce filtrage serveur est un **deuxième** verrou, pas une raison d'enlever
le premier : chaque page garde son propre masquage (`visible(e)`,
`estSecrete`, `premierAVenir`), et une nouvelle page doit faire de même.

Le code du backend n'est pas dans ce dépôt : c'est un seul projet Apps
Script attaché au classeur `Lieux_GPS` (fichiers `0_Proprietes.gs` à
`8_Lacs.gs`). Ses scripts publient `peche/poissons.json`,
`peche/lacs.json` et `poi/*.json` sur le dépôt de **production**
uniquement. Ce README est le même dans les deux dépôts : en production ces
fichiers sont à jour, sur le dépôt de développement ce sont des copies
figées.

## Niamh (l'assistante, `assistant-bivouac88/`)

Le détail technique (personnage, dialogue, scènes, zones, éditeur) est dans
`assistant-bivouac88/README.md`. Ici, ce qui la relie au reste du site.

**D'où viennent ses réponses** (depuis le 29 novembre 2026, l'onglet
`public_Niamh` du classeur et son Action de mise à jour ont été retirés) :

- **La route en direct** : l'API `?public=1`, la même que les pages.
  Position = arrivée de la dernière étape **faite** (une étape de retard,
  comme le site), totaux, prochaine étape (nom seulement).
- **Le « du jour »** : le mot du soir (`note.commentaire`, `note.avis`) et
  la météo de la dernière étape faite, toujours via l'API. Rien de plus à
  saisir pour Tito.
- **Sa bibliothèque** : `assistant-bivouac88/data/bibliotheque.json`
  (cuisine, bivouac, vélo, voyage, histoire des villes…) et les textes
  d'ouverture de chaque page. Une entrée marquée `ville` ne s'active que si
  la ville figure dans une étape publiée : sinon elle dévoilerait le
  parcours. Les rubriques du site et la politesse sont dans
  `data/knowledge.json`, le caractère dans `js/personality.js`.

Toute réplique suit `assistant-bivouac88/CHARTE-TON.md`.

**Worker Cloudflare** (`bivouac88-auth.antonista04.workers.dev`). Il sert
uniquement à la connexion GitHub de l'éditeur de scènes
(`js/admin-loader.js` : `/login`, `/verify`). Son code n'est pas dans ce
dépôt. Un bouton « Publier » depuis le téléphone (le Worker écrirait
`scenes-v2.json` dans le dépôt) est prévu mais pas encore fait : pour
l'instant l'éditeur exporte le fichier, à remplacer à la main.

**Sans scène enregistrée**, Niamh accompagne seule la visite guidée de
chaque page puis se pose en bas à droite (détails dans
`assistant-bivouac88/README.md`, « Niamh automatique »).

**Téléphone.** Sous 768 px, une scène enregistrée pour PC est jouée en
version automatique (même animation, Niamh dans le coin en bas à droite).
Une scène enregistrée pour mobile avec le même déclencheur passe devant.
