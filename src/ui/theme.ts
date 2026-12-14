import { color } from './tokens';

/**
 * Current color set. Light only for now: dark mode is on hold in the spec,
 * and the dark set in tokens.ts makes it a swap later.
 */
export function useColors() {
  return color.light;
}

/** The tab bar's look, shared by the tab layout and Home (which hides it during a breath). */
export function tabBarStyle(c: ReturnType<typeof useColors>) {
  return { backgroundColor: c.background, borderTopColor: c.border };
}
