import { create } from "zustand";
import { apiInstance } from "@/lib/apiInstance";
import { LogoutService } from "@/lib/logoutService";

export interface User {
  _id?: string;
  id?: string;
  name: string;
  email: string;
  role?: string;
  status?: string;
  teamId?: any;
  zoneId?: any;
  createdAt?: string;
  // ...other fields
}

interface AuthStore {
  user: User | null;
  setUser: (user: User | null) => void;
  fetchUser: () => Promise<void>; // For manual refreshes
  isLoading: boolean;
  logout: () => Promise<void>; // Made async
  clearAllAuthData: () => void;
  resetLoadingState: () => void; // Reset loading state if stuck
}

// Helper functions for localStorage
const saveToStorage = (user: User | null) => {
  if (typeof window !== "undefined") {
    try {
      const data = { user, timestamp: Date.now() };
      localStorage.setItem("auth-storage", JSON.stringify(data));
      console.log("User data saved to localStorage:", data);
    } catch (error) {
      console.error("Failed to save to localStorage:", error);
    }
  }
};

const loadFromStorage = (): User | null => {
  console.log("🔄 loadFromStorage called");
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("auth-storage");
      console.log("📦 Raw localStorage data:", stored);
      if (stored) {
        const data = JSON.parse(stored);
        console.log("📦 Parsed localStorage data:", data);

        // Handle both old Zustand persist format and new format
        if (data.state && data.state.user && data.state.user.name) {
          // Old Zustand persist format: {state: {user: {...}}, version: 0}
          console.log("✅ Found user in old format, migrating to new format");
          const user = data.state.user;
          // Migrate to new format
          saveToStorage(user);
          return user;
        } else if (data.user && data.user.name) {
          // New format: {user: {...}, timestamp: ...}
          console.log("✅ Found user in new format:", data.user);
          return data.user;
        } else if (data.user) {
          // User exists but might not have name, check if it's valid
          console.log("🔍 User data found but checking validity:", data.user);
          if (data.user._id || data.user.id) {
            console.log("✅ User data is valid, returning:", data.user);
            return data.user;
          } else {
            console.log("❌ User data is invalid, clearing localStorage");
            localStorage.removeItem("auth-storage");
          }
        } else {
          // Invalid or empty data, clear it
          console.log("❌ Invalid or empty localStorage data, clearing it");
          localStorage.removeItem("auth-storage");
        }
      } else {
        console.log("❌ No data in localStorage");
      }
    } catch (error) {
      console.error("❌ Failed to load from localStorage:", error);
      // Clear corrupted data
      localStorage.removeItem("auth-storage");
    }
  } else {
    console.log("❌ Server side, returning null");
  }
  return null;
};

// Initialize store with data from localStorage
const initializeStore = () => {
  console.log("🔄 initializeStore called");
  const user = loadFromStorage();
  console.log("📦 User loaded from storage:", user);
  const isLoading = !user;
  console.log("🔄 Setting isLoading to:", isLoading);
  return {
    user,
    isLoading, // If we have user data, we're not loading
  };
};

// Add a global function to clear localStorage for debugging
if (typeof window !== "undefined") {
  (window as any).clearAuthStorage = () => {
    localStorage.removeItem("auth-storage");
    localStorage.removeItem("selectedUserType");
    console.log("Cleared all auth storage");
    window.location.reload();
  };
}

export const useAuthStore = create<AuthStore>()((set, get) => {
  // Initialize with data from localStorage
  const initialState = initializeStore();

  // Client-side hydration effect
  if (typeof window !== "undefined") {
    // Run hydration after component mount
    setTimeout(() => {
      const currentState = get();
      if (currentState.isLoading && !currentState.user) {
        console.log("🔄 Client-side hydration: Loading user from localStorage");
        const user = loadFromStorage();
        if (user) {
          console.log("✅ Client-side hydration: User loaded:", user);
          set({ user, isLoading: false });
        } else {
          console.log(
            "❌ Client-side hydration: No user found, setting loading to false"
          );
          set({ isLoading: false });
        }
      }
    }, 0);
  }

  return {
    ...initialState,

    setUser: (user) => {
      console.log("setUser called with:", user);
      set({ user, isLoading: false });
      saveToStorage(user);
    },

    fetchUser: async () => {
      const currentState = get();

      // Prevent multiple calls if we already have user data
      if (currentState.user && currentState.user.name) {
        console.log("User already exists, skipping fetchUser");
        set({ isLoading: false });
        return;
      }

      // Prevent multiple simultaneous calls
      if (currentState.isLoading) {
        console.log("fetchUser already in progress, skipping");
        return;
      }

      console.log("Starting fetchUser...");
      set({ isLoading: true });

      try {
        // Add timeout to prevent hanging
        const timeoutPromise = new Promise((_, reject) => {
          setTimeout(() => reject(new Error("Request timeout")), 10000);
        });

        const response = (await Promise.race([
          apiInstance.get("/users/my-profile", {
            withCredentials: true,
            _skipTokenCheck: false, // Allow token check for this request
          }),
          timeoutPromise,
        ])) as any;

        console.log("fetchUser response status:", response.status);
        console.log("fetchUser response data:", response.data);

        // Handle 304 (Not Modified) responses
        if (response.status === 304) {
          console.log("304 response - using cached data");
          // For 304 responses, we need to get the user data from somewhere else
          // or make a fresh request without cache
          const freshResponse = await apiInstance.get("/users/my-profile", {
            withCredentials: true,
            headers: {
              "Cache-Control": "no-cache",
              Pragma: "no-cache",
            },
            _skipTokenCheck: false,
          });
          console.log("Fresh response data:", freshResponse.data);

          if (freshResponse.data.user && freshResponse.data.user.name) {
            set({ user: freshResponse.data.user, isLoading: false });
            saveToStorage(freshResponse.data.user);
          } else {
            console.log("Invalid user data in fresh response");
            set({ user: null, isLoading: false });
          }
        } else if (response.data.user && response.data.user.name) {
          set({ user: response.data.user, isLoading: false });
          saveToStorage(response.data.user);
        } else {
          console.log(
            "Invalid user data received, redirecting to select user type"
          );
          set({ user: null, isLoading: false });
          // Redirect to select user type if user data is invalid
          if (typeof window !== "undefined") {
            window.location.href = "/select-user-type";
          }
        }
      } catch (error: any) {
        console.log("fetchUser failed:", error);
        set({ user: null, isLoading: false });

        // Only redirect to select user type for authentication errors, not network errors
        if (error.response?.status === 401 || error.response?.status === 403) {
          if (typeof window !== "undefined") {
            window.location.href = "/select-user-type";
          }
        }

        throw error; // Let components handle errors
      }
    },

    logout: async () => {
      console.log("🔄 Store logout function called");
      console.log("🔄 Starting logout process...");
      set({ user: null, isLoading: false });
      saveToStorage(null);

      try {
        console.log("🔄 Calling LogoutService.logout()...");
        await LogoutService.logout();
        console.log("✅ Logout completed successfully");
      } catch (error) {
        console.error("❌ Logout failed:", error);
        // Fallback to force logout
        console.log("🔄 Falling back to force logout...");
        LogoutService.forceLogout();
      }
    },

    clearAllAuthData: () => {
      set({ user: null, isLoading: false });
      // Clear all auth-related localStorage
      if (typeof window !== "undefined") {
        localStorage.removeItem("auth-storage");
        localStorage.removeItem("selectedUserType");
        console.log("Cleared all auth data from localStorage");
      }
    },

    resetLoadingState: () => {
      console.log("Resetting loading state");
      set({ isLoading: false });
    },
  };
});
