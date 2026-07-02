/**
 * Normalize phone values for storage (string in DB).
 * Accepts array or string from API clients.
 */
export function normalizePhones(phones) {
  if (Array.isArray(phones)) {
    return phones
      .map((phone) => String(phone).trim())
      .filter(Boolean)
      .join(", ");
  }

  if (typeof phones === "string") {
    return phones.trim();
  }

  return "";
}
