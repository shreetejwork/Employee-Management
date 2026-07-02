/**
 * Normalize phones for API storage (comma-separated string).
 */
export function normalizePhonesForApi(phones) {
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

/**
 * Parse phones from API/DB into a display-friendly array.
 */
export function parsePhones(phones, fallback = []) {
  if (Array.isArray(phones)) {
    return phones.map((phone) => String(phone).trim()).filter(Boolean);
  }

  if (typeof phones === "string" && phones.trim()) {
    return phones.split(",").map((phone) => phone.trim()).filter(Boolean);
  }

  return fallback;
}

/**
 * Format phones for form inputs or single-line display.
 */
export function formatPhonesForDisplay(phones) {
  if (Array.isArray(phones)) {
    return phones.join(", ");
  }

  if (typeof phones === "string") {
    return phones;
  }

  return "";
}
