// Generated file, do not edit by hand.
// Source: packages/tokens/tokens.json. Regenerate with: npm run build --workspace @hackathon/tokens

export const themeIds = ['light', 'dark', 'contrast-light', 'contrast-dark'] as const;
export type ThemeId = (typeof themeIds)[number];

export type ColorName =
  | 'surface-page'
  | 'surface-card'
  | 'surface-sunken'
  | 'ink'
  | 'ink-muted'
  | 'line'
  | 'line-strong'
  | 'primary'
  | 'on-primary'
  | 'primary-ink'
  | 'primary-hover'
  | 'forest'
  | 'on-forest'
  | 'gold'
  | 'gold-ink'
  | 'dusk'
  | 'error'
  | 'on-error'
  | 'focus'
  | 'period-morning-page'
  | 'period-morning-line'
  | 'period-morning-accent'
  | 'period-morning-band'
  | 'period-morning-band-ink'
  | 'period-afternoon-page'
  | 'period-afternoon-line'
  | 'period-afternoon-accent'
  | 'period-afternoon-band'
  | 'period-afternoon-band-ink'
  | 'period-evening-page'
  | 'period-evening-line'
  | 'period-evening-accent'
  | 'period-evening-band'
  | 'period-evening-band-ink'
  | 'period-night-page'
  | 'period-night-line'
  | 'period-night-accent'
  | 'period-night-band'
  | 'period-night-band-ink'
  | 'map-fog-day'
  | 'map-fog-night'
  | 'category-home-surface'
  | 'category-home-ink'
  | 'category-school-surface'
  | 'category-school-ink'
  | 'category-self_care-surface'
  | 'category-self_care-ink'
  | 'category-family-surface'
  | 'category-family-ink'
  | 'category-leisure-surface'
  | 'category-leisure-ink'
  | 'dusk-ink'
  | 'forest-surface'
  | 'gold-surface'
  | 'dusk-surface'
  | 'error-surface'
  | 'danger-hover'
  | 'scrim'
  | 'avatar-terracotta'
  | 'on-avatar-terracotta'
  | 'avatar-forest'
  | 'on-avatar-forest'
  | 'avatar-gold'
  | 'on-avatar-gold'
  | 'avatar-dusk'
  | 'on-avatar-dusk'
  | 'avatar-plum'
  | 'on-avatar-plum'
  | 'avatar-teal'
  | 'on-avatar-teal'
  | 'avatar-rose'
  | 'on-avatar-rose'
  | 'avatar-slate'
  | 'on-avatar-slate';

