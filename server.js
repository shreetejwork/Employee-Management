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
   FRONTEND (FIXED STATIC HANDLING)
-------------------------- */
const distPath = path.join(__dirname, "dist");

/* -------------------------
   1. Serve static files properly
-------------------------- */
app.use(
  express.static(distPath, {
    extensions: ["html"],
    setHeaders: (res, filePath) => {
      if (filePath.endsWith(".js")) {
        res.setHeader("Content-Type", "application/javascript");
      }
      if (filePath.endsWith(".css")) {
        res.setHeader("Content-Type", "text/css");
      }
    },
  }),
);

/* -------------------------
   2. SPA fallback (after API + static files)
-------------------------- */
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api")) return next();

  // DO NOT override real files like .js, .css, .png
  if (req.path.includes(".")) return next();

  res.sendFile(path.join(distPath, "index.html"));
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
