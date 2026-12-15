import mysql from "mysql2/promise";

const globalForDb = globalThis as unknown as {
  mysqlPool?: mysql.Pool;
};

export const db =
  globalForDb.mysqlPool ??
  mysql.createPool({
    host: process.env.MYSQL_HOST || "localhost",
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || "root",
    password: process.env.MYSQL_PASSWORD || "BagoKongPassword123!",
    database: process.env.MYSQL_DATABASE || "woop_print_db",
    waitForConnections: true,
    connectionLimit: 10,
    ssl:
      process.env.MYSQL_HOST && process.env.MYSQL_HOST !== "localhost"
        ? { rejectUnauthorized: true }
        : undefined,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.mysqlPool = db;
}


