import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx,html}'],
  theme: {
    extend: {
      colors: {
        app: '#F0F2F5',
        surface: {
          DEFAULT: '#FFFFFF',
          2: '#F6F7FA',
          3: '#EDF0F4',
        },
        edge: {
          DEFAULT: '#E5E7EB',
          strong: '#CBD5E1',
        },
        ink: {
          DEFAULT: '#0F172A',
          secondary: '#475569',
          tertiary: '#94A3B8',
          'on-brand': '#FFFFFF',
        },
        brand: {
          DEFAULT: '#0D9488',
          hover: '#0F766E',
          soft: '#E6FBF7',
        },
        success: '#10B981',
        warn: '#F59E0B',
        danger: '#E11D48',

        // === Paleta semântica de botões (light theme) ===
        // Contraste AA em fundo claro (#FFFFFF / #F0F2F5).
        // Documentação: scripts/design-system.md §Botões.
        button: {
          primary: {
            DEFAULT: '#0D9488',
            hover: '#0F766E',
            active: '#115E59',
            disabled: '#0D948866',
            text: '#FFFFFF',
          },
          'primary-emphasis': {
            DEFAULT: '#0F766E',
            hover: '#115E59',
            active: '#134E4A',
            disabled: '#0F766E66',
            text: '#FFFFFF',
          },
          secondary: {
            DEFAULT: 'transparent',
            hover: '#F6F7FA',
            active: '#EDF0F4',
            border: '#CBD5E1',
            text: '#475569',
            'text-hover': '#0F172A',
          },
          tertiary: {
            DEFAULT: 'transparent',
            hover: '#E6FBF7',
            active: '#CCFBF1',
            border: '#5EEAD4',
            text: '#0D9488',
            'text-hover': '#0F766E',
          },
          danger: {
            DEFAULT: '#E11D48',
            hover: '#BE123C',
            active: '#9F1239',
            disabled: '#E11D4866',
            text: '#FFFFFF',
          },
          ghost: {
            DEFAULT: 'transparent',
            hover: '#F6F7FA',
            active: '#EDF0F4',
            text: '#475569',
            'text-hover': '#0F172A',
          },
        },
      },
      height: {
        'btn-sm': '2rem',
        'btn-md': '2.25rem',
        'btn-lg': '2.75rem',
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'system-ui', 'sans-serif'],
        display: ['"Instrument Serif"', 'Georgia', 'serif'],
      },
      fontSize: {
        caption: ['11px', { lineHeight: '14px', letterSpacing: '0.08em' }],
      },
      borderRadius: {
        sm: '6px',
        md: '8px',
        lg: '12px',
        xl: '16px',
      },
      boxShadow: {
        sm: '0 1px 2px rgba(15,23,42,0.04)',
        md: '0 4px 12px rgba(15,23,42,0.06)',
        lg: '0 12px 32px rgba(15,23,42,0.08)',
      },
      transitionTimingFunction: {
        craft: 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
      transitionDuration: {
        fast: '120ms',
        base: '200ms',
      },
    },
  },
  plugins: [],
};

export default config;
