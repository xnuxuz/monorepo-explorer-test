import { sql } from "./client";

const migration = await Bun.file(new URL("../../drizzle/0000_initial_explorer.sql", import.meta.url)).text();

await sql.unsafe(migration);
await sql.end();

console.log("Database migration completed.");
