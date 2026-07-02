export function isAllowedOrigin(origin) {
  if (!origin) return true;

  const devOrigin = process.env.DEV_FRONTEND_URL;
  if (process.env.NODE_ENV !== "production" && devOrigin && origin === devOrigin) {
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
