// A single instanced pass for each mark type, including a full army selection.
shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never;
#include "res://hero/grain.gdshaderinc"
uniform int layer = 0;
uniform vec3 high : source_color = vec3(.23,.79,.44);
uniform vec3 ally : source_color = vec3(.09,.66,1.);
uniform vec3 low : source_color = vec3(1.,.14,.04);
uniform float backtime = 0.;
varying flat vec4 data;
varying flat float seed;
void vertex() {
 data = INSTANCE_CUSTOM;
 // Column one is the way back to the last step. A burst stays where it is.
 vec3 centre = MODEL_MATRIX[3].xyz;
 if (layer < 2 || data.y >= 0.) centre += MODEL_MATRIX[0].xyz * backtime;
 vec2 q = VERTEX.xy;
 seed = dot(centre.xz, vec2(.71, 1.13));
 if (layer == 0) {
  vec3 head = centre + vec3(0.0, data.w, 0.0);
  vec4 clip = PROJECTION_MATRIX * VIEW_MATRIX * vec4(head, 1.);
  vec2 size = clamp(1340. / max(clip.w, 1.), 7., 39.) * vec2(1., .135);
  clip.xy += 2. * size * q / VIEWPORT_SIZE * clip.w;
  clip.z = clip.w * .99;
  // Its bar is off, only the ring is drawn.
  if (data.w < 0.) clip = vec4(2., 2., 2., 1.);
  POSITION = clip;
 } else if (layer == 1) {
  vec3 foot = centre + vec3(q.x * 1.36, .065, q.y * 1.36) * data.y;
  POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(foot, 1.);
 } else {
  vec3 p;
  if (data.y < 0.) {
   // The burst opens fast, then drags upward as it burns out.
   float t = clamp(1. - data.z, 0., 1.);
   float size = 1.5 + 1.9 * sqrt(t);
   p = centre + mat3(INV_VIEW_MATRIX) * vec3(q * size, 0.) + vec3(0., .32 + .5 * t, 0.);
  } else {
   vec3 ray = vec3(sin(data.x), 0., cos(data.x));
   vec3 cross_ray = normalize(cross(ray, INV_VIEW_MATRIX[2].xyz));
   bool shell = data.y > 0.;
   float far = distance(centre, CAMERA_POSITION_WORLD);
   float wide = data.w == 16. ? .5 : (shell ? .72 : .1);
   // Keep a shaft at least a pixel and a half wide from the strategic view.
   wide = max(wide, far * .0013);
   float tail = data.w == 16. ? 1.5 : (shell ? 2.7 : 1.5);
   p = centre + ray * (q.x - .34) * tail + cross_ray * q.y * wide;
  }
  POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(p, 1.);
 }
}
void fragment() {
 vec2 q = UV * 2. - 1.;
 float r = length(q);
 if (layer == 0) {
  vec3 ink = data.z > 1.5 ? ally : (data.z > 0. ? high : low);
  ALBEDO = abs(q.y)<.68 && abs(q.x)<.935 && UV.x < data.x ? ink : vec3(.013);
  ALPHA = .96;
 } else if (layer == 1) {
  ALBEDO = data.z > 1.5 ? vec3(.09,.66,1.) : vec3(.32,.86,.52);
  ALPHA = smoothstep(.77,.88,r)*(1.-smoothstep(.9,1.,r));
 } else if (data.y < 0.) {
  float t = clamp(1. - data.z, 0., 1.);
  float a = atan(q.y, q.x + .00001);
  float coarse = turbulence(q * 1.7 + vec2(seed, -t * 1.4));
  float fine = grain(q * 6.3 + vec2(seed * 1.7, -t * 3.));
  // Uneven tongues instead of a disc: the silhouette is torn by the same noise that feeds the heat.
  float reach = .5 + .34 * grain(vec2(a * 1.9 + seed, seed)) + .3 * (coarse - .5);
  float body = 1. - r / max(.2, reach) + (fine - .5) * .55;
  float fire = smoothstep(.02, .42, body - t * .95);
  float smoke = smoothstep(-.12, .4, body - t * .25) * (1. - t) * .55;
  float opacity = clamp(fire + smoke * (1. - fire), 0., 1.) * (1. - smoothstep(.82, 1., r));
  ALBEDO = mix(vec3(.045,.037,.032) * (.6 + coarse), heat(body * .8 + .28 - t * .5) * .8, fire);
  ALPHA = opacity * (1. - smoothstep(.7, 1., t));
 } else {
  float along = UV.x;
  float across = abs(q.y);
  if (data.y == 0. && data.w != 16.) {
   // Wooden shaft, a steel glint at the point and a short breath of displaced air.
   float body = smoothstep(1., .35, across);
   float point = smoothstep(.86, .93, along);
   vec3 shaft = mix(vec3(.2,.15,.1), vec3(1.05,1.0,.9), point);
   bool frost = data.w == 17. || data.w == 18.;
   if (frost) shaft = mix(vec3(.06,.28,.5), vec3(.75,1.7,2.3), point);
   float air = smoothstep(.0, .5, along) * (1. - smoothstep(.45, .5, along)) * .3;
   ALBEDO = along < .47 ? (frost ? vec3(.2,.65,1.) : vec3(.62,.6,.55)) : shaft;
   ALPHA = body * (along < .47 ? air : 1.);
  } else {
   // A dark, solid load inside its own fire. The torn tail is fixed in the air the shell has crossed.
   float head = length(vec2((along - .8) * 6.4, q.y * 1.25));
   float n = turbulence(vec2(along * 4.2 - seed * .8, q.y * 1.5 + seed));
   float f = grain(vec2(along * 13. - seed * 3., q.y * 3.7));
   // The nose is round and hot. Behind it the sheet narrows and tears.
   float nose = along > .8 ? sqrt(max(0., 1. - pow((along - .8) / .17, 2.))) : 1.;
   float taper = (along * .78 + .08) * nose;
   float body = 1. - across / max(.05, taper) + (n - .5) * 1.15 + (f - .5) * .4;
   float flame = smoothstep(.06, .5, body) * smoothstep(0., .3, along) * step(along, .97);
   bool acid = data.w == 16.;
   bool frost = data.w == 17. || data.w == 18.;
   vec3 c = heat(.2 + body * .5 + along * .3) * .85;
   if (acid) c = mix(vec3(.06,.12,.01), vec3(.62,1.2,.1), clamp(body, 0., 1.));
   if (frost) c = mix(vec3(.04,.16,.3), vec3(.5,1.35,2.1), clamp(body, 0., 1.));
   float core = (1. - smoothstep(.12, .42, head)) * .75;
   vec3 load = acid ? vec3(.2,.36,.04) : (frost ? vec3(.35,.8,1.1) : vec3(1.4,.5,.12));
   load += (acid ? vec3(.2,.4,.02) : (frost ? vec3(.2,.6,.9) : vec3(1.1,.28,.04))) * smoothstep(.55, .8, f) * .7;
   ALBEDO = mix(c, load, core);
   ALPHA = clamp(max(flame * (.35 + .65 * along), core), 0., 1.);
  }
 }
}
