/**
 * Token utility functions for JWT token management
 */

export interface TokenPayload {
  exp: number;
  iat: number;
  userId?: string;
  role?: string;
  email?: string;
  [key: string]: any;
}

export class TokenUtils {
  /**
   * Parse JWT token and extract payload
   */
  static parseToken(token: string): TokenPayload | null {
    try {
      if (!token) return null;

      const parts = token.split(".");
      if (parts.length !== 3) return null;

      const payload = JSON.parse(atob(parts[1]));
      return payload;
    } catch (error) {
      console.error("Error parsing token:", error);
      return null;
    }
  }

  /**
   * Check if token is expired or will expire soon
   * @param token JWT token string
   * @param bufferMinutes Minutes before expiration to consider token as expired (default: 5)
   */
  static isTokenExpired(token: string, bufferMinutes: number = 5): boolean {
    const payload = this.parseToken(token);
    if (!payload || !payload.exp) return true;

    const now = Math.floor(Date.now() / 1000);
    const bufferSeconds = bufferMinutes * 60;

    return payload.exp <= now + bufferSeconds;
  }

  /**
   * Get time until token expires in minutes
   */
  static getTimeUntilExpiry(token: string): number {
    const payload = this.parseToken(token);
    if (!payload || !payload.exp) return 0;

    const now = Math.floor(Date.now() / 1000);
    const timeLeft = payload.exp - now;

    return Math.max(0, Math.floor(timeLeft / 60));
  }

  /**
   * Check if token is valid (not expired and has required fields)
   */
  static isTokenValid(token: string): boolean {
    if (!token) return false;

    const payload = this.parseToken(token);
    if (!payload) return false;

    return !this.isTokenExpired(token);
  }

  /**
   * Extract user role from token
   */
  static getUserRole(token: string): string | null {
    const payload = this.parseToken(token);
    return payload?.role || null;
  }

  /**
   * Extract user ID from token
   */
  static getUserId(token: string): string | null {
    const payload = this.parseToken(token);
    return payload?.userId || payload?.id || null;
  }
}



























