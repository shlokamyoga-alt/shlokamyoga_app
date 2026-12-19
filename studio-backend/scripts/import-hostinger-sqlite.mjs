import { existsSync, readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, extname, join, resolve } from "node:path";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import ts from "typescript";
import { createConnection } from "mysql2/promise";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier)) {
      const source = new URL(`${specifier}.ts`, context.parentURL);
      if (existsSync(source)) return nextResolve(source.href, context);
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith(".ts")) {
      return {
        format: "module",
        source: ts.transpileModule(readFileSync(new URL(url), "utf8"), {
          compilerOptions: {
            module: ts.ModuleKind.ESNext,
            target: ts.ScriptTarget.ES2022,
          },
        }).outputText,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const { convertSqliteSql } = await import("../lib/hostinger-db.ts");
const inputPath = process.argv[2] ? resolve(process.argv[2]) : "";
if (!inputPath) {
  throw new Error(
    "Pass a SQLite database file or a SQLite SQL export as the first argument.",
  );
}

const {
  MYSQL_HOST,
  MYSQL_PORT,
  MYSQL_DATABASE,
  MYSQL_USER,
  MYSQL_PASSWORD,
} = process.env;
if (!MYSQL_HOST || !MYSQL_DATABASE || !MYSQL_USER || !MYSQL_PASSWORD) {
  throw new Error(
    "Set MYSQL_HOST, MYSQL_DATABASE, MYSQL_USER, and MYSQL_PASSWORD before importing.",
  );
}

const port = MYSQL_PORT ? Number(MYSQL_PORT) : 3306;
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("MYSQL_PORT must be a valid TCP port.");
}

const quoteIdentifier = (identifier) => `\`${identifier.replace(/`/g, "``")}\``;
const quoteSqliteIdentifier = (identifier) =>
  `"${identifier.replace(/"/g, '""')}"`;
const temporaryDirectory = await mkdtemp(join(tmpdir(), "shlokam-hostinger-"));
const sourcePath =
  extname(inputPath).toLowerCase() === ".sql"
    ? join(temporaryDirectory, "backup.sqlite")
    : inputPath;
let source;
let connection;

try {
  if (sourcePath !== inputPath) {
    source = new DatabaseSync(sourcePath);
    source.exec(readFileSync(inputPath, "utf8"));
  } else {
    source = new DatabaseSync(sourcePath, { readOnly: true });
  }

  const tables = source
    .prepare(
      "SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND sql IS NOT NULL ORDER BY name",
    )
    .all();
  if (!tables.length) throw new Error("The backup contains no application tables.");

  connection = await createConnection({
    host: MYSQL_HOST,
    port,
    database: MYSQL_DATABASE,
    user: MYSQL_USER,
    password: MYSQL_PASSWORD,
    charset: "utf8mb4",
    timezone: "Z",
    supportBigNumbers: true,
    bigNumberStrings: false,
    decimalNumbers: true,
    dateStrings: true,
    ssl:
      process.env.MYSQL_SSL === "true"
        ? { rejectUnauthorized: true }
        : undefined,
  });

  const [existingTables] = await connection.query(
    "SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'",
  );
  for (const row of existingTables) {
    const table = Object.values(row)[0];
    const [[{ count }]] = await connection.query(
      `SELECT COUNT(*) AS count FROM ${quoteIdentifier(table)}`,
    );
    if (String(count) !== "0") {
      throw new Error(
        `Import stopped because destination table ${table} is not empty. Use a fresh Hostinger database.`,
      );
    }
  }

  const targetNames = new Set(
    existingTables.map((row) => String(Object.values(row)[0])),
  );
  for (const table of tables) {
    if (targetNames.has(table.name)) continue;
    let createSql = convertSqliteSql(table.sql);
    createSql = createSql.replace(
      /^\s*CREATE\s+TABLE\s+/i,
      "CREATE TABLE IF NOT EXISTS ",
    );
    if (!/^CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\b/i.test(createSql)) {
      throw new Error(`Could not translate table definition for ${table.name}.`);
    }
    await connection.query(createSql);
    targetNames.add(table.name);
  }

  const indexes = source
    .prepare(
      "SELECT name, tbl_name, sql FROM sqlite_master WHERE type='index' AND sql IS NOT NULL ORDER BY name",
    )
    .all();
  for (const index of indexes) {
    const [existingIndexes] = await connection.query(
      `SHOW INDEX FROM ${quoteIdentifier(index.tbl_name)} WHERE Key_name = ?`,
      [index.name],
    );
    if (existingIndexes.length) continue;
    await connection.query(convertSqliteSql(index.sql));
  }

  await connection.beginTransaction();
  const imported = [];
  for (const table of tables) {
    const columnNames = source
      .prepare(`PRAGMA table_info(${quoteSqliteIdentifier(table.name)})`)
      .all()
      .map((column) => column.name);
    if (!columnNames.length) continue;

    const rows = source
      .prepare(`SELECT * FROM ${quoteSqliteIdentifier(table.name)}`)
      .all();
    if (!rows.length) continue;

    const columnsSql = columnNames.map(quoteIdentifier).join(",");
    const rowLimit = Math.max(1, Math.min(100, Math.floor(40000 / columnNames.length)));
    for (let offset = 0; offset < rows.length; offset += rowLimit) {
      const batch = rows.slice(offset, offset + rowLimit);
      const placeholders = batch
        .map(() => `(${columnNames.map(() => "?").join(",")})`)
        .join(",");
      const values = batch.flatMap((row) => columnNames.map((name) => row[name]));
      await connection.query(
        `INSERT INTO ${quoteIdentifier(table.name)} (${columnsSql}) VALUES ${placeholders}`,
        values,
      );
    }
    imported.push(`${table.name}: ${rows.length}`);
  }
  await connection.commit();
  console.log(`Imported ${tables.length} tables from ${basename(inputPath)}.`);
  console.log(imported.join("\n"));
} catch (error) {
  if (connection) await connection.rollback();
  throw error;
} finally {
  source?.close();
  if (connection) await connection.end();
  await rm(temporaryDirectory, { recursive: true, force: true });
}
