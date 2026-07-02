import { env } from "../config/env.js";

const DEV_ORIGINS = ["http://localhost:5173", "http://localhost:5174"];

export function isAllowedOrigin(origin) {
  if (!origin) return true;

  if (DEV_ORIGINS.includes(origin)) return true;

  if (env.FRONTEND_URL && origin === env.FRONTEND_URL) return true;

  try {
    const url = new URL(origin);
    if (url.protocol === "https:" && url.hostname.endsWith(".vercel.app")) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}
