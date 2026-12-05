import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/+esm';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js/+esm';
import { DRACOLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/DRACOLoader.js/+esm';
import { FBXLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/FBXLoader.js/+esm';
import { accrocher, EMPLACEMENTS, poserJupe, retirerJupe, JUPES } from './accessoires.js';
import { tenueDemandee } from './saison.js';

const CONFIG = {
  // Niamh seule (maillage, squelette, textures), sans aucune animation.
  modelUrl: new URL('../Assets/Niamh.glb', import.meta.url).href,
  // Liste de ses animations : une par fichier, chargée seulement au moment
  // où elle sert (voir « Animations » plus bas).
  animationsUrl: new URL('../Assets/animations/animations.json', import.meta.url).href,
  heightPx: 45,
  canvasHeightPx: 220,
  bottomOffsetPx: 6,

  // Zone de clic du personnage
  hitboxWidthPx: 130,
  hitboxHeightPx: 145,
  hitboxOffsetXPx: 0,
  hitboxOffsetYPx: 0,
};

// Sur téléphone, Niamh est réduite : à taille PC (environ 275 px), elle
// couvrait un tiers de l'écran. La zone cliquable suit la même échelle.
const ECHELLE = window.innerWidth < 768 ? 0.6 : 1;
window.characterScale = ECHELLE;

// --- Canvas pleine page ---
const container = document.createElement('div');
container.id = 'b88-character';
Object.assign(container.style, {
  position: 'fixed',
  inset: '0',
  width: '100vw',
  height: '100vh',
  pointerEvents: 'none',
  zIndex: '9999',
});
document.body.appendChild(container);

const renderer = new THREE.WebGLRenderer({
  alpha: true,
  antialias: true,
});

renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

Object.assign(renderer.domElement.style, {
  width: '100%',
  height: '100%',
});

// --- Scène et caméra ---

const scene = new THREE.Scene();

const camera = new THREE.OrthographicCamera(
  0, 1, 1, 0, -1000, 1000
);

camera.position.set(0, 0, 500);

scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 2.2));

const sun = new THREE.DirectionalLight(0xffffff, 2.5);
sun.position.set(-200, 400, 300);
scene.add(sun);

// --- Dimensions de l'écran ---

let width = window.innerWidth;
let height = window.innerHeight;

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;

  renderer.setSize(width, height, false);

  camera.left = 0;
  camera.right = width;
  camera.top = height;
  camera.bottom = 0;

  camera.updateProjectionMatrix();
}

resize();
window.addEventListener('resize', resize);

// --- État du personnage ---

let runner = null;
let mixer = null;

const actions = {};
let currentAction = null;

// Position de départ : bas droite
let posX = width - 120;
let posY = CONFIG.bottomOffsetPx;

// Zone cliquable (hitbox) et dernière position connue de la souris —
// déclarées ici, avant la boucle d'animation, car tick() les utilise dès
// son tout premier appel (synchrone, avant le reste du fichier plus bas).
const initialHitbox = window.B88_INITIAL_HITBOX || {};

let currentHitbox = {
  width: Number(initialHitbox.width) > 0
    ? Number(initialHitbox.width) : 140,
  height: Number(initialHitbox.height) > 0
    ? Number(initialHitbox.height) : 145,
  offsetX: Number.isFinite(Number(initialHitbox.offsetX))
    ? Number(initialHitbox.offsetX) : 0,
  offsetY: Number.isFinite(Number(initialHitbox.offsetY))
    ? Number(initialHitbox.offsetY) : 0,
};
let lastMouseX = -Infinity;
let lastMouseY = -Infinity;

// --- Vitesse des animations ---
// Certaines animations ont été exportées avec deux fois plus d'images par
// seconde que les autres : dans le GLB, elles durent deux fois trop
// longtemps et paraissent au ralenti. Repérées en mesurant le lissage des
// clés (2026-11-29). On les rejoue simplement deux fois plus vite.
// Pour corriger une animation : ajuster son chiffre ici (1 = normal).
const VITESSE = {
  'Blow_a_Kiss': 2,
  'Climbing A Rope': 2,
  'Flying Bicycle Kick': 2,
  'Getting Up': 2,
  'Happy.001': 2,
  'Hip Hop Dancing': 2,
  'Hockey Pockey': 2,
  'Loser.': 2,
  'Ninja Idle': 2,
  'Reaching Out': 2,
  'Shuffling': 2,
  'Sitting move legth': 2,
  'Standing': 2,
  'Swimming': 2,
  'Terrified': 2,
  'Thankfull': 2,
};

