/**
 * Alles einmal zeichnen, bevor das Spiel beginnt. Zeichnet eine Grafikkarte etwas zum allerersten Mal, hält sie dafür an, auf einem Mac mit M1
 * gemessen bis zu einer Viertelsekunde für jedes neue Material. Was am Anfang noch versteckt ist (Zielring, Schweif, Spritzer, Vögel),
 * ließe das Spiel sonst genau in dem Moment stocken, in dem man schlagen will.
 *
 * Macht jedes Objekt der Szene sichtbar, ruft `draw` auf und stellt alles wieder her. Lampen, die aus sind, bleiben aus,
 * denn mit jeder Lampe mehr müssten alle Materialien neu übersetzt werden.
 */
export function showAll(scene, draw) {
  const undo = [],
    set = (o, key, value) => {
      if (o[key] === value) return;
      const old = o[key];
      undo.push(() => (o[key] = old));
      o[key] = value;
    };
  const visit = (o, seen) => {
    seen &&= o.visible;
    if (o.isLight) set(o, 'visible', seen);
    else {
      set(o, 'visible', true);
      set(o, 'frustumCulled', false);
      // Noch leere Mengen: ein Stück genügt
      if (o.isInstancedMesh && !o.count) set(o, 'count', 1);
      if (o.geometry?.drawRange.count === 0) set(o.geometry.drawRange, 'count', 3);
    }
    for (const c of o.children) visit(c, seen);
  };
  for (const c of scene.children) visit(c, true);
  try {
    draw();
  } finally {
    for (const back of undo.reverse()) back();
  }
}

/**
 * Alle Schatten teilen sich in Three.js ein Material. Welche Fassung davon übersetzt wird, hängt von der Reihenfolge beim Zeichnen ab,
 * und eine neue Reihenfolge verlangte mitten im Spiel eine neue. Solange `draw` läuft, wird darum für jedes Objekt die eigene Fassung übersetzt.
 */
export function everyShadow(renderer, draw) {
  const plain = renderer.renderBufferDirect;
  renderer.renderBufferDirect = function (camera, scene, geometry, material, ...rest) {
    if (material.isMeshDepthMaterial || material.isMeshDistanceMaterial) material.needsUpdate = true;
    return plain.call(this, camera, scene, geometry, material, ...rest);
  };
  try {
    draw();
  } finally {
    renderer.renderBufferDirect = plain;
  }
}
