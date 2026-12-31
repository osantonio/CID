export function isExpectedOrigin(
  originHeader: string | null,
  expectedOrigin: string,
): boolean {
  if (!originHeader) {
    return false;
  }
  const trimmed = originHeader.trim();
  if (!trimmed || trimmed.toLowerCase() === "null") {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    return parsed.origin === expectedOrigin;
  } catch {
    return false;
  }
}
