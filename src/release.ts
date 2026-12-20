/** URL level numbers are one-based; malformed values safely start at Stage 1. */
export function launchLevel(raw: string | null, count: number): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= count ? n - 1 : 0;
}
