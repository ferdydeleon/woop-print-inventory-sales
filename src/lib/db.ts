import mysql from "mysql2/promise";

const globalForDb = globalThis as unknown as {
  mysqlPool?: mysql.Pool;
};

const host = process.env.MYSQL_HOST || process.env.DB_HOST || "localhost";
const port = Number(process.env.MYSQL_PORT || process.env.DB_PORT || 3306);
const user = process.env.MYSQL_USER || process.env.DB_USER || "root";
const password = process.env.MYSQL_PASSWORD || process.env.DB_PASSWORD || "BagoKongPassword123!";
const database = process.env.MYSQL_DATABASE || process.env.DB_NAME || "woop_print_db";

export const db =
  globalForDb.mysqlPool ??
  mysql.createPool({
    host,
    port,
    user,
    password,
    database,
    waitForConnections: true,
    connectionLimit: 10,
    ssl: host !== "localhost" ? { rejectUnauthorized: true } : undefined,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.mysqlPool = db;
  
}
// test