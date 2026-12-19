import {
  createPool,
  type Pool,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from "mysql2/promise";

type BoundValue = string | number | boolean | null | Uint8Array | Date;
type QueryResult<T> = { results: T[] };
type RunResult = { meta: { changes: number } };

export interface HostingerPreparedStatement {
  bind(...values: BoundValue[]): HostingerPreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<QueryResult<T>>;
  run(): Promise<RunResult>;
}

function isDuplicateEntryError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "ER_DUP_ENTRY"
  );
}

export interface HostingerDatabase {
  prepare(sql: string): HostingerPreparedStatement;
  batch(
    statements: HostingerPreparedStatement[],
  ): Promise<Array<QueryResult<Record<string, unknown>> | RunResult>>;
}

let pool: Pool | undefined;

function getPool(): Pool {
  if (pool) return pool;

  const { MYSQL_HOST, MYSQL_PORT, MYSQL_DATABASE, MYSQL_USER, MYSQL_PASSWORD } =
    process.env;
  if (!MYSQL_HOST || !MYSQL_DATABASE || !MYSQL_USER || !MYSQL_PASSWORD) {
    throw new Error(
      "Hostinger database is not configured. Set MYSQL_HOST, MYSQL_DATABASE, MYSQL_USER, and MYSQL_PASSWORD.",
    );
  }

  const port = MYSQL_PORT ? Number(MYSQL_PORT) : 3306;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("MYSQL_PORT must be a valid TCP port.");
  }

  pool = createPool({
    host: MYSQL_HOST,
    port,
    database: MYSQL_DATABASE,
    user: MYSQL_USER,
    password: MYSQL_PASSWORD,
    connectionLimit: 8,
    charset: "utf8mb4",
    timezone: "Z",
    flags: ["FOUND_ROWS"],
    supportBigNumbers: true,
    bigNumberStrings: false,
    decimalNumbers: true,
    dateStrings: true,
    ssl:
      process.env.MYSQL_SSL === "true"
        ? { rejectUnauthorized: true }
        : undefined,
  });
  return pool;
}

function splitCommaSeparated(value: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let depth = 0;
  let quote = "";

  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (quote) {
      if (character === quote && value[index - 1] !== "\\") quote = "";
      continue;
    }
    if (character === "'" || character === '"' || character === "`") {
      quote = character;
    } else if (character === "(") {
      depth += 1;
    } else if (character === ")") {
      depth -= 1;
    } else if (character === "," && depth === 0) {
      parts.push(value.slice(start, index).trim());
      start = index + 1;
    }
  }
  parts.push(value.slice(start).trim());
  return parts;
}

function insertIgnore(sql: string): string {
  if (!/\bINSERT\s+INTO\b/i.test(sql)) {
    throw new Error("Cannot translate this ignore-on-conflict insert.");
  }
  return sql.replace(/\bINSERT\s+INTO\b/i, "INSERT IGNORE INTO");
}

