import express from "express";
import { companyController } from "../controllers/companyController.js";
import { authMiddleware } from "../middleware/auth.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

router.get("/", companyController.getInfo);
router.put("/", authMiddleware, requireRole("admin"), companyController.updateCompany);

export default router;
