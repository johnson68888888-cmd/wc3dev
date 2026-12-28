// Blood and soot on the ground. Every pool follows the terrain, and dries over a minute. Soot is there at
// once; blood wells up when the body has come down and creeps outwards for some seconds.
// INSTANCE_CUSTOM: birth, seed and the kind (0 blood, 1 soot, 2 a footprint). COLOR: tint and strength.
shader_type spatial;
render_mode blend_mix, cull_disabled, depth_draw_never, shadows_disabled, specular_schlick_ggx;
#include "res://hero/grain.gdshaderinc"
uniform sampler2D terrain : filter_linear, repeat_disable;
uniform float clock;
varying flat vec4 dye;
varying flat vec3 state;
varying vec2 rel;
void vertex() {
 vec2 at = (MODEL_MATRIX * vec4(VERTEX, 1.)).xz;
 rel = VERTEX.xz * 2.;
 VERTEX.y = textureLod(terrain, at / float(textureSize(terrain, 0).x) + .5, 0.).r + .035 - MODEL_MATRIX[3].y;
 dye = COLOR;
 state = vec3(clock - INSTANCE_CUSTOM.x, INSTANCE_CUSTOM.y, INSTANCE_CUSTOM.z);
}
void fragment() {
 if (state.z > 1.5) {
  // Sole and heel, pressed in and filled again after forty seconds.
  vec2 q = rel * vec2(1., 1.02);
  float sole = 1. - smoothstep(.55, .95, length((q - vec2(0., .3)) * vec2(1., 1.55)));
  float heel = 1. - smoothstep(.35, .6, length((q + vec2(0., .62)) * vec2(.95, 1.6)));
  ALBEDO = dye.rgb;
  ROUGHNESS = .7;
  ALPHA = max(sole, heel) * dye.a * smoothstep(0., .15, state.x) * (1. - smoothstep(28., 40., state.x));
 } else {
 float d = length(rel);
 float a = atan(rel.y, rel.x + .00001);
 float age = state.x;
 float lobes = grain(vec2(a * 1.6 + state.y * 7., state.y)) * .34 + turbulence(rel * 1.9 + state.y * 5.) * .5;
 float body = 1. - d - .62 + lobes;
 float drops = smoothstep(.72, .8, grain(rel * 5.5 + state.y * 9.)) * (1. - smoothstep(.62, 1., d));
 bool blood = state.z < .5;
 float open = blood ? sqrt(clamp((age - .55) / 3.2, 0., 1.)) : smoothstep(0., .25, age);
 float splash = blood ? smoothstep(.12, .4, age) : open;
 float cover = max(smoothstep(.0, state.z > .5 ? .5 : .1, body * open + (open - 1.) * .3), drops * splash * (1. - state.z));
 float dry = smoothstep(2., 26., age);
 // Deep in the middle, thin over the stones at its rim, where it dries first.
 float deep = blood ? smoothstep(.02, .5, body * open + (open - 1.) * .3) : 1.;
 ALBEDO = dye.rgb * (.7 + .5 * grain(rel * 7. + state.y)) * mix(1., .72, dry) * mix(1.25, .62, deep);
 ROUGHNESS = state.z > .5 ? 1. : mix(.52, .9, dry);
 SPECULAR = state.z > .5 ? 0. : .16;
 ALPHA = cover * dye.a * mix(.72, 1.1, deep) * (1. - smoothstep(55., 85., age)) * step(0., age);
 }
}
