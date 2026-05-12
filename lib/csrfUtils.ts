/**
 * CSRF Token Utilities
 *
 * These utilities handle CSRF token management on the frontend.
 * The CSRF token is stored in a cookie and must be included in
 * all state-changing requests (POST, PUT, DELETE, PATCH).
 */

/**
 * Get CSRF token from cookies
 * @returns CSRF token string or null if not found
 */
export function getCSRFToken(): string | null {
  if (typeof document === "undefined") {
    return null;
  }

  try {
    const cookies = document.cookie.split(";");
    const csrfCookie = cookies.find((cookie) =>
      cookie.trim().startsWith("csrf-token=")
    );

    if (csrfCookie) {
      const token = csrfCookie.split("=")[1];
      console.log("🛡️ CSRF: Token retrieved from cookie");
      return token;
    }

    console.log("⚠️ CSRF: No token found in cookies");
    return null;
  } catch (error) {
    console.error("❌ CSRF: Error reading token from cookies:", error);
    return null;
  }
}

/**
 * Check if CSRF token exists
 * @returns true if token exists, false otherwise
 */
export function hasCSRFToken(): boolean {
  return getCSRFToken() !== null;
}

/**
 * Validate CSRF token format
 * @param token - Token to validate
 * @returns true if token format is valid
 */
export function isValidCSRFToken(token: string | null): boolean {
  if (!token) return false;

  // CSRF tokens should be 64 characters (32 bytes hex)
  return /^[a-f0-9]{64}$/.test(token);
}

/**
 * Get CSRF token for API requests
 * @returns Valid CSRF token or null
 */
export function getCSRFTokenForRequest(): string | null {
  const token = getCSRFToken();

  if (!isValidCSRFToken(token)) {
    console.warn("⚠️ CSRF: Invalid token format");
    return null;
  }

  return token;
}

/**
 * Debug function to log CSRF token status
 */
export function debugCSRFStatus(): void {
  const token = getCSRFToken();
  console.log("🛡️ CSRF Debug Status:");
  console.log("- Token present:", !!token);
  console.log("- Token valid:", isValidCSRFToken(token));
  console.log(
    "- Token preview:",
    token ? `${token.substring(0, 8)}...` : "None"
  );
}



























