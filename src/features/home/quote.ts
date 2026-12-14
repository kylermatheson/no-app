import { strings } from '../../ui/strings';

/** Today's line, rotated by local calendar date so it changes at local midnight. */
export function dailyQuote(date: Date, quotes: readonly string[] = strings.quotes): string {
  const day = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000,
  );
  return quotes[((day % quotes.length) + quotes.length) % quotes.length]!;
}
