import { createPool } from "mysql2/promise";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { getHostingerDatabaseConfig } from "../lib/hostinger-db-config.mjs";

const schemaPath = fileURLToPath(
  new URL("../hosting/schema.mysql.sql", import.meta.url),
);
const pool = createPool({
  ...getHostingerDatabaseConfig(),
  connectionLimit: 2,
});

try {
  const schema = await readFile(schemaPath, "utf8");
  const statements = schema
    .split(/;\s*(?:\r?\n|$)/)
    .map((statement) => statement.trim())
    .filter(Boolean);

  for (const statement of statements) {
    try {
      await pool.query(statement);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error).code === "ER_DUP_KEYNAME"
      ) {
        continue;
      }
      throw error;
    }
  }
  console.log(`Applied ${statements.length} Hostinger database statements.`);
} finally {
  await pool.end();
}
