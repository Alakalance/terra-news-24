/**
 * Kept for API compatibility with the admin components inherited from
 * Elaka Lens. Terra News 24 is English-only, so digits are never
 * converted in the UI; this simply returns the input as a string.
 */
export function toBengaliDigits(input: string | number): string {
  return String(input);
}
