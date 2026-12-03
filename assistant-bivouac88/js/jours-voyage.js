// Les jours du voyage : ce que Niamh fête en plus des saisons.
//
// Règle (Tito, 2026-12-02) : Niamh fête la nature et ses cycles, et le
// voyage. Jamais de fête religieuse.
//
// Deux sortes de jours :
// - des dates (anniversaires, compte à rebours, solstices…) : seulement
//   le jour même ;
// - des jalons du voyage (caps de 1 000 km, 100e jour, nouveau pays) :
//   annoncés une fois à chaque visiteur, le dernier atteint seulement.
//   Ils ne lisent que les étapes déjà publiées, donc la règle de
//   discrétion (une étape de retard) s'applique telle quelle.
//
// Les phrases sont dans data/bibliotheque.json, rubrique « jours_voyage »,
// avec des trous à remplir : {ans}, {km}, {jours}, {pays}, {j}.
// Ces jours ne changent pas la tenue de Niamh, seulement ce qu'elle dit
// en ouvrant le dialogue (engine.js), avant la remarque de saison.
//
// Pour tester : ?jour=anniv_site (ou cap_km, pays…) dans l'adresse, ou
// ?date=2027-04-01 pour faire comme si on était ce jour-là.

// Dates fixes (mois, jour) et l'année du premier anniversaire.
export const ANNIVERSAIRES = [
  // Création du dépôt GitHub du site : 11 octobre 2026.
  { id: 'anniv_site', mois: 10, jour: 11, annee: 2026 },
  // Arrivée de Niamh sur le site : 12 novembre 2026.
  { id: 'anniv_niamh', mois: 11, jour: 12, annee: 2026 },
];

// Solstices et équinoxes (mêmes dates que les saisons, js/saison.js).
export const CYCLES = [
  { id: 'equinoxe_printemps', mois: 3, jour: 20 },
  { id: 'solstice_ete', mois: 6, jour: 21 },
  { id: 'equinoxe_automne', mois: 9, jour: 22 },
  { id: 'solstice_hiver', mois: 12, jour: 21 },
];

// Compte à rebours avant le départ (jours restants).
export const COMPTE_A_REBOURS = [100, 30, 7, 1];

// Un cap tous les … km, une fête tous les … jours sur la route.
export const PAS_KM = 1000;
export const PAS_JOURS = 100;

const NOMS_PAYS = {
  AD: 'en Andorre', AT: 'en Autriche', BE: 'en Belgique', CH: 'en Suisse',
  CZ: 'en Tchéquie', DE: 'en Allemagne', DK: 'au Danemark', ES: 'en Espagne',
  FR: 'en France', GB: 'au Royaume-Uni', HR: 'en Croatie', IE: 'en Irlande',
  IT: 'en Italie', LI: 'au Liechtenstein', LU: 'au Luxembourg', MC: 'à Monaco',
  NL: 'aux Pays-Bas', PL: 'en Pologne', PT: 'au Portugal', SI: 'en Slovénie',
  SM: 'à Saint-Marin',
};

const JOUR_MS = 86400000;

// Minuit du jour, en heure locale.
function jourDe(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function ecart(de, a) {
  return Math.round((jourDe(a) - jourDe(de)) / JOUR_MS);
}

function memeJour(date, mois, jour) {
  return date.getMonth() + 1 === mois && date.getDate() === jour;
}

function parametre(nom) {
  if (typeof location === 'undefined') return null;
  return new URLSearchParams(location.search).get(nom);
}

// La date du jour, ou celle de ?date=AAAA-MM-JJ pour tester.
export function dateDuJour() {
  const forcee = parametre('date');
  const m = forcee && /^(\d{4})-(\d{2})-(\d{2})$/.exec(forcee);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date();
}

function dateDepart(trip) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(trip?.depart || ''));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

// --- Pays d'une étape (contours de bivouac88/peche/pays.json) ---------

function dansAnneau(x, y, a) {
  let dedans = false;
  for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
    if ((a[i][1] > y) !== (a[j][1] > y) && x < (a[j][0] - a[i][0]) * (y - a[i][1]) / (a[j][1] - a[i][1]) + a[i][0]) dedans = !dedans;
  }
  return dedans;
}

export function paysDe(contours, lat, lng) {
  for (const code in contours) {
    if (contours[code].some(a => dansAnneau(lng, lat, a))) return code;
  }
  // Au bord de l'eau, le point peut tomber juste hors du contour : le plus proche, à 35 km près.
  let meilleur = null;
  let distance = 0.35 * 0.35;
  for (const code in contours) {
    contours[code].forEach(a => a.forEach(p => {
      const d = (p[0] - lng) ** 2 + (p[1] - lat) ** 2;
      if (d < distance) { distance = d; meilleur = code; }
    }));
  }
  return meilleur;
}

