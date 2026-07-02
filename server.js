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

validateProductionEnv();

const app = express();
const PORT = process.env.PORT || 3000;

/* -------------------------
   FIX: __dirname for ESM
-------------------------- */
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/* -------------------------
   Middleware
-------------------------- */
app.use(requestLogger);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || isAllowedOrigin(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

/* -------------------------
   Health Check
-------------------------- */
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV || "development",
  });
});

app.get("/api", (req, res) => {
  res.json({ message: "HR & Payroll API running" });
});

/* -------------------------
   API Routes
-------------------------- */
app.use("/api/auth", authRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/leaves", leaveRoutes);
app.use("/api/salaries", salaryRoutes);
app.use("/api/company", companyRoutes);
app.use("/api/dashboard", dashboardRoutes);

/* -------------------------
   FRONTEND (REACT BUILD)
-------------------------- */
const distPath = path.join(__dirname, "dist");

app.use(express.static(distPath));

app.get("*", (req, res) => {
  res.sendFile(path.join(distPath, "index.html"));
});

/* -------------------------
   Global Error Handler
-------------------------- */
app.use(errorHandler);

/* -------------------------
   Start Server
-------------------------- */
const startServer = async () => {
  try {
    await initializeDatabase();

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error("Database initialization failed:", err);
    process.exit(1);
  }
};

startServer();
