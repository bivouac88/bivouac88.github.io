import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/+esm';

// Accessoires de saison de Niamh : petits objets 3D fabriqués ici, en
// code (pas de fichier à télécharger), et accrochés à un os de son
// squelette. Ils suivent donc tous ses mouvements.
//
// Chaque accessoire est dessiné dans un repère simple : 1 = la hauteur de
// sa tête, l'origine à la base du crâne (os Head) ou du cou (os Neck),
// y vers le haut, z vers l'avant (vers le visiteur), x vers sa gauche.

function matiere(couleur, options = {}) {
  return new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.9, metalness: 0, ...options });
}

// Texture de tricot : côtes verticales, deux couleurs en rayures.
function texteTricot(couleur, rayure) {
  const toile = document.createElement('canvas');
  toile.width = 64;
  toile.height = 64;
  const ctx = toile.getContext('2d');
  for (let y = 0; y < 64; y++) {
    ctx.fillStyle = (Math.floor(y / 16) % 2 === 0) ? couleur : rayure;
    ctx.fillRect(0, y, 64, 1);
  }
  // Côtes : bandes plus sombres
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let x = 0; x < 64; x += 8) ctx.fillRect(x, 0, 3, 64);
  const texture = new THREE.CanvasTexture(toile);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export const FABRIQUES = {
  // Bonnet en laine à pompon.
  bonnet({ couleur = '#9b2335', rayure = '#f3ead8', pompon = '#f3ead8' } = {}) {
    const groupe = new THREE.Group();
    const tricot = texteTricot(couleur, rayure);
    tricot.repeat.set(6, 1);
    const calotte = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      matiere(0xffffff, { map: tricot, side: THREE.DoubleSide })
    );
    calotte.scale.set(1, 0.95, 1.12);
    groupe.add(calotte);
    const revers = new THREE.Mesh(
      new THREE.TorusGeometry(0.57, 0.075, 12, 32),
      matiere(rayure)
    );
    revers.rotation.x = Math.PI / 2;
    revers.scale.set(1, 1.12, 1);
    groupe.add(revers);
    const boule = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), matiere(pompon));
    boule.position.y = 0.6;
    groupe.add(boule);
    return groupe;
  },

  // Bonnet de fin d'année : rouge, bordure et pompon blancs, pointe qui
  // retombe sur le côté (cône en tronçons de plus en plus penchés).
  bonnet_fetes({ couleur = '#b3161d', blanc = '#f6f1e7' } = {}) {
    const groupe = new THREE.Group();
    const rouge = matiere(couleur);
    const calotte = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      matiere(couleur, { side: THREE.DoubleSide })
    );
    calotte.scale.set(1, 0.75, 1.12);
    groupe.add(calotte);
    // La pointe : chaque tronçon part du bout du précédent, un peu plus penché.
    let parent = groupe;
    let base = 0.42;
    const troncons = [[0.36, 0.42, 0.2], [0.24, 0.34, 0.55], [0.13, 0.32, 0.75], [0.04, 0.3, 0.6]];
    troncons.forEach(([rayonHaut, hauteur, penche], i) => {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(rayonHaut, base, hauteur, 24, 1, true), rouge);
      t.position.y = hauteur / 2;
      const pivot = new THREE.Group();
      pivot.position.y = i === 0 ? 0.3 : troncons[i - 1][1];
      pivot.rotation.z = -penche;
      pivot.add(t);
      parent.add(pivot);
      parent = pivot;
      base = rayonHaut;
    });
    const boule = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), matiere(blanc));
    boule.position.y = troncons[troncons.length - 1][1] + 0.05;
    parent.add(boule);
    const bordure = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.11, 12, 32), matiere(blanc));
    bordure.rotation.x = Math.PI / 2;
    bordure.scale.set(1, 1.12, 1);
    groupe.add(bordure);
    return groupe;
  },

  // Samhain : chapeau pointu noir, un peu tordu, ruban orange.
  chapeau_pointu({ couleur = '#1e1a22', ruban = '#e0701e' } = {}) {
    const groupe = new THREE.Group();
    const noir = matiere(couleur, { roughness: 0.85, side: THREE.DoubleSide });
    const bord = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.04, 40), noir);
    groupe.add(bord);
    let parent = groupe;
    let base = 0.56;
    const troncons = [[0.42, 0.5, 0.05], [0.27, 0.45, 0.18], [0.13, 0.4, 0.35], [0.02, 0.35, 0.5]];
    troncons.forEach(([rayonHaut, hauteur, penche], i) => {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(rayonHaut, base, hauteur, 24, 1, true), noir);
      t.position.y = hauteur / 2;
      const pivot = new THREE.Group();
      pivot.position.y = i === 0 ? 0.02 : troncons[i - 1][1];
      pivot.rotation.z = penche;
      pivot.rotation.x = -penche * 0.4;
      pivot.add(t);
      parent.add(pivot);
      parent = pivot;
      base = rayonHaut;
    });
    const bande = new THREE.Mesh(new THREE.CylinderGeometry(0.53, 0.565, 0.14, 32, 1, true), matiere(ruban, { side: THREE.DoubleSide }));
    bande.position.y = 0.1;
    groupe.add(bande);
    return groupe;
  },

  // Samhain : lanterne-citrouille tenue par une anse, visage qui luit.
  lanterne({ peau = '#e8761c', tige = '#4a6b2a', lueur = '#ffc04a' } = {}) {
    const groupe = new THREE.Group();
    const rayon = 0.5;
    const centre = -0.95;
    const geo = new THREE.SphereGeometry(rayon, 32, 20);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k);
      const cotes = 1 - 0.07 * Math.abs(Math.sin(Math.atan2(v.x, v.z) * 4));
      pos.setXYZ(k, v.x * cotes, v.y * 0.78, v.z * cotes);
    }
    geo.computeVertexNormals();
    const citrouille = new THREE.Mesh(geo, matiere(peau, { roughness: 0.6, emissive: '#3a1400' }));
    citrouille.position.y = centre;
    groupe.add(citrouille);
    const queue = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.18, 8), matiere(tige));
    queue.position.y = centre + rayon * 0.78 + 0.05;
    groupe.add(queue);
    // Le visage : yeux et bouche qui brillent, posés sur l'avant (+z).
    const mLueur = new THREE.MeshBasicMaterial({ color: lueur, side: THREE.DoubleSide });
    const triangle = (x, y, taille, haut = true) => {
      const forme = new THREE.Shape();
      forme.moveTo(-taille, haut ? -taille * 0.6 : taille * 0.6);
      forme.lineTo(taille, haut ? -taille * 0.6 : taille * 0.6);
      forme.lineTo(0, haut ? taille * 0.8 : -taille * 0.8);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(forme), mLueur);
      m.position.set(x, centre + y, rayon * 0.93 - Math.abs(x) * 0.35);
      m.rotation.y = x * 0.9;
      return m;
    };
    groupe.add(triangle(-0.17, 0.1, 0.09), triangle(0.17, 0.1, 0.09), triangle(0, -0.02, 0.05));
    const bouche = new THREE.Shape();
    bouche.moveTo(-0.26, 0.02);
    bouche.quadraticCurveTo(0, -0.2, 0.26, 0.02);
    bouche.lineTo(0.14, -0.02);
    bouche.lineTo(0.08, 0.04);
    bouche.lineTo(0.0, -0.04);
    bouche.lineTo(-0.08, 0.04);
    bouche.lineTo(-0.14, -0.02);
    const mBouche = new THREE.Mesh(new THREE.ShapeGeometry(bouche), mLueur);
    mBouche.position.set(0, centre - 0.14, rayon * 0.92);
    groupe.add(mBouche);
    // L'anse : un arc de fil du poing au sommet de la citrouille.
    const anse = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.02, 6, 24, Math.PI), matiere('#2b1a14'));
    anse.position.y = centre + rayon * 0.78 + 0.02;
    anse.scale.y = 1.9;
    groupe.add(anse);
    return groupe;
  },

  // Écharpe : un tour de cou et un pan qui tombe devant.
  echarpe({ couleur = '#9b2335', rayure = '#f3ead8' } = {}) {
    const groupe = new THREE.Group();
    const tricot = texteTricot(couleur, rayure);
    const tour = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.14, 12, 32),
      matiere(0xffffff, { map: tricot.clone() })
    );
    tour.material.map.repeat.set(1, 4);
    tour.rotation.x = Math.PI / 2;
    tour.scale.set(1, 0.9, 1);
    groupe.add(tour);
    const pan = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.9, 0.08),
      matiere(0xffffff, { map: tricot })
    );
    pan.position.set(0.18, -0.4, 0.38);
    pan.rotation.z = 0.12;
    pan.rotation.x = -0.15;
    groupe.add(pan);
    return groupe;
  },
  // Fleur dans les cheveux : cinq pétales et un cœur.
  fleur({ petale = '#f4a6c1', coeur = '#f7d148' } = {}) {
    const groupe = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), matiere(petale));
      const angle = (i / 5) * Math.PI * 2;
      p.position.set(Math.cos(angle) * 0.1, Math.sin(angle) * 0.1, 0);
      p.scale.set(1, 0.65, 0.35);
      p.rotation.z = angle;
      groupe.add(p);
    }
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), matiere(coeur));
    c.position.z = 0.02;
    groupe.add(c);
    return groupe;
  },

  // Lunettes de soleil : deux verres ronds, un pont, deux branches.
  lunettes({ monture = '#1d1d1f', verre = '#3a2a5e' } = {}) {
    const groupe = new THREE.Group();
    const mVerre = matiere(verre, { roughness: 0.15, metalness: 0.3 });
    const mMonture = matiere(monture, { roughness: 0.4 });
    for (const cote of [-1, 1]) {
      const v = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 24), mVerre);
      v.rotation.x = Math.PI / 2;
      v.position.x = cote * 0.16;
      groupe.add(v);
      const cerclage = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 8, 24), mMonture);
      cerclage.position.x = cote * 0.16;
      groupe.add(cerclage);
      const branche = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, 0.5), mMonture);
      branche.position.set(cote * 0.29, 0.02, -0.25);
      groupe.add(branche);
    }
    const pont = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.02), mMonture);
    pont.position.y = 0.04;
    groupe.add(pont);
    return groupe;
  },

  // Cocktail : verre à pied, boisson, rondelle d'agrume et paille.
  cocktail({ boisson = '#ff7a3d' } = {}) {
    const groupe = new THREE.Group();
    const mVerre = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.1 });
    const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), mVerre);
    pied.position.y = 0.15;
    groupe.add(pied);
    const socle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 16), mVerre);
    groupe.add(socle);
    const coupe = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.03, 0.3, 20, 1, true), mVerre);
    coupe.position.y = 0.45;
    groupe.add(coupe);
    const jus = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.03, 0.25, 20), matiere(boisson, { roughness: 0.3 }));
    jus.position.y = 0.42;
    groupe.add(jus);
    const agrume = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 16), matiere('#f2d43a'));
    agrume.position.set(0.17, 0.58, 0);
    agrume.rotation.z = Math.PI / 2;
    groupe.add(agrume);
    const paille = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.4, 6), matiere('#e8434d'));
    paille.position.set(-0.06, 0.65, 0);
    paille.rotation.z = 0.35;
    groupe.add(paille);
    return groupe;
  },

  // Couronne de printemps : un anneau de feuilles et de petites fleurs.
  couronne({ feuille = '#5f9e3a', fleurs = ['#f7f3ea', '#f4a6c1', '#f7d148'] } = {}) {
    const groupe = new THREE.Group();
    const rayon = 0.6;
    const tige = new THREE.Mesh(new THREE.TorusGeometry(rayon, 0.035, 8, 40), matiere('#6b5a2e'));
    tige.rotation.x = Math.PI / 2;
    groupe.add(tige);
    const mFeuille = matiere(feuille);
    const n = 14;
    for (let i = 0; i < n; i++) {
      const angle = (i / n) * Math.PI * 2;
      const x = Math.sin(angle) * rayon;
      const z = Math.cos(angle) * rayon;
      // deux feuilles de part et d'autre de la tige
      for (const sens of [-1, 1]) {
        const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 6), mFeuille);
        f.scale.set(1, 0.35, 1.9);
        f.position.set(x, 0.015 * sens, z);
        f.rotation.y = angle + Math.PI / 2 + sens * 0.5;
        groupe.add(f);
      }
      // une fleur sur deux
      if (i % 2 === 0) {
        const couleur = fleurs[(i / 2) % fleurs.length];
        const fleur = FABRIQUES.fleur({ petale: couleur, coeur: couleur === '#f7d148' ? '#e0832b' : '#f7d148' });
        fleur.scale.setScalar(0.55);
        fleur.position.set(x * 1.04, 0.04, z * 1.04);
        fleur.rotation.y = angle;
        fleur.rotation.x = -0.5;
        groupe.add(fleur);
      }
    }
    return groupe;
  },

  // Chapeau de paille d'aventurier : calotte ronde, bord plat un peu
  // effiloché, large bande rouge, l'air d'avoir déjà beaucoup voyagé.
  chapeau({ paille = '#d6a23f', bande = '#c0262d' } = {}) {
    const groupe = new THREE.Group();
    // Paille tressée, patinée : brins irréguliers et taches plus sombres
    const toile = document.createElement('canvas');
    toile.width = toile.height = 128;
    const ctx = toile.getContext('2d');
    ctx.fillStyle = paille;
    ctx.fillRect(0, 0, 128, 128);
    let graine = 7;
    const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = hasard() < 0.5 ? 'rgba(255,230,160,0.35)' : 'rgba(110,70,20,0.3)';
      ctx.fillRect(hasard() * 128, hasard() * 128, 2 + hasard() * 14, 1 + hasard() * 1.5);
    }
    ctx.fillStyle = 'rgba(90,60,20,0.25)';
    for (let i = 0; i < 128; i += 6) ctx.fillRect(0, i, 128, 1);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = 'rgba(80,50,15,0.18)';
      ctx.beginPath();
      ctx.arc(hasard() * 128, hasard() * 128, 6 + hasard() * 12, 0, Math.PI * 2);
      ctx.fill();
    }
    const tresse = new THREE.CanvasTexture(toile);
    tresse.wrapS = tresse.wrapT = THREE.RepeatWrapping;
    tresse.colorSpace = THREE.SRGBColorSpace;
    tresse.repeat.set(4, 1);
    const mPaille = matiere(0xffffff, { map: tresse, side: THREE.DoubleSide, emissive: '#5a4012', emissiveIntensity: 0.6 });

    // Bord : plat, ondulé, avec un contour effiloché
    const segments = 96;
    const bordGeo = new THREE.RingGeometry(0.5, 1.08, segments, 4);
    const pos = bordGeo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), y = pos.getY(k);
      const r = Math.hypot(x, y);
      const angle = Math.atan2(y, x);
      const exterieur = (r - 0.5) / 0.58; // 0 au bord intérieur, 1 au bord extérieur
      // effilochage : petites dents irrégulières sur le pourtour
      const dents = 0.035 * Math.sin(angle * 37) * Math.sin(angle * 11 + 1.3) + 0.02 * Math.sin(angle * 83);
      const r2 = r + dents * exterieur;
      pos.setXY(k, Math.cos(angle) * r2, Math.sin(angle) * r2);
      // légère ondulation, un côté un peu tombant
      pos.setZ(k, exterieur * (0.04 * Math.sin(angle * 3) - 0.05 * Math.max(0, Math.cos(angle - 0.6))));
    }
    bordGeo.computeVertexNormals();
    const bord = new THREE.Mesh(bordGeo, mPaille);
    bord.rotation.x = -Math.PI / 2;
    groupe.add(bord);

    // Calotte ronde, un peu cabossée
    const calotteGeo = new THREE.SphereGeometry(0.54, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    const cp = calotteGeo.attributes.position;
    for (let k = 0; k < cp.count; k++) {
      const x = cp.getX(k), y = cp.getY(k), z = cp.getZ(k);
      const bosse = 1 - 0.05 * Math.max(0, Math.sin(x * 5 + 1) * Math.cos(z * 4)) * (y / 0.54);
      cp.setXYZ(k, x * bosse, y * bosse, z * bosse);
    }
    calotteGeo.computeVertexNormals();
    const calotte = new THREE.Mesh(calotteGeo, mPaille);
    calotte.scale.set(1.02, 0.98, 1.1);
    groupe.add(calotte);

    // Large bande rouge à la base de la calotte
    const mBande = matiere(bande, { roughness: 0.75 });
    const ruban = new THREE.Mesh(new THREE.CylinderGeometry(0.545, 0.555, 0.17, 40, 1, true), mBande);
    ruban.scale.set(1.02, 1, 1.1);
    ruban.position.y = 0.09;
    groupe.add(ruban);

    // Quelques brins de paille qui dépassent du bord
    const mBrin = matiere('#e8bf62');
    for (let i = 0; i < 9; i++) {
      const angle = hasard() * Math.PI * 2;
      const longueur = 0.08 + hasard() * 0.1;
      const brin = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, longueur, 4), mBrin);
      brin.position.set(Math.cos(angle) * (1.08 + longueur / 2), 0, -Math.sin(angle) * (1.08 + longueur / 2));
      brin.rotation.set(0, angle, Math.PI / 2 + (hasard() - 0.5) * 0.6);
      groupe.add(brin);
    }
    return groupe;
  },

  // Parapluie de pluie : toile bombée à huit pans, baleines aux pointes,
  // manche droit et poignée en crosse sous la main.
  parapluie({ toile = '#6e2233', baleine = '#2b1a14', manche = '#5a3a22' } = {}) {
    const groupe = new THREE.Group();
    const mManche = matiere(manche, { roughness: 0.6 });
    const mBaleine = matiere(baleine, { roughness: 0.5 });
    const sommet = 4.35;
    const rayon = 1.45;
    const ouverture = 1.05; // angle de la toile : plus grand = plus bombé

    const tige = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, sommet, 8), mManche);
    tige.position.y = sommet / 2;
    groupe.add(tige);

    // Poignée en crosse (J) qui dépasse sous le poing
    const crosse = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 10, 20, Math.PI), mManche);
    crosse.rotation.z = Math.PI;
    crosse.position.set(0.14, -0.35, 0);
    groupe.add(crosse);
    const bas = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.35, 8), mManche);
    bas.position.y = -0.17;
    groupe.add(bas);

    // Toile : une calotte de sphère, pans légèrement creusés entre les baleines
    const centre = sommet - rayon;
    const pans = 8;
    const mToile = matiere(toile, { side: THREE.DoubleSide, roughness: 0.55 });
    for (let i = 0; i < pans; i++) {
      const geo = new THREE.SphereGeometry(rayon, 6, 10, (i / pans) * Math.PI * 2, Math.PI * 2 / pans, 0, ouverture);
      // Creuse le milieu de chaque pan, pour que les baleines ressortent
      const pos = geo.attributes.position;
      const v = new THREE.Vector3();
      for (let k = 0; k < pos.count; k++) {
        v.fromBufferAttribute(pos, k);
        const angle = Math.atan2(v.x, v.z) - (i + 0.5) * (Math.PI * 2 / pans);
        const creux = Math.cos(angle * pans / 2) ** 2; // 1 au milieu du pan, 0 sur les baleines
        const hauteur = 1 - v.y / rayon;
        v.multiplyScalar(1 - 0.06 * creux * Math.min(1, hauteur * 4));
        pos.setXYZ(k, v.x, v.y, v.z);
      }
      geo.computeVertexNormals();
      const pan = new THREE.Mesh(geo, mToile);
      pan.position.y = centre;
      groupe.add(pan);

      // Baleine : un fil le long de l'arête, et une petite pointe au bout
      const phi = (i / pans) * Math.PI * 2;
      const bord = new THREE.Vector3(
        Math.sin(ouverture) * Math.sin(phi) * rayon,
        centre + Math.cos(ouverture) * rayon,
        Math.sin(ouverture) * Math.cos(phi) * rayon
      );
      const embout = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), mBaleine);
      embout.position.copy(bord);
      groupe.add(embout);
    }

    // Petit bouton au sommet
    const pointe = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.22, 8), mBaleine);
    pointe.position.y = sommet + 0.1;
    groupe.add(pointe);
    return groupe;
  },
};

