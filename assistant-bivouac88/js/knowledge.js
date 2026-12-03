import { saisonDemandee, feteDemandee } from "./saison.js";
import { joursDuVoyage } from "./jours-voyage.js";
export async function loadKnowledge() {
  const knowledgeUrl = new URL("../data/knowledge.json", import.meta.url);
  const bibliothequeUrl = new URL("../data/bibliotheque.json", import.meta.url);
  const poissonsUrl = new URL("../../bivouac88/peche/poissons.json", import.meta.url);
  // Même API que les pages (B88.API, commun.js), adresse de secours sinon.
  const voyageApiUrl = (
    (typeof window !== "undefined" && window.B88 && window.B88.API) ||
    "https://script.google.com/macros/s/AKfycbyptX2-OXsxh8yXqk9Hi_ygvcxP1_4vD0AT-KzZPcTFzR9AfEKHbQnBvgi3Pvw5a-LL/exec"
  ) + "?public=1";
  // Chargement de la base de connaissances habituelle
  const response = await fetch(knowledgeUrl, {
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(
      `Impossible de charger la base de connaissances : ${response.status}`
    );
  }

  const knowledge = await response.json();

  // Chargement des totaux et des étapes depuis la source publique du site
  try {
    const voyageResponse = await fetch(voyageApiUrl, {
      cache: "no-store"
    });

    if (!voyageResponse.ok) {
      throw new Error(`Erreur HTTP ${voyageResponse.status}`);
    }

    const voyageData = await voyageResponse.json();

    if (!voyageData.totaux || !Array.isArray(voyageData.etapes)) {
      throw new Error("Format des données du voyage invalide");
    }

    knowledge.tripData = voyageData;

  } catch (error) {
    console.warn(
      "[Niamh] Impossible de charger les totaux et étapes :",
      error
    );

    knowledge.tripData = {
      totaux: {},
      etapes: []
    };
  }

  // Position, chiffres et date : réponses calculées depuis l'API publique
  // (mêmes chiffres que les pages, une étape de retard sur la position).
  const computedIntents = buildComputedIntents(knowledge.tripData);

  // Bibliothèque (cuisine, bivouac, vélo, histoire…) et « du jour »
  // (mot du soir de la dernière étape publiée).
  let bibliotheque = { entrees: [] };
  try {
    const rep = await fetch(bibliothequeUrl, { cache: "no-store" });
    if (rep.ok) bibliotheque = await rep.json();
  } catch (error) {
    console.warn("[Niamh] Bibliothèque indisponible :", error);
  }

  // Messages d'ouverture et descriptions de page (engine.js).
  knowledge.pages = bibliotheque.pages || {};

  // Ce qu'elle dit d'elle-même quand sa tenue change (engine.js).
  knowledge.saisons = bibliotheque.saisons || {};
  knowledge.saison = saisonDemandee();
  knowledge.fete = feteDemandee(); // jour spécial (fin_annee…) ou null

  // Jours du voyage (anniversaires, caps de km, nouveau pays…) : ce que
  // Niamh fête en ouvrant le dialogue (js/jours-voyage.js, engine.js).
  knowledge.joursVoyageTextes = bibliotheque.jours_voyage || {};
  let contoursPays = null;
  try {
    const rep = await fetch(new URL("../../bivouac88/peche/pays.json", import.meta.url));
    if (rep.ok) contoursPays = await rep.json();
  } catch (error) {
    console.warn("[Niamh] Contours des pays indisponibles :", error);
  }
  knowledge.joursVoyage = joursDuVoyage(knowledge.tripData, contoursPays);

  // Poissons de saison (même fichier que la page Météo et pêche).
  let poissons = null;
  try {
    const rep = await fetch(poissonsUrl);
    if (rep.ok) poissons = await rep.json();
  } catch (error) {
    console.warn("[Niamh] Poissons indisponibles :", error);
  }

  computedIntents.push(
    ...buildLibraryIntents(bibliotheque, knowledge.tripData),
    ...buildDailyIntents(knowledge.tripData),
    ...buildExtraIntents(knowledge.tripData, poissons),
    ...buildActionIntents()
  );

  // Les intentions de knowledge.json (bonjour, ça va, aide, rubriques du
  // site…) restent ; une entrée calculée ou de la bibliothèque portant le
  // même identifiant les remplace.
  const ids = new Set(computedIntents.map(i => i.id));

  knowledge.intents = [
    ...(knowledge.intents || []).filter(i => !ids.has(i.id)),
    ...computedIntents
  ];

  return knowledge;
}

// --------------------------------------------------
// RÉPONSES CALCULÉES (position, chiffres, date)
// --------------------------------------------------

// Questions dont la réponse est calculée (position, chiffres, date).
const COMPUTED_KEYS = new Set([
  "region_actuelle",
  "pays_actuel",
  "poi_du_moment",
  "jour_actuel",
  "date_actuelle",
  "km_total_parcouru",
  "km_total_prévu",
  "denivele_cumule",
  "jours_velo"
]);

const fmtNombre = n => Number(n || 0).toLocaleString("fr-FR");

// Dernière étape réalisée. L'API ne renvoie que les étapes publiées et
// la toute prochaine (fait: false) : on ne regarde que les premières.
function derniereEtapeFaite(etapes) {
  const faites = (etapes || []).filter(e => e && e.fait === true);
  return faites.length ? faites[faites.length - 1] : null;
}

function reponsePosition(trip) {
  const etapes = trip?.etapes || [];
  const derniere = derniereEtapeFaite(etapes);

  if (derniere?.arrivee) {
    return `D'après le grimoire, la dernière étape publiée arrive à ${derniere.arrivee}. ` +
      "Mais le site garde toujours une étape de retard, par sécurité : où on dort vraiment ce soir, c'est un secret. Même pour moi.";
  }

  if (etapes.length) {
    return "Pour l'instant, aucune étape n'est publiée : officiellement, on n'est nulle part. C'est très reposant.";
  }

  return "Je n'arrive pas à ouvrir le grimoire pour l'instant. Réessaie dans un moment ?";
}

function reponseChiffres(key, trip) {
  const t = trip?.totaux || {};

  if (t.jours === undefined) {
    return "Je n'arrive pas à joindre les chiffres pour l'instant. Réessaie dans un moment ?";
  }

  switch (key) {
    case "km_total_parcouru":
      return `On a parcouru ${fmtNombre(t.km_faits)} km sur ${fmtNombre(t.km_total)} prévus. Il en reste un peu. Beaucoup. Ne lui dis pas.`;
    case "km_total_prévu":
      return `Le parcours prévu fait ${fmtNombre(t.km_total)} km, en ${fmtNombre(t.jours)} étapes. Pour l'instant : Tito change d'avis plus vite que de chaussettes.`;
    case "denivele_cumule":
      return `On a grimpé ${fmtNombre(t.denivele_fait)} m sur ${fmtNombre(t.denivele_total)} prévus. Moi, je n'ai rien senti.`;
    case "jours_velo":
      return `${fmtNombre(t.jours_faits)} ${t.jours_faits > 1 ? "étapes faites" : "étape faite"} sur ${fmtNombre(t.jours)}. On avance, une sacoche après l'autre.`;
    default:
      return null;
  }
}

function reponseDate(key) {
  const maintenant = new Date();

  if (key === "jour_actuel") {
    const jour = maintenant.toLocaleDateString("fr-FR", { weekday: "long" });
    return `On est ${jour}. Je le sais, j'ai un calendrier dans la tête. Enfin, dans le navigateur.`;
  }

  return `On est le ${maintenant.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  })}.`;
}

// Façons de poser chaque question (reprises de l'ancien onglet
// public_Niamh, plus quelques ajouts).
const FORMULATIONS = {
  "region_actuelle": [
    "où êtes-vous actuellement",
    "dans quelle région êtes-vous",
    "vous êtes dans quel coin",
    "vous êtes situés où",
    "quelle est votre région actuelle",
    "vous vous trouvez dans quelle région",
    "c'est où en ce moment",
    "où es-tu",
    "t'es où",
    "tu es où",
    "où est tito",
    "où en est tito",
    "où êtes-vous",
    "vous êtes où",
    "où dormez-vous ce soir",
    "où dors-tu ce soir"
  ],
  "pays_actuel": [
    "dans quel pays êtes-vous",
    "vous êtes dans quel pays actuellement",
    "vous êtes où dans le monde",
    "quel pays traversez-vous",
    "vous êtes toujours en Belgique",
    "vous voyagez dans quel pays"
  ],
  "poi_du_moment": [
    "quel est le point d'intérêt du moment",
    "vous visitez quoi actuellement",
    "c'est quoi le lieu du moment",
    "où êtes-vous arrêtés",
    "quel endroit découvrez-vous",
    "vous êtes chez qui",
    "quelle est votre découverte actuelle"
  ],
  "jour_actuel": [
    "quel jour sommes-nous",
    "on est quel jour",
    "c'est quel jour aujourd'hui",
    "tu peux me donner le jour",
    "nous sommes quel jour de la semaine",
    "quel jour de la semaine est-ce",
    "aujourd'hui on est lundi ou mardi"
  ],
  "date_actuelle": [
    "quelle est la date",
    "on est le combien",
    "nous sommes le combien aujourd'hui",
    "tu connais la date du jour",
    "donne-moi la date",
    "quel jour sommes-nous dans le calendrier",
    "c'est quoi la date d'aujourd'hui"
  ],
  "km_total_parcouru": [
    "combien de kilomètres avez-vous parcourus",
    "vous avez déjà roulé combien de kilomètres",
    "quelle distance avez-vous faite",
    "combien de bornes au compteur",
    "vous en êtes à combien de kilomètres",
    "quelle distance avez-vous déjà avalée",
    "combien de km sont déjà derrière vous",
    "combien de km",
    "combien de kilomètres"
  ],
  "km_total_prévu": [
    "combien de kilomètres sont prévus",
    "quelle distance totale est prévue",
    "combien de kilomètres compte le voyage",
    "quelle est la distance du parcours",
    "vous avez combien de kilomètres à faire au total",
    "quelle distance devez-vous parcourir"
  ],
  "denivele_cumule": [
    "quel dénivelé avez-vous réalisé",
    "combien de mètres de dénivelé",
    "vous avez grimpé combien de mètres",
    "quel est le dénivelé cumulé",
    "combien de mètres avez-vous avalés en montée",
    "ça grimpe beaucoup"
  ],
  "jours_velo": [
    "combien de jours avez-vous roulé",
    "combien de journées à vélo",
    "vous pédalez depuis combien de jours",
    "combien de jours de vélo avez-vous déjà faits",
    "vous avez roulé combien de temps en nombre de jours",
    "depuis combien de jours"
  ]
};

export function buildComputedIntents(trip = {}) {
  const intents = [];

  for (const key of COMPUTED_KEYS) {
    const formulations = FORMULATIONS[key] || [];
    if (!formulations.length) continue;

    let answer;

    if (key === "region_actuelle" || key === "pays_actuel" || key === "poi_du_moment") {
      answer = reponsePosition(trip);
    } else if (key === "jour_actuel" || key === "date_actuelle") {
      answer = reponseDate(key);
    } else {
      answer = reponseChiffres(key, trip);
    }

    if (!answer) continue;

    intents.push({
      id: `sheet_${key}`,
      label: key.replace(/_/g, " "),
      keywords: formulations,
      answers: [answer],
      source: "sheet",
      conversational: false
    });
  }

  return intents;
}

// --------------------------------------------------
// BIBLIOTHÈQUE ET « DU JOUR »
// --------------------------------------------------

const sansAccents = v => String(v || "")
  .toLocaleLowerCase("fr")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .trim();

// Villes déjà publiées (étapes faites + la prochaine) : seules celles-ci
// peuvent être évoquées. Une entrée « ville » d'une ville à venir
// dévoilerait le parcours, elle reste donc inactive.
function villesPubliees(trip) {
  const villes = new Set();
  (trip?.etapes || []).forEach(e => {
    if (e?.depart) villes.add(sansAccents(e.depart));
    if (e?.arrivee) villes.add(sansAccents(e.arrivee));
  });
  return villes;
}

// Une entrée peut avoir des réponses selon la saison (answers_saison :
// printemps, ete, automne, hiver, et _autre pour les saisons non citées),
// pour les questions sur la tenue de Niamh. Un jour spécial (fin_annee…)
// passe avant la saison quand l'entrée prévoit une réponse pour lui.
function reponsesDe(entree, saison, fete) {
  const parSaison = entree.answers_saison;
  if (parSaison && typeof parSaison === "object") {
    const liste = (fete && parSaison[fete]) || parSaison[saison] || parSaison._autre;
    if (Array.isArray(liste) && liste.length) return liste;
  }
  return Array.isArray(entree.answers) ? entree.answers : [];
}

export function buildLibraryIntents(bibliotheque = {}, trip = {}, saison = saisonDemandee(), fete = feteDemandee()) {
  const publiees = villesPubliees(trip);

  return (bibliotheque.entrees || [])
    .filter(e => e && e.id && Array.isArray(e.keywords) && reponsesDe(e, saison, fete).length)
    .filter(e => !e.ville || publiees.has(sansAccents(e.ville)))
    .map(e => ({
      id: `lib_${e.id}`,
      label: e.theme ? `${e.theme} : ${e.id.replace(/_/g, " ")}` : e.id.replace(/_/g, " "),
      keywords: e.keywords,
      answers: reponsesDe(e, saison, fete),
      source: "sheet",
      conversational: e.conversational === true
    }));
}

// Le mot du soir que Tito écrit déjà pour chaque étape (note.commentaire,
// note.avis) et la météo de cette étape. Uniquement la dernière étape
// FAITE : le retard d'une étape s'applique tout seul.
export function buildDailyIntents(trip = {}) {
  const derniere = derniereEtapeFaite(trip?.etapes);
  const note = derniere?.note || {};
  const meteo = derniere?.meteo || null;
  const intents = [];

  const mot = String(note.commentaire || "").trim();
  const avis = String(note.avis || "").trim();

  intents.push({
    id: "jour_anecdote",
    label: "la dernière anecdote",
    keywords: ["derniere anecdote", "anecdote", "raconte une anecdote", "quoi de neuf", "il s est passe quoi", "une histoire du voyage", "raconte moi", "mot du soir", "des nouvelles"],
    answers: [mot
      ? `Le dernier mot du soir de Tito, étape ${derniere.jour} : « ${mot} » Le reste est dans le journal et sur la page Étapes.`
      : "Pas encore de mot du soir publié. Tito écrit quand il a du réseau. Et de l'énergie. Et quand il ne pleut pas."],
    source: "sheet",
    conversational: false
  });

  intents.push({
    id: "jour_humeur",
    label: "l'humeur de Tito",
    keywords: ["humeur", "il est de bonne humeur", "comment va tito", "tito va bien", "le moral", "il est fatigue", "comment il va"],
    answers: [avis
      ? `Son avis sur la dernière étape publiée : « ${avis} » Moi, je trouve qu'il se plaint beaucoup pour quelqu'un qui a choisi de faire ça.`
      : "Tito va bien, d'après le grimoire. Enfin, il n'a rien écrit de contraire. Pour l'instant."],
    source: "sheet",
    conversational: false
  });

  if (meteo && typeof meteo === "object") {
    const morceaux = [];
    if (meteo.tmax !== undefined) morceaux.push(`${meteo.tmax} °C au plus chaud`);
    if (meteo.pluie !== undefined) morceaux.push(`${meteo.pluie} mm de pluie`);
    if (meteo.vent !== undefined) morceaux.push(`du vent jusqu'à ${meteo.vent} km/h`);

    if (morceaux.length) {
      intents.push({
        id: "jour_meteo_etape",
        label: "la météo de la dernière étape",
        keywords: ["quel temps il a fait", "meteo de l etape", "il a plu", "temps hier", "meteo d hier"],
        answers: [`Sur la dernière étape publiée : ${morceaux.join(", ")}. J'étais au sec, moi. Dans la sacoche.`],
        source: "sheet",
        conversational: false
      });
    }
  }

  return intents;
}

// --------------------------------------------------
// RECORDS, COMPTE À REBOURS, POISSONS DU MOIS
// --------------------------------------------------

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet",
  "août", "septembre", "octobre", "novembre", "décembre"];
