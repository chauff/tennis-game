// Erzeugt data/europe.js aus Natural-Earth-Daten (gemeinfrei). Nur nötig, wenn sich der Kartenausschnitt ändert.
import fs from 'node:fs';
import { feature } from 'topojson-client';
import { geoAzimuthalEqualArea, geoPath } from 'd3-geo';
import { MAP } from '../src/campaign/projection.js';

const topo = JSON.parse(fs.readFileSync(new URL('../node_modules/world-atlas/countries-50m.json', import.meta.url)));
const projection = geoAzimuthalEqualArea()
  .rotate([-MAP.lon, -MAP.lat])
  .scale(MAP.scale)
  .translate([MAP.width / 2, MAP.height / 2])
  .clipAngle(60)
  .clipExtent([
    [-20, -20],
    [MAP.width + 20, MAP.height + 20],
  ])
  .precision(0.3);
const path = geoPath(projection);
path.digits(1);
const countries = feature(topo, topo.objects.countries)
  .features.map((f) => path(f))
  .filter(Boolean);
fs.writeFileSync(
  new URL('../data/europe.js', import.meta.url),
  `// Erzeugt von tools/build-map.mjs. Quelle: Natural Earth (gemeinfrei).\nexport default [\n${countries.map((d) => JSON.stringify(d)).join(',\n')}\n];\n`,
);
console.log(countries.length, 'Länder');
