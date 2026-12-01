const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email) {
  const trimmed = (email || "").trim();
  if (!trimmed) return "Email address is required.";
  if (!EMAIL_REGEX.test(trimmed)) return "Enter a valid email address.";
  return null;
}

export function validateFullName(name) {
  const trimmed = (name || "").trim();
  if (!trimmed) return "Full name is required.";
  if (trimmed.length < 2) return "Full name must be at least 2 characters.";
  if (trimmed.length > 120) return "Full name must be 120 characters or fewer.";
  return null;
}

export function validatePassword(password, { isSignUp = false } = {}) {
  if (!password) return "Password is required.";
  if (isSignUp && password.length < 6) {
    return "Password must be at least 6 characters.";
  }
  return null;
}

export function validateConfirmPassword(password, confirmPassword) {
  if (!confirmPassword) return "Please confirm your password.";
  if (password !== confirmPassword) return "Passwords do not match.";
  return null;
}

export function mapAuthErrorMessage(error) {
  const raw = (error?.message || "").toLowerCase();
  if (raw.includes("invalid login credentials")) {
    return "Invalid email or password. Please check your credentials.";
  }
  if (raw.includes("email not confirmed")) {
    return "Please confirm your email address before signing in.";
  }
  if (raw.includes("user already registered")) {
    return "An account with this email already exists. Try signing in.";
  }
  if (raw.includes("network") || raw.includes("fetch")) {
    return "Network error. Check your internet connection and try again.";
  }
  return error?.message || "Something went wrong. Please try again.";
}
