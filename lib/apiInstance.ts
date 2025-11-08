import axios, {
  AxiosError,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";
import { TokenUtils } from "./tokenUtils";
import { tokenRefreshQueue } from "./tokenRefreshQueue";
import { getCSRFTokenForRequest } from "./csrfUtils";

interface CustomAxiosRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _skipTokenCheck?: boolean;
}

const envApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
const baseURL = envApiUrl || "http://localhost:4000/api";

if (!envApiUrl) {
  console.warn(
    "⚠️ NEXT_PUBLIC_API_URL is not set. Falling back to http://localhost:4000/api"
  );
}

console.log("🔗 API Instance baseURL:", baseURL);
console.log("🔗 NEXT_PUBLIC_API_URL env var:", process.env.NEXT_PUBLIC_API_URL);

export const apiInstance = axios.create({
  baseURL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
  timeout: 10000, // 10 second timeout
  // Ensure proper cross-origin request handling
});

// Request interceptor - check token expiration before making requests
apiInstance.interceptors.request.use(
  async (config) => {
    // Skip token check for auth endpoints and if explicitly disabled
    if (
      (config as CustomAxiosRequestConfig)._skipTokenCheck ||
      config.url?.includes("/auth/") ||
      config.url?.includes("/login") ||
      config.url?.includes("/refresh")
    ) {
      return config;
    }

    // Add CSRF token to all non-GET requests
    if (config.method && config.method.toLowerCase() !== "get") {
      const csrfToken = getCSRFTokenForRequest();
      if (csrfToken) {
        config.headers["X-CSRF-Token"] = csrfToken;
        console.log("🛡️ CSRF: Token added to request");
      } else {
        console.warn("⚠️ CSRF: No token available for request");
      }
    }

    // Check if we have an access token in cookies
    const accessToken = getAccessTokenFromCookies();
    if (!accessToken) {
      console.log("⚠️ No access token found, proceeding with request");
      return config;
    }

    // Check if token is expired or will expire soon
    if (TokenUtils.isTokenExpired(accessToken, 2)) {
      // 2 minute buffer
      console.log("🔄 Access token expired or expiring soon, refreshing...");

      try {
        // Use the refresh queue to prevent multiple simultaneous refreshes
        await tokenRefreshQueue.addToQueue();
        console.log("✅ Token refreshed successfully");
      } catch (refreshError) {
        console.error("❌ Token refresh failed:", refreshError);
        // Don't block the request, let it proceed and handle 401 if it occurs
      }
    }

    return config;
  },
  (error) => {
    console.error("Request interceptor error:", error);
    return Promise.reject(error);
  }
);

// Response interceptor - handle 401 errors with improved logic
apiInstance.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as CustomAxiosRequestConfig;

    // Only handle 401 errors for non-auth endpoints
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes("/auth/refresh") &&
      !originalRequest.url?.includes("/auth/login")
    ) {
      originalRequest._retry = true;
      console.log("🔄 Received 401, attempting token refresh...");

      try {
        // Use the refresh queue to prevent race conditions
        await tokenRefreshQueue.addToQueue();
        console.log("✅ Token refreshed, retrying original request");
        return apiInstance(originalRequest);
      } catch (refreshError) {
        console.error("❌ Token refresh failed:", refreshError);

        // Clear auth data and redirect to login
        if (typeof window !== "undefined") {
          // Clear auth storage
          localStorage.removeItem("auth-storage");
          localStorage.removeItem("selectedUserType");

          // Clear cookies
          document.cookie =
            "accessToken=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
          document.cookie =
            "refreshToken=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";

          // Redirect to select user type
          window.location.href = "/select-user-type";
        }

        return Promise.reject(error);
      }
    }

    // Handle network errors
    if (!error.response) {
      console.error("🌐 Network error:", error.message);
      // You could implement retry logic here for network failures
    }

    return Promise.reject(error);
  }
);

/**
 * Get access token from cookies (client-side only)
 */
function getAccessTokenFromCookies(): string | null {
  if (typeof document === "undefined") return null;

  const cookies = document.cookie.split(";");
  for (const cookie of cookies) {
    const [name, value] = cookie.trim().split("=");
    if (name === "accessToken") {
      return value;
    }
  }
  return null;
}
