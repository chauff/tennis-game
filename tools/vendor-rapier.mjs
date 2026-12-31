// Legt die Physik-Engine Rapier (Apache-2.0) klein gepackt unter vendor/rapier ab: npm run rapier
// Im Paket steckt der Rechenkern als langer Text im Code. Hier wird er herausgenommen, gepackt und erst geladen, wenn ein Spiel ihn braucht (src/core/physics.js).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url))),
  from = path.join(root, 'node_modules/@dimforge/rapier3d-compat'),
  to = path.join(root, 'vendor/rapier'),
  { version } = JSON.parse(fs.readFileSync(path.join(from, 'package.json'), 'utf8'));
let core = null;
const code = fs
  .readFileSync(path.join(from, 'dist/rapier.mjs'), 'utf8')
  // init() bekommt den Rechenkern als Bytes übergeben
  .replace(
    /function (\w+)\(\)(\{return \w+\(this,void 0,void 0,\(function\*\(\)\{yield \w+\(\{module_or_path:)\w+\.toByteArray\("([A-Za-z0-9+/=]+)"\)\.buffer/,
    (_, name, middle, data) => {
      core = Buffer.from(data, 'base64');
      return `function ${name}(core)${middle}core`;
    },
  )
  .replace(/\n\/\/# sourceMappingURL=.*\n?/, '\n');
if (!core) throw new Error('Rapier ist anders aufgebaut als erwartet');
const head = `// Rapier ${version}, Apache License 2.0, Copyright Dimforge. Erzeugt von tools/vendor-rapier.mjs, nicht von Hand ändern.\n`;
fs.mkdirSync(to, { recursive: true });
fs.writeFileSync(path.join(to, 'rapier.js'), head + code);
fs.writeFileSync(
  path.join(to, 'core.js'),
  `${head}export const CORE = '${zlib.deflateSync(core, { level: 9 }).toString('base64')}';\n`,
);
fs.copyFileSync(path.join(from, 'LICENSE'), path.join(to, 'LICENSE'));
console.log(`Rapier ${version}: Code ${(code.length / 1e3).toFixed(0)} KB, Kern ${(core.length / 1e6).toFixed(2)} MB`);
