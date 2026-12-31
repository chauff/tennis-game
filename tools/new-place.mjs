// Legt einen neuen, sofort spielbaren Ort an: npm run new-place -- <id> "<Name>" "<Land>" <Längengrad> <Breitengrad>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const [id, name, country, lon, lat] = process.argv.slice(2);
const stop = (text) => {
  console.error(text);
  process.exit(1);
};
if (!/^[a-z][a-z0-9-]*$/.test(id ?? '') || !name || !country || !isFinite(lon) || !isFinite(lat))
  stop(
    'Aufruf: npm run new-place -- <id> "<Name>" "<Land>" <Längengrad> <Breitengrad>\nBeispiel: npm run new-place -- lissabon "Lissabon" "Portugal" -9.14 38.71',
  );

const dir = path.join(root, 'src/locations', id);
if (fs.existsSync(dir)) stop(`Den Ort ${id} gibt es schon.`);
const camel = id.replace(/-(.)/g, (_, c) => c.toUpperCase());
const text = (s) => JSON.stringify(s);
fs.mkdirSync(dir);
for (const file of ['index.js', 'scene.js']) {
  const from = fs.readFileSync(path.join(root, 'tools/place-template', file), 'utf8');
  const filled = from
    .replaceAll("'__ID__'", text(id))
    .replaceAll("'__NAME__'", text(name))
    .replaceAll("'__COUNTRY__'", text(country))
    .replaceAll('[0, 0], // __LONLAT__', `[${+lon}, ${+lat}],`);
  fs.writeFileSync(path.join(dir, file), filled);
}

const route = path.join(root, 'src/campaign/route.js');
const source = fs.readFileSync(route, 'utf8');
const entry = `import ${camel} from '../locations/${id}/index.js';\n`;
const marker = '\n/** Testphase';
if (!source.includes(marker) || !source.includes('\n].map('))
  stop('route.js sieht anders aus als erwartet. Bitte den Ort dort von Hand eintragen.');
fs.writeFileSync(
  route,
  source.replace(marker, () => entry + marker).replace('\n].map(', () => `\n  { location: ${camel} },\n].map(`),
);
console.log(
  `Fertig: src/locations/${id}/ angelegt und ans Ende der Rundreise gesetzt. Reihenfolge ändern: src/campaign/route.js`,
);