// Où se met chaque accessoire : l'os, et la place dans le repère de l'os
// (unités : hauteur de la tête).
// Les objets tenus en main (pendant) ne se montrent que pendant ces
// animations : leur place est réglée sur la pose de la première, et dans
// une autre (coucou, roue…) ils flotteraient n'importe où.
export const EMPLACEMENTS = {
  bonnet_fetes: { os: 'mixamorigHead', position: [0, 0.42, -0.05], rotation: [-0.25, 0, 0], echelle: 1.05 },
  bonnet: { os: 'mixamorigHead', position: [0, 0.42, -0.05], rotation: [-0.25, 0, 0], echelle: 1.05 },
  echarpe: { os: 'mixamorigNeck', position: [0, 0.05, 0.03], echelle: 1.1 },
  fleur: { os: 'mixamorigHead', position: [0.34, 0.74, 0.2], rotation: [0, 0.6, 0.3], echelle: 1.7 },
  lunettes: { os: 'mixamorigHead', position: [0, 0.34, 0.56] },
  couronne: { os: 'mixamorigHead', position: [0, 0.64, -0.03], rotation: [-0.3, 0, 0], echelle: 0.98 },
  chapeau: { os: 'mixamorigHead', position: [0, 0.55, -0.03], rotation: [0.08, 0, 0], echelle: 1.0 },
  cocktail: { os: 'mixamorigRightHand', position: [0.02, -0.05, 0.2], echelle: 1.4, pendant: ['Standing'] },
  chapeau_pointu: { os: 'mixamorigHead', position: [0, 0.55, -0.03], rotation: [-0.08, 0, 0], echelle: 1.0 },
  lanterne: { os: 'mixamorigRightHand', position: [0, 0, 0.1], rotation: [0, 0.35, 0], pendant: ['Standing'] },
  parapluie: { os: 'mixamorigRightHand', position: [0, -0.05, 0.12], rotation: [0, 0, -0.12], pendant: ['Standing'] },
};

