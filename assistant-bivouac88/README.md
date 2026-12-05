# Assistant Bivouac88 (Niamh)

Assistant local en HTML / CSS / JavaScript natif, sans service externe ni
abonnement. Trois briques indépendantes :

- **Le personnage** (`js/character.js`) : l'avatar 3D, ses animations, sa
  position et sa zone cliquable. Le modèle est `Assets/Niamh.glb` (Niamh
  seule, ~330 Ko). Ses animations sont chacune dans un petit fichier de
  `Assets/animations/` (liste : `animations.json`), téléchargé seulement
  la première fois qu'elle s'en sert ; `Angry`, `Standing` et `Running`
  partent dès l'arrivée (`PRECHARGER`). Ces fichiers ont été tirés
  de l'ancien `Assets/Nouvelle_IA.glb` (l'original avec tout, 10 Mo, retiré
  du dépôt ; il reste dans l'historique, commit `d84a090`) par
  `outils/decouper-glb.mjs`.
- **Le dialogue** (`js/dialogue.js`, `js/engine.js`, `js/knowledge.js`) :
  la bulle et le champ de saisie. C'est le seul endroit où Niamh parle. Ses
  réponses viennent de l'API publique (chiffres, position, mot du soir),
  de `data/bibliotheque.json` (ce qu'elle sait) et de `data/knowledge.json`
  (rubriques du site, politesse). Voir la section « Niamh » du README
  principal.
  **Sa mémoire** (`js/memoire.js`) reste dans le navigateur du visiteur :
  la conversation le suit de page en page (sessionStorage), son prénom et
  le nombre de visites restent d'une visite à l'autre (localStorage),
  « oublie mon prénom » efface tout. Elle salue selon l'heure, propose
  trois questions par page (`pages.*.suggestions` de la bibliothèque) et
  sait agir : « emmène-moi à la météo » ouvre la page, « lance la visite »
  démarre la visite guidée. Elle connaît aussi les records (trajet nommé
  seulement pour une étape faite), le compte à rebours du départ et les
  poissons d'eau douce du mois (`peche/poissons.json`).
  Au retour d'un visiteur, elle dit ce qui a changé depuis son dernier
  passage (étapes et km, instantané gardé dans `memoire.js`). Elle fait
  un petit quiz chiffré sur le voyage (`js/quiz.js`, questions tirées des
  étapes faites). Après 90 s sans rien faire sur une page, elle lance une
  petite remarque, une seule fois par visite, jamais pendant la visite
  guidée. Chaque réponse déclenche une animation d'humeur (table
  `HUMEURS` de `js/dialogue.js` : bisou pour un compliment, colère pour
  une insulte, pêche pour les poissons…), puis retour à `Standing`.
  Certaines animations du GLB ont été exportées à 60 images/s et
  paraissent au ralenti : la table `VITESSE` de `js/character.js` les
  rejoue deux fois plus vite.
  **Animations en plus** : les FBX Mixamo (« Without Skin », 30 i/s)
  sont cuits en GLB au format de Niamh par `outils/cuire-mixamo.cjs`
  (mouvement reporté sur son squelette, doublons signalés), allégés par
  `outils/alleger-animations.mjs`, puis ajoutés à `animations.json`. Ils se
  jouent ensuite comme les autres. `ANIMATIONS_EN_PLUS` dans
  `js/character.js` permet encore de charger un FBX brut pour un essai.
  **Tenues de saison** : table `SAISONS` de `js/character.js`. Chaque
  saison = une texture recolorée (`Assets/saisons/`, peintes par
  `outils/peindre-saisons.py` : feuilles, ceinture, pierres, haut en pull
  l'hiver) + des accessoires 3D fabriqués dans `js/accessoires.js` et
  accrochés à un os (couronne et fleur au printemps ; chapeau de paille
  l'été ; parapluie l'automne ; bonnet et écharpe l'hiver). Les objets tenus en
  main ne s'affichent que pendant `Standing`. La saison suit la date
  (`DEBUT_SAISONS` de `js/saison.js`), se force avec `?saison=hiver` dans l'adresse (ou `samhain`, `fin_annee`, `nouvel_an` pour les jours spéciaux : `FETES` de `js/saison.js`, nature et voyage seulement, aucune fête religieuse ; Samhain du 25/10 au 1/11 = chapeau pointu et lanterne-citrouille, fin d'année du 21/12 au 30/12 = bonnet rouge, Nouvel An du 31/12 au 1/1 = tenue de soirée), ou
  `characterSetSaison('hiver')` dans la console.
  **Jupes et robes** : la jupe courte de feuilles fait partie du modèle, on
  ne peut pas l'allonger en repeignant. Les robes sont fabriquées en code
  (`JUPES` et `poserJupe` dans `js/accessoires.js`) et liées au squelette :
  hiver et fin d'année = robe blanche lisse + surjupe de givre ; Samhain =
  robe courte en lambeaux violets ; Nouvel An = robe de soirée bleu nuit
  (avec la texture `soiree.jpg` et un diadème). `masque` cache une partie du
  corps sous la robe pour que les jambes ne la traversent pas
  (`Assets/saisons/masque-<nom>.png`, tirés par `outils/lire-maillage.mjs`
  puis `outils/masque-jupe.py`) : `sans-jambes` (cuisses jusqu'au genou,
  robes longues), `sans-cuisses` (haut des cuisses, robe courte),
  `sans-jupe`. Printemps, été et automne gardent la jupe courte d'origine.
- **Les scènes** (`js/scene-reader.js`, `js/scenes-v2.json`) : la mise en
  scène muette de l'avatar, pilotée par des déclencheurs.

L'éditeur est l'**Atelier de Niamh** (`atelier.html`, `js/atelier.js`,
`css/atelier.css`). On y arrive en ajoutant `?edit=bivouac88admin` à
l'adresse de n'importe quelle page : après la connexion GitHub vérifiée par
le Worker Cloudflare (`js/admin-auth.js`), la page redirige vers l'Atelier.
L'ancien panneau flottant (`js/controller.js`) reste joignable avec
`?edit=bivouac88admin&ancien=1`.

**Le ton de Niamh** (tutoiement, « on » pour le voyage, elfe espiègle et
un peu cruche) est fixé dans `CHARTE-TON.md` : à relire avant d'écrire une
réplique, dans le code comme dans la bibliothèque. Banc d'essai : `node assistant-bivouac88/tests/banc-questions.mjs`
(questions dans `tests/banc-questions.json`).

## Ce qu'est une scène

Une scène est une **chorégraphie** : une suite d'étapes, chacune avec
une animation (ou une pose figée), un point où se tenir, une durée, une pause,
un déplacement, une orientation, une taille, une zone cliquable et la place
des champs de dialogue.

Depuis le 4 décembre 2026 (décision de Tito), une étape **peut** porter une
petite réplique (`step.say`, durée `step.sayFor` facultative) : une bulle
qui suit Niamh, sans ouvrir le champ de saisie. Sans texte, l'étape reste
muette. Si le visiteur clique sur elle, le
dialogue s'ouvre : la scène s'interrompt à l'étape en cours et reprend
exactement à cette étape quand le visiteur ferme le dialogue.

**Sur téléphone** (moins de 768 px), une scène réglée pour PC seulement
est jouée en version automatique (`versionMobileAuto` dans
`scene-reader.js`) : mêmes animations, durées et enchaînements, mais
Niamh reste dans le coin en bas à droite, sans marche, et les bulles
gardent leur place par défaut. Une scène enregistrée pour mobile avec le
même déclencheur (même type, même événement) la remplace.

## Niamh automatique (sans scène enregistrée)

`scene-reader.js` fait vivre Niamh même quand aucune scène n'est prévue :

- **Pendant la visite guidée**, sur chaque page, `tour.js` émet
  `b88:visite-etape` (blocs présentés, carte de la visite). Sur PC, Niamh
  se tient à gauche du bloc, sinon à droite, sinon perchée sur son bord
  haut (bloc pleine largeur), jamais derrière la carte de la visite. Sur
  téléphone, elle se tient sur la carte de la visite. Poses : `Happy` à la
  première étape, `Thankfull` à la dernière, et entre les deux
  `Classique_Pose`, `Reaching Out`, `Pose cool`, `Debout mains dos`.
- **Au chargement et à la fin de la visite**, elle se pose en bas à droite
  (`Standing`), prête à être interrogée. Si la page a sa propre scène de
  chargement, c'est elle qui est rejouée.
- Une scène enregistrée pour la même page, le même appareil et le même
  déclencheur (`b88:NsurM`, chargement) passe toujours devant. La visite
  interrompt une scène de chargement même « non interruptible ».

Les réglages (hauteur de Niamh, marges, poses) sont en tête de la section
« NIAMH AUTOMATIQUE » de `scene-reader.js`.

## Zones — le repère à utiliser

Les pages portent des repères `data-niamh="…"` sur leurs blocs importants.
Un point de scène s'accroche à une zone, pas à un chemin CSS : la scène
survit aux retouches de mise en page et vaut aussi bien en mobile qu'en PC,
puisque la position est exprimée en pourcentage de la zone.

| Page | Zones |
| --- | --- |
| `index.html` (hub) | `banniere`, `esprit`, `projet`, `direct`, `cartes`, `suite`, `instagram` |
| `resume.html` | `banniere`, `compte`, `chiffres`, `carte`, `prochaine`, `equivalences`, `journal` |
| `etapes.html` | `recap`, `compteur`, `etapes` |
| `stats.html` | `banniere`, `anneau`, `graphiques`, `moyennes`, `meteo` |
| `carte-poi.html` | `carte`, `panneau`, `liste` |
| `peche/meteo.html` | `onglets`, `meteo`, `poissons`, `lacs`, `graphique` |

Pour ajouter une zone : poser `data-niamh="nom"` sur le bloc, et l'éditeur la
propose aussitôt dans sa liste. Le nom est en minuscules, sans accent.

Un point sans zone reste accepté (ancien chemin CSS, ou position d'écran
fixe), mais l'onglet ③ le signale comme fragile.

## Identifiants de page

Le moteur reconnaît une page par `document.body.dataset.page` :
`hub`, `resume`, `etapes`, `stats`, `journal`, `meteo`, `poi`.

## Visite guidée

`js/tour.js` est indépendant du moteur de scènes. Il émet un événement à
chaque étape, `b88:1sur9`, `b88:2sur4`… selon la page, et `b88:visite-fin`
à la fin de la visite d'une page. Une scène peut s'y accrocher avec un
déclencheur « événement ».

Pendant une visite, seules les scènes de visite se jouent ; hors visite,
elles restent muettes. Une scène de fin n'a de sens que sur la dernière page
de la chaîne, puisque les autres enchaînent aussitôt sur la page suivante.

Les neuf étapes de `resume.html` ne doivent changer ni de nombre ni d'ordre
sans retoucher les scènes qui écoutent `b88:NsurM`.

## Atelier de Niamh (`?edit=bivouac88admin`)

Page plein écran : à gauche les scènes (ou les poses), au centre la **vraie
page** du site dans un cadre, avec Niamh dedans, en taille **PC** (1440 × 900)
ou **téléphone** (390 × 844), dans la tenue choisie ; en bas la frise des
étapes ; à droite les réglages de l'étape ou de la scène.

- Cliquer sur la page pose Niamh pour l'étape choisie, la glisser ajuste. Le
  point s'accroche au repère `data-niamh` le plus proche (cadres bleus).
  En mode téléphone, le placement est enregistré à part (`point.mobile`) et
  la scène est activée sur téléphone.
- Frise : glisser une étape la déplace, double-clic la joue, « + Étape »
  copie la précédente. ▶ Jouer lit toute la scène avec le vrai moteur.
- **Poses** : une animation figée sur une image précise, avec une rotation
  et une taille par défaut, enregistrée dans `scenes-v2.json` (`poses`) et
  réutilisable dans n'importe quelle étape (`step.pose`). Retoucher une pose
  met à jour toutes les étapes qui l'utilisent.
- **Bulles** (`css/bulles.css`) : 7 formes (classique, feuille, nuage, cri,
  murmure, nuit, parchemin), côté par rapport à Niamh (`step.bulle.cote`),
  queue en pointe / pensée / éclair / aucune, place de la queue et décalage.
  La forme de la bulle du **dialogue** se choisit dans l'onglet Répliques
  (`avatar.bulle.forme`, variables CSS lues par `dialogue.css`).
- **Décor** (`js/objets.js`) : 16 objets dessinés en SVG (arbre, sapin,
  buisson, rocher, champignon, fleurs, chaise, table, souche, tente, feu de
  camp, lanterne, canne à pêche, vélo, sac à dos, panneau). Rangés dans
  `scene.objets` : place (même format qu'un point, avec `mobile`), taille,
  devant/derrière Niamh, retourné, visible de l'étape `de` à l'étape `a`.
  Ils se glissent sur la page comme Niamh. Pour en ajouter un : une entrée
  dans `OBJETS`.
- Raccourcis : Espace (jouer), ← → (étape), Suppr, Ctrl+D (dupliquer),
  Ctrl+Z / Ctrl+Maj+Z (annuler / refaire), Ctrl+S (exporter).
- Le travail est gardé dans le navigateur jusqu'à l'export ; « Exporter »
  vérifie tout puis télécharge `scenes-v2.json`, à mettre à la place de
  `js/scenes-v2.json`.
- L'aperçu charge la page avec `?atelier=1` : `admin-loader.js` y met
  `window.B88_ATELIER`, aucune scène ne part seule, ni visite, ni remarque.

Fonctions ajoutées pour l'Atelier : `characterPlayAt(nom, secondes)`,
`characterGetSize()` (character.js) ; `b88ResolvePoint`, `b88DireBulle`,
`b88CacherBulle`, `b88SetPoses`, événement `b88:scene-etape`
(scene-reader.js).

### Ancien panneau (`?edit=bivouac88admin&ancien=1`)

- **① Scénarios** : la liste, filtrable par page, avec un bouton de lecture.
- **② Éditeur** : déclencheur, points (de préférence créés depuis une zone),
  étapes, et **« ▶ Rejouer toute la séquence »** pour voir l'enchaînement
  avant d'enregistrer.
- **③ Vérifier / exporter** : la couverture page par page et appareil par
  appareil, les erreurs et avertissements, puis l'export de `scenes-v2.json`.
- **④ Outils personnage** : exploration des animations et position en direct.

Les modifications restent en mémoire jusqu'à l'export. Le fichier exporté
doit remplacer `js/scenes-v2.json` dans le dépôt.

## Tests

Servir le dossier par un petit serveur local (les modules et le JSON passent
par `fetch`), puis ouvrir :

- `tests/test-engine.html` — le moteur de réponses.
- `tests/test-scene-reader.html` — le moteur de scènes sans la 3D :
  interruption au clic et reprise à la fermeture du dialogue.

## Limites assumées

Le moteur de dialogue n'est pas génératif : il compare les mots de la
question à une liste de mots-clés. Il répond prudemment si le score est trop
faible. Les réponses factuelles de `data/knowledge.json` sont à compléter
avant d'ouvrir le bot aux visiteurs.
