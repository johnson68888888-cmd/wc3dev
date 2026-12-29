// What dresses the domains of the neutral powers: stone, wood and coral that take snow and the fog of war,
// with light in
// their embers, lamps and crystals.
shader_type spatial;
#include "res://relief.gdshaderinc"
#include "res://world/prop_surface.gdshaderinc"
#include "res://world/ground.gdshaderinc"
uniform sampler2D paint : source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D orm : filter_linear_mipmap_anisotropic;
uniform sampler2D bumps : filter_linear_mipmap_anisotropic,hint_normal;
// The light, the colours it is richer in than the rest, and from how much of them.
uniform vec3 tone;
uniform vec3 rich;
uniform float from;
uniform float breath;
uniform float rate;
varying float vis;
varying vec2 base;
varying float above;
void vertex(){
 base=MODEL_MATRIX[3].xz;
 vis=shade(base);
 VERTEX*=step(.02,vis);
 above=normalize(mat3(MODEL_MATRIX)*NORMAL).y;
}
void fragment(){
 vec3 ink=texture(paint,UV).rgb;
 vec3 mr=texture(orm,UV).rgb;
 float snow=tundra?.55*smoothstep(.5,.9,above):0.;
 ALBEDO=mix(ink,vec3(.82,.86,.92),snow)*vis;
 vec3 response=surface_response(mr.gb,UV2.x,rainy?1.:0.);
 AO=mix(.55,1.,UV2.x);
 ROUGHNESS=mix(response.x,.9,snow);
 METALLIC=response.z*(1.-snow);
 SPECULAR=response.y*vis;
 vec2 relief_xy=(texture(bumps,UV).xy*2.-1.)*finish.w;
 NORMAL=relief_normal(dFdx(VERTEX),dFdy(VERTEX),UV,normalize(NORMAL),relief_xy,0.);
 float share=smoothstep(from,from*4.+.05,dot(ink,rich));
 float pulse=1.+breath*sin(TIME*rate+base.x*.3+base.y*.2);
 EMISSION=tone*share*(dot(ink,vec3(.4,.3,.3))+.15)*pulse*vis;
}
