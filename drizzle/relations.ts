import { relations } from "drizzle-orm";
import { localites, imports, logs, users } from "./schema";

export const localitesRelations = relations(localites, ({ one }) => ({
  import: one(imports, {
    fields: [localites.importId],
    references: [imports.id],
  }),
}));

export const importsRelations = relations(imports, ({ one, many }) => ({
  user: one(users, {
    fields: [imports.userId],
    references: [users.id],
  }),
  localites: many(localites),
}));

export const logsRelations = relations(logs, ({ one }) => ({
  user: one(users, {
    fields: [logs.userId],
    references: [users.id],
  }),
}));