function coordonnees(point) {
  if (Array.isArray(point) && point.length >= 2) return { lat: Number(point[0]), lng: Number(point[1]) };
  if (point && typeof point === 'object') {
    const lat = Number(point.lat);
    const lng = Number(point.lng ?? point.lon);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  }
  return null;
}

// Le dernier pays où une étape publiée est arrivée, s'il est nouveau
// (aucune étape publiée avant n'y était). Le pays de départ ne compte pas.
export function nouveauPays(trip, contours) {
  if (!contours) return null;
  const faites = (trip?.etapes || []).filter(e => e && e.fait === true);
  const vus = new Set();
  let dernier = null;
  faites.forEach((e, i) => {
    if (i === 0) {
      const dep = coordonnees(e.dep);
      const code = dep && paysDe(contours, dep.lat, dep.lng);
      if (code) vus.add(code);
    }
    const arr = coordonnees(e.arr);
    const code = arr && paysDe(contours, arr.lat, arr.lng);
    if (code && !vus.has(code)) { vus.add(code); dernier = code; }
  });
  return dernier;
}

// --- Les jours à fêter ------------------------------------------------
//
// Renvoie la liste des jours à fêter aujourd'hui : { id, cle, valeurs }.
// Les dates d'abord (elles ne durent qu'un jour), puis les jalons du
// voyage (ils attendent la visite suivante). `id` choisit les phrases dans
// la bibliothèque, `cle` est ce que la mémoire du visiteur retient pour
// ne pas le dire deux fois.
export function joursDuVoyage(trip = {}, contours = null, date = dateDuJour()) {
  const jours = [];
  const annee = date.getFullYear();
  const depart = dateDepart(trip);

  if (depart) {
    const reste = ecart(date, depart);
    if (reste === 0) {
      jours.push({ id: 'depart', cle: `depart-${annee}`, valeurs: {} });
    } else if (COMPTE_A_REBOURS.includes(reste)) {
      jours.push({ id: reste === 1 ? 'veille_depart' : 'compte_a_rebours', cle: `compte-${reste}`, valeurs: { j: reste } });
    } else if (reste < 0 && memeJour(date, depart.getMonth() + 1, depart.getDate())) {
      const ans = annee - depart.getFullYear();
      jours.push({ id: 'anniv_depart', cle: `anniv_depart-${annee}`, valeurs: { ans: ans > 1 ? `${ans} ans` : 'un an' } });
    }
  }

  for (const a of ANNIVERSAIRES) {
    if (memeJour(date, a.mois, a.jour) && annee > a.annee) {
      const ans = annee - a.annee;
      jours.push({ id: a.id, cle: `${a.id}-${annee}`, valeurs: { ans: ans > 1 ? `${ans} ans` : 'un an' } });
    }
  }

  for (const c of CYCLES) {
    if (memeJour(date, c.mois, c.jour)) jours.push({ id: c.id, cle: `${c.id}-${annee}`, valeurs: {} });
  }

  // Jalons : seulement une fois le voyage commencé.
  const t = trip?.totaux || {};
  const km = Number(t.km_faits) || 0;
  if (km >= PAS_KM) {
    const cap = Math.floor(km / PAS_KM) * PAS_KM;
    jours.push({ id: 'cap_km', cle: `cap_km-${cap}`, valeurs: { km: cap.toLocaleString('fr-FR') } });
  }

  if (depart && date >= depart) {
    const surLaRoute = ecart(depart, date) + 1; // le jour du départ est le 1er jour
    if (surLaRoute >= PAS_JOURS) {
      const palier = Math.floor(surLaRoute / PAS_JOURS) * PAS_JOURS;
      jours.push({ id: 'jours_route', cle: `jours_route-${palier}`, valeurs: { jours: palier } });
    }
  }

  const pays = nouveauPays(trip, contours);
  if (pays && NOMS_PAYS[pays]) {
    jours.push({ id: 'pays', cle: `pays-${pays}`, valeurs: { pays: NOMS_PAYS[pays] } });
  }

  // ?jour=… : force un jour pour tester (avec des valeurs d'exemple).
  const force = parametre('jour');
  if (force) {
    const exemple = { ans: 'un an', km: '2 000', jours: 100, pays: 'en France', j: 30 };
    const deja = jours.find(j => j.id === force);
    return [deja || { id: force, cle: `essai-${force}-${Date.now()}`, valeurs: exemple }];
  }

  return jours;
}

// Remplit les trous {ans}, {km}… d'une phrase.
export function remplir(phrase, valeurs = {}) {
  return String(phrase).replace(/\{(\w+)\}/g, (tout, nom) => (nom in valeurs ? valeurs[nom] : tout));
}
