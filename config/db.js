import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,

  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,

  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

/* -------------------------
   SAFE DB INITIAL CHECK
-------------------------- */
export async function testDatabaseConnection() {
  try {
    const connection = await pool.getConnection();

    await connection.ping();

    connection.release();

    console.log("✅ MySQL database connected successfully");
    return true;
  } catch (error) {
    console.error("❌ MySQL connection failed:");
    console.error(error.message);

    throw new Error("Database connection failed");
  }
}

export default pool;