// --- Animations ---
// Chaque animation est un petit fichier à part dans Assets/animations/,
// listé dans animations.json (nom, fichier, durée). Niamh s'affiche sans
// attendre ; une animation n'est téléchargée que la première fois qu'on la
// demande, puis gardée. Celles de PRECHARGER partent tout de suite, pour
// ne jamais attendre au début ni en marchant.
//
// animations.json et les fichiers ont été tirés de Nouvelle_IA.glb (le
// fichier d'origine, dans l'historique git, commit d84a090) par
// outils/decouper-glb.mjs ; les animations Mixamo ajoutées ensuite, par
// outils/cuire-mixamo.cjs.
const PRECHARGER = ['Angry', 'Standing', 'Running'];

// Pour essayer un FBX Mixamo brut sans le cuire : le déposer dans
// Assets/animations/ et ajouter une ligne ici.
//   fichier : chemin depuis ce dossier js/ (.fbx tel que Mixamo le donne)
//   nom     : le nom utilisé dans les scènes, les humeurs et l'outil admin
//   vitesse : 1 = normal (même principe que VITESSE ci-dessus)
//   boucle  : false = jouée une fois puis figée sur la dernière image
// Sur Mixamo : FBX Binary, Skin « Without Skin », 30 images/s, In Place
// coché pour les marches et courses.
const ANIMATIONS_EN_PLUS = [
  // { fichier: '../Assets/animations/Waving.fbx', nom: 'Salut', boucle: false },
];

// --- Tenues de saison ---
// Niamh est un seul maillage avec une seule texture de couleur (512 x 512,
// Ch34_1001_Diffuse). Une tenue de saison = une copie repeinte de cette
// texture : même modèle, même squelette, mêmes animations, rien d'autre à
// refaire. Laisser une saison vide = le look de base.
//
//   texture : image qui remplace la texture de couleur (même découpage que
//             l'originale, exportée sans la retourner)
//   teinte  : couleur multipliée sur toute la texture, ex. '#ffd8b0'
//             (plus rapide qu'une texture, mais touche aussi la peau)
//   accessoires : objets 3D accrochés à son squelette (fabriqués dans
//             js/accessoires.js), ex. ['bonnet', 'echarpe']
//   jupe    : jupe ou robe fabriquée en code et liée à son squelette
//             (js/accessoires.js, JUPES), ex. 'soiree', ou plusieurs
//             superposées, ex. ['voile_hiver', 'givre']. Sans : la jupe
//             courte d'origine seule.
//   masque  : ce qu'on cache du corps de Niamh sous la robe
//             (Assets/saisons/masque-<nom>.png, outils/masque-jupe.py) :
//             'sans-jupe' (jupe courte d'origine), 'sans-cuisses' (+ haut
//             des cuisses, robe courte), 'sans-jambes' (+ cuisses jusqu'au
//             genou, robe longue). Les jambes ne traversent plus la robe.
//   modele  : un autre fichier .glb complet, seulement si un jour une
//             saison a vraiment besoin d'une autre forme. Il doit garder le
//             squelette mixamorig de Niamh.
const SAISONS = {
  printemps: {
    texture: '../Assets/saisons/printemps.jpg', // feuilles vert pastel, ceinture rose
    accessoires: ['couronne', 'fleur'],
  },
  ete: {
    texture: '../Assets/saisons/ete.jpg', // feuilles vert profond, ceinture rouge
    accessoires: ['chapeau'],
  },
  automne: {
    texture: '../Assets/saisons/automne.jpg', // feuilles rousses, ceinture cuir
    accessoires: ['parapluie'],
  },
  hiver: {
    texture: '../Assets/saisons/hiver.jpg', // feuilles givrées, haut en pull
    accessoires: ['bonnet', 'echarpe'],
    jupe: ['voile_hiver', 'givre'], // robe blanche lisse, surjupe de givre
    masque: 'sans-jambes',
  },
  // Jours spéciaux (js/saison.js, FETES) : une tenue de saison retouchée.
  samhain: {
    texture: '../Assets/saisons/automne.jpg',
    accessoires: ['chapeau_pointu', 'lanterne'],
    jupe: 'lambeaux', // robe courte en lambeaux
    masque: 'sans-cuisses',
  },
  fin_annee: {
    texture: '../Assets/saisons/hiver.jpg',
    accessoires: ['bonnet_fetes', 'echarpe'],
    jupe: ['voile_hiver', 'givre'],
    masque: 'sans-jambes',
  },
  nouvel_an: {
    texture: '../Assets/saisons/soiree.jpg', // haut bleu nuit, col et ceinture dorés
    accessoires: ['diademe'],
    jupe: 'soiree', // robe de soirée longue
    masque: 'sans-jambes',
  },
};


