import * as THREE from 'three';
import { quality, demote } from './quality.js';
import { Pace } from './pace.js';
import { Stalls } from './stalls.js';
import { Post } from './post.js';
import { everyShadow, showAll } from './warm.js';
import { drawReflections } from '../world/mirror.js';

const LOCAL = globalThis.location?.hostname === 'localhost',
  /** So lange darf ein Bild höchstens dauern (Sekunden). Auf dem Handy geht Schärfe vor den letzten Bildern pro Sekunde. */
  LIMIT = { phone: 1 / 42, desk: 1 / 54 };

/** Renderer und Bildschleife. Die Auflösung richtet sich nach der Grafikstufe und dem Tempo des Geräts. */
export class Engine {
  constructor(canvas) {
    const r = (this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false, // Kantenglättung macht post.js, siehe dort bei `flat`
      powerPreference: 'high-performance',
    }));
    r.debug.checkShaderErrors = LOCAL; // die Prüfung hält den Browser an, sie ist nur beim Entwickeln nötig
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.2, 9000);
    this.post = new Post(r);
    this.pace = new Pace({ demote, limit: matchMedia('(pointer: coarse)').matches ? LIMIT.phone : LIMIT.desk });
    /** Wie flüssig der letzte Ort lief. */
    this.stalls = new Stalls();
    this.shown = null;
    this.view = null;
    this.count = 0;
    addEventListener('resize', () => this.resize());
    this.resize();
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
      demote(true);
      this.onLost?.();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.onRestored?.();
    });
    this.last = performance.now();
    r.setAnimationLoop((now) => {
      const real = (now - this.last) / 1000;
      this.last = now;
      this.onFrame?.(real);
      if (!this.view || this.stopped || this.lost) {
        this.shown = null;
        this.pace.idle(real);
        return;
      }
      if (this.shown !== this.view) {
        this.shown = this.view;
        this.fresh = 4;
        this.pace.reset();
      }
      // Die Karte ist leicht zu zeichnen: Sie zeigt, wie schnell der Browser überhaupt Bilder liefert
      if (this.view.flat) this.pace.idle(real);
      else {
        if (this.pace.tick(real)) this.resize();
        if (this.fresh > 0) this.fresh--;
        else if (real < 3) this.stalls.frame(real, this.work, now / 1000);
      }
      // Ein Fehler in einem Bild darf nicht die ganze Schleife anhalten, sonst steht das Spiel still
      const begun = performance.now();
      try {
        this.step(Math.min(real, 0.05));
      } catch (e) {
        // Auch dann weiterzeichnen: Ein stehendes Bild sähe aus, als wäre der Rechner zu langsam
        if (!this.failed) console.error(e);
        this.failed = e;
        this.stalls.error(e);
        try {
          this.draw();
        } catch {
          /* der Fehler steckt im Zeichnen selbst */
        }
      }
      this.work = (performance.now() - begun) / 1000;
    });
  }

  step(dt, view = this.view) {
    // Auf kleineren Stufen und bei Entlastung werden Schatten nur in jedem zweiten oder dritten Bild neu gezeichnet
    const r = this.renderer;
    r.shadowMap.autoUpdate = this.count++ % Math.max(quality.shadowEvery, 1 + this.pace.relief) === 0;
    if (view !== this.drawn) r.shadowMap.needsUpdate = true; // ein neuer Ort beginnt nie mit den Schatten des alten
    this.drawn = view;
    quality.relief = this.pace.relief;
    view.update(dt);
    this.draw(view);
  }

  /** Zeichnet ein Bild. Flache Ansichten wie die Karte (`flat`) kommen ohne Nachbearbeitung aus. */
  draw(view = this.view, force = false) {
    drawReflections(this.renderer, view.scene, this.camera, force);
    if (quality.post)
      return view.flat ? this.post.flat(view.scene, this.camera) : this.post.render(view.scene, this.camera);
    if (this.post.main) this.post.release();
    this.renderer.render(view.scene, this.camera);
  }

  /** Wartet, bis die Grafikkarte alles bisher Verlangte gezeichnet hat. */
  finish() {
    const gl = this.renderer.getContext();
    this.renderer.setRenderTarget(null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }

  /** Zeichnet hinter der Ladetafel alles einmal, auch was erst später erscheint, siehe warm.js. */
  async warm(view) {
    this.resize();
    this.step(0.001, view);
    this.finish();
    // Dazwischen darf sich die Ladetafel weiterdrehen
    await new Promise((f) => setTimeout(f, 30));
    if (this.lost || !view.scene) return;
    showAll(view.scene, () => {
      this.renderer.shadowMap.needsUpdate = true;
      everyShadow(this.renderer, () => this.draw(view, true));
    });
    this.finish();
  }

  /** Misst hinter der Ladetafel, wie lange ein Bild dauert, und stellt Auflösung und Schatten danach ein. So muss sich im Spiel nichts mehr ändern. */
  tune(view) {
    this.stalls.clear();
    this.pace.settle(() => {
      this.resize();
      const paint = (n) => {
        const t = performance.now();
        for (let i = 0; i < n; i++) this.step(0.001, view);
        this.finish();
        return (performance.now() - t) / 1000 / n;
      };
      // Die ersten Bilder zählen nicht, da richtet sich die Grafikkarte noch ein
      const first = paint(2);
      return first > 0.1 ? first : paint(6);
    });
    this.resize();
  }

  /** Übersetzt alle Grafikprogramme im Hintergrund, damit das erste Bild nicht stockt. Spiegelungen brauchen eigene Fassungen. */
  async prepare(scene) {
    const r = this.renderer;
    let mirror = false;
    scene.traverse((o) => {
      if (o.material?.uniforms?.mirrorSampler || o.userData.mirror) mirror = true;
    });
    if (!quality.post) r.compile(scene, this.camera);
    if (mirror || quality.post) {
      const t = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
      r.setRenderTarget(t);
      r.compile(scene, this.camera);
      r.setRenderTarget(null);
      t.dispose();
    }
    if (r.extensions.has('KHR_parallel_shader_compile'))
      for (
        const end = performance.now() + 25000;
        performance.now() < end && !this.lost && !r.info.programs.every((p) => p.isReady());
      )
        await new Promise((f) => setTimeout(f, 25));
  }

  resize() {
    // Auf dem Handy liegt unter dem Bild ein eigenes Bedienfeld, `deck()` sagt, wie hoch es ist
    const deck = this.deck?.() ?? 0,
      w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight - deck),
      // Bei der Siegesshow zählt Schärfe mehr als Tempo
      cap = Math.sqrt((Math.max(quality.pixels, this.pace.kept ? 1.3 : 0) * 1e6) / (w * h));
    this.camera.clearViewOffset();
    // Mit Nachbearbeitung wird nur das Zwischenbild kleiner. Die Leinwand neu anzulegen hält den Browser an, auf einem Mac bis zu 0,2 Sekunden
    this.post.scale = quality.post ? this.pace.scale : 1;
    const ratio = Math.min(devicePixelRatio || 1, 2, cap) * (quality.post ? 1 : this.pace.scale),
      now = `${w} ${h} ${ratio}`;
    if (now !== this.canvas) this.renderer.setDrawingBufferSize(w, h, ratio);
    this.canvas = now;
    this.renderer.domElement.style.height = deck ? `${h}px` : '';
    this.camera.aspect = w / h;
    // So hoch reicht das Bild bis knapp unter die Punktetafel: auf dem Handy hochkant eine schmale Zeile, sonst zwei
    this.camera.userData.below = 1 - (deck ? 140 : 244) / h;
    // Im Hochformat weiter öffnen, damit der ganze Platz sichtbar bleibt.
    this.camera.fov = innerWidth < innerHeight ? 58 : 42;
    this.camera.updateProjectionMatrix();
    this.view?.fit?.();
  }
}
