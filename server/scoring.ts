/**
 * MOTEUR DE SCORING PARAMÉTRABLE
 * Logique métier pure — pas d'accès direct à la DB
 * Chaque critère produit un score entre 0 et 100
 * Le score total est la moyenne pondérée des critères actifs
 */

import type { Localite, ParametreScoring } from "../drizzle/schema";

export interface ScoringResult {
  localiteId: number;
  scoreTotal: number;
  detailScores: Record<string, number>;
}

/**
 * Calcule le score d'une localité pour un critère donné
 */
function scoreCritere(localite: Localite, critere: string): number {
  switch (critere) {
    case "couverture_reseau":
      return scoreCouvertureReseau(localite);
    case "population":
      return scorePopulation(localite);
    case "services_sociaux":
      return scoreServicesSociaux(localite);
    case "energie":
      return scoreEnergie(localite);
    case "accessibilite":
      return scoreAccessibilite(localite);
    case "zone_strategique":
      return scoreZoneStrategique(localite);
    default:
      return 0;
  }
}

/**
 * Couverture réseau : plus la localité est mal couverte, plus le score est élevé
 * (on priorise les zones blanches)
 */
function scoreCouvertureReseau(loc: Localite): number {
  const has2g = loc.couverture2g ?? false;
  const has3g = loc.couverture3g ?? false;
  const has4g = loc.couverture4g ?? false;

  if (!has2g && !has3g && !has4g) return 100; // Zone blanche totale
  if (!has3g && !has4g) return 70;             // Seulement 2G
  if (!has4g) return 40;                       // 2G + 3G mais pas 4G
  return 10;                                   // Tout couvert
}

/**
 * Population : plus la population est grande, plus le score est élevé
 * Échelle logarithmique pour éviter que les très grandes villes dominent
 */
function scorePopulation(loc: Localite): number {
  const pop = loc.populationEstimee ?? loc.population ?? 0;
  if (pop <= 0) return 0;
  if (pop >= 10000) return 100;
  if (pop >= 5000) return 85;
  if (pop >= 2000) return 70;
  if (pop >= 1000) return 55;
  if (pop >= 500) return 40;
  if (pop >= 200) return 25;
  return 10;
}

/**
 * Services sociaux : présence d'école, centre de santé, structure administrative
 */
function scoreServicesSociaux(loc: Localite): number {
  let score = 0;
  if (loc.ecole) score += 40;
  if (loc.centreSante) score += 35;
  if (loc.structureAdministrative) score += 25;
  return score;
}

/**
 * Énergie : disponibilité de l'électricité
 */
function scoreEnergie(loc: Localite): number {
  return loc.electricite ? 80 : 20;
}

/**
 * Accessibilité : facilité d'accès
 */
function scoreAccessibilite(loc: Localite): number {
  const acc = (loc.accessibilite ?? "").toLowerCase();
  if (acc.includes("facile") || acc.includes("bonne") || acc.includes("bitum")) return 80;
  if (acc.includes("moyen")) return 50;
  if (acc.includes("difficile") || acc.includes("piste")) return 30;
  // Par défaut, score moyen
  return 50;
}

/**
 * Zone stratégique : zone frontalière ou critère stratégique
 */
function scoreZoneStrategique(loc: Localite): number {
  let score = 0;
  if (loc.zoneFrontaliere) score += 60;
  if (loc.critereStrategique && loc.critereStrategique.trim().length > 0) score += 40;
  return Math.min(score, 100);
}

/**
 * Calcule le score total d'une localité en fonction des paramètres actifs
 */
export function calculerScore(localite: Localite, parametres: ParametreScoring[]): ScoringResult {
  const actifs = parametres.filter((p) => p.actif);
  if (actifs.length === 0) {
    return { localiteId: localite.id, scoreTotal: 0, detailScores: {} };
  }

  const totalPoids = actifs.reduce((sum, p) => sum + p.poids, 0);
  if (totalPoids === 0) {
    return { localiteId: localite.id, scoreTotal: 0, detailScores: {} };
  }

  const detailScores: Record<string, number> = {};
  let scoreTotal = 0;

  for (const param of actifs) {
    const score = scoreCritere(localite, param.critere);
    detailScores[param.critere] = score;
    scoreTotal += score * (param.poids / totalPoids);
  }

  return {
    localiteId: localite.id,
    scoreTotal: Math.round(scoreTotal * 100) / 100,
    detailScores,
  };
}

/**
 * Calcule les scores de toutes les localités et retourne les résultats triés
 */
export function calculerScoresBatch(
  localitesList: Localite[],
  parametres: ParametreScoring[]
): ScoringResult[] {
  const results = localitesList.map((loc) => calculerScore(loc, parametres));

  // Trier par score décroissant
  results.sort((a, b) => b.scoreTotal - a.scoreTotal);

  // Assigner les rangs
  results.forEach((r, idx) => {
    (r as any).rangPriorite = idx + 1;
  });

  return results;
}

/**
 * Explique le score d'une localité (pour l'assistant IA)
 */
export function expliquerScore(
  localite: Localite,
  parametres: ParametreScoring[],
  result: ScoringResult
): string {
  const actifs = parametres.filter((p) => p.actif);
  const totalPoids = actifs.reduce((sum, p) => sum + p.poids, 0);

  let explication = `## Analyse du score de ${localite.nomLocalite}\n\n`;
  explication += `**Score total : ${result.scoreTotal.toFixed(1)} / 100**\n\n`;
  explication += `| Critère | Score | Poids | Contribution |\n`;
  explication += `|---------|-------|-------|-------------|\n`;

  for (const param of actifs) {
    const score = result.detailScores[param.critere] ?? 0;
    const contribution = totalPoids > 0 ? (score * param.poids / totalPoids) : 0;
    explication += `| ${param.label} | ${score}/100 | ${param.poids}% | ${contribution.toFixed(1)} |\n`;
  }

  explication += `\n### Détails :\n`;
  if (!localite.couverture2g && !localite.couverture3g && !localite.couverture4g) {
    explication += `- **Zone blanche totale** : aucune couverture réseau détectée\n`;
  }
  const pop = localite.populationEstimee ?? localite.population ?? 0;
  if (pop > 0) explication += `- Population : ${pop.toLocaleString("fr-FR")} habitants\n`;
  if (localite.ecole) explication += `- Présence d'une école\n`;
  if (localite.centreSante) explication += `- Présence d'un centre de santé\n`;
  if (localite.electricite) explication += `- Électricité disponible\n`;
  if (localite.zoneFrontaliere) explication += `- Zone frontalière\n`;

  return explication;
}
