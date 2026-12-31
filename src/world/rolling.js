import * as THREE from 'three';

/**
 * Landschaft, die vorbeifährt: ein Stück Strecke von `length` Metern, das sich nahtlos wiederholt. Alles darin steht bei z von 0 bis `length`
 * und fährt nach -z davon. `ahead`: so weit hinter der Kamera beginnt es, `speed` in Metern pro Sekunde, `start`: so weit ist man schon gefahren.
 *   land:  Materialwerte für alles, was vorbeifährt (Muster fahren mit),
 *   train: Materialwerte für alles, was mitfährt, sich aber in Kurven biegt.
 * `add(object)`: ein Teil der Strecke. `at(z)`: wo das nächste Stück Strecke `z` gerade in der Welt ist. `side(z)`: so weit biegt sich die Strecke dort zur Seite.
 */
export function createRolling(shared, { length, ahead = 60, speed = 14, curve = 0.00022, start = 0 }) {
  const uRoll = { value: start },
    uBend = { value: 0 },
    group = new THREE.Group(),
    halves = [new THREE.Group(), new THREE.Group()];
  group.add(...halves);
  const self = {
    group,
    length,
    speed,
    land: { ...shared, uRoll, uBend },
    train: { ...shared, uBend },
    /** -1..1: gerade eine Linkskurve oder eine Rechtskurve. */
    turn: 0,
    add(o) {
      halves[0].add(o);
      halves[1].add(o.clone());
      return o;
    },
    at(z) {
      const p = halves[1].position.z + z;
      return p > ahead ? p - length : p;
    },
    side: (z) => uBend.value * Math.min(z, 0) ** 2,
    /** Setzt den Streckenzähler zurück, damit er nicht endlos wächst. Muster springen dabei, also nur im Dunkeln. */
    rewind() {
      uRoll.value %= length;
    },
    update(dt, t) {
      uRoll.value += self.speed * dt;
      halves[1].position.z = ahead - (uRoll.value % length);
      halves[0].position.z = halves[1].position.z - length;
      self.turn = Math.sin(t * 0.11) * 0.7 + Math.sin(t * 0.047 + 1.3) * 0.5;
      uBend.value = self.turn * curve;
    },
  };
  self.update(0, 0);
  return self;
}
