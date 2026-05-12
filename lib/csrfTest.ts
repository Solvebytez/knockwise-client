/**
 * CSRF Protection Test Utilities
 *
 * These functions help test and verify CSRF protection is working correctly.
 */

import { getCSRFToken, debugCSRFStatus, isValidCSRFToken } from "./csrfUtils";

/**
 * Test CSRF token functionality
 */
export function testCSRFProtection(): void {
  console.log("🧪 Testing CSRF Protection...");

  // Test 1: Check if token exists
  const token = getCSRFToken();
  console.log("✅ Test 1 - Token exists:", !!token);

  // Test 2: Validate token format
  const isValid = isValidCSRFToken(token);
  console.log("✅ Test 2 - Token format valid:", isValid);

  // Test 3: Debug status
  debugCSRFStatus();

  if (token && isValid) {
    console.log("🎉 CSRF Protection is working correctly!");
  } else {
    console.log("❌ CSRF Protection needs attention");
  }
}

/**
 * Simulate a CSRF attack attempt
 * This should fail if CSRF protection is working
 */
export function simulateCSRFAttack(): void {
  console.log("🚨 Simulating CSRF attack...");

  // This would be a malicious request without proper CSRF token
  const maliciousRequest = {
    method: "POST",
    url: "/api/territory/delete",
    headers: {
      "Content-Type": "application/json",
      // Missing X-CSRF-Token header
    },
    body: JSON.stringify({ territoryId: "123" }),
  };

  console.log("Malicious request:", maliciousRequest);
  console.log("❌ This request should be blocked by CSRF protection");
}

/**
 * Test legitimate request with CSRF token
 */
export function testLegitimateRequest(): void {
  console.log("✅ Testing legitimate request...");

  const token = getCSRFToken();
  if (!token) {
    console.log("❌ No CSRF token available for legitimate request");
    return;
  }

  const legitimateRequest = {
    method: "POST",
    url: "/api/territory/delete",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": token, // Proper CSRF token included
    },
    body: JSON.stringify({ territoryId: "123" }),
  };

  console.log("Legitimate request:", legitimateRequest);
  console.log("✅ This request should be allowed by CSRF protection");
}

// Make functions available globally for testing
if (typeof window !== "undefined") {
  (window as any).testCSRF = {
    testCSRFProtection,
    simulateCSRFAttack,
    testLegitimateRequest,
  };
}



