// La saison suit la date (js/saison.js), forçable avec ?saison=hiver.
let saisonActuelle = tenueDemandee();
const MODELE_SAISON = SAISONS[saisonActuelle]?.modele
  ? new URL(SAISONS[saisonActuelle].modele, import.meta.url).href
  : CONFIG.modelUrl;

// --- Gestion des animations ---
let currentName = null;

function playAnimation(name) {
  if (!actions[name]) {
    if (!catalogue.has(name)) {
      console.warn('[character] animation introuvable :', name);
      return;
    }
    // Pas encore téléchargée : on la charge, et on la lance si elle est
    // toujours celle demandée à son arrivée.
    currentName = name;
    chargerClip(name).then(() => {
      if (currentName === name) playAnimation(name);
    });
    return;
  }

  if (currentAction === actions[name]) return;
  if (currentAction) {
    currentAction.fadeOut(0.3);
  }

  actions[name].reset().fadeIn(0.3).play();
  currentAction = actions[name];
  currentName = name;
  montrerAccessoires(name);
  console.info('[character] animation :', name);
}

// --- Ajout des animations au mélangeur ---
let personnage = null;
let hipsBase = null;
let hipsRepos = null; // position du bassin au repos, lue avant toute animation
const reposNiamh = new Map(); // rotation de chaque os au repos, idem

function ajouterClip(clip, { nom, vitesse, boucle } = {}) {
  if (nom) clip.name = nom;
  const action = mixer.clipAction(clip);
  if (boucle === false) {
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
  } else {
    action.setLoop(THREE.LoopRepeat, Infinity);
  }
  action.timeScale = vitesse || 1;
  actions[clip.name] = action;
  return clip.name;
}

// Une animation venue d'un fichier Mixamo séparé ne peut pas être jouée
// telle quelle : le fichier Mixamo et le GLB de Niamh (passé par Blender)
// n'orientent pas les os de la même façon au repos, ni dans les mêmes
// unités. Joué brut, elle aurait les jambes à l'horizontale ou
// s'envolerait. On « reporte » donc le mouvement : pour chaque os, on
// mesure de combien il tourne par rapport à sa pose de repos dans le
// fichier, et on applique la même rotation à l'os de Niamh. Le bassin
// (Hips) garde aussi ses déplacements, remis à la taille de Niamh.

// Rotation d'un os dans le repère du personnage entier, pose de repos.
function rotationGlobale(os, racine, reposLocaux) {
  const rotation = new THREE.Quaternion();
  let courant = os;
  while (courant && courant !== racine) {
    const locale = reposLocaux?.get(courant.name) || courant.quaternion;
    rotation.premultiply(locale);
    courant = courant.parent;
  }
  return rotation;
}

function matriceDuParent(os, racine, reposLocaux) {
  const matrice = new THREE.Matrix4();
  let courant = os.parent;
  while (courant && courant !== racine) {
    const locale = new THREE.Matrix4().compose(
      courant.position,
      reposLocaux?.get(courant.name) || courant.quaternion,
      courant.scale
    );
    matrice.premultiply(locale);
    courant = courant.parent;
  }
  return matrice;
}

