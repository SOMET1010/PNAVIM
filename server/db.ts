import { eq, and, desc, sql, gte, count, like, asc, isNull, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  users,
  localites,
  parametresScoring,
  imports,
  logs,
  type InsertUser,
  type InsertLocalite,
  type InsertParametreScoring,
  type InsertImport,
} from "../drizzle/schema";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ==================== USERS ====================

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};

  for (const field of ["name", "email", "loginMethod"] as const) {
    const value = user[field];
    if (value !== undefined) {
      (values as any)[field] = value ?? null;
      updateSet[field] = value ?? null;
    }
  }

  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  }

  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result[0];
}

// ==================== LOCALITES ====================

export async function getAllLocalites(filters?: {
  region?: string;
  departement?: string;
  search?: string;
  hasScore?: boolean;
  limit?: number;
  offset?: number;
}) {
  const db = await getDb();
  if (!db) return { data: [], total: 0 };

  const conditions = [];
  if (filters?.region) conditions.push(eq(localites.region, filters.region));
  if (filters?.departement) conditions.push(eq(localites.departement, filters.departement));
  if (filters?.search) {
    conditions.push(
      or(
        like(localites.nomLocalite, `%${filters.search}%`),
        like(localites.codeLocalite, `%${filters.search}%`)
      )
    );
  }
  if (filters?.hasScore) conditions.push(sql`${localites.scoreTotal} > 0`);

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [totalResult] = await db
    .select({ count: count() })
    .from(localites)
    .where(whereClause);

  const data = await db
    .select()
    .from(localites)
    .where(whereClause)
    .orderBy(desc(localites.scoreTotal), asc(localites.nomLocalite))
    .limit(filters?.limit ?? 100)
    .offset(filters?.offset ?? 0);

  return { data, total: totalResult?.count ?? 0 };
}

export async function getLocaliteById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(localites).where(eq(localites.id, id)).limit(1);
  return result[0];
}

export async function insertLocalites(rows: InsertLocalite[]): Promise<number> {
  const db = await getDb();
  if (!db || rows.length === 0) return 0;

  // Insert par lots de 500
  const batchSize = 500;
  let inserted = 0;
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    await db.insert(localites).values(batch);
    inserted += batch.length;
  }
  return inserted;
}

export async function updateLocalite(id: number, data: Partial<InsertLocalite>) {
  const db = await getDb();
  if (!db) return;
  await db.update(localites).set(data).where(eq(localites.id, id));
}

export async function updateLocaliteScores(updates: Array<{ id: number; scoreTotal: number; rangPriorite: number }>) {
  const db = await getDb();
  if (!db) return;
  for (const u of updates) {
    await db.update(localites).set({
      scoreTotal: u.scoreTotal,
      rangPriorite: u.rangPriorite,
    }).where(eq(localites.id, u.id));
  }
}

export async function deleteLocalitesByImportId(importId: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(localites).where(eq(localites.importId, importId));
}

export async function getDistinctRegions() {
  const db = await getDb();
  if (!db) return [];
  const result = await db
    .selectDistinct({ region: localites.region })
    .from(localites)
    .where(sql`${localites.region} IS NOT NULL AND ${localites.region} != ''`)
    .orderBy(asc(localites.region));
  return result.map((r) => r.region).filter(Boolean) as string[];
}

export async function getDistinctDepartements(region?: string) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [sql`${localites.departement} IS NOT NULL AND ${localites.departement} != ''`];
  if (region) conditions.push(eq(localites.region, region));
  const result = await db
    .selectDistinct({ departement: localites.departement })
    .from(localites)
    .where(and(...conditions))
    .orderBy(asc(localites.departement));
  return result.map((r) => r.departement).filter(Boolean) as string[];
}

