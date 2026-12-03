import { detectIntent, normalizeText } from "./intent.js";
import { pickAnswer } from "./knowledge.js";
import {
  getPersonalityAnswer,
  personalizeIntentAnswer,
  getWelcomeMessage as defaultWelcomeMessage
} from "./personality.js";
import {
  lireConversation,
  ecrireConversation,
  lireVisiteur,
  retenirPrenom,
  oublierVisiteur,
  compterVisite,
  noterInstantane,
  saisonDejaAnnoncee,
  noterSaisonAnnoncee,
  jourDejaAnnonce,
  noterJourAnnonce
} from "./memoire.js";
import { remplir } from "./jours-voyage.js";
import { questionsDuQuiz, lireNombre, corriger } from "./quiz.js";

// options.memoire === false : pas de stockage (banc d'essai).
export function createEngine(knowledge, options = {}) {
  const avecMemoire = options.memoire !== false;
  let fallbackIndex = 0;

  const history = [];
  const recentTopics = [];

  let currentIntent = null;

  // Quiz en cours et questions déjà posées (quiz.js).
  let quizEnCours = null;
  const quizPosees = new Set();

  // « Depuis ton dernier passage… » : dit une seule fois par session.
  let depuisAnnonce = false;

  const MAX_HISTORY = 24;
  const MAX_TOPICS = 8;

  const conversationalIntents = new Set([
    "greeting",
    "politeness",
    "identity",
    "help",
    "smalltalk"
  ]);

  // --------------------------------------------------
  // MÉMOIRE DES ÉCHANGES (suit le visiteur de page en page)
  // --------------------------------------------------

  function sauverConversation() {
    if (!avecMemoire) return;
    ecrireConversation({
      history: history.slice(-MAX_HISTORY),
      recentTopics: recentTopics.slice(0, MAX_TOPICS),
      currentIntentId: currentIntent?.id || null,
      quizId: quizEnCours?.id || null,
      quizPosees: [...quizPosees],
      depuisAnnonce
    });
  }

  if (avecMemoire) {
    const precedente = lireConversation();
    if (precedente) {
      (precedente.history || []).forEach(m => history.push(m));
      (precedente.recentTopics || []).forEach(t => recentTopics.push(t));
      currentIntent = (knowledge.intents || []).find(
        i => i.id === precedente.currentIntentId
      ) || null;
      (precedente.quizPosees || []).forEach(id => quizPosees.add(id));
      quizEnCours = precedente.quizId
        ? questionsDuQuiz(knowledge.tripData).find(q => q.id === precedente.quizId) || null
        : null;
      depuisAnnonce = Boolean(precedente.depuisAnnonce);
    }
  }

  const visiteur = avecMemoire ? compterVisite() : {};

  // Ce qui a changé depuis la dernière visite (null si rien ou inconnu).
  // options.depuis permet de le simuler dans le banc d'essai.
  const depuis = options.depuis !== undefined
    ? options.depuis
    : avecMemoire ? noterInstantane(knowledge.tripData?.totaux) : null;

  function phraseDepuis() {
    if (!depuis || !depuis.etapes) return null;
    const fmt = n => Number(n || 0).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
    const etapes = depuis.etapes > 1 ? `${depuis.etapes} étapes` : "une étape";
    const km = depuis.km ? ` et ${fmt(depuis.km)} km` : "";
    return `Depuis ton dernier passage, on a fait ${etapes}${km}. Tito a les mollets qui chantent, moi je suis toute fraîche.`;
  }

  // --------------------------------------------------
  // LE QUIZ
  // --------------------------------------------------

  const DEMANDE_QUIZ = /\b(quiz|quizz|devinette|pose moi une question|teste moi|on joue|on fait un jeu|jouer)\b/;
  const AUTRE_QUESTION = /^(une autre question|une autre|encore une|encore|on continue|question suivante|la suivante)\b/;
  const JE_SAIS_PAS = /\b(je (ne )?sais pas|j sais pas|sais pas|aucune idee|donne (moi )?la reponse|j abandonne|abandonne|joker|dis moi)\b/;

  function nouvelleQuestion() {
    let liste = questionsDuQuiz(knowledge.tripData).filter(q => !quizPosees.has(q.id));
    if (!liste.length) {
      quizEnCours = null;
      quizPosees.clear();
      return "Je n'ai plus de questions sur mes feuilles ! Reviens quand on aura roulé un peu, j'en aurai des nouvelles. (Ou redemande-moi un quiz, je recommence au début. Je n'ai pas honte.)";
    }
    const q = liste[Math.floor(Math.random() * liste.length)];
    quizEnCours = q;
    quizPosees.add(q.id);
    return `${q.question} (Réponds avec un nombre.)`;
  }

  function getQuizAnswer(question) {
    const texte = normalizeText(question);

    if (quizEnCours) {
      const q = quizEnCours;
      const n = lireNombre(question);
      if (n !== null) {
        quizEnCours = null;
        const texteCorrige = corriger(q, n);
        const humeur = /^Bravo/.test(texteCorrige) ? "Clapping"
          : /^Presque/.test(texteCorrige) ? "Happy"
          : "Pointe_Doigt_Gauche";
        return { text: texteCorrige, humeur, suggestions: ["Une autre question !"] };
      }
      if (JE_SAIS_PAS.test(texte)) {
        quizEnCours = null;
        return { text: `${q.explication} Ce n'était pas si dur. (Si, un peu.)`, humeur: "Pointe_Doigt_Gauche", suggestions: ["Une autre question !"] };
      }
      // Autre chose : le quiz s'arrête, on répond normalement.
      quizEnCours = null;
    }

    const dernierQuiz = history.length && history[history.length - 1]?.intentId === "quiz";
    if (DEMANDE_QUIZ.test(texte) || (dernierQuiz && AUTRE_QUESTION.test(texte))) {
      return { text: nouvelleQuestion(), humeur: "Excited" };
    }

    return null;
  }

  function remember(role, text, intentId = null) {
    history.push({
      role,
      text,
      intentId,
      topicId: currentIntent?.id || null,
      timestamp: Date.now()
    });

    if (history.length > MAX_HISTORY) {
      history.shift();
    }

    sauverConversation();
  }

  // --------------------------------------------------
  // LE PRÉNOM DU VISITEUR
  // --------------------------------------------------

  const PAS_UN_PRENOM = new Set([
    "pas", "plus", "rien", "personne", "un", "une", "le", "la", "ton", "ta",
    "tres", "trop", "bien", "content", "contente", "fatigue", "fatiguee", "perdu",
    "perdue", "nul", "nulle", "la", "ici", "moi", "toi", "comment", "quoi"
  ]);

  // Le prénom donné pendant cette visite, même sans stockage possible.
  let prenomDonne;

  function prenomCourant() {
    if (prenomDonne !== undefined) return prenomDonne;
    return avecMemoire ? (lireVisiteur().prenom || null) : null;
  }

  function getNameAnswer(question) {
    const brut = String(question).trim();
    const texte = normalizeText(brut);

    if (/\b(oublie|efface) (mon prenom|moi|tout)\b/.test(texte)) {
      prenomDonne = null;
      if (avecMemoire) oublierVisiteur();
      return "C'est fait, j'ai tout oublié. Qui es-tu, déjà ? (Je plaisante. Enfin, non : je ne sais vraiment plus.)";
    }

    if (/\b(comment je m appelle|tu sais comment je m appelle|tu te souviens de moi|tu connais mon prenom|c est quoi mon prenom|qui suis je)\b/.test(texte)) {
      const prenom = prenomCourant();
      return prenom
        ? `Tu es ${prenom}, évidemment. J'ai une mémoire d'elfe. (Elle tient dans ton navigateur, mais quand même.)`
        : "Tu ne me l'as jamais dit ! Dis-moi « je m'appelle… » et je m'en souviendrai.";
    }

    const m = brut.match(/\b(?:je m['’ ]?appelle|moi c['’ ]?est|mon pr[ée]nom (?:est|c['’ ]?est)|appelle[- ]moi)\s+([A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’-]{1,19})/i);
    if (!m) return null;

    const mot = m[1];
    if (PAS_UN_PRENOM.has(normalizeText(mot))) return null;

    const prenom = mot.charAt(0).toLocaleUpperCase("fr") + mot.slice(1).toLocaleLowerCase("fr");
    prenomDonne = prenom;
    if (avecMemoire) retenirPrenom(prenom);

    return `Enchantée, ${prenom} ! Je retiens. Je ne le dirai à personne, même pas à Tito. (Si tu veux que j'oublie, dis « oublie mon prénom ».)`;
  }

  // --------------------------------------------------
  // SALUER SELON L'HEURE ET LA VISITE
  // --------------------------------------------------

  function salutation(court = false) {
    const heure = new Date().getHours();
    const prenom = prenomCourant();
    const nom = prenom ? ` ${prenom}` : "";

    if (heure >= 23 || heure < 5) {
      return `Tu ne dors pas${nom} ? Moi non plus, remarque. Je ne dors jamais.`;
    }

    const revient = Number(visiteur.visites) > 1;
    const bonjour = heure < 11 ? "Bonjour" : heure < 18 ? "Salut" : "Bonsoir";

    if (revient && visiteur.nouvelleSession) {
      return court
        ? `Re-${bonjour.toLocaleLowerCase("fr")}${nom} !`
        : `Re-${bonjour.toLocaleLowerCase("fr")}${nom} ! Tu reviens voir où on en est ? J'aime ça.`;
    }

    return `${bonjour}${nom} !`;
  }

  // --------------------------------------------------
  // DONNÉES DYNAMIQUES DU VOYAGE
  // --------------------------------------------------

  function getTripDataAnswer(question) {
    const text = normalizeText(question);
    const trip = knowledge.tripData;

    // Données du voyage absentes (API injoignable) : on laisse les
    // intentions calculées répondre « réessaie dans un moment ».
    if (!trip || !trip.totaux || trip.totaux.jours === undefined || !Array.isArray(trip.etapes) || !trip.etapes.length) {
      return null;
    }

    const t = trip.totaux;
    const etapes = trip.etapes;
    const fmt = n => Number(n || 0).toLocaleString("fr-FR");

    // Prochaine étape
    if (
      text.includes("prochaine etape") ||
      text.includes("etape suivante") ||
      text.includes("ou allons nous ensuite")
    ) {
      const e = etapes.find(item => !item.fait);

      if (!e) return "Toutes les étapes sont faites ! On a fini. Enfin, pour l'instant : Tito n'a jamais dit qu'il s'arrêtait.";

      // L'API ne donne que le nom de la prochaine étape, sans chiffres.
      return `Prochaine étape, la ${e.jour} : de ${e.depart} à ${e.arrivee}. Les kilomètres, on te les dira une fois qu'ils seront dans les mollets de Tito.`;
    }

    // Détails d'une étape précise
    const numero = text.match(/\betape\s+(\d+)\b/);

    if (numero) {
      const e = etapes.find(item => Number(item.jour) === Number(numero[1]));

      if (e) {
        return e.fait
          ? `Étape ${e.jour} : de ${e.depart} à ${e.arrivee}, ${fmt(e.km)} km et ${fmt(e.denivele)} m de dénivelé. Faite, et bien faite.`
          : `Étape ${e.jour} : de ${e.depart} à ${e.arrivee}. C'est la prochaine : les détails arrivent une fois qu'elle est faite.`;
      }
    }

    // Totaux du voyage
    if (
      text.includes("kilometres parcourus") ||
      text.includes("km parcourus") ||
      text.includes("distance parcourue")
    ) {
      return `On a parcouru ${fmt(t.km_faits)} km sur ${fmt(t.km_total)} prévus. Il en reste un peu. Beaucoup. Ne lui dis pas.`;
    }

    if (
      text.includes("kilometres restants") ||
      text.includes("km restants") ||
      text.includes("distance restante")
    ) {
      return `Il reste ${fmt(t.km_restants)} km. Je compte, Tito pédale : chacun son talent.`;
    }

    if (
      text.includes("denivele") &&
      (text.includes("parcouru") || text.includes("fait") || text.includes("total"))
    ) {
      return `On a grimpé ${fmt(t.denivele_fait)} m sur ${fmt(t.denivele_total)} prévus. Moi, je n'ai rien senti.`;
    }

    if (
      text.includes("avancement") ||
      text.includes("pourcentage du voyage") ||
      text.includes("progression du voyage")
    ) {
      return `On en est à ${fmt(t.avancement)} % du voyage. Évidemment, c'est grâce à moi.`;
    }

    if (
      text.includes("combien d etapes") ||
      text.includes("nombre d etapes") ||
      text.includes("etapes realisees")
    ) {
      return `${fmt(t.jours_faits)} ${Number(t.jours_faits) > 1 ? "étapes faites" : "étape faite"} sur ${fmt(t.jours)}. On avance, une sacoche après l'autre.`;
    }

    return null;
  }

  // --------------------------------------------------
  // MESSAGES SPÉCIFIQUES À LA PAGE COURANTE
  // --------------------------------------------------

  function currentPageKey() {
    return (
      (typeof document !== "undefined" && document.body?.dataset?.page) ||
      ""
    );
  }

  // Message d'ouverture et description de chaque page : section
  // « pages » de data/bibliotheque.json.
  function pageText(page, kind) {
    const value = knowledge.pages?.[page]?.[kind];
    return value ? String(value) : null;
  }

  function getPageWelcomeMessage() {
    const page = currentPageKey();
    if (!page) return null;

    return pageText(page, "ouverture");
  }

  function getPageDescriptionAnswer(question) {
    const text = normalizeText(question);

    const asksAboutPage =
      /\b(cette page|cette rubrique|cet onglet)\b/.test(text) &&
      /\b(c est quoi|qu est ce que|ca sert a quoi|a quoi sert|c est quoi ca)\b/.test(text);

    if (!asksAboutPage) return null;

    const page = currentPageKey();
    if (!page) return null;

    const description = pageText(page, "description");
    if (!description) return null;

    return {
      type: "pageDescription",
      text: description
    };
  }

  // --------------------------------------------------
  // GESTION DES INTENTIONS
  // --------------------------------------------------

  function getIntent(intentId) {
    return (knowledge.intents || []).find(
      item => item.id === intentId
    ) || null;
  }

  function getRelatedIntents(intent) {
    if (!intent?.related) return [];

    return intent.related.filter(id => getIntent(id));
  }

  function rememberTopic(intent) {
    if (
      !intent ||
      conversationalIntents.has(intent.id) ||
      intent.conversational // <-- changé : ignore aussi les clés "conversational" du sheet
    ) {
      return;
    }

    currentIntent = intent;

    const existingIndex = recentTopics.findIndex(
      topic => topic.id === intent.id
    );

    if (existingIndex !== -1) {
      recentTopics.splice(existingIndex, 1);
    }

    recentTopics.unshift({
      id: intent.id,
      label: intent.label,
      timestamp: Date.now()
    });

    if (recentTopics.length > MAX_TOPICS) {
      recentTopics.pop();
    }
  }

  function buildAnswer(intent, question = "") {
    rememberTopic(intent);

    const originalAnswer = pickAnswer(intent);

    return {
      type: "answer",
      intentId: intent.id,
      intentLabel: intent.label,
      text: personalizeIntentAnswer(
        intent.id,
        originalAnswer,
        question
      ),
      action: intent.action || null,
      related: getRelatedIntents(intent),
      links: intent.links || []
    };
  }

  // --------------------------------------------------
  // RECONNAISSANCE DES RELANCES
  // --------------------------------------------------

  function isFollowUp(question) {
    const text = normalizeText(question);

    const patterns = [
      /^(et|mais|alors|du coup)\b/,
      /^(combien|pourquoi|comment|ou|quand|quel|quelle|quels|quelles)\b/,
      /^(ca|cela|ceci|cette|cet|ces|celui|celle|ceux|celles)\b/,
      /^(la bas|ici|ensuite|apres|concernant)\b/,
      /^(tu peux|peux tu|est ce que tu peux)\b/,
      /\b(en dire plus|davantage|plus de details)\b/,
      /\b(ca coute|quel prix|combien ca)\b/,
      /\b(son prix|sa distance|ses dimensions|son fonctionnement)\b/
    ];

    return patterns.some(pattern => pattern.test(text));
  }

  // --------------------------------------------------
  // RETROUVER LE SUJET PERTINENT
  // --------------------------------------------------

  function resolveContext(question) {
    if (!recentTopics.length) return null;

    const text = normalizeText(question);

    if (
      /\b(sujet precedent|ce dont on parlait avant|revenons a|retournons a)\b/.test(text)
    ) {
      return recentTopics[1]
        ? getIntent(recentTopics[1].id)
        : currentIntent;
    }

    if (
      /\b(l autre|un autre sujet|celui d avant|celle d avant|le precedent|la precedente)\b/.test(text)
    ) {
      return recentTopics[1]
        ? getIntent(recentTopics[1].id)
        : null;
    }

    if (/\b(les deux|tous les deux|comparer|compare)\b/.test(text)) {
      return null;
    }

    const previousUserMessages = history
      .filter(message => message.role === "user" && message.intentId)
      .slice()
      .reverse();

    for (const message of previousUserMessages) {
      const intent = getIntent(message.intentId);

      if (
        intent &&
        !conversationalIntents.has(intent.id) &&
        !intent.conversational // <-- changé : même logique ici
      ) {
        return intent;
      }
    }

    return currentIntent || getIntent(recentTopics[0].id);
  }

  // --------------------------------------------------
  // RÉPONSES CONTEXTUELLES
  // --------------------------------------------------

  function contextualFallback(intent) {
    if (!intent) {
      return fallback();
    }

    return {
      type: "contextual",
      intentId: intent.id,
      intentLabel: intent.label,
      text:
        `On parlait de ${intent.label.toLowerCase()}, je suis le fil… ` +
        "mais ça précisément, ce n'est pas dans mes feuilles. " +
        "Tu peux me le demander autrement ?",
      related: getRelatedIntents(intent)
    };
  }

  function fallback(score = 0, suggestions = []) {
    const lowConfidence = knowledge.assistant?.lowConfidence;

    let text;

    if (score > 0 && lowConfidence) {
      text = lowConfidence;
    } else {
      const fallbacks = knowledge.assistant?.fallback || [
        "Je ne sais pas encore répondre à ça."
      ];

      text = fallbacks[fallbackIndex % fallbacks.length];
      fallbackIndex++;
    }

    return {
      type: "fallback",
      text,
      confidence: score,
      related: suggestions
        .map(item => item.id)
        .filter(id => getIntent(id))
    };
  }

  // --------------------------------------------------
  // TRAITEMENT DES MESSAGES
  // --------------------------------------------------

  function saveExchange(result) {
    remember("assistant", result.text, result.intentId || null);
  }

  function ask(question) {
    const cleanQuestion = String(question || "").trim();

    if (!cleanQuestion) {
      return {
        type: "empty",
        text: "Tu ne m'as rien écrit. C'est un test ? Je l'ai réussi ?"
      };
    }

    const quizAnswer = getQuizAnswer(cleanQuestion);

    if (quizAnswer) {
      const response = { type: "quiz", intentId: "quiz", ...quizAnswer };
      remember("user", cleanQuestion, "quiz");
      saveExchange(response);
      return response;
    }

    const depuisMaVisite = /\bdepuis (ma|mon|la) (derniere visite|dernier passage|derniere fois)\b/.test(normalizeText(cleanQuestion));

    if (depuisMaVisite) {
      const response = {
        type: "personality",
        text: phraseDepuis() || "Rien de nouveau depuis ton dernier passage, ou alors je n'étais pas là pour compter. (J'étais là. Il ne s'est rien passé.)"
      };
      remember("user", cleanQuestion);
      saveExchange(response);
      return response;
    }

    const nameAnswer = getNameAnswer(cleanQuestion);

    if (nameAnswer) {
      const response = { type: "personality", text: nameAnswer };
      remember("user", cleanQuestion);
      saveExchange(response);
      return response;
    }

    const pageDescriptionAnswer = getPageDescriptionAnswer(cleanQuestion);

    if (pageDescriptionAnswer) {
      remember("user", cleanQuestion);
      saveExchange(pageDescriptionAnswer);

      return pageDescriptionAnswer;
    }

    const tripDataAnswer = getTripDataAnswer(cleanQuestion);

    if (tripDataAnswer) {
      const response = {
        type: "tripData",
        text: tripDataAnswer
      };

      remember("user", cleanQuestion);
      saveExchange(response);

      return response;
    }

    // La personnalité traite uniquement les questions qui la concernent.
    // Les autres questions continuent vers le moteur de compréhension.
    const personalityAnswer = getPersonalityAnswer(cleanQuestion);

    if (personalityAnswer) {
      remember("user", cleanQuestion, null);

      saveExchange(personalityAnswer);

      return personalityAnswer;
    }

    const result = detectIntent(
      cleanQuestion,
      knowledge.intents || []
    );

    if (result.intent) {
      rememberTopic(result.intent);
    }

    remember(
      "user",
      cleanQuestion,
      result.intent?.id || currentIntent?.id || null
    );

    let response;

    if (result.ambiguous.length) {
      response = {
        type: "clarification",
        text: "Là, j'hésite entre plusieurs choses (ça m'arrive, j'ai beaucoup de choses dans la tête). Tu parles duquel ?",
        choices: result.ambiguous
      };
    } else if (result.intent) {
      response = buildAnswer(result.intent, cleanQuestion);
    } else if (isFollowUp(cleanQuestion)) {
      const context = resolveContext(cleanQuestion);

      response = context
        ? contextualFallback(context)
        : fallback(result.score, result.suggestions || []);
    } else {
      response = fallback(
        result.score,
        result.suggestions || []
      );
    }

    saveExchange(response);

    return response;
  }

  function askIntent(intentId) {
    const intent = getIntent(intentId);

    if (!intent) {
      return fallback();
    }

    remember("user", intent.label, intent.id);

    const response = buildAnswer(intent, intent.label);
    saveExchange(response);

    return response;
  }

  // --------------------------------------------------
  // ACCÈS À LA MÉMOIRE
  // --------------------------------------------------

  function getHistory() {
    return history.map(message => ({ ...message }));
  }

  function getContext() {
    return {
      current: currentIntent
        ? {
            intentId: currentIntent.id,
            intentLabel: currentIntent.label
          }
        : null,

      recent: recentTopics.map(topic => ({ ...topic }))
    };
  }

  // Salutation (heure, prénom, retour) puis message de la page.
  // Une conversation déjà entamée sur une autre page reprend sans
  // tout répéter.
  // Un tout nouveau visiteur reçoit d'abord la présentation ; la remarque
  // sur la tenue de saison attend l'ouverture suivante.
  let premiereOuverture = true;

  function getWelcomeMessage() {
    const page = getPageWelcomeMessage();
    const premiere = premiereOuverture;
    premiereOuverture = false;
    const dejaParle = history.some(m => m.role === "user");

    if (dejaParle) {
      return `Me revoilà ! ${page || "On continue ? Je n'ai rien oublié."}`;
    }

    const presentationDabord = premiere && Number(visiteur.visites) <= 1;

    // Jour du voyage (anniversaire, cap de km, nouveau pays…) : passe avant
    // la tenue de saison, qui attend l'ouverture suivante.
    if (avecMemoire && !presentationDabord) {
      for (const jour of knowledge.joursVoyage || []) {
        const phrases = knowledge.joursVoyageTextes?.[jour.id];
        if (!Array.isArray(phrases) || !phrases.length || jourDejaAnnonce(jour.cle)) continue;
        noterJourAnnonce(jour.cle);
        const phrase = phrases[Math.floor(Math.random() * phrases.length)];
        return `${salutation(true)} ${remplir(phrase, jour.valeurs)}`;
      }
    }

    // Nouvelle saison (ou jour spécial) pour ce visiteur : elle montre sa tenue.
    const saison = options.saison || knowledge.fete || knowledge.saison;
    const remarques = knowledge.saisons?.[saison]?.arrivee;
    if (avecMemoire && saison && !presentationDabord && Array.isArray(remarques) && remarques.length && !saisonDejaAnnoncee(saison)) {
      noterSaisonAnnoncee(saison);
      const remarque = remarques[Math.floor(Math.random() * remarques.length)];
      return `${salutation(true)} ${remarque}`;
    }

    const nouvelles = !depuisAnnonce ? phraseDepuis() : null;
    if (nouvelles) {
      depuisAnnonce = true;
      sauverConversation();
      return `${salutation(true)} ${nouvelles}`;
    }

    return `${salutation()} ${page || defaultWelcomeMessage()}`;
  }

  // Suggestions de questions pour la page en cours (boutons du dialogue).
  function getSuggestions() {
    const page = currentPageKey();
    const liste = knowledge.pages?.[page]?.suggestions || knowledge.pages?._defaut?.suggestions || [];
    return Array.isArray(liste) ? liste.slice(0, 3) : [];
  }

  return {
    ask,
    askIntent,
    getIntent,
    getHistory,
    getContext,
    getWelcomeMessage,
    getSuggestions
  };
}
