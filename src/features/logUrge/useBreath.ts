import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';

import { repo } from '../../data';
import { createBreathSequence, idleState } from './sequence';

// Haptics are a nice-to-have: never let a failure (e.g. web) surface.
const ignore = () => {};

/**
 * Binds the breath state machine to React and the data layer.
 * `onDone` runs when the whole breath has played, with the logged urge id.
 * The machine is created once, so pass a stable callback.
 */
export function useBreath(onDone: (urgeId: string) => void) {
  const [state, setState] = useState(idleState);
  const [seq] = useState(() =>
    createBreathSequence({
      logUrge: repo.logUrge,
      onLogged: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(ignore),
      onDone,
      onChange: setState,
    }),
  );

  useEffect(() => () => seq.dispose(), [seq]);

  const [actions] = useState(() => ({
    press: () => {
      seq.press();
    },
    release: () => seq.release(),
    /** Screen readers: one activation runs the whole breath. */
    activate: () => {
      seq.press({ locked: true });
    },
  }));

  return { ...state, ...actions };
}