const GROUPES_MER = new Set(["plats", "gadidés", "pélagiques", "sparidés", "mer"]);

function poissonsDuMois(poissons, mois) {
  const liste = Array.isArray(poissons?.especes) ? poissons.especes : [];
  const rang = r => (/^Statut : commune/i.test(r[5] || "") ? 0 : /^Statut : indigène/i.test(r[5] || "") ? 1 : 2);

  return liste
    .filter(r => Array.isArray(r) && String(r[3] || "").charAt(mois) === "1" && !GROUPES_MER.has(r[2]))
    .sort((a, b) => rang(a) - rang(b) || String(a[0]).localeCompare(String(b[0]), "fr"))
    .map(r => r[0]);
}

export function buildExtraIntents(trip = {}, poissons = null, maintenant = new Date()) {
  const t = trip?.totaux || {};
  const intents = [];

  // Records. Par prudence (comme resume.html), le trajet n'est nommé que
  // si l'étape est déjà faite : jamais une ville à venir.
  const rk = t.record_km && typeof t.record_km === "object" ? t.record_km : null;
  const rd = t.record_denivele && typeof t.record_denivele === "object" ? t.record_denivele : null;
  const faits = new Set((trip?.etapes || []).filter(e => e && e.fait).map(e => Number(e.jour)));
  const trajet = rec => (faits.has(Number(rec.jour)) && rec.depart && rec.arrivee
    ? `, de ${rec.depart} à ${rec.arrivee}`
    : "");
  intents.push({
    id: "calc_records",
    label: "les records",
    keywords: ["record", "records", "plus longue etape", "plus grosse etape", "plus gros denivele", "etape la plus dure", "meilleure etape"],
    answers: [rk || rd
      ? [
          rk ? `La plus longue étape : l'étape ${rk.jour}${trajet(rk)}, ${fmtNombre(rk.km)} km.` : "",
          rd ? `Le plus gros dénivelé : l'étape ${rd.jour}, ${fmtNombre(rd.denivele)} m de grimpette.` : "",
          "Tito en parle encore. Souvent."
        ].filter(Boolean).join(" ")
      : "Pas encore de record : aucune étape publiée. Le premier jour, tout sera un record. Pratique."],
    source: "sheet",
    conversational: false
  });

  // Compte à rebours avant le départ (trip.depart = « 2026-12-20T08:00 »).
  const depart = trip?.depart ? new Date(trip.depart) : null;
  if (depart && !isNaN(depart)) {
    const jours = Math.ceil((depart - maintenant) / 86400000);
    intents.push({
      id: "calc_depart",
      label: "le départ",
      keywords: ["quand part", "date de depart", "c est quand le depart", "compte a rebours", "dans combien de temps", "dans combien de jours", "quand tu pars", "quand partez", "quand pars", "quand commence le voyage", "depart"],
      answers: [jours > 1
        ? `Départ le ${depart.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}, dans ${jours} jours. Je compte. Tito, lui, fait ses sacoches. Et les défait. Et les refait.`
        : jours === 1
          ? "Départ demain ! Je ne stresse pas du tout. (Je stresse énormément.)"
          : "On est partis ! Le compte à rebours est fini, maintenant c'est le compteur de kilomètres qui tourne."],
      source: "sheet",
      conversational: false
    });
  }

  // Poissons du mois (eau douce).
  const mois = maintenant.getMonth();
  const noms = poissonsDuMois(poissons, mois);
  if (noms.length) {
    const premiers = noms.slice(0, 6);
    intents.push({
      id: "calc_poissons_mois",
      label: "les poissons du mois",
      keywords: ["poisson du mois", "poissons du mois", "quel poisson", "quels poissons", "poissons ce mois ci", "que pecher", "quoi pecher", "pecher en ce moment", "peche ce mois ci", "pecher ce mois ci", "on peche quoi"],
      answers: [`En ${MOIS[mois]}, côté eau douce : ${premiers.join(", ")}${noms.length > premiers.length ? `, et ${noms.length - premiers.length} autres` : ""}. Vérifie toujours les règles du coin, la page Météo et pêche les donne. Moi, je regarde de loin : ils ont des yeux bizarres.`],
      source: "sheet",
      conversational: false
    });
  }

  return intents;
}

