// Shots in flight and the bursts where they land, in one instanced pass.
shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never;
#include "res://hero/grain.gdshaderinc"
#include "res://loads.gdshaderinc"
uniform float backtime = 0.;
varying flat vec4 data;
varying flat float seed;
// Metres of the drawn length, and metres flown since the weapon.
varying flat float reach;
varying flat float flown;
// Which heavy load it is, -1 for none, and its place on the quad in metres.
varying flat int cargo;
varying vec2 metre;
void vertex() {
 data = INSTANCE_CUSTOM;
 cargo = data.y >= 0. && data.w < -3.5 ? int(-data.w - 3.5) : -1;
 // Column one is the way back to the last step. A burst stays where it is.
 vec3 centre = MODEL_MATRIX[3].xyz;
 if (data.y >= 0.) centre += MODEL_MATRIX[0].xyz * backtime;
 vec2 q = VERTEX.xy;
 seed = dot(centre.xz, vec2(.71, 1.13));
 vec3 p;
 if (data.y < 0.) {
  // The burst opens fast, then drags upward as it burns out.
  float t = clamp(1. - data.z, 0., 1.);
  float size = 1.5 + 1.9 * sqrt(t);
  p = centre + mat3(INV_VIEW_MATRIX) * vec3(q * size, 0.) + vec3(0., .32 + .5 * t, 0.);
 } else {
  // Along its way, so a shot from a wall points down and a lobbed one tips over.
  vec3 past = MODEL_MATRIX[0].xyz;
  vec3 ray = dot(past, past) > .0001 ? -normalize(past) : vec3(sin(data.x), 0., cos(data.x));
  vec3 cross_ray = normalize(cross(ray, INV_VIEW_MATRIX[2].xyz));
  bool shell = data.y > 0.;
  float far = distance(centre, CAMERA_POSITION_WORLD);
  float wide = data.w == 16. ? .5 : (shell ? .72 : .13);
  // Keep a shaft at least a pixel and a half wide from the strategic view.
  wide = max(wide, far * .0013);
  float tail = data.w == 16. ? 1.5 : (shell ? 2.7 : 1.5);
  if (data.w < -1.) {
   wide = max(.44, far * .0026);
   tail = 2.3;
  }
  reach = tail;
  flown = max(0., data.z - length(MODEL_MATRIX[0].xyz) * backtime);
  // A shot loosed this very step is still on the string, not sticking out behind the archer.
  if (dot(MODEL_MATRIX[0].xyz, MODEL_MATRIX[0].xyz) < .0001) wide = 0.;
  if (cargo >= 0) {
   // Square to the eye, so that a round body stays round from every side.
   vec3 eye = normalize(CAMERA_POSITION_WORLD - centre);
   ahead = normalize(ray - eye * dot(ray, eye) + vec3(.0001));
   aside = cross(eye, ahead);
   near_ = eye;
   // From afar it is drawn a little larger, or it would be lost.
   float grow = max(1., far * .017);
   metre = vec2((q.x - .3) * 3.6, q.y * 1.1);
   if (dot(past, past) < .0001) grow = 0.;
   p = centre + (ahead * metre.x + aside * metre.y) * grow;
  } else p = centre + ray * (q.x - .34) * tail + cross_ray * q.y * wide;
 }
 POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(p, 1.);
}
void burst(vec2 q,float r,out vec3 color_out,out float opacity_out){
 float t = clamp(1. - data.z, 0., 1.);
 // Gas that rolls outwards: the grain is dragged along by its own eddies, never by the angle, which would draw a star.
 vec2 eddy = vec2(turbulence(q * 1.9 + seed), turbulence(q.yx * 1.9 - seed + t)) - .5;
 float coarse = turbulence(q * (2.6 - t) + eddy * 2.4 + vec2(seed, -t * 1.4));
 float fine = turbulence(q * 6.1 + eddy * 4. + vec2(seed * 1.7, -t * 3.));
 float body = .93 - r * 1.25 + (coarse - .5) * 1.9 + (fine - .5) * .9;
 float fire = smoothstep(.02, .42, body - t * 1.05);
 float smoke = smoothstep(-.12, .4, body - t * .25) * (1. - t) * .55;
 float opacity = clamp(fire + smoke * (1. - fire), 0., 1.) * (1. - smoothstep(.82, 1., r));
 color_out = mix(vec3(.045,.037,.032) * (.6 + coarse), heat(body * .5 + (fine - .5) * 1.1 + .2 - t * .45) * .72, fire);
 opacity_out = opacity * (1. - smoothstep(.7, 1., t));
}
void arrow(vec2 q,float along,float across,float born,out vec3 color_out,out float opacity_out){
 // Vanes, a thin wooden shaft and a forged point that tapers, behind it a short breath of displaced air.
 float point = step(.885, along);
 float vane = smoothstep(.48, .56, along) * step(along, .64);
 float half_ = mix(.2, mix(.86, .03, (along - .885) / .115), point);
 half_ = max(half_, vane * .95);
 float soft = max(fwidth(q.y), .02);
 float body = along < .47 ? smoothstep(.7, .1, across) : 1. - smoothstep(half_ - soft, half_ + soft, across);
 // One flank of the steel looks to the sky.
 vec3 steel = q.y > 0. ? vec3(.5,.52,.55) : vec3(.15,.155,.17);
 vec3 shaft = mix(vec3(.15,.095,.05) * (1.25 - across), steel, point);
 shaft = mix(shaft, vec3(.36,.33,.29) * (.6 + .4 * sin(along * 260. + across * 9.)), vane * step(.2, across));
 bool frost = data.w == 17. || data.w == 18.;
 if (frost) shaft = mix(vec3(.06,.28,.5), vec3(.75,1.7,2.3), point);
 float air = smoothstep(.0, .5, along) * (1. - smoothstep(.45, .5, along)) * .3;
 color_out = along < .47 ? (frost ? vec3(.2,.65,1.) : vec3(.62,.6,.55)) : shaft;
 opacity_out = body * (along < .47 ? air * born : 1.);
}
void prayer(vec2 q,float along,float born,out vec3 color_out,out float opacity_out){
 // A prayer: a narrow kernel of light that sheds threads. They drift apart, thin out and break.
 vec3 tone = data.w < -2.5 ? vec3(1.5, .62, .16) : vec3(1.25, 1.02, .62);
 float back = clamp((.86 - along) / .86, 0., 1.);
 float drift = (grain(vec2(along * 5. - seed * 2., seed)) - .5) * back * 1.1;
 float y = q.y - drift;
 float kernel = 1. - smoothstep(.0, 1., length(vec2((along - .84) * (along > .84 ? 9. : 3.6), y * 3.2)));
 float threads = 0.;
 for (float i = -1.; i < 2.; i++) {
  float off = i * back * .55 + (grain(vec2(along * 8. - seed * 3., i * 7. + seed)) - .5) * .5 * back;
  float strand_noise=grain(vec2(along * 13. - seed * 5., i * 3.1));
  threads += (1. - smoothstep(.02, .16, abs(y - off))) * smoothstep(.3, .62, strand_noise);
 }
 float veil = pow(1. - back, 1.25);
 color_out = tone * (threads * .9 * veil + kernel * 1.3) + vec3(1.7, 1.6, 1.4) * pow(kernel, 3.);
 opacity_out = clamp(threads * veil * .8 + kernel, 0., 1.) * born;
}
void shell(vec2 q,float along,float across,float born,out vec3 color_out,out float opacity_out){
 // A dark, solid load inside its own fire. The torn tail is fixed in the air the shell has crossed.
 float head = length(vec2((along - .8) * 6.4, q.y * 1.25));
 float n = turbulence(vec2(along * 4.2 - seed * .8, q.y * 1.5 + seed));
 float f = grain(vec2(along * 9. - seed * 3., q.y * 6.5 + n * 2.));
 // The nose is round and hot. Behind it the sheet narrows and tears.
 float nose = along > .8 ? sqrt(max(0., 1. - pow((along - .8) / .17, 2.))) : 1.;
 float taper = (along * .78 + .08) * nose;
 float body = 1. - across / max(.05, taper) + (n - .5) * 1.7 + (f - .5) * mix(1.5, .5, along) - (1. - along) * .25;
 float flame = smoothstep(.06, .5, body) * smoothstep(0., .3, along) * step(along, .97);
 bool acid = data.w == 16.;
 bool frost = data.w == 17. || data.w == 18.;
 vec3 c = heat(.02 + body * .42 + along * .36 + (f - .5) * .5) * .85;
 if (acid) c = mix(vec3(.06,.12,.01), vec3(.62,1.2,.1), clamp(body, 0., 1.));
 if (frost) c = mix(vec3(.04,.16,.3), vec3(.5,1.35,2.1), clamp(body, 0., 1.));
 float core = (1. - smoothstep(.12, .42, head)) * .75;
 vec3 load = acid ? vec3(.2,.36,.04) : (frost ? vec3(.35,.8,1.1) : vec3(1.4,.5,.12));
 load += (acid ? vec3(.2,.4,.02) : (frost ? vec3(.2,.6,.9) : vec3(1.1,.28,.04))) * smoothstep(.55, .8, f) * .7;
 color_out = mix(c, load, core);
 opacity_out = clamp(max(flame * (.35 + .65 * along) * born, core), 0., 1.);
}
void fragment() {
 vec2 q = UV * 2. - 1.;
 float r = length(q);
 if (data.y < 0.) {
  burst(q,r,ALBEDO,ALPHA);
 } else if (cargo >= 0) {
  vec4 c = load(metre, flown, data.x * 7., cargo, max(fwidth(metre.y), .004));
  ALBEDO = c.rgb;
  ALPHA = c.a * (metre.x < -.3 ? smoothstep(0., .3, flown + .3 + metre.x) : 1.);
 } else {
  float along = UV.x;
  float across = abs(q.y);
  // Behind the weapon there is nothing yet of what trails after a shot.
  float born = smoothstep(0., .12, flown + .1 - (.84 - along) * reach);
  if (data.y == 0. && data.w != 16. && data.w > -1.) {
   arrow(q,along,across,born,ALBEDO,ALPHA);
  } else if (data.w < -1.) {
   prayer(q,along,born,ALBEDO,ALPHA);
  } else {
   shell(q,along,across,born,ALBEDO,ALPHA);
  }
 }
}
