export class ValidationError extends Error {}

/** Scores (urge intensity, life rating) are whole numbers from 1 to 10. */
export function assertScore(n: number, label: string) {
  if (!Number.isInteger(n) || n < 1 || n > 10) {
    throw new ValidationError(`${label} must be a whole number from 1 to 10, got ${n}`);
  }
}