export const colors: Record<ThemeId, Record<ColorName, string>> = {
  'light': {
    'surface-page': '#f6eedc',
    'surface-card': '#ffffff',
    'surface-sunken': '#efe3c8',
    'ink': '#3b2a1a',
    'ink-muted': '#6b5640',
    'line': '#d8c7a4',
    'line-strong': '#8c7556',
    'primary': '#b4532a',
    'on-primary': '#ffffff',
    'primary-ink': '#8e3f1e',
    'primary-hover': '#8e3f1e',
    'forest': '#2f6b4f',
    'on-forest': '#ffffff',
    'gold': '#a6781a',
    'gold-ink': '#80570f',
    'dusk': '#5b6fa8',
    'error': '#9b2c1f',
    'on-error': '#ffffff',
    'focus': '#1f5e8c',
    'period-morning-page': '#f3f9ff',
    'period-morning-line': '#d6e8f7',
    'period-morning-accent': '#3f8fd0',
    'period-morning-band': '#e3f2ff',
    'period-morning-band-ink': '#1d5f8f',
    'period-afternoon-page': '#fff8e0',
    'period-afternoon-line': '#f0dc9c',
    'period-afternoon-accent': '#b8820f',
    'period-afternoon-band': '#fff0bf',
    'period-afternoon-band-ink': '#6e4a05',
    'period-evening-page': '#fff1ef',
    'period-evening-line': '#f4cfc9',
    'period-evening-accent': '#e0674d',
    'period-evening-band': '#ffe1da',
    'period-evening-band-ink': '#8f3420',
    'period-night-page': '#f4f2ff',
    'period-night-line': '#dcd8f5',
    'period-night-accent': '#6a5fd0',
    'period-night-band': '#ebe8ff',
    'period-night-band-ink': '#3f3596',
    'map-fog-day': '#fbf7ee',
    'map-fog-night': '#5d6488',
    'category-home-surface': '#e3f4e8',
    'category-home-ink': '#2f7a4f',
    'category-school-surface': '#e4ecff',
    'category-school-ink': '#3559b5',
    'category-self_care-surface': '#f1e7fb',
    'category-self_care-ink': '#7a4fb0',
    'category-family-surface': '#fde7e3',
    'category-family-ink': '#b5452f',
    'category-leisure-surface': '#fff3cc',
    'category-leisure-ink': '#8a6200',
    'dusk-ink': '#2c3d78',
    'forest-surface': '#e3efe6',
    'gold-surface': '#f7ecd2',
    'dusk-surface': '#e8ecf7',
    'error-surface': '#f7e1dc',
    'danger-hover': '#f7e1dc',
    'scrim': 'rgba(43, 33, 24, 0.5)',
    'avatar-terracotta': '#a4482a',
    'on-avatar-terracotta': '#ffffff',
    'avatar-forest': '#2f6b4f',
    'on-avatar-forest': '#ffffff',
    'avatar-gold': '#85600f',
    'on-avatar-gold': '#ffffff',
    'avatar-dusk': '#4a5d96',
    'on-avatar-dusk': '#ffffff',
    'avatar-plum': '#7a4a7e',
    'on-avatar-plum': '#ffffff',
    'avatar-teal': '#1f6670',
    'on-avatar-teal': '#ffffff',
    'avatar-rose': '#a33d5c',
    'on-avatar-rose': '#ffffff',
    'avatar-slate': '#5a5f6e',
    'on-avatar-slate': '#ffffff',
  },
  'dark': {
    'surface-page': '#151b30',
    'surface-card': '#20284a',
    'surface-sunken': '#2b3460',
    'ink': '#f3e9d2',
    'ink-muted': '#c3bfd6',
    'line': '#38416c',
    'line-strong': '#8790bb',
    'primary': '#e0855c',
    'on-primary': '#1a1420',
    'primary-ink': '#f0a07c',
    'primary-hover': '#f0a07c',
    'forest': '#7cc7a0',
    'on-forest': '#151b30',
    'gold': '#e8c276',
    'gold-ink': '#e8c276',
    'dusk': '#b9c8ff',
    'error': '#ff9a88',
    'on-error': '#1a1420',
    'focus': '#9cc8f2',
    'period-morning-page': '#151b30',
    'period-morning-line': '#38416c',
    'period-morning-accent': '#9c8cf0',
    'period-morning-band': '#2b2a5e',
    'period-morning-band-ink': '#ddd6ff',
    'period-afternoon-page': '#151b30',
    'period-afternoon-line': '#38416c',
    'period-afternoon-accent': '#9c8cf0',
    'period-afternoon-band': '#2b2a5e',
    'period-afternoon-band-ink': '#ddd6ff',
    'period-evening-page': '#151b30',
    'period-evening-line': '#38416c',
    'period-evening-accent': '#9c8cf0',
    'period-evening-band': '#2b2a5e',
    'period-evening-band-ink': '#ddd6ff',
    'period-night-page': '#151b30',
    'period-night-line': '#38416c',
    'period-night-accent': '#9c8cf0',
    'period-night-band': '#2b2a5e',
    'period-night-band-ink': '#ddd6ff',
    'map-fog-day': '#fbf7ee',
    'map-fog-night': '#5d6488',
    'category-home-surface': '#1f3d33',
    'category-home-ink': '#8fe0b5',
    'category-school-surface': '#25305e',
    'category-school-ink': '#b9c8ff',
    'category-self_care-surface': '#3a2f5c',
    'category-self_care-ink': '#d6b8ff',
    'category-family-surface': '#3d2626',
    'category-family-ink': '#ffb3a3',
    'category-leisure-surface': '#3a3320',
    'category-leisure-ink': '#ffd27a',
    'dusk-ink': '#b9c8ff',
    'forest-surface': '#1e3a33',
    'gold-surface': '#3a3320',
    'dusk-surface': '#262f55',
    'error-surface': '#3d1f24',
    'danger-hover': '#3d1f24',
    'scrim': 'rgba(5, 8, 20, 0.7)',
    'avatar-terracotta': '#e0855c',
    'on-avatar-terracotta': '#151b30',
    'avatar-forest': '#7cc7a0',
    'on-avatar-forest': '#151b30',
    'avatar-gold': '#e8c276',
    'on-avatar-gold': '#151b30',
    'avatar-dusk': '#b9c8ff',
    'on-avatar-dusk': '#151b30',
    'avatar-plum': '#d6a8dc',
    'on-avatar-plum': '#151b30',
    'avatar-teal': '#7fcfd6',
    'on-avatar-teal': '#151b30',
    'avatar-rose': '#f2a0b8',
    'on-avatar-rose': '#151b30',
    'avatar-slate': '#b8bccb',
    'on-avatar-slate': '#151b30',
  },
  'contrast-light': {
    'surface-page': '#ffffff',
    'surface-card': '#ffffff',
    'surface-sunken': '#f2f2f2',
    'ink': '#000000',
    'ink-muted': '#2b2118',
    'line': '#000000',
    'line-strong': '#000000',
    'primary': '#7a3415',
    'on-primary': '#ffffff',
    'primary-ink': '#7a3415',
    'primary-hover': '#4a1e0a',
    'forest': '#1e4a35',
    'on-forest': '#ffffff',
    'gold': '#8a5f12',
    'gold-ink': '#5c3e06',
    'dusk': '#2c3d78',
    'error': '#8a1a0e',
    'on-error': '#ffffff',
    'focus': '#003f8a',
    'period-morning-page': '#ffffff',
    'period-morning-line': '#000000',
    'period-morning-accent': '#003f8a',
    'period-morning-band': '#f2f2f2',
    'period-morning-band-ink': '#000000',
    'period-afternoon-page': '#ffffff',
    'period-afternoon-line': '#000000',
    'period-afternoon-accent': '#003f8a',
    'period-afternoon-band': '#f2f2f2',
    'period-afternoon-band-ink': '#000000',
    'period-evening-page': '#ffffff',
    'period-evening-line': '#000000',
    'period-evening-accent': '#003f8a',
    'period-evening-band': '#f2f2f2',
    'period-evening-band-ink': '#000000',
    'period-night-page': '#ffffff',
    'period-night-line': '#000000',
    'period-night-accent': '#003f8a',
    'period-night-band': '#f2f2f2',
    'period-night-band-ink': '#000000',
    'map-fog-day': '#fbf7ee',
    'map-fog-night': '#5d6488',
    'category-home-surface': '#ffffff',
    'category-home-ink': '#000000',
    'category-school-surface': '#ffffff',
    'category-school-ink': '#000000',
    'category-self_care-surface': '#ffffff',
    'category-self_care-ink': '#000000',
    'category-family-surface': '#ffffff',
    'category-family-ink': '#000000',
    'category-leisure-surface': '#ffffff',
    'category-leisure-ink': '#000000',
    'dusk-ink': '#1c2a5c',
    'forest-surface': '#ffffff',
    'gold-surface': '#ffffff',
    'dusk-surface': '#ffffff',
    'error-surface': '#ffffff',
    'danger-hover': '#fde0da',
    'scrim': 'rgba(0, 0, 0, 0.75)',
    'avatar-terracotta': '#7a3415',
    'on-avatar-terracotta': '#ffffff',
    'avatar-forest': '#1e4a35',
    'on-avatar-forest': '#ffffff',
    'avatar-gold': '#5c3e06',
    'on-avatar-gold': '#ffffff',
    'avatar-dusk': '#2c3d78',
    'on-avatar-dusk': '#ffffff',
    'avatar-plum': '#552a5a',
    'on-avatar-plum': '#ffffff',
    'avatar-teal': '#0f4a52',
    'on-avatar-teal': '#ffffff',
    'avatar-rose': '#7a1f3c',
    'on-avatar-rose': '#ffffff',
    'avatar-slate': '#3a3e4a',
    'on-avatar-slate': '#ffffff',
  },
  'contrast-dark': {
    'surface-page': '#000000',
    'surface-card': '#0e0c0a',
    'surface-sunken': '#1a1a1a',
    'ink': '#ffffff',
    'ink-muted': '#f0e6d2',
    'line': '#ffffff',
    'line-strong': '#ffffff',
    'primary': '#ffb08f',
    'on-primary': '#000000',
    'primary-ink': '#ffb08f',
    'primary-hover': '#ffe3d6',
    'forest': '#8fe0b5',
    'on-forest': '#000000',
    'gold': '#ffd27a',
    'gold-ink': '#ffd27a',
    'dusk': '#b9c8ff',
    'error': '#ff9a88',
    'on-error': '#000000',
    'focus': '#9ccbff',
    'period-morning-page': '#000000',
    'period-morning-line': '#ffffff',
    'period-morning-accent': '#9ccbff',
    'period-morning-band': '#1a1a1a',
    'period-morning-band-ink': '#ffffff',
    'period-afternoon-page': '#000000',
    'period-afternoon-line': '#ffffff',
    'period-afternoon-accent': '#9ccbff',
    'period-afternoon-band': '#1a1a1a',
    'period-afternoon-band-ink': '#ffffff',
    'period-evening-page': '#000000',
    'period-evening-line': '#ffffff',
    'period-evening-accent': '#9ccbff',
    'period-evening-band': '#1a1a1a',
    'period-evening-band-ink': '#ffffff',
    'period-night-page': '#000000',
    'period-night-line': '#ffffff',
    'period-night-accent': '#9ccbff',
    'period-night-band': '#1a1a1a',
    'period-night-band-ink': '#ffffff',
    'map-fog-day': '#fbf7ee',
    'map-fog-night': '#5d6488',
    'category-home-surface': '#0e0c0a',
    'category-home-ink': '#ffffff',
    'category-school-surface': '#0e0c0a',
    'category-school-ink': '#ffffff',
    'category-self_care-surface': '#0e0c0a',
    'category-self_care-ink': '#ffffff',
    'category-family-surface': '#0e0c0a',
    'category-family-ink': '#ffffff',
    'category-leisure-surface': '#0e0c0a',
    'category-leisure-ink': '#ffffff',
    'dusk-ink': '#c9d5ff',
    'forest-surface': '#000000',
    'gold-surface': '#000000',
    'dusk-surface': '#000000',
    'error-surface': '#000000',
    'danger-hover': '#2a0a06',
    'scrim': 'rgba(0, 0, 0, 0.85)',
    'avatar-terracotta': '#ffb08f',
    'on-avatar-terracotta': '#000000',
    'avatar-forest': '#8fe0b5',
    'on-avatar-forest': '#000000',
    'avatar-gold': '#ffd27a',
    'on-avatar-gold': '#000000',
    'avatar-dusk': '#b9c8ff',
    'on-avatar-dusk': '#000000',
    'avatar-plum': '#e8c0ee',
    'on-avatar-plum': '#000000',
    'avatar-teal': '#9ce6ec',
    'on-avatar-teal': '#000000',
    'avatar-rose': '#ffb8cc',
    'on-avatar-rose': '#000000',
    'avatar-slate': '#d0d4e0',
    'on-avatar-slate': '#000000',
  },
};

