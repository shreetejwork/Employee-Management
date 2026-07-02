/**
 * Backend API base URL.
 * Set VITE_API_URL in Vercel (e.g. https://your-backend.example.com/api).
 */
export const API_BASE_URL = import.meta.env.VITE_API_URL ?? "";

if (!API_BASE_URL && import.meta.env.PROD) {
  console.error(
    "VITE_API_URL is not set. Configure it in your Vercel project environment variables.",
  );
}