function adapterClip(clip, racine) {
  if (!racine || !personnage) return clip;
  const pistes = new Map(); // nom de l'os -> piste de rotation
  let pisteBassin = null;
  for (const piste of clip.tracks) {
    const [os, propriete] = piste.name.split('.');
    if (propriete === 'quaternion') pistes.set(os, piste);
    if (os === 'mixamorigHips' && propriete === 'position') pisteBassin = piste;
  }

  // Os présents des deux côtés, parents avant enfants.
  const ordre = [];
  personnage.traverse(objet => {
    if (pistes.has(objet.name) && racine.getObjectByName(objet.name)) ordre.push(objet.name);
  });
  if (!ordre.length) return clip;

  const repos = {};
  for (const nom of ordre) {
    const source = racine.getObjectByName(nom);
    const cible = personnage.getObjectByName(nom);
    repos[nom] = {
      source: rotationGlobale(source, racine),
      cible: rotationGlobale(cible, personnage, reposNiamh),
      parentCible: rotationGlobale(cible.parent, personnage, reposNiamh),
      parentSource: rotationGlobale(source.parent, racine),
      nomParent: ordre.includes(source.parent.name) ? source.parent.name : null,
    };
    repos[nom].inverseSource = repos[nom].source.clone().invert();
  }

  // Les clés de Mixamo tombent aux mêmes instants pour tous les os.
  const temps = pistes.get(ordre[0]).times;
  const lecteurs = Object.fromEntries(ordre.map(nom => [nom, pistes.get(nom).createInterpolant()]));
  const valeurs = Object.fromEntries(ordre.map(nom => [nom, new Float32Array(temps.length * 4)]));
  const globaleSource = {};
  const globaleCible = {};
  const locale = new THREE.Quaternion();

  for (let k = 0; k < temps.length; k++) {
    for (const nom of ordre) {
      const r = repos[nom];
      locale.fromArray(lecteurs[nom].evaluate(temps[k]));
      const parentSource = r.nomParent ? globaleSource[r.nomParent] : r.parentSource;
      const parentCible = r.nomParent ? globaleCible[r.nomParent] : r.parentCible;
      globaleSource[nom] = parentSource.clone().multiply(locale);
      // Rotation par rapport au repos dans le fichier, appliquée au repos de Niamh.
      globaleCible[nom] = globaleSource[nom].clone().multiply(r.inverseSource).multiply(r.cible);
      parentCible.clone().invert().multiply(globaleCible[nom]).toArray(valeurs[nom], k * 4);
    }
  }

  const nouvellesPistes = ordre.map(nom =>
    new THREE.QuaternionKeyframeTrack(`${nom}.quaternion`, temps, valeurs[nom]));

  // Déplacements du bassin : repère du fichier -> repère de Niamh, à sa taille.
  const hipsSource = racine.getObjectByName('mixamorigHips');
  if (pisteBassin && hipsSource && hipsBase && hipsRepos) {
    const versSource = matriceDuParent(hipsSource, racine);
    const versCible = matriceDuParent(hipsBase, personnage, reposNiamh);
    const hauteurSource = hipsSource.position.clone().applyMatrix4(versSource).y;
    const hauteurCible = hipsRepos.clone().applyMatrix4(versCible).y;
    const echelle = hauteurSource ? hauteurCible / hauteurSource : 1;
    const inverseCible = versCible.clone().invert();
    const position = new THREE.Vector3();
    const valeursBassin = new Float32Array(pisteBassin.values.length);
    for (let i = 0; i < pisteBassin.values.length; i += 3) {
      position.fromArray(pisteBassin.values, i).applyMatrix4(versSource)
        .multiplyScalar(echelle).applyMatrix4(inverseCible).toArray(valeursBassin, i);
    }
    nouvellesPistes.push(new THREE.VectorKeyframeTrack(
      'mixamorigHips.position', pisteBassin.times, valeursBassin));
  }

  return new THREE.AnimationClip(clip.name, clip.duration, nouvellesPistes);
}

// Catalogue : nom -> { fichier, duree, vitesse, boucle, mixamo }
const catalogue = new Map();
const chargements = new Map();

