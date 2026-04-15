/**
 * MOTEUR DE CONSOLIDATION
 * Logique métier pour le parsing, mapping et fusion des fichiers sources
 * Fonctions pures — pas d'accès direct à la DB
 */

import type { InsertLocalite } from "../drizzle/schema";

export interface ColumnMapping {
  source: string;
  target: keyof InsertLocalite | null;
}

export interface ParsedRow {
  [key: string]: any;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  row: Partial<InsertLocalite>;
}

export interface ConsolidationResult {
  validRows: InsertLocalite[];
  invalidRows: Array<{ row: ParsedRow; errors: string[] }>;
  doublons: number;
  stats: {
    totalLignes: number;
    lignesValides: number;
    lignesErreur: number;
    doublons: number;
  };
}

/**
 * Champs système disponibles pour le mapping
 */
export const SYSTEM_FIELDS: Array<{
  key: keyof InsertLocalite;
  label: string;
  required: boolean;
  type: "string" | "number" | "boolean";
}> = [
  { key: "codeLocalite", label: "Code localité", required: false, type: "string" },
  { key: "nomLocalite", label: "Nom localité", required: true, type: "string" },
  { key: "district", label: "District", required: false, type: "string" },
  { key: "region", label: "Région", required: false, type: "string" },
  { key: "departement", label: "Département", required: false, type: "string" },
  { key: "sousPrefecture", label: "Sous-préfecture", required: false, type: "string" },
  { key: "commune", label: "Commune", required: false, type: "string" },
  { key: "typeLocalite", label: "Type localité", required: false, type: "string" },
  { key: "latitude", label: "Latitude", required: false, type: "number" },
  { key: "longitude", label: "Longitude", required: false, type: "number" },
  { key: "zoneFrontaliere", label: "Zone frontalière", required: false, type: "boolean" },
  { key: "population", label: "Population", required: false, type: "number" },
  { key: "populationEstimee", label: "Population estimée", required: false, type: "number" },
  { key: "couverture2g", label: "Couverture 2G", required: false, type: "boolean" },
  { key: "couverture3g", label: "Couverture 3G", required: false, type: "boolean" },
  { key: "couverture4g", label: "Couverture 4G", required: false, type: "boolean" },
  { key: "serviceEffectif", label: "Service effectif", required: false, type: "boolean" },
  { key: "operateur", label: "Opérateur", required: false, type: "string" },
  { key: "avecSite", label: "Avec site", required: false, type: "boolean" },
  { key: "electricite", label: "Électricité", required: false, type: "boolean" },
  { key: "accessibilite", label: "Accessibilité", required: false, type: "string" },
  { key: "ecole", label: "École", required: false, type: "boolean" },
  { key: "centreSante", label: "Centre de santé", required: false, type: "boolean" },
  { key: "structureAdministrative", label: "Structure administrative", required: false, type: "boolean" },
  { key: "critereStrategique", label: "Critère stratégique", required: false, type: "string" },
];

/**
 * Suggestion automatique de mapping basée sur les noms de colonnes
 */
export function suggestMapping(sourceColumns: string[]): ColumnMapping[] {
  const mappingRules: Record<string, string[]> = {
    codeLocalite: ["code_localite", "code localite", "code", "id_hk_cpt_qtier", "objectid"],
    nomLocalite: ["nom_localite", "nom localite", "localite", "localites", "localité", "village", "nom_du_sit", "name", "site"],
    district: ["district"],
    region: ["region", "région", "regions"],
    departement: ["departement", "département", "departements", "départements", "departemen"],
    sousPrefecture: ["sous_prefecture", "sous prefecture", "sous-prefecture", "sous_préfecture", "sous préfectures", "ville_sp", "ville_ou_s"],
    commune: ["commune"],
    typeLocalite: ["type_localite", "type localite", "type", "catégories"],
    latitude: ["latitude", "lat", "y"],
    longitude: ["longitude", "long", "lng", "x"],
    population: ["population", "pop vn", "population_rgph_2014", "pop", "total"],
    populationEstimee: ["population_estimee", "estim__population_2024", "population estimation"],
    operateur: ["operateur", "opérateur", "proprietaire_site"],
    electricite: ["electricite", "électricité", "energie"],
    accessibilite: ["accessibilite", "accessibilité"],
    ecole: ["ecole", "école"],
    centreSante: ["centre_sante", "centre de santé", "centre sante"],
  };

  return sourceColumns.map((col) => {
    const normalized = col.toLowerCase().trim().replace(/[_\s]+/g, " ");
    let bestMatch: keyof InsertLocalite | null = null;

    for (const [target, patterns] of Object.entries(mappingRules)) {
      for (const pattern of patterns) {
        if (normalized === pattern || normalized.includes(pattern) || pattern.includes(normalized)) {
          bestMatch = target as keyof InsertLocalite;
          break;
        }
      }
      if (bestMatch) break;
    }

    return { source: col, target: bestMatch };
  });
}

