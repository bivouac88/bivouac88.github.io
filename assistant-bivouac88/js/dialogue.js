import { loadKnowledge } from "./knowledge.js";
import { createEngine } from "./engine.js";

function loadCompromise() {
  if (typeof window.frCompromise === "function") return;

  const script = document.createElement("script");

  script.src = new URL(
    "../bibliotheques/compromise/fr-compromise.min.js",
    import.meta.url
  ).href;

  script.onload = () => {
    if (typeof window.frCompromise === "function") {
      console.info("[Niamh] Compromise chargé.");
    } else {
      console.warn("[Niamh] Compromise non disponible.");
    }
  };

  script.onerror = () => {
    console.warn("[Niamh] Impossible de charger Compromise.");
  };

  document.head.appendChild(script);
}

loadCompromise();

const character = document.getElementById("b88-character");

if (!character) {
  console.warn("Le personnage est introuvable.");
} else {
  initDialogue(character);
}

async function initDialogue(character) {
  let engine;

  try {
    const knowledge = await loadKnowledge();
    engine = createEngine(knowledge);
  } catch (error) {
    console.error("Erreur de chargement du dialogue :", error);
  }

  const dialogue = document.createElement("div");
  dialogue.className = "b88-dialogue";

  dialogue.innerHTML = `
    <div class="b88-dialogue-bubble" aria-live="polite">
      <button class="b88-dialogue-close" type="button" aria-label="Fermer">×</button>
      <div class="b88-dialogue-text"></div>
      <div class="b88-dialogue-choices"></div>
    </div>
    <form class="b88-dialogue-form">
      <input type="text" placeholder="Écris-moi quelque chose..." maxlength="300" aria-label="Ton message">
      <button type="submit" aria-label="Envoyer">➤</button>
    </form>
  `;

  document.body.appendChild(dialogue);
  document.dispatchEvent(new CustomEvent("b88:dialogue-ready"));

  const bubble = dialogue.querySelector(".b88-dialogue-bubble");
  const text = dialogue.querySelector(".b88-dialogue-text");
  const choices = dialogue.querySelector(".b88-dialogue-choices");
  const form = dialogue.querySelector(".b88-dialogue-form");
  const input = form.querySelector("input");
  const closeButton = dialogue.querySelector(".b88-dialogue-close");

  let opened = false;

  dialogue.addEventListener("click", event => {
    event.stopPropagation();
  });

  // --- Positionnement dynamique sur le personnage ---

  let dialogueSide = "top"; // top = bulle au-dessus de l'avatar (comportement d'origine)

  document.addEventListener("b88:dialogue-side", (event) => {
    dialogueSide = event.detail?.side || "top";
    bubble.classList.remove("tail-top", "tail-bottom", "tail-left", "tail-right");
    bubble.classList.add(
      dialogueSide === "top" ? "tail-bottom" :
      dialogueSide === "bottom" ? "tail-top" :
      dialogueSide === "left" ? "tail-right" :
      "tail-left"
    );
  });
  // Classe par défaut au démarrage (bulle au-dessus, pointe en bas)
  bubble.classList.add("tail-bottom");

  // Forme de la bulle (Atelier de Niamh, css/bulles.css) : couleurs,
  // trait et arrondi ; la pointe reste gérée ci-dessus.
  function appliquerFormeBulle(style) {
    [...bubble.classList].filter(c => c.startsWith("forme-")).forEach(c => bubble.classList.remove(c));
    if (style && style.forme) bubble.classList.add("forme-" + style.forme);
  }
  appliquerFormeBulle(window.B88_BULLE);
  document.addEventListener("b88:bulle-style", (event) => appliquerFormeBulle(event.detail));

  function updateDialoguePosition() {
    const bounds = window.characterGetScreenBounds?.();

    if (bounds) {
      const gap = 14;
      const margin = 10;
      const dialogueWidth = dialogue.offsetWidth;
      const bubbleHeight = bubble.offsetHeight;
      const formHeight = form.offsetHeight;

      let bubbleLeft, bubbleTop, formLeft, formTop;

      if (dialogueSide === "top") {
        bubbleLeft = (bounds.left + bounds.right) / 2 - dialogueWidth / 2;
        bubbleTop = bounds.top - bubbleHeight - gap;
        formLeft = bubbleLeft;
        formTop = bounds.bottom + gap;
      } else if (dialogueSide === "bottom") {
        bubbleLeft = (bounds.left + bounds.right) / 2 - dialogueWidth / 2;
        bubbleTop = bounds.bottom + gap;
        formLeft = bubbleLeft;
        formTop = bounds.top - formHeight - gap;
      } else if (dialogueSide === "left") {
        bubbleLeft = bounds.left - dialogueWidth - gap;
        bubbleTop = (bounds.top + bounds.bottom) / 2 - bubbleHeight / 2;
        formLeft = bubbleLeft;
        formTop = bubbleTop + bubbleHeight + 8;
      } else {
        // "right"
        bubbleLeft = bounds.right + gap;
        bubbleTop = (bounds.top + bounds.bottom) / 2 - bubbleHeight / 2;
        formLeft = bubbleLeft;
        formTop = bubbleTop + bubbleHeight + 8;
      }

      bubbleLeft = Math.max(margin, Math.min(bubbleLeft, window.innerWidth - dialogueWidth - margin));
      formLeft = Math.max(margin, Math.min(formLeft, window.innerWidth - dialogueWidth - margin));

      bubble.style.width = `${dialogueWidth}px`;
      bubble.style.left = `${bubbleLeft}px`;
      bubble.style.top = `${bubbleTop}px`;

      form.style.width = `${dialogueWidth}px`;
      form.style.left = `${formLeft}px`;
      form.style.top = `${formTop}px`;
    }

    requestAnimationFrame(updateDialoguePosition);
  }

  updateDialoguePosition();

  // --- Affichage des messages ---

  function showBubble(message) {
    text.textContent = message;
    dialogue.classList.add("active");
    bubble.classList.add("visible");
  }

  function hideDialogue() {
    opened = false;
    dialogue.classList.remove("active");
    bubble.classList.remove("visible");
    choices.replaceChildren();

    setTimeout(() => {
      document.dispatchEvent(new CustomEvent("b88:dialogue-close"));
    }, 0);
  }

  function openDialogue(options = {}) {
    opened = true;
    dialogue.classList.add("active");
    choices.replaceChildren();

    // Niamh ne parle pas pendant ses animations : dès que le visiteur
    // ouvre le dialogue, la scène en cours s'arrête (scene-reader.js).
    document.dispatchEvent(new CustomEvent("b88:dialogue-open"));

    if (!engine) {
      showBubble(
        "Oups... Mon cerveau est encore dans mes sacoches. Réessaie dans un instant !"
      );
    } else {
      showBubble(options.message || engine.getWelcomeMessage());
      ajouterSuggestions();
    }

    // Ouverture spontanée : pas de focus, sinon le clavier du téléphone
    // surgit sans que le visiteur ait rien demandé.
    if (!options.message) input.focus();
  }

  // --- Boutons de choix ---

  function addChoice(label, callback) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "b88-dialogue-choice";
    button.textContent = label;

    button.addEventListener("click", () => {
      choices.replaceChildren();
      callback();
    });

    choices.appendChild(button);
  }

  // --- Suggestions de la page (questions toutes prêtes) ---

  function ajouterSuggestions() {
    if (!engine || typeof engine.getSuggestions !== "function") return;

    engine.getSuggestions().forEach(question => {
      addChoice(question, () => {
        displayResult(engine.ask(question));
      });
    });
  }

  // --- Actions : ouvrir une page, lancer la visite ---

  function ouvrirPage(url) {
    const racine = (window.B88 && window.B88.racine) || "";
    window.location.href = racine + url;
  }

  function lancerVisite() {
    hideDialogue();
    setTimeout(() => {
      document.dispatchEvent(new CustomEvent("b88:start-tour"));
    }, 300);
  }

  // --- Humeur : une animation selon la réponse ---
  //
  // Niamh joue une animation qui colle à ce qu'elle dit, puis revient au
  // repos (« Standing ») après quelques secondes. Si une scène a repris la
  // main entre-temps, on ne touche à rien.

  const ANIMATION_REPOS = "Standing";
  const HUMEUR_MAX_S = 6;

  const HUMEURS = {
    // Intentions (knowledge.json, bibliothèque, calculées)
    greeting: "Happy",
    politeness: "Thankfull",
    lib_remerciement: "Thankfull",
    compliment: "Blow_a_Kiss",
    lib_au_revoir: "Blow_a_Kiss",
    vexee: "Angry",
    blague: "Hip Hop Dancing",
    identity: "Classique_Pose",
    lib_niamh: "Classique_Pose",
    // Tenues de saison
    lib_compliment_tenue: "Blow_a_Kiss",
    lib_tenue: "Classique_Pose",
    lib_apparence: "Classique_Pose",
    lib_changer_tenue: "Excited",
    lib_qui_habille: "Pose chill main tete",
    lib_bonnes_fetes: "Excited",
    lib_samhain: "Excited",
    tito: "Pose chill main tete",
    fishing_weather: "Fishing",
    calc_poissons_mois: "Fishing",
    lib_pluie: "Terrified",
    meteo_maintenant: "Terrified",
    lib_velo: "Cycle_Crunch",
    lib_velo_crevaison: "Cycle_Crunch",
    lib_velo_entretien: "Cycle_Crunch",
    calc_records: "Excited",
    calc_depart: "Excited",
    tour: "Reaching Out",
    lancer_visite: "Excited",
    // Types de réponse
    fallback: "Loser.",
    clarification: "Reaching Out",
    pageDescription: "Pointe_Doigt_Gauche",
    personality: "Classique_Pose",
    // Ouverture spontanée après un long silence
    attente: "Shuffling"
  };

  let minuteurHumeur = null;

  function jouerHumeur(nom) {
    if (!nom || typeof window.characterPlay !== "function") return;
    if (Array.isArray(window.characterAnimations) && !window.characterAnimations.includes(nom)) return;

    clearTimeout(minuteurHumeur);
    window.characterPlay(nom);

    const duree = typeof window.characterAnimationDuration === "function"
      ? window.characterAnimationDuration(nom)
      : 0;
    // Une pose fixe ou une animation courte : on la tient un peu ; une
    // longue : on la coupe à HUMEUR_MAX_S.
    const tenue = Math.min(HUMEUR_MAX_S, Math.max(3, duree || 3));

    minuteurHumeur = setTimeout(() => {
      const enCours = typeof window.characterCurrentAnimation === "function"
        ? window.characterCurrentAnimation()
        : nom;
      if (enCours === nom) window.characterPlay(ANIMATION_REPOS);
    }, tenue * 1000);
  }

  function humeurDe(result) {
    if (result.humeur) return result.humeur;
    if (result.action && (result.action.type === "page" || result.action === "page")) return "Excited";
    return HUMEURS[result.intentId] || HUMEURS[result.type] || null;
  }

  // --- Traitement des réponses ---

  function displayResult(result) {
    if (!result) return;

    showBubble(result.text || "Je n'ai pas de réponse pour le moment.");
    choices.replaceChildren();
    jouerHumeur(humeurDe(result));

    if (result.type === "clarification" && Array.isArray(result.choices)) {
      result.choices.forEach(choice => {
        addChoice(choice.label || choice.id, () => {
          displayResult(engine.askIntent(choice.id));
        });
      });
    }

    if (Array.isArray(result.related)) {
      result.related.forEach(id => {
        const intent = engine.getIntent(id);

        if (intent) {
          addChoice(intent.label, () => {
            displayResult(engine.askIntent(id));
          });
        }
      });
    }

    if (Array.isArray(result.links)) {
      result.links.forEach(link => {
        if (!link.url) return;

        const anchor = document.createElement("a");
        anchor.className = "b88-dialogue-link";
        anchor.href = link.url;
        anchor.textContent = link.label || "En savoir plus";
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";

        choices.appendChild(anchor);
      });
    }

    const action = typeof result.action === "string"
      ? { type: result.action }
      : result.action;

    if (action && action.type === "tour") {
      if (action.direct) {
        setTimeout(lancerVisite, 1500);
      } else {
        addChoice(action.label || "Lancer la visite guidée", lancerVisite);
      }
    }

    const dejaSurLaPage = action && action.type === "page" && action.url &&
      (location.pathname.endsWith("/" + action.url) ||
        (action.url === "index.html" && location.pathname.endsWith("/")));

    if (dejaSurLaPage) {
      showBubble("On y est déjà ! Regarde autour de toi. (Je t'ai eu, hein ?)");
    } else if (action && action.type === "page" && action.url) {
      // Elle y va toute seule après un instant ; le bouton reste là si
      // le visiteur est plus rapide qu'elle.
      addChoice("Y aller", () => ouvrirPage(action.url));
      setTimeout(() => ouvrirPage(action.url), 1500);
    }

    // Questions de relance proposées par la réponse (quiz…).
    if (Array.isArray(result.suggestions)) {
      result.suggestions.forEach(question => {
        addChoice(question, () => displayResult(engine.ask(question)));
      });
    }

    // Elle n'a pas compris : on repropose les questions de la page.
    if (result.type === "fallback") {
      ajouterSuggestions();
    }
  }

  // --- Envoi des messages ---

  form.addEventListener("submit", event => {
    event.preventDefault();

    const question = input.value.trim();
    if (!question) return;

    input.value = "";

    if (!engine) {
      showBubble(
        "Je n'arrive pas encore à réfléchir. Réessaie un peu plus tard !"
      );
      return;
    }

    displayResult(engine.ask(question));
  });

  // --- Le visiteur ne fait plus rien : une petite remarque ---
  //
  // Une seule fois par visite (session), après 90 s sans clic, touche,
  // défilement ni souris, page visible, dialogue fermé, hors visite guidée.

  const ATTENTE_MS = 90000;
  const CLE_ATTENTE = "b88-niamh-attente-v1";
  const REMARQUES_ATTENTE = [
    "Tu es toujours là ? Moi oui, évidemment. Si tu as une question, je suis douée. (Très.)",
    "Psst. Si tu cherches quelque chose, demande-moi : je connais le grimoire par cœur.",
    "Tu lis tout ? Tito va être content. Moi, je connais déjà, si tu veux la version courte.",
    "Je ne m'ennuie pas du tout, hein. Mais une petite question, ça me ferait plaisir."
  ];

  function attenteDejaFaite() {
    try {
      return sessionStorage.getItem(CLE_ATTENTE) === "1";
    } catch (erreur) {
      return true; // stockage bloqué : on s'abstient plutôt que de répéter
    }
  }

  let minuteurAttente = null;

  function relancerAttente() {
    clearTimeout(minuteurAttente);
    if (attenteDejaFaite()) return;
    minuteurAttente = setTimeout(remarqueAttente, ATTENTE_MS);
  }

  function remarqueAttente() {
    const visiteEnCours = window.B88TourState && window.B88TourState.active;
    if (window.B88_ATELIER) return; // aperçu de l'Atelier : pas de remarque
    if (opened || !engine || visiteEnCours || document.hidden || attenteDejaFaite()) {
      relancerAttente();
      return;
    }
    try {
      sessionStorage.setItem(CLE_ATTENTE, "1");
    } catch (erreur) {
      return;
    }
    const message = REMARQUES_ATTENTE[Math.floor(Math.random() * REMARQUES_ATTENTE.length)];
    openDialogue({ message });
    jouerHumeur(HUMEURS.attente);
  }

  ["pointerdown", "keydown", "scroll", "wheel", "touchstart", "mousemove"].forEach(type => {
    window.addEventListener(type, relancerAttente, { passive: true });
  });
  document.addEventListener("visibilitychange", relancerAttente);
  relancerAttente();

  // --- Fermeture et ouverture ---

  closeButton.addEventListener("click", hideDialogue);

  document.addEventListener("b88:character-click", () => {
    if (opened) {
      hideDialogue();
    } else {
      openDialogue();
    }
  });
}
