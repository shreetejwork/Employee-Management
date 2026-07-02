import dotenv from "dotenv";

dotenv.config();

const isProduction = process.env.NODE_ENV === "production";

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  PORT: Number(process.env.PORT) || 5001,
  NODE_ENV: process.env.NODE_ENV || "development",
  isProduction,

  DB_HOST: isProduction ? requireEnv("DB_HOST") : process.env.DB_HOST,
  DB_USER: isProduction ? requireEnv("DB_USER") : process.env.DB_USER,
  DB_PASSWORD: isProduction
    ? requireEnv("DB_PASSWORD")
    : (process.env.DB_PASSWORD ?? ""),
  DB_NAME: isProduction ? requireEnv("DB_NAME") : process.env.DB_NAME,

  JWT_SECRET: isProduction
    ? requireEnv("JWT_SECRET")
    : (process.env.JWT_SECRET || "dev-only-jwt-secret"),

  FRONTEND_URL: process.env.FRONTEND_URL || "",
};
