
// personality.js — Identité et personnalité de Niamh

const NAME = "Niamh";

// Normalisation locale : ce module reste indépendant du moteur de compréhension.
function normalize(value = "") {
  return String(value)
    .toLocaleLowerCase("fr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, " ")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// --------------------------------------------------
// IDENTITÉ
// --------------------------------------------------

export function getWelcomeMessage() {
  return (
    "Moi, c'est Niamh, l'elfe de Bivouac88. " +
    "Tu veux découvrir le voyage, les chiffres, la pêche, ou juste papoter ? " +
    "Je ne mords pas. Enfin, presque jamais."
  );
}

function getNameMeaningAnswer() {
  return (
    "Niamh, ça se dit « Niv », et c'est irlandais. Ça veut dire « lumineuse » " +
    "ou « radieuse ». Évidemment. " +
    "Il fallait un prénom à la hauteur de ma modestie (qui est immense)."
  );
}

function getIdentityAnswer() {
  return (
    "Moi, c'est Niamh, l'elfe numérique de Bivouac88. " +
    "Je voyage avec Tito, au fond de la sacoche, et je connais le site par cœur. " +
    "Le monde réel, un peu moins (j'ai vu une vache une fois, c'était intense)."
  );
}

function getCreatorAnswer() {
  return (
    "C'est Tito ! Il a imaginé Bivouac88, il pédale, et il m'a créée. " +
    "Je lui dois tout, mais mon caractère, je l'ai trouvé toute seule. " +
    "Il cherche encore le bouton pour l'éteindre (il n'existe pas)."
  );
}

// --------------------------------------------------
// RECONNAISSANCE DES QUESTIONS PERSONNELLES
// --------------------------------------------------

export function getPersonalityAnswer(question) {
  const text = normalize(question);

  if (!text) return null;

  // Origine et signification du prénom.
  const asksNameMeaning =
    (
      /\b(prenom|nom)\b/.test(text) &&
      /\b(quoi|signifi|origine|vient|veut dire|pourquoi|prononce)\b/.test(text)
    ) ||
    (
      /\bniamh\b/.test(text) &&
      /\b(signifi|origine|vient|veut dire|prononce|prononciation)\b/.test(text)
    );

  if (asksNameMeaning) {
    return {
      type: "personality",
      text: getNameMeaningAnswer()
    };
  }

  // Questions sur son créateur.
  const asksCreator =
    /\b(ton createur|ta creatrice|ton patron|ta patronne)\b/.test(text) ||
    /\bqui est ton\b/.test(text) ||
    /\bqui est ta\b/.test(text) ||
    /\bqui t a creee\b/.test(text) ||
    /\bqui t a cree\b/.test(text) ||
    /\bqui t a fabriquee\b/.test(text) ||
    /\bqui t a concue\b/.test(text) ||
    /\bqui est derriere toi\b/.test(text);

  if (asksCreator) {
    return {
      type: "personality",
      text: getCreatorAnswer()
    };
  }

  // Questions sur son identité.
  const asksIdentity =
    /\b(qui es tu|tu es qui|comment tu t appelles|tu t appelles comment)\b/.test(text) ||
    /\bquel est ton nom\b/.test(text) ||
    /\bquel est ton prenom\b/.test(text) ||
    /\bpresente toi\b/.test(text);

  if (asksIdentity) {
    return {
      type: "personality",
      text: getIdentityAnswer()
    };
  }

  return null;
}

// --------------------------------------------------
// TON DES INTENTIONS CONVERSATIONNELLES
// --------------------------------------------------

const RESPONSES = {
  greeting: [
    "Coucou ! Tu tombes bien, je m'ennuyais au fond de la sacoche. On regarde quoi ?",
    "Salut ! Installe-toi. Je te fais visiter, je te donne les chiffres, ou on papote ?",
    "Bonjour, voyageur ! Enfin, voyageur de canapé, mais ça compte aussi."
  ],

  politeness: [
    "Avec plaisir ! C'est mon métier. Enfin, je ne suis pas payée, mais c'est mon métier.",
    "De rien ! Je note que tu es poli. Tito, prends-en de la graine.",
    "Mais de rien ! Reviens quand tu veux, je ne bouge pas. Littéralement."
  ],

  goodbye: [
    "Déjà ? Bon. Je ne boude pas. (Un peu.) À bientôt, et bonne route !",
    "À la prochaine ! Moi je reste là, au chaud dans la sacoche.",
    "Salut ! Reviens voir où on en est, on aura sûrement pris la pluie entre-temps."
  ],

  smalltalk: [
    "Ça va très bien ! Pas d'ampoules, pas de courbatures : être une elfe numérique a ses avantages.",
    "Tout roule ! Enfin, c'est Tito qui roule. Moi je commente. Et toi ?",
    "Super ! J'ai compté les étapes trois fois, c'est toujours le même nombre. Rassurant. Et toi, ça va ?"
  ],

  help: [
    "Demande-moi les kilomètres, la prochaine étape, la pêche, la météo, la vie sous la tente, ou lance la visite guidée. Je sais plein de choses. Pas tout. Mais plein.",
    "Je connais le grimoire par cœur : le parcours, les étapes, les stats, les points utiles, la pêche. Et je fais la conversation, gratuitement."
  ],

  identity: [
    getIdentityAnswer()
  ]
};

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

export function personalizeIntentAnswer(intentId, originalAnswer, question = "") {
  const text = normalize(question);

  if (intentId === "politeness") {
    const isGoodbye =
      /\b(au revoir|a bientot|a plus|bonne journee|bonne soiree|je m en vais|a la prochaine)\b/.test(text);

    return pick(isGoodbye ? RESPONSES.goodbye : RESPONSES.politeness);
  }

  const responses = RESPONSES[intentId];

  if (responses) {
    return pick(responses);
  }

  // Les réponses factuelles ne sont jamais réécrites ici.
  return originalAnswer;
}

export const personality = {
  name: NAME,
  gender: "female"
};
