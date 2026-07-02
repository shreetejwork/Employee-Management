const DEV_ORIGIN = "http://localhost:5173";

export function isAllowedOrigin(origin) {
  if (!origin) return true;

  if (process.env.NODE_ENV !== "production" && origin === DEV_ORIGIN) {
    return true;
  }

  if (process.env.FRONTEND_URL && origin === process.env.FRONTEND_URL) {
    return true;
  }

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
