// Brand palette shared with jeffbuttigieg.com and findtherightagent.mt
// (source: ../jeffbuttigieg-theme/theme.json). Change colours here only.

export const colors = {
  navy: '#14294B',
  navySoft: '#22375C',
  ink: '#16202E',
  muted: '#5A6472',
  terracotta: '#B84A31',
  terracottaDark: '#9C3D27',
  cream: '#F6F1E9',
  line: '#E6DED2',
  white: '#FFFFFF',
  peach: '#F0B9A6',
  mist: '#D7DCE4',
  // Not in the brand palette: used only for "good fit" signals.
  good: '#2F7D55',
} as const;

export const fonts = {
  display: 'Fraunces_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
} as const;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

/** Headline fonts grow less than body text when the phone's text size is large (as Apple's own apps do). */
export const DISPLAY_MAX_SCALE = 1.3;
/** The top bar has a fixed height, so its text grows only a little. */
export const HEADER_MAX_SCALE = 1.15;

export const radius = { sm: 8, md: 12, lg: 20, pill: 999 } as const;
