/**
 * All user-facing copy lives here. Written fresh for this app: no wording is
 * borrowed from outside sources.
 */
export const strings = {
  appName: 'No.', // placeholder until branding is settled

  home: {
    urgesHandled: (n: number) => (n === 1 ? 'urge handled' : 'urges handled'),
    holdHint: 'Hold when an urge passes through',
    slip: 'I slipped',
    grounded: "I'm grounded",
    lifeRatingEmpty: 'Rate your week to see how life is moving',
  },

  intensity: {
    prompt: 'How strong was it?',
    low: 'Mild',
    high: 'Intense',
  },

  sync: {
    pending: 'Saved on this phone. Syncing soon.',
    offline: 'Offline. Everything is saved on this phone.',
  },
} as const;
