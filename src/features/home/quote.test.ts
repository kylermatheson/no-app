import { dailyQuote } from './quote';

const quotes = ['a', 'b', 'c'];

describe('dailyQuote', () => {
  it('is the same all day, local time', () => {
    expect(dailyQuote(new Date(2026, 11, 13, 0, 1), quotes)).toBe(
      dailyQuote(new Date(2026, 11, 13, 23, 59), quotes),
    );
  });

  it('moves to the next line each day and wraps', () => {
    const days = [13, 14, 15, 16].map((d) => dailyQuote(new Date(2026, 11, d, 12), quotes));
    expect(new Set(days.slice(0, 3)).size).toBe(3);
    expect(days[3]).toBe(days[0]);
  });
});