/**
 * Normalise le nom d'une localité pour la détection de doublons
 */
export function normalizeLocaliteName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Supprimer accents
    .replace(/[-_']/g, " ")
    .replace(/\s+/g, " ");
}

/**
 * Valide les coordonnées GPS (Côte d'Ivoire)
 */
function isValidGPS(lat: number | null | undefined, lng: number | null | undefined): boolean {
  if (lat == null || lng == null) return true; // GPS optionnel
  // Côte d'Ivoire : lat 4.3 à 10.7, lng -8.6 à -2.5
  return lat >= 4.0 && lat <= 11.0 && lng >= -9.0 && lng <= -2.0;
}

/**
 * Convertit une valeur en booléen
 */
function toBoolean(value: any): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value > 0;
  if (typeof value === "string") {
    const v = value.toLowerCase().trim();
    return ["oui", "yes", "1", "true", "o", "x", "couvert", "couverte"].includes(v);
  }
  return false;
}

/**
 * Convertit une valeur en nombre
 */
function toNumber(value: any): number | null {
  if (value == null || value === "") return null;
  const num = typeof value === "number" ? value : parseFloat(String(value).replace(/[,\s]/g, ""));
  return isNaN(num) ? null : num;
}

/**
 * Applique le mapping et valide une ligne
 */
export function mapAndValidateRow(
  row: ParsedRow,
  mapping: ColumnMapping[],
  source: string,
  importId: number
): ValidationResult {
  const errors: string[] = [];
  const mapped: Partial<InsertLocalite> = {
    sourceImport: source,
    importId,
  };

  for (const m of mapping) {
    if (!m.target) continue;
    const value = row[m.source];

    const fieldDef = SYSTEM_FIELDS.find((f) => f.key === m.target);
    if (!fieldDef) continue;

    if (fieldDef.type === "number") {
      (mapped as any)[m.target] = toNumber(value);
    } else if (fieldDef.type === "boolean") {
      (mapped as any)[m.target] = toBoolean(value);
    } else {
      (mapped as any)[m.target] = value != null ? String(value).trim() : null;
    }
  }

  // Validation : nom_localite requis
  if (!mapped.nomLocalite || String(mapped.nomLocalite).trim().length === 0) {
    errors.push("Nom de localité manquant");
  }

  // Validation GPS
  if (mapped.latitude != null || mapped.longitude != null) {
    if (!isValidGPS(mapped.latitude as number, mapped.longitude as number)) {
      errors.push(`Coordonnées GPS invalides: lat=${mapped.latitude}, lng=${mapped.longitude}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    row: mapped,
  };
}

/**
 * Consolide un ensemble de lignes parsées avec détection de doublons
 */
export function consolidateRows(
  rows: ParsedRow[],
  mapping: ColumnMapping[],
  source: string,
  importId: number,
  existingNames?: Set<string>
): ConsolidationResult {
  const validRows: InsertLocalite[] = [];
  const invalidRows: Array<{ row: ParsedRow; errors: string[] }> = [];
  const seenNames = existingNames ?? new Set<string>();
  let doublons = 0;

  for (const row of rows) {
    const result = mapAndValidateRow(row, mapping, source, importId);

    if (!result.valid) {
      invalidRows.push({ row, errors: result.errors });
      continue;
    }

    // Détection de doublons
    const normalizedName = normalizeLocaliteName(
      `${result.row.nomLocalite ?? ""}_${result.row.sousPrefecture ?? ""}_${result.row.departement ?? ""}`
    );

    if (seenNames.has(normalizedName)) {
      doublons++;
      continue;
    }

    seenNames.add(normalizedName);
    validRows.push(result.row as InsertLocalite);
  }

  return {
    validRows,
    invalidRows,
    doublons,
    stats: {
      totalLignes: rows.length,
      lignesValides: validRows.length,
      lignesErreur: invalidRows.length,
      doublons,
    },
  };
}
