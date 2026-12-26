// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  site: 'https://www.mapineda48.com',
  vite: {
    build: {
      // Never put small scripts and styles in the page: the policy in Layout.astro would block them.
      assetsInlineLimit: 0,
      // The oldest browsers that know every unit in the styles. With the default,
      // the media queries come out in a syntax that Safari 15 does not read.
      cssTarget: ['chrome108', 'firefox101', 'safari15.4'],
    },
  },
});
