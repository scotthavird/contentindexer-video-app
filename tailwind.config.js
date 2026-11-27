/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--ci-${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: token('ink'),
        paper: token('paper'),
        sheet: token('sheet'),
        mute: token('mute'),
        rule: token('rule'),
        marker: token('marker'),
        cut: token('cut'),
      },
    },
  },
}