const catalogueCharge = fetch(CONFIG.animationsUrl)
  .then(reponse => reponse.json())
  .then(liste => {
    for (const entree of liste) {
      catalogue.set(entree.nom, {
        url: new URL(entree.fichier, CONFIG.animationsUrl).href,
        duree: entree.duree,
      });
    }
    for (const entree of ANIMATIONS_EN_PLUS) {
      catalogue.set(entree.nom, {
        url: new URL(entree.fichier, import.meta.url).href,
        duree: 0, // connue une fois chargée
        vitesse: entree.vitesse,
        boucle: entree.boucle,
        mixamo: /\.fbx$/i.test(entree.fichier),
      });
    }
  })
  .catch(erreur => console.error('[character] liste des animations illisible :', erreur));

function lireFichier(entree) {
  return new Promise((resolve, reject) => {
    if (entree.mixamo) {
      new FBXLoader().load(entree.url, objet => resolve({
        clips: objet.animations,
        racine: objet,
      }), undefined, reject);
    } else {
      loader.load(entree.url, gltf => resolve({
        clips: gltf.animations,
        racine: gltf.scene,
      }), undefined, reject);
    }
  });
}

function chargerClip(nom) {
  if (actions[nom]) return Promise.resolve();
  if (!chargements.has(nom)) {
    const entree = catalogue.get(nom);
    chargements.set(nom, lireFichier(entree).then(({ clips, racine }) => {
      if (!clips || !clips.length) throw new Error('fichier sans animation');
      // Un fichier Mixamo n'a pas les os orientés comme Niamh : on reporte
      // le mouvement. Ses propres fichiers, eux, se jouent tels quels.
      const clip = entree.mixamo ? adapterClip(clips[0], racine) : clips[0];
      ajouterClip(clip, {
        nom,
        vitesse: entree.vitesse || VITESSE[nom],
        boucle: entree.boucle,
      });
    }).catch(erreur => {
      chargements.delete(nom); // pourra être retentée plus tard
      console.warn('[character] animation non chargée :', nom, erreur);
    }));
  }
  return chargements.get(nom);
}

// --- Application d'une tenue de saison ---
let materiaux = [];
let accessoiresPortes = [];
let jupesPortees = [];
let texturesDeBase = new Map();
const texturesSaison = new Map();

// Rotation de chaque os au début d'une animation (pour placer un objet
// tenu en main d'après cette pose).
function poseDebut(nomAnimation) {
  const pose = new Map(reposNiamh);
  const clip = actions[nomAnimation]?.getClip();
  for (const piste of clip?.tracks || []) {
    const [os, propriete] = piste.name.split('.');
    if (propriete === 'quaternion') {
      pose.set(os, new THREE.Quaternion().fromArray(piste.values, 0));
    }
  }
  return pose;
}

function montrerAccessoires(animation) {
  for (const accessoire of accessoiresPortes) {
    const pendant = accessoire.userData.pendant;
    accessoire.visible = !pendant || pendant.includes(animation);
  }
}

function memoriserMateriaux() {
  if (materiaux.length || !personnage) return;
  personnage.traverse(objet => {
    if (!objet.isMesh) return;
    for (const materiau of [].concat(objet.material)) {
      if (!materiaux.includes(materiau)) {
        materiaux.push(materiau);
        texturesDeBase.set(materiau, {
          map: materiau.map,
          color: materiau.color.clone(),
          alphaMap: materiau.alphaMap,
          alphaTest: materiau.alphaTest,
        });
      }
    }
  });
}

function chargerTexture(fichier) {
  const url = new URL(fichier, import.meta.url).href;
  if (!texturesSaison.has(url)) {
    texturesSaison.set(url, new THREE.TextureLoader().loadAsync(url).then(texture => {
      // Mêmes réglages que les textures lues dans le GLB.
      texture.flipY = false;
      texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    }));
  }
  return texturesSaison.get(url);
}

