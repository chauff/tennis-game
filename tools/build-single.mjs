// Packt das ganze Spiel in eine einzige Datei, die auch per Doppelklick läuft: npm run build → dist/Tennis-Rundreise.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url))),
  read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const vendor = {
  name: 'vendor',
  setup(b) {
    b.onResolve({ filter: /^three$/ }, () => ({ path: path.join(root, 'vendor/three/build/three.module.js') }));
    b.onResolve({ filter: /^three\/addons\// }, (a) => ({
      path: path.join(root, 'vendor/three/addons', a.path.slice('three/addons/'.length)),
    }));
  },
};
const {
  outputFiles: [js],
} = await build({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  charset: 'utf8',
  write: false,
  plugins: [vendor],
  legalComments: 'none',
});
const css = read('css/style.css').replace(
  /url\(\.\.\/(vendor\/fonts\/[^)]+)\)/g,
  (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(root, f)).toString('base64')})`,
);
const swap = (html, from, to) => {
  if (!from || !html.includes(from)) throw new Error(`Nicht gefunden: ${from}`);
  return html.replace(from, () => to);
};
let html = read('index.html').replace(/<script type="importmap">[\s\S]*?<\/script>\n/, '');
html = swap(html, '<link rel="stylesheet" href="css/style.css">', `<style>\n${css}</style>`);
html = swap(
  html,
  html.match(/<script type="module" id="start-game">[\s\S]*?<\/script>/)?.[0],
  `<!-- Three.js r180, MIT-Lizenz, Copyright 2010-2025 Three.js Authors. Rapier 0.21, Apache License 2.0, Copyright Dimforge. Schriften: SIL Open Font License 1.1 -->\n<script type="module">${js.text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')}</script>`,
);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/Tennis-Rundreise.html'), html);
console.log(`dist/Tennis-Rundreise.html, ${(html.length / 1e6).toFixed(2)} MB`);
