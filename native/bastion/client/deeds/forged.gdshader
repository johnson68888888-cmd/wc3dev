// Steel of the runaway god: as painted, and hot by the first number. The edges cool first, scale lies on it in flakes.
shader_type spatial;
render_mode cull_disabled;
#include "res://deeds/swell.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
varying vec3 own;
varying flat float heat;
void vertex(){own=VERTEX;heat=INSTANCE_CUSTOM.x;}
vec3 iron(float k){
 return mix(mix(vec3(0.),vec3(.75,.06,.008),smoothstep(.02,.35,k)),mix(vec3(2.1,.5,.06),vec3(2.9,1.9,.95),smoothstep(.9,1.5,k)),smoothstep(.3,.95,k));
}
void fragment(){
 vec3 ink=texture(paint,UV).rgb;
 float fine=swell(own*23.)*.12;
 float cracks=ebb(.34,0.,abs(swell(own*7.))+fine);
 float deep=min(abs(dot(normalize(NORMAL),VIEW)),1.)*.3+.78;
 float lum=dot(ink,vec3(.3,.5,.2));
 ALBEDO=mix(ink,vec3(.035,.028,.026),smoothstep(0.,.2,heat)*.86);
 ROUGHNESS=.5;
 METALLIC=.35;
 EMISSION=iron(heat*deep*(cracks*.8+.16+fine))*(lum*1.1+.25)+vec3(.25,.9,1.9)*smoothstep(.12,.35,ink.b-ink.r);
}
