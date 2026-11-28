/** @type {import('tailwindcss').Config} */
module.exports = {
  prefix: 'tw-',
  corePlugins: {
    preflight: false,
  },
  content: [
    './landing/index.html',
    './utils/chatbot.js',
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};
