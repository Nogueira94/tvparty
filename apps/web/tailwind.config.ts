import type { Config } from 'tailwindcss';

// Palette: a tiled bar at night. Plum walls, beer for action, foam for reading.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1C0C33',      // outlines, text on light surfaces
        night: '#271246',    // page
        plum: '#3A1D63',     // raised surface
        grape: '#5A3490',    // lines, inactive controls
        lilac: '#C9B3EE',    // secondary text on dark (7:1 on night)
        foam: '#FFF4DC',     // reading surface, primary text on dark
        froth: '#F0DDB8',    // foam in shade
        beer: '#FFB51F',     // the action colour
        amber: '#E8820C',    // beer in shade
        rosa: '#FF6B9A',
        ciano: '#4FD8E6',
        lima: '#8BE06A',     // right
        brasa: '#FF6A4D',    // wrong / out of time
        wood: '#8A4B22',
      },
      fontFamily: {
        display: ['"Jersey 10"', '"Lexend Variable"', 'sans-serif'],
        ui: ['"Lexend Variable"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