export const spacing = {
  'space-1': 4,
  'space-2': 8,
  'space-3': 12,
  'space-4': 16,
  'space-6': 24,
  'space-8': 32,
  'space-12': 48,
} as const;
export type SpacingName = keyof typeof spacing;

export const radius = {
  'radius-sm': 6,
  'radius-md': 12,
  'radius-lg': 20,
  'radius-pill': 999,
} as const;
export type RadiusName = keyof typeof radius;

export const size = {
  'tap-target': 48,
  'tap-target-lg': 56,
  'control-sm': 32,
  'control-md': 40,
  'icon-sm': 16,
  'icon-md': 24,
  'icon-lg': 40,
  'status-mark': 30,
  'progress-ring': 72,
  'avatar-lg': 64,
  'state-art': 96,
  'content-narrow': 448,
  'content-wide': 1120,
  'sidebar': 256,
} as const;
export type SizeName = keyof typeof size;

export const borderWidth = {
  'border-thin': 1,
  'border-thick': 2,
} as const;
export type BorderWidthName = keyof typeof borderWidth;

// Border widths that change per theme.
export const themedBorderWidth: Record<ThemeId, Record<'hover-edge' | 'surface-edge', number>> = {
  'light': { 'hover-edge': 0, 'surface-edge': 0 },
  'dark': { 'hover-edge': 0, 'surface-edge': 0 },
  'contrast-light': { 'hover-edge': 2, 'surface-edge': 1 },
  'contrast-dark': { 'hover-edge': 2, 'surface-edge': 1 },
};

