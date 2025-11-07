"use client";

import { useEffect, useRef } from "react";
import { useAuthStore } from "@/store/userStore";

export function AuthInitializer() {
  const { user, isLoading, resetLoadingState, fetchUser } = useAuthStore();
  const hasInitialized = useRef(false);
  const fetchAttempted = useRef(false);

  useEffect(() => {
    // Only run once per component mount
    if (hasInitialized.current) return;
    hasInitialized.current = true;

    // Skip initialization on certain pages
    if (typeof window !== "undefined") {
      const currentPath = window.location.pathname;
      const skipPages = ["/select-user-type", "/login", "/register"];

      if (skipPages.includes(currentPath)) {
        console.log(
          `AuthInitializer: Skipping initialization on ${currentPath}`
        );
        return;
      }
    }

    console.log("AuthInitializer: Starting initialization...", {
      user,
      isLoading,
    });

    // If we already have user data, we're not loading
    if (user && user.name) {
      console.log(
        "AuthInitializer: User already exists, setting loading to false"
      );
      resetLoadingState();
      return;
    }

    // Always try to fetch user data if we don't have it but have cookies
    if (!user && !fetchAttempted.current) {
      fetchAttempted.current = true;

      if (typeof document !== "undefined") {
        const hasAccessToken = document.cookie.includes("accessToken=");
        const hasRefreshToken = document.cookie.includes("refreshToken=");

        console.log("AuthInitializer: Cookie check:", {
          cookies: document.cookie,
          hasAccessToken,
          hasRefreshToken,
        });

        if (hasAccessToken || hasRefreshToken) {
          console.log(
            "AuthInitializer: Found auth cookies, fetching user data"
          );
          console.log("AuthInitializer: Calling fetchUser...");
          fetchUser()
            .then((user) => {
              console.log("AuthInitializer: fetchUser succeeded:", user);
            })
            .catch((error) => {
              console.error("AuthInitializer: Failed to fetch user:", error);
              console.error(
                "AuthInitializer: Error details:",
                error.response?.data
              );
              resetLoadingState();
              // Redirect to select user type when fetch fails
              if (typeof window !== "undefined") {
                setTimeout(() => {
                  window.location.href = "/select-user-type";
                }, 100);
              }
            });
        } else {
          console.log(
            "AuthInitializer: No auth cookies found, redirecting to select user type"
          );
          resetLoadingState();
          // Redirect to select user type when no auth cookies
          if (typeof window !== "undefined") {
            setTimeout(() => {
              window.location.href = "/select-user-type";
            }, 100);
          }
        }
      } else {
        console.log("AuthInitializer: Server side, setting loading to false");
        resetLoadingState();
      }
    } else if (!user && fetchAttempted.current) {
      console.log(
        "AuthInitializer: Already attempted fetch, redirecting to select user type"
      );
      resetLoadingState();
      // Redirect to select user type when no user after fetch attempt
      if (typeof window !== "undefined") {
        setTimeout(() => {
          window.location.href = "/select-user-type";
        }, 100);
      }
    }
  }, []); // Empty dependency array to run only once

  return null; // This component doesn't render anything
}