async function appliquerSaison(nom) {
  const tenue = SAISONS[nom];
  if (!tenue || !personnage) return;
  memoriserMateriaux();
  saisonActuelle = nom;

  let texture = null;
  if (tenue.texture) {
    try {
      texture = await chargerTexture(tenue.texture);
    } catch (erreur) {
      console.warn('[character] texture de saison introuvable :', tenue.texture, erreur);
    }
  }
  // Masque qui cache la jupe courte d'origine (robes qui partent de la taille).
  let masque = null;
  if (tenue.masque) {
    try {
      // Blanc = visible, noir = caché.
      masque = await chargerTexture(`../Assets/saisons/masque-${tenue.masque}.png`);
    } catch (erreur) {
      console.warn('[character] masque de jupe introuvable :', erreur);
    }
  }
  if (saisonActuelle !== nom) return; // une autre saison a été demandée entre-temps

  for (const materiau of materiaux) {
    const base = texturesDeBase.get(materiau);
    if (texture) {
      // Garder le placement de l'originale (répétition, filtrage).
      if (base.map) {
        texture.wrapS = base.map.wrapS;
        texture.wrapT = base.map.wrapT;
      }
      materiau.map = texture;
    } else {
      materiau.map = base.map;
    }
    materiau.alphaMap = masque || base.alphaMap;
    materiau.alphaTest = masque ? 0.5 : base.alphaTest;
    materiau.color.copy(base.color);
    if (tenue.teinte) materiau.color.multiply(new THREE.Color(tenue.teinte));
    materiau.needsUpdate = true;
  }

  jupesPortees.forEach(retirerJupe);
  jupesPortees = [];
  for (const nomJupe of [].concat(tenue.jupe || [])) {
    const jupe = poserJupe(personnage, JUPES[nomJupe]);
    if (jupe) jupesPortees.push(jupe);
    else console.warn('[character] jupe inconnue :', nomJupe);
  }

  for (const accessoire of accessoiresPortes) accessoire.removeFromParent();
  accessoiresPortes = [];
  for (const type of tenue.accessoires || []) {
    // Un objet tenu en main se place d'après la pose de son animation.
    const pendant = EMPLACEMENTS[type]?.pendant;
    let pose = reposNiamh;
    if (pendant) {
      await catalogueCharge;
      await chargerClip(pendant[0]);
      if (saisonActuelle !== nom) return;
      pose = poseDebut(pendant[0]);
    }
    const accessoire = accrocher(type, personnage, reposNiamh, {}, pose);
    if (accessoire) accessoiresPortes.push(accessoire);
    else console.warn('[character] accessoire inconnu :', type);
  }
  montrerAccessoires(currentName);
  console.info('[character] tenue :', nom);
  document.dispatchEvent(new CustomEvent('b88:saison', { detail: { saison: nom } }));
}

// --- Chargement du modèle GLB ---
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');

const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);

loader.load(
  MODELE_SAISON,

  async (gltf) => {
    const model = gltf.scene;

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());

    const scale = CONFIG.heightPx / size.y * ECHELLE;
    model.scale.setScalar(scale);

    window.__charWidth = size.x * scale;
    window.__charHeight = CONFIG.heightPx;

    const scaledBox = new THREE.Box3().setFromObject(model);
    const center = scaledBox.getCenter(new THREE.Vector3());

    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= scaledBox.min.y;

    runner = new THREE.Group();
    runner.position.set(posX, posY, 0);
    runner.add(model);
    scene.add(runner);

    mixer = new THREE.AnimationMixer(model);
    personnage = model;
    hipsBase = model.getObjectByName('mixamorigHips');
    hipsRepos = hipsBase ? hipsBase.position.clone() : null;
    model.traverse(objet => reposNiamh.set(objet.name, objet.quaternion.clone()));

    appliquerSaison(saisonActuelle);

    await catalogueCharge;
    for (const nom of PRECHARGER) {
      if (catalogue.has(nom)) chargerClip(nom);
    }
    playAnimation('Angry');

    window.characterAnimations = [...catalogue.keys()];
    console.info('[character] animations disponibles :', window.characterAnimations);
    document.dispatchEvent(new CustomEvent('b88:animations-ready', {
      detail: { animations: window.characterAnimations }
    }));
  },

  undefined,
  (error) => {
    console.error('[character] chargement impossible :', error);
  }
);

// --- Boucle d'animation ---
const clock = new THREE.Clock();
let enPause = false; // studio photo : figer Niamh sur une image
function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.1);
  if (mixer && !enPause) mixer.update(dt);
  if (runner) runner.position.set(posX, posY, 0);
  updatePointerEvents();
  renderer.render(scene, camera);
}
tick();

