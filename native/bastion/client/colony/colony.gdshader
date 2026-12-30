// One surface for every building of the horde camp: baked shade, what works on it and what glows. `site` names the
// building, UV2 carries the shade and how far a vertex goes with the working part. Metres are the model's own.
shader_type spatial;
render_mode cull_disabled;
#include "res://deeds/swell.gdshaderinc"
uniform sampler2D paint : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D relief : filter_linear_mipmap_anisotropic;
uniform sampler2D orm : filter_linear_mipmap_anisotropic;
// 0 workshop, 1 to 6 the resource sites, 7 to 11 the research sites, 12 forts, 13 the burning bone.
uniform int site = 0;
uniform bool wall = false;
// Light in a workshop's painting: 0 none, 1 gold, 2 blood, 3 violet, 4 ice, 5 acid.
uniform int hue = 0;
// The banner of the command stand hangs in the units the model was made in.
uniform vec3 local_scale = vec3(1.);
uniform vec3 local_off = vec3(0.);
// How hard it works, the seconds it has worked, the seconds of the world. A bone's heat is its work.
instance uniform float labour = 1.;
instance uniform float spent = 0.;
instance uniform float now = 0.;
// What it has lost, 0 whole to 1 fallen. A wall breaks off at the top.
instance uniform float worn = 0.;
varying vec3 spot;
const vec3 HOT = vec3(1., .19, .017);
const vec3 BLOOD = vec3(.92, .022, .012);

