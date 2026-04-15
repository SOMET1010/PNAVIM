import {
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  boolean,
  float,
  json,
  bigint,
} from "drizzle-orm/mysql-core";

// ==================== USERS (conservé du scaffold) ====================
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin", "superadmin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ==================== LOCALITES CONSOLIDEES ====================
export const localites = mysqlTable("localites", {
  id: int("id").autoincrement().primaryKey(),
  codeLocalite: varchar("code_localite", { length: 50 }),
  nomLocalite: varchar("nom_localite", { length: 300 }).notNull(),
  district: varchar("district", { length: 200 }),
  region: varchar("region", { length: 200 }),
  departement: varchar("departement", { length: 200 }),
  sousPrefecture: varchar("sous_prefecture", { length: 200 }),
  commune: varchar("commune", { length: 200 }),
  typeLocalite: varchar("type_localite", { length: 100 }),
  latitude: float("latitude"),
  longitude: float("longitude"),
  zoneFrontaliere: boolean("zone_frontaliere").default(false),
  population: int("population"),
  populationEstimee: int("population_estimee"),
  couverture2g: boolean("couverture_2g").default(false),
  couverture3g: boolean("couverture_3g").default(false),
  couverture4g: boolean("couverture_4g").default(false),
  serviceEffectif: boolean("service_effectif").default(false),
  operateur: varchar("operateur", { length: 200 }),
  avecSite: boolean("avec_site").default(false),
  electricite: boolean("electricite").default(false),
  accessibilite: varchar("accessibilite", { length: 100 }),
  ecole: boolean("ecole").default(false),
  centreSante: boolean("centre_sante").default(false),
  structureAdministrative: boolean("structure_administrative").default(false),
  critereStrategique: varchar("critere_strategique", { length: 300 }),
  // Scoring
  scoreTotal: float("score_total").default(0),
  rangPriorite: int("rang_priorite"),
  // Métadonnées
  sourceImport: varchar("source_import", { length: 100 }),
  importId: int("import_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export type Localite = typeof localites.$inferSelect;
export type InsertLocalite = typeof localites.$inferInsert;

// ==================== PARAMETRES DE SCORING ====================
export const parametresScoring = mysqlTable("parametres_scoring", {
  id: int("id").autoincrement().primaryKey(),
  critere: varchar("critere", { length: 100 }).notNull(),
  label: varchar("label", { length: 200 }).notNull(),
  description: text("description"),
  poids: float("poids").default(1).notNull(),
  actif: boolean("actif").default(true).notNull(),
  ordre: int("ordre").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export type ParametreScoring = typeof parametresScoring.$inferSelect;
export type InsertParametreScoring = typeof parametresScoring.$inferInsert;

// ==================== IMPORTS ====================
export const imports = mysqlTable("imports", {
  id: int("id").autoincrement().primaryKey(),
  source: varchar("source", { length: 100 }).notNull(),
  nomFichier: varchar("nom_fichier", { length: 500 }).notNull(),
  tailleFichier: bigint("taille_fichier", { mode: "number" }),
  nbLignesTotal: int("nb_lignes_total").default(0),
  nbLignesValides: int("nb_lignes_valides").default(0),
  nbLignesErreur: int("nb_lignes_erreur").default(0),
  nbDoublons: int("nb_doublons").default(0),
  statut: mysqlEnum("statut", ["en_cours", "valide", "erreur", "annule"]).default("en_cours").notNull(),
  mapping: json("mapping"),
  erreurs: json("erreurs"),
  userId: int("user_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export type Import = typeof imports.$inferSelect;
export type InsertImport = typeof imports.$inferInsert;

// ==================== LOGS ====================
export const logs = mysqlTable("logs", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id"),
  action: varchar("action", { length: 200 }).notNull(),
  details: text("details"),
  ipAddress: varchar("ip_address", { length: 45 }),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
});

export type Log = typeof logs.$inferSelect;
export type InsertLog = typeof logs.$inferInsert;
