import { defineConfig } from "drizzle-kit";

const url = process.env.DATABASE_URL ?? "postgresql://infokes_user:infokes123@localhost:5432/infokes_explorer";

export default defineConfig({
  dialect: "postgresql",
  dbCredentials: {
    url,
  },
  out: "./drizzle",
  schema: "./src/db/schema.ts",
  strict: true,
});
