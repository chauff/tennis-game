import * as THREE from 'three';
import { Concert } from '../music/concert.js';
import { SONGS, fiddle } from '../music/street.js';
import { createFiddler } from './hall/musicians.js';
import { createBulbs } from './fairy-lights.js';
import { Batch } from './street/batch.js';
import { parasol } from './street/props.js';

const LOOK = {
  top: '#5a3a2c',
  vest: '#33402f',
  pants: '#2a2a30',
  shoes: '#3a2418',
  hair: '#a4461f',
  beard: true,
  cap: '#5c5444',
  scarf: '#a3322c',
};

/**
 * Straßenmusikant mit Geige unter einem großen Schirm, vor ihm der offene Geigenkasten mit Münzen, daneben eine Laterne.
 *   at: [x, z], face: Blickrichtung (0 = nach -z), level: Lautstärke, pause: Sekunden zwischen den Liedern. songs: Liederbuch aus src/music/street.js, wear: andere Kleidung
 */
export function createBusker(
  { at: [x, z], face = Math.PI, level = 0.55, pause = 14, roof = '#8c2f2a', songs = 'schottland', wear = {} },
  { place, sound },
) {
  const object = new THREE.Group(),
    concert = new Concert(sound, { program: SONGS[songs], band: fiddle, pause, first: 3, level, wet: 0.5 }),
    fiddler = createFiddler({ ...LOOK, ...wear }),
    b = new Batch();
  object.position.set(x, place.ground(x, z).y, z);
  object.rotation.y = face;
  object.add(fiddler.object);
  parasol(b, 0.15, 0, 0.55, roof, 1.45);
  // Geigenkasten: Unterteil mit rotem Samt, aufgeklappter Deckel, Münzen und Scheine
  b.box('m', 0.26, 0.07, 0.8, 0.1, 0.035, -1.05, '#1f1a18');
  b.box('m', 0.22, 0.02, 0.74, 0.1, 0.072, -1.05, '#7a1c22');
  b.box('m', 0.26, 0.05, 0.8, 0.27, 0.16, -1.05, '#1f1a18', { rz: 1.25 });
  b.box('m', 0.22, 0.02, 0.74, 0.25, 0.165, -1.05, '#7a1c22', { rz: 1.25 });
  const coin = new THREE.CylinderGeometry(0.014, 0.014, 0.004, 10);
  for (let i = 0; i < 26; i++)
    b.add('gold', coin, 0.1 + Math.sin(i * 2.4) * 0.08, 0.086 + (i % 3) * 0.003, -1.05 + Math.cos(i * 1.7) * 0.3, i % 3 ? '#d9a53c' : '#c8ccd0'); // prettier-ignore
  b.box('m', 0.07, 0.003, 0.13, 0.05, 0.09, -0.9, '#8fb8a0', { ry: 0.5 });
  b.box('m', 0.07, 0.003, 0.13, 0.15, 0.09, -1.22, '#c8a0a8', { ry: -0.7 });
  const plain = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  object.add(
    b.build({
      iron: plain({ roughness: 0.4, metalness: 0.5 }),
      cloth: plain({ roughness: 0.9, side: THREE.DoubleSide }),
      m: plain({ roughness: 0.8 }),
      gold: plain({ roughness: 0.3, metalness: 0.8 }),
    }),
  );
  // Lämpchen rund um den Schirmrand
  const e = 1.02,
    rim = [];
  for (let i = 0; i < 24; i++) {
    const s = Math.floor(i / 6),
      t = ((i % 6) + 0.5) / 3 - 1,
      [u, v] = [
        [t, 1],
        [1, -t],
        [-t, -1],
        [-1, t],
      ][s];
    rim.push([0.15 + u * e, 1.98, 0.55 + v * e]);
  }
  const bulbs = createBulbs(rim, { colors: ['#ffc27a'], size: 0.03, glow: 0.5, strength: 0.45 });
  object.add(bulbs.object);
  const lamp = new THREE.PointLight('#ffb668', 6, 8, 1.6);
  lamp.position.set(0.1, 2.1, -1.1);
  object.add(lamp);
  let was = false;
  return {
    object,
    concert,
    update(dt, time) {
      concert.update(dt);
      fiddler.update(dt, concert);
      bulbs.update(time);
      // Nach jedem Lied klatschen die Leute ringsum
      if (was && !concert.playing) {
        place.cheer?.();
        sound?.call('applause', { at: object.position, level: 0.16 });
      }
      was = concert.playing;
    },
    dispose: () => concert.dispose(),
  };
}
