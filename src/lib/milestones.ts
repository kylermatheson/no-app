export const MILESTONES = [1, 10, 50, 100, 500, 1000, 10000] as const;

export function isMilestone(lifetime: number): boolean {
  return (MILESTONES as readonly number[]).includes(lifetime);
}

export function milestoneHeadline(n: number): string {
  if (n === 1) return "Your first No.";
  return `${n.toLocaleString()} Nos. Every one of them yours.`;
}
