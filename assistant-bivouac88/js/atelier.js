// atelier.js — Atelier de Niamh : éditeur plein écran des scènes et des poses.
//
// La vraie page du site est ouverte dans un cadre (iframe) avec ?atelier=1 :
// Niamh y est chargée sans scène ni visite, et l'Atelier la pilote avec les
// mêmes fonctions que scene-reader.js utilise pour les visiteurs. Ce que tu
// vois ici est donc exactement ce que verra le visiteur, en PC comme sur
// téléphone (le cadre prend alors la largeur d'un téléphone).
//
// Données : js/scenes-v2.json (version 2), avec en plus :
//   poses[]          { id, nom, animation, temps, rotationY, taille }
//   step.pose        id d'une pose (animation figée sur une image)
//   step.frame       image figée (secondes) sans pose enregistrée
//   step.size        taille (1 = normale)
//   step.say         petite réplique facultative (bulle), step.sayFor (s)
//   point.mobile     placement propre au téléphone
// Le travail en cours est gardé dans ce navigateur (localStorage) jusqu'à
// l'export.

import { authenticateAdmin } from './admin-auth.js';
import { OBJETS, GROUPES_OBJETS, svgObjet } from './objets.js';

// ---------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------
const PAGES = [
  { id: 'hub', nom: 'Accueil', url: '../index.html' },
  { id: 'resume', nom: 'Résumé', url: '../bivouac88/resume.html' },
  { id: 'etapes', nom: 'Étapes', url: '../bivouac88/etapes.html' },
  { id: 'etape', nom: "Fiche d'une étape", url: '../bivouac88/etape.html' },
  { id: 'stats', nom: 'Stats', url: '../bivouac88/stats.html' },
  { id: 'meteo', nom: 'Météo pêche', url: '../bivouac88/peche/meteo.html' },
  { id: 'poi', nom: 'Carte des spots', url: '../bivouac88/carte-poi.html' },
];
const nomPage = (id) => PAGES.find((p) => p.id === id)?.nom || id;
const APPAREILS = { pc: { l: 1440, h: 900 }, mobile: { l: 390, h: 844 } };
const TENUES = [
  ['', 'Selon la date'], ['printemps', 'Printemps'], ['ete', 'Été'], ['automne', 'Automne'], ['hiver', 'Hiver'],
  ['samhain', 'Samhain'], ['fin_annee', "Fin d'année"], ['nouvel_an', 'Nouvel An'],
];
const DECLENCHEURS = [
  ['load', 'À l’arrivée sur la page', '⏵ arrivée'],
  ['avatar-click', 'Quand on clique sur Niamh', '👆 clic Niamh'],
  ['enter', 'Quand un bloc apparaît à l’écran', '👁 bloc visible'],
  ['element-click', 'Quand on clique sur un bloc', '👆 clic bloc'],
  ['hover', 'Quand la souris passe sur un bloc', '🖱 survol'],
  ['scroll', 'Quand on a défilé la page jusqu’à…', '↧ défilement'],
  ['idle', 'Quand le visiteur ne bouge plus', '⏳ inactif'],
  ['after-scene', 'Juste après une autre scène', '⛓ après scène'],
  ['event', 'Pendant la visite guidée / un signal', '🧭 visite'],
  ['manual', 'Seulement si une autre scène l’enchaîne', '⛓ enchaînée'],
];
const AVEC_BLOC = ['enter', 'element-click', 'hover'];
const FREQUENCES = [
  ['always', 'À chaque fois'], ['load', 'Une fois par affichage de la page'],
  ['session', 'Une fois par visite du site'], ['visitor', 'Une seule fois par visiteur'],
];
const SIGNAUX_VISITE = [
  ...Array.from({ length: 9 }, (_, i) => [`b88:${i + 1}sur9`, `Visite du résumé, étape ${i + 1}/9`]),
  ['b88:visite-fin', 'Fin de la visite du résumé'],
];
const IGNORES = '#b88-character, .b88-dialogue, .b88-scene-bulle, .b88-objets, #atelier-fond';
const FORMES = [
  ['classique', 'Classique'], ['feuille', 'Feuille'], ['nuage', 'Nuage'], ['cri', 'Cri'],
  ['murmure', 'Murmure'], ['nuit', 'Nuit'], ['parchemin', 'Parchemin'],
];
const COTES = [['haut', '↑ au-dessus'], ['gauche', '← à gauche'], ['droite', 'à droite →'], ['bas', '↓ en dessous']];
const QUEUES = [['pointe', 'Pointe'], ['pensee', 'Pensée (petites bulles)'], ['eclair', 'Éclair'], ['aucune', 'Sans queue']];
const QUEUE_DU_COTE = { haut: 'bas', bas: 'haut', gauche: 'droite', droite: 'gauche' };
const CLE_BROUILLON = 'b88-atelier-brouillon-v1';
const CLE_PREFS = 'b88-atelier-prefs-v1';

// ---------------------------------------------------------------
// Petits outils
// ---------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const clone = (v) => JSON.parse(JSON.stringify(v));
const r2 = (v) => Math.round(v * 100) / 100;
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function h(tag, attrs = {}, ...enfants) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v;
    else if (v === true) n.setAttribute(k, '');
    else n.setAttribute(k, v);
  }
  for (const e of enfants.flat()) if (e !== null && e !== undefined && e !== false) n.append(e.nodeType ? e : String(e));
  return n;
}
function lire(cle, defaut) { try { return JSON.parse(localStorage.getItem(cle)) ?? defaut; } catch { return defaut; } }
function ecrire(cle, v) { try { localStorage.setItem(cle, JSON.stringify(v)); } catch { /* stockage plein ou bloqué */ } }
let minuteurToast = 0;
function toast(texte) {
  const t = $('toast'); t.textContent = texte; t.hidden = false;
  clearTimeout(minuteurToast); minuteurToast = setTimeout(() => { t.hidden = true; }, 2600);
}
const secondes = (v) => (v === null || v === undefined || v === '' ? '∞' : String(r2(Number(v))).replace('.', ',') + ' s');

// ---------------------------------------------------------------
// Connexion
// ---------------------------------------------------------------
if (!(await authenticateAdmin())) throw new Error('Atelier verrouillé');
$('verrou').hidden = true;

// ---------------------------------------------------------------
// Données
// ---------------------------------------------------------------
let publie;
try {
  const r = await fetch('js/scenes-v2.json', { cache: 'no-store' });
  publie = await r.json();
} catch (e) {
  $('verrou').hidden = false;
  $('verrou').textContent = 'Impossible de lire scenes-v2.json : ' + e.message;
  throw e;
}
let catalogue = [];
try { catalogue = await (await fetch('Assets/animations/animations.json', { cache: 'no-store' })).json(); } catch { /* liste lue plus tard dans l'aperçu */ }

function normaliser(d) {
  const x = clone(d);
  x.version = 2;
  x.avatar ||= {};
  x.poses = Array.isArray(x.poses) ? x.poses : [];
  x.scenes = Array.isArray(x.scenes) ? x.scenes : [];
  for (const s of x.scenes) {
    s.pages ||= []; s.devices ||= []; s.points ||= {}; s.steps ||= [];
    s.trigger ||= { type: 'load', delay: 0 };
    s.conditions ||= { frequency: 'always', cooldownSeconds: 0, interruptible: true };
    s.end ||= { action: 'hold', next: null, repeat: 1 };
  }
  return x;
}
let data = normaliser(publie);
const jsonPublie = JSON.stringify(normaliser(publie));

const brouillon = lire(CLE_BROUILLON, null);
if (brouillon?.data && JSON.stringify(normaliser(brouillon.data)) !== jsonPublie) {
  const quand = new Date(brouillon.date).toLocaleString('fr-BE', { dateStyle: 'medium', timeStyle: 'short' });
  if (confirm(`Tu as du travail non exporté (${quand}).\n\nOK : le reprendre.\nAnnuler : repartir de la version en ligne.`)) {
    data = normaliser(brouillon.data);
  } else {
    try { localStorage.removeItem(CLE_BROUILLON); } catch { /* rien */ }
  }
}

const prefs = lire(CLE_PREFS, {});
const params = new URLSearchParams(location.search);
const etat = {
  vue: 'scenes',
  page: PAGES.some((p) => p.id === params.get('page')) ? params.get('page') : (prefs.page || 'hub'),
  appareil: prefs.appareil === 'mobile' ? 'mobile' : 'pc',
  tenue: prefs.tenue || '',
  filtre: prefs.filtre || 'page',
  recherche: '',
  rechercheAnim: '',
  sceneId: null,
  etape: 0,
  onglet: 'etape',
  poseId: null,
  objetId: null,
  zones: prefs.zones !== false,
  joue: false,
};
function garderPrefs() { ecrire(CLE_PREFS, { page: etat.page, appareil: etat.appareil, tenue: etat.tenue, filtre: etat.filtre, zones: etat.zones }); }

// ---------------------------------------------------------------
// Historique (annuler / refaire) et brouillon
// ---------------------------------------------------------------
const pile = { avant: [], apres: [], instantane: JSON.stringify(data), minuteur: 0 };
let jsonExporte = jsonPublie;
let minuteurBrouillon = 0;

function changer() {
  if (!pile.minuteur) {
    pile.avant.push(pile.instantane);
    if (pile.avant.length > 150) pile.avant.shift();
    pile.apres.length = 0;
  }
  clearTimeout(pile.minuteur);
  pile.minuteur = setTimeout(() => { pile.minuteur = 0; pile.instantane = JSON.stringify(data); }, 500);
  clearTimeout(minuteurBrouillon);
  minuteurBrouillon = setTimeout(() => ecrire(CLE_BROUILLON, { date: Date.now(), data }), 400);
  majEtat();
}
function figerPile() {
  if (pile.minuteur) { clearTimeout(pile.minuteur); pile.minuteur = 0; pile.instantane = JSON.stringify(data); }
}
function restaurer(json) {
  data = JSON.parse(json);
  pile.instantane = json;
  ecrire(CLE_BROUILLON, { date: Date.now(), data });
  if (etat.sceneId !== null && !sceneCourante()) etat.sceneId = null;
  if (etat.poseId !== null && !poseParId(etat.poseId)) etat.poseId = null;
  toutRendre();
  appliquerSelection();
}
function annuler() {
  figerPile();
  if (!pile.avant.length) return toast('Rien à annuler');
  pile.apres.push(pile.instantane);
  restaurer(pile.avant.pop());
  toast('Annulé');
}
function refaire() {
  figerPile();
  if (!pile.apres.length) return toast('Rien à refaire');
  pile.avant.push(pile.instantane);
  restaurer(pile.apres.pop());
  toast('Rétabli');
}
function majEtat() {
  const modifie = JSON.stringify(data) !== jsonExporte;
  const e = $('etat-modifs');
  e.textContent = modifie ? '● Modifications non exportées' : '✓ À jour';
  e.classList.toggle('modifie', modifie);
  $('btn-annuler').disabled = !pile.avant.length && !pile.minuteur;
  $('btn-refaire').disabled = !pile.apres.length;
}

