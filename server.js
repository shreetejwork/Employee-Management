import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";

import { validateProductionEnv } from "./config/env.js";
import { initializeDatabase } from "./config/db_init.js";
import { isAllowedOrigin } from "./utils/cors.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { errorHandler } from "./middleware/errorHandler.js";

import authRoutes from "./routes/auth.js";
import employeeRoutes from "./routes/employees.js";
import leaveRoutes from "./routes/leaves.js";
import salaryRoutes from "./routes/salaries.js";
import companyRoutes from "./routes/company.js";
import dashboardRoutes from "./routes/dashboard.js";
import holidayRoutes from "./routes/holidays.js";

/* -------------------------
   ENV CHECK
-------------------------- */
validateProductionEnv();

/* -------------------------
   APP INIT
-------------------------- */
const app = express();
const PORT = process.env.PORT || 3000;
let databaseReady = false;

/* -------------------------
   __dirname FIX
-------------------------- */
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/* -------------------------
   TRUST PROXY (Hostinger)
-------------------------- */
app.set("trust proxy", 1);

/* -------------------------
   MIDDLEWARE
-------------------------- */
app.use(requestLogger);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || isAllowedOrigin(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

/* -------------------------
   HEALTH CHECK
-------------------------- */
app.get("/health", (req, res) => {
  res.status(databaseReady ? 200 : 503).json({
    status: databaseReady ? "ok" : "degraded",
    database: databaseReady ? "connected" : "unavailable",
    uptime: process.uptime(),
    env: process.env.NODE_ENV,
  });
});

/* -------------------------
   API ROUTES
-------------------------- */
app.use("/api", (req, res, next) => {
  if (databaseReady) return next();

  return res.status(503).json({
    success: false,
    message:
      "The database is unavailable. Check the MySQL connection settings and try again.",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/leaves", leaveRoutes);
app.use("/api/salaries", salaryRoutes);
app.use("/api/company", companyRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/holidays", holidayRoutes);

/* -------------------------
   FRONTEND (FIXED STATIC HANDLING)
-------------------------- */

const distPath = path.join(__dirname, "dist");

// 1. Serve static files FIRST (VERY IMPORTANT)
app.use(
  express.static(distPath, {
    extensions: ["html"],
    maxAge: "1y",
  }),
);

// 2. Explicitly block SPA fallback for real asset files
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api")) return next();

  // IMPORTANT: allow real static files (css, js, images, fonts, etc.)
  const ext = path.extname(req.path);

  if (ext) {
    return res.status(404).end(); // DO NOT return index.html for assets
  }

  // SPA fallback only for routes like /dashboard, /home etc.
  res.sendFile(path.join(distPath, "index.html"));
});
/* -------------------------
   ERROR HANDLER
-------------------------- */
app.use(errorHandler);

/* -------------------------
   START SERVER
-------------------------- */
const initializeDatabaseWithRetry = async () => {
  try {
    await initializeDatabase();
    databaseReady = true;
    console.log("Database is ready; API requests are enabled.");
  } catch (err) {
    databaseReady = false;
    console.error(
      `Database initialization failed (${err.code || "unknown error"}). API requests will return 503 until MySQL is available.`,
    );
  }
};

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server listening on port ${PORT}`);
  void initializeDatabaseWithRetry();
});

const databaseRetry = setInterval(() => {
  if (!databaseReady) void initializeDatabaseWithRetry();
}, 30000);
databaseRetry.unref();
