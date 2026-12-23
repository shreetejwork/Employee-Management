import dotenv from "dotenv";

dotenv.config();

export const isProduction = process.env.NODE_ENV === "production";

const REQUIRED_IN_PRODUCTION = [
  "DB_HOST",
  "DB_PASSWORD",
  "JWT_SECRET",
  "FRONTEND_URL",
];

/* -------------------------
   SAFE ENV VALIDATION
-------------------------- */
export function validateProductionEnv() {
  if (!isProduction) return;

  const missing = REQUIRED_IN_PRODUCTION.filter(
    (key) => !process.env[key] || process.env[key].trim() === "",
  );

  if (!process.env.DB_USER && !process.env.DB_USERNAME) {
    missing.push("DB_USER (or DB_USERNAME)");
  }
  if (!process.env.DB_NAME && !process.env.DB_DATABASE) {
    missing.push("DB_NAME (or DB_DATABASE)");
  }

  if (missing.length > 0) {
    console.error("❌ Missing environment variables:");
    missing.forEach((key) => console.error(` - ${key}`));

    throw new Error(
      `Production environment misconfigured. Missing: ${missing.join(", ")}`,
    );
  }

  console.log("✅ Production environment validated successfully");
}
