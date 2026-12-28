// A petal: thin, so that the light comes through between its veins, and darker down to its foot. Instance: how hot, and
// how far its middle is bent out of the straight.
shader_type spatial;
render_mode cull_disabled;
#include "res://deeds/swell.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform float clock;
varying vec3 own;
varying flat float heat;
void vertex(){
 own=VERTEX;
 heat=INSTANCE_CUSTOM.x;
 float h=clamp(VERTEX.y+.5,0.,1.);
 VERTEX.x-=INSTANCE_CUSTOM.y*h*(1.-h)*4.;
}
void fragment(){
 float lum=dot(texture(paint,UV).rgb,vec3(.3,.5,.2));
 float h=own.y+.5;
 float wave=swell(vec3(own.zy*3.,clock*.7))*.5+.5;
 ALBEDO=vec3(.62,.007,.02)*(lum*2.+.16)*(smoothstep(-.1,.45,h)*.7+.3);
 ROUGHNESS=.85;
 EMISSION=vec3(1.,.006,.02)*(lum*1.6+.05)*(wave*.6+.4)*(heat*.6+.14)+vec3(1.,.05,.07)*smoothstep(.75,1.,h)*.09*lum;
}