// ---------------------------------------------------------------
// Accès au modèle
// ---------------------------------------------------------------
const sceneCourante = () => data.scenes.find((s) => String(s.id) === String(etat.sceneId)) || null;
const etapeCourante = () => sceneCourante()?.steps[etat.etape] || null;
const poseParId = (id) => (id === null || id === undefined ? null : data.poses.find((p) => String(p.id) === String(id)) || null);
const dureeAnim = (nom) => {
  const w = win();
  const d = w?.characterAnimationDuration?.(nom);
  if (d) return d;
  const c = catalogue.find((a) => a.nom === nom);
  return c ? c.duree : 0;
};
const estPoseFixe = (nom) => { const d = catalogue.find((a) => a.nom === nom)?.duree; return d !== undefined && d < 0.1; };
function nomsAnimations() {
  const w = win();
  const liste = w?.characterAnimations?.length ? [...w.characterAnimations] : catalogue.map((a) => a.nom);
  return liste;
}
function libelleEtape(st) {
  const pose = poseParId(st.pose);
  if (pose) return '📌 ' + pose.nom;
  if (st.frame !== null && st.frame !== undefined) return '❄ ' + (st.animation || '—');
  return st.animation || '—';
}
function nouvelId() { return data.scenes.reduce((m, s) => Math.max(m, Number(s.id) || 0), 0) + 1; }
function nouvelleCle(scene) {
  let i = 1; while (scene.points['E' + i]) i++; return 'E' + i;
}
// Le point d'une étape lui devient propre avant d'être modifié.
function pointPropre(scene, index) {
  const st = scene.steps[index];
  const partage = scene.steps.some((s, j) => j !== index && s.at === st.at);
  if (!st.at || !scene.points[st.at] || partage) {
    const cle = nouvelleCle(scene);
    scene.points[cle] = st.at && scene.points[st.at] ? clone(scene.points[st.at]) : { mode: 'screen', fallback: { xPct: 75, yPct: 5 } };
    st.at = cle;
  }
  return scene.points[st.at];
}
function nettoyerPoints(scene) {
  const utilises = new Set(scene.steps.map((s) => s.at));
  for (const k of Object.keys(scene.points)) if (!utilises.has(k)) delete scene.points[k];
}

// ---------------------------------------------------------------
// Aperçu : la vraie page dans un cadre
// ---------------------------------------------------------------
const iframe = $('apercu');
const ecran = $('ecran');
const calque = $('calque');
let pret = false;
let k = 1; // échelle d'affichage du cadre
const win = () => { try { return pret ? iframe.contentWindow : null; } catch { return null; } };
const docApercu = () => { try { return iframe.contentDocument; } catch { return null; } };

function urlApercu() {
  const page = PAGES.find((p) => p.id === etat.page) || PAGES[0];
  const u = new URL(page.url, location.href);
  u.searchParams.set('atelier', '1');
  if (etat.tenue) u.searchParams.set('saison', etat.tenue);
  return u.href;
}
function chargerApercu() {
  pret = false;
  $('chargement-apercu').hidden = false;
  $('chargement-apercu').textContent = 'Niamh arrive…';
  ecran.classList.toggle('mobile', etat.appareil === 'mobile');
  ajusterEcran();
  iframe.src = urlApercu();
}
function ajusterEcran() {
  const { l, h: haut } = APPAREILS[etat.appareil];
  const zone = $('cadre').getBoundingClientRect();
  const marge = etat.appareil === 'mobile' ? 60 : 30;
  k = Math.min((zone.width - marge) / l, (zone.height - marge) / haut, 1);
  if (!(k > 0)) k = 0.5;
  iframe.style.width = l + 'px';
  iframe.style.height = haut + 'px';
  iframe.style.transform = `scale(${k})`;
  iframe.style.transformOrigin = '0 0';
  ecran.style.width = l * k + 'px';
  ecran.style.height = haut * k + 'px';
}
addEventListener('resize', ajusterEcran);
new ResizeObserver(ajusterEcran).observe($('cadre'));

addEventListener('message', (e) => {
  if (e.origin !== location.origin || e.data?.type !== 'b88-atelier-pret') return;
  attendreNiamh();
});
iframe.addEventListener('load', () => {
  // Une page sans Niamh (journal…) ne prévient jamais : on le dit.
  setTimeout(() => { if (!pret) $('chargement-apercu').textContent = 'Niamh met du temps à arriver… (⟳ pour recharger)'; }, 15000);
});
function attendreNiamh(essais = 150) {
  const w = iframe.contentWindow;
  if (w?.characterAnimations?.length && w.b88PlayScene) {
    pret = true;
    $('chargement-apercu').hidden = true;
    const d = docApercu();
    d.addEventListener('b88:scene-etape', (ev) => surEtapeJouee(ev.detail));
    d.addEventListener('b88:scene-ended', () => finLecture());
    w.b88SetPoses?.(clone(data.poses));
    rendreInspecteur();
    appliquerSelection();
    return;
  }
  if (essais > 0) setTimeout(() => attendreNiamh(essais - 1), 200);
}

// Fond neutre dans la page, sous Niamh (vue Poses).
function fondStudio(oui) {
  const d = docApercu(); if (!d?.body) return;
  let f = d.getElementById('atelier-fond');
  if (oui && !f) {
    f = d.createElement('div'); f.id = 'atelier-fond';
    f.style.cssText = 'position:fixed;inset:0;z-index:9998;background:radial-gradient(ellipse at 50% 85%,#f4ecdc 0,#d9ccb4 70%,#b9a888 100%)';
    d.body.appendChild(f);
  } else if (!oui && f) f.remove();
}

// ---------------------------------------------------------------
// Calque : repères, poignée, poser / glisser Niamh
// ---------------------------------------------------------------
const versApercu = (ev) => {
  const r = calque.getBoundingClientRect();
  return { x: (ev.clientX - r.left) / k, y: (ev.clientY - r.top) / k };
};
let elZones = new Map();
let poignee = h('div', { class: 'poignee', hidden: true });
calque.append(poignee);

function zonesApercu() {
  const d = docApercu(); if (!d) return [];
  return [...d.querySelectorAll('[data-niamh]')]
    .filter((n) => !n.closest(IGNORES))
    .map((n) => ({ nom: n.dataset.niamh, el: n, rect: n.getBoundingClientRect() }))
    .filter((z) => z.rect.width > 0 && z.rect.height > 0);
}
function boucleCalque() {
  requestAnimationFrame(boucleCalque);
  const w = win();
  if (!w) { poignee.hidden = true; return; }
  // Repères de la page
  calque.classList.toggle('sans-zones', !etat.zones);
  const vues = new Set();
  const cible = pointCourant()?.zone;
  if (etat.zones && etat.vue === 'scenes') {
    for (const z of zonesApercu()) {
      vues.add(z.nom);
      let e = elZones.get(z.nom);
      if (!e) { e = h('div', { class: 'zone' }, h('span', {}, z.nom.replace(/-/g, ' '))); calque.prepend(e); elZones.set(z.nom, e); }
      Object.assign(e.style, { left: z.rect.left * k + 'px', top: z.rect.top * k + 'px', width: z.rect.width * k + 'px', height: z.rect.height * k + 'px' });
      e.classList.toggle('cible', z.nom === cible);
    }
  }
  for (const [nom, e] of elZones) if (!vues.has(nom)) { e.remove(); elZones.delete(nom); }
  // Poignée autour de Niamh
  const b = cadreNiamh(w);
  if (b && Number.isFinite(b.left)) {
    poignee.hidden = false;
    Object.assign(poignee.style, { left: b.left * k - 4 + 'px', top: b.top * k - 4 + 'px', width: (b.right - b.left) * k + 8 + 'px', height: (b.bottom - b.top) * k + 8 + 'px' });
  } else poignee.hidden = true;
}
requestAnimationFrame(boucleCalque);

// Rectangle approximatif de Niamh dans la page (pieds + ~275 px à taille 1).
function cadreNiamh(w) {
  const pos = w.characterGetPosition?.(); if (!pos) return null;
  const haut = 275 * (Number(w.characterScale) || 1) * (Number(w.characterGetSize?.()) || 1);
  const large = haut * 0.45;
  const bas = w.innerHeight - pos.y;
  return { left: pos.x - large / 2, right: pos.x + large / 2, top: bas - haut, bottom: bas + 4 };
}

function pointCourant() {
  const s = sceneCourante(); const st = etapeCourante();
  if (!s || !st) return null;
  const p = s.points[st.at];
  if (!p) return null;
  return etat.appareil === 'mobile' && p.mobile ? { ...p, ...p.mobile } : p;
}

// Repère + position relative de l'endroit où sont les pieds de Niamh.
function capturerPoint(x, yBas) {
  const w = win(); const d = docApercu();
  const cx = x; const cy = w.innerHeight - yBas;
  const sous = d.elementsFromPoint(cx, cy).filter((n) => n !== d.documentElement && n !== d.body && !n.closest(IGNORES));
  const porteur = sous.map((n) => n.closest('[data-niamh]')).find(Boolean);
  const point = {
    zone: null, selector: null, ax: null, ay: null, offsetX: 0, offsetY: 0, mode: 'screen',
    fallback: { xPct: r2((x / w.innerWidth) * 100), yPct: r2((yBas / w.innerHeight) * 100) },
  };
  if (porteur) {
    const r = porteur.getBoundingClientRect();
    point.zone = porteur.dataset.niamh;
    point.ax = r2(((cx - r.left) / r.width) * 100);
    point.ay = r2(((cy - r.top) / r.height) * 100);
    point.mode = 'follow';
  }
  return point;
}

let glisse = null;
// L'objet de décor sous le pointeur (ceux de devant d'abord).
function objetSous(p) {
  const d = docApercu(); if (!d) return null;
  const els = [...d.querySelectorAll('#b88-objets-devant .b88-objet'), ...d.querySelectorAll('#b88-objets-derriere .b88-objet')].reverse();
  const el = els.find((e) => { const r = e.getBoundingClientRect(); return p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom; });
  if (!el) return null;
  return (sceneCourante()?.objets || []).find((o) => String(o.id) === el.dataset.id) || null;
}
function placerObjetIci(o, x, yBas) {
  const placement = capturerPoint(x, yBas);
  if (etat.appareil === 'mobile') {
    const { mode, ...reste } = placement;
    o.at = { ...(o.at || placement), mobile: reste };
  } else {
    const mobile = o.at?.mobile;
    o.at = placement;
    if (mobile) o.at.mobile = mobile;
  }
}

