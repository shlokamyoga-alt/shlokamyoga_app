function mysqlOptionsFromUrl(value) {
  const url = new URL(value);
  if (url.protocol !== "mysql:") {
    throw new Error("DATABASE_URL must use the mysql:// scheme.");
  }

  const port = url.port ? Number(url.port) : 3306;
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  const user = decodeURIComponent(url.username);
  const password = decodeURIComponent(url.password);
  if (
    !url.hostname ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !database ||
    !user ||
    !password
  ) {
    throw new Error("DATABASE_URL must include a valid host, database, user, and password.");
  }

  return {
    host: url.hostname,
    port,
    database,
    user,
    password,
  };
}

export function getHostingerDatabaseConfig(environment = process.env) {
  if (environment.DATABASE_URL) {
    return {
      ...mysqlOptionsFromUrl(environment.DATABASE_URL),
      charset: "utf8mb4",
      timezone: "Z",
      supportBigNumbers: true,
      bigNumberStrings: false,
      decimalNumbers: true,
      dateStrings: true,
    };
  }

  const {
    MYSQL_HOST,
    MYSQL_PORT,
    MYSQL_DATABASE,
    MYSQL_USER,
    MYSQL_PASSWORD,
  } = environment;
  if (!MYSQL_HOST || !MYSQL_DATABASE || !MYSQL_USER || !MYSQL_PASSWORD) {
    throw new Error(
      "Set DATABASE_URL or MYSQL_HOST, MYSQL_DATABASE, MYSQL_USER, and MYSQL_PASSWORD.",
    );
  }

  const port = MYSQL_PORT ? Number(MYSQL_PORT) : 3306;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("MYSQL_PORT must be a valid TCP port.");
  }

  return {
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
      environment.MYSQL_SSL === "true"
        ? { rejectUnauthorized: true }
        : undefined,
  };
}