export const opacity = {
  'opacity-disabled': 0.6,
} as const;
export type OpacityName = keyof typeof opacity;

// Shadow layers (px), or an inner edge in a color token where a shadow would not show.
export type ShadowLayer = { x: number; y: number; blur: number; spread: number; color: string };
export type Elevation =
  | { kind: 'shadow'; layers: readonly ShadowLayer[] }
  | { kind: 'edge'; width: number; color: ColorName };
export type ElevationName = 'elevation-overlay';
export const elevation: Record<ThemeId, Record<ElevationName, Elevation>> = {
  'light': {
    'elevation-overlay': { kind: 'edge', width: 1, color: 'line' },
  },
  'dark': {
    'elevation-overlay': { kind: 'edge', width: 1, color: 'line' },
  },
  'contrast-light': {
    'elevation-overlay': { kind: 'edge', width: 1, color: 'line' },
  },
  'contrast-dark': {
    'elevation-overlay': { kind: 'edge', width: 1, color: 'line' },
  },
};

export const textStyles = {
  'title-xl': { fontSize: 40, lineHeight: 44, fontWeight: '500', family: 'display' },
  'title-lg': { fontSize: 30, lineHeight: 36, fontWeight: '500', family: 'display' },
  'title-md': { fontSize: 22, lineHeight: 28, fontWeight: '500', family: 'display' },
  'body-lg': { fontSize: 18, lineHeight: 28, fontWeight: '400', family: 'body' },
  'body': { fontSize: 16, lineHeight: 24, fontWeight: '400', family: 'body' },
  'label': { fontSize: 15, lineHeight: 20, fontWeight: '700', family: 'body' },
  'caption': { fontSize: 13, lineHeight: 18, fontWeight: '400', family: 'body' },
} as const;
export type TextStyleName = keyof typeof textStyles;

export const fontScale = {
  1: 0.875,
  2: 1,
  3: 1.25,
  4: 1.5,
} as const;
export type FontScaleLevel = keyof typeof fontScale;

// Milliseconds.
export const durations = {
  'duration-fast': 150,
  'duration-base': 300,
  'duration-ambient': 3000,
  'duration-spinner': 800,
  'duration-shimmer': 1600,
} as const;
export type DurationName = keyof typeof durations;

// Original CSS stacks. The mobile app maps each family to its loaded fonts.
export const fontFamilies = {
  display: 'Fraunces, Georgia, "Times New Roman", serif',
  body: '"Atkinson Hyperlegible", system-ui, -apple-system, "Segoe UI", sans-serif',
  dyslexia: 'OpenDyslexic, "Atkinson Hyperlegible", system-ui, sans-serif',
  code: 'ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
} as const;
export type FontFamilyName = keyof typeof fontFamilies;
