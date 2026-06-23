import { defineConfig } from 'vite';

// O site é publicado em https://guilhermesousaborge.github.io/clima/,
// então os assets precisam ser servidos a partir de /clima/ no GitHub Pages.
// Em desenvolvimento (pnpm dev) o base continua sendo "/".
export default defineConfig({
  base: '/clima/',
});