// --- API publique ---
window.characterPlay = (name) => {
  enPause = false; // une nouvelle animation repart toujours
  playAnimation(name);
};

// Pose figée : l'animation est chargée, lancée puis arrêtée sur l'image
// demandée (en secondes). Sert aux poses de l'Atelier de Niamh.
window.characterPlayAt = async (name, secondes = 0) => {
  if (!catalogue.has(name) && !actions[name]) {
    console.warn('[character] animation introuvable :', name);
    return;
  }
  currentName = name;
  await chargerClip(name);
  if (currentName !== name) return; // une autre animation a été demandée entre-temps
  enPause = false;
  playAnimation(name);
  enPause = true;
  window.characterSetTime(secondes);
};

// Nom de l'animation en cours (dialogue.js : retour au repos sans écraser
// une scène qui aurait repris la main).
window.characterCurrentAnimation = () => currentName;

// Durée réelle d'une animation en secondes, vitesse comprise.
window.characterAnimationDuration = (name) => {
  const action = actions[name];
  if (action) return action.getClip().duration / (action.timeScale || 1);
  const entree = catalogue.get(name);
  if (!entree) return 0;
  return entree.duree / (entree.vitesse || VITESSE[name] || 1);
};

// Tenues de saison : saison en cours, liste, et changement à la main
// (outil admin, tests). Le changement de modèle complet, lui, demande de
// recharger la page avec ?saison=…
window.characterSaison = () => saisonActuelle;
window.characterSaisons = () => Object.keys(SAISONS);
window.characterSetSaison = (nom) => {
  if (!SAISONS[nom]) {
    console.warn('[character] saison inconnue :', nom);
    return;
  }
  appliquerSaison(nom);
};

window.characterMoveTo = (x, y) => {
  posX = x;
  posY = y;
};

window.characterRotate = (x, y, z) => {
  if (runner) {
    runner.rotation.x = x * (Math.PI / 180);
    runner.rotation.y = y * (Math.PI / 180);
    runner.rotation.z = z * (Math.PI / 180);
  }
};

// Studio photo (studio-photo.html) : taille, pause, image précise.
window.characterSetSize = (facteur) => {
  if (runner && facteur > 0) runner.scale.setScalar(facteur);
};
window.characterPause = (oui) => { enPause = !!oui; };
window.characterGetSize = () => (runner ? runner.scale.x : 1);
// Image de Niamh en haute définition (fond transparent), pour l'export du studio.
window.characterSnapshot = (ratio = 3) => {
  const ancien = renderer.getPixelRatio();
  renderer.setPixelRatio(ratio);
  renderer.setSize(width, height, false);
  renderer.render(scene, camera);
  const image = renderer.domElement.toDataURL('image/png');
  renderer.setPixelRatio(ancien);
  renderer.setSize(width, height, false);
  return image;
};
window.characterSetTime = (secondes) => {
  if (!currentAction || !mixer) return;
  currentAction.time = Math.max(0, secondes);
  // Fondu terminé : seule l'animation choisie compte pour l'image figée.
  mixer.stopAllAction();
  currentAction.play();
  currentAction.setEffectiveWeight(1);
  currentAction.time = Math.max(0, secondes);
  mixer.update(0);
};

window.characterGetPosition = () => ({
  x: posX,
  y: posY,
  width: window.__charWidth || 40,
  height: window.__charHeight || 45,
});

// --- Limites du personnage à l'écran ---
window.characterGetScreenBounds = () => {
  if (!runner) return null;
  runner.updateWorldMatrix(true, true);
  camera.updateMatrixWorld(true);
  const rect = renderer.domElement.getBoundingClientRect();
  const halfWidth = (window.__charWidth || 40) / 2;
  const charHeight = window.__charHeight || CONFIG.heightPx;
  const corners = [
    new THREE.Vector3(-halfWidth, 0, 0),
    new THREE.Vector3(halfWidth, 0, 0),
    new THREE.Vector3(-halfWidth, charHeight, 0),
    new THREE.Vector3(halfWidth, charHeight, 0),
  ];

  const projected = corners.map(point => {
    point.applyMatrix4(runner.matrixWorld);
    point.project(camera);
    return {
      x: rect.left + (point.x + 1) * rect.width / 2,
      y: rect.top + (1 - point.y) * rect.height / 2,
    };
  });

  return {
    left: Math.min(...projected.map(point => point.x)),
    right: Math.max(...projected.map(point => point.x)),
    top: Math.min(...projected.map(point => point.y)),
    bottom: Math.max(...projected.map(point => point.y)),
  };
};