calque.addEventListener('pointerdown', (ev) => {
  const w = win(); if (!w) return;
  const p = versApercu(ev);
  if (etat.vue === 'scenes' && etapeCourante()) {
    const o = objetSous(p);
    const bN = cadreNiamh(w);
    const surN = bN && p.x >= bN.left && p.x <= bN.right && p.y >= bN.top && p.y <= bN.bottom;
    // Niamh passe devant les objets de derrière ; un objet de devant passe devant elle.
    if (o && (o.devant || !surN)) {
      arreter(false);
      const pos = w.b88ResolvePoint(clone(o.at));
      glisse = { objet: o, dx: pos.x - p.x, dy: pos.y - (w.innerHeight - p.y) };
      etat.objetId = o.id;
      calque.setPointerCapture(ev.pointerId);
      calque.classList.add('glisse');
      return;
    }
  }
  const b = cadreNiamh(w);
  const pos = w.characterGetPosition?.() || { x: p.x, y: w.innerHeight - p.y };
  const surNiamh = b && p.x >= b.left - 12 && p.x <= b.right + 12 && p.y >= b.top - 12 && p.y <= b.bottom + 12;
  if (etat.vue === 'poses') {
    if (!surNiamh) return;
    glisse = { dx: pos.x - p.x, dy: pos.y - (w.innerHeight - p.y), seul: true };
  } else {
    if (!etapeCourante()) { toast('Choisis ou ajoute une étape pour placer Niamh'); return; }
    arreter();
    glisse = surNiamh ? { dx: pos.x - p.x, dy: pos.y - (w.innerHeight - p.y) } : { dx: 0, dy: 0 };
    if (!surNiamh) w.characterMoveTo(p.x, w.innerHeight - p.y);
  }
  calque.setPointerCapture(ev.pointerId);
  calque.classList.add('glisse');
});
calque.addEventListener('pointermove', (ev) => {
  if (!glisse) return;
  const w = win(); const p = versApercu(ev);
  if (glisse.objet) { placerObjetIci(glisse.objet, p.x + glisse.dx, w.innerHeight - p.y + glisse.dy); return; }
  w.characterMoveTo(p.x + glisse.dx, w.innerHeight - p.y + glisse.dy);
});
calque.addEventListener('pointerup', () => {
  if (!glisse) return;
  const g = glisse; glisse = null;
  calque.classList.remove('glisse');
  if (g.seul) return;
  if (g.objet) { changer(); rendreFrise(); rendreInspecteur(); return; }
  const w = win(); const pos = w.characterGetPosition();
  const s = sceneCourante();
  const placement = capturerPoint(pos.x, pos.y);
  const pt = pointPropre(s, etat.etape);
  if (etat.appareil === 'mobile') {
    const { mode, ...reste } = placement;
    pt.mobile = reste;
    pt.mode = pt.mode === 'follow' || mode === 'follow' ? 'follow' : 'screen';
    if (!s.devices.includes('mobile')) { s.devices.push('mobile'); toast('Scène activée aussi sur téléphone'); }
  } else {
    const mobile = pt.mobile;
    Object.keys(pt).forEach((cle) => delete pt[cle]);
    Object.assign(pt, placement);
    if (mobile) pt.mobile = mobile;
    if (!s.devices.includes('pc')) { s.devices.push('pc'); toast('Scène activée aussi sur PC'); }
  }
  changer();
  rendreFrise(); rendreListe(); rendreInspecteur();
});
calque.addEventListener('wheel', (ev) => {
  const w = win(); if (!w) return;
  ev.preventDefault();
  w.scrollBy(0, ev.deltaY / k);
}, { passive: false });

// ---------------------------------------------------------------
// Appliquer la sélection dans l'aperçu
// ---------------------------------------------------------------
function jouerDans(w, st) {
  const pose = poseParId(st.pose);
  const anim = pose?.animation || st.animation;
  const image = pose ? pose.temps : st.frame;
  if (!anim) return;
  if (image !== null && image !== undefined) w.characterPlayAt(anim, Number(image) || 0);
  else w.characterPlay(anim);
}
function appliquerSelection() {
  const w = win(); if (!w) return;
  fondStudio(etat.vue === 'poses');
  w.b88CacherBulle?.();
  if (etat.vue !== 'scenes') w.b88CacherObjets?.();
  if (etat.vue === 'poses') return appliquerPose();
  if (etat.vue === 'repliques') {
    w.characterSetSize?.(1); w.characterRotate?.(0, 0, 0); w.characterPlay('Standing');
    w.characterMoveTo(w.innerWidth - 80, 6);
    return;
  }
  const s = sceneCourante(); const st = etapeCourante();
  if (s && st) w.b88AfficherObjets?.(s, etat.etape); else w.b88CacherObjets?.();
  if (!s || !st) {
    w.characterSetSize?.(1); w.characterRotate?.(0, 0, 0); w.characterPlay('Standing');
    w.characterMoveTo(w.innerWidth - 80, 6);
    return;
  }
  const point = s.points[st.at];
  if (point) {
    const p = w.b88ResolvePoint(clone(point));
    w.characterMoveTo(p.x, p.y);
  }
  jouerDans(w, st);
  const rot = st.rotation || {};
  w.characterRotate(Number(rot.x) || 0, Number(rot.y) || 0, Number(rot.z) || 0);
  w.characterSetSize(Number(st.size) > 0 ? Number(st.size) : 1);
  if (st.say?.trim()) w.b88DireBulle(st.say.trim(), 60, st.bulle);
}

// ---------------------------------------------------------------
// Lecture d'une scène
// ---------------------------------------------------------------
function jouer(depuis = 0) {
  const w = win(); const s = sceneCourante();
  if (!w || !s?.steps.length) return;
  arreter(false);
  w.b88SetPoses(clone(data.poses));
  w.B88_ATELIER_SCENES = clone(data.scenes);
  etat.joue = true;
  $('btn-jouer').textContent = '■ Stop';
  w.b88PlayScene(clone(s), { fromStep: depuis });
}
function arreter(revenir = true) {
  const w = win();
  if (etat.joue) w?.b88StopScene?.();
  etat.joue = false;
  $('btn-jouer').textContent = '▶ Jouer';
  document.querySelectorAll('.frise li.joue').forEach((li) => li.classList.remove('joue'));
  if (revenir) appliquerSelection();
}
function surEtapeJouee({ id, index }) {
  if (!etat.joue) return;
  document.querySelectorAll('.frise li.joue').forEach((li) => li.classList.remove('joue'));
  if (String(id) === String(etat.sceneId)) $('frise').children[index]?.classList.add('joue');
}
function finLecture() {
  if (!etat.joue) return;
  // La scène tient sa dernière pose ; une scène enchaînée prend le relais toute seule.
  setTimeout(() => {
    if (!etat.joue) return;
    etat.joue = false;
    $('btn-jouer').textContent = '▶ Jouer';
    document.querySelectorAll('.frise li.joue').forEach((li) => li.classList.remove('joue'));
  }, 400);
}

// ---------------------------------------------------------------
// Liste des scènes
// ---------------------------------------------------------------
function resumeDeclencheur(s) {
  const t = DECLENCHEURS.find((d) => d[0] === s.trigger?.type);
  if (s.trigger?.type === 'event') {
    const v = SIGNAUX_VISITE.find((x) => x[0] === s.trigger.eventName);
    if (v) return '🧭 ' + v[1].replace('Visite du résumé, ', '').replace('Fin de la visite du résumé', 'fin de visite');
  }
  return t ? t[2] : s.trigger?.type || '?';
}
function rendreListe() {
  const ul = $('liste-scenes');
  const q = etat.recherche.trim().toLowerCase();
  const liste = data.scenes
    .filter((s) => etat.filtre === 'toutes' || s.pages.includes(etat.page))
    .filter((s) => !q || (s.name || '').toLowerCase().includes(q) || s.steps.some((st) => libelleEtape(st).toLowerCase().includes(q) || (st.say || '').toLowerCase().includes(q)));
  ul.replaceChildren();
  if (!liste.length) {
    ul.append(h('li', { class: 'vide' }, etat.filtre === 'page' ? `Aucune scène sur « ${nomPage(etat.page)} ».` : 'Aucune scène.'));
    return;
  }
  const groupes = etat.filtre === 'toutes'
    ? PAGES.map((p) => [p.nom, liste.filter((s) => s.pages[0] === p.id)]).concat([['Autres', liste.filter((s) => !PAGES.some((p) => p.id === s.pages[0]))]])
    : [[null, liste]];
  for (const [titre, scenes] of groupes) {
    if (!scenes.length) continue;
    if (titre) ul.append(h('li', { class: 'groupe' }, titre));
    for (const s of scenes) {
      const mobileOk = s.devices.includes('mobile');
      const interrupteur = h('input', { type: 'checkbox', class: 'interrupteur', title: s.enabled ? 'Active' : 'Éteinte', onclick: (e) => e.stopPropagation(), onchange: (e) => { s.enabled = e.target.checked; changer(); rendreListe(); if (s === sceneCourante()) rendreInspecteur(); } });
      interrupteur.checked = !!s.enabled;
      ul.append(h('li', {
        class: (String(s.id) === String(etat.sceneId) ? 'actif ' : '') + (s.enabled ? '' : 'eteinte'),
        onclick: () => choisirScene(s.id),
      },
      h('div', { class: 'titre' }, h('span', {}, s.name || 'Sans nom'), interrupteur),
      h('div', { class: 'sous' },
        h('span', { class: 'pastille' }, resumeDeclencheur(s)),
        h('span', { class: 'pastille' }, s.steps.length + (s.steps.length > 1 ? ' étapes' : ' étape')),
        h('span', { class: 'pastille' + (s.devices.includes('pc') ? '' : ' alerte'), title: 'PC' }, '🖥'),
        h('span', { class: 'pastille' + (mobileOk ? ' ok' : ''), title: mobileOk ? 'Téléphone' : 'Pas sur téléphone (Niamh se met dans le coin)' }, '📱'),
        etat.filtre === 'toutes' && s.pages.length > 1 ? h('span', { class: 'pastille' }, '+' + (s.pages.length - 1) + ' pages') : null,
        s.end?.action === 'chain' ? h('span', { class: 'pastille' }, '⛓') : null,
      )));
    }
  }
}
function choisirScene(id) {
  arreter(false);
  etat.sceneId = id; etat.etape = 0; etat.onglet = sceneCourante()?.steps.length ? 'etape' : 'scene';
  const s = sceneCourante();
  if (s && !s.pages.includes(etat.page) && s.pages[0] && PAGES.some((p) => p.id === s.pages[0])) {
    etat.page = s.pages[0]; $('choix-page').value = etat.page; garderPrefs();
    toutRendre(); chargerApercu(); return;
  }
  toutRendre(); appliquerSelection();
}
function nouvelleScene() {
  const s = {
    id: nouvelId(), name: 'Nouvelle scène', enabled: true, priority: 0,
    pages: [etat.page], devices: ['pc', 'mobile'],
    trigger: { type: 'load', delay: 0 },
    conditions: { frequency: 'always', cooldownSeconds: 0, interruptible: true },
    points: {}, steps: [], end: { action: 'hold', next: null, repeat: 1 },
  };
  data.scenes.push(s);
  changer();
  etat.sceneId = s.id; etat.etape = 0; etat.onglet = 'etape';
  ajouterEtape();
  toutRendre();
  setTimeout(() => { $('nom-scene').focus(); $('nom-scene').select(); }, 0);
}

