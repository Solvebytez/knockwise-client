/**
 * Token refresh queue to prevent race conditions and excessive API calls
 */

interface RefreshRequest {
  resolve: (value: any) => void;
  reject: (error: any) => void;
  timestamp: number;
}

class TokenRefreshQueue {
  private refreshPromise: Promise<any> | null = null;
  private queue: RefreshRequest[] = [];
  private lastRefreshTime: number = 0;
  private readonly REFRESH_THROTTLE_MS = 5000; // 5 seconds
  private readonly MAX_QUEUE_SIZE = 10;

  /**
   * Add a request to the refresh queue
   */
  async addToQueue(): Promise<any> {
    return new Promise((resolve, reject) => {
      // Check if queue is too large
      if (this.queue.length >= this.MAX_QUEUE_SIZE) {
        reject(new Error("Token refresh queue is full"));
        return;
      }

      // Add to queue
      this.queue.push({
        resolve,
        reject,
        timestamp: Date.now(),
      });

      // Start processing if not already running
      if (!this.refreshPromise) {
        this.processQueue();
      }
    });
  }

  /**
   * Process the refresh queue
   */
  private async processQueue(): Promise<void> {
    if (this.queue.length === 0) {
      this.refreshPromise = null;
      return;
    }

    // Check throttle
    const now = Date.now();
    if (now - this.lastRefreshTime < this.REFRESH_THROTTLE_MS) {
      // Wait for throttle period
      setTimeout(
        () => this.processQueue(),
        this.REFRESH_THROTTLE_MS - (now - this.lastRefreshTime)
      );
      return;
    }

    this.lastRefreshTime = now;
    this.refreshPromise = this.performRefresh();

    try {
      const result = await this.refreshPromise;

      // Resolve all queued requests
      this.queue.forEach((request) => request.resolve(result));
      this.queue = [];
    } catch (error) {
      // Reject all queued requests
      this.queue.forEach((request) => request.reject(error));
      this.queue = [];
    } finally {
      this.refreshPromise = null;
    }
  }

  /**
   * Perform the actual token refresh
   */
  private async performRefresh(): Promise<any> {
    const apiUrl =
      process.env.NEXT_PUBLIC_API_URL ||
      "https://knockwise-backend.onrender.com/api";

    // Get refresh token from cookies
    const refreshToken = this.getRefreshTokenFromCookies();
    if (!refreshToken) {
      throw new Error("No refresh token available");
    }

    const response = await fetch(`${apiUrl}/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `refreshToken=${refreshToken}`,
      },
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error(`Token refresh failed: ${response.status}`);
    }

    return response.json();
  }

  /**
   * Get refresh token from cookies (client-side only)
   */
  private getRefreshTokenFromCookies(): string | null {
    if (typeof document === "undefined") return null;

    const cookies = document.cookie.split(";");
    for (const cookie of cookies) {
      const [name, value] = cookie.trim().split("=");
      if (name === "refreshToken") {
        return value;
      }
    }
    return null;
  }

  /**
   * Clear the queue and reset state
   */
  clear(): void {
    this.queue.forEach((request) =>
      request.reject(new Error("Token refresh queue cleared"))
    );
    this.queue = [];
    this.refreshPromise = null;
    this.lastRefreshTime = 0;
  }

  /**
   * Get queue status
   */
  getStatus() {
    return {
      queueLength: this.queue.length,
      isProcessing: this.refreshPromise !== null,
      lastRefreshTime: this.lastRefreshTime,
      timeSinceLastRefresh: Date.now() - this.lastRefreshTime,
    };
  }
}

// Export singleton instance
export const tokenRefreshQueue = new TokenRefreshQueue();



























