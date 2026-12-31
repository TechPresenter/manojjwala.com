// Written for this website. Colours come from the theme as they are, without conversion, so the canvas matches the page.
export const FULL = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`
const NOISE = /* glsl */ `
precision highp float;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 4; i++) { v += a * noise(p); p = m * p; a *= .5; } return v; }`

/** Folds of silk that give way to the pointer, a low fire in one corner and embers rising from it. */
export const SILK = NOISE + /* glsl */ `
varying vec2 vUv; uniform vec2 uSize, uPoint; uniform float uTime, uHeat, uTap; uniform vec3 uDeep, uNavy, uGlow, uFlame;
float embers(vec2 p, float scale, float speed, float seed){
  vec2 g = p * scale; g.y -= uTime * speed; g.x += sin(g.y * .7 + seed) * .35;
  vec2 cell = floor(g), f = fract(g) - .5; float r = hash(cell + seed);
  if (r < .86) return 0.;
  vec2 at = vec2(hash(cell + 3.1), hash(cell + 7.7)) - .5; float blink = .5 + .5 * sin(uTime * (1.5 + r * 3.) + r * 40.);
  return smoothstep(.075, 0., length(f - at * .7)) * blink;
}
void main(){
  float ratio = uSize.x / uSize.y; vec2 p = vec2(vUv.x * ratio, vUv.y) * 1.25, m = vec2(uPoint.x * ratio, uPoint.y) * 1.25;
  vec2 away = p - m; float d = length(away), ring = uTap > 0. ? sin((d - uTap * 1.7) * 22.) * exp(-abs(d - uTap * 1.7) * 9.) * (1. - uTap) : 0.;
  p += normalize(away + 1e-4) * (exp(-d * d * 5.) * .2 * uHeat + ring * .06);
  float t = uTime * .045;
  vec2 q = vec2(fbm(p + vec2(0., t)), fbm(p + vec2(5.2, -t))), r = vec2(fbm(p + 2.2 * q + vec2(1.7, 9.2) + t), fbm(p + 2.2 * q + vec2(8.3, 2.8) - t));
  float f = fbm(p + 2.3 * r), fold = smoothstep(.22, .82, f), edge = pow(1. - abs(2. * fract(f * 2.6 + t) - 1.), 8.);
  // The words stand on the left: there the silk stays quiet.
  float side = mix(.35, 1., smoothstep(.2, .85, vUv.x));
  vec3 c = mix(uDeep, uNavy, .35 + fold * .75);
  c = mix(c, uGlow, edge * .2 * side + exp(-d * d * 9.) * .1 * uHeat);
  float fire = fbm(vec2(p.x * 1.5, p.y * 1.2 - uTime * .14) + r * 1.4), low = smoothstep(.8, 0., vUv.y) * smoothstep(.3, 1., vUv.x);
  c += uFlame * pow(fire, 2.6) * low * .8;
  float e = embers(p, 9., .55, 1.) + .7 * embers(p, 15., .8, 9.) + .5 * embers(p + 4., 22., 1.1, 21.);
  c += mix(uFlame, vec3(1., .9, .7), .35) * e * side * smoothstep(1., .1, vUv.y);
  c += (hash(vUv * uSize) - .5) / 160.; // no visible bands in the dark
  gl_FragColor = vec4(c, 1.);
}`

/** A line of embers that eats its way across while one banner gives way to the next. */
export const SWEEP = NOISE + /* glsl */ `
varying vec2 vUv; uniform vec2 uSize; uniform float uTime, uGo, uWay; uniform vec3 uFlame;
void main(){
  float ratio = uSize.x / uSize.y, x = uWay > 0. ? vUv.x : 1. - vUv.x; vec2 p = vec2(vUv.x * ratio, vUv.y);
  float ragged = (fbm(p * 3.2 + uTime * .25) - .5) * .34 + (noise(p * 16.) - .5) * .035, line = x + ragged - mix(-.3, 1.3, uGo);
  float hot = exp(-abs(line) * 60.), warm = exp(-max(line, 0.) * 9.) * step(0., line) + exp(min(line, 0.) * 26.) * step(line, 0.), veil = smoothstep(.0, -.05, line) * smoothstep(-.34, -.02, line) * .5;
  vec2 g = p * 26.; g.y -= uTime * 3.; vec2 cell = floor(g); float s = hash(cell), spark = step(.93, s) * smoothstep(.16, 0., length(fract(g) - .5)) * exp(-abs(line + .06) * 11.);
  vec3 c = uFlame * (warm * .55 + spark * 1.3) + vec3(1., .93, .74) * hot; float a = clamp(warm * .5 + hot + spark + veil * .35, 0., 1.) * sin(uGo * 3.14159);
  gl_FragColor = vec4(c * sin(uGo * 3.14159), a);
}`

/** Cloth, paper and print. The light moves with the book, and a gloss runs over the cover as it turns. */
export const BOOK_V = /* glsl */ `
varying vec2 vUv; varying vec3 vN, vP; uniform float uTurn, uCurl, uWide;
void main(){
  vUv = uv; vec3 at = position, n = normal;
  if (uCurl > 0.) { // a single sheet: it bends while it is turned
    float k = at.x / uWide, a = uTurn * 2.86 - uCurl * k * k * sin(uTurn * 3.14159) * 1.15;
    at = vec3(cos(a) * position.x, position.y, position.z + sin(a) * position.x); n = vec3(-sin(a), 0., cos(a));
  }
  vN = normalize(normalMatrix * n); vec4 p = modelViewMatrix * vec4(at, 1.); vP = p.xyz; gl_Position = projectionMatrix * p;
}`
export const BOOK_F = NOISE + /* glsl */ `
varying vec2 vUv; varying vec3 vN, vP; uniform sampler2D uMap; uniform float uKind, uAlpha; uniform vec3 uColor;
void main(){
  vec3 n = normalize(vN), eye = normalize(-vP); if (!gl_FrontFacing) n = -n;
  float face = clamp(dot(n, eye), 0., 1.), light = mix(.42, 1., smoothstep(.0, .92, face)) * (1. + .1 * n.x + .08 * n.y);
  vec3 c = uColor;
  if (uKind > 3.5) { float d = length((vUv - .5) * vec2(2., 2.)); gl_FragColor = vec4(uColor, pow(smoothstep(1., 0., d), 1.6) * uAlpha); return; } // the soft shadow
  if (uKind > .5 && uKind < 1.5) { // print
    c = texture2D(uMap, vUv).rgb; float x = vUv.x;
    c = mix(c, vec3(0.), .28 * smoothstep(.025, 0., x)); c = mix(c, vec3(1.), .2 * (smoothstep(.0, .025, x) - smoothstep(.025, .045, x))); c = mix(c, vec3(0.), .14 * (smoothstep(.025, .045, x) - smoothstep(.045, .09, x)));
    float gloss = pow(clamp(dot(reflect(-eye, n), normalize(vec3(-.45, .5, .8))), 0., 1.), 22.); c += gloss * .22 * (1. - smoothstep(.97, 1., face));
  } else if (uKind > 1.5 && uKind < 2.5) { float lines = noise(vec2(vUv.x * 160., vUv.y * 3.)); c *= .9 + .13 * lines; } // edges of the pages
  else if (uKind > 2.5) c = texture2D(uMap, vUv).rgb * (.96 + .04 * noise(vUv * 420.)); // paper
  gl_FragColor = vec4(c * light, 1.);
}`
