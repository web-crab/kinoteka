/** The season chosen in a series' window, in its address: `/tv/1399?season=2`. */
export interface SeasonSearch {
  season?: number;
}

const isNumber = (raw: unknown): raw is number =>
  typeof raw === 'number' && Number.isInteger(raw) && raw > 0;

/** The window's part of a parsed address: a whole number above zero, or nothing. */
export function readSeason(raw: Record<string, unknown>): SeasonSearch {
  return isNumber(raw.season) ? { season: raw.season } : {};
}

/** The season of the address, when the series has it; null otherwise: none is chosen. */
export function pickSeason(
  raw: unknown,
  seasons: readonly { n: number }[],
): number | null {
  return isNumber(raw) && seasons.some((s) => s.n === raw) ? raw : null;
}
