import * as THREE from 'three';

/** Ausbreitende Ringe, wenn Ball oder Schuhe auf den Wasserfilm treffen.
 * Nur ein Zeichenaufruf. Eigene Pfützen und Abdrücke des Orts gehen vor. */
export function addRipples(stage, place, shared, atmosphere) {
  if (!atmosphere.wet && !atmosphere.changing?.some((p) => p.rain)) return;
  const count = 24,
    geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)),
    hit = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('hit', hit);
  geo.instanceCount = 0;
  const mesh = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: shared.uTime },
      vertexShader: `
      attribute vec4 hit; uniform float uTime; varying vec2 local; varying float age;
      void main(){
        age = clamp((uTime-hit.z)/.52,0.,1.);
        local=uv-.5;
        vec2 p=hit.xy + local*hit.w;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,.014,p.y,1.);
      }`,
      fragmentShader: `
      varying vec2 local; varying float age;
      void main(){
        float r=length(local), d=abs(r-(.06+.39*sqrt(age)));
        float ring=1.-smoothstep(.012,.036+max(.01,fwidth(r)),d);
        gl_FragColor=vec4(.71,.91,1.,.51*ring*(1.-age));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  mesh.visible = mesh.frustumCulled = false;
  stage.add(mesh);
  let cursor = 0,
    last = 0;
  function add(p, x, z, size) {
    if (shared.uWet.value < 0.32) return;
    const surface = place.ground(p.x, p.z);
    if (surface.y !== 0 || surface.kind === 'puddle') return;
    hit.setXYZW(cursor++ % count, p.x + x, p.z + z, shared.uTime.value, size);
    hit.needsUpdate = true;
    geo.instanceCount = Math.min(cursor, count);
    last = shared.uTime.value + 0.52;
    mesh.visible = true;
  }
  const { onStep, onBounce } = place;
  place.onStep = (p, yaw, side) => {
    onStep?.(p, yaw, side);
    add(p, side * 0.12 * Math.cos(yaw), -side * 0.12 * Math.sin(yaw), 0.47);
  };
  place.onBounce = (p, v) => {
    onBounce?.(p, v);
    if (v > 0.6) add(p, 0, 0, Math.min(1, 0.32 + v * 0.11));
  };
  return () => {
    mesh.visible = shared.uTime.value < last;
  };
}
