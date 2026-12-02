// La saison du moment, partagée par le personnage (tenue, character.js)
// et le dialogue (répliques de saison, knowledge.js / engine.js).

export const NOMS_SAISONS = ['printemps', 'ete', 'automne', 'hiver'];

// Premier jour de chaque saison (mois, jour). Pour changer de calendrier,
// ex. saisons météo (1er mars, 1er juin…), il suffit de modifier ces dates.
export const DEBUT_SAISONS = [
  { saison: 'printemps', mois: 3, jour: 20 },
  { saison: 'ete', mois: 6, jour: 21 },
  { saison: 'automne', mois: 9, jour: 22 },
  { saison: 'hiver', mois: 12, jour: 21 },
];

export function saisonDuJour(date = new Date()) {
  const aujourdHui = (date.getMonth() + 1) * 100 + date.getDate();
  let saison = 'hiver'; // du 1er janvier au début du printemps
  for (const debut of DEBUT_SAISONS) {
    if (aujourdHui >= debut.mois * 100 + debut.jour) saison = debut.saison;
  }
  return saison;
}

// Forcer une saison pour tester : ?saison=hiver dans l'adresse de la page.
export function saisonDemandee() {
  const recherche = typeof location !== 'undefined' ? location.search : '';
  const forcee = new URLSearchParams(recherche).get('saison');
  if (forcee && NOMS_SAISONS.includes(forcee)) return forcee;
  const fete = forcee && FETES.find(f => f.fete === forcee);
  if (fete) return fete.saison;
  return saisonDuJour();
}

// --- Jours spéciaux ---------------------------------------------------
// Règle : Niamh fête la nature et ses cycles, et le voyage. Aucune fête
// religieuse. Un jour spécial remplace la tenue de la saison pendant sa
// période (dates incluses ; une période peut passer le 1er janvier).
export const FETES = [
  // Samhain, fin des récoltes chez les Celtes (d'où vient Halloween) :
  // chapeau pointu et lanterne-citrouille.
  { fete: 'samhain', saison: 'automne', du: { mois: 10, jour: 25 }, au: { mois: 11, jour: 1 } },
  // Du solstice d'hiver à la veille du réveillon : « bonnes fêtes », bonnet rouge.
  { fete: 'fin_annee', saison: 'hiver', du: { mois: 12, jour: 21 }, au: { mois: 12, jour: 30 } },
  // Réveillon et jour de l'an : tenue de soirée complète (robe longue, diadème).
  { fete: 'nouvel_an', saison: 'hiver', du: { mois: 12, jour: 31 }, au: { mois: 1, jour: 1 } },
];

const code = d => d.mois * 100 + d.jour;

export function feteDuJour(date = new Date()) {
  const aujourdHui = (date.getMonth() + 1) * 100 + date.getDate();
  for (const f of FETES) {
    const du = code(f.du);
    const au = code(f.au);
    const dedans = du <= au ? aujourdHui >= du && aujourdHui <= au : aujourdHui >= du || aujourdHui <= au;
    if (dedans) return f.fete;
  }
  return null;
}

// Forcer un jour spécial pour tester : ?saison=fin_annee dans l'adresse.
// ?saison=hiver (une saison) l'annule.
export function feteDemandee() {
  const recherche = typeof location !== 'undefined' ? location.search : '';
  const forcee = new URLSearchParams(recherche).get('saison');
  if (forcee && FETES.some(f => f.fete === forcee)) return forcee;
  if (forcee && NOMS_SAISONS.includes(forcee)) return null;
  return feteDuJour();
}

// La tenue à porter : le jour spécial s'il y en a un, sinon la saison.
export function tenueDemandee() {
  return feteDemandee() || saisonDemandee();
}
