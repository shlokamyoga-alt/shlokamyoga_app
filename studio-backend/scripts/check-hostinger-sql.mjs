import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import ts from "typescript";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier)) {
      const source = new URL(`${specifier}.ts`, context.parentURL);
      if (existsSync(source)) {
        return nextResolve(source.href, context);
      }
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

assert.equal(
  convertSqliteSql(
    "INSERT OR IGNORE INTO deliveries(id,status) VALUES(?,?)",
  ),
  "INSERT IGNORE INTO deliveries(id,status) VALUES(?,?)",
);
assert.equal(
  convertSqliteSql(
    "INSERT INTO recording_favorites(owner,slot) SELECT ?,? WHERE 1=1 ON CONFLICT(owner,slot) DO NOTHING",
  ),
  "INSERT IGNORE INTO recording_favorites(owner,slot) SELECT ?,? WHERE 1=1",
);
assert.equal(
  convertSqliteSql(
    "INSERT INTO diet_products(id,owner,data) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data WHERE owner=excluded.owner",
  ),
  "INSERT INTO diet_products(id,owner,data) VALUES(?,?,?) ON DUPLICATE KEY UPDATE `data`=IF(owner=VALUES(`owner`),VALUES(`data`),`data`)",
);
assert.equal(
  convertSqliteSql("SELECT json_extract(data,'$.phone') FROM demo_bookings"),
  "SELECT JSON_UNQUOTE(JSON_EXTRACT(data,'$.phone')) FROM demo_bookings",
);
assert.equal(
  convertSqliteSql("SELECT value FROM json_each(?)"),
  "SELECT value FROM JSON_TABLE(?, '$[*]' COLUMNS (value VARCHAR(128) PATH '$')) AS json_each",
);
assert.equal(
  convertSqliteSql("UPDATE OR IGNORE recording_items SET title=? WHERE id=?"),
  "UPDATE recording_items SET title=? WHERE id=?",
);
assert.equal(
  convertSqliteSql(
    "CREATE INDEX IF NOT EXISTS recording_daily_playbacks ON recording_plays(owner,date,slot)",
  ),
  "CREATE INDEX recording_daily_playbacks ON recording_plays(owner,date,slot)",
);
assert.equal(
  convertSqliteSql(
    "SELECT strftime('%Y-%m-%dT%H:%M:%fZ',p.redeemed/1000.0,'unixepoch')",
  ),
  "SELECT CONCAT(LEFT(DATE_FORMAT(TIMESTAMPADD(MICROSECOND,(p.redeemed*1000),'1970-01-01 00:00:00'),'%Y-%m-%dT%H:%i:%s.%f'),23),'Z')",
);
assert.equal(
  convertSqliteSql(
    "CREATE TABLE IF NOT EXISTS recording_items(owner TEXT NOT NULL,id TEXT NOT NULL,title TEXT NOT NULL,PRIMARY KEY(owner,id))",
  ),
  "CREATE TABLE IF NOT EXISTS recording_items(owner VARCHAR(128) NOT NULL, id VARCHAR(128) NOT NULL, title LONGTEXT NOT NULL, PRIMARY KEY(owner,id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin",
);

console.log("Hostinger SQL compatibility checks passed.");
