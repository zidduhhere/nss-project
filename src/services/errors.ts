export type ServiceErrorCode =
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "DUPLICATE"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "DATABASE_ERROR"
  | "STORAGE_ERROR"
  | "UNKNOWN";

/**
 * Specific codes for authentication / login errors.
 * These are surfaced to the UI so each failure shows a distinct message.
 */
export type AuthErrorCode =
  | "INVALID_CREDENTIALS"   // wrong password
  | "USER_NOT_FOUND"        // email not registered
  | "EMAIL_NOT_CONFIRMED"   // account awaiting email verification
  | "ACCOUNT_DISABLED"      // account banned / deactivated by admin
  | "RATE_LIMITED"          // too many attempts
  | "NETWORK_ERROR"         // connectivity issue
  | "ROLE_NOT_ASSIGNED"     // authenticated but no profile/role row
  | "AUTH_UNKNOWN";         // fallback

export class AuthLoginError extends Error {
  code: AuthErrorCode;
  hint?: string;

  constructor(message: string, code: AuthErrorCode, hint?: string) {
    super(message);
    this.name = "AuthLoginError";
    this.code = code;
    this.hint = hint;
  }
}

/**
 * Convert a raw Supabase AuthError into a typed AuthLoginError.
 * Supabase uses the `message` field (sometimes `status`) to communicate
 * the failure reason — there is no stable numeric code for auth errors.
 */
export function parseSupabaseAuthError(
  error: { message?: string; status?: number } | null
): AuthLoginError {
  const msg = (error?.message ?? "").toLowerCase();
  const status = error?.status ?? 0;

  if (msg.includes("invalid login credentials") || msg.includes("invalid credentials")) {
    return new AuthLoginError(
      "Incorrect email or password.",
      "INVALID_CREDENTIALS",
      "Double-check your credentials and try again."
    );
  }
  if (msg.includes("email not confirmed") || msg.includes("email_not_confirmed")) {
    return new AuthLoginError(
      "Email not verified.",
      "EMAIL_NOT_CONFIRMED",
      "Check your inbox for a verification link."
    );
  }
  if (msg.includes("user not found") || msg.includes("no user")) {
    return new AuthLoginError(
      "No account found with that email.",
      "USER_NOT_FOUND",
      "Register first or check for typos in your email."
    );
  }
  if (msg.includes("banned") || msg.includes("disabled") || msg.includes("deactivated")) {
    return new AuthLoginError(
      "Your account has been disabled.",
      "ACCOUNT_DISABLED",
      "Contact the NSS admin for assistance."
    );
  }
  if (status === 429 || msg.includes("too many") || msg.includes("rate limit")) {
    return new AuthLoginError(
      "Too many login attempts.",
      "RATE_LIMITED",
      "Please wait a few minutes before trying again."
    );
  }
  if (msg.includes("network") || msg.includes("fetch") || msg.includes("failed to fetch")) {
    return new AuthLoginError(
      "Network error. Could not reach the server.",
      "NETWORK_ERROR",
      "Check your internet connection and try again."
    );
  }
  return new AuthLoginError(
    error?.message || "Authentication failed.",
    "AUTH_UNKNOWN",
    "Please try again or contact support."
  );
}

export class ServiceError extends Error {
  code: ServiceErrorCode;
  details?: Record<string, unknown>;

  constructor(
    message: string,
    code: ServiceErrorCode = "UNKNOWN",
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "ServiceError";
    this.code = code;
    this.details = details;
  }
}

/**
 * Map a Supabase error to a ServiceError.
 * Keeps all service error handling consistent.
 */
export function handleSupabaseError(
  error: { code?: string; message?: string },
  fallbackMessage: string
): never {
  // PGRST116 = PostgREST "no rows returned" for .single()
  if (error.code === "PGRST116") {
    throw new ServiceError(fallbackMessage, "NOT_FOUND");
  }
  // 23505 = unique_violation
  if (error.code === "23505") {
    throw new ServiceError(
      error.message || "Duplicate record",
      "DUPLICATE",
      { pgCode: error.code }
    );
  }
  // 42501 = insufficient_privilege
  if (error.code === "42501") {
    throw new ServiceError("Permission denied", "FORBIDDEN");
  }
  throw new ServiceError(
    error.message || fallbackMessage,
    "DATABASE_ERROR",
    { pgCode: error.code }
  );
}
