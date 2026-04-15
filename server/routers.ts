import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, adminProcedure, router } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import * as XLSX from "xlsx";
import {
  suggestMapping,
  consolidateRows,
  SYSTEM_FIELDS,
  type ColumnMapping,
  type ParsedRow,
} from "./consolidation";
import { calculerScoresBatch } from "./scoring";
import { chatWithAssistant, explainLocaliteScore } from "./assistant";

export const appRouter = router({
  system: systemRouter,

  // ==================== AUTH ====================
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ==================== DASHBOARD ====================
  dashboard: router({
    stats: protectedProcedure.query(async () => {
      return db.getDashboardStats();
    }),
    recentImports: protectedProcedure.query(async () => {
      return db.getAllImports();
    }),
    recentLogs: protectedProcedure.query(async () => {
      return db.getRecentLogs(50);
    }),
  }),

  // ==================== UPLOAD & IMPORT ====================
  upload: router({
    /**
     * Analyser un fichier uploadé et retourner les colonnes pour le mapping
     */
    analyzeFile: protectedProcedure
      .input(
        z.object({
          fileContent: z.string(), // Base64 encoded
          fileName: z.string(),
          source: z.enum(["ANSTAT", "ARTCI", "PNCR", "PADCI", "MTNIT", "AIGF", "AUTRE"]),
          sheetName: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        try {
          const buffer = Buffer.from(input.fileContent, "base64");
          const workbook = XLSX.read(buffer, { type: "buffer" });

          const sheetNames = workbook.SheetNames;
          const targetSheet = input.sheetName ?? sheetNames[0];
          const worksheet = workbook.Sheets[targetSheet];

          if (!worksheet) {
            return { success: false, error: "Feuille introuvable", columns: [], sheetNames, preview: [] };
          }

          const data: ParsedRow[] = XLSX.utils.sheet_to_json(worksheet, { defval: null });
          const columns = data.length > 0 ? Object.keys(data[0]) : [];
          const suggestedMapping = suggestMapping(columns);
          const preview = data.slice(0, 10);

          return {
            success: true,
            columns,
            sheetNames,
            suggestedMapping,
            preview,
            totalRows: data.length,
          };
        } catch (error: any) {
          return { success: false, error: error.message, columns: [], sheetNames: [], preview: [] };
        }
      }),

    /**
     * Importer les données avec le mapping validé
     */
    importData: protectedProcedure
      .input(
        z.object({
          fileContent: z.string(),
          fileName: z.string(),
          source: z.enum(["ANSTAT", "ARTCI", "PNCR", "PADCI", "MTNIT", "AIGF", "AUTRE"]),
          sheetName: z.string().optional(),
          mapping: z.array(
            z.object({
              source: z.string(),
              target: z.string().nullable(),
            })
          ),
        })
      )
      .mutation(async ({ ctx, input }) => {
        try {
          const buffer = Buffer.from(input.fileContent, "base64");
          const workbook = XLSX.read(buffer, { type: "buffer" });
          const targetSheet = input.sheetName ?? workbook.SheetNames[0];
          const worksheet = workbook.Sheets[targetSheet];

          if (!worksheet) {
            return { success: false, error: "Feuille introuvable" };
          }

          const data: ParsedRow[] = XLSX.utils.sheet_to_json(worksheet, { defval: null });

          // Créer l'enregistrement d'import
          const importId = await db.createImport({
            source: input.source,
            nomFichier: input.fileName,
            tailleFichier: buffer.length,
            nbLignesTotal: data.length,
            statut: "en_cours",
            mapping: input.mapping,
            userId: ctx.user.id,
          });

          // Consolider les données
          const mappingTyped: ColumnMapping[] = input.mapping.map((m) => ({
            source: m.source,
            target: (m.target as any) ?? null,
          }));

          const result = consolidateRows(data, mappingTyped, input.source, importId);

          // Insérer les localités valides
          if (result.validRows.length > 0) {
            await db.insertLocalites(result.validRows);
          }

          // Mettre à jour l'import
          await db.updateImport(importId, {
            nbLignesValides: result.stats.lignesValides,
            nbLignesErreur: result.stats.lignesErreur,
            nbDoublons: result.stats.doublons,
            statut: "valide",
            erreurs: result.invalidRows.length > 0
              ? result.invalidRows.slice(0, 100).map((r) => ({
                  errors: r.errors,
                  row: Object.fromEntries(
                    Object.entries(r.row).slice(0, 5)
                  ),
                }))
              : null,
          });

          // Logger
          await db.addLog({
            userId: ctx.user.id,
            action: "import_data",
            details: `Import ${input.source}: ${result.stats.lignesValides} valides, ${result.stats.lignesErreur} erreurs, ${result.stats.doublons} doublons`,
          });

          return {
            success: true,
            importId,
            stats: result.stats,
          };
        } catch (error: any) {
          return { success: false, error: error.message };
        }
      }),

    /**
     * Historique des imports
     */
    history: protectedProcedure.query(async () => {
      return db.getAllImports();
    }),

    /**
     * Supprimer un import et ses localités associées
     */
    deleteImport: adminProcedure
      .input(z.object({ importId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        await db.deleteLocalitesByImportId(input.importId);
        await db.updateImport(input.importId, { statut: "annule" });
        await db.addLog({
          userId: ctx.user.id,
          action: "import_delete",
          details: `Import #${input.importId} supprimé`,
        });
        return { success: true };
      }),

    /**
     * Retourner les champs système disponibles pour le mapping
     */
    systemFields: publicProcedure.query(() => SYSTEM_FIELDS),
  }),

  // ==================== LOCALITES ====================
  localites: router({
    list: protectedProcedure
      .input(
        z.object({
          region: z.string().optional(),
          departement: z.string().optional(),
          search: z.string().optional(),
          hasScore: z.boolean().optional(),
          limit: z.number().min(1).max(1000).optional(),
          offset: z.number().min(0).optional(),
        }).optional()
      )
      .query(async ({ input }) => {
        return db.getAllLocalites(input ?? {});
      }),

    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        return db.getLocaliteById(input.id);
      }),

    regions: protectedProcedure.query(async () => {
      return db.getDistinctRegions();
    }),

    departements: protectedProcedure
      .input(z.object({ region: z.string().optional() }).optional())
      .query(async ({ input }) => {
        return db.getDistinctDepartements(input?.region);
      }),

    stats: protectedProcedure.query(async () => {
      return db.getLocalitesStats();
    }),
  }),

  // ==================== SCORING ====================
  scoring: router({
    /**
     * Récupérer les paramètres de scoring
     */
    getParametres: protectedProcedure.query(async () => {
      await db.initDefaultScoringParams();
      return db.getParametresScoring();
    }),

    /**
     * Mettre à jour le poids d'un paramètre
     */
    updatePoids: protectedProcedure
      .input(z.object({ id: z.number(), poids: z.number().min(0).max(100) }))
      .mutation(async ({ ctx, input }) => {
        await db.updateParametrePoids(input.id, input.poids);
        await db.addLog({
          userId: ctx.user.id,
          action: "scoring_update_poids",
          details: `Paramètre #${input.id} → poids ${input.poids}`,
        });
        return { success: true };
      }),

    /**
     * Activer/désactiver un paramètre
     */
    toggleParametre: protectedProcedure
      .input(z.object({ id: z.number(), actif: z.boolean() }))
      .mutation(async ({ ctx, input }) => {
        await db.toggleParametreActif(input.id, input.actif);
        await db.addLog({
          userId: ctx.user.id,
          action: "scoring_toggle",
          details: `Paramètre #${input.id} → ${input.actif ? "actif" : "inactif"}`,
        });
        return { success: true };
      }),

    /**
     * Recalculer tous les scores
     */
    recalculate: protectedProcedure.mutation(async ({ ctx }) => {
      const parametres = await db.getParametresScoring();
      const { data: allLocalites } = await db.getAllLocalites({ limit: 100000 });

      const results = calculerScoresBatch(allLocalites, parametres);

      // Mettre à jour les scores en DB
      const updates = results.map((r, idx) => ({
        id: r.localiteId,
        scoreTotal: r.scoreTotal,
        rangPriorite: idx + 1,
      }));

      await db.updateLocaliteScores(updates);

      await db.addLog({
        userId: ctx.user.id,
        action: "scoring_recalculate",
        details: `Recalcul de ${results.length} localités`,
      });

      return { success: true, count: results.length };
    }),
  }),

  // ==================== EXPORT ====================
  export: router({
    /**
     * Exporter les données en JSON (le client convertira en CSV/Excel)
     */
    getData: protectedProcedure
      .input(
        z.object({
          type: z.enum(["brut", "enrichi", "score"]),
          region: z.string().optional(),
          departement: z.string().optional(),
          limit: z.number().optional(),
        })
      )
      .query(async ({ input }) => {
        const { data } = await db.getAllLocalites({
          region: input.region,
          departement: input.departement,
          limit: input.limit ?? 100000,
          hasScore: input.type === "score" ? true : undefined,
        });
        return data;
      }),
  }),

  // ==================== ASSISTANT IA ====================
  assistant: router({
    chat: protectedProcedure
      .input(
        z.object({
          message: z.string().min(1).max(2000),
          history: z.array(
            z.object({
              role: z.enum(["user", "assistant", "system"]),
              content: z.string(),
            })
          ).optional(),
        })
      )
      .mutation(async ({ input }) => {
        const parametres = await db.getParametresScoring();
        const stats = await db.getLocalitesStats();
        const { data: topLocalites } = await db.getAllLocalites({ limit: 50, hasScore: true });

        const response = await chatWithAssistant(
          input.message,
          input.history ?? [],
          topLocalites,
          parametres,
          stats
        );

        return { response };
      }),

    explainScore: protectedProcedure
      .input(z.object({ localiteId: z.number() }))
      .mutation(async ({ input }) => {
        const localite = await db.getLocaliteById(input.localiteId);
        if (!localite) return { explanation: "Localité introuvable." };

        const parametres = await db.getParametresScoring();
        const explanation = await explainLocaliteScore(localite, parametres);

        return { explanation };
      }),
  }),
});

export type AppRouter = typeof appRouter;