// ---------------------------------------------------------------
// Frise des étapes
// ---------------------------------------------------------------
let glisseEtape = null;
function rendreFrise() {
  const ol = $('frise'); ol.replaceChildren();
  const s = sceneCourante();
  $('nom-scene').value = s?.name || '';
  $('nom-scene').disabled = !s;
  ['btn-jouer', 'btn-jouer-ici', 'btn-stop'].forEach((b) => { $(b).disabled = !s?.steps.length; });
  if (!s) return;
  s.steps.forEach((st, i) => {
    const base = s.points[st.at];
    const pt = etat.appareil === 'mobile' && base?.mobile ? { ...base, ...base.mobile } : base;
    const telephone = base?.mobile ? '📱 réglé' : '📱 auto';
    const li = h('li', {
      class: i === etat.etape ? 'actif' : '', draggable: 'true',
      onclick: () => { arreter(false); etat.etape = i; etat.onglet = 'etape'; rendreFrise(); rendreInspecteur(); appliquerSelection(); },
      ondblclick: () => { etat.etape = i; jouer(i); },
      ondragstart: (e) => { glisseEtape = i; li.classList.add('glisse'); e.dataTransfer.effectAllowed = 'move'; },
      ondragend: () => { glisseEtape = null; rendreFrise(); },
      ondragover: (e) => {
        if (glisseEtape === null) return; e.preventDefault();
        const r = li.getBoundingClientRect(); const apres = e.clientX > r.left + r.width / 2;
        li.classList.toggle('cible-apres', apres); li.classList.toggle('cible-avant', !apres);
      },
      ondragleave: () => li.classList.remove('cible-avant', 'cible-apres'),
      ondrop: (e) => {
        e.preventDefault(); if (glisseEtape === null) return;
        const r = li.getBoundingClientRect(); let vers = e.clientX > r.left + r.width / 2 ? i + 1 : i;
        const [bouge] = s.steps.splice(glisseEtape, 1);
        if (glisseEtape < vers) vers--;
        s.steps.splice(vers, 0, bouge);
        etat.etape = vers; glisseEtape = null;
        changer(); rendreFrise(); rendreInspecteur(); appliquerSelection();
      },
    },
    h('div', { class: 'num' }, h('span', {}, 'Étape ' + (i + 1)), h('span', {}, st.move?.type === 'walk' ? '🚶' : '')),
    h('div', { class: 'anim', title: libelleEtape(st) }, libelleEtape(st)),
    h('div', { class: 'details' },
      h('span', {}, '⏱ ' + secondes(st.duration)),
      Number(st.pause) > 0 ? h('span', {}, '⏸ ' + secondes(st.pause)) : null,
      h('span', {}, pt?.zone ? '📍 ' + pt.zone.replace(/-/g, ' ') : pt?.selector ? '📍 bloc' : '📍 écran'),
      h('span', {}, telephone),
      objetsVisibles(s, i).length ? h('span', { title: objetsVisibles(s, i).map((o) => OBJETS[o.type]?.nom).join(', ') }, '🌲 ' + objetsVisibles(s, i).length) : null),
    st.say?.trim() ? h('div', { class: 'dit', title: st.say }, '💬 ' + st.say) : null);
    ol.append(li);
  });
  ol.append(h('li', { class: 'ajout', title: 'Ajouter une étape (copie la position de la précédente)', onclick: () => { ajouterEtape(); toutRendre(); } }, '+ Étape'));
  if (s.end?.action === 'chain') {
    const suite = data.scenes.find((x) => String(x.id) === String(s.end.next));
    ol.append(h('li', { class: 'suite' }, '⛓ puis : ', h('b', {}, suite ? suite.name : 'scène introuvable')));
  } else if (Number(s.end?.repeat) === 0) {
    ol.append(h('li', { class: 'suite' }, '🔁 recommence en boucle'));
  }
  ol.querySelector('.actif')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function ajouterEtape() {
  const s = sceneCourante(); if (!s) return;
  const prec = s.steps[etat.etape] || s.steps[s.steps.length - 1];
  let st;
  if (prec) {
    st = clone(prec); delete st.say; delete st.sayFor;
  } else {
    const w = win();
    const cle = nouvelleCle(s);
    if (w) {
      const pos = w.characterGetPosition();
      s.points[cle] = capturerPoint(pos.x, pos.y);
    } else {
      s.points[cle] = { mode: 'screen', fallback: { xPct: 75, yPct: 5 } };
    }
    st = { animation: 'Standing', at: cle, duration: 3, pause: 0, move: { type: 'instant' }, rotation: { x: 0, y: 0, z: 0 }, autoFace: true, size: 1 };
  }
  const i = prec ? s.steps.indexOf(prec) + 1 : 0;
  s.steps.splice(i, 0, st);
  etat.etape = i; etat.onglet = 'etape';
  changer();
  appliquerSelection();
}
function dupliquerEtape() {
  const s = sceneCourante(); const st = etapeCourante(); if (!st) return;
  s.steps.splice(etat.etape + 1, 0, clone(st)); etat.etape++;
  changer(); rendreFrise(); rendreInspecteur(); rendreListe(); appliquerSelection();
}
function supprimerEtape() {
  const s = sceneCourante(); if (!etapeCourante()) return;
  s.steps.splice(etat.etape, 1); nettoyerPoints(s);
  etat.etape = Math.max(0, Math.min(etat.etape, s.steps.length - 1));
  changer(); rendreFrise(); rendreInspecteur(); rendreListe(); appliquerSelection();
  toast('Étape supprimée (Ctrl+Z pour annuler)');
}

// ---------------------------------------------------------------
// Inspecteur
// ---------------------------------------------------------------
const champ = (titre, ...enfants) => h('div', { class: 'champ' }, h('label', {}, titre), ...enfants);
function curseur({ min, max, step, valeur, format, oninput, onchange }) {
  const v = h('span', { class: 'valeur' }, format(valeur));
  const i = h('input', { type: 'range', min, max, step, value: valeur });
  i.addEventListener('input', () => { v.textContent = format(Number(i.value)); oninput(Number(i.value)); });
  if (onchange) i.addEventListener('change', () => onchange(Number(i.value)));
  return { v, i };
}
function selectEl(options, valeur, onchange) {
  const s = h('select', { onchange: (e) => onchange(e.target.value) }, options.map(([v, t]) => h('option', { value: v, selected: String(v) === String(valeur) }, t)));
  return s;
}
function nombre(valeur, attrs, onchange) {
  return h('input', { type: 'number', value: valeur ?? '', ...attrs, onchange: (e) => onchange(e.target.value === '' ? null : Number(e.target.value)) });
}

// Sélecteur d'animation : recherche + Mes poses / Poses fixes / Animations.
function choixAnimation({ actuelle, poseActuelle, avecPoses = true, onchoix }) {
  const boite = h('div', { class: 'choix-anim' });
  const recherche = h('input', { type: 'search', placeholder: 'Chercher une animation…', value: etat.rechercheAnim });
  const ul = h('ul');
  function remplir() {
    const q = recherche.value.trim().toLowerCase();
    etat.rechercheAnim = recherche.value;
    ul.replaceChildren();
    const ok = (t) => !q || t.toLowerCase().includes(q);
    const noms = nomsAnimations();
    const groupes = [];
    if (avecPoses) groupes.push(['Mes poses', data.poses.filter((p) => ok(p.nom) || ok(p.animation)).map((p) => ({ cle: 'pose:' + p.id, texte: '📌 ' + p.nom, info: p.animation, actif: String(p.id) === String(poseActuelle) }))]);
    groupes.push(['Poses fixes', noms.filter((n) => estPoseFixe(n) && ok(n)).map((n) => ({ cle: n, texte: n, info: '', actif: !poseActuelle && n === actuelle }))]);
    groupes.push(['Animations', noms.filter((n) => !estPoseFixe(n) && ok(n)).map((n) => ({ cle: n, texte: n, info: secondes(r2(dureeAnim(n))), actif: !poseActuelle && n === actuelle }))]);
    for (const [titre, items] of groupes) {
      if (!items.length) continue;
      ul.append(h('li', { class: 'groupe' }, titre));
      for (const it of items) {
        ul.append(h('li', { class: it.actif ? 'actif' : '', onclick: () => onchoix(it.cle) }, h('span', {}, it.texte), h('small', {}, it.info)));
      }
    }
    if (!ul.querySelector('li:not(.groupe)')) ul.append(h('li', { class: 'groupe' }, 'Rien trouvé'));
  }
  recherche.addEventListener('input', remplir);
  remplir();
  boite.append(recherche, ul);
  // Montrer l'animation choisie dans la liste, sans faire défiler le panneau.
  setTimeout(() => { const li = ul.querySelector('li.actif'); if (li) ul.scrollTop = li.offsetTop - ul.clientHeight / 2; }, 0);
  return boite;
}

function rendreInspecteur() {
  const ins = $('inspecteur'); ins.replaceChildren();
  if (etat.vue === 'poses') return rendreInspecteurPose(ins);
  if (etat.vue === 'repliques') return rendreInspecteurRepliques(ins);
  const s = sceneCourante();
  if (!s) {
    ins.append(h('div', { class: 'bloc' }, h('h3', {}, 'Atelier'), h('p', { class: 'aide' }, 'Choisis une scène à gauche ou crée-en une. Une scène, c’est une suite d’étapes : une pose ou une animation, un endroit de la page, une durée, et si tu veux une petite réplique.'),
      h('p', { class: 'aide' }, 'Raccourcis : Espace = jouer, ← → = étape, Suppr = supprimer l’étape, Ctrl+D = dupliquer, Ctrl+Z = annuler.')));
    return;
  }
  ins.append(h('div', { class: 'inspecteur-onglets' },
    h('button', { class: etat.onglet === 'etape' ? 'actif' : '', onclick: () => { etat.onglet = 'etape'; rendreInspecteur(); } }, 'Étape' + (s.steps.length ? ' ' + (etat.etape + 1) : '')),
    h('button', { class: etat.onglet === 'scene' ? 'actif' : '', onclick: () => { etat.onglet = 'scene'; rendreInspecteur(); } }, 'Scène')));
  if (etat.onglet === 'scene' || !etapeCourante()) rendreReglagesScene(ins, s);
  else rendreReglagesEtape(ins, s, etapeCourante());
}

function rendreReglagesEtape(ins, s, st) {
  const maj = (rendre = true) => { changer(); rendreFrise(); if (rendre) rendreInspecteur(); };
  const w = win();
  // --- Ce qu'elle fait
  const pose = poseParId(st.pose);
  const bloc1 = h('div', { class: 'bloc' }, h('h3', {}, 'Ce qu’elle fait', h('small', {}, libelleEtape(st))));
  bloc1.append(choixAnimation({
    actuelle: st.animation, poseActuelle: st.pose,
    onchoix: (cle) => {
      if (cle.startsWith('pose:')) {
        const p = poseParId(cle.slice(5));
        st.pose = p.id; st.animation = p.animation; delete st.frame;
        st.rotation = { x: 0, y: Number(p.rotationY) || 0, z: 0 }; st.size = Number(p.taille) || 1;
      } else {
        delete st.pose; st.animation = cle; delete st.frame;
        if (estPoseFixe(cle)) st.frame = 0;
        if (st.duration !== null && !estPoseFixe(cle)) st.duration = Math.max(1, r2(dureeAnim(cle) || st.duration || 3));
      }
      maj(); appliquerSelection();
    },
  }));
  if (!pose && st.animation && !estPoseFixe(st.animation)) {
    const fige = h('input', { type: 'checkbox', checked: st.frame !== null && st.frame !== undefined });
    const duree = Math.max(0.01, dureeAnim(st.animation) || 1);
    const c = curseur({ min: 0, max: r2(duree), step: 0.01, valeur: Number(st.frame) || 0, format: secondes,
      oninput: (v) => { st.frame = v; fige.checked = true; w?.characterPlayAt(st.animation, v); changer(); },
      onchange: () => rendreFrise() });
    fige.addEventListener('change', () => { if (fige.checked) st.frame = Number(c.i.value) || 0; else delete st.frame; maj(); appliquerSelection(); });
    bloc1.append(h('label', { class: 'ligne' }, fige, 'Figer sur une image précise'), h('div', { class: 'champ' }, h('label', {}, 'Image ', c.v), c.i));
  }
  if (!pose && st.animation) {
    bloc1.append(h('button', { onclick: () => enregistrerCommePose(st) }, '📌 Enregistrer comme pose réutilisable'));
  }
  if (pose) {
    bloc1.append(h('p', { class: 'aide' }, `Pose « ${pose.nom} » : modifie-la dans l’onglet Poses, toutes les scènes qui l’utilisent suivront.`),
      h('button', { onclick: () => { etat.vue = 'poses'; etat.poseId = pose.id; toutRendre(); appliquerSelection(); } }, 'Modifier cette pose'));
  }
  ins.append(bloc1);

  // --- Où elle est
  const pt = s.points[st.at] || {};
  const vise = etat.appareil === 'mobile' && pt.mobile ? { ...pt, ...pt.mobile } : pt;
  const ou = vise.zone ? `accrochée au repère « ${vise.zone.replace(/-/g, ' ')} »` : vise.selector ? 'accrochée à un bloc de la page' : 'fixée à l’écran';
  const bloc2 = h('div', { class: 'bloc' }, h('h3', {}, 'Où elle est', h('small', {}, etat.appareil === 'mobile' ? '📱 téléphone' : '🖥 PC')),
    h('p', { class: 'aide' }, 'Clique sur la page pour la poser, glisse-la pour ajuster. ', h('b', {}, 'Ici : ' + ou + '.')));
  if (etat.appareil === 'mobile') {
    bloc2.append(h('p', { class: 'aide' }, pt.mobile ? 'Placement propre au téléphone.' : 'Pas de placement téléphone : elle reprend celui du PC sur le même repère.'));
    if (pt.mobile) bloc2.append(h('button', { onclick: () => { const p = pointPropre(s, etat.etape); delete p.mobile; maj(); appliquerSelection(); } }, 'Reprendre le placement du PC'));
  } else {
    bloc2.append(h('p', { class: 'aide' }, pt.mobile ? '📱 Placement téléphone réglé à part.' : '📱 Passe en « Téléphone » en haut pour la placer aussi sur mobile.'));
  }
  const suit = h('input', { type: 'checkbox', checked: pt.mode === 'follow' });
  suit.addEventListener('change', () => { const p = pointPropre(s, etat.etape); p.mode = suit.checked ? 'follow' : 'screen'; maj(false); });
  bloc2.append(h('label', { class: 'ligne' }, suit, 'Elle suit le bloc quand on fait défiler la page'));
  const deplacement = st.move?.type === 'walk' ? 'walk' : 'instant';
  bloc2.append(champ('Pour y arriver', selectEl([['instant', 'Elle apparaît directement'], ['walk', 'Elle s’y rend en marchant / courant']], deplacement, (v) => {
    st.move = v === 'walk' ? { type: 'walk', speed: st.move?.speed || 200, walkAnimation: st.move?.walkAnimation || 'Running' } : { type: 'instant' };
    maj();
  })));
  if (deplacement === 'walk') {
    bloc2.append(h('div', { class: 'ligne' },
      h('div', { class: 'pousse' }, champ('Animation de marche', selectEl(nomsAnimations().filter((n) => !estPoseFixe(n)).map((n) => [n, n]), st.move.walkAnimation || 'Running', (v) => { st.move.walkAnimation = v; maj(false); }))),
      h('div', { style: 'width:90px' }, champ('Vitesse', nombre(st.move.speed || 200, { min: 20, max: 2000, step: 10 }, (v) => { st.move.speed = v || 200; maj(false); })))));
  }
  ins.append(bloc2);

  // --- Orientation et taille
  const rot = st.rotation || (st.rotation = { x: 0, y: 0, z: 0 });
  const cr = curseur({ min: -180, max: 180, step: 1, valeur: Number(rot.y) || 0, format: (v) => v + '°',
    oninput: (v) => { rot.y = v; w?.characterRotate(Number(rot.x) || 0, v, Number(rot.z) || 0); changer(); } });
  const ct = curseur({ min: 0.3, max: 3, step: 0.05, valeur: Number(st.size) > 0 ? Number(st.size) : 1, format: (v) => '×' + v.toFixed(2),
    oninput: (v) => { st.size = v; w?.characterSetSize(v); changer(); } });
  const tourner = (v) => { rot.y = v; maj(); appliquerSelection(); };
  ins.append(h('div', { class: 'bloc' }, h('h3', {}, 'Orientation et taille'),
    h('div', { class: 'champ' }, h('label', {}, 'Rotation ', cr.v), cr.i),
    h('div', { class: 'rotations' },
      h('button', { onclick: () => tourner(-90) }, '⟵ profil'), h('button', { onclick: () => tourner(-35) }, '↙ 3/4'),
      h('button', { onclick: () => tourner(0) }, 'face'), h('button', { onclick: () => tourner(35) }, '3/4 ↘')),
    h('div', { class: 'rotations' }, h('button', { onclick: () => tourner(90) }, 'profil ⟶'), h('button', { onclick: () => tourner(180) }, 'dos'),
      h('button', { style: 'grid-column: span 2', onclick: () => { st.autoFace = !(st.autoFace !== false); maj(false); rendreInspecteur(); } }, st.autoFace !== false ? '✓ se tourne en marchant' : '✗ garde sa rotation')),
    h('div', { class: 'champ' }, h('label', {}, 'Taille ', ct.v), ct.i)));

  // --- Durée
  const tient = st.duration === null || st.duration === undefined;
  const cbTient = h('input', { type: 'checkbox', checked: tient });
  cbTient.addEventListener('change', () => { st.duration = cbTient.checked ? null : Math.max(1, r2(dureeAnim(st.animation) || 3)); maj(); });
  const derniere = etat.etape === s.steps.length - 1;
  ins.append(h('div', { class: 'bloc' }, h('h3', {}, 'Durée'),
    h('div', { class: 'ligne' },
      h('div', { class: 'pousse' }, champ('Combien de temps (s)', nombre(tient ? '' : st.duration, { min: 0, step: 0.1, disabled: tient }, (v) => { st.duration = v ?? 0; maj(false); }))),
      h('div', { class: 'pousse' }, champ('Attente avant (s)', nombre(st.pause || 0, { min: 0, step: 0.1 }, (v) => { st.pause = v || 0; maj(false); })))),
    h('label', { class: 'ligne' }, cbTient, derniere ? 'Garder cette pose jusqu’à la prochaine scène' : 'Pas de durée : passer tout de suite à la suite'),
    st.animation && !pose && !estPoseFixe(st.animation) ? h('button', { onclick: () => { st.duration = r2(dureeAnim(st.animation)); maj(); } }, `Durée exacte de l’animation (${secondes(r2(dureeAnim(st.animation)))})`) : null));

  // --- Petite réplique
  const zone = h('textarea', { placeholder: 'Facultatif : ce qu’elle dit pendant cette étape (une bulle, sans ouvrir le dialogue).', maxlength: 160 }, st.say || '');
  zone.addEventListener('input', () => { if (zone.value.trim()) st.say = zone.value; else delete st.say; changer(); });
  zone.addEventListener('change', () => { rendreFrise(); appliquerSelection(); });
  ins.append(h('div', { class: 'bloc' }, h('h3', {}, 'Petite réplique', h('small', {}, 'facultatif')),
    zone,
    h('div', { class: 'ligne' },
      h('div', { class: 'pousse' }, champ('Affichée (s, vide = auto)', nombre(st.sayFor ?? '', { min: 1, step: 0.5 }, (v) => { if (v) st.sayFor = v; else delete st.sayFor; maj(false); }))),
      h('button', { style: 'align-self:end', onclick: () => { if (st.say?.trim()) win()?.b88DireBulle(st.say.trim(), st.sayFor, st.bulle); } }, '💬 Essayer')),
    h('p', { class: 'aide' }, 'Garde le ton de Niamh : tutoiement, espiègle, « on » pour le voyage.')));
  ins.append(blocStyleBulle(s, st, maj));

  // --- Décor
  ins.append(blocDecor(s, st, maj));

  // --- Actions
  ins.append(h('div', { class: 'bloc' }, h('div', { class: 'ligne' },
    h('button', { onclick: () => { if (etat.etape > 0) { const t = s.steps.splice(etat.etape, 1)[0]; s.steps.splice(--etat.etape, 0, t); maj(); appliquerSelection(); } } }, '← Avant'),
    h('button', { onclick: () => { if (etat.etape < s.steps.length - 1) { const t = s.steps.splice(etat.etape, 1)[0]; s.steps.splice(++etat.etape, 0, t); maj(); appliquerSelection(); } } }, 'Après →'),
    h('button', { onclick: dupliquerEtape }, 'Dupliquer'),
    h('button', { class: 'danger', onclick: supprimerEtape }, 'Supprimer'))));

  // --- Avancé
  const hb = st.hitbox || {};
  const majHb = (cle) => (v) => { st.hitbox = { ...(st.hitbox || data.avatar.hitbox || { width: 140, height: 145, offsetX: 0, offsetY: 0 }), [cle]: v ?? 0 }; maj(false); };
  ins.append(h('div', { class: 'bloc' }, h('details', { class: 'avance' }, h('summary', {}, 'Réglages avancés (zone cliquable)'),
    h('div', {},
      h('p', { class: 'aide' }, 'La zone où le visiteur peut cliquer sur Niamh pendant cette étape. Vide = celle de la scène.'),
      h('div', { class: 'ligne' },
        h('div', { class: 'pousse' }, champ('Largeur', nombre(hb.width, { min: 10 }, majHb('width')))),
        h('div', { class: 'pousse' }, champ('Hauteur', nombre(hb.height, { min: 10 }, majHb('height'))))),
      h('div', { class: 'ligne' },
        h('div', { class: 'pousse' }, champ('Décalage X', nombre(hb.offsetX, {}, majHb('offsetX')))),
        h('div', { class: 'pousse' }, champ('Décalage Y', nombre(hb.offsetY, {}, majHb('offsetY')))))))));
}

function rendreReglagesScene(ins, s) {
  const maj = (rendre = true) => { changer(); rendreListe(); rendreFrise(); if (rendre) rendreInspecteur(); };
  const t = s.trigger || (s.trigger = { type: 'load', delay: 0 });
  // --- Où et pour qui
  const pages = h('div', { class: 'cases' }, PAGES.map((p) => {
    const c = h('input', { type: 'checkbox', checked: s.pages.includes(p.id) });
    c.addEventListener('change', () => { s.pages = PAGES.map((x) => x.id).filter((id) => id === p.id ? c.checked : s.pages.includes(id)); maj(false); });
    return h('label', {}, c, p.nom);
  }));
  const appareils = h('div', { class: 'cases' }, [['pc', '🖥 PC'], ['mobile', '📱 Téléphone']].map(([id, nom]) => {
    const c = h('input', { type: 'checkbox', checked: s.devices.includes(id) });
    c.addEventListener('change', () => { s.devices = ['pc', 'mobile'].filter((x) => x === id ? c.checked : s.devices.includes(x)); maj(false); });
    return h('label', {}, c, nom);
  }));
  const actif = h('input', { type: 'checkbox', class: 'interrupteur', checked: !!s.enabled });
  actif.addEventListener('change', () => { s.enabled = actif.checked; maj(false); });
  ins.append(h('div', { class: 'bloc' }, h('h3', {}, 'Où et pour qui', h('label', { class: 'ligne' }, actif, h('small', {}, 'active'))),
    champ('Pages', pages), champ('Écrans', appareils),
    !s.devices.includes('mobile') ? h('p', { class: 'aide' }, 'Sans « Téléphone », Niamh joue une version simplifiée dans le coin de l’écran sur mobile.') : null,
    !s.pages.length ? h('p', { class: 'alerte-texte' }, 'Aucune page : la scène ne se jouera nulle part.') : null));

  // --- Quand
  const bloc = h('div', { class: 'bloc' }, h('h3', {}, 'Quand elle démarre'));
  bloc.append(selectEl(DECLENCHEURS.map((d) => [d[0], d[1]]), t.type, (v) => {
    s.trigger = { type: v, delay: t.delay || 0 };
    if (v === 'event') s.trigger.eventName = SIGNAUX_VISITE[0][0];
    if (AVEC_BLOC.includes(v)) { const z = zonesApercu()[0]; if (z) s.trigger.selector = `[data-niamh="${z.nom}"]`; }
    maj();
  }));
  if (AVEC_BLOC.includes(t.type)) {
    const zones = [...new Set(zonesApercu().map((z) => z.nom))];
    const m = /^\[data-niamh="([^"]+)"\]$/.exec(t.selector || '');
    const valeur = m ? m[1] : (t.selector ? '__css' : '');
    const opts = [['', '— choisir un repère —'], ...zones.map((z) => [z, z.replace(/-/g, ' ')]), ['__css', 'Autre (sélecteur CSS)']];
    if (m && !zones.includes(m[1])) opts.splice(1, 0, [m[1], m[1].replace(/-/g, ' ') + ' (pas sur cette page)']);
    bloc.append(champ('Quel bloc', selectEl(opts, valeur, (v) => { t.selector = v === '__css' ? (t.selector || '') : v ? `[data-niamh="${v}"]` : ''; maj(); })));
    if (valeur === '__css') bloc.append(h('input', { value: t.selector || '', placeholder: '#mon-bloc', onchange: (e) => { t.selector = e.target.value.trim(); maj(false); } }));
    if (t.type !== 'element-click') {
      bloc.append(champ('Quand il disparaît', selectEl([['hold', 'Elle termine sa scène'], ['stop', 'Elle s’arrête']], t.leave || 'hold', (v) => { t.leave = v; maj(false); })));
    }
    if (t.type === 'enter') {
      const c = curseur({ min: 0, max: 1, step: 0.05, valeur: Number(t.threshold ?? 0.5), format: (v) => Math.round(v * 100) + ' % visible', oninput: (v) => { t.threshold = v; changer(); } });
      bloc.append(h('div', { class: 'champ' }, h('label', {}, 'Seuil ', c.v), c.i));
    }
  }
  if (t.type === 'scroll') {
    const c = curseur({ min: 0, max: 100, step: 1, valeur: Number(t.scrollPct ?? 50), format: (v) => v + ' % de la page', oninput: (v) => { t.scrollPct = v; changer(); } });
    bloc.append(h('div', { class: 'champ' }, h('label', {}, 'Défilement ', c.v), c.i));
  }
  if (t.type === 'idle') bloc.append(champ('Après combien de secondes sans bouger', nombre(t.idleSeconds ?? 10, { min: 1 }, (v) => { t.idleSeconds = v || 10; maj(false); })));
  if (t.type === 'after-scene') {
    bloc.append(champ('Après la scène', selectEl([['', '— choisir —'], ...data.scenes.filter((x) => x !== s).map((x) => [x.id, x.name + ' (' + (x.pages.map(nomPage).join(', ') || '—') + ')'])], t.afterScene ?? '', (v) => { t.afterScene = v === '' ? null : Number(v); maj(false); })));
  }
  if (t.type === 'event') {
    const connu = SIGNAUX_VISITE.some((x) => x[0] === t.eventName);
    bloc.append(champ('Moment', selectEl([...SIGNAUX_VISITE, ['__autre', 'Autre signal…']], connu ? t.eventName : '__autre', (v) => { t.eventName = v === '__autre' ? 'b88:' : v; maj(); })));
    if (!connu) bloc.append(h('input', { value: t.eventName || '', placeholder: 'b88:mon-signal', onchange: (e) => { t.eventName = e.target.value.trim(); maj(false); } }));
  }
  if (t.type !== 'manual') bloc.append(champ('Délai avant de démarrer (s)', nombre(t.delay || 0, { min: 0, step: 0.5 }, (v) => { t.delay = v || 0; maj(false); })));
  ins.append(bloc);

  // --- Combien de fois
  const c = s.conditions || (s.conditions = {});
  const inter = h('input', { type: 'checkbox', checked: c.interruptible !== false });
  inter.addEventListener('change', () => { c.interruptible = inter.checked; maj(false); });
  ins.append(h('div', { class: 'bloc' }, h('h3', {}, 'Combien de fois'),
    selectEl(FREQUENCES, c.frequency || 'always', (v) => { c.frequency = v; maj(false); }),
    h('div', { class: 'ligne' },
      h('div', { class: 'pousse' }, champ('Pause entre deux fois (s)', nombre(c.cooldownSeconds || 0, { min: 0 }, (v) => { c.cooldownSeconds = v || 0; maj(false); }))),
      h('div', { class: 'pousse' }, champ('Priorité', nombre(s.priority || 0, { step: 1 }, (v) => { s.priority = v || 0; maj(false); })))),
    h('label', { class: 'ligne' }, inter, 'Une autre scène peut l’interrompre')));

  // --- À la fin
  const fin = s.end || (s.end = { action: 'hold', next: null, repeat: 1 });
  const blocFin = h('div', { class: 'bloc' }, h('h3', {}, 'À la fin'),
    selectEl([['hold', 'Elle garde sa dernière pose'], ['chain', 'Elle enchaîne une autre scène']], fin.action || 'hold', (v) => { fin.action = v; if (v !== 'chain') fin.next = null; maj(); }));
  if (fin.action === 'chain') {
    blocFin.append(champ('Scène suivante', selectEl([['', '— choisir —'], ...data.scenes.filter((x) => x !== s).map((x) => [x.id, x.name])], fin.next ?? '', (v) => { fin.next = v === '' ? null : Number(v); maj(); })),
      h('button', { onclick: () => {
        const suite = { ...clone(s), id: nouvelId(), name: s.name + ' (suite)', trigger: { type: 'manual', delay: 0 }, end: { action: 'hold', next: null, repeat: 1 } };
        suite.steps = suite.steps.slice(-1); nettoyerPoints(suite);
        data.scenes.push(suite); fin.next = suite.id; changer(); choisirScene(suite.id); toast('Scène suivante créée');
      } }, '+ Créer la scène suivante'));
  }
  blocFin.append(champ('Répéter la scène', selectEl([[1, 'Une fois'], [2, '2 fois'], [3, '3 fois'], [5, '5 fois'], [0, 'En boucle']], Number(fin.repeat ?? 1), (v) => { fin.repeat = Number(v); maj(); })));
  ins.append(blocFin);

  // --- Actions
  ins.append(h('div', { class: 'bloc' }, h('div', { class: 'ligne' },
    h('button', { onclick: () => {
      const copie = { ...clone(s), id: nouvelId(), name: s.name + ' (copie)' };
      data.scenes.push(copie); changer(); choisirScene(copie.id); toast('Scène dupliquée');
    } }, 'Dupliquer la scène'),
    h('button', { class: 'danger', onclick: () => {
      if (!confirm(`Supprimer la scène « ${s.name} » ?`)) return;
      data.scenes = data.scenes.filter((x) => x !== s);
      for (const x of data.scenes) { if (String(x.end?.next) === String(s.id)) { x.end.action = 'hold'; x.end.next = null; } }
      etat.sceneId = null; changer(); toutRendre(); appliquerSelection(); toast('Scène supprimée (Ctrl+Z pour annuler)');
    } }, 'Supprimer'))));
}

