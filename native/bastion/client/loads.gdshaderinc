// The heavy loads of the engines as solid bodies in the sun: a bolt, hewn stone, stone on fire, an iron shell, ice.
// `m` is metres along the way and across it from the middle of the load, `gone` metres flown, `kind` 0 bolt 1 stone
// 2 burning stone 3 shell 4 ice 5 a spike of bone.
uniform vec3 sun = vec3(-.5, .7, .3);
varying flat vec3 ahead;
varying flat vec3 aside;
varying flat vec3 near_;
float ball(vec2 m, float r, out vec3 n) {
 float d = dot(m, m) / (r * r);
 n = ahead * m.x / r + aside * m.y / r + near_ * sqrt(max(0., 1. - d));
 return sqrt(d);
}
float day(vec3 n) {return max(dot(n, sun), 0.) * .95 + .2 + .16 * max(n.y, 0.);}
// Threads that peel off a load and lag behind it, each torn open along its length.
float threads(vec2 m, float gone, float seed, float width, float len) {
 float back = clamp(-m.x / len, 0., 1.);
 float bend = (grain(vec2(m.x * 2.1 - gone * .9, seed)) - .5) * back * width * 2.2;
 float y = (m.y - bend) / (width * (1. - back * .55));
 float n = turbulence(vec2(m.x * 1.7 - gone * 1.1, y * 1.9 + seed));
 float f = grain(vec2(m.x * 4.6 - gone * 2.3, y * 6. + n * 3.5));
 float line = pow(max(1. - abs(f - .5) * 3.4, 0.), 2.);
 return line * smoothstep(.3, .62, n + .16 - back * .35) * (1. - smoothstep(.55, 1., abs(y))) * step(m.x,
  .05) * (1. - back);
}

vec4 ash_bolt(vec2 m, float gone, float seed, float px) {
 vec3 n;
 vec3 hue = vec3(0.);
 float a = 0.;
 // Two metres of ash wood, bound with iron, four vanes behind and a square forged head.
 float x = m.x + .15;
 float head = clamp((x - .62) / .42, 0., 1.);
 float vane = step(-.92, x) * step(x, -.5);
 float half_ = x > .62 ? .1 * (1. - head) : .042;
 half_ = max(half_, vane * mix(.17, .06, smoothstep(-.8, -.5, x)));
 a = (1. - smoothstep(half_ - px, half_ + px, abs(m.y))) * step(-.95, x) * step(x, 1.04);
 float round_ = clamp(m.y / max(half_, .01), -1., 1.);
 n = normalize(aside * round_ + near_ * sqrt(max(0.05, 1. - round_ * round_)));
 float ring = step(.52, x) + step(abs(x + .1), .035);
 hue = x > .62 ? vec3(.3,.31,.34) * (round_ > 0. ? 1.35 : .7) : mix(vec3(.24,.15,.075) * (.8 + .4 * grain(vec2(x * 3.,
  m.y * 90.))), vec3(.13), min(ring, 1.));
 if (vane > .5 && abs(m.y) > .045) hue = vec3(.34,.3,.25) * (.7 + .3 * sin(x * 130. + abs(m.y) * 60.));
 hue *= day(n);
 // Only the air it splits shows behind it.
 float air = threads(m + vec2(.9, 0.), gone, seed, .1, 1.7) * .22 * step(x, -.6);
 hue = mix(vec3(.6,.6,.58), hue, a);
 return vec4(hue, max(a, air));
}

vec4 bone_spike(vec2 m, float gone, float seed, float px) {
 vec3 n;
 vec3 hue = vec3(0.);
 float a = 0.;
 // A long splinter of bone, a little bent, split at its root and stained there.
 float x = (m.x + .5) / 1.25;
 float y = m.y - .06 * x * (1. - x);
 float half_ = .085 * (1. - x) * smoothstep(-.02, .06, x + .05 * grain(vec2(y * 60., seed)));
 a = (1. - smoothstep(half_ - px, half_ + px, abs(y))) * step(0., x) * step(x, 1.);
 float v = clamp(y / max(half_, .008), -1., 1.);
 n = normalize(aside * v + near_ * sqrt(max(.05, 1. - v * v)));
 float grainy = grain(vec2(x * 7. + seed, y * 95.));
 hue = mix(vec3(.17,.045,.03), vec3(.52,.46,.36), smoothstep(.02, .34, x + grainy * .12)) * (.62 + .5 * grainy)
  * day(n);
 float air = threads(m + vec2(.4, 0.), gone, seed, .09, 1.4) * .2;
 return vec4(mix(vec3(.55,.5,.45), hue, a), max(a, air));
}

