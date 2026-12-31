// The seats, houses and gates of the factions: stones lit from within, windows by night, a well of dark water, a red
// pulse down the bones of the spire, and the wings and leaves that turn (their share is in UV2.y).
shader_type spatial;
render_mode cull_disabled;
#include "res://relief.gdshaderinc"
#include "res://world/prop_surface.gdshaderinc"
#include "res://deeds/swell.gdshaderinc"
#include "res://colony/pulse.gdshaderinc"
uniform sampler2D paint : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D orm : filter_linear_mipmap_anisotropic;
uniform sampler2D bumps : filter_linear_mipmap_anisotropic, hint_normal;
// What its stones are: 1 blue, 2 violet, 3 the red heart of the spire.
uniform int core = 0;
// Where they sit, the same on either side: middle and half size, across and up.
uniform vec4 stones[2];
// Glass: boxes in which upright blue is a window, the same on the left and on the right.
uniform vec3 panes_lo[3];
uniform vec3 panes_hi[3];
// The dark water: its middle, and its half width and depth. No width, no water.
uniform vec3 pool;
uniform vec2 broad;
// What turns: hinge on the left and on the right. A wing folds about the way it looks, a leaf about the upright.
uniform vec3 hinge_l;
uniform vec3 hinge_r;
uniform bool folds = false;
instance uniform float now = 0.;
instance uniform float swing = 0.;
instance uniform float lit = 1.;
varying vec3 spot;
varying vec3 facing;
vec2 rotated(vec2 v, float a) {
 float s = sin(a), c = cos(a);
 return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
}
void vertex() {
 spot = VERTEX;
 facing = NORMAL;
 if (UV2.y != 0. && swing != 0.) {
  vec3 hinge = UV2.y < 0. ? hinge_l : hinge_r;
  float a = swing * UV2.y;
  vec3 v = VERTEX - hinge;
  if (folds) {
   v.xy = rotated(v.xy, a);
   NORMAL.xy = rotated(NORMAL.xy, a);
  } else {
   v.xz = rotated(v.xz, a);
   NORMAL.xz = rotated(NORMAL.xz, a);
  }
  VERTEX = v + hinge;
 }
}
// How much of a stone this is, by its place and its colour.
float gem(vec3 ink) {
 float hue = core == 1 ? ink.b - ink.r * .92 : core == 2 ? ink.b - ink.g * 1.7 : ink.r - ink.g * 2.6 - ink.b * .4;
 float here = 0.;
 for (int i = 0; i < 2; i++) {
  vec2 q = abs(vec2(abs(spot.x) - stones[i].x, spot.y - stones[i].y)) / max(stones[i].zw, vec2(.001));
  here = max(here, 1. - smoothstep(.94, 1.06, max(q.x, q.y)));
 }
 return smoothstep(.02, .09, hue) * here;
}
// A cut stone: slow veils drift up inside, brightest where one looks straight in, with a lit edge.
vec3 inner(vec3 ink, float straight) {
 vec3 tone = core == 1 ? vec3(.07, .26, 1.3) : core == 2 ? vec3(.56, .15, 1.3) : vec3(1.5, .035, .04);
 float beat = core == 3 ? .5 + 1.1 * heart(now) : .92 + .12 * sin(now * .9);
 float veil = smoothstep(-.32, .42, surge(vec3(spot.x * 1.9, spot.y * 1.2 - now * .2, spot.z * 1.9)));
 float cut = clamp(dot(ink, vec3(1.)) * 1.7, .35, 1.5);
 float glow = .07 + straight * straight * (.12 + .6 * veil * veil) + pow(1. - straight, 4.) * .45;
 return tone * glow * cut * beat * (.8 + .55 * dusk);
}
float glazed(vec3 ink) {
 float here = 0.;
 vec3 p = vec3(abs(spot.x), spot.yz);
 for (int i = 0; i < 3; i++) {
  vec3 within = step(panes_lo[i], p) * step(p, panes_hi[i]);
  here = max(here, within.x * within.y * within.z);
 }
 here *= ebb(.55, .47, abs(facing.y));
 return here * smoothstep(1.02, 1.3, ink.b / max(ink.r, .004)) * ebb(.3, .16, ink.b);
}
// Candles behind old glass: uneven, warm, darker towards the top.
vec3 candle(vec3 ink) {
 float pane = surge(vec3(spot.xz * 1.3, spot.y * 1.6)) * .5 + .5;
 float flicker = .86 + .14 * sin(now * 1.7 + spot.x * 1.1 + spot.z * .9);
 return mix(vec3(.62, .17, .03), vec3(1.5, .66, .19), smoothstep(.3, .75, pane)) * (.55 + ink.b * 5.) * flicker;
}
// A red wave leaves the heart with its beat and runs down the bones, in their cracks more than on them.
vec3 seeping(vec3 ink) {
 float bone = smoothstep(.09, .2, ink.r) * ebb(7.6, 6.6, spot.y);
 float down = 7.2 - spot.y;
 float wave = 0.;
 for (int i = 0; i < 3; i++) {
  float behind = (fract(now / BEAT) + float(i)) * 2.7 - down;
  wave += behind > 0. ? exp(-behind * 1.35) * smoothstep(0., .22, behind) : 0.;
 }
 float crack = ebb(.2, .0, abs(surge(vec3(spot.xz * 3.4, spot.y * 1.3))));
 return vec3(1.25, .03, .025) * bone * wave * (.07 + crack * .75) * ebb(6.8, 1., down);
}
// Rings run out from wherever something stirred below. Returns the slope of the surface.
vec2 stirred(vec2 q) {
 vec2 slant = vec2(0.);
 for (int i = 0; i < 3; i++) {
  float beat = now / 3.9 + float(i) * .37;
  float cell = floor(beat), age = fract(beat) * 3.9;
  vec2 at = vec2(sin(cell * 12.9 + float(i) * 4.1), cos(cell * 7.7 + float(i) * 2.3)) * .62;
  vec2 to = q - at;
  float r = length(to);
  float ring = sin((r - age * .42) * 27.) * exp(-pow((r - age * .42) * 5.5, 2.)) * exp(-age * .75);
  slant += to / max(r, .02) * ring;
 }
 return slant;
}
float water() {
 vec2 q = (spot.xz - pool.xz) / max(broad, vec2(.001));
 return step(.01, broad.x) * ebb(1.03, .97, length(q)) * ebb(.09, .05, abs(spot.y - pool.y)) * step(.6, facing.y);
}
vec3 depths(out vec2 slant) {
 vec2 q = (spot.xz - pool.xz) / broad;
 float r = length(q);
 slant = stirred(q) * .34;
 vec2 s = rotated(q, now * .17 - 2.9 * r) + slant * .2;
 float n = surge(vec3(s * 1.7, now * .06));
 float fine = surge(vec3(s * 4.1 + n, now * .09 + 7.));
 slant += vec2(n, fine) * .05;
 float vein = pow(ebb(.3, 0., abs(n + fine * .35)), 2.);
 float eye = ebb(.55, 0., r);
 return vec3(.15, .03, .4) * vein * (.1 + .5 * eye) * ebb(1.02, .72, r) + vec3(.02, .004, .06) * eye * eye;
}
void fragment() {
 vec3 ink = texture(paint, UV).rgb;
 vec3 mr = texture(orm, UV).rgb;
 float open_sky = UV2.x;
 vec3 response = surface_response(mr.gb, open_sky, 0.);
 float stone = core > 0 ? gem(ink) : 0.;
 float wet = water();
 ALBEDO = ink * mix(.79, 1., open_sky) * mix(1., .4, stone);
 AO = mix(.48, 1., open_sky);
 ROUGHNESS = mix(response.x, .14, max(stone, wet));
 SPECULAR = mix(response.y, .6, max(stone, wet));
 METALLIC = response.z * (1. - max(stone, wet));
 vec2 relief_xy = (texture(bumps, UV).xy * 2. - 1.) * finish.w * (1. - wet);
 NORMAL = relief_normal(dFdx(VERTEX), dFdy(VERTEX), UV, normalize(NORMAL), relief_xy, 0.);
 vec3 light = vec3(0.);
 if (stone > 0.) light += inner(ink, abs(dot(NORMAL, VIEW))) * stone;
 if (dusk > 0.) {
  float glass = glazed(ink) * (1. - stone);
  if (glass > 0.) light += candle(ink) * glass * dusk;
 }
 if (core == 3) light += seeping(ink) * (1. - stone);
 if (wet > 0.) {
  vec2 slant;
  light += depths(slant) * wet;
  ALBEDO = mix(ALBEDO, vec3(.006, .004, .011), wet);
  NORMAL = normalize(mix(NORMAL, normalize((VIEW_MATRIX * MODEL_MATRIX * vec4(-slant.x, 1., -slant.y, 0.)).xyz), wet));
 }
 EMISSION = light * lit;
}