function convertCreateTable(sql: string): string {
  const match = sql.match(
    /^(\s*CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?[\w]+`?\s*)\(([\s\S]*)\)(\s*;?\s*)$/i,
  );
  if (!match) return sql;

  const definitions = splitCommaSeparated(match[2]);
  const indexedColumns = new Set<string>();
  for (const definition of definitions) {
    if (!/^(?:PRIMARY\s+KEY|UNIQUE|KEY|INDEX|CONSTRAINT)\b/i.test(definition)) {
      continue;
    }
    for (const [, name] of definition.matchAll(/`?([a-zA-Z_]\w*)`?\s*(?:ASC|DESC)?(?=\s*[,)])/g)) {
      indexedColumns.add(name.toLowerCase());
    }
  }

  const converted = definitions.map((definition) => {
    if (/^(?:PRIMARY\s+KEY|UNIQUE|KEY|INDEX|CONSTRAINT)\b/i.test(definition)) {
      return definition.replace(/\bAUTOINCREMENT\b/gi, "AUTO_INCREMENT");
    }
    const column = definition.match(/^\s*`?([a-zA-Z_]\w*)`?\s+/);
    if (!column) return definition;

    const isIndexed = indexedColumns.has(column[1].toLowerCase());
    return definition
      .replace(/\bTEXT\b/i, isIndexed ? "VARCHAR(128)" : "LONGTEXT")
      .replace(/\bINTEGER\b/gi, "BIGINT")
      .replace(/\bREAL\b/gi, "DOUBLE")
      .replace(/\bBLOB\b/gi, "LONGBLOB")
      .replace(/\bCOLLATE\s+NOCASE\b/gi, "");
  });
  return `${match[1]}(${converted.join(", ")}) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin${match[3]}`;
}

export function convertSqliteSql(input: string): string {
  let sql = input.trim();
  sql = convertCreateTable(sql);
  sql = sql.replace(/\bCREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\b/gi, "CREATE INDEX");
  sql = sql.replace(/\bCREATE\s+UNIQUE\s+INDEX\s+IF\s+NOT\s+EXISTS\b/gi, "CREATE UNIQUE INDEX");
  sql = sql.replace(/\bINSERT\s+OR\s+IGNORE\b/gi, "INSERT IGNORE");
  sql = sql.replace(/\bUPDATE\s+OR\s+IGNORE\b/gi, "UPDATE");
  sql = sql.replace(
    /\bjson_extract\s*\(([^,]+),\s*('[^']+')\s*\)/gi,
    "JSON_UNQUOTE(JSON_EXTRACT($1,$2))",
  );
  sql = sql.replace(/\bjson_set\s*\(/gi, "JSON_SET(");
  sql = sql.replace(
    /\bFROM\s+json_each\s*\(\s*\?\s*\)/gi,
    () =>
      "FROM JSON_TABLE(?, '$[*]' COLUMNS (value VARCHAR(128) PATH '$')) AS json_each",
  );
  sql = sql.replace(/\bchanges\s*\(\s*\)/gi, "ROW_COUNT()");
  sql = sql.replace(/\browid\b/gi, "id");
  sql = sql.replace(/\bAS\s+INTEGER\b/gi, "AS SIGNED");
  sql = sql.replace(
    /strftime\('%Y-%m-%dT%H:%M:%fZ',\s*([^,]+)\/1000\.0,\s*'unixepoch'\)/gi,
    "CONCAT(LEFT(DATE_FORMAT(TIMESTAMPADD(MICROSECOND,($1*1000),'1970-01-01 00:00:00'),'%Y-%m-%dT%H:%i:%s.%f'),23),'Z')",
  );

  const conflict = sql.match(
    /\bON\s+CONFLICT(?:\s*\(([^)]*)\))?\s+DO\s+NOTHING\s*$/i,
  );
  if (conflict) {
    sql = insertIgnore(sql.slice(0, conflict.index).trimEnd());
  } else {
    const updateIndex = sql.search(/\bON\s+CONFLICT(?:\s*\([^)]*\))?\s+DO\s+UPDATE\s+SET\b/i);
    if (updateIndex >= 0) {
      const updateStart = sql.search(/\bDO\s+UPDATE\s+SET\b/i) + "DO UPDATE SET".length;
      const prefix = sql.slice(0, updateIndex);
      let updates = sql.slice(updateStart).trim();
      const whereIndex = updates.search(/\s+WHERE\s+/i);
      const condition = whereIndex < 0 ? "" : updates.slice(whereIndex).replace(/^\s+WHERE\s+/i, "");
      if (whereIndex >= 0) updates = updates.slice(0, whereIndex).trim();
      updates = updates.replace(/\bexcluded\.([a-zA-Z_]\w*)\b/gi, "VALUES(`$1`)");
      if (condition) {
        const safeCondition = condition.replace(/\bexcluded\.([a-zA-Z_]\w*)\b/gi, "VALUES(`$1`)");
        updates = splitCommaSeparated(updates)
          .map((assignment) => {
            const column = assignment.match(/^\s*`?([a-zA-Z_]\w*)`?\s*=/)?.[1];
            if (!column) return assignment;
            const expression = assignment.slice(assignment.indexOf("=") + 1).trim();
            return `\`${column}\`=IF(${safeCondition},${expression},\`${column}\`)`;
          })
          .join(", ");
      }
      sql = `${prefix}ON DUPLICATE KEY UPDATE ${updates}`;
    }
  }

  return sql;
}

function isDdl(sql: string): boolean {
  return /^(CREATE|ALTER|DROP|TRUNCATE)\b/i.test(sql.trim());
}

function isDuplicateIndexError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "ER_DUP_KEYNAME"
  );
}

class PreparedStatement implements HostingerPreparedStatement {
  private values: BoundValue[] = [];