export async function getLocalitesStats() {
  const db = await getDb();
  if (!db) return { total: 0, avecCouverture: 0, sansCouverture: 0, avecScore: 0 };

  const [totalResult] = await db.select({ count: count() }).from(localites);
  const [avecCouvertureResult] = await db
    .select({ count: count() })
    .from(localites)
    .where(or(eq(localites.couverture2g, true), eq(localites.couverture3g, true), eq(localites.couverture4g, true)));
  const [avecScoreResult] = await db
    .select({ count: count() })
    .from(localites)
    .where(sql`${localites.scoreTotal} > 0`);

  const total = totalResult?.count ?? 0;
  const avecCouverture = avecCouvertureResult?.count ?? 0;

  return {
    total,
    avecCouverture,
    sansCouverture: total - avecCouverture,
    avecScore: avecScoreResult?.count ?? 0,
  };
}

// ==================== PARAMETRES SCORING ====================

export async function getParametresScoring() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(parametresScoring).orderBy(asc(parametresScoring.ordre));
}

export async function upsertParametreScoring(data: InsertParametreScoring) {
  const db = await getDb();
  if (!db) return;
  if (data.id) {
    await db.update(parametresScoring).set(data).where(eq(parametresScoring.id, data.id));
  } else {
    await db.insert(parametresScoring).values(data);
  }
}

export async function updateParametrePoids(id: number, poids: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(parametresScoring).set({ poids }).where(eq(parametresScoring.id, id));
}

export async function toggleParametreActif(id: number, actif: boolean) {
  const db = await getDb();
  if (!db) return;
  await db.update(parametresScoring).set({ actif }).where(eq(parametresScoring.id, id));
}

export async function initDefaultScoringParams() {
  const db = await getDb();
  if (!db) return;

  const existing = await db.select({ count: count() }).from(parametresScoring);
  if ((existing[0]?.count ?? 0) > 0) return;

  const defaults: InsertParametreScoring[] = [
    { critere: "couverture_reseau", label: "Couverture réseau", description: "Absence de couverture 2G/3G/4G", poids: 25, actif: true, ordre: 1 },
    { critere: "population", label: "Population", description: "Taille de la population de la localité", poids: 20, actif: true, ordre: 2 },
    { critere: "services_sociaux", label: "Services sociaux", description: "Présence d'école, centre de santé, structure administrative", poids: 20, actif: true, ordre: 3 },
    { critere: "energie", label: "Énergie / Électricité", description: "Disponibilité de l'électricité", poids: 15, actif: true, ordre: 4 },
    { critere: "accessibilite", label: "Accessibilité", description: "Facilité d'accès à la localité", poids: 10, actif: true, ordre: 5 },
    { critere: "zone_strategique", label: "Zone stratégique", description: "Zone frontalière ou stratégique", poids: 10, actif: true, ordre: 6 },
  ];

  await db.insert(parametresScoring).values(defaults);
}

// ==================== IMPORTS ====================

export async function createImport(data: InsertImport) {
  const db = await getDb();
  if (!db) return 0;
  const result = await db.insert(imports).values(data);
  return Number(result[0].insertId);
}

export async function updateImport(id: number, data: Partial<InsertImport>) {
  const db = await getDb();
  if (!db) return;
  await db.update(imports).set(data).where(eq(imports.id, id));
}

export async function getAllImports() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(imports).orderBy(desc(imports.createdAt));
}

export async function getImportById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(imports).where(eq(imports.id, id)).limit(1);
  return result[0];
}

// ==================== LOGS ====================

export async function addLog(data: { userId?: number; action: string; details?: string; ipAddress?: string }) {
  const db = await getDb();
  if (!db) return;
  await db.insert(logs).values(data);
}

export async function getRecentLogs(limit = 50) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(logs).orderBy(desc(logs.timestamp)).limit(limit);
}

// ==================== DASHBOARD STATS ====================

export async function getDashboardStats() {
  const db = await getDb();
  if (!db) return { totalLocalites: 0, totalImports: 0, avecCouverture: 0, sansCouverture: 0, avecScore: 0, totalUsers: 0 };

  const locStats = await getLocalitesStats();
  const [importResult] = await db.select({ count: count() }).from(imports);
  const [userResult] = await db.select({ count: count() }).from(users);

  return {
    totalLocalites: locStats.total,
    totalImports: importResult?.count ?? 0,
    avecCouverture: locStats.avecCouverture,
    sansCouverture: locStats.sansCouverture,
    avecScore: locStats.avecScore,
    totalUsers: userResult?.count ?? 0,
  };
}
