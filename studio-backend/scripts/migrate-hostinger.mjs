import { createPool } from "mysql2/promise";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const schemaPath = fileURLToPath(
  new URL("../hosting/schema.mysql.sql", import.meta.url),
);
const {
  MYSQL_HOST,
  MYSQL_PORT,
  MYSQL_DATABASE,
  MYSQL_USER,
  MYSQL_PASSWORD,
} = process.env;

if (!MYSQL_HOST || !MYSQL_DATABASE || !MYSQL_USER || !MYSQL_PASSWORD) {
  throw new Error(
    "Set MYSQL_HOST, MYSQL_DATABASE, MYSQL_USER, and MYSQL_PASSWORD before running the Hostinger migration.",
  );
}

const port = MYSQL_PORT ? Number(MYSQL_PORT) : 3306;
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("MYSQL_PORT must be a valid TCP port.");
}

const pool = createPool({
  host: MYSQL_HOST,
  port,
  database: MYSQL_DATABASE,
  user: MYSQL_USER,
  password: MYSQL_PASSWORD,
  connectionLimit: 2,
  charset: "utf8mb4",
  ssl:
    process.env.MYSQL_SSL === "true"
      ? { rejectUnauthorized: true }
      : undefined,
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