  constructor(readonly sql: string) {}

  bind(...values: BoundValue[]): HostingerPreparedStatement {
    this.values = values;
    return this;
  }

  async first<T = Record<string, unknown>>(): Promise<T | null> {
    const returning = this.sql.match(
      /^\s*INSERT\s+INTO\s+([a-zA-Z_]\w*)[\s\S]*?\bRETURNING\s+([a-zA-Z_]\w*)\s*;?\s*$/i,
    );
    if (returning) {
      const statement = convertSqliteSql(
        this.sql.replace(/\s+RETURNING\s+[a-zA-Z_]\w*\s*;?\s*$/i, ""),
      );
      await this.execute(statement);
      const [table, column] = [returning[1], returning[2]];
      let where: string;
      let keys: BoundValue[];
      if (table === "recording_staff_limits") {
        where = "owner=? AND client=? AND bucket=?";
        keys = this.values.slice(0, 3);
      } else {
        where = "id=?";
        keys = this.values.slice(0, 1);
      }
      const [rows] = await getPool().execute<RowDataPacket[]>(
        `SELECT \`${column}\` FROM \`${table}\` WHERE ${where} LIMIT 1`,
        keys,
      );
      return (rows[0] as T | undefined) ?? null;
    }

    const [rows] = await this.execute(convertSqliteSql(this.sql));
    if (!Array.isArray(rows)) return null;
    return (rows[0] as T | undefined) ?? null;
  }

  async all<T = Record<string, unknown>>(): Promise<QueryResult<T>> {
    const [rows] = await this.execute(convertSqliteSql(this.sql));
    return { results: Array.isArray(rows) ? (rows as T[]) : [] };
  }

  async run(): Promise<RunResult> {
    try {
      const [result] = await this.execute(convertSqliteSql(this.sql));
      return {
        meta: {
          changes:
            typeof result === "object" && result !== null && "affectedRows" in result
              ? Number((result as ResultSetHeader).affectedRows)
              : 0,
        },
      };
    } catch (error) {
      if (
        /\bUPDATE\s+OR\s+IGNORE\b/i.test(this.sql) &&
        isDuplicateEntryError(error)
      ) {
        return { meta: { changes: 0 } };
      }
      if (/^\s*CREATE\s+(?:UNIQUE\s+)?INDEX\s+IF\s+NOT\s+EXISTS\b/i.test(this.sql) && isDuplicateIndexError(error)) {
        return { meta: { changes: 0 } };
      }
      throw error;
    }
  }

  async execute(
    sql: string,
    connection?: PoolConnection,
  ): Promise<[unknown, unknown]> {
    const executor = connection ?? getPool();
    return executor.query(sql, this.values);
  }
}

export function createHostingerDatabase(): HostingerDatabase {
  return {
    prepare(sql) {
      return new PreparedStatement(sql);
    },
    async batch(statements) {
      const connection = await getPool().getConnection();
      const results: Array<QueryResult<Record<string, unknown>> | RunResult> = [];
      const onlyDdl = statements.every((statement) =>
        isDdl((statement as PreparedStatement).sql),
      );
      try {
        if (!onlyDdl) await connection.beginTransaction();
        for (const statement of statements as PreparedStatement[]) {
          const sql = convertSqliteSql(statement.sql);
          let result: unknown;
          try {
            [result] = await statement.execute(sql, connection);
          } catch (error) {
            if (
              /^\s*CREATE\s+(?:UNIQUE\s+)?INDEX\s+IF\s+NOT\s+EXISTS\b/i.test(
                statement.sql,
              ) &&
              isDuplicateIndexError(error)
            ) {
              results.push({ meta: { changes: 0 } });
              continue;
            }
            if (
              /\bUPDATE\s+OR\s+IGNORE\b/i.test(statement.sql) &&
              isDuplicateEntryError(error)
            ) {
              results.push({ meta: { changes: 0 } });
              continue;
            }
            throw error;
          }
          results.push(
            Array.isArray(result)
              ? { results: result as Record<string, unknown>[] }
              : {
                  meta: {
                    changes:
                      typeof result === "object" &&
                      result !== null &&
                      "affectedRows" in result
                        ? Number((result as ResultSetHeader).affectedRows)
                        : 0,
                  },
                },
          );
        }
        if (!onlyDdl) await connection.commit();
        return results;
      } catch (error) {
        if (!onlyDdl) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },
  };
}