// --------------------------------------------------
// ACTIONS : ouvrir une page, lancer la visite
// --------------------------------------------------

const PAGES_DU_SITE = [
  { id: "hub", url: "index.html", noms: ["l accueil", "accueil", "hub"] },
  { id: "resume", url: "bivouac88/resume.html", noms: ["le resume", "resume"] },
  { id: "etapes", url: "bivouac88/etapes.html", noms: ["les etapes", "etapes"] },
  { id: "stats", url: "bivouac88/stats.html", noms: ["les stats", "stats", "statistiques"] },
  { id: "journal", url: "bivouac88/journal.html", noms: ["le journal", "journal", "carnet"] },
  { id: "meteo", url: "bivouac88/peche/meteo.html", noms: ["la meteo", "meteo", "la peche", "peche"] },
  { id: "poi", url: "bivouac88/carte-poi.html", noms: ["la carte des points utiles", "points utiles", "carte des poi", "poi"] }
];

export function buildActionIntents() {
  const verbes = ["emmene moi", "emmene moi a", "emmene moi sur", "amene moi", "amene moi a", "ouvre", "va sur", "va a", "aller sur", "aller a", "montre moi", "je veux voir", "conduis moi", "conduis moi a"];

  return PAGES_DU_SITE.map(page => ({
    id: `aller_${page.id}`,
    label: `aller sur ${page.noms[0]}`,
    keywords: page.noms.flatMap(nom => verbes.map(v => `${v} ${nom}`)),
    answers: ["C'est parti, suis-moi ! (Je marche devant, évidemment.)"],
    action: { type: "page", url: page.url },
    source: "sheet",
    conversational: true
  }));
}

export function pickAnswer(intent) {
  if (!intent || !Array.isArray(intent.answers) || !intent.answers.length) {
    return "Je n'ai pas encore cette information dans mes sacoches.";
  }

  return intent.answers[
    Math.floor(Math.random() * intent.answers.length)
  ];
}
