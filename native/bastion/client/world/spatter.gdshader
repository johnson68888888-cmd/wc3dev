// Everything a blow throws off a body, evaluated from its birth: drops that fall and stretch, chips and sparks of stone
// and steel, the rising light of a healed fighter. One instance is one blow.
// INSTANCE_CUSTOM: birth, kind, seed and the height above the ground. COLOR: tint, and the force of the blow.
shader_type spatial;
render_mode blend_premul_alpha, unshaded, skip_vertex_transform, cull_disabled, depth_draw_never, shadows_disabled;
uniform float clock;
varying vec4 ink;
varying float soft;
#include "res://sparks.gdshaderinc"
float rand(float x){return phase_noise(x,77.267,1235.58);}
vec3 flight(vec3 v,float age,float height,bool mist,bool spark,inout vec3 at){
 float pull = mist ? 1. : (spark ? 7. : 12.);
 float floor_at = .03 - height;
 vec3 off = v * age - vec3(0., .5 * pull * age * age, 0.);
 bool down = off.y < floor_at;
 off.y = max(off.y, floor_at);
 at += off;
 return  down ? vec3(0.) : v - vec3(0., pull * age, 0.);
}
void streak_axes(mat4 view_inv,vec3 way,out vec3 right,out vec3 up,out float pace){
 right = view_inv[0].xyz;
 up = view_inv[1].xyz;
 vec3 seen = way - view_inv[2].xyz * dot(way, view_inv[2].xyz);
 pace = length(seen);
 if (pace > .2) {
  up = seen / pace;
  right = cross(up, view_inv[2].xyz);
 }
}
void vertex() {
 float n = UV2.x, kind = INSTANCE_CUSTOM.y;
 float seed = INSTANCE_CUSTOM.z * 31.7 + n * 3.17;
 float force = COLOR.a;
 vec3 r = vec3(rand(seed), rand(seed + 5.3), rand(seed + 11.9));
 float age = clock - INSTANCE_CUSTOM.x;
 float life = kind < 1.5 ? .5 + r.y * .55 : (kind < 2.5 ? .8 + r.y * .7 : .18 + r.y * .4);
 float t = age / life;
 float a = r.x * TAU;
 vec3 at = MODEL_MATRIX[3].xyz;
 vec3 way;
 float size;
 ink = vec4(COLOR.rgb, 0.);
 soft = 0.;
 float many = kind > 1.5 ? 14. : (force < .5 ? 5. : (force < 1.5 ? 9. : 14.));
 if (kind > 1.5 && kind < 2.5) {
  float spin = a + age * 1.6;
  at += vec3(cos(spin) * .42, age * (.5 + r.z * .9) - INSTANCE_CUSTOM.w * .7, sin(spin) * .42);
  way = vec3(0., .001, 0.);
  size = (.05 + .06 * r.y) * sin(clamp(t, 0., 1.) * PI);
  ink = vec4(COLOR.rgb * 2.2, 0.);
 } else {
  bool spark = kind > 2.5;
  float speed = (.3 + r.z) * (spark ? 3.6 : 1.5 + force * .75);
  vec3 v = vec3(cos(a) * speed, (.5 + r.y) * (spark ? 2.4 : 1.7 + force * .5), sin(a) * speed);
  bool mist = !spark && kind < .5 && force > .5 && n > many - 3.5;
  if (mist) v *= .24;
  way=flight(v,age,INSTANCE_CUSTOM.w,mist,spark,at);
  size = (spark ? .017 : .008 + .02 * r.y * r.y * r.y) * (1. + force * .2);
  float fade = 1. - smoothstep(.7, 1., t);
  if (spark) ink = vec4(COLOR.rgb * mix(vec3(6.), vec3(1.6, .35, .1), smoothstep(0., .6, t)) * (1. - t), 0.);
  else ink = vec4(COLOR.rgb * .5, .94 * fade);
  if (mist) {
   size = (.2 + .2 * r.y) * (.5 + t);
   way = vec3(0.);
   soft = 1.;
   ink.a = .26 * (1. - t) * smoothstep(0., .08, t);
  }
 }
 if (n >= many || t >= 1. || age < 0.) size = 0.;
 vec3 right,up;
 float pace;
 streak_axes(INV_VIEW_MATRIX,way,right,up,pace);
 // A spark is a splinter of heat along its way, a drop only stretches a little.
 bool hot = kind > 2.5;
 if (hot) soft = 2.;
 float stretch=1. + min(pace * (hot ? .9 : .32), hot ? 5. : 2.6);
 at += right * VERTEX.x * size * (hot ? .8 : 1.5) + up * VERTEX.y * size * 2. * (stretch);
 POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(at, 1.);
}
void fragment() {
 float r = length(UV - .5) * 2.;
 // Bright in a hair along the middle, drawn out at the tail.
 float hair = max(0., 1. - abs(UV.x - .5) * 2.) * smoothstep(0., .25, UV.y) * smoothstep(1., .35, UV.y);
 float body = soft > 1.5 ? hair * hair : soft > .5 ? pow(max(0., 1. - r), 1.6) : 1. - smoothstep(.55, 1., r);
 ALBEDO = ink.rgb * body * (ink.a > 0. ? ink.a : 1.);
 ALPHA = ink.a * body;
}
