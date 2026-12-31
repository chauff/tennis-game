/**
 * Nordlichter: Vorhänge am Himmel und ihr Widerschein auf Schnee und Eis. Alles bewegt sich in Sekunden, nicht in Minuten:
 * Die Bänder wehen, Strahlen flackern hindurch, und Wellen aus Helligkeit laufen an ihnen entlang.
 * Beide Funktionen brauchen die Uniforms `uNoise` und `uTime`.
 */

/** Himmel: `aurora(d)` liefert das Licht in Blickrichtung d. Unten scharf und grün, nach oben in violetten Strahlen auslaufend. */
export const AURORA_GLSL = /* glsl */ `
vec3 aurora(vec3 d){
  float az = atan(d.x, -d.z), t = uTime, e = asin(clamp(d.y, 0., 1.)); vec3 sum = vec3(0.); float seam = smoothstep(3.1, 2.5, abs(az));
  for (int i = 0; i < 4; i++) {
    float k = float(i), dir = mod(k, 2.) * 2. - 1.;
    vec2 w = texture2D(uNoise, vec2(az * .11 + k * .31 + t * .009 * dir, .13 + k * .23 + t * .007)).rg - .5;
    float base = .085 + k * .115 + w.r * (.26 + k * .13) + .03 * sin(az * 2.6 - t * .5 * dir + k * 2.) + .014 * sin(az * 7. + t * .85 * dir + k), h = e - base; if (h < -.03) continue;
    float fold = az + w.g * 1.1 + .05 * sin(az * 17. + t * 1.1 * dir + k);
    float ray = texture2D(uNoise, vec2(fold * .9 + t * .014 * dir, k * .21 + .4)).g * .5 + texture2D(uNoise, vec2(fold * 2.6 - t * .045 * dir, k * .37 + t * .006)).g * .42 + (.5 + .5 * sin(fold * 61. + 3. * sin(fold * 23. + k) + t * .5 * dir) * sin(fold * 37. - t * .35 + k * 2.)) * .26; // feine Strahlen gerechnet, aus der Textur würden sie zittern
    ray = smoothstep(.4, .95, ray);
    // Helligkeitswelle, die am Band entlangläuft, dazu ein langsames An- und Abschwellen
    float run = pow(.5 + .5 * sin(az * 2.1 - t * .75 * dir + k * 1.9 + w.r * 5.), 3.), surge = .55 + .9 * texture2D(uNoise, vec2(t * .011 + k * .37, .21)).g;
    float tall = (.10 + .16 * ray + .03 * k) * (1. + .7 * run), glow = smoothstep(-.012, .014, h) * exp(-max(h, 0.) / tall * 1.7);
    float here = smoothstep(.34, .6, texture2D(uNoise, vec2(az * .16 + k * .27 - t * .007 * dir, .7 + k * .19)).g);
    vec3 tint = mix(mix(vec3(.12, 1., .5), vec3(.3, .95, .75), k * .2), vec3(.62, .2, .95), smoothstep(.25, 1.5, h / tall));
    tint = mix(tint, vec3(1., .3, .62), .75 * run * smoothstep(.035, .0, h)); // rosa Saum, wenn es stark wird
    sum += (.2 + 1.2 * ray) * (.5 + 1.5 * run) * surge * glow * here * tint * (1. - k * .14);
  }
  sum *= seam * .5; return sum / (1. + .55 * max(sum.r, max(sum.g, sum.b))); // helle Stellen laufen weich aus statt flach zu werden
}`;

/** Boden: `auroraShine(p)` liefert den wandernden Widerschein am Ort p (Weltkoordinaten x, z). */
export const AURORA_SHINE_GLSL = /* glsl */ `
vec3 auroraShine(vec2 p){
  float t = uTime; vec2 w = texture2D(uNoise, p * .011 + t * vec2(.006, -.008)).rg - .5;
  float a = pow(.5 + .5 * sin(p.x * .13 + p.y * .05 + w.r * 6. - t * .62), 3.), b = pow(.5 + .5 * sin(p.y * .1 - p.x * .07 + w.g * 7. + t * .47), 4.);
  float surge = .5 + texture2D(uNoise, vec2(t * .011, .21)).g;
  return (vec3(.05, .8, .42) * a + vec3(.42, .14, .8) * b) * surge;
}`;
