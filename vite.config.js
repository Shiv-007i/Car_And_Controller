import fs from 'node:fs';
import { defineConfig } from 'vite';

const PAGES = ['index', 'tracks', 'multiplayer', 'records', 'garage', 'how-to-play', 'race', 'play', 'test'];
/** Every page is its own HTML file. What they share is written once in src/pages/parts and put in the place of <!-- part: name -->. */
const parts = {
  name: 'parts',
  transformIndexHtml: { order: 'pre', handler: (html, { path }) => html.replace(/ *<!-- part: (\w+) -->\n/g, (_, name) => fs.readFileSync(new URL(`src/pages/parts/${name}.html`, import.meta.url), 'utf8').replace(`href="${path.replace('.html', '')}"`, '$& aria-current="page"')) },
};

export default defineConfig({
  plugins: [parts],
  define: { BUILD: JSON.stringify(Date.now().toString(36)) }, // goes behind the address of a model, so browsers may keep it for good
  build: { target: ['es2022', 'chrome100', 'firefox110', 'safari15.4'], // older laptops, above all Macs, cannot get a newer browser
     chunkSizeWarningLimit: 2000, rollupOptions: { input: PAGES.map((p) => `${p}.html`) } },
});
