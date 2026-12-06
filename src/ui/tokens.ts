/**
 * Design tokens. Placeholder brand until naming is settled: the rebrand is a
 * change to this file and strings.ts only. Screens never use raw values.
 */

export const palette = {
  ocean: '#5BA3C7',
  oceanSoft: '#7FB9D4',
  ink: '#1A2B33',
  white: '#FFFFFF',
  mist: '#EEF4F7',
  slate: '#5E7380',
} as const;

export const color = {
  light: {
    background: palette.white,
    surface: palette.mist,
    text: palette.ink,
    textMuted: palette.slate,
    accent: palette.ocean,
    accentSoft: palette.oceanSoft,
    onAccent: palette.white,
    border: '#D5E2E9',
  },
  dark: {
    background: '#0F1A20',
    surface: '#17252D',
    text: '#E8F0F4',
    textMuted: '#93A7B2',
    accent: palette.ocean,
    accentSoft: palette.oceanSoft,
    onAccent: palette.white,
    border: '#26363F',
  },
} as const;

export type Scheme = keyof typeof color;
export type ColorToken = keyof (typeof color)['light'];

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

export const radius = { sm: 8, md: 12, lg: 20, pill: 999 } as const;

export const type = {
  display: { fontSize: 56, lineHeight: 64, fontWeight: '600' },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '600' },
  body: { fontSize: 17, lineHeight: 24, fontWeight: '400' },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '500' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
} as const;

export type TypeToken = keyof typeof type;

/** Interaction timings (ms). The log-urge sequence reads from here. */
export const motion = {
  holdToLog: 1500,
  bloomIn: 700,
  bloomDwell: 1500,
  bloomOut: 600,
  /** How long the intensity scale waits for a tap before fading out. */
  intensityWindow: 4000,
  fade: 250,
} as const;
