// objets.js — décor que les scènes peuvent poser autour de Niamh.
// Chaque objet est un petit dessin SVG (aucun fichier à télécharger).
// Le bas du dessin (y = hauteur du viewBox) est posé au sol, sur le point
// choisi dans l'Atelier. « hauteur » = taille en pixels à ×1 sur PC
// (Niamh mesure environ 275 px) ; sur téléphone tout est réduit comme elle.
//
// Pour ajouter un objet : une entrée de plus ici, il apparaît aussitôt dans
// la palette de l'Atelier.

const BOIS = '#7a4e2a', BOIS_FONCE = '#5a371b', FEUILLE = '#4f8a3c', FEUILLE_CLAIRE = '#6fae4f', SAPIN = '#2f5d3a';

export const OBJETS = {
  arbre: {
    nom: 'Arbre', groupe: 'Nature', hauteur: 360, vb: [120, 160],
    svg: `<path d="M54 160 L56 98 Q50 86 40 82 L44 78 Q54 84 58 90 L60 70 L64 70 L64 92 Q72 84 82 80 L84 84 Q72 90 66 100 L68 160 Z" fill="${BOIS}"/>
      <circle cx="60" cy="52" r="34" fill="${FEUILLE}"/><circle cx="32" cy="70" r="24" fill="${FEUILLE}"/><circle cx="90" cy="68" r="26" fill="${FEUILLE}"/>
      <circle cx="48" cy="40" r="20" fill="${FEUILLE_CLAIRE}"/><circle cx="78" cy="44" r="16" fill="${FEUILLE_CLAIRE}"/><circle cx="28" cy="64" r="10" fill="${FEUILLE_CLAIRE}"/>`,
  },
  sapin: {
    nom: 'Sapin', groupe: 'Nature', hauteur: 330, vb: [100, 160],
    svg: `<rect x="44" y="132" width="12" height="28" fill="${BOIS_FONCE}"/>
      <path d="M50 4 L74 46 L62 46 L84 86 L68 86 L94 134 L6 134 L32 86 L16 86 L38 46 L26 46 Z" fill="${SAPIN}"/>
      <path d="M50 4 L62 26 L50 22 L38 26 Z M50 46 L66 74 L50 68 Z" fill="#3e7a4b"/>`,
  },
  buisson: {
    nom: 'Buisson', groupe: 'Nature', hauteur: 70, vb: [120, 60],
    svg: `<ellipse cx="60" cy="58" rx="56" ry="4" fill="rgba(0,0,0,.15)"/><circle cx="34" cy="38" r="22" fill="${FEUILLE}"/><circle cx="64" cy="30" r="28" fill="${FEUILLE}"/><circle cx="92" cy="40" r="20" fill="${FEUILLE}"/>
      <rect x="12" y="38" width="98" height="20" rx="10" fill="${FEUILLE}"/><circle cx="56" cy="22" r="12" fill="${FEUILLE_CLAIRE}"/><circle cx="84" cy="34" r="7" fill="#d84a5a"/><circle cx="40" cy="30" r="5" fill="#d84a5a"/>`,
  },
  rocher: {
    nom: 'Rocher', groupe: 'Nature', hauteur: 55, vb: [100, 60],
    svg: `<path d="M6 60 L14 30 L34 12 L62 8 L84 22 L96 60 Z" fill="#8d8a84"/><path d="M34 12 L62 8 L84 22 L60 26 Z" fill="#a9a59e"/><path d="M14 30 L34 12 L40 34 L24 60 L6 60 Z" fill="#77746e"/>`,
  },
  champignon: {
    nom: 'Champignon', groupe: 'Nature', hauteur: 42, vb: [60, 60],
    svg: `<path d="M24 60 L26 32 L36 32 L38 60 Z" fill="#f3ead8"/><path d="M4 34 Q30 -8 56 34 Z" fill="#d23b2f"/><circle cx="20" cy="22" r="4" fill="#fff"/><circle cx="36" cy="16" r="5" fill="#fff"/><circle cx="44" cy="28" r="3" fill="#fff"/>`,
  },
  fleurs: {
    nom: 'Fleurs', groupe: 'Nature', hauteur: 40, vb: [80, 50],
    svg: `<path d="M20 50 Q18 34 22 22 M40 50 L40 16 M60 50 Q62 36 58 26" stroke="${FEUILLE}" stroke-width="3" fill="none"/>
      <g fill="#f5c542"><circle cx="22" cy="20" r="7"/></g><circle cx="22" cy="20" r="3" fill="#b5651d"/>
      <g fill="#e86fa0"><circle cx="40" cy="12" r="8"/></g><circle cx="40" cy="12" r="3" fill="#fff3c4"/>
      <g fill="#8fb8ff"><circle cx="58" cy="24" r="6"/></g><circle cx="58" cy="24" r="2.5" fill="#fff"/>`,
  },
  chaise: {
    nom: 'Chaise de camping', groupe: 'Bivouac', hauteur: 110, vb: [80, 100],
    svg: `<path d="M14 100 L56 46 M66 100 L24 46" stroke="#3a3a3a" stroke-width="4"/><path d="M18 22 L22 62 L58 62 L62 22 Z" fill="#c4572d"/><path d="M14 60 L66 60 L62 70 L18 70 Z" fill="#a8461f"/>
      <path d="M16 20 L16 64 M64 20 L64 64" stroke="#3a3a3a" stroke-width="4"/>`,
  },
  table: {
    nom: 'Table pliante', groupe: 'Bivouac', hauteur: 95, vb: [120, 80],
    svg: `<rect x="4" y="14" width="112" height="9" rx="2" fill="#c9a06a"/><rect x="4" y="22" width="112" height="3" fill="#a57c48"/><path d="M14 25 L32 80 M32 25 L14 80 M88 25 L106 80 M106 25 L88 80" stroke="#4a4a4a" stroke-width="3.5"/>
      <rect x="20" y="4" width="14" height="10" rx="2" fill="#e8e4da"/><path d="M34 6 Q40 8 34 12" stroke="#e8e4da" stroke-width="2" fill="none"/>`,
  },
  buche: {
    nom: 'Souche', groupe: 'Bivouac', hauteur: 55, vb: [70, 60],
    svg: `<rect x="8" y="14" width="54" height="46" fill="${BOIS}"/><ellipse cx="35" cy="14" rx="27" ry="9" fill="#c99a63"/><ellipse cx="35" cy="14" rx="16" ry="5" fill="none" stroke="#a87a45" stroke-width="2"/><ellipse cx="35" cy="14" rx="6" ry="2" fill="#a87a45"/>
      <path d="M18 24 L18 56 M30 26 L30 58 M46 24 L46 56" stroke="${BOIS_FONCE}" stroke-width="2"/>`,
  },
  tente: {
    nom: 'Tente', groupe: 'Bivouac', hauteur: 150, vb: [180, 110],
    svg: `<path d="M4 110 L90 8 L176 110 Z" fill="#3f6e4e"/><path d="M90 8 L176 110 L120 110 Z" fill="#335a40"/><path d="M90 30 L62 110 L118 110 Z" fill="#20352a"/><path d="M90 30 L76 110 L104 110 Z" fill="#2c4a37"/>
      <path d="M90 8 L90 2" stroke="#555" stroke-width="3"/><path d="M0 110 L180 110" stroke="rgba(0,0,0,.2)" stroke-width="3"/>`,
  },
  feu: {
    nom: 'Feu de camp', groupe: 'Bivouac', hauteur: 75, vb: [100, 80],
    svg: `<ellipse cx="50" cy="76" rx="44" ry="5" fill="rgba(0,0,0,.18)"/><path d="M14 74 L86 58 M14 58 L86 74" stroke="${BOIS}" stroke-width="9" stroke-linecap="round"/>
      <g class="b88-flamme"><path d="M50 4 Q74 34 64 58 Q50 70 36 58 Q26 34 50 4 Z" fill="#f08a24"/><path d="M50 24 Q64 44 58 60 Q50 66 42 60 Q36 44 50 24 Z" fill="#f9c74f"/></g>`,
  },
  lanterne: {
    nom: 'Lanterne', groupe: 'Bivouac', hauteur: 48, vb: [40, 60],
    svg: `<path d="M12 6 Q20 -2 28 6" stroke="#333" stroke-width="3" fill="none"/><rect x="8" y="10" width="24" height="6" rx="2" fill="#333"/><rect x="10" y="16" width="20" height="34" rx="4" fill="#ffd66b" opacity=".9"/>
      <path d="M10 16 L10 50 M30 16 L30 50 M20 16 L20 50" stroke="#333" stroke-width="2"/><rect x="6" y="50" width="28" height="10" rx="2" fill="#333"/>`,
  },
  canne: {
    nom: 'Canne à pêche', groupe: 'Voyage', hauteur: 230, vb: [120, 160],
    svg: `<path d="M20 160 L108 8" stroke="#3b2a1a" stroke-width="3.5" stroke-linecap="round"/><path d="M20 160 L38 129" stroke="#1d1d1d" stroke-width="6" stroke-linecap="round"/>
      <circle cx="36" cy="138" r="7" fill="#9aa3ab" stroke="#555" stroke-width="2"/><path d="M108 8 Q114 70 112 120" stroke="#cfd8dc" stroke-width="1" fill="none"/>
      <ellipse cx="112" cy="124" rx="4" ry="6" fill="#e74c3c"/><path d="M108 124 L116 124" stroke="#fff" stroke-width="2"/>`,
  },
  velo: {
    nom: 'Vélo', groupe: 'Voyage', hauteur: 115, vb: [180, 110],
    svg: `<circle cx="38" cy="72" r="34" fill="none" stroke="#222" stroke-width="6"/><circle cx="142" cy="72" r="34" fill="none" stroke="#222" stroke-width="6"/>
      <path d="M38 72 L74 30 L130 30 L142 72 M74 30 L92 72 L38 72 M92 72 L130 30 M122 14 L130 30 M66 22 L84 22" stroke="#5d6b3a" stroke-width="6" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M116 14 L132 12" stroke="#222" stroke-width="5" stroke-linecap="round"/><rect x="132" y="34" width="34" height="26" rx="5" fill="#2e2e2e"/><rect x="14" y="34" width="34" height="26" rx="5" fill="#2e2e2e"/>`,
  },
  sac: {
    nom: 'Sac à dos', groupe: 'Voyage', hauteur: 70, vb: [70, 80],
    svg: `<path d="M24 8 Q35 0 46 8" stroke="#5b3f1f" stroke-width="4" fill="none"/><rect x="8" y="8" width="54" height="72" rx="14" fill="#a0522d"/><rect x="16" y="40" width="38" height="28" rx="6" fill="#8a4524"/>
      <path d="M8 26 Q35 34 62 26" stroke="#6e3a1c" stroke-width="3" fill="none"/><rect x="31" y="48" width="8" height="5" rx="1" fill="#d9b44a"/>`,
  },
  panneau: {
    nom: 'Panneau', groupe: 'Voyage', hauteur: 120, vb: [100, 120],
    svg: `<rect x="45" y="20" width="10" height="100" fill="${BOIS_FONCE}"/><path d="M8 14 L82 14 L94 28 L82 42 L8 42 Z" fill="#c9a06a" stroke="${BOIS_FONCE}" stroke-width="3"/>
      <path d="M92 52 L18 52 L6 66 L18 80 L92 80 Z" fill="#c9a06a" stroke="${BOIS_FONCE}" stroke-width="3"/><path d="M18 28 L72 28 M30 66 L80 66" stroke="${BOIS_FONCE}" stroke-width="3" stroke-linecap="round"/>`,
  },
};

export const GROUPES_OBJETS = ['Nature', 'Bivouac', 'Voyage'];

// Dessin complet (balise <svg>) d'un objet.
export function svgObjet(type) {
  const o = OBJETS[type];
  if (!o) return '';
  return `<svg viewBox="0 0 ${o.vb[0]} ${o.vb[1]}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${o.svg}</svg>`;
}

// Taille à l'écran (px) d'un objet, à l'échelle de Niamh.
export function tailleObjet(type, taille = 1, echelle = 1) {
  const o = OBJETS[type];
  if (!o) return { l: 0, h: 0 };
  const h = o.hauteur * (Number(taille) > 0 ? Number(taille) : 1) * echelle;
  return { l: h * o.vb[0] / o.vb[1], h };
}