vec4 ice_shard(vec2 m, float gone, float seed, float px) {
 vec3 n;
 vec3 hue = vec3(0.);
 float a = 0.;
 // A splinter of clear ice: long facets, a bright spine, darker flanks.
 float x = m.x / .78;
 float half_ = .17 * (1. - abs(x)) * (x > 0. ? 1. : .8) * (1. + .25 * step(.5, grain(vec2(floor(x * 5.), seed))));
 a = 1. - smoothstep(half_ - px, half_ + px, abs(m.y));
 float v = m.y / max(half_, .01);
 float face = floor((v + x * .6) * 1.6 + 2.);
 n = normalize(aside * (face - 2.) * .7 + near_ + ahead * x * .5);
 float edge = 1. - smoothstep(0., .16, abs(fract((v + x * .6) * 1.6) - .5) * 2. * .5);
 hue = mix(vec3(.02,.085,.16), vec3(.2,.5,.68), day(n) * .75) + vec3(.55,.95,1.15) * edge * .35 + vec3(.9,1.2,
  1.3) * pow(max(dot(n, normalize(sun + near_)), 0.), 24.);
 float mist = threads(m, gone, seed, .24, 1.9);
 hue = mix(vec3(.55,.8,.95), hue, a);
 return vec4(hue, max(a * .94, mist * .5));
}

vec4 load(vec2 m, float gone, float seed, int kind, float px) {
 vec3 n;
 vec3 hue = vec3(0.);
 float a = 0.;

 if (kind == 0) return ash_bolt(m, gone, seed, px);

 if (kind == 5) return bone_spike(m, gone, seed, px);

 float r = kind == 1 ? .36 : (kind == 2 ? .27 : (kind == 3 ? .17 : .2));
 if (kind == 4) return ice_shard(m, gone, seed, px);

 // A lump that tumbles: its grain is laid on the turned body, its outline is knocked off here and there.
 float turn = gone * (kind == 3 ? .5 : 1.3) + seed;
 vec2 wheel = vec2(cos(turn), sin(turn));
 float rim = kind == 3 ? 1. : .86 + .2 * grain(vec2(atan(m.y, m.x) * 1.6 + turn * .8, seed));
 float d = ball(m, r * rim, n);
 a = 1. - smoothstep(1. - px / r, 1. + px / r, d);
 vec2 skin = vec2(dot(n, ahead) * wheel.x + dot(n, near_) * wheel.y, dot(n, aside)) * 2.;
 float side = dot(n, near_) * wheel.x - dot(n, ahead) * wheel.y;
 skin += side * vec2(.7, 1.1);
 float coarse = turbulence(skin * 1.5 + seed);
 float fine = turbulence(skin * 5. + coarse * 2.);
 if (kind == 3) hue = vec3(.075,.072,.075) * (.7 + fine * .6) * day(n) * 1.4 + vec3(.5)
  * pow(max(dot(n, normalize(sun + near_)), 0.), 30.);
 else {
  n = normalize(n + (aside * (coarse - .5) + ahead * (fine - .5)) * 1.5);
  hue = (kind == 1 ? vec3(.31,.285,.25) : vec3(.075,.06,.052)) * (.55 + coarse * .9) * day(n);
  hue *= .45 + .55 * smoothstep(.02, .16, abs(coarse - .47));
 }
 if (kind == 1) {
  float dust = threads(m, gone, seed, .3, 2.);
  return vec4(mix(vec3(.4,.36,.3), hue, a), max(a, dust * .3));
 }
 if (kind == 2) {
  float vein = pow(max(1. - abs(coarse - .5) * 9., 0.), 2.) * (.4 + fine);
  hue += heat(.35 + vein * .6) * vein * 1.5;
 }
 // Fire clings to it as separate licks and thins into soot.
 float w = kind == 2 ? .36 : .1;
 float lick = threads(m, gone, seed, w, kind == 2 ? 1.9 : 1.1);
 float soot = threads(m + vec2(.5, .05), gone * .7, seed + 5., w * 1.25, 2.4) * .4;
 vec3 trail = mix(vec3(.05,.045,.042), heat(.95 + m.x * .42) * 1.1, step(soot, lick));
 return vec4(mix(trail, hue, a), max(a, max(lick * .95, soot)));
}
