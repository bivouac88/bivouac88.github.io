// scene-reader.js — moteur de scènes Bivouac88
// Format JSON v2 — PC et Mobile
// Déclencheurs, conditions, déplacements, animations et enchaînements.

(function () {
  'use strict';

  // ---------------------------------------------------------------
  // CONFIGURATION
  // ---------------------------------------------------------------

  const STORAGE_KEY = 'b88-scenes-state';
  const MOBILE_BREAKPOINT = 768;

  const hitboxDefaults = { width: 140, height: 145, offsetX: 0, offsetY: 0 };
  let pageHitbox = hitboxDefaults;
  function currentPage() {
    return document.body.dataset.page || '';
  }

  function currentDevice() {
    return window.innerWidth < MOBILE_BREAKPOINT ? 'mobile' : 'pc';
  }

  function getElement(selector) {
    if (!selector) return null;
    try {
      return document.querySelector(selector);
    } catch (error) {
      console.warn('[scene-reader] Sélecteur invalide :', selector);
      return null;
    }
  }

  // Une zone est un repère posé dans la page : data-niamh="carte".
  // Elle survit aux retouches de mise en page, contrairement à un
  // sélecteur enregistré du genre « main > div:nth-of-type(6) ».
  function elementDeZone(nom) {
    if (!nom) return null;

    const element = document.querySelector(
      '[data-niamh="' + String(nom).replace(/"/g, '\\"') + '"]'
    );

    if (!element) return null;

    // Une zone masquée ou vide ne sert pas de repère.
    const rect = element.getBoundingClientRect();

    return rect.width > 0 && rect.height > 0 ? element : null;
  }

  // Coin du téléphone : là où Niamh se tient par défaut (bas droite).
  const DOCK_DROITE_PX = 70;
  const DOCK_BAS_PX = 6;

  function resolvePoint(point) {
    if (!point || typeof point !== 'object') {
      return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    }

    // Point calculé à la volée (Niamh automatique : à côté d'un bloc).
    if (typeof point.calc === 'function') {
      return point.calc();
    }

    // Placement propre au téléphone, réglé dans l'Atelier de Niamh.
    if (currentDevice() === 'mobile' && point.mobile && typeof point.mobile === 'object') {
      point = { ...point, ...point.mobile, mobile: null };
    }

    if (point.dock === true) {
      return {
        x: Math.max(DOCK_DROITE_PX, window.innerWidth - DOCK_DROITE_PX),
        y: DOCK_BAS_PX
      };
    }

    // Zone d'abord, ancien sélecteur ensuite, position d'écran en dernier.
    const element = elementDeZone(point.zone) || getElement(point.selector);

    if (element) {
      const rect = element.getBoundingClientRect();

      return {
        x: rect.left + ((Number(point.ax) || 0) / 100) * rect.width
          + (Number(point.offsetX) || 0),

        y: window.innerHeight - (
          rect.top + ((Number(point.ay) || 0) / 100) * rect.height
          + (Number(point.offsetY) || 0)
        )
      };
    }

    const fallback = point.fallback || {};

    return {
      x: ((Number(fallback.xPct) || 50) / 100) * window.innerWidth,
      y: ((Number(fallback.yPct) || 50) / 100) * window.innerHeight
    };
  }

  function wait(ms, cancelRef) {
    return new Promise(resolve => {
      if (cancelRef.cancelled) {
        resolve();
        return;
      }

      const timer = setTimeout(() => {
        cancelRef.timers.delete(timer);
        resolve();
      }, Math.max(0, ms));

      cancelRef.timers.add(timer);
    });
  }

  // ---------------------------------------------------------------
  // MÉMOIRE DES CONDITIONS
  // ---------------------------------------------------------------

  function readStorage(storage) {
    try {
      return JSON.parse(storage.getItem(STORAGE_KEY)) || {};
    } catch (error) {
      return {};
    }
  }

  function writeStorage(storage, data) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      // Le stockage peut être indisponible.
    }
  }

  const ranThisLoad = new Set();

  function canRun(scene) {
    const conditions = scene.conditions || {};
    const frequency = conditions.frequency || 'always';
    const cooldown = Math.max(0, Number(conditions.cooldownSeconds) || 0);

    const sessionState = readStorage(sessionStorage);
    const entry = sessionState[scene.id] || {};
    const now = Date.now();

    if (
      cooldown > 0 &&
      entry.lastRun &&
      now - entry.lastRun < cooldown * 1000
    ) {
      return false;
    }

    if (frequency === 'load') {
      return !ranThisLoad.has(String(scene.id));
    }

    if (frequency === 'session') {
      return !entry.ranThisSession;
    }

    if (frequency === 'visitor') {
      const visitorState = readStorage(localStorage);
      return !visitorState[scene.id]?.ranEver;
    }

    return true;
  }

  function markRan(scene) {
    const state = readStorage(sessionStorage);

    state[scene.id] = {
      lastRun: Date.now(),
      ranThisSession: true
    };

    writeStorage(sessionStorage, state);
    ranThisLoad.add(String(scene.id));

    if ((scene.conditions || {}).frequency === 'visitor') {
      const visitorState = readStorage(localStorage);

      visitorState[scene.id] = { ranEver: true };

      writeStorage(localStorage, visitorState);
    }
  }

  // ---------------------------------------------------------------
  // POSITION DES CHAMPS DE DIALOGUE
  // ---------------------------------------------------------------

  let currentFieldOffsets = null;

  function applyFieldOffsets(bubble, form) {
    currentFieldOffsets = { bubble, form };

    const apply = (selector, offset) => {
      if (!offset || !Number.isFinite(Number(offset.x))
          || !Number.isFinite(Number(offset.y))) return;

      const element = getElement(selector);
      if (!element) return;

      element.dataset.dragX = String(offset.x);
      element.dataset.dragY = String(offset.y);
      element.style.translate = `${offset.x}px ${offset.y}px`;
    };

    apply('.b88-dialogue-bubble', bubble);
    apply('.b88-dialogue-form', form);
  }

  document.addEventListener('b88:dialogue-ready', () => {
    if (!currentFieldOffsets) return;

    applyFieldOffsets(
      currentFieldOffsets.bubble,
      currentFieldOffsets.form
    );
  });
  
  // ---------------------------------------------------------------
  // ÉTAT DU MOTEUR
  // ---------------------------------------------------------------
  let scenes = [];
  let runningScene = null;
  let positionCleanup = null;
  let tourActive = window.B88TourState?.active === true;
  
// Identification des scènes de visite guidée
function isTourScene(scene) {
  const trigger = scene?.trigger || {};
  // La visite guidée tourne sur toutes les pages, avec un nombre d'étapes
  // différent par page : « b88:2sur4 » autant que « b88:7sur9 ».
  return trigger.type === 'event'
    && /^b88:\d+sur\d+$/.test(String(trigger.eventName || ''));
}

const triggerCleanups = [];

  // Le dialogue prend la main : une scène qui joue s'interrompt, et aucune
  // autre ne démarre tant que le visiteur a la parole.
  let dialogueOuvert = false;

  // Scène mise en pause par l'ouverture du dialogue, reprise à la fermeture.
  let sceneInterrompue = null;

  document.addEventListener('b88:dialogue-open', () => {
    dialogueOuvert = true;

    sceneInterrompue = runningScene
      ? { id: runningScene.id, stepIndex: runningScene.stepIndex || 0 }
      : null;

    cancelCurrentScene();
  });

  document.addEventListener('b88:dialogue-close', () => {
    dialogueOuvert = false;

    const reprise = sceneInterrompue;
    sceneInterrompue = null;

    if (!reprise) return;

    const scene = scenes.find(item => String(item.id) === String(reprise.id));

    if (scene) runScene(scene, { fromStep: reprise.stepIndex, reprise: true });
  });

  document.addEventListener('b88:tour-start', () => {
    tourActive = true;
  });

  document.addEventListener('b88:tour-end', () => {
    tourActive = false;
  });

  function clearPositionUpdater() {
    if (positionCleanup) {
      positionCleanup();
      positionCleanup = null;
    }
  }

  function cancelCurrentScene() {
    cacherBulle();
    cacherObjets();
    if (!runningScene) return;

    runningScene.cancel();
  }

  // ---------------------------------------------------------------
  // BULLE DE SCÈNE (petite réplique facultative d'une étape)
  // ---------------------------------------------------------------
  // Distincte du dialogue : pas de champ de saisie, elle suit Niamh et
  // disparaît seule. Décision de Tito (2026-12-04) : une étape PEUT
  // porter une courte réplique ; sans texte, la scène reste muette.

  let bulle = null;
  let bulleSuivi = 0;
  let bulleMinuteur = 0;

  // Style d'une bulle (Atelier) : forme, côté où elle se place par
  // rapport à Niamh, type et position de la queue, petit décalage.
  const COTE_QUEUE = { haut: 'bas', bas: 'haut', gauche: 'droite', droite: 'gauche' };

  function direBulle(texte, secondes, style) {
    const st = style && typeof style === 'object' ? style : {};
    const forme = st.forme || 'classique';
    const cote = COTE_QUEUE[st.cote] ? st.cote : 'haut';
    const queue = ['pointe', 'pensee', 'eclair', 'aucune'].includes(st.queue) ? st.queue : 'pointe';
    const queuePos = Math.max(5, Math.min(95, Number(st.queuePos ?? 50))) / 100;
    const dx = Number(st.dx) || 0;
    const dy = Number(st.dy) || 0;

    if (!bulle) {
      bulle = document.createElement('div');
      bulle.setAttribute('role', 'status');
      // L'essentiel en ligne, le reste dans css/bulles.css.
      bulle.style.cssText = 'position:fixed;z-index:10002;pointer-events:none;left:0;top:0';
      document.body.appendChild(bulle);
    }

    bulle.className = `b88-bulle b88-scene-bulle forme-${forme} queue-${queue} queue-${COTE_QUEUE[cote]}`;
    bulle.style.setProperty('--queue-pos', queuePos * 100 + '%');
    bulle.textContent = texte;
    bulle.hidden = false;

    const suivre = () => {
      if (!bulle || bulle.hidden) return;
      // Niamh mesure ~275 px de haut à taille 1 sur PC.
      const pos = window.characterGetPosition?.();
      if (pos) {
        const taille = (Number(window.characterScale) || 1) * (Number(window.characterGetSize?.()) || 1);
        const haut = 275 * taille;
        const tete = window.innerHeight - pos.y - haut;
        const demiCorps = haut * 0.22;
        const w = bulle.offsetWidth;
        const h = bulle.offsetHeight;
        let x, y;
        if (cote === 'gauche') { x = pos.x - demiCorps - w - 14; y = tete + haut * 0.2 - h * queuePos; }
        else if (cote === 'droite') { x = pos.x + demiCorps + 14; y = tete + haut * 0.2 - h * queuePos; }
        else if (cote === 'bas') { x = pos.x - w * queuePos; y = window.innerHeight - pos.y + 16; }
        else { x = pos.x - w * queuePos; y = tete - h - 6; }
        x = Math.max(8, Math.min(x + dx, window.innerWidth - w - 8));
        y = Math.max(8, Math.min(y + dy, window.innerHeight - h - 8));
        bulle.style.left = x + 'px';
        bulle.style.top = y + 'px';
      }
      bulleSuivi = requestAnimationFrame(suivre);
    };

    cancelAnimationFrame(bulleSuivi);
    suivre();

    clearTimeout(bulleMinuteur);
    const duree = Number(secondes) > 0
      ? Number(secondes)
      : Math.max(2.5, String(texte).length * 0.06);
    bulleMinuteur = setTimeout(cacherBulle, duree * 1000);
  }

  // ---------------------------------------------------------------
  // OBJETS DE DÉCOR (arbre, chaise, feu de camp… : js/objets.js)
  // ---------------------------------------------------------------
  // scene.objets = [{ id, type, at: point, taille, devant, miroir, de, a }]
  // Un objet est visible de l'étape « de » à l'étape « a » (vide = jusqu'à
  // la fin de la scène, et il reste si la scène garde sa dernière pose).

  const objetsAffiches = new Map();
  let calquesObjets = null;
  let suiviObjets = 0;

  function lesCalques() {
    if (!calquesObjets) {
      const creer = (id) => {
        const c = document.createElement('div');
        c.id = id;
        c.className = 'b88-objets';
        c.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:' +
          (id === 'b88-objets-devant' ? 10001 : 9990);
        document.body.appendChild(c);
        return c;
      };
      calquesObjets = { derriere: creer('b88-objets-derriere'), devant: creer('b88-objets-devant') };
    }
    return calquesObjets;
  }

  function placerObjets() {
    const lib = window.B88_OBJETS;
    if (!lib) return;
    const echelle = Number(window.characterScale) || 1;
    for (const { el, obj } of objetsAffiches.values()) {
      if (!obj.at) continue;
      const p = resolvePoint(obj.at);
      const t = lib.tailleObjet(obj.type, obj.taille, echelle);
      el.style.width = t.l + 'px';
      el.style.height = t.h + 'px';
      el.style.left = (p.x - t.l / 2) + 'px';
      el.style.top = (window.innerHeight - p.y - t.h) + 'px';
    }
  }

  function suivreObjets() {
    cancelAnimationFrame(suiviObjets);
    if (!objetsAffiches.size) return;
    const boucle = () => {
      placerObjets();
      if (objetsAffiches.size) suiviObjets = requestAnimationFrame(boucle);
    };
    boucle();
  }

  function afficherObjets(scene, index) {
    const lib = window.B88_OBJETS;
    if (!lib) return;
    const voulus = (Array.isArray(scene?.objets) ? scene.objets : []).filter(o => (
      o && lib.OBJETS[o.type] &&
      (Number(o.de) || 0) <= index &&
      (o.a === null || o.a === undefined || o.a === '' || index <= Number(o.a))
    ));
    const ids = new Set(voulus.map(o => String(o.id)));

    for (const [id, e] of objetsAffiches) {
      if (!ids.has(id)) { e.el.remove(); objetsAffiches.delete(id); }
    }

    const calques = lesCalques();
    for (const o of voulus) {
      const id = String(o.id);
      let e = objetsAffiches.get(id);
      if (!e || e.type !== o.type) {
        e?.el.remove();
        const el = document.createElement('div');
        el.className = 'b88-objet';
        el.dataset.id = id;
        el.style.position = 'absolute';
        el.innerHTML = lib.svgObjet(o.type);
        e = { el, type: o.type };
        objetsAffiches.set(id, e);
      }
      e.obj = o;
      e.el.classList.toggle('miroir', !!o.miroir);
      const calque = o.devant ? calques.devant : calques.derriere;
      if (e.el.parentNode !== calque) calque.appendChild(e.el);
    }
    suivreObjets();
  }

  function cacherObjets() {
    cancelAnimationFrame(suiviObjets);
    for (const e of objetsAffiches.values()) e.el.remove();
    objetsAffiches.clear();
  }

  function cacherBulle() {
    clearTimeout(bulleMinuteur);
    cancelAnimationFrame(bulleSuivi);
    if (bulle) bulle.hidden = true;
  }

  // Poses enregistrées dans l'Atelier (scenes-v2.json, « poses ») :
  // une animation figée sur une image précise.
  let poses = [];

  function poseDe(id) {
    if (id === null || id === undefined || id === '') return null;
    return poses.find(pose => String(pose.id) === String(id)) || null;
  }

  // ---------------------------------------------------------------
  // DÉPLACEMENT À PIED
  // ---------------------------------------------------------------

  function walkTo(
    targetX,
    targetY,
    speed,
    walkAnimation,
    autoFace,
    cancelRef
  ) {
    return new Promise(resolve => {
      const stepMs = 16;
      const pixelsPerStep = Math.max(1, speed) / 1000 * stepMs;

      if (typeof window.characterPlay === 'function') {
        window.characterPlay(walkAnimation);
      }

      function finish() {
        if (!cancelRef.cancelled &&
            typeof window.characterMoveTo === 'function') {
          window.characterMoveTo(targetX, targetY);
        }

        resolve();
      }

      function tick() {
        if (cancelRef.cancelled) {
          resolve();
          return;
        }

        const position =
          typeof window.characterGetPosition === 'function'
            ? window.characterGetPosition()
            : null;

        if (!position) {
          finish();
          return;
        }

        const dx = targetX - position.x;
        const dy = targetY - position.y;
        const distance = Math.hypot(dx, dy);

        if (distance <= pixelsPerStep) {
          finish();
          return;
        }

        const nextX = position.x + dx / distance * pixelsPerStep;
        const nextY = position.y + dy / distance * pixelsPerStep;

        if (autoFace && typeof window.characterRotate === 'function') {
          window.characterRotate(0, dx < 0 ? 180 : 0, 0);
        }

        if (typeof window.characterMoveTo === 'function') {
          window.characterMoveTo(nextX, nextY);
        }

        const timer = setTimeout(() => {
          cancelRef.timers.delete(timer);
          tick();
        }, stepMs);

        cancelRef.timers.add(timer);
      }

      tick();
    });
  }

  // ---------------------------------------------------------------
  // GESTION DE LA POSITION PENDANT UNE ÉTAPE
  // ---------------------------------------------------------------

  function activatePositionMode(point, target, cancelRef) {
    clearPositionUpdater();

    if (point.mode === 'follow') {
      const update = () => {
        if (cancelRef.cancelled) return;

        const position = resolvePoint(point);

        if (typeof window.characterMoveTo === 'function') {
          window.characterMoveTo(position.x, position.y);
        }
      };

      const interval = setInterval(update, 100);

      positionCleanup = () => clearInterval(interval);

      return;
    }

    const xRatio = target.x / Math.max(1, window.innerWidth);
    const yRatio = target.y / Math.max(1, window.innerHeight);

    const onResize = () => {
      if (cancelRef.cancelled) return;

      if (typeof window.characterMoveTo === 'function') {
        window.characterMoveTo(
          xRatio * window.innerWidth,
          yRatio * window.innerHeight
        );
      }
    };

    window.addEventListener('resize', onResize);

    positionCleanup = () => {
      window.removeEventListener('resize', onResize);
    };
  }

  // ---------------------------------------------------------------
  // EXÉCUTION D'UNE SCÈNE
  // ---------------------------------------------------------------

  async function runScene(scene, options = {}) {
    const preview = options.preview === true;
    // Reprise après une interruption : on repart de l'étape où le
    // visiteur a cliqué, pas du début de la chorégraphie.
    const depart = Math.max(0, Number(options.fromStep) || 0);
    // Une reprise n'est pas une nouvelle diffusion : ni fréquence, ni
    // délai d'attente ne doivent l'empêcher de repartir.
    const reprise = options.reprise === true;

    if (!scene || !Array.isArray(scene.steps) || !scene.steps.length) {
      console.warn('[scene-reader] Scène vide ou invalide.');
      return;
    }

// Pendant la visite, seules les scènes de visite sont autorisées.
// Hors visite, les scènes de visite restent inactives.
if (!preview && dialogueOuvert) return;
if (!preview && tourActive !== isTourScene(scene)) return;
if (!preview && !reprise && !canRun(scene)) return;

    // Une scène non interruptible bloque les autres scènes.
    if (runningScene) {
      const currentDefinition = scenes.find(
        item => String(item.id) === String(runningScene.id)
      );

      // La visite passe avant tout : une scène de chargement « non
      // interruptible » (qui tient la pose indéfiniment) ne doit pas
      // bloquer Niamh pendant la visite.
      const visitePrioritaire = tourActive && isTourScene(scene);

      if (
        !visitePrioritaire &&
        currentDefinition &&
        currentDefinition.conditions?.interruptible === false
      ) {
        return;
      }

      cancelCurrentScene();
    }

    if (!preview && !reprise) markRan(scene);

    // Le décor d'une scène précédente (gardé avec sa dernière pose) s'en va.
    cacherObjets();

    clearPositionUpdater();

    const cancelRef = {
      cancelled: false,
      timers: new Set()
    };

    runningScene = {
      id: scene.id,
      stepIndex: depart,

      cancel() {
        cancelRef.cancelled = true;

        cancelRef.timers.forEach(timer => {
          clearTimeout(timer);
        });

        cancelRef.timers.clear();
        clearPositionUpdater();

        if (runningScene?.id === scene.id) {
          runningScene = null;
        }
      }
    };

    const repeat = Math.max(0, Number(scene.end?.repeat ?? 1));
    const loops = repeat === 0 ? Infinity : repeat;

    try {
      for (let loop = 0; loop < loops; loop++) {
        if (cancelRef.cancelled) break;

        // La reprise ne vaut que pour le premier tour de boucle.
        const premier = loop === 0 ? Math.min(depart, scene.steps.length - 1) : 0;

        for (let i = premier; i < scene.steps.length; i++) {
          if (cancelRef.cancelled) break;

          const step = scene.steps[i];

          if (runningScene?.id === scene.id) runningScene.stepIndex = i;

          document.dispatchEvent(new CustomEvent('b88:scene-etape', {
            detail: { id: scene.id, index: i }
          }));

          const pause = Math.max(0, Number(step.pause) || 0);

          if (pause > 0) {
            await wait(pause * 1000, cancelRef);
          }

          if (cancelRef.cancelled) break;

          const point = scene.points?.[step.at];

          if (!point) {
            console.warn(
              `[scene-reader] Point "${step.at}" introuvable dans la scène ${scene.id}.`
            );
            continue;
          }

          // L'étape précédente pouvait suivre un bloc (mode « follow ») :
          // ce suivi s'arrête, sinon il ramènerait Niamh en arrière pendant
          // qu'elle marche vers le nouvel endroit.
          clearPositionUpdater();

          // Décor de cette étape
          afficherObjets(scene, i);

          const target = resolvePoint(point);
          const move = step.move || {};

          // Déplacement
          if (
            move.type === 'walk' &&
            !window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ) {
            await walkTo(
              target.x,
              target.y,
              Number(move.speed) || 200,
              move.walkAnimation || 'Running',
              step.autoFace !== false,
              cancelRef
            );
          } else if (typeof window.characterMoveTo === 'function') {
            window.characterMoveTo(target.x, target.y);
          }

          if (cancelRef.cancelled) break;

          // Animation, ou pose figée (animation arrêtée sur une image)
          const pose = poseDe(step.pose);
          const animation = pose?.animation || step.animation;
          const image = pose ? pose.temps : step.frame;

          if (animation && image !== null && image !== undefined &&
              typeof window.characterPlayAt === 'function') {
            window.characterPlayAt(animation, Number(image) || 0);
          } else if (animation && typeof window.characterPlay === 'function') {
            window.characterPlay(animation);
          }

          // Taille (1 = taille normale)
          if (typeof window.characterSetSize === 'function') {
            const taille = Number(step.size);
            window.characterSetSize(taille > 0 ? taille : 1);
          }

          // Petite réplique facultative
          if (step.say && String(step.say).trim()) {
            direBulle(String(step.say).trim(), step.sayFor, step.bulle);
          } else {
            cacherBulle();
          }

          // Orientation
          const rotation = step.rotation || {};

          if (typeof window.characterRotate === 'function') {
            window.characterRotate(
              Number(rotation.x) || 0,
              Number(rotation.y) || 0,
              Number(rotation.z) || 0
            );
          }

          // Zone cliquable (hitbox), ajustée à la pose de cette étape
          if (typeof window.characterSetHitbox === 'function') {
          window.characterSetHitbox(
          step.hitbox
          || scene.hitbox
          || scene.steps?.[0]?.hitbox
          || pageHitbox
        );          
  }

          // Champs de dialogue
          applyFieldOffsets(step.bubble, step.form);

          // Positionnement dynamique
          activatePositionMode(point, target, cancelRef);

          // Durée facultative : null signifie maintien jusqu'à la suite.
          if (step.duration !== null && step.duration !== undefined) {
            const duration = Math.max(0, Number(step.duration) || 0);

            await wait(duration * 1000, cancelRef);
          }
        }
      }

      if (cancelRef.cancelled) return;

      // Le positionnement follow reste actif après la scène.
      // Une nouvelle scène remplacera ce positionnement à son démarrage.
      const endAction = scene.end?.action || 'hold';
      const nextId = scene.end?.next;

      runningScene = null;

      // Signale la fin aux scènes qui attendent cet événement.
      document.dispatchEvent(new CustomEvent('b88:scene-ended', {
        detail: { id: scene.id }
      }));

      // Enchaînement éventuel.
      if (endAction === 'chain' && nextId !== null && nextId !== undefined) {
        const nextScene = scenes.find(
          item => String(item.id) === String(nextId)
        ) || (preview ? (window.B88_ATELIER_SCENES || []).find(
          item => String(item.id) === String(nextId)
        ) : null);

        if (nextScene) {
          runScene(nextScene, { preview });
        } else {
          console.warn(
            `[scene-reader] Scène suivante introuvable : ${nextId}.`
          );
        }
      }

    } catch (error) {
      console.error(
        `[scene-reader] Erreur pendant la scène ${scene.id} :`,
        error
      );

      clearPositionUpdater();

      if (runningScene?.id === scene.id) {
        runningScene = null;
      }
    }
  }

  // ---------------------------------------------------------------
  // DÉCLENCHEURS
  // ---------------------------------------------------------------

function tryRun(scene) {
  runScene(scene);
}

  function addTriggerCleanup(cleanup) {
    triggerCleanups.push(cleanup);
  }

  function attachTrigger(scene) {
    const trigger = scene.trigger || {};
    const type = trigger.type;
    const delay = Math.max(0, Number(trigger.delay) || 0) * 1000;

    let pendingTimer = null;

    function fire() {
      if (pendingTimer) clearTimeout(pendingTimer);

      pendingTimer = setTimeout(() => {
        pendingTimer = null;
        tryRun(scene);
      }, delay);
    }

    function cleanupTimer() {
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        pendingTimer = null;
      }
    }

    // Chargement de la page
    if (type === 'load') {
      fire();
      addTriggerCleanup(cleanupTimer);
      return;
    }

    // Entrée d'un élément dans l'écran
    if (type === 'enter') {
      const element = getElement(trigger.selector);
      if (!element) return;

      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            fire();
          } else if (trigger.leave === 'stop') {
            cleanupTimer();

            if (runningScene?.id === scene.id) {
              cancelCurrentScene();
            }
          }
        });
      }, {
        threshold: Math.min(
          1,
          Math.max(0, Number(trigger.threshold ?? 0.5))
        )
      });

      observer.observe(element);

      addTriggerCleanup(() => {
        observer.disconnect();
        cleanupTimer();
      });

      return;
    }

    // Pourcentage de défilement
    if (type === 'scroll') {
      let fired = false;

      const onScroll = () => {
        const maxScroll = document.documentElement.scrollHeight
          - window.innerHeight;

        const percentage = maxScroll > 0
          ? window.scrollY / maxScroll * 100
          : 0;

        const threshold = Number(trigger.scrollPct ?? 50);

        if (!fired && percentage >= threshold) {
          fired = true;
          fire();
        }

        if (
          fired &&
          percentage < threshold &&
          trigger.leave === 'stop'
        ) {
          fired = false;
          cleanupTimer();

          if (runningScene?.id === scene.id) {
            cancelCurrentScene();
          }
        }
      };

      window.addEventListener('scroll', onScroll, { passive: true });

      addTriggerCleanup(() => {
        window.removeEventListener('scroll', onScroll);
        cleanupTimer();
      });

      return;
    }

    // Clic sur l'avatar
    if (type === 'avatar-click') {
      const listener = fire;

      document.addEventListener('b88:character-click', listener);

      addTriggerCleanup(() => {
        document.removeEventListener('b88:character-click', listener);
        cleanupTimer();
      });

      return;
    }

    // Clic sur un élément
    if (type === 'element-click') {
      const element = getElement(trigger.selector);
      if (!element) return;

      element.addEventListener('click', fire);

      addTriggerCleanup(() => {
        element.removeEventListener('click', fire);
        cleanupTimer();
      });

      return;
    }

    // Survol d'un élément
    if (type === 'hover') {
      const element = getElement(trigger.selector);
      if (!element) return;

      const onEnter = fire;

      const onLeave = () => {
        cleanupTimer();

        if (
          trigger.leave === 'stop' &&
          runningScene?.id === scene.id
        ) {
          cancelCurrentScene();
        }
      };

      element.addEventListener('mouseenter', onEnter);

      if (trigger.leave === 'stop') {
        element.addEventListener('mouseleave', onLeave);
      }

      addTriggerCleanup(() => {
        element.removeEventListener('mouseenter', onEnter);
        element.removeEventListener('mouseleave', onLeave);
        cleanupTimer();
      });

      return;
    }

    // Inactivité
    if (type === 'idle') {
      const idleMs = Math.max(
        0,
        Number(trigger.idleSeconds ?? 10)
      ) * 1000;

      let idleTimer = null;

      const reset = () => {
        clearTimeout(idleTimer);

        idleTimer = setTimeout(() => {
          fire();
        }, idleMs);
      };

      const events = [
        'mousemove',
        'keydown',
        'scroll',
        'click',
        'touchstart'
      ];

      events.forEach(eventName => {
        window.addEventListener(eventName, reset, { passive: true });
      });

      reset();

      addTriggerCleanup(() => {
        clearTimeout(idleTimer);
        cleanupTimer();

        events.forEach(eventName => {
          window.removeEventListener(eventName, reset);
        });
      });

      return;
    }

    // Fin d'une autre scène
    if (type === 'after-scene') {
      const expectedId = String(trigger.afterScene);

      const listener = event => {
        if (String(event.detail?.id) === expectedId) {
          fire();
        }
      };

      document.addEventListener('b88:scene-ended', listener);

      addTriggerCleanup(() => {
        document.removeEventListener('b88:scene-ended', listener);
        cleanupTimer();
      });

      return;
    }

    // Événement personnalisé
    if (type === 'event') {
      if (!trigger.eventName) return;

      const listener = fire;

      document.addEventListener(trigger.eventName, listener);

      addTriggerCleanup(() => {
        document.removeEventListener(trigger.eventName, listener);
        cleanupTimer();
      });
    }
  }

  // ---------------------------------------------------------------
  // INITIALISATION
  // ---------------------------------------------------------------

  function init(data) {
    if (
      !data ||
      data.version !== 2 ||
      !Array.isArray(data.scenes)
    ) {
      console.warn('[scene-reader] JSON invalide ou version incorrecte.');
      return;
    }
    pageHitbox = data.avatar?.hitbox || hitboxDefaults;
    poses = Array.isArray(data.poses) ? data.poses : [];
    
    // Nettoyage d'une éventuelle initialisation précédente.
    triggerCleanups.forEach(cleanup => cleanup());
    triggerCleanups.length = 0;

    cancelCurrentScene();
    clearPositionUpdater();

    const page = currentPage();
    const device = currentDevice();

    const surLaPage = scene => (
      scene &&
      scene.enabled === true &&
      Array.isArray(scene.pages) &&
      scene.pages.includes(page) &&
      Array.isArray(scene.devices)
    );

    scenes = data.scenes.filter(
      scene => surLaPage(scene) && scene.devices.includes(device)
    );

    // Téléphone : une scène PC sans équivalent mobile est jouée en
    // version « coin d'écran » (voir versionMobileAuto). Une vraie scène
    // mobile, enregistrée avec le même déclencheur, passe devant.
    if (device === 'mobile') {
      const declencheursMobiles = new Set(scenes.map(cleDeclencheur));

      data.scenes
        .filter(scene => (
          surLaPage(scene) &&
          scene.devices.includes('pc') &&
          !scene.devices.includes('mobile') &&
          // La visite sur téléphone est confiée à Niamh automatique.
          !isTourScene(scene) &&
          !declencheursMobiles.has(cleDeclencheur(scene))
        ))
        .forEach(scene => scenes.push(versionMobileAuto(scene)));
    }

    scenes.sort((a, b) => {
      return (Number(b.priority) || 0) - (Number(a.priority) || 0);
    });

    installerNiamhAuto();

const attachAll = () => {
  scenes.forEach(attachTrigger);

  // Synchronise l'état si la visite a démarré avant le moteur de scènes.
  const etatVisite = window.B88TourState;
  tourActive = etatVisite?.active === true;

  // Rejoue l'étape actuelle pour que Niamh adopte la bonne pose.
  if (tourActive && etatVisite.step) {
    document.dispatchEvent(new CustomEvent(etatVisite.step));

    if (etatVisite.detail && etatVisite.detail.nom === etatVisite.step) {
      document.dispatchEvent(new CustomEvent('b88:visite-etape', {
        detail: etatVisite.detail
      }));
    }
  }
  console.info(
    `[scene-reader] ${scenes.length} scène(s) chargée(s) pour "${page}" / "${device}".`
  );
};

    if (
      window.characterAnimations &&
      window.characterAnimations.length
    ) {
      attachAll();
    } else {
      document.addEventListener('b88:animations-ready', attachAll, {
        once: true
      });
    }
  }

  // ---------------------------------------------------------------
  // NIAMH AUTOMATIQUE : VISITE ET COIN DE REPOS
  // ---------------------------------------------------------------
  //
  // Sans aucune scène enregistrée, Niamh :
  // - accompagne la visite guidée de chaque page (signal
  //   « b88:visite-etape » de tour.js) : sur PC elle se tient à côté du
  //   bloc présenté, sur téléphone elle se tient sur la carte de la visite ;
  // - se pose ensuite dans le coin en bas à droite, prête à être
  //   interrogée (au chargement et à la fin de la visite).
  // Une scène enregistrée pour la même page, le même appareil et le même
  // déclencheur passe toujours devant.

  // Taille mesurée sur PC (environ 275 px de haut) ; character.js la
  // réduit sur téléphone (window.characterScale).
  const echelleNiamh = () => Number(window.characterScale) || 1;
  const HAUTEUR_PC_PX = 290;
  const DEMI_LARGEUR_PC_PX = 45;
  const MARGE_PX = 12;
  const hauteurNiamh = () => HAUTEUR_PC_PX * echelleNiamh();
  const demiLargeur = () => DEMI_LARGEUR_PC_PX * echelleNiamh();

  const POSES_VISITE = ['Classique_Pose', 'Reaching Out', 'Pose cool', 'Debout mains dos'];
  const POSE_REPOS = 'Standing';

  let niamhAutoInstallee = false;

  function aUneSceneEnregistree(type, eventName) {
    return scenes.some(scene => {
      const t = scene.trigger || {};
      return !scene.autoMobile
        && !scene.autoNiamh
        && t.type === type
        && (eventName === undefined || t.eventName === eventName);
    });
  }

  function borner(v, min, max) {
    return Math.min(Math.max(v, min), Math.max(min, max));
  }

  // Coordonnées du moteur : x depuis la gauche, y depuis le BAS de l'écran
  // (position des pieds). Les rectangles DOM ont leur y depuis le haut.
  function versMoteur(x, piedsDepuisHaut) {
    return { x, y: window.innerHeight - piedsDepuisHaut };
  }

  function rectCarte(carte) {
    const el = carte && carte.isConnected ? carte : document.querySelector('.b88-tour-card');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return r.width > 0 ? r : null;
  }

  // Sur la carte de la visite, côté droit : visible sans rien cacher.
  function surLaCarte(c) {
    return versMoteur(
      borner(c.right - demiLargeur() - MARGE_PX, demiLargeur(), window.innerWidth - demiLargeur()),
      Math.max(hauteurNiamh(), c.top + 4)
    );
  }

  function placementVisite(cibles, carte) {
    const L = window.innerWidth;
    const H = window.innerHeight;
    const c = rectCarte(carte);
    const telephone = currentDevice() === 'mobile';

    const cible = (cibles || [])
      .filter(el => el && el.isConnected)
      .map(el => el.getBoundingClientRect())
      .find(r => r.width > 0 && r.height > 0);

    if (telephone || !cible) {
      if (c) {
        // PC sans bloc : debout à côté de la carte, sinon dessus.
        if (!telephone && c.right + 2 * demiLargeur() + MARGE_PX < L) {
          return versMoteur(c.right + demiLargeur() + MARGE_PX, H - DOCK_BAS_PX);
        }
        return surLaCarte(c);
      }
      return { x: L - DOCK_DROITE_PX, y: DOCK_BAS_PX };
    }

    // PC : à gauche du bloc s'il y a la place, sinon à droite, sinon
    // contre son bord droit, à l'intérieur.
    const place = 2 * demiLargeur() + MARGE_PX;
    let x;
    let piedsVoulus = cible.bottom;
    if (cible.left >= place) x = cible.left - demiLargeur() - MARGE_PX;
    else if (L - cible.right >= place) x = cible.right + demiLargeur() + MARGE_PX;
    else {
      // Bloc pleine largeur : perchée sur son bord haut, côté droit,
      // pour ne rien cacher. Faute de place au-dessus, contre son bas.
      x = cible.right - demiLargeur() - MARGE_PX;
      if (cible.top >= hauteurNiamh()) piedsVoulus = cible.top;
    }

    // La tête reste toujours à l'écran.
    let pieds = borner(piedsVoulus, hauteurNiamh(), H - DOCK_BAS_PX);

    // Jamais derrière la carte de la visite : elle monte dessus, ou
    // se décale à côté si la carte est trop haute.
    if (c && x > c.left - demiLargeur() && x < c.right + demiLargeur() && pieds > c.top) {
      if (c.top + 4 >= hauteurNiamh()) {
        pieds = c.top + 4;
      } else if (c.left >= place) {
        x = c.left - demiLargeur() - MARGE_PX;
      } else {
        x = c.right + demiLargeur() + MARGE_PX;
      }
    }

    return versMoteur(borner(x, demiLargeur(), L - demiLargeur()), pieds);
  }

  function sceneAuto(id, eventName, calc, animation) {
    const scene = {
      id,
      name: id,
      enabled: true,
      autoNiamh: true,
      priority: 0,
      pages: [currentPage()],
      devices: [currentDevice()],
      trigger: eventName ? { type: 'event', eventName, delay: 0 } : { type: 'load', delay: 0 },
      conditions: { frequency: 'always', cooldownSeconds: 0, interruptible: true },
      points: { A: { calc, mode: 'follow' } },
      steps: [{
        animation,
        at: 'A',
        duration: null,
        pause: 0,
        move: { type: 'instant' },
        rotation: { x: 0, y: 0, z: 0 },
        bubble: { x: 0, y: 0 },
        form: { x: 0, y: 0 }
      }],
      end: { action: 'hold', next: null, repeat: 1 }
    };

    // Présente dans la liste pour que la reprise après le dialogue la
    // retrouve ; une seule à la fois par identifiant.
    scenes = scenes.filter(item => String(item.id) !== id);
    scenes.push(scene);
    return scene;
  }

  function niamhAuRepos() {
    if (tourActive || aUneSceneEnregistree('load')) return;

    runScene(sceneAuto(
      'auto-repos',
      null,
      () => ({ x: Math.max(DOCK_DROITE_PX, window.innerWidth - DOCK_DROITE_PX), y: DOCK_BAS_PX }),
      POSE_REPOS
    ));
  }

  function installerNiamhAuto() {
    // Dans l'Atelier, c'est l'éditeur qui place Niamh.
    if (window.B88_ATELIER) return;
    // Au chargement (et à chaque init) : le coin de repos, si la page
    // n'a pas sa propre scène de chargement.
    const auChargement = () => setTimeout(niamhAuRepos, 0);

    if (window.characterAnimations && window.characterAnimations.length) {
      auChargement();
    } else {
      document.addEventListener('b88:animations-ready', auChargement, { once: true });
    }

    if (niamhAutoInstallee) return;
    niamhAutoInstallee = true;

    document.addEventListener('b88:visite-etape', event => {
      const d = event.detail || {};
      if (!d.nom || aUneSceneEnregistree('event', d.nom)) return;

      const dernier = d.index === d.total - 1;
      const animation = d.index === 0
        ? 'Happy'
        : dernier ? 'Thankfull' : POSES_VISITE[(d.index - 1) % POSES_VISITE.length];

      runScene(sceneAuto(
        'auto-visite',
        d.nom,
        () => placementVisite(d.cibles, d.carte),
        animation
      ));
    });

    // Fin ou abandon de la visite : retour au coin (ou à la scène de
    // chargement enregistrée de la page, rejouée telle quelle).
    document.addEventListener('b88:tour-end', () => {
      setTimeout(() => {
        if (tourActive) return;
        const chargement = scenes.find(scene =>
          !scene.autoNiamh && (scene.trigger || {}).type === 'load');
        if (chargement) runScene(chargement, { reprise: true });
        else niamhAuRepos();
      }, 0);
    });
  }

  // ---------------------------------------------------------------
  // VERSION MOBILE AUTOMATIQUE
  // ---------------------------------------------------------------

  // Deux scènes « se remplacent » si elles partent du même déclencheur.
  function cleDeclencheur(scene) {
    const t = scene.trigger || {};
    return [t.type || '', t.eventName || t.selector || ''].join('|');
  }

  // Les points PC visent des éléments placés pour un grand écran : sur
  // téléphone, la mise en page empile tout et ces positions tombent
  // n'importe où. La version auto garde la chorégraphie (animations,
  // durées, pauses, orientation, enchaînements) et cale Niamh dans le
  // coin, sans marche et avec les bulles à leur place par défaut.
  function versionMobileAuto(scene) {
    const points = {};

    Object.keys(scene.points || {}).forEach(nom => {
      points[nom] = { dock: true, mode: 'follow' };
    });

    return {
      ...scene,
      devices: ['mobile'],
      autoMobile: true,
      points,
      steps: (scene.steps || []).map(step => ({
        ...step,
        move: { type: 'instant' },
        bubble: { x: 0, y: 0 },
        form: { x: 0, y: 0 }
      }))
    };
  }

  // ---------------------------------------------------------------
  // API PUBLIQUE
  // ---------------------------------------------------------------

  window.b88LoadScenes = function (url) {
    fetch(url)
      .then(response => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        return response.json();
      })
      .then(init)
      .catch(error => {
        console.warn('[scene-reader] Impossible de charger le JSON :', error);
      });
  };

  window.b88InitScenes = init;

  // L'aperçu admin ne consomme pas les conditions de fréquence.
  window.b88PlayScene = function (scene, options = {}) {
    return runScene(scene, { preview: true, fromStep: options.fromStep || 0 });
  };

  // Atelier : mêmes calculs que pendant une vraie scène.
  window.b88ResolvePoint = resolvePoint;
  window.b88DireBulle = direBulle;
  window.b88CacherBulle = cacherBulle;
  window.b88AfficherObjets = afficherObjets;
  window.b88CacherObjets = cacherObjets;

  // Atelier : poses à jour sans recharger la page.
  window.b88SetPoses = function (liste) {
    poses = Array.isArray(liste) ? liste : [];
  };

  // Arrêt d'une relecture en cours (bouton « ■ Arrêter » de l'éditeur).
  window.b88StopScene = function () {
    cancelCurrentScene();
    clearPositionUpdater();
  };

})();
