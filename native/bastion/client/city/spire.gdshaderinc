// A tower of the arcane court: its painted surface, and stones that burn brighter as its spell gathers.
#include "res://deeds/inlay.gdshaderinc"
uniform sampler2D paint : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D relief : filter_linear_mipmap_anisotropic;
uniform sampler2D orm : filter_linear_mipmap_anisotropic;
// Embers instead of violet stones.
uniform bool warm = false;
// The machines of the sky forge: cold blue current in dull steel.
uniform bool sky = false;
// Height the lance's barrel tips about.
uniform float hinge = 1.;
global uniform float dusk;
instance uniform float cut = 999.;
instance uniform float worn = 0.;
instance uniform float power = .6;
instance uniform float bow = 0.;
varying vec3 spot;
const vec3 SEAM = vec3(.05, .8, .16);
void vertex() {
 float a = bow * UV2.y;
 if (a != 0.) {
  float s = sin(a), c = cos(a), y = VERTEX.y - hinge, z = VERTEX.z;
  VERTEX.yz = vec2(y * c - z * s + hinge, z * c + y * s);
  NORMAL.yz = vec2(NORMAL.y * c - NORMAL.z * s, NORMAL.z * c + NORMAL.y * s);
  TANGENT.yz = vec2(TANGENT.y * c - TANGENT.z * s, TANGENT.z * c + TANGENT.y * s);
 }
 spot = VERTEX;
}
void fragment() {
 vec3 ink = texture(paint, UV).rgb;
 vec3 mr = texture(orm, UV).rgb;
 float cold = blue_stone(ink);
 float embers = smoothstep(.42, .72, ink.r - ink.b * 1.2) * smoothstep(.5, .85, ink.r);
 ALBEDO = ink;
 AO = UV2.x;
 if (sky) cold = smoothstep(.16, .42, ink.b - ink.r * 1.1);
 // A cut gem, a bare hinge and the weathered tower wall catch different widths of light.
 float polished = max(smoothstep(.19, .82, mr.b), warm ? embers : cold);
 ROUGHNESS = max(mr.g, mix(sky ? .52 : .58, sky ? .34 : .3, polished));
 METALLIC = mr.b;
 vec2 b = texture(relief, UV).xy * 2. - 1.;
 NORMAL = normalize(TANGENT * b.x + BINORMAL * b.y + NORMAL * sqrt(max(0., 1. - dot(b, b))));
 EMISSION = ink * (warm ? embers : cold) * power * (sky ? dusk * 1.1 + .75 : dusk * .9 + .6);
#ifdef RISING
#include "res://city/rising.gdshaderinc"
#endif
}
