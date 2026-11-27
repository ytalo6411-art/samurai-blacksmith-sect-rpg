import { jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

// Salvamento persistente do jogo (single-player; o slot permite multi-perfil/multiplayer no futuro).
export const saves = pgTable("saves", {
  id: serial("id").primaryKey(),
  slot: text("slot").notNull().unique(),
  data: jsonb("data").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