// ---------------------------------------------------------------
// Bulles : forme, côté, queue
// ---------------------------------------------------------------
// Petite bulle de démonstration (mêmes classes que sur le site).
function miniBulle(style, texte = 'Coucou !') {
  const forme = style?.forme || 'classique';
  const cote = style?.cote || 'haut';
  const queue = style?.queue || 'pointe';
  const b = h('div', { class: `b88-bulle forme-${forme} queue-${queue} queue-${QUEUE_DU_COTE[cote] || 'bas'}` }, texte);
  b.style.setProperty('--queue-pos', (style?.queuePos ?? 50) + '%');
  return b;
}
function blocStyleBulle(s, st, maj) {
  const style = st.bulle || {};
  const regler = (cle, v, rendre = true) => {
    st.bulle = { ...(st.bulle || {}), [cle]: v };
    changer(); if (rendre) rendreInspecteur();
    if (st.say?.trim()) win()?.b88DireBulle(st.say.trim(), 60, st.bulle);
  };
  const bloc = h('div', { class: 'bloc' }, h('h3', {}, 'Bulle', h('small', {}, st.say?.trim() ? 'forme et queue' : 'écris une réplique pour la voir')));
  bloc.append(h('div', { class: 'formes' }, FORMES.map(([id, nom]) => h('button', {
    class: 'forme' + ((style.forme || 'classique') === id ? ' actif' : ''), title: nom, onclick: () => regler('forme', id),
  }, miniBulle({ ...style, forme: id }, nom)))));
  bloc.append(champ('Où par rapport à Niamh', h('div', { class: 'rotations' }, COTES.map(([id, nom]) => h('button', {
    class: (style.cote || 'haut') === id ? 'actif' : '', onclick: () => regler('cote', id),
  }, nom)))));
  bloc.append(champ('Queue', selectEl(QUEUES, style.queue || 'pointe', (v) => regler('queue', v))));
  const cq = curseur({ min: 5, max: 95, step: 1, valeur: Number(style.queuePos ?? 50), format: (v) => v + ' %', oninput: (v) => regler('queuePos', v, false) });
  const cx = curseur({ min: -150, max: 150, step: 1, valeur: Number(style.dx) || 0, format: (v) => v + ' px', oninput: (v) => regler('dx', v, false) });
  const cy = curseur({ min: -150, max: 150, step: 1, valeur: Number(style.dy) || 0, format: (v) => v + ' px', oninput: (v) => regler('dy', v, false) });
  bloc.append(h('div', { class: 'champ' }, h('label', {}, 'Place de la queue ', cq.v), cq.i),
    h('details', { class: 'avance' }, h('summary', {}, 'Décaler la bulle'), h('div', {},
      h('div', { class: 'champ' }, h('label', {}, 'Horizontal ', cx.v), cx.i),
      h('div', { class: 'champ' }, h('label', {}, 'Vertical ', cy.v), cy.i))),
    h('button', { onclick: () => {
      s.steps.forEach((x) => { x.bulle = clone(st.bulle || {}); }); changer(); toast('Style appliqué à toutes les étapes de la scène');
    } }, 'Même bulle pour toute la scène'));
  return bloc;
}

