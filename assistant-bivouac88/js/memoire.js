// memoire.js — ce dont Niamh se souvient du visiteur.
//
// Tout reste dans le navigateur du visiteur, rien n'est envoyé :
// - la conversation en cours (sessionStorage) : elle suit le visiteur de
//   page en page, et s'efface quand il ferme l'onglet ;
// - son prénom, s'il le donne, et le nombre de visites (localStorage) :
//   « re-bonjour Léa » à la visite suivante. « Oublie mon prénom » efface.
// Chaque accès est protégé : navigation privée ou stockage bloqué, Niamh
// fonctionne quand même, simplement sans mémoire.

const CLE_CONVERSATION = "b88-niamh-conversation-v1";
const CLE_VISITEUR = "b88-niamh-visiteur-v1";
const CLE_SESSION_COMPTEE = "b88-niamh-session-v1";

function lire(stockage, cle, defaut) {
  try {
    const brut = stockage.getItem(cle);
    return brut ? JSON.parse(brut) : defaut;
  } catch (erreur) {
    return defaut;
  }
}

function ecrire(stockage, cle, valeur) {
  try {
    stockage.setItem(cle, JSON.stringify(valeur));
  } catch (erreur) {
    // Stockage plein ou bloqué : tant pis pour la mémoire.
  }
}

function effacer(stockage, cle) {
  try {
    stockage.removeItem(cle);
  } catch (erreur) {
    // idem
  }
}

const session = typeof sessionStorage !== "undefined" ? sessionStorage : null;
const local = typeof localStorage !== "undefined" ? localStorage : null;

// --- Conversation (de page en page) ---------------------------------

export function lireConversation() {
  if (!session) return null;
  return lire(session, CLE_CONVERSATION, null);
}

export function ecrireConversation(etat) {
  if (!session) return;
  ecrire(session, CLE_CONVERSATION, etat);
}

// --- Visiteur (d'une visite à l'autre) ------------------------------

export function lireVisiteur() {
  if (!local) return {};
  return lire(local, CLE_VISITEUR, {}) || {};
}

function ecrireVisiteur(visiteur) {
  if (!local) return;
  ecrire(local, CLE_VISITEUR, visiteur);
}

export function retenirPrenom(prenom) {
  const visiteur = lireVisiteur();
  visiteur.prenom = prenom;
  ecrireVisiteur(visiteur);
}

export function oublierVisiteur() {
  if (local) effacer(local, CLE_VISITEUR);
  if (session) effacer(session, CLE_CONVERSATION);
}

// Compte une visite par session (pas à chaque page). Renvoie le visiteur
// avec `nouvelleSession` = true au premier appel de la session.
export function compterVisite() {
  const visiteur = lireVisiteur();
  let nouvelleSession = false;

  if (session && !lire(session, CLE_SESSION_COMPTEE, false)) {
    ecrire(session, CLE_SESSION_COMPTEE, true);
    nouvelleSession = true;
    visiteur.precedente = visiteur.derniere || null;
    visiteur.visites = (Number(visiteur.visites) || 0) + 1;
    visiteur.derniere = new Date().toISOString();
    ecrireVisiteur(visiteur);
  }

  return { ...visiteur, nouvelleSession };
}

// --- Ce qui a changé depuis la dernière visite ----------------------
//
// À chaque page, on garde un instantané des totaux (étapes et km faits).
// À la première page d'une nouvelle session, on le compare à l'instantané
// précédent : la différence reste en sessionStorage pour toute la session.
const CLE_DEPUIS = "b88-niamh-depuis-v1";

export function noterInstantane(totaux) {
  if (!session || !local) return null;

  const deja = lire(session, CLE_DEPUIS, undefined);
  if (deja !== undefined) return deja;

  // Données absentes (API injoignable) : on ne touche à rien.
  if (!totaux || totaux.jours_faits === undefined) return null;

  const visiteur = lireVisiteur();
  const avant = visiteur.instantane;
  const maintenant = {
    jours_faits: Number(totaux.jours_faits) || 0,
    km_faits: Number(totaux.km_faits) || 0,
    denivele_fait: Number(totaux.denivele_fait) || 0
  };

  let depuis = null;
  if (avant && maintenant.jours_faits > (Number(avant.jours_faits) || 0)) {
    depuis = {
      etapes: maintenant.jours_faits - (Number(avant.jours_faits) || 0),
      km: Math.max(0, maintenant.km_faits - (Number(avant.km_faits) || 0)),
      denivele: Math.max(0, maintenant.denivele_fait - (Number(avant.denivele_fait) || 0))
    };
  }

  ecrire(session, CLE_DEPUIS, depuis);
  visiteur.instantane = maintenant;
  ecrireVisiteur(visiteur);
  return depuis;
}

// --- La saison dont elle a déjà parlé ---------------------------------
//
// Le premier passage d'une nouvelle saison, Niamh remarque elle-même sa
// nouvelle tenue. On retient la dernière saison annoncée à ce visiteur.
export function saisonDejaAnnoncee(saison) {
  return lireVisiteur().saisonVue === saison;
}

export function noterSaisonAnnoncee(saison) {
  const visiteur = lireVisiteur();
  visiteur.saisonVue = saison;
  ecrireVisiteur(visiteur);
}

// --- Les jours du voyage dont elle a déjà parlé ------------------------
//
// Anniversaires, caps de km, nouveau pays… (js/jours-voyage.js) : chacun
// n'est dit qu'une fois à chaque visiteur.
export function jourDejaAnnonce(cle) {
  const vus = lireVisiteur().joursVus;
  return Array.isArray(vus) && vus.includes(cle);
}

export function noterJourAnnonce(cle) {
  const visiteur = lireVisiteur();
  const vus = Array.isArray(visiteur.joursVus) ? visiteur.joursVus : [];
  visiteur.joursVus = [...vus.filter(v => v !== cle), cle].slice(-40);
  ecrireVisiteur(visiteur);
}
