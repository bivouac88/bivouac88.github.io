# Assistant Bivouac88 (Niamh)

Assistant local en HTML / CSS / JavaScript natif, sans service externe ni
abonnement. Trois briques indépendantes :

- **Le personnage** (`js/character.js`) : l'avatar 3D, ses animations, sa
  position et sa zone cliquable. Le modèle est `Assets/Nouvelle_IA.glb`.
- **Le dialogue** (`js/dialogue.js`, `js/engine.js`, `data/knowledge.json`) :
  la bulle et le champ de saisie. C'est le seul endroit où Niamh parle.
- **Les scènes** (`js/scene-reader.js`, `js/scenes-v2.json`) : la mise en
  scène muette de l'avatar, pilotée par des déclencheurs.

L'éditeur de scènes (`js/controller.js`) ne se charge qu'après la connexion
GitHub vérifiée par le Worker Cloudflare (`js/admin-loader.js`), en ajoutant
`?edit=bivouac88admin` à l'adresse d'une page.

## Ce qu'est une scène

Une scène est une **chorégraphie muette** : une suite d'étapes, chacune avec
une animation, un point où se tenir, une durée, une pause, un déplacement, une
orientation, une zone cliquable et la place des champs de dialogue.

Niamh ne parle jamais pendant une scène. Si le visiteur clique sur elle, le
dialogue s'ouvre : la scène s'interrompt à l'étape en cours et reprend
exactement à cette étape quand le visiteur ferme le dialogue.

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

## Éditeur (`?edit=bivouac88admin`)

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