// Bulle du dialogue (quand le visiteur parle à Niamh) : la forme vaut
// pour tout le site ; la pointe suit Niamh comme avant.
function rendreInspecteurRepliques(ins) {
  const actuelle = data.avatar.bulle?.forme || 'classique';
  ins.append(h('div', { class: 'bloc' }, h('h3', {}, 'Bulle du dialogue'),
    h('p', { class: 'aide' }, 'La bulle qui s’ouvre quand un visiteur clique sur Niamh pour lui parler. La forme choisie vaut pour tout le site.'),
    h('div', { class: 'formes' }, FORMES.map(([id, nom]) => h('button', {
      class: 'forme' + (actuelle === id ? ' actif' : ''), title: nom,
      onclick: () => {
        data.avatar.bulle = { ...(data.avatar.bulle || {}), forme: id };
        changer(); rendreInspecteur();
        try { docApercu()?.dispatchEvent(new CustomEvent('b88:bulle-style', { detail: data.avatar.bulle })); } catch { /* aperçu pas prêt */ }
      },
    }, miniBulle({ forme: id, queue: 'pointe', cote: 'haut' }, nom)))),
    h('p', { class: 'aide' }, 'Pour la voir en vrai : clique sur Niamh sur le site de test une fois exporté. Les petites bulles des scènes se règlent étape par étape (onglet Scènes).')));
}

