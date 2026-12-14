import { useColorScheme } from 'react-native';

import { color, type Scheme } from './tokens';

/** Current color set, following the system light/dark setting. */
export function useColors() {
  const scheme: Scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return color[scheme];
}
