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

/* -------------------------
   ENV CHECK
-------------------------- */
validateProductionEnv();

/* -------------------------
   APP INIT
-------------------------- */
const app = express();
const PORT = process.env.PORT || 3000;

/* -------------------------
   __dirname FIX (ESM)
-------------------------- */
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/* -------------------------
   TRUST PROXY (IMPORTANT for Hostinger)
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
  res.json({
    status: "ok",
    uptime: process.uptime(),
    env: process.env.NODE_ENV,
  });
});

/* -------------------------
   API ROUTES
-------------------------- */
app.use("/api/auth", authRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/leaves", leaveRoutes);
app.use("/api/salaries", salaryRoutes);
app.use("/api/company", companyRoutes);
app.use("/api/dashboard", dashboardRoutes);

/* -------------------------
   STATIC FRONTEND (FIXED)
-------------------------- */
const distPath = path.join(__dirname, "dist");

/* IMPORTANT FIX:
   Use absolute path + proper fallback handling
*/
app.use(
  express.static(distPath, {
    index: false,
    maxAge: "1d",
  }),
);

app.get("*", (req, res) => {
  res.sendFile(path.resolve(distPath, "index.html"));
});

/* -------------------------
   ERROR HANDLER
-------------------------- */
app.use(errorHandler);

/* -------------------------
   START SERVER
-------------------------- */
const startServer = async () => {
  try {
    await initializeDatabase();

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error("Server startup failed:", err);
    process.exit(1);
  }
};

startServer();