// Rotation et échelle d'un os par rapport au personnage entier, dans sa
// pose de repos (reposLocaux : rotation de repos de chaque os, par nom).
function cadreAuRepos(os, racine, reposLocaux) {
  const rotation = new THREE.Quaternion();
  let echelle = 1;
  for (let courant = os; courant && courant !== racine; courant = courant.parent) {
    rotation.premultiply(reposLocaux.get(courant.name) || courant.quaternion);
    echelle *= courant.scale.x;
  }
  return { rotation, echelle };
}

// Fabrique l'accessoire `type` et l'accroche à son os. Renvoie l'objet
// accroché (à retirer avec .removeFromParent()), ou null.
// poseLocale : rotations des os dans la pose de référence (par défaut le
// repos) ; pour un objet tenu en main, celles de sa première animation.
export function accrocher(type, racine, reposLocaux, reglages = {}, poseLocale = reposLocaux) {
  const fabrique = FABRIQUES[type];
  const place = { ...EMPLACEMENTS[type], ...reglages };
  const os = place.os && racine.getObjectByName(place.os);
  const sommet = racine.getObjectByName('mixamorigHeadTop_End');
  if (!fabrique || !os || !sommet) return null;

  const cadreOs = cadreAuRepos(os, racine, poseLocale);
  const cadreTete = cadreAuRepos(sommet.parent, racine, reposLocaux);
  const hauteurTete = sommet.position.length() * cadreTete.echelle;

  // Repère : axes du personnage, 1 unité = hauteur de la tête.
  const repere = new THREE.Group();
  repere.name = 'accessoire-' + type;
  repere.quaternion.copy(cadreOs.rotation).invert();
  repere.scale.setScalar(hauteurTete / cadreOs.echelle);

  const objet = fabrique(place.options);
  objet.position.fromArray(place.position || [0, 0, 0]);
  if (place.rotation) objet.rotation.set(...place.rotation);
  if (place.echelle) objet.scale.setScalar(place.echelle);
  repere.add(objet);
  repere.userData.pendant = place.pendant || null;
  os.add(repere);
  return repere;
}