// ---------------------------------------------------------------
// Décor : objets posés autour de Niamh
// ---------------------------------------------------------------
function objetsVisibles(s, i) {
  return (s.objets || []).filter((o) => (Number(o.de) || 0) <= i && (o.a === null || o.a === undefined || i <= Number(o.a)));
}
function ajouterObjet(s, type) {
  const w = win();
  s.objets ||= [];
  const o = { id: 'o' + Date.now().toString(36), type, taille: 1, devant: false, miroir: false, de: etat.etape, a: null };
  if (w) {
    const pos = w.characterGetPosition();
    // Un objet de plus = un peu plus loin, en alternant droite et gauche.
    const deja = objetsVisibles(s, etat.etape).length;
    const sens = deja % 2 === 0 ? 1 : -1;
    const ecart = (90 + 70 * Math.floor(deja / 2) + (OBJETS[type].hauteur * OBJETS[type].vb[0] / OBJETS[type].vb[1]) / 2) * (Number(w.characterScale) || 1);
    let x = pos.x + sens * ecart;
    if (x < 20 || x > w.innerWidth - 20) x = pos.x - sens * ecart;
    placerObjetIci(o, x, pos.y);
  }
  s.objets.push(o);
  etat.objetId = o.id;
  changer(); rendreFrise(); rendreInspecteur(); appliquerSelection();
  toast(`${OBJETS[type].nom} ajouté : glisse-le sur la page pour le placer`);
}
function blocDecor(s, st, maj) {
  const bloc = h('div', { class: 'bloc' }, h('h3', {}, 'Décor', h('small', {}, 'arbres, chaises, feu…')));
  const palette = h('div', { class: 'palette' });
  for (const g of GROUPES_OBJETS) {
    palette.append(h('div', { class: 'palette-titre' }, g));
    for (const [type, o] of Object.entries(OBJETS).filter(([, o]) => o.groupe === g)) {
      palette.append(h('button', { class: 'vignette', title: 'Ajouter : ' + o.nom, onclick: () => ajouterObjet(s, type), html: svgObjet(type) }));
    }
  }
  const ouvrir = h('details', { class: 'avance', open: etat.paletteOuverte !== false }, h('summary', {}, '+ Ajouter un objet'), h('div', {}, palette));
  ouvrir.addEventListener('toggle', () => { etat.paletteOuverte = ouvrir.open; });
  bloc.append(ouvrir);
  const ici = objetsVisibles(s, etat.etape);
  const ailleurs = (s.objets || []).length - ici.length;
  if (!ici.length) bloc.append(h('p', { class: 'aide' }, 'Aucun objet à cette étape.' + (ailleurs ? ` (${ailleurs} ailleurs dans la scène)` : '')));
  const etapes = s.steps.map((_, i) => [i, 'étape ' + (i + 1)]);
  for (const o of ici) {
    const def = OBJETS[o.type];
    const ct = curseur({ min: 0.2, max: 3, step: 0.05, valeur: Number(o.taille) || 1, format: (v) => '×' + v.toFixed(2), oninput: (v) => { o.taille = v; changer(); } });
    const devant = h('input', { type: 'checkbox', checked: !!o.devant });
    devant.onchange = () => { o.devant = devant.checked; changer(); appliquerSelection(); };
    const miroir = h('input', { type: 'checkbox', checked: !!o.miroir });
    miroir.onchange = () => { o.miroir = miroir.checked; changer(); appliquerSelection(); };
    bloc.append(h('div', { class: 'objet-ligne' + (String(o.id) === String(etat.objetId) ? ' actif' : ''), onclick: () => { etat.objetId = o.id; } },
      h('div', { class: 'objet-tete' }, h('span', { class: 'objet-icone', html: svgObjet(o.type) }), h('b', {}, def?.nom || o.type),
        h('button', { class: 'icone', title: 'Dupliquer', onclick: () => { const c = { ...clone(o), id: 'o' + Date.now().toString(36) }; s.objets.push(c); changer(); rendreInspecteur(); appliquerSelection(); } }, '⧉'),
        h('button', { class: 'icone danger', title: 'Retirer', onclick: () => { s.objets = s.objets.filter((x) => x !== o); changer(); rendreFrise(); rendreInspecteur(); appliquerSelection(); } }, '✕')),
      h('div', { class: 'champ' }, h('label', {}, 'Taille ', ct.v), ct.i),
      h('div', { class: 'ligne' }, h('label', { class: 'ligne' }, devant, 'devant Niamh'), h('label', { class: 'ligne' }, miroir, 'retourné')),
      h('div', { class: 'ligne' }, 'De',
        selectEl(etapes, Number(o.de) || 0, (v) => { o.de = Number(v); if (o.a !== null && o.a < o.de) o.a = o.de; maj(); appliquerSelection(); }),
        'à', selectEl([['', 'la fin'], ...etapes], o.a ?? '', (v) => { o.a = v === '' ? null : Math.max(Number(v), Number(o.de) || 0); maj(); appliquerSelection(); })),
      o.at?.mobile ? h('p', { class: 'aide' }, '📱 place propre au téléphone') : null));
  }
  if (ici.length) bloc.append(h('p', { class: 'aide' }, 'Glisse un objet sur la page pour le déplacer. Un objet « devant » passe devant Niamh.'));
  return bloc;
}

// ---------------------------------------------------------------
// Poses
// ---------------------------------------------------------------
function enregistrerCommePose(st) {
  const nom = prompt('Nom de la pose (ex. « Assise rêveuse ») :', st.animation);
  if (!nom?.trim()) return;
  const pose = {
    id: 'p' + Date.now().toString(36), nom: nom.trim(), animation: st.animation,
    temps: r2(Number(st.frame) || 0), rotationY: Number(st.rotation?.y) || 0, taille: Number(st.size) > 0 ? Number(st.size) : 1,
  };
  data.poses.push(pose);
  st.pose = pose.id; delete st.frame;
  changer(); rendreFrise(); rendreInspecteur();
  toast(`Pose « ${pose.nom} » enregistrée`);
}
function rendreListePoses() {
  const ul = $('liste-poses');
  const q = $('recherche-poses').value.trim().toLowerCase();
  ul.replaceChildren();
  const liste = data.poses.filter((p) => !q || p.nom.toLowerCase().includes(q) || p.animation.toLowerCase().includes(q));
  if (!liste.length) ul.append(h('li', { class: 'vide' }, data.poses.length ? 'Rien trouvé.' : 'Aucune pose pour l’instant. Crée-en une : choisis une animation, fige l’image qui te plaît, donne-lui un nom.'));
  for (const p of liste) {
    const usages = data.scenes.reduce((n, s) => n + s.steps.filter((st) => String(st.pose) === String(p.id)).length, 0);
    ul.append(h('li', { class: String(p.id) === String(etat.poseId) ? 'actif' : '', onclick: () => { etat.poseId = p.id; rendreListePoses(); rendreInspecteur(); appliquerSelection(); } },
      h('div', { class: 'titre' }, h('span', {}, '📌 ' + p.nom)),
      h('div', { class: 'sous' }, h('span', {}, p.animation + ' · ' + secondes(p.temps)), usages ? h('span', { class: 'pastille' }, usages + ' étape' + (usages > 1 ? 's' : '')) : null)));
  }
}
function nouvellePose() {
  const p = { id: 'p' + Date.now().toString(36), nom: 'Nouvelle pose', animation: 'Standing', temps: 0, rotationY: 0, taille: 1 };
  data.poses.push(p); etat.poseId = p.id; changer();
  rendreListePoses(); rendreInspecteur(); appliquerSelection();
}
function appliquerPose() {
  const w = win(); if (!w) return;
  const p = poseParId(etat.poseId);
  w.characterMoveTo(w.innerWidth / 2, w.innerHeight * 0.12);
  if (!p) { w.characterSetSize(1.6); w.characterRotate(0, 0, 0); w.characterPlay('Standing'); return; }
  w.characterSetSize(Number(p.taille) > 0 ? Number(p.taille) * 1.6 : 1.6);
  w.characterRotate(0, Number(p.rotationY) || 0, 0);
  w.characterPlayAt(p.animation, Number(p.temps) || 0);
}
function rendreInspecteurPose(ins) {
  const p = poseParId(etat.poseId);
  if (!p) {
    ins.append(h('div', { class: 'bloc' }, h('h3', {}, 'Poses'),
      h('p', { class: 'aide' }, 'Une pose, c’est une animation figée sur l’image exacte qui te plaît, avec son orientation et sa taille. Tu la réutilises ensuite dans n’importe quelle étape de scène ; si tu la retouches ici, toutes les scènes suivent.'),
      h('button', { class: 'principal', onclick: nouvellePose }, '+ Nouvelle pose'),
      h('p', { class: 'aide' }, 'Pour une image Instagram, le studio photo reste là : ', h('a', { href: 'https://lostbutfree.github.io/lostbutfree-claude/assistant-bivouac88/studio-photo.html', target: '_blank', style: 'color:var(--accent)' }, 'ouvrir le studio photo'), '.')));
    return;
  }
  const w = win();
  const nom = h('input', { value: p.nom });
  nom.addEventListener('input', () => { p.nom = nom.value; changer(); rendreListePoses(); });
  ins.append(h('div', { class: 'bloc' }, h('h3', {}, 'Pose'), champ('Nom', nom)));
  const bloc = h('div', { class: 'bloc' }, h('h3', {}, 'Animation de départ', h('small', {}, p.animation)));
  bloc.append(choixAnimation({ actuelle: p.animation, avecPoses: false, onchoix: (n) => { p.animation = n; p.temps = 0; changer(); rendreListePoses(); rendreInspecteur(); appliquerPose(); } }));
  const duree = Math.max(0.01, dureeAnim(p.animation) || 0.01);
  if (duree > 0.1) {
    const c = curseur({ min: 0, max: r2(duree), step: 0.01, valeur: Number(p.temps) || 0, format: secondes,
      oninput: (v) => { p.temps = v; w?.characterPlayAt(p.animation, v); changer(); }, onchange: () => rendreListePoses() });
    let enLecture = false;
    const btnLire = h('button', { onclick: () => {
      enLecture = !enLecture; btnLire.textContent = enLecture ? '❄ Figer ici' : '▶ Voir bouger';
      if (enLecture) w?.characterPlay(p.animation);
      else appliquerPose();
    } }, '▶ Voir bouger');
    bloc.append(h('div', { class: 'champ' }, h('label', {}, 'Image figée ', c.v), c.i), h('div', { class: 'ligne' }, btnLire,
      h('button', { onclick: () => { c.i.value = Math.max(0, Number(c.i.value) - 1 / 30); c.i.dispatchEvent(new Event('input')); } }, '◀ image'),
      h('button', { onclick: () => { c.i.value = Math.min(duree, Number(c.i.value) + 1 / 30); c.i.dispatchEvent(new Event('input')); } }, 'image ▶')));
  } else bloc.append(h('p', { class: 'aide' }, 'Pose fixe : pas d’image à choisir.'));
  ins.append(bloc);
  const cr = curseur({ min: -180, max: 180, step: 1, valeur: Number(p.rotationY) || 0, format: (v) => v + '°', oninput: (v) => { p.rotationY = v; w?.characterRotate(0, v, 0); changer(); } });
  const ct = curseur({ min: 0.3, max: 3, step: 0.05, valeur: Number(p.taille) || 1, format: (v) => '×' + v.toFixed(2), oninput: (v) => { p.taille = v; w?.characterSetSize(v * 1.6); changer(); } });
  ins.append(h('div', { class: 'bloc' }, h('h3', {}, 'Orientation et taille', h('small', {}, 'valeurs par défaut')),
    h('div', { class: 'champ' }, h('label', {}, 'Rotation ', cr.v), cr.i), h('div', { class: 'champ' }, h('label', {}, 'Taille ', ct.v), ct.i),
    h('p', { class: 'aide' }, 'Reprises quand tu choisis cette pose dans une étape (ajustables ensuite). Ici Niamh est montrée en grand pour bien voir.')));
  const s = sceneCourante(); const st = etapeCourante();
  ins.append(h('div', { class: 'bloc' }, h('div', { class: 'ligne' },
    s && st ? h('button', { class: 'principal', onclick: () => {
      st.pose = p.id; st.animation = p.animation; delete st.frame; st.rotation = { x: 0, y: Number(p.rotationY) || 0, z: 0 }; st.size = Number(p.taille) || 1;
      changer(); etat.vue = 'scenes'; toutRendre(); appliquerSelection(); toast(`Pose mise dans « ${s.name} », étape ${etat.etape + 1}`);
    } }, `Utiliser dans « ${s.name} » (étape ${etat.etape + 1})`) : null,
    h('button', { onclick: () => { const copie = { ...clone(p), id: 'p' + Date.now().toString(36), nom: p.nom + ' (copie)' }; data.poses.push(copie); etat.poseId = copie.id; changer(); rendreListePoses(); rendreInspecteur(); } }, 'Dupliquer'),
    h('button', { class: 'danger', onclick: () => {
      const usages = data.scenes.flatMap((x) => x.steps).filter((x) => String(x.pose) === String(p.id));
      if (!confirm(usages.length ? `Cette pose sert dans ${usages.length} étape(s). Elles garderont l’animation « ${p.animation} » figée au même endroit. Supprimer ?` : `Supprimer « ${p.nom} » ?`)) return;
      usages.forEach((x) => { delete x.pose; x.animation = p.animation; x.frame = p.temps; });
      data.poses = data.poses.filter((x) => x !== p); etat.poseId = null; changer(); rendreListePoses(); rendreInspecteur(); appliquerSelection();
    } }, 'Supprimer'))));
}

