import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Enhanced throttling and caching for middleware
const lastRefreshTime = new Map<string, number>();
const tokenCache = new Map<string, { data: any; expires: number }>();
const REFRESH_THROTTLE_MS = 30000; // 30 seconds (increased to prevent loops)
const TOKEN_CACHE_MS = 60000; // 60 seconds cache (increased)
const MAX_CACHE_SIZE = 100;

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip middleware for static assets and API routes
  if (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/api/") ||
    pathname.includes(".") ||
    pathname.startsWith("/favicon")
  ) {
    return NextResponse.next();
  }

  const refreshToken = request.cookies.get("refreshToken")?.value;
  const accessToken = request.cookies.get("accessToken")?.value;

  console.log("🔍 Middleware Debug:");
  console.log("  pathname:", pathname);
  console.log("  accessToken:", accessToken ? "✅ Present" : "❌ Missing");
  console.log("  refreshToken:", refreshToken ? "✅ Present" : "❌ Missing");
  console.log(
    "  All cookies:",
    request.cookies
      .getAll()
      .map((c) => `${c.name}=${c.value.substring(0, 20)}...`)
  );

  // Define protected routes that require authentication
  const protectedRoutes = [
    "/dashboard",
    "/territory-map",
    "/routes",
    "/route-planner",
    "/create-team",
    "/create-and-assign-zone",
    "/territory-management",
    "/agent",
    "/knockmap",
    "/my-territories",
    "/street",
    "/knockform",
  ];
  const authRoutes = ["/login", "/select-user-type", "/forgot-password"];

  // 1. Handle protected routes
  if (protectedRoutes.some((route) => pathname.startsWith(route))) {
    console.log("🛡️ Protected route detected, checking authentication...");

    if (!refreshToken) {
      console.log("❌ No refresh token found, redirecting to select user type");
      const response = NextResponse.redirect(
        new URL("/select-user-type", request.url)
      );
      response.cookies.delete("accessToken");
      response.cookies.delete("refreshToken");
      response.cookies.delete("csrf-token");
      response.headers.set("x-clear-auth", "true");
      return response;
    }

    try {
      // Check cache first - try multiple keys for compatibility
      const cacheKey = refreshToken as string;
      let cachedData = tokenCache.get(cacheKey);
      const now = Date.now();

      // If not found by refreshToken, try to find by any cache entry (fallback)
      if (!cachedData || cachedData.expires <= now) {
        // Try to find valid cache entry by checking all entries
        for (const [key, value] of tokenCache.entries()) {
          if (value.expires > now && value.data?.data?.user?.role) {
            cachedData = value;
            break;
          }
        }
      }

      if (cachedData && cachedData.expires > now) {
        console.log("✅ Using cached token data");
        // refreshData structure: { success, data: { user: { role, name } } }
        const userRole = cachedData.data?.data?.user?.role;
        const userName = cachedData.data?.data?.user?.name;

        // Proceed with cached data only if we have valid user data
        if (userRole && userName) {
          return handleRoleBasedRedirect(userRole, pathname, request);
        } else {
          console.log("❌ Invalid cached data, will refresh token instead");
          // Don't redirect immediately, let it refresh the token
        }
      }

      // Throttle refresh calls to prevent excessive requests
      const lastRefresh = refreshToken
        ? lastRefreshTime.get(refreshToken as string) ?? 0
        : 0;
      const timeSinceLastRefresh = now - lastRefresh;

      if (timeSinceLastRefresh < REFRESH_THROTTLE_MS) {
        console.log("⏱️ Refresh throttled, using cached data or skipping...");
        if (cachedData) {
          // refreshData structure: { success, data: { user: { role, name } } }
          const userRole = cachedData.data?.data?.user?.role;
          const userName = cachedData.data?.data?.user?.name;
          if (userRole && userName) {
            return handleRoleBasedRedirect(userRole, pathname, request);
          } else {
            console.log(
              "❌ Invalid throttled cached data, clearing cookies and redirecting to login"
            );
            // Invalid cache during throttle = auth failure, clear everything and redirect
            const response = NextResponse.redirect(
              new URL("/select-user-type", request.url)
            );
            response.cookies.delete("refreshToken");
            response.cookies.delete("accessToken");
            response.cookies.delete("csrf-token");
            response.headers.set("x-clear-auth", "true");
            // Clear cache entry
            tokenCache.delete(cacheKey);
            return response;
          }
        } else {
          console.log(
            "❌ No cached data during throttle, clearing cookies and redirecting to login"
          );
          // No cache during throttle = auth failure, clear everything and redirect
          const response = NextResponse.redirect(
            new URL("/select-user-type", request.url)
          );
          response.cookies.delete("refreshToken");
          response.cookies.delete("accessToken");
          response.cookies.delete("csrf-token");
          response.headers.set("x-clear-auth", "true");
          return response;
        }
      }

      lastRefreshTime.set(refreshToken as string, now);
      console.log("🔄 Attempting to refresh token and get user info...");

      // Refresh the token and get user info in one call
      const apiUrl =
        (process as any).env.NEXT_PUBLIC_API_URL ||
        "https://knockwise-backend.onrender.com/api";
      const refreshResponse = await fetch(`${apiUrl}/auth/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `refreshToken=${refreshToken}`,
        },
        credentials: "include",
      });

      if (!refreshResponse.ok) {
        console.log("❌ Token refresh failed:", refreshResponse.status);
        throw new Error("Token refresh failed");
      }

      console.log("✅ Token refresh successful");

      // Get user data from refresh response
      const refreshData = await refreshResponse.json();

      // Extract user ID for stable cache key (refreshToken can change)
      const userId = refreshData.data?.user?._id;
      const userRole = refreshData.data?.user?.role;
      const userName = refreshData.data?.user?.name;

      // Use user ID as cache key instead of refreshToken (more stable)
      const stableCacheKey = userId || refreshToken;

      // Create response with cookies from backend
      const response = NextResponse.next();

      // Forward cookies from backend to browser (accessToken and CSRF token)
      const setCookieHeader = refreshResponse.headers.get("set-cookie");
      if (setCookieHeader) {
        console.log("🍪 Setting cookies from backend:", setCookieHeader);
        response.headers.set("set-cookie", setCookieHeader);
      }

      // Cache the response data with stable key
      if (tokenCache.size >= MAX_CACHE_SIZE) {
        // Remove oldest entry
        const firstKey = tokenCache.keys().next().value;
        if (firstKey) {
          tokenCache.delete(firstKey);
        }
      }
      tokenCache.set(stableCacheKey, {
        data: refreshData,
        expires: now + TOKEN_CACHE_MS,
      });

      // Also update cache with refreshToken key for backward compatibility
      if (refreshToken && refreshToken !== stableCacheKey) {
        tokenCache.set(refreshToken, {
          data: refreshData,
          expires: now + TOKEN_CACHE_MS,
        });
      }

      console.log("👤 User role from refresh:", userRole);
      console.log("👤 User name from refresh:", userName);
      console.log("📍 Requested path:", pathname);

      // Check if we have valid user data
      if (userRole && userName) {
        // Check if we need to redirect or can proceed
        const redirectResponse = handleRoleBasedRedirect(
          userRole,
          pathname,
          request
        );

        // Forward cookies to response (both redirect and next)
        const setCookieHeader = refreshResponse.headers.get("set-cookie");
        if (setCookieHeader) {
          // Parse and set cookies properly
          const cookies = setCookieHeader
            .split(",")
            .map((cookie) => cookie.trim());
          cookies.forEach((cookie) => {
            const [nameValue] = cookie.split(";");
            const [name, value] = nameValue.split("=");
            if (name && value) {
              redirectResponse.cookies.set(name.trim(), value.trim(), {
                httpOnly: cookie.includes("HttpOnly"),
                sameSite: cookie.includes("SameSite=Lax") ? "lax" : "strict",
                secure: cookie.includes("Secure"),
                path: "/",
              });
            }
          });
        }

        return redirectResponse;
      } else {
        console.log(
          "❌ Invalid user data in refresh response - missing role or name"
        );
        throw new Error("Invalid user data");
      }
    } catch (error) {
      console.error("💥 Middleware error:", error);
      const response = NextResponse.redirect(
        new URL("/select-user-type", request.url)
      );
      response.cookies.delete("refreshToken");
      response.cookies.delete("accessToken");
      response.cookies.delete("csrf-token");
      response.headers.set("x-clear-auth", "true");
      return response;
    }
  }

  // 2. Handle auth routes (redirect if already logged in)
  if (authRoutes.includes(pathname) && refreshToken) {
    console.log(
      "🔐 Auth route with refresh token, checking if user is logged in..."
    );
    try {
      const apiUrl =
        (process as any).env.NEXT_PUBLIC_API_URL ||
        "https://knockwise-backend.onrender.com/api";
      const response = await fetch(`${apiUrl}/auth/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `refreshToken=${refreshToken}`,
        },
        credentials: "include",
      });

      if (response.ok) {
        // Get user role from refresh response
        const refreshData = await response.json();
        const userRole = refreshData.data?.user?.role;

        console.log("✅ Valid refresh token, user role:", userRole);

        if (userRole) {
          // Redirect based on user role
          if (userRole === "AGENT") {
            console.log("🔄 Redirecting AGENT to /agent");
            return NextResponse.redirect(
              new URL("/agent", request.url)
            );
          } else {
            console.log("🔄 Redirecting ADMIN to /dashboard");
            return NextResponse.redirect(new URL("/dashboard", request.url));
          }
        }
      } else {
        console.log("❌ Refresh token invalid, staying on auth page");
      }
    } catch (error) {
      const response = NextResponse.next();
      response.cookies.delete("refreshToken");
      response.cookies.delete("accessToken");
      response.headers.set("x-clear-auth", "true");
      return response;
    }
  }

  return NextResponse.next();
}