// --- Détection des clics et du drag (admin) sur le personnage ---
const CLICK_PADDING_PX = 50; // marge ajoutée autour du perso pour la zone cliquable
const DRAG_THRESHOLD_PX = 5; // distance avant de considérer que c'est un drag, pas un clic
const ADMIN_MODE = new URLSearchParams(window.location.search).get('edit') === 'bivouac88admin';
window.characterSetHitbox = (hitbox) => {
  if (!hitbox || typeof hitbox !== 'object') return;
  const width = Number(hitbox.width);
  const height = Number(hitbox.height);
  const offsetX = Number(hitbox.offsetX);
  const offsetY = Number(hitbox.offsetY);
  if (Number.isFinite(width) && width > 0) currentHitbox.width = width;
  if (Number.isFinite(height) && height > 0) currentHitbox.height = height;
  if (Number.isFinite(offsetX)) currentHitbox.offsetX = offsetX;
  if (Number.isFinite(offsetY)) currentHitbox.offsetY = offsetY;
};

function isOverCharacter(mx, my) {
  if (!runner) return false;
  const bounds = window.characterGetScreenBounds();
  if (!bounds) return false;
  // bounds.bottom = les pieds : la zone se redimensionne autour d'eux.
  const pieds = bounds.bottom;
  const centerX = (bounds.left + bounds.right) / 2 + currentHitbox.offsetX * ECHELLE;
  const centerY = pieds + ((bounds.top + bounds.bottom) / 2 - pieds + currentHitbox.offsetY) * ECHELLE;
  const demiL = currentHitbox.width * ECHELLE / 2;
  const demiH = currentHitbox.height * ECHELLE / 2;
  return (
    mx >= centerX - demiL &&
    mx <= centerX + demiL &&
    my >= centerY - demiH &&
    my <= centerY + demiH
  );
}

function updatePointerEvents() {
  // Le canvas ne bloque jamais les clics de la page.
  // La détection du personnage est faite au niveau du document.
  container.style.pointerEvents = 'none';
}

window.addEventListener('mousemove', (event) => {
  lastMouseX = event.clientX;
  lastMouseY = event.clientY;
  updatePointerEvents();
});

document.addEventListener('pointerdown', (event) => {
const rect = renderer.domElement.getBoundingClientRect();
const mx = event.clientX;
const my = event.clientY;

  if (!isOverCharacter(mx, my)) return;

  // Le clic concerne le personnage : on évite
  // qu'il soit transmis à l'élément situé dessous.
  event.preventDefault();
  event.stopPropagation();
  const startClientX = event.clientX;
  const startClientY = event.clientY;
  const startPosX = posX;
  const startPosY = posY;
  let dragged = false;

  function movePointer(moveEvent) {
    const dx = moveEvent.clientX - startClientX;
    const dy = moveEvent.clientY - startClientY;

    if (!dragged && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
      if (!ADMIN_MODE) return; // le drag n'est autorisé qu'en mode admin
      dragged = true;
    }
    if (!dragged) return;

    posX = startPosX + dx;
    posY = startPosY - dy; // axe Y inversé (coordonnées Three.js)
  }

  function stopPointer() {
    document.removeEventListener('pointermove', movePointer);
    document.removeEventListener('pointerup', stopPointer);
    document.removeEventListener('pointercancel', stopPointer);

    if (dragged) {
      document.dispatchEvent(new CustomEvent('b88:character-drag'));
    } else {
      document.dispatchEvent(new CustomEvent('b88:character-click'));
    }
  }

  document.addEventListener('pointermove', movePointer);
  document.addEventListener('pointerup', stopPointer);
  document.addEventListener('pointercancel', stopPointer);
}, true);