// ---------------------------------------------------------------
// Vérification et export
// ---------------------------------------------------------------
function verifier() {
  const noms = new Set(nomsAnimations());
  const pb = [];
  for (const s of data.scenes) {
    const ici = (txt, etape = null) => pb.push({ s, etape, txt });
    if (!s.name?.trim()) ici('scène sans nom');
    if (!s.steps.length) ici('aucune étape');
    if (s.enabled && !s.pages.length) ici('active mais sur aucune page');
    if (s.enabled && !s.devices.length) ici('active mais sur aucun écran');
    if (AVEC_BLOC.includes(s.trigger?.type) && !s.trigger.selector) ici('démarre sur un bloc, mais aucun bloc choisi');
    if (s.trigger?.type === 'event' && !(s.trigger.eventName || '').replace('b88:', '')) ici('signal de démarrage vide');
    if (s.trigger?.type === 'after-scene' && !data.scenes.some((x) => String(x.id) === String(s.trigger.afterScene))) ici('« après une autre scène » : scène introuvable');
    if (s.end?.action === 'chain') {
      if (!data.scenes.some((x) => String(x.id) === String(s.end.next))) ici('enchaîne vers une scène introuvable');
      else if (String(s.end.next) === String(s.id)) ici('s’enchaîne vers elle-même (utilise plutôt « En boucle »)');
    }
    s.steps.forEach((st, i) => {
      if (st.pose && !poseParId(st.pose)) ici('pose supprimée', i);
      const anim = poseParId(st.pose)?.animation || st.animation;
      if (!anim) ici('pas d’animation', i);
      else if (noms.size && !noms.has(anim)) ici(`animation inconnue « ${anim} »`, i);
      if (!s.points[st.at]) ici('pas d’endroit (pose-la sur la page)', i);
    });
    (s.objets || []).forEach((o) => {
      if (!OBJETS[o.type]) ici(`objet inconnu « ${o.type} »`);
      else if (!o.at) ici(`objet « ${OBJETS[o.type].nom} » sans place`);
    });
  }
  return pb;
}
function donneesExport() {
  const d = clone(data);
  d.scenes.forEach(nettoyerPoints);
  return { version: 2, exportedAt: new Date().toISOString(), avatar: d.avatar, poses: d.poses, scenes: d.scenes };
}
function ouvrirExport() {
  figerPile();
  const pb = verifier();
  const zone = $('verifications'); zone.replaceChildren();
  if (!pb.length) zone.append(h('p', { class: 'ok' }, `✓ Tout est en ordre : ${data.scenes.length} scènes, ${data.poses.length} poses.`));
  else {
    zone.append(h('p', {}, `${pb.length} point(s) à regarder (l’export reste possible) :`));
    zone.append(h('ul', {}, pb.map((x) => h('li', {}, h('a', { onclick: () => {
      $('fenetre-export').close(); etat.vue = 'scenes'; choisirScene(x.s.id);
      if (x.etape !== null) { etat.etape = x.etape; etat.onglet = 'etape'; } else etat.onglet = 'scene';
      toutRendre(); appliquerSelection();
    } }, x.s.name || 'Sans nom'), x.etape !== null ? `, étape ${x.etape + 1}` : '', ' : ', x.txt))));
  }
  $('fenetre-export').showModal();
}
function marquerExporte() {
  jsonExporte = JSON.stringify(data); majEtat();
}
$('btn-exporter').onclick = ouvrirExport;
$('btn-fermer-export').onclick = () => $('fenetre-export').close();
$('btn-telecharger').onclick = () => {
  const blob = new Blob([JSON.stringify(donneesExport(), null, 2) + '\n'], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: 'scenes-v2.json' });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  marquerExporte(); toast('scenes-v2.json téléchargé');
};
$('btn-copier').onclick = async () => {
  try { await navigator.clipboard.writeText(JSON.stringify(donneesExport(), null, 2) + '\n'); marquerExporte(); toast('Contenu copié'); }
  catch { toast('Copie refusée par le navigateur : utilise le téléchargement'); }
};

// ---------------------------------------------------------------
// Barre du haut, vues, raccourcis
// ---------------------------------------------------------------
$('choix-page').append(...PAGES.map((p) => h('option', { value: p.id, selected: p.id === etat.page }, p.nom)));
$('choix-page').onchange = (e) => { etat.page = e.target.value; garderPrefs(); arreter(false); rendreListe(); chargerApercu(); };
$('choix-tenue').append(...TENUES.map(([v, t]) => h('option', { value: v, selected: v === etat.tenue }, t)));
$('choix-tenue').onchange = (e) => { etat.tenue = e.target.value; garderPrefs(); chargerApercu(); };
document.querySelectorAll('#choix-appareil button').forEach((b) => {
  b.classList.toggle('actif', b.dataset.appareil === etat.appareil);
  b.onclick = () => {
    etat.appareil = b.dataset.appareil; garderPrefs(); arreter(false);
    document.querySelectorAll('#choix-appareil button').forEach((x) => x.classList.toggle('actif', x === b));
    rendreInspecteur(); chargerApercu();
  };
});
document.querySelectorAll('.onglets button').forEach((b) => { b.onclick = () => changerVue(b.dataset.vue); });
function changerVue(vue) {
  arreter(false);
  etat.vue = vue; toutRendre(); appliquerSelection();
}
document.querySelectorAll('.filtres button').forEach((b) => {
  b.classList.toggle('actif', b.dataset.filtre === etat.filtre);
  b.onclick = () => { etat.filtre = b.dataset.filtre; garderPrefs(); document.querySelectorAll('.filtres button').forEach((x) => x.classList.toggle('actif', x === b)); rendreListe(); };
});
$('recherche-scenes').oninput = (e) => { etat.recherche = e.target.value; rendreListe(); };
$('recherche-poses').oninput = () => rendreListePoses();
$('btn-nouvelle-scene').onclick = nouvelleScene;
$('btn-nouvelle-pose').onclick = nouvellePose;
$('nom-scene').oninput = (e) => { const s = sceneCourante(); if (s) { s.name = e.target.value; changer(); rendreListe(); } };
$('btn-jouer').onclick = () => (etat.joue ? arreter() : jouer(0));
$('btn-jouer-ici').onclick = () => jouer(etat.etape);
$('btn-stop').onclick = () => arreter();
$('btn-zones').classList.toggle('actif', etat.zones);
$('btn-zones').onclick = () => { etat.zones = !etat.zones; $('btn-zones').classList.toggle('actif', etat.zones); garderPrefs(); };
$('btn-recharger').onclick = chargerApercu;
$('btn-annuler').onclick = annuler;
$('btn-refaire').onclick = refaire;
addEventListener('beforeunload', (e) => { if (JSON.stringify(data) !== jsonExporte) e.preventDefault(); });

document.addEventListener('keydown', (e) => {
  const saisie = e.target.closest('input, textarea, select, [contenteditable]');
  const ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && e.key.toLowerCase() === 's') { e.preventDefault(); ouvrirExport(); return; }
  if (saisie) return;
  if (ctrl && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? refaire() : annuler(); return; }
  if (ctrl && e.key.toLowerCase() === 'y') { e.preventDefault(); refaire(); return; }
  if (etat.vue !== 'scenes') return;
  const s = sceneCourante(); if (!s) return;
  if (e.key === ' ') { e.preventDefault(); etat.joue ? arreter() : jouer(0); }
  else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    etat.etape = Math.max(0, Math.min(s.steps.length - 1, etat.etape + (e.key === 'ArrowRight' ? 1 : -1)));
    arreter(false); rendreFrise(); rendreInspecteur(); appliquerSelection();
  } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); supprimerEtape(); }
  else if (ctrl && e.key.toLowerCase() === 'd') { e.preventDefault(); dupliquerEtape(); }
});

function toutRendre() {
  document.body.dataset.vue = etat.vue;
  document.querySelectorAll('.onglets button').forEach((b) => b.classList.toggle('actif', b.dataset.vue === etat.vue));
  document.querySelectorAll('.colonne.gauche > section').forEach((sec) => { sec.hidden = sec.dataset.pour !== etat.vue; });
  document.querySelector('.frise-zone').hidden = etat.vue !== 'scenes';
  $('astuce').textContent = etat.vue === 'poses'
    ? 'Glisse Niamh pour mieux la voir. Les réglages de la pose sont à droite.'
    : 'Clique sur la page pour y poser Niamh, glisse-la pour ajuster, molette pour défiler.';
  rendreListe(); rendreListePoses(); rendreFrise(); rendreInspecteur(); majEtat();
}

toutRendre();
chargerApercu();
