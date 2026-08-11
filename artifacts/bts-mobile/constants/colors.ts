/**
 * Design tokens derived from the sibling INÉS OS 98 web artifact.
 * CSS → hex conversions from index.css HSL values.
 */

const colors = {
  light: {
    // Legacy aliases
    text: '#1A1A1A',
    tint: '#C85B92',

    // Surfaces
    background: '#FAFAFA',   // hsl(0 0% 98%)
    foreground: '#1A1A1A',   // hsl(0 0% 10%)

    // Card
    card: '#FFFFFF',
    cardForeground: '#1A1A1A',

    // Primary — deep mauve  hsl(325 55% 58%)
    primary: '#C85B92',
    primaryForeground: '#FFFFFF',

    // Secondary — soft pink  hsl(300 28% 82%)
    secondary: '#D9C3DA',
    secondaryForeground: '#1A1A1A',

    // Muted  hsl(345 30% 95%)
    muted: '#F5EEF1',
    mutedForeground: '#737373',

    // Accent — rose  hsl(335 70% 68%)
    accent: '#E0669A',
    accentForeground: '#1A1A1A',

    // Destructive
    destructive: '#D43030',
    destructiveForeground: '#FFFFFF',

    // Borders & inputs
    border: '#C8C0CA',       // hsl(280 8% 68%)  → soft pink-gray
    input: '#DFC4CE',        // hsl(345 20% 80%)
  },

  // Border radius — Win98 uses 0; we use 12 for a modern mobile feel
  radius: 12,
};

export default colors;
