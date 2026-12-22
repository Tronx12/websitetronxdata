const MOBILE_USER_AGENT_REGEX =
  /iPhone|iPod|Windows Phone|BlackBerry|BB10|Opera Mini|IEMobile|webOS|Mobile Safari|CriOS.*Mobile|FxiOS.*Mobile|Android.*Mobile|\bMobile\b/i;

/**
 * Detects whether a request or browser belongs to a mobile phone.
 * Works on both server (from request headers) and client (from navigator).
 */
export function isMobilePhoneUserAgent(
  userAgent?: string | null,
  secChUaMobile?: string | null
): boolean {
  if (secChUaMobile && secChUaMobile.trim() === "?1") {
    return true;
  }

  if (!userAgent) return false;
  return MOBILE_USER_AGENT_REGEX.test(userAgent);
}

/**
 * Client-side helper to detect mobile phone browsers.
 */
export function isMobilePhoneClient(): boolean {
  if (typeof navigator === "undefined") return false;

  const uaDataMobile = (navigator as Navigator & {
    userAgentData?: { mobile?: boolean };
  }).userAgentData?.mobile;

  if (uaDataMobile === true) return true;

  return isMobilePhoneUserAgent(navigator.userAgent);
}