float heart() { return pow(.55 + .45 * sin(now * 4.8), 5.); }
float press() { return fract(spent / 2.45); }
vec3 working(vec3 p, float w) {
 switch (site) {
  case 1: {
   float pump = pow(sin(p.z * 4.8 + p.y * 2.1 - now * 3.1) * .5 + .5, 3.);
   float belly = smoothstep(1.14, 1.74, p.y) * (1. - smoothstep(2.17, 2.61, p.y));
   return vec3(.009, .032, .003) * belly * pump * (labour * .81 + .19);
  }
  case 2: {
   float beat = fract(spent / 4.9);
   return vec3(0., (-.18 + .39 * (smoothstep(.06, .35, beat) - smoothstep(.57, .805, beat))) * w, 0.);
  }
  case 3: return vec3(1., 0., .46) * .085 * sin(now * 1.67) * w;
  case 5: {
   vec2 d = p.xy - vec2(-1.1, 1.9);
   float a = spent * -1.48;
   return vec3(vec2(d.x * cos(a) - d.y * sin(a), d.y * cos(a) + d.x * sin(a)) - d, 0.) * w;
  }
  case 6: return (p - vec3(0., 1.24, 0.)) * heart() * .077 * w;
  case 8: {
   float t = press();
   float fall = smoothstep(.065, .445, t) - smoothstep(.513, .62, t);
   return vec3(0., (-.17 + .408 * fall + .032 * exp(-(t - .638) * (t - .638) / .00021)) * w, 0.);
  }
  case 10: {
   vec3 q = (p - local_off) / local_scale;
   float d = abs(q.z - .01);
   float fringe=smoothstep(.017, .065, d) * smoothstep(.228, .26, -q.x);
   float cloth = fringe * (1. - smoothstep(.315, .35, -q.x)) * (1. - smoothstep(.218, .25, d));
   cloth *= smoothstep(.01, .13, q.y + .28) * smoothstep(.04, .85, .81 - q.y);
   float wave = sin(q.z * 18. + q.y * 5. + now * 2.8) * .025 + sin(q.y * 12. + now * 4.) * .009;
   return vec3(wave * cloth * local_scale.x, 0., 0.);
  }
 }
 return vec3(0.);
}
void vertex() {
 spot = VERTEX;
 VERTEX += working(VERTEX, UV2.y);
}
float near(vec3 at, float span) { return 1. - smoothstep(0., span, length(spot - at)); }
vec3 kindled(vec3 c) {
 float heat = sin(now * 2.8) * .1 + 1.;
 switch (hue) {
  case 1: {
   vec3 ember=vec3(1., .28, .04) * smoothstep(.39, .88, c.r);
   return ember * smoothstep(.14, .39, c.r - c.b) * smoothstep(.055, .22, c.g) * heat * 1.65;
  }
  case 2: return vec3(1., .015, .008) * smoothstep(.29, .7, c.r) * smoothstep(.15, .38, c.r - c.g) * heat * 1.04;
  case 3: return vec3(.56, .075, 1.) * smoothstep(.12, .44, c.b) * smoothstep(.04, .16, c.b - c.g) * heat * 1.04;
  case 4: return vec3(.05, .86, 1.) * smoothstep(.12, .42, c.g - c.r) * heat * 1.04;
  case 5: return vec3(.65, 1., .07) * smoothstep(.075, .35, c.g - c.b) * smoothstep(.16, .49, c.g) * heat * 1.04;
 }
 return vec3(0.);
}
vec3 acid_glass(vec3 c,vec3 p,float t,float heat){
 float green = smoothstep(.018, .15, c.g - c.b) * smoothstep(0., .032, c.g - c.r * .93);
 float window = smoothstep(.28, .75, c.r) * smoothstep(.12, .37, c.g) * smoothstep(.08, .26, c.g - c.b);
 float lower_pane=near(vec3(-.58, 1.32, -1.78), .49);
 float glass = near(vec3(-.58, 1.98, -1.04), .82) + lower_pane + near(vec3(-1.1, .8, -1.67), .38);
 float rolling = sin(p.y * 33. + sin(p.z * 18. + t * 3.) - t * 6.2) * .21 + .79;
 vec3 acrid=c * vec3(1.19, 1.31, .11) * green * rolling * heat;
 return acrid + vec3(.044, .135, .007) * glass * rolling * heat + vec3(.69, .27, .031) * window;
}
vec3 glowing_page(vec3 c,vec3 p,float t,float heat){
 float violet = smoothstep(.008, .054, c.b - c.g * 1.25) * smoothstep(.006, .07, c.r - c.g);
 float ink = sin(p.x * 8. - t * 3.) * .5 + .5;
 float page = near(vec3(.35, 1.71, -.04), .92) * ink * .28;
 return vec3(.63, .071, 1.24) * (violet * (ink * 1.37 + .46) + page) * heat;
}
vec3 molten_crack(vec3 p){
 float crack = 1. - smoothstep(.008, .099, abs(surge(p * 6.8) + swell(p * 23.) * .19));
 float k = labour * (crack * .87 + .17);
 return vec3(.95, .06, .006) * k + vec3(.9, .4, .05) * k * k * k * k * k;
}
vec3 glowing(vec3 c, inout float rough) {
 float t = spent;
 float heat = labour * .81 + .19;
 float red = smoothstep(.022, .115, c.r - c.g * 1.64);
 vec3 p = spot;
 switch (site) {
  case 0: return kindled(c);
  case 1: {
   float pump = pow(sin(p.z * 4.8 + p.y * 2.1 - now * 3.1) * .5 + .5, 3.);
   float sac = red * smoothstep(.99, 1.35, p.y);
   rough = mix(rough, .31, sac);
   return BLOOD * sac * (pump * .28 + .08) * heat * (c.r * 4. + .12);
  }
  case 2: return HOT * (near(vec3(.59, 1.04, .33), .21) + near(vec3(.67, 1.04, -.06), .21)) * heat;
  case 3: {
   float cyan = smoothstep(.012, .15, c.g - c.r) * smoothstep(.01, .13, c.b - c.r);
   return c * vec3(.26, 1.37, 1.32) * cyan * ((sin(t * 3.43) * .35 + 1.4) * heat + .32);
  }
  case 4: {
   float pulse = sin(now * 1.68 - p.y * 3.2) * .5 + .5;
   return red * BLOOD * (pulse * .17 + .06) + near(vec3(.58, .65, -.01), .21) * HOT * (pulse + .45);
  }
  case 5: return HOT * near(vec3(.5, 1.41, .19), .96) * labour * (sin(t * 14. + p.z * 17.) * .085 + .12);
  case 6: {
   float wave = pow(sin(now * 4.8 - length(p - vec3(0., 1.32, 0.)) * 5.1) * .5 + .5, 6.);
   rough = mix(rough, .27, red * .86);
   return BLOOD * red * (wave * .54 + heart() * .14 + .043);
  }
  case 7: return acid_glass(c,p,t,heat);
  case 8: {
   float flash = exp(-(press() - .62) * (press() - .62) / .00137);
   return HOT * near(vec3(.31, .81, -.51), .49) * labour * (flash * 1.5 + .44);
  }
  case 9: return glowing_page(c,p,t,heat);
  case 10: {
   vec2 call = exp(-fract(spent / 6.7 - vec2(0., .108)) * 18.) * labour;
   return HOT * (near(vec3(.24, 2.38, 1.1), .34) * call.x + near(vec3(-.12, 2.38, -1.27), .33) * call.y) * 1.42;
  }
  case 11: {
   vec3 petal=vec3(.66, .022, .36) * smoothstep(.03, .17, c.b - c.g * 1.65);
   return petal * smoothstep(.032, .13, c.r - c.g) * (sin(now * 1.8) * .18 + .87);
  }
  case 13: return molten_crack(p);
 }
 return vec3(0.);
}
void fragment() {
 float broken = 0.;
 if (wall && worn > .35) {
  vec3 at = (MODEL_MATRIX * vec4(spot, 1.)).xyz;
  float edge = mix(1.5, .62, smoothstep(.35, .9, worn)) + swell(at * 2.3) * .34 + surge(at * 9.) * .07;
  if (spot.y > edge) discard;
  broken = 1. - smoothstep(.0, .16, edge - spot.y);
 }
 vec3 c = texture(paint, UV).rgb;
 vec3 mr = texture(orm, UV).rgb;
 vec3 bump = texture(relief, UV).rgb * 2. - 1.;
 bump.xy *= site == 0 ? 1. : .84;
 // Keep the exposed bone dry. Sacs and fresh blood below can still gather a wet glint.
 float rough = max(mr.g, mix(.55, .35, smoothstep(.18, .84, mr.b)));
 vec3 light = glowing(c, rough);
 vec3 tone = site == 0 ? vec3(1.) : site == 10 ? vec3(1.91, 1.44, 1.37) : vec3(1.32);
 float grime = worn * (.62 + .38 * swell(spot * 3.1));
 ALBEDO = c * tone * UV2.x * mix(vec3(1.), vec3(.42, .37, .33), clamp(grime, 0., 1.));
 // Fresh marrow where it snapped, and the dark hollow behind it.
 ALBEDO = mix(ALBEDO, FRONT_FACING ? vec3(.34, .25, .17) : vec3(.05, .025, .018), broken * (FRONT_FACING ? .6 : 1.));
 METALLIC = mr.b * (site == 0 ? 1. : .76);
 ROUGHNESS = clamp(rough, .05, 1.);
 NORMAL = normalize(TANGENT * bump.x + BINORMAL * bump.y + NORMAL * max(bump.z, .001));
 EMISSION = light * (1. - worn * .6);
}
