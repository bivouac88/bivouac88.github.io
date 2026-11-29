// quiz.js — le petit quiz de Niamh sur le voyage.
//
// Les questions sont fabriquées à partir des vraies données de l'API
// (étapes faites seulement) et de quelques faits fixes sur Tito. Chaque
// réponse attendue est un nombre : Niamh compare, avec une marge.
// Ton : voir CHARTE-TON.md (elle taquine Tito ou elle-même, jamais le
// visiteur).

const fmt = n => Number(n || 0).toLocaleString("fr-FR");

export function questionsDuQuiz(trip, maintenant = new Date()) {
  const t = trip?.totaux || {};
  const questions = [];

  // Faits fixes (voir bibliotheque.json / knowledge.json).
  questions.push({
    id: "naissance",
    question: "Facile pour commencer : en quelle année Tito est-il né ? Indice : c'est dans le nom du site.",
    reponse: 1988,
    marge: 0,
    // « 88 » tout court compte aussi.
    accepte: n => n === 88 || n === 1988,
    explication: "1988, d'où le 88 de Bivouac88."
  });

  if (Number(t.km_total) > 0) {
    questions.push({
      id: "km_total",
      question: "Combien de kilomètres fait le parcours prévu, à ton avis ? Une estimation, je ne suis pas exigeante.",
      reponse: Math.round(Number(t.km_total)),
      marge: 0.1,
      explication: `Le parcours prévu fait ${fmt(t.km_total)} km. Pour l'instant : Tito change souvent d'avis.`
    });
  }

  if (Number(t.jours) > 0) {
    questions.push({
      id: "jours",
      question: "En combien d'étapes est découpé le parcours prévu ?",
      reponse: Number(t.jours),
      marge: 0.1,
      explication: `${fmt(t.jours)} étapes prévues. Prévues, hein.`
    });
  }

  if (Number(t.jours_faits) > 0) {
    questions.push({
      id: "km_faits",
      question: "Combien de kilomètres a-t-on déjà parcourus ?",
      reponse: Math.round(Number(t.km_faits)),
      marge: 0.1,
      explication: `On a parcouru ${fmt(t.km_faits)} km. Tito les a sentis passer, moi non.`
    });
  }

  if (Number(t.denivele_fait) > 0) {
    questions.push({
      id: "denivele",
      question: "Et en dénivelé, combien de mètres a-t-on grimpés jusqu'ici ?",
      reponse: Math.round(Number(t.denivele_fait)),
      marge: 0.15,
      explication: `${fmt(t.denivele_fait)} m de grimpette. J'ai tout fait au fond de la sacoche, évidemment.`
    });
  }

  const depart = trip?.depart ? new Date(trip.depart) : null;
  if (depart && !isNaN(depart)) {
    const jours = Math.ceil((depart - maintenant) / 86400000);
    if (jours > 1) {
      questions.push({
        id: "depart",
        question: "Dans combien de jours part-on ? Je compte tous les soirs, moi.",
        reponse: jours,
        marge: 0.05,
        explication: `Départ dans ${fmt(jours)} jours. Tito, lui, refait ses sacoches.`
      });
    }
  }

  return questions;
}

// Lit le premier nombre d'une réponse : « 2 200 », « 2200 km », « 2,2k ».
export function lireNombre(texte) {
  const brut = String(texte || "").replace(/(\d)[\s  .](?=\d{3}\b)/g, "$1");
  const m = brut.match(/(\d+(?:[.,]\d+)?)\s*(k\b|mille)?/i);
  if (!m) return null;
  let n = Number(m[1].replace(",", "."));
  if (m[2]) n *= 1000;
  return isNaN(n) ? null : n;
}

export function corriger(question, nombre) {
  const juste = question.accepte
    ? question.accepte(nombre)
    : Math.abs(nombre - question.reponse) <= Math.max(1, question.reponse * question.marge);

  if (juste) {
    return `Bravo ! ${question.explication} Tu fais mieux que Tito, et ce n'était pas difficile.`;
  }

  const proche = !question.accepte &&
    Math.abs(nombre - question.reponse) <= question.reponse * question.marge * 3;

  if (proche) {
    return `Presque ! ${question.explication} (Je donne le point quand même ? Non. Mais c'était bien tenté.)`;
  }

  return nombre > question.reponse
    ? `Trop ! ${question.explication} Tu surestimes Tito, c'est gentil pour lui.`
    : `Moins… non, plus ! Plus que ça ! ${question.explication} Tu sous-estimes Tito. Il le mérite un peu.`;
}
