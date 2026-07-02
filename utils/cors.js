export function isAllowedOrigin(origin) {
  if (!origin) return false;

  const allowedOrigins = [
    process.env.FRONTEND_URL,
    process.env.DEV_FRONTEND_URL,
  ].filter(Boolean);

  // Allow exact matches only
  if (allowedOrigins.includes(origin)) {
    return true;
  }

  // Allow ONLY your specific Vercel deployment (optional strict rule)
  const allowedVercelProject = process.env.VERCEL_PROJECT_URL;

  if (allowedVercelProject) {
    try {
      const url = new URL(origin);

      const allowedUrl = new URL(allowedVercelProject);

      if (url.protocol === "https:" && url.hostname === allowedUrl.hostname) {
        return true;
      }
    } catch {
      return false;
    }
  }

  return false;
}
