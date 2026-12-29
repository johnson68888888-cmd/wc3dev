// A thing that stands by itself, in its own painted surface. Its normals need no tangents in the file.
shader_type spatial;
render_mode cull_disabled;
#include "res://relief.gdshaderinc"
#include "res://world/prop_surface.gdshaderinc"
global uniform float dusk;
uniform sampler2D paint : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D orm : filter_linear_mipmap_anisotropic;
uniform sampler2D bumps : filter_linear_mipmap_anisotropic, hint_normal;
// 0 nothing shines, 1 cold stones, 2 embers, 3 the red inlay and the ruby of the horde's altars; on what dresses a
// domain 4 embers in its cracks, 5 a pale lamp, 6 violet stones.
uniform int glow = 0;
instance uniform float lit = 1.;
varying vec3 spot;
void vertex() { spot = VERTEX; }
vec3 shine(vec3 ink) {
 if (glow == 1) {
  float blue_mask = smoothstep(.14, .4, ink.b - ink.r * .92);
  return ink * blue_mask * smoothstep(.25, .6, max(ink.b, ink.g)) * (dusk * .9 + .6);
 }
 if (glow == 2) return ink * smoothstep(.42, .72, ink.r - ink.b * 1.2) * smoothstep(.5, .85, ink.r) * (dusk * .9 + .6);
 if (glow == 3) {
  float red = smoothstep(.026, .23, ink.r - ink.g * 2.3 - ink.b * .32);
  float pink = red * smoothstep(.016, .125, ink.b - ink.g);
  float flow = sin(spot.y * 6. - TIME * 2.25 + spot.x * 2.) * .5 + .5;
  float facet = smoothstep(.75, 1., sin(spot.x * 22. + spot.y * 9. - TIME * 2.1));
  return vec3(.85, .065, .009) * red * (flow * .49 + .16) + vec3(1.7, .028, .16) * pink * (facet * .82 + .62) * .5;
 }
 if (glow >= 4) {
  vec3 rich = glow == 4 ? vec3(1., 0., -1.) : glow == 5 ? vec3(-1., 0., 1.) : vec3(0., -1., 1.);
  vec3 tone = glow == 4 ? vec3(3.6, .8, .12) : glow == 5 ? vec3(.75, 1.5, 2.1) : vec3(.95, .42, 2.2);
  return tone * smoothstep(.05, .25, dot(ink, rich)) * (dot(ink, vec3(.4, .3, .3)) + .15) * (1. + .2 * sin(TIME * .9));
 }
 return vec3(0.);
}
void fragment() {
 vec3 ink = texture(paint, UV).rgb;
 vec3 mr = texture(orm, UV).rgb;
 float sky=UV2.x;
 if(foliage)ink=leaf_colour(ink,sky);
 vec3 response=surface_response(mr.gb,sky,0.);
 ALBEDO=ink*mix(vec3(.24,.23,.26),vec3(1.),lit)*mix(.79,1.,sky);
 AO=mix(.48,1.,sky);
 ROUGHNESS=response.x;
 SPECULAR=response.y;
 METALLIC=response.z;
 if(foliage)BACKLIGHT=ink*chlorophyll(ink)*vec3(.33,.4,.27);
 vec2 relief_xy=(texture(bumps,UV).xy*2.-1.)*finish.w;
 NORMAL=relief_normal(dFdx(VERTEX),dFdy(VERTEX),UV,normalize(NORMAL),relief_xy,0.);
 EMISSION = shine(ink) * lit;
}
