/**
 * All user-facing copy lives here. Written fresh for this app: no wording is
 * borrowed from outside sources. Tone: calm, plain, second person, no
 * exclamation marks, no clinical or shame words.
 */

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** "45 min", "3 h 20 min", "2 d 4 h". Never shows zero minutes. */
export function formatDuration(minutes: number): string {
  const total = Math.max(1, Math.round(minutes));
  if (total < 60) return `${total} min`;
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const mins = total % 60;
  if (days > 0) return hours > 0 ? `${days} d ${hours} h` : `${days} d`;
  return mins > 0 ? `${hours} h ${mins} min` : `${hours} h`;
}

export const strings = {
  appName: 'No.', // placeholder until branding is settled

  tabs: {
    home: 'Home',
    journey: 'Journey',
    profile: 'Profile',
  },

  breathe: {
    button: 'Breathe',
    hint: 'hold to breathe',
    hintAbort: 'hold until the screen is full',
    captions: {
      inhale1: 'Deep inhale through nose',
      inhale2: 'One more sip of air',
      exhale: 'Slow exhale through mouth',
    },
    /** Screen readers can't time a hold: a double tap runs the whole breath. */
    a11yLabel: 'Breathe',
    a11yHint: 'Runs one guided breath and counts the urge',
    processed: (n: number) => `${n} ${plural(n, 'urge processed', 'urges processed')}`,
  },

  intensity: {
    prompt: 'How strong was that one?',
    low: 'Mild',
    high: 'Intense',
    skip: 'Skip',
  },

  slip: {
    link: 'I slipped',
    title: "It's logged as information, nothing more.",
    notePlaceholder: 'Anything worth remembering? (optional)',
    confirm: 'Log it',
    cancel: 'Not now',
  },

  grounded: {
    pill: "I'm grounded",
    backIn: (minutes: number) => `Back in ${formatDuration(minutes)}.`,
  },

  journey: {
    lifetime: (n: number) => plural(n, 'urge processed', 'urges processed'),
    lifetimeEmpty: 'Your first hold starts the count.',
    chartsEmpty: 'A line appears here after a couple of weeks.',
  },

  profile: {
    dataTitle: 'Your data',
    aboutTitle: 'About',
    aboutHow:
      'Hold Breathe whenever an urge shows up. Each breath you finish is counted, and a quick rating afterwards shows how strong urges are over time. If you slip, log it and tap "I\'m grounded" when you\'re back. The time in between is your recovery time, and watching it shrink is the point.',
    noStreaks:
      'There are no streaks here. Every urge you ride out counts forever, and a slip never erases one.',
    version: (v: string) => `Version ${v}`,
  },

  sync: {
    idle: 'Everything is saved.',
    syncing: 'Syncing…',
    pending: 'Saved on this device. Syncing soon.',
    offline: 'Offline. Everything is saved on this device.',
    error: "Couldn't sync just now. Everything is saved and will try again.",
  },

  /** Rotates by local date. Original lines. */
  quotes: [
    "An urge is a wave. You don't have to stop it to stay standing.",
    'Noticing is already a choice.',
    'Every urge you let pass is proof you can.',
    'Strong feelings are loud, not in charge.',
    'Breathe first. Decide after.',
    "You've outlasted every urge you've ever had.",
    'Slow is still moving.',
    'A slip is a data point, not a verdict.',
    'The pull fades faster when you watch it.',
    'Today counts on its own.',
    'You are more than the loudest thought in the room.',
    'Small pauses add up to a different life.',
    "Come back to the breath. It's always here.",
    'Ten minutes from now this will feel different.',
  ],
} as const;