/**
 * Helper function to handle role-based redirects
 */
function handleRoleBasedRedirect(
  userRole: string,
  pathname: string,
  request: NextRequest
): NextResponse {
  // Check route permissions based on user role
  if (userRole === "AGENT") {
    // Agent can only access agent routes
    const agentRoutes = [
      "/agent",
      "/knockmap",
      "/my-territories",
      "/create-my-zone",
      "/my-territory", // Allow agents to edit their own territories
      "/route-planner",
      "/street",
      "/knockform",
    ];
    if (!agentRoutes.some((route) => pathname.startsWith(route))) {
      console.log(`🚫 Access denied: AGENT cannot access ${pathname}`);
      return NextResponse.redirect(
        new URL("/agent", request.url)
      );
    }
    console.log("✅ AGENT access granted");
  } else if (userRole === "SUPERADMIN" || userRole === "SUBADMIN") {
    // Admin can only access admin routes
    const adminRoutes = [
      "/dashboard",
      "/territory-map",
      "/routes",
      "/create-team",
      "/create-and-assign-zone",
      "/territory-management",
    ];
    if (!adminRoutes.some((route) => pathname.startsWith(route))) {
      console.log(`🚫 Access denied: ${userRole} cannot access ${pathname}`);
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    console.log("✅ ADMIN access granted");
  }

  return NextResponse.next();
}
