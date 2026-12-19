import { DatabaseSync } from "node:sqlite";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const migrationsDirectory = join(root, "drizzle");
const outputDirectory = join(root, "hosting");
const outputPath = join(outputDirectory, "schema.mysql.sql");
const database = new DatabaseSync(":memory:");
const migrationFiles = (await readdir(migrationsDirectory))
  .filter((name) => /^\d+_.+\.sql$/.test(name))
  .sort();

for (const name of migrationFiles) {
  database.exec(await readFile(join(migrationsDirectory, name), "utf8"));
}

const tables = database
  .prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  )
  .all();

function quoteIdentifier(identifier) {
  return `\`${identifier.replaceAll("`", "``")}\``;
}

function mysqlType(column, indexedColumns) {
  const type = String(column.type).toUpperCase();
  if (type.includes("INT")) return "BIGINT";
  if (type.includes("REAL") || type.includes("FLOAT") || type.includes("DOUBLE")) {
    return "DOUBLE";
  }
  if (type.includes("BLOB")) return "LONGBLOB";
  if (indexedColumns.has(column.name) || column.dflt_value !== null) {
    return "VARCHAR(128)";
  }
  return "LONGTEXT";
}

const statements = [];
for (const { name } of tables) {
  const columns = database
    .prepare(`PRAGMA table_info(${quoteIdentifier(name)})`)
    .all();
  const indexes = database
    .prepare(`PRAGMA index_list(${quoteIdentifier(name)})`)
    .all();
  const indexedColumns = new Set();
  const indexStatements = [];

  for (const index of indexes) {
    const indexColumns = database
      .prepare(`PRAGMA index_info(${quoteIdentifier(index.name)})`)
      .all()
      .map((column) => column.name)
      .filter(Boolean);
    for (const column of indexColumns) indexedColumns.add(column);
    if (index.origin === "pk") continue;
    const indexName = index.name.startsWith("sqlite_autoindex")
      ? `hostinger_unique_${name}_${index.seq}`
      : index.name;
    indexStatements.push(
      `CREATE ${index.unique ? "UNIQUE " : ""}INDEX ${quoteIdentifier(indexName)} ON ${quoteIdentifier(name)} (${indexColumns.map(quoteIdentifier).join(", ")});`,
    );
  }

  const primaryKeyColumns = columns
    .filter((column) => column.pk > 0)
    .sort((left, right) => left.pk - right.pk)
    .map((column) => column.name);
  const definitions = columns.map((column) => {
    const type = mysqlType(column, indexedColumns);
    const notNull = column.notnull || column.pk ? " NOT NULL" : "";
    const defaultValue =
      column.dflt_value === null ? "" : ` DEFAULT ${column.dflt_value}`;
    return `${quoteIdentifier(column.name)} ${type}${notNull}${defaultValue}`;
  });
  if (primaryKeyColumns.length) {
    definitions.push(
      `PRIMARY KEY (${primaryKeyColumns.map(quoteIdentifier).join(", ")})`,
    );
  }

  statements.push(
    `CREATE TABLE IF NOT EXISTS ${quoteIdentifier(name)} (\n  ${definitions.join(",\n  ")}\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
    ...indexStatements,
  );
}

await mkdir(outputDirectory, { recursive: true });
await writeFile(outputPath, `${statements.join("\n\n")}\n`, "utf8");
console.log(`Generated ${statements.length} MySQL statements at ${outputPath}`);
